import { describe, expect, it } from 'vitest'
import { AREAS } from './areas'
import { TODAY_STATUSES, bookableToday, bookableTodayByArea, compareToday } from './bookableToday'

const at = (iso) => new Date(iso)
const DEC_29 = at('2026-12-29T20:00:00-08:00')
const book = (rule, now = DEC_29) => bookableToday({ rule }, typeof now === 'string' ? at(now) : now)
const text = (b) => [b.headline, ...b.lines].join(' ')

describe('December 29, 2026', () => {
  it('shows how far ahead rolling permits are on sale', () => {
    const inyo = book('233262')
    expect(inyo).toMatchObject({ status: 'on-sale', headline: 'Booking through June 29' })
    expect(inyo.lines[0]).toBe('June 30 opens tomorrow at 7 AM PT. Dates on sale may already be full.')
    expect(inyo.bar).toMatchObject({ start: 'May 1', end: 'Nov 1', left: 0 })
    expect(Math.round(inyo.bar.width)).toBe(32)
  })
  it('does not count a date as on sale on its opening day when no hour is published', () => {
    const sierra = book('445858')
    expect(sierra.headline).toBe('Booking through June 28')
    expect(sierra.lines[0]).toContain('June 29 opens today.')
    expect(book('445858', '2026-12-30T00:01:00-08:00').headline).toBe('Booking through June 29')
  })
  it('puts the open lottery first, then leftovers and the next one', () => {
    expect(book('445859')).toMatchObject({
      status: 'lottery-open',
      headline: 'Apply by Jan 2 for June 20–26',
      lines: [
        'Earlier dates: leftovers are first come, first served through June 12.',
        'Leftovers for June 13–19 open Jan 1 at 9 AM PT.',
        'Next lottery opens Jan 3 for June 27 – July 3.',
      ],
    })
    expect(book('4675337').headline).toBe('Apply by Jan 1 at 5 PM MST for May 1–31')
  })
  it('counts down to seasons that are not on sale', () => {
    expect(book('4675320')).toMatchObject({
      status: 'not-yet',
      headline: '2027 season opens March 1',
      lines: ['8 AM MT, 62 days from now'],
    })
    expect(book('233273').headline).toBe('Lottery opens Feb 15')
  })
  it('gives no hour or countdown for an unconfirmed date', () => {
    const b = book('4675311')
    expect(b.headline).toBe('2027 season expected April 6')
    expect(text(b)).toContain("isn't confirmed")
    expect(text(b)).not.toMatch(/AM|days from now/)
  })
  it('sorts on sale, then lottery, then not yet, then walk-up', () => {
    const byArea = bookableTodayByArea(AREAS, DEC_29)
    const statuses = Object.values(byArea).map((a) => a.best).sort(compareToday).map((b) => b.status)
    expect([...new Set(statuses)]).toEqual(TODAY_STATUSES)
    // Half Dome is not on sale yet, but Yosemite's lottery is open.
    expect(byArea['yosemite-wilderness'].best.status).toBe('lottery-open')
  })
})

describe('later in the year', () => {
  it('moves a yearly lottery through each phase', () => {
    expect(book('233273', '2027-02-20T12:00:00-08:00').headline).toBe('Apply by March 1 for the 2027 season')
    expect(book('233273', '2027-03-02T12:00:00-08:00')).toMatchObject({ title: 'Lottery closed', headline: 'Leftovers open April 1' })
    expect(book('233273', '2027-04-01T07:00:00-07:00').headline).toBe('Booking through Oct 31')
    expect(text(book('233273', '2027-11-05T12:00:00-07:00'))).toContain('2028')
  })
  it('switches Half Dome to the daily lottery', () => {
    expect(book('234652', '2027-07-15T12:00:00-07:00').headline).toBe('Apply today for July 17')
  })
  it('names the next season once this one is fully on sale', () => {
    const b = book('445857', '2027-07-15T12:00:00-07:00')
    expect(b.headline).toBe('Booking through Sep 25')
    expect(b.lines[0]).toContain('2028 season starts opening Nov 28 at 7 AM PT.')
    expect(b.bar.left + b.bar.width).toBeCloseTo(100)
    expect(book('445857', '2027-10-05T12:00:00-07:00').headline).toBe('2028 season starts opening Nov 28')
  })
  it('does not claim an unconfirmed release happened', () => {
    expect(book('4675311', '2027-04-20T12:00:00-07:00')).toMatchObject({ status: 'not-yet', title: 'Not confirmed' })
  })
  it('has an answer for every permit on every day', () => {
    for (let t = DEC_29.getTime(); t < at('2027-12-31T20:00:00-08:00').getTime(); t += 5 * 86400000) {
      const answers = Object.values(bookableTodayByArea(AREAS, new Date(t)))
      for (const b of answers.flatMap((a) => Object.values(a.subs))) {
        expect(b.headline).toBeTruthy()
        expect(JSON.stringify(b)).not.toMatch(/undefined|Invalid|NaN|null (at|for)/)
      }
    }
  }, 30000)
})
