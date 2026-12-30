import { describe, expect, it } from 'vitest'
import { AREAS } from './areas'
import { computeBooking, localToday } from './bookingCalculator'
import { RELEASE_RULES } from './releaseRules'

const at = (iso) => new Date(iso)
const DEC_29 = at('2026-12-29T20:00:00-08:00')
const subs = AREAS.flatMap((a) => a.subLocations)
const book = (rule, date, now = DEC_29) => computeBooking({ rule }, date, now)

describe('area data', () => {
  it('gives every entry a known rule or walk-up text, and never both', () => {
    for (const s of subs) {
      expect(Boolean(RELEASE_RULES[s.rule]) !== Boolean(s.walkUp), s.id).toBe(true)
      if (s.rule && s.recGovId) expect(s.rule, s.id).toBe(s.recGovId)
    }
  })
  it('gives every entry a label, with and without a trip date', () => {
    for (const s of subs) {
      for (const d of ['', '2027-01-15', '2027-07-15', '2027-12-31', '2028-07-15']) {
        const b = computeBooking(s, d, DEC_29)
        expect(b.label, `${s.id} ${d}`).toBeTruthy()
        expect(JSON.stringify(b), `${s.id} ${d}`).not.toMatch(/undefined|Invalid|NaN|null\./)
      }
    }
  })
})

describe('July 15, 2027 trips, seen on December 29, 2026', () => {
  it.each([
    ['233262', 'Opens Fri, Jan 15, 2027 at 7 AM PT', 17],
    ['445858', 'Opens Fri, Jan 15, 2027', 17],
    ['445857', 'Opens Fri, Jan 15, 2027 at 7 AM PT', 17],
    ['4675343', 'Opens Fri, Jan 15, 2027', 17],
    ['445859', 'Lottery runs Sun, Jan 17 to Sat, Jan 23, 2027', 19],
    ['233396', 'Opens Wed, Jan 27, 2027 at 9 AM CT', 29],
    ['4675333', 'Opens Mon, Feb 15, 2027 at 8 AM MT', 48],
    ['4675337', 'Lottery runs Mon, Feb 15 to Sun, Feb 28, 2027 at 5 PM MST', 48],
    ['233273', 'Lottery runs Mon, Feb 15 at 7 AM PT to Mon, Mar 1, 2027', 48],
    ['234652', 'Lottery runs Mon, Mar 1 to Wed, Mar 31, 2027', 62],
    ['4675318', 'Opens Tue, Mar 2, 2027 at 8 AM MT', 63],
    ['233359', 'Opens Thu, Apr 15, 2027 at 7 AM PT', 107],
    ['445864', 'Opens Fri, Apr 16, 2027 at 7 AM PT', 108],
    ['4675339', 'Opens Sat, Jun 5, 2027 at 10 AM MT', 158],
    ['havasupai', 'Opens Mon, Feb 1, 2027 at 8 AM MST', 34],
  ])('%s: %s', (rule, label, days) => {
    expect(book(rule, '2027-07-15')).toMatchObject({ label, daysUntil: days })
  })
})

describe('lotteries', () => {
  it('counts down to closing while open, instead of skipping a year', () => {
    const b = book('233273', '', at('2027-02-20T12:00:00-08:00'))
    expect(b).toMatchObject({ status: 'lottery-open', daysUntil: 9, urgency: 'soon' })
    expect(book('233273', '', at('2027-03-02T12:00:00-08:00')).status).toBe('closed')
    expect(book('233273', '', at('2027-04-01T07:00:00-07:00')).status).toBe('open-now')
    expect(book('233273', '', at('2027-11-05T12:00:00-07:00')).label).toContain('2028')
  })
  it('closes the Grand Canyon lottery for May at 5 PM MST on January 1', () => {
    expect(book('4675337', '2027-05-10')).toMatchObject({ status: 'lottery-open', daysUntil: 3, urgency: 'critical' })
    expect(book('4675337', '2027-05-10', at('2027-01-01T17:01:00-07:00')).status).toBe('closed')
    expect(book('4675337', '2027-05-10', at('2027-02-01T08:00:00-07:00')).status).toBe('open-now')
    expect(book('4675337', '2028-05-10').label).toContain("aren't published")
  })
  it('switches Half Dome to the daily lottery after March', () => {
    expect(book('234652', '2027-07-15', at('2027-05-01T12:00:00-07:00')).label).toBe('Daily lottery runs Tue, Jul 13, 2027')
  })
})

describe('batches and seasons', () => {
  it('uses the previous year for winter batches', () => {
    expect(book('4675333', '2028-02-10').label).toBe('Opens Fri, Oct 15, 2027 at 8 AM MT')
    expect(book('4675339', '2027-02-10').status).toBe('open-now')
  })
  it('does not call an out-of-season date open', () => {
    expect(book('233262', '2027-12-10').status).toBe('off-season')
    expect(book('233396', '2027-10-10').status).toBe('off-season')
    expect(book('445858', '2027-11-28').status).toBe('upcoming')
    expect(book('445858', '2027-11-29').status).toBe('off-season')
  })
})

it('uses the local calendar date for today', () => {
  expect(localToday(new Date(2026, 11, 29, 21, 0))).toBe('2026-12-29')
})
