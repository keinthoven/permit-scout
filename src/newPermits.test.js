import { describe, expect, it } from 'vitest'
import live from './fixtures/recgov-king-range-enchantments.json'
import { calendarCell } from './calendarDay'
import { groupAvailability } from './groupFit'
import { dayOf } from './monthData'

const ENCHANTMENTS = '233273'
const KING_RANGE = '445864'
const month = (permitId, type, { content, availability }) => ({ permitId, type, content, availability })

describe('Enchantments', () => {
  const { zoneNames, availability } = live.enchantments
  const enchantments = month(ENCHANTMENTS, 'recgov', { content: { zoneNames }, availability })
  const zones = (date, now) => dayOf(enchantments, date, new Date(now)).zones
  const zone = (name, date, now = '2026-05-20T12:00:00-07:00') =>
    zones(date, now).find((z) => z.name.startsWith(name))

  it('leaves out the stock zones and tidies names', () => {
    expect(zones('2026-06-03', '2026-05-20T12:00:00-07:00').map((z) => z.name).sort()).toEqual([
      'Colchuck Zone',
      'Core Enchantment Zone',
      'Eightmile/Caroline Zone',
      'Snow Zone',
      'Stuart Zone',
    ])
  })
  it('counts people in the Core zone', () => {
    const core = zone('Core', '2026-06-03')
    expect(core).toMatchObject({ quotaUnit: 'people', remaining: 2, total: 16 })
    expect(groupAvailability(core, 2)).toBe('available')
    expect(groupAvailability(core, 4)).toBe('limited')
    expect(groupAvailability(zone('Core', '2026-10-26'), 8)).toBe('available')
  })
  it('counts groups elsewhere, including on days Recreation.gov counts in people', () => {
    expect(zone('Snow', '2026-06-03')).toMatchObject({ quotaUnit: 'groups', remaining: 4, total: 4 })
    expect(zone('Snow', '2026-06-08')).toMatchObject({ remaining: 5, total: 5 })
    expect(zone('Colchuck', '2026-10-26')).toMatchObject({ remaining: 3, total: 3 })
    expect(zone('Stuart', '2026-06-03')).toMatchObject({ remaining: 0, total: 3 })
    expect(groupAvailability(zone('Snow', '2026-06-03'), 8)).toBe('available')
    expect(groupAvailability(zone('Snow', '2026-06-03'), 9)).toBe('not-allowed')
  })
  it('shows the lottery, not live counts, until leftovers go on sale April 1', () => {
    const snow = (now) => zone('Snow', '2026-06-03', now)
    expect(snow('2026-02-01T12:00:00-08:00')).toMatchObject({ status: 'not-released', releaseLabel: 'Lottery opens Feb 15' })
    expect(snow('2026-02-20T12:00:00-08:00').lotteryOpen).toBe(true)
    expect(snow('2026-03-20T12:00:00-07:00').releaseLabel).toBe('Leftovers open Apr 1')
    expect(snow('2026-04-01T07:00:00-07:00')).toMatchObject({ status: 'open', remaining: 4 })
  })
  it('says dates outside the season are not booked online', () => {
    const day = dayOf(enchantments, '2027-11-05', new Date('2026-12-31T12:00:00-08:00'))
    expect(day.release.phase).toBe('off-season')
    expect(day.zones.every((z) => z.status === 'no-quota')).toBe(true)
  })
})

describe('King Range', () => {
  const day = (date) => dayOf(month(KING_RANGE, 'permitinyo', live.kingRange), date, new Date('2026-12-30T12:00:00-08:00'))

  it('counts people, up to 3 on a permit', () => {
    const [zone] = day('2027-03-06').zones
    expect(zone).toMatchObject({ name: 'King Range', quotaUnit: 'people', maxGroup: 3, remaining: 17, total: 27 })
    expect(groupAvailability(zone, 3)).toBe('available')
    expect(groupAvailability(zone, 4)).toBe('not-allowed')
  })
  it('opens dates 90 days ahead', () => {
    expect(calendarCell(day('2027-04-10'), '445864001', 2, '2026-12-30').text).toBe('Opens Jan 10')
  })
})
