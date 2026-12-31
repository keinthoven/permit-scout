// What the month calendar says about each day, for one zone or the whole permit.
import { allowsGroup, groupAvailability } from './groupFit'

// kind sets the color:
//   'open'    - room for the group
//   'limited' - spots left, but too few for the group
//   'full'    - nothing left
//   'lottery' - lottery open now
//   'later'   - goes on sale, or more is released, on a known date
//   'in-person' - walk-up only
//   'none'    - nothing to book
//   'unknown' - couldn't be loaded
//   'past'
// `text` is shown on wide screens, `short` on phones, and `title` is the full
// sentence for screen readers and tooltips.

const NONE = { kind: 'none', text: '–', short: '–', title: 'nothing to book online' }

function shortDate(date, options) {
  const d = new Date(date)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', options)
}

// "Opens Jan 15" → "1/15"
function compactLabel(label) {
  const match = label.match(/([A-Z][a-z]{2}) (\d+)$/)
  if (!match) return null
  const month = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(match[1]) / 3 + 1
  return `${month}/${match[2]}`
}

function releaseCell(label, lotteryOpen) {
  return {
    kind: lotteryOpen ? 'lottery' : 'later',
    text: label,
    short: compactLabel(label) || 'Later',
    title: label,
  }
}

const UNITS = {
  people: ['spot', 'spots'],
  sites: ['site', 'sites'],
  groups: ['group permit', 'group permits'],
}

function zoneCell(zone, groupSize) {
  if (!zone) return NONE
  if (!allowsGroup(zone, groupSize)) return { ...NONE, title: "doesn't take your group size" }

  switch (zone.status) {
    case 'failed':
      return { kind: 'unknown', text: "Couldn't load", short: '?', title: "couldn't be loaded" }
    case 'closed':
      return { ...NONE, text: 'Closed', title: 'closed' }
    case 'walk-up':
      return { kind: 'in-person', text: 'Walk-up', short: 'Walk', title: 'walk-up permits only' }
    case 'not-released': {
      if (zone.releaseLabel) return releaseCell(zone.releaseLabel, zone.lotteryOpen)
      const day = shortDate(zone.releaseDate, { month: 'short', day: 'numeric' })
      const short = shortDate(zone.releaseDate, { month: 'numeric', day: 'numeric' })
      if (!day) return { kind: 'later', text: 'Not yet', short: 'Later', title: 'not released yet' }
      // A total means an earlier batch was released and has sold out.
      return zone.total > 0
        ? { kind: 'later', text: `More ${day}`, short, title: `full now, more released ${day}` }
        : { kind: 'later', text: `Opens ${day}`, short, title: `opens ${day}` }
    }
  }

  const availability = groupAvailability(zone, groupSize)
  if (availability === null) return NONE
  if (availability === 'full') return { kind: 'full', text: 'Full', short: 'Full', title: 'full' }
  if (zone.unlimited) return { kind: 'open', text: 'No limit', short: '✓', title: 'open, no daily limit' }
  const left = `${zone.remaining} ${UNITS[zone.quotaUnit][zone.remaining === 1 ? 0 : 1]} left`
  return {
    kind: availability === 'available' ? 'open' : 'limited',
    text: `${zone.remaining} left`,
    short: String(zone.remaining),
    title: availability === 'available' ? left : `${left}, too few for your group`,
  }
}

function permitCell({ zones, release }, groupSize) {
  if (release && release.phase !== 'released') {
    if (release.phase === 'off-season') return { ...NONE, title: release.headline }
    return releaseCell(release.shortLabel, release.phase === 'lottery-open')
  }
  const cells = zones.filter((z) => allowsGroup(z, groupSize)).map((z) => zoneCell(z, groupSize))
  const count = (kind) => cells.filter((c) => c.kind === kind).length
  const open = count('open')
  if (open > 0) return { kind: 'open', text: `${open} open`, short: String(open), title: `${open} open for your group` }
  // A campsite that didn't load might be open, so don't call the day full.
  if (count('unknown') > 0) return { kind: 'unknown', text: 'Unknown', short: '?', title: "some places couldn't be loaded" }
  if (count('limited') > 0) return { kind: 'limited', text: 'Too few', short: 'Few', title: 'too few spots left for your group' }
  if (count('later') > 0) return { kind: 'later', text: 'More later', short: 'Later', title: 'full now, more released later' }
  if (count('full') > 0) return { kind: 'full', text: 'Full', short: 'Full', title: 'full' }
  if (count('in-person') > 0) return { kind: 'in-person', text: 'Walk-up', short: 'Walk', title: 'walk-up permits only' }
  return NONE
}

// `zoneId` null means the whole permit.
export function calendarCell(day, zoneId, groupSize, today) {
  if (day.date < today) return { kind: 'past', text: '', short: '', title: 'past' }
  return zoneId === null
    ? permitCell(day, groupSize)
    : zoneCell(day.zones.find((z) => z.id === zoneId), groupSize)
}

// Map of zone id to the number of days from today on that fit the group.
export function openDayCounts(days, groupSize, today) {
  const counts = new Map()
  for (const day of days) {
    if (day.date < today) continue
    for (const zone of day.zones) {
      const open = groupAvailability(zone, groupSize) === 'available'
      counts.set(zone.id, (counts.get(zone.id) || 0) + (open ? 1 : 0))
    }
  }
  return counts
}
