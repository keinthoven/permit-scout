// Where booking links go, and what to choose once there.
import { getPreset } from './presets'

export const listingUrl = (permitId) => `https://www.recreation.gov/permits/${permitId}`

export const bookingUrl = (permitId, date) =>
  `${listingUrl(permitId)}/registration/detailed-availability?type=permit&date=${date}`

// Recreation.gov resets the date in the link to today for permitinyo permits,
// whatever parameters it is given.
export const linkLosesDate = (permitId) => getPreset(permitId)?.apiType === 'permitinyo'

// No link can choose the group size or zone, so say what to enter.
// `startingArea` is the district, which campsite permits ask for first.
export function bookingSteps({ permitId, zoneName, groupSize, shortDate, startingArea }) {
  const people = `${groupSize} ${groupSize === 1 ? 'person' : 'people'}`
  return linkLosesDate(permitId)
    ? `Recreation.gov opens on today's date. Choose ${shortDate} and ${people}, then ${zoneName}.`
    : `On Recreation.gov, enter ${people}, then choose ${startingArea ? `the starting area ${startingArea} and ` : ''}${zoneName}.`
}
