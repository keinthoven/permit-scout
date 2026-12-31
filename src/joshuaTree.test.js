import { describe, expect, it } from 'vitest'
import live from './fixtures/recgov-joshua-tree.json'
import { bookingSteps } from './booking'
import { calendarCell } from './calendarDay'
import { groupAvailability } from './groupFit'
import { dayOf } from './monthData'

const ID = '4675329'
const day = (month, date, now = '2026-12-31T12:00:00-08:00') =>
  dayOf(
    { permitId: ID, type: 'permititinerary', content: live.content, availability: live.availability[month] },
    date,
    new Date(now)
  )
const zone = (d, name) => d.zones.find((z) => z.name.includes(name))

describe('Joshua Tree', () => {
  const march = day('march', '2027-03-13')

  it('lists campsites in number order and leaves out hidden ones', () => {
    expect(march.zones.filter((z) => z.quotaUnit === 'sites').map((z) => z.name.split('#')[1])).toEqual(['1', '2', '10', '12'])
  })
  it('counts one group per campsite, with each campsite\'s own group limit', () => {
    const one = zone(march, 'Campsite #10')
    expect(one).toMatchObject({ quotaUnit: 'sites', remaining: 1, total: 1, maxGroup: 4, unlimited: false })
    expect(groupAvailability(one, 4)).toBe('available')
    expect(groupAvailability(one, 5)).toBe('not-allowed')
    expect(zone(march, 'Campsite #12').remaining).toBe(0)
  })
  it('shows zones as unlimited, except Pine City', () => {
    const rock = zone(march, 'Black Rock')
    expect(rock).toMatchObject({ quotaUnit: 'groups', unlimited: true, maxGroup: 12 })
    expect(groupAvailability(rock, 12)).toBe('available')
    expect(groupAvailability(rock, 13)).toBe('not-allowed')
    expect(calendarCell(march, rock.id, 2, '2026-12-31').text).toBe('No limit')
    expect(zone(march, 'Pine City')).toMatchObject({ quotaUnit: 'groups', unlimited: false, total: 2, remaining: 0 })
    expect(zone(day('march', '2027-03-12'), 'Pine City').remaining).toBe(2)
  })
  it('holds dates more than 6 months out, even though live data already has counts', () => {
    const july = day('july', '2027-07-05')
    expect(july.zones.every((z) => z.status === 'not-released')).toBe(true)
    expect(calendarCell(july, zone(july, 'Black Rock').id, 2, '2026-12-31').text).toBe('Opens Jan 5')
    expect(zone(day('july', '2027-07-05', '2027-01-06T12:00:00-08:00'), 'Black Rock').status).toBe('open')
  })
  it('names the starting area to pick on Recreation.gov', () => {
    expect(
      bookingSteps({ permitId: ID, zoneName: 'Pine City Zone', groupSize: 2, shortDate: 'Fri, Mar 12', startingArea: 'Joshua Tree Overnight Backpacking' })
    ).toBe('On Recreation.gov, enter 2 people, then choose the starting area Joshua Tree Overnight Backpacking and Pine City Zone.')
  })
})
