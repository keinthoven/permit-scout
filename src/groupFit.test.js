import { describe, expect, it } from 'vitest'
import live from './fixtures/recgov-group-limits.json'
import { groupAvailability, groupLimitReason, readGroupLimits } from './groupFit'
import { normalizeRecgov, normalizeRmnp, normalizeYosemite } from './normalize'
import { getPreset } from './presets'

const DATE = '2027-07-15'
const SIZES = [1, 4, 7, 8, 12, 13]
const results = (zone) => SIZES.map((n) => groupAvailability(zone, n))
const no = 'not-allowed'

// Site limits are from Recreation.gov. The counts are made up, because no
// summer 2027 counts exist before the March 1 release.
function rmnp(sitesLeft, peopleLeft = 99) {
  const cell = (remaining) => ({ [DATE]: { total: 6, remaining } })
  const payload = {
    quota_type_maps: {
      QuotaUsageByMemberDaily: cell(peopleLeft),
      ConstantQuotaUsageDaily: cell(sitesLeft),
    },
  }
  const { divisions } = live.rmnpContent
  const perDivision = Object.fromEntries(Object.keys(divisions).map((id) => [id, payload]))
  const zones = normalizeRmnp(live.rmnpContent, perDivision, DATE)
  return (name) => zones.find((z) => z.name.startsWith(name))
}

describe('Rocky Mountain campsites', () => {
  it('needs one campsite, whatever the group size, within the site limits', () => {
    const site = rmnp(1)
    const yes = 'available'
    expect(results(site('Goblins Forest'))).toEqual([yes, yes, yes, no, no, no])
    expect(results(site('Aspen Meadow Group'))).toEqual([no, no, no, yes, yes, no])
    expect(groupAvailability(site('Boulderfield 1'), 3)).toBe(yes)
    expect(groupAvailability(site('Boulderfield 1'), 4)).toBe(no)
  })
  it('is full when no campsites are left, even if the people count is not zero', () => {
    expect(rmnp(0)('Goblins Forest')).toMatchObject({ remaining: 0 })
    expect(groupAvailability(rmnp(0)('Goblins Forest'), 4)).toBe('full')
  })
  it('says why a site is ruled out', () => {
    const site = rmnp(1)
    expect(groupLimitReason(site('Aspen Meadow Group'), 4)).toBe('Groups of 8 to 12 only')
    expect(groupLimitReason(site('Goblins Forest'), 8)).toBe('Up to 7 people only')
    expect(groupLimitReason(site('Goblins Forest'), 4)).toBeNull()
  })
  it('shows the booking limit where the description is missing it or disagrees', () => {
    const site = rmnp(1)
    expect(site('Goblins Forest').capacityLabel).toBe('1–7 people per site')
    expect(site('Boulderfield 2').capacityLabel).toBe('1–5 people')
    expect(site('Tonahutu Meadows').capacityLabel).toBe('1–7 people')
    expect(site('Mirror Lake').capacityLabel).toBe('1–7 people')
  })
})

describe('Central Cascades group permits', () => {
  const zones = normalizeRecgov(live.cascadesAug5, {}, '2026-08-05', getPreset('4675311'))
  const count = (size) => zones.filter((z) => groupAvailability(z, size) === 'available').length

  it('counts the same 35 trailheads for every group up to 12', () => {
    expect(SIZES.map(count)).toEqual([35, 35, 35, 35, 35, 0])
  })
  it('never says limited', () => {
    expect(zones.some((z) => SIZES.some((n) => groupAvailability(z, n) === 'limited'))).toBe(false)
  })
})

describe('permits that count people', () => {
  const day = (remaining) => ({
    payload: { availability: { 1: { division_id: '1', date_availability: { [DATE]: { total: 14, remaining } } } } },
  })
  const desolation = (remaining) => normalizeRecgov(day(remaining), {}, DATE, getPreset('233261'))[0]

  it('needs a spot for everyone', () => {
    expect(results(desolation(5))).toEqual(['available', 'available', 'limited', 'limited', 'limited', no])
    expect(groupAvailability(desolation(4), 4)).toBe('available')
    expect(groupAvailability(desolation(0), 4)).toBe('full')
  })
  it('treats unlimited quota as available', () => {
    expect(groupAvailability(desolation(900000), 12)).toBe('available')
  })
  it('compares people, with no limit, for permits entered by ID', () => {
    const [zone] = normalizeRecgov(day(14), {}, DATE, null)
    expect(groupAvailability(zone, 13)).toBe('available')
    expect(groupAvailability(zone, 15)).toBe('limited')
  })
  it('uses the lower limit at Yosemite cross-country trailheads', () => {
    const limits = Object.fromEntries(
      normalizeYosemite(live.yosemiteContent, {}, DATE).map((z) => [z.name, z.maxGroup])
    )
    expect(limits).toEqual({ 'Cathedral Lakes': 15, 'Budd Creek (cross-country only)': 8 })
  })
  it('applies a permit-wide limit to each entry point', () => {
    expect(normalizeYosemite(live.hooverContent, {}, DATE)[0].maxGroup).toBe(15)
  })
})

describe('groupAvailability and readGroupLimits', () => {
  it('has no answer for dates that are not open or have no count', () => {
    for (const status of ['not-released', 'failed', 'closed', 'walk-up', 'no-quota']) {
      expect(groupAvailability({ status, remaining: 5, quotaUnit: 'people' }, 2)).toBeNull()
    }
    expect(groupAvailability({ status: 'open', remaining: null, quotaUnit: 'people' }, 2)).toBeNull()
  })
  it('ignores inactive rules and permits without rules', () => {
    const none = { minGroup: null, maxGroup: null }
    const rules = [{ division_id: 'a', name: 'MaxGroupSize', value: 3, inactive: true }]
    expect(readGroupLimits({ rules })('a')).toEqual(none)
    expect(readGroupLimits({})('a')).toEqual(none)
  })
})
