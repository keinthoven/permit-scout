import { describe, expect, it } from 'vitest'
import live from './fixtures/recgov-2026-12-29.json'
import { normalizeRecgov, normalizeYosemite } from './normalize'
import { applyRelease, getRelease, monthsBefore } from './releaseRules'

const DESOLATION = '233261'
const INYO = '233262'
const HOOVER = '445856'
const YOSEMITE = '445859'
const RMNP = '4675320'
const CASCADES = '4675311'

const at = (iso) => new Date(iso)
const DEC_29 = at('2026-12-29T20:00:00-08:00')
const phase = (id, date, now) => getRelease(id, date, at(now)).phase

describe('monthsBefore', () => {
  it('uses calendar months', () => {
    expect(monthsBefore('2027-07-15', 6)).toBe('2027-01-15')
    expect(monthsBefore('2027-01-15', 6)).toBe('2026-07-15')
  })
  it('moves to the 1st when the month is too short', () => {
    expect(monthsBefore('2027-08-31', 6)).toBe('2027-03-01')
    expect(monthsBefore('2027-08-28', 6)).toBe('2027-02-28')
  })
})

describe('six-month permits', () => {
  it('matches what was live on Dec 29: June 29 on sale, June 30 not', () => {
    for (const id of [DESOLATION, INYO, HOOVER]) {
      expect(getRelease(id, '2027-06-29', DEC_29).phase).not.toBe('upcoming')
      expect(getRelease(id, '2027-06-30', DEC_29).phase).toBe('upcoming')
    }
  })
  it('opens Inyo at exactly 7 AM Pacific', () => {
    expect(phase(INYO, '2027-07-15', '2027-01-14T23:59:00-08:00')).toBe('upcoming')
    expect(phase(INYO, '2027-07-15', '2027-01-15T06:59:00-08:00')).toBe('today')
    expect(phase(INYO, '2027-07-15', '2027-01-15T07:00:00-08:00')).toBe('released')
  })
  it('gives no hour when none is confirmed', () => {
    for (const id of [DESOLATION, HOOVER]) {
      const r = getRelease(id, '2027-07-15', DEC_29)
      expect(r.headline).toBe('Not on sale yet. Opens Fri, Jan 15, 2027')
      expect(getRelease(id, '2027-07-15', at('2027-01-15T12:00:00-08:00')).headline).toBe('Opens today')
      expect(phase(id, '2027-07-15', '2027-01-16T00:01:00-08:00')).toBe('released')
    }
  })
  it('mentions the later batch until it is released', () => {
    expect(getRelease(INYO, '2027-07-15', at('2027-06-30T12:00:00-07:00')).later).toContain('Thu, Jul 1 at 7 AM PT')
    expect(getRelease(INYO, '2027-07-15', at('2027-07-01T07:00:00-07:00')).later).toBeNull()
    expect(getRelease(HOOVER, '2027-06-01', DEC_29).later).toBeNull()
  })
})

describe('Yosemite lottery', () => {
  const on = (now) => phase(YOSEMITE, '2027-07-15', now)
  it('moves through each phase', () => {
    expect(on('2027-01-16T23:59:00-08:00')).toBe('upcoming')
    expect(on('2027-01-17T00:01:00-08:00')).toBe('lottery-open')
    expect(on('2027-01-23T23:59:00-08:00')).toBe('lottery-open')
    expect(on('2027-01-24T00:00:00-08:00')).toBe('drawing')
    expect(on('2027-01-29T08:59:00-08:00')).toBe('drawing')
    expect(on('2027-01-29T09:00:00-08:00')).toBe('released')
  })
  it('uses Sunday to Saturday entry weeks', () => {
    const label = (d) => getRelease(YOSEMITE, d, DEC_29).shortLabel
    expect(label('2027-06-19')).toBe('Leftovers open Jan 1')
    expect(label('2027-06-20')).toBe('Lottery closes Jan 2')
    expect(label('2027-06-26')).toBe('Lottery closes Jan 2')
    expect(label('2027-06-27')).toBe('Lottery opens Jan 3')
  })
  it('says winter dates are not booked online', () => {
    const zones = [{ id: 'a', status: 'open', total: 18, remaining: 18 }]
    const r = applyRelease(zones, YOSEMITE, '2027-02-01', DEC_29)
    expect(r.release.phase).toBe('off-season')
    expect(r.zones[0].status).toBe('no-quota')
  })
})

describe('annual releases', () => {
  it('opens Rocky Mountain on March 1 at 8 AM Mountain', () => {
    expect(phase(RMNP, '2027-07-15', '2027-03-01T07:59:00-07:00')).toBe('today')
    expect(phase(RMNP, '2027-07-15', '2027-03-01T08:00:00-07:00')).toBe('released')
  })
  it('uses the first Tuesday in April for Central Cascades and flags unconfirmed years', () => {
    const r = getRelease(CASCADES, '2027-07-15', DEC_29)
    expect(r.headline).toBe('Not on sale yet. Opens Tue, Apr 6, 2027 at 7 AM PT')
    expect(r.detail).toBeNull()
    expect(getRelease(CASCADES, '2028-07-15', DEC_29).detail).toContain('confirmed')
    expect(getRelease(CASCADES, '2026-07-15', DEC_29).phase).toBe('released')
  })
})

describe('applyRelease with live responses', () => {
  const allUnreleased = ({ zones, release }) => {
    expect(zones.length).toBeGreaterThan(0)
    expect(zones.every((z) => z.status === 'not-released' && z.remaining === null)).toBe(true)
    expect(release.headline).toBeTruthy()
  }
  it('does not show unreleased dates as available or sold out', () => {
    const d = '2027-07-15'
    allUnreleased(applyRelease(normalizeRecgov(live.desolation.unreleased, {}, d), DESOLATION, d, DEC_29))
    allUnreleased(applyRelease(normalizeRecgov(live.cascades.unreleased, {}, d), CASCADES, d, DEC_29))
    const y = normalizeYosemite(live.yosemite.content, live.yosemite.availability, d)
    expect(y.every((z) => z.status === 'open')).toBe(true) // what the app used to show
    allUnreleased(applyRelease(y, YOSEMITE, d, DEC_29))
  })
  it('keeps live counts for released dates', () => {
    const d = '2027-06-29'
    const zones = normalizeRecgov(live.desolation.released, {}, d)
    expect(applyRelease(zones, DESOLATION, d, DEC_29).zones).toBe(zones)
  })
  it('trusts real quota over a rule that says "not yet"', () => {
    const zones = [{ id: 'a', status: 'open', total: 5, remaining: 2 }]
    expect(applyRelease(zones, DESOLATION, '2027-07-15', DEC_29)).toEqual({ zones, release: null })
  })
  it('leaves permits without a rule alone, and never calls 0 of 0 sold out', () => {
    const zones = normalizeRecgov(live.desolation.unreleased, {}, '2027-07-15')
    expect(zones.every((z) => z.status === 'no-quota')).toBe(true)
    expect(applyRelease(zones, '999', '2027-07-15', DEC_29)).toEqual({ zones, release: null })
  })
})
