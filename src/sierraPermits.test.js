import { describe, expect, it } from 'vitest'
import live from './fixtures/recgov-sierra-permits.json'
import { computeBooking } from './bookingCalculator'
import { normalizeYosemite } from './normalize'
import { getPreset } from './presets'
import { applyRelease } from './releaseRules'

const SEKI = '445857'
const SIERRA = '445858'
const DEC_29 = new Date('2026-12-29T20:00:00-08:00')

function search(id, data, date, now = DEC_29) {
  const zones = normalizeYosemite(data.content, data.availability, date, getPreset(id).walkUp)
  const result = applyRelease(zones, id, date, now)
  return { ...result, zone: (name) => result.zones.find((z) => z.name === name) }
}
const seki = (date, now) => search(SEKI, live.seki, date, now)
const sierra = (date, now) => search(SIERRA, live.sierraNf, date, now)

describe('Sequoia & Kings Canyon', () => {
  it('shows live counts for released dates', () => {
    const { zone, release } = seki('2027-06-19')
    expect(release).toBeNull()
    expect(zone('Lewis Creek')).toMatchObject({ status: 'open', total: 20 })
  })
  it('calls entry points that take no reservations walk-up only, before and after release', () => {
    for (const date of ['2027-06-19', '2027-07-15']) {
      expect(seki(date).zone('Lakes Trail')).toMatchObject({ status: 'walk-up', total: null })
      expect(seki(date).zone('Lakes Trail').description).toContain("Can't be reserved online")
    }
  })
  it('says walk-up only, not sold out, once the reservable spots are gone', () => {
    const { zone } = seki('2027-05-28')
    expect(zone('Woods Creek')).toMatchObject({ status: 'walk-up', remaining: null, total: null })
    expect(zone('Woods Creek').description).toContain('full or closed')
    expect(zone('Bubbs Creek')).toMatchObject({ status: 'open', remaining: 1 })
  })
  it('says walk-up only in the last week before entry', () => {
    const { zones } = seki('2026-07-20', new Date('2026-07-16T12:00:00-07:00'))
    expect(new Set(zones.map((z) => z.status))).toEqual(new Set(['walk-up', 'closed']))
  })
  it('shows closures, including where no quota is reported', () => {
    for (const date of ['2027-06-19', '2027-07-15']) {
      for (const name of ['Redwood Canyon', 'Colony Mill East']) {
        expect(seki(date).zone(name)).toMatchObject({
          status: 'closed',
          notice: 'Closed due to fire until further notice',
        })
      }
    }
  })
  it('shows a hazard notice without calling the entry point closed', () => {
    expect(seki('2027-06-19').zone('Twin Lakes').status).toBe('open')
    expect(seki('2027-06-19').zone('Twin Lakes').notice).toContain('burned in 2021')
  })
  it('gives the 7 AM release for unreleased dates', () => {
    const { release, zone } = seki('2027-07-15')
    expect(release.headline).toBe('Not on sale yet. Opens Fri, Jan 15, 2027 at 7 AM PT')
    expect(zone('Lewis Creek').status).toBe('not-released')
  })
  it('says off-season permits are self-issued, on both pages', () => {
    const { release, zones } = seki('2027-10-10')
    expect(release.phase).toBe('off-season')
    expect(release.detail).toContain('self-issued')
    expect(zones.every((z) => z.status === 'no-quota')).toBe(true)
    expect(computeBooking({ rule: SEKI }, '2027-10-10', DEC_29).details[0]).toContain('self-issued')
  })
})

describe('Sierra National Forest', () => {
  it('shows live counts and mentions the later batch', () => {
    const { zones, release } = sierra('2027-06-19')
    expect(zones.every((z) => z.status === 'open' && z.remaining > 0)).toBe(true)
    expect(release.later).toBe('About 40% of the quota is released later, on Sat, Jun 5.')
  })
  it('gives no hour for unreleased dates, because none is published', () => {
    const { zones, release } = sierra('2027-07-15')
    expect(release.headline).toBe('Not on sale yet. Opens Fri, Jan 15, 2027')
    expect(zones.every((z) => z.status === 'not-released')).toBe(true)
  })
  it('moves warnings out of trailhead names', () => {
    const { zones, zone } = sierra('2027-06-19')
    expect(zones.every((z) => z.name.length < 40)).toBe(true)
    expect(zone('Mono Hot Springs').description).toMatch(/^Please note/)
    expect(zone('Badger').description).toContain('not for entry into the Kaiser')
  })
})

describe('other permits with the same live data format', () => {
  it('still shows a full date as full', () => {
    const content = { divisions: { 1: { name: 'Bishop Pass' } } }
    const cell = { is_walkup: true, quota_usage_by_member_daily: { total: 20, remaining: 0 } }
    const [zone] = normalizeYosemite(content, { '2026-07-20': { 1: cell } }, '2026-07-20')
    expect(zone).toMatchObject({ status: 'open', remaining: 0, total: 20 })
  })
})
