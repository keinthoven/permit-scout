import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPermitItineraryAvailability, getPermitItineraryContent } from './api'
import { normalizeRmnp } from './normalize'
import { applyRelease } from './releaseRules'

const RMNP = '4675320'
const DATE = '2027-07-15'
const IDS = Array.from({ length: 131 }, (_, i) => `site${i}`)

const good = () =>
  Response.json({
    payload: { quota_type_maps: { ConstantQuotaUsageDaily: { [DATE]: { total: 2, remaining: 1 } } } },
  })
const status = (code, headers) => () => new Response('nope', { status: code, headers })
// Never answers, but gives up when its signal is aborted, as fetch does.
const hang = (signal) =>
  new Promise((_, reject) =>
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
  )

const RETRYABLE = {
  'a 503': status(503),
  'a 429': status(429),
  'a dropped connection': () => Promise.reject(new TypeError('Failed to fetch')),
  'a request that hangs': hang,
  'an HTML page': () => new Response('<html>'),
  'an error body with a 200 status': () => Response.json({ error: 'x' }),
}

// `respond(siteIndex, attempt, signal)` answers each request.
let calls
function stubFetch(respond) {
  calls = []
  vi.stubGlobal('fetch', async (url, { signal }) => {
    const site = url.match(/division\/site(\d+)/)?.[1]
    const attempt = calls.filter((c) => c === site).length + 1
    calls.push(site)
    return respond(site === undefined ? null : Number(site), attempt, signal)
  })
}

async function settle(promise) {
  await vi.runAllTimersAsync()
  return promise
}
const load = (ids = IDS) => settle(getPermitItineraryAvailability(RMNP, ids, DATE))
const failedIds = (map) => Object.keys(map).filter((id) => map[id] === null)

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Ten requests run at once with up to three attempts each. When the tenth one
// fails, the other nine may already be on their next campsite.
const MAX_CALLS_WHEN_DOWN = 57

describe('campsite availability', () => {
  it('makes one request per campsite when all is well', async () => {
    stubFetch(good)
    expect(failedIds(await load())).toEqual([])
    expect(calls).toHaveLength(131)
  })

  describe.each(Object.entries(RETRYABLE))('%s', (_, bad) => {
    it('recovers if a retry works', async () => {
      stubFetch((site, attempt, signal) => (site === 60 && attempt < 3 ? bad(signal) : good()))
      expect(failedIds(await load())).toEqual([])
      expect(calls).toHaveLength(133)
    })

    it('loses only that campsite if it keeps failing', async () => {
      stubFetch((site, _attempt, signal) => (site === 60 ? bad(signal) : good()))
      const map = await load()
      expect(failedIds(map)).toEqual(['site60'])
      expect(Object.keys(map)).toHaveLength(131)
      expect(calls).toHaveLength(133)
    })

    it('stops early if everything fails', async () => {
      stubFetch((_site, _attempt, signal) => bad(signal))
      expect(failedIds(await load())).toHaveLength(131)
      expect(calls.length).toBeLessThanOrEqual(MAX_CALLS_WHEN_DOWN)
    })
  })

  it("doesn't retry a 403", async () => {
    stubFetch((site) => (site === 60 ? status(403)() : good()))
    expect(failedIds(await load())).toEqual(['site60'])
    expect(calls).toHaveLength(131)
  })

  it('stops if the site goes down partway, keeping what loaded', async () => {
    stubFetch((site) => (site < 50 ? good() : status(503)()))
    const map = await load()
    expect(failedIds(map)).toHaveLength(81)
    expect(calls.length).toBeLessThanOrEqual(50 + MAX_CALLS_WHEN_DOWN)
  })

  it('waits as long as Retry-After asks', async () => {
    stubFetch((_site, attempt) =>
      attempt === 1 ? status(429, { 'Retry-After': '3' })() : good()
    )
    const result = getPermitItineraryAvailability(RMNP, ['site1'], DATE)
    await vi.advanceTimersByTimeAsync(2900)
    expect(calls).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(200)
    expect(calls).toHaveLength(2)
    expect(failedIds(await result)).toEqual([])
  })
})

describe('park details', () => {
  it('retries', async () => {
    stubFetch((_site, attempt) => (attempt === 1 ? status(503)() : Response.json({ payload: { name: 'RMNP' } })))
    expect(await settle(getPermitItineraryContent(RMNP))).toEqual({ name: 'RMNP' })
  })

  it("says Recreation.gov isn't responding once retries run out", async () => {
    stubFetch(status(503))
    const result = expect(getPermitItineraryContent(RMNP)).rejects.toThrow("isn't responding")
    await settle(result)
    expect(calls).toHaveLength(3)
  })

  it('returns null for a permit that does not exist', async () => {
    stubFetch(status(404))
    expect(await settle(getPermitItineraryContent(RMNP))).toBeNull()
  })
})

describe('campsites that failed to load', () => {
  const content = { divisions: { a: { name: 'A' }, b: { name: 'B' }, c: { name: 'C' } } }
  const empty = { quota_type_maps: {} }
  const statuses = (map, now) =>
    applyRelease(normalizeRmnp(content, map, DATE), RMNP, DATE, new Date(now)).zones.map((z) => z.status)

  it('are kept apart from campsites with no quota', () => {
    const quota = { quota_type_maps: { ConstantQuotaUsageDaily: { [DATE]: { total: 2, remaining: 1 } } } }
    expect(statuses({ a: quota, b: empty, c: null }, '2027-04-01T12:00:00Z')).toEqual([
      'open',
      'no-quota',
      'failed',
    ])
  })

  it('stay marked before the release date', () => {
    expect(statuses({ a: empty, b: empty, c: null }, '2027-01-15T12:00:00Z')).toEqual([
      'not-released',
      'not-released',
      'failed',
    ])
  })
})
