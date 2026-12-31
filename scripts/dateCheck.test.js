import { describe as group, expect, it } from 'vitest'
import saved from './saved-dates.json'
import { AREAS } from '../src/areas.js'
import { PERMITS, describe, diffDates, findingsFor, fingerprint, nextYearly, permitsToCheck, readDates } from './dateCheck.js'

const CASCADES = '4675311'
const announced = [{ start: 'April 6, 2027', end: '', what: 'On sale' }]

group('date check', () => {
  it('covers every Recreation.gov permit in the app, with a saved copy of each', () => {
    const inApp = AREAS.flatMap((a) => a.subLocations.map((s) => s.recGovId)).filter(Boolean)
    expect(Object.keys(PERMITS).sort()).toEqual([...new Set(inApp)].sort())
    expect(Object.keys(saved).sort()).toEqual(Object.keys(PERMITS).sort())
  })

  it('refuses an answer that is not a listing', () => {
    expect(() => readDates({ error: 'busy' })).toThrow()
    expect(() => readDates({ payload: {} })).toThrow()
  })

  it('reads the Point Reyes booking windows', () => {
    const read = (Facilities) => readDates({ campground: { facility_description_map: { Facilities } } }, '233359')
    const listing = (days) => `<p><strong>BOOKING WINDOWS</strong></p><p>Release at 7AM.</p>
      <p><strong>SKY CAMP</strong>&nbsp;</p><ul><li>${days} days = site # 1.\u00a0</li></ul>
      <p><strong>More facility information:</strong></p><p>Not a rule.</p>`
    expect(read(listing(14)).map((d) => d.what)).toEqual(['Release at 7AM.', 'SKY CAMP: 14 days = site # 1.'])
    expect(diffDates(read(listing(14)), read(listing(7)))).toMatchObject({
      removed: [{ what: 'SKY CAMP: 14 days = site # 1.' }],
      added: [{ what: 'SKY CAMP: 7 days = site # 1.' }],
    })
    expect(() => read('<p>Rewritten</p>')).toThrow()
  })

  it('reads a quota season that is only given as text', () => {
    const quota_details = '<p>The quota season is from the <b>Friday before Memorial Day to September 30</b> each year.</p><p>Quota season permits are issued in person.</p>'
    expect(readDates({ payload: { name: 'x', description: { quota_details } } })).toEqual([
      { start: '', end: '', what: 'The quota season is from the Friday before Memorial Day to September 30 each year.' },
    ])
  })

  it('ignores order, spacing and markup', () => {
    const list = (dates) => readDates({ payload: { name: 'x', important_dates: dates } })
    const a = { start_date: 'May 1, 2027', end_date: '', description: '<b>Season</b>  opens' }
    const b = { start_date: 'June 1, 2027', end_date: '', description: 'B' }
    expect(diffDates(list([a, b]), list([b, { ...a, description: 'Season opens' }]))).toEqual({ removed: [], added: [] })
  })

  it('checks everything on Mondays and only what is due soon on other days', () => {
    const none = { [CASCADES]: [], 234652: [], 233273: announced, 4675318: announced }
    expect(permitsToCheck('2027-01-04', none)).toHaveLength(Object.keys(PERMITS).length)
    expect(permitsToCheck('2027-01-05', none)).toEqual([])
    expect(permitsToCheck('2027-02-09', none)).toEqual(['234652'])
    expect(permitsToCheck('2027-03-16', none)).toContain(CASCADES)
    expect(permitsToCheck('2027-03-16', { ...none, [CASCADES]: announced })).not.toContain(CASCADES)
  })

  it('takes the expected day from the release rules and moves on a year after it', () => {
    expect(nextYearly(CASCADES, '2027-04-20')).toEqual({ year: 2027, expected: '2027-04-06' })
    expect(nextYearly(CASCADES, '2027-06-01')).toEqual({ year: 2028, expected: '2028-04-04' })
  })

  it('reports a change, and an expected day that passes with no news', () => {
    expect(findingsFor('2027-03-20', { [CASCADES]: [] }, { [CASCADES]: announced })).toMatchObject([
      { kind: 'changed', added: announced, removed: [] },
    ])
    expect(findingsFor('2027-04-06', { [CASCADES]: [] }, { [CASCADES]: [] })).toEqual([])
    const [late] = findingsFor('2027-04-07', { [CASCADES]: [] }, { [CASCADES]: [] })
    expect(late).toMatchObject({ kind: 'overdue', year: 2027 })
    // Reported once: the fingerprint doesn't move from day to day.
    const [later] = findingsFor('2027-04-20', { [CASCADES]: [] }, { [CASCADES]: [] })
    expect(fingerprint(later)).toBe(fingerprint(late))
    expect(describe(late)).toContain('Central Cascades')
  })
})
