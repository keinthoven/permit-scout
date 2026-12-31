import { afterEach, describe, expect, it, vi } from 'vitest'
import inyo from './fixtures/recgov-inyo-june-2027.json'
import { calendarCell, openDayCounts } from './calendarDay'
import { daysOf, isComplete, loadMonth, retryFailed, REUSE_MS, shiftMonth } from './monthData'

const INYO = '233262'
const RMNP = '4675320'
const CASCADES = '4675311'
const YOSEMITE = '445859'
const DEC_29 = new Date('2026-12-29T20:00:00-08:00')
const TODAY = '2026-12-29'
const LITTLE_LAKES = '451'

const june = {
  permitId: INYO,
  month: '2027-06',
  type: 'permitinyo',
  accessible: true,
  content: inyo.content,
  availability: inyo.availability,
}
const juneDays = daysOf(june, DEC_29)
const cell = (day, groupSize = 4, zoneId = LITTLE_LAKES, today = TODAY) =>
  calendarCell(juneDays[day - 1], zoneId, groupSize, today)

describe('calendar for one entry point', () => {
  it('has every day of the month', () => {
    expect(juneDays).toHaveLength(30)
    expect(juneDays[29].date).toBe('2027-06-30')
  })
  it('finds the days with room for the group', () => {
    const open = juneDays.filter((_, i) => cell(i + 1).kind === 'open').map((d) => Number(d.date.slice(8)))
    expect(open).toEqual([1, 2, 3, 6, 7, 8, 9, 10, 11, 27, 28, 29])
    expect(openDayCounts(juneDays, 4, TODAY).get(LITTLE_LAKES)).toBe(12)
  })
  it('says when too few spots are left', () => {
    expect(cell(19)).toMatchObject({ kind: 'limited', text: '2 left' })
    expect(cell(19, 2).kind).toBe('open')
  })
  it('gives the date of the next batch when a day is full for now', () => {
    expect(cell(4)).toMatchObject({ kind: 'later', text: 'More May 21', short: '5/21' })
  })
  it('uses the release rule for days not on sale yet', () => {
    expect(cell(30)).toMatchObject({ kind: 'later', text: 'Opens Dec 30', short: '12/30' })
  })
  it('leaves past days out', () => {
    expect(cell(3, 4, LITTLE_LAKES, '2027-06-04').kind).toBe('past')
    expect(openDayCounts(juneDays, 4, '2027-06-04').get(LITTLE_LAKES)).toBe(9)
  })
  it('shows nothing to book for a group over the limit', () => {
    expect(cell(1, 16).kind).toBe('none')
  })
})

describe('calendar for the whole permit', () => {
  it('counts entry points that fit the group', () => {
    const open = juneDays[0].zones.filter((z) => z.status === 'open' && z.remaining >= 4).length
    expect(cell(1, 4, null)).toMatchObject({ kind: 'open', text: `${open} open` })
    expect(cell(30, 4, null).text).toBe('Opens Dec 30')
  })
  it('shows lottery stages week by week', () => {
    const content = { divisions: { 1: { name: 'A' } } }
    const days = daysOf(
      { permitId: YOSEMITE, month: '2027-06', type: 'permitinyo', content, availability: {} },
      DEC_29
    )
    const text = (d) => calendarCell(days[d - 1], null, 1, TODAY)
    expect(text(13)).toMatchObject({ kind: 'later', text: 'Leftovers open Jan 1' })
    expect(text(20)).toMatchObject({ kind: 'lottery', text: 'Lottery closes Jan 2' })
    expect(text(27)).toMatchObject({ kind: 'later', text: 'Lottery opens Jan 3' })
  })
  it.each([
    ['walk-up', 'in-person'],
    ['closed', 'none'],
    ['no-data', 'none'],
  ])('never counts a %s entry point as open', (status, kind) => {
    const day = { date: '2027-06-19', release: null, zones: [{ id: '1', status, remaining: null }] }
    expect(calendarCell(day, null, 1, TODAY).kind).toBe(kind)
    expect(calendarCell(day, '1', 1, TODAY).kind).toBe(kind)
  })
})

const response = (remaining) =>
  Response.json({
    payload: { quota_type_maps: { ConstantQuotaUsageDaily: { '2027-07-15': { total: 1, remaining } } } },
  })

describe('campsites that failed to load', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('are unknown, not full, and can be retried', async () => {
    const month = {
      permitId: RMNP,
      month: '2027-07',
      type: 'permititinerary',
      accessible: true,
      content: { divisions: { a: { name: 'A' }, b: { name: 'B' } } },
      availability: {
        a: { quota_type_maps: { ConstantQuotaUsageDaily: { '2027-07-15': { total: 1, remaining: 0 } } } },
        b: null,
      },
    }
    const july15 = (m) => daysOf(m, new Date('2027-03-02T12:00:00-07:00'))[14]
    expect(isComplete(month)).toBe(false)
    expect(calendarCell(july15(month), null, 1, TODAY).kind).toBe('unknown')
    expect(calendarCell(july15(month), 'b', 1, TODAY).kind).toBe('unknown')
    expect(calendarCell(july15(month), 'a', 1, TODAY).kind).toBe('full')

    vi.stubGlobal('fetch', async () => response(1))
    const updated = await retryFailed(month)
    expect(isComplete(updated)).toBe(true)
    expect(calendarCell(july15(updated), null, 1, TODAY).text).toBe('1 open')
  })
})

describe('reusing a loaded month', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  it('asks Recreation.gov again only for a new month, a fresh search or after five minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const fetch = vi.fn(async (url) =>
      Response.json({
        payload: url.includes('availability')
          ? { availability: { 1: { division_id: '1', date_availability: {} } } }
          : { name: 'Cascades', divisions: { 1: { name: 'A' } } },
      })
    )
    vi.stubGlobal('fetch', fetch)
    const requests = async (...args) => {
      fetch.mockClear()
      await loadMonth(CASCADES, ...args)
      return fetch.mock.calls.length
    }
    expect(await requests('2027-07-15')).toBe(2)
    expect(await requests('2027-07-20')).toBe(0)
    expect(await requests('2027-08-01')).toBe(2)
    expect(await requests('2027-07-20', { fresh: true })).toBe(2)
    vi.setSystemTime(Date.now() + REUSE_MS)
    expect(await requests('2027-07-20')).toBe(2)
  })
})

describe('shiftMonth', () => {
  it('keeps the day where it can', () => {
    expect(shiftMonth('2027-06-15', 1, TODAY)).toBe('2027-07-15')
    expect(shiftMonth('2027-01-31', 1, TODAY)).toBe('2027-02-28')
    expect(shiftMonth('2026-12-31', 1, TODAY)).toBe('2027-01-31')
  })
  it('never goes into the past', () => {
    expect(shiftMonth('2027-01-05', -1, TODAY)).toBe(TODAY)
  })
})
