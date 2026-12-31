import { describe, expect, it } from 'vitest'
import { bookingSteps, bookingUrl } from './booking'

describe('booking links', () => {
  it('carries the chosen date', () => {
    expect(bookingUrl('233261', '2027-06-19')).toBe(
      'https://www.recreation.gov/permits/233261/registration/detailed-availability?type=permit&date=2027-06-19'
    )
  })

  it('names the group and zone when the link keeps the date', () => {
    expect(
      bookingSteps({ permitId: '233261', zoneName: '34 Susie', groupSize: 6, shortDate: 'Sat, Jun 19' })
    ).toBe('On Recreation.gov, enter 6 people, then choose 34 Susie.')
  })

  it('also names the date when Recreation.gov resets it', () => {
    expect(
      bookingSteps({ permitId: '445859', zoneName: 'Alder Creek', groupSize: 1, shortDate: 'Thu, Jun 10' })
    ).toBe("Recreation.gov opens on today's date. Choose Thu, Jun 10 and 1 person, then Alder Creek.")
  })
})
