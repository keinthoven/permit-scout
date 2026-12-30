// Turns the shared release rules into what a Trip Planner card shows:
//   status:    'open-now' | 'upcoming' | 'today' | 'lottery-open' | 'closed' |
//              'off-season' | 'walk-up' | 'no-trip-date' | 'unknown'
//   label:     main line, e.g. "Opens Fri, Jan 15, 2027 at 7 AM PT"
//   details:   smaller lines under it
//   daysUntil: days to the next date to act on, or null
//   urgency:   'critical' | 'soon' | 'later' | 'none'

import { RELEASE_RULES, daysUntil, getRelease } from './releaseRules'

const pad = (n) => String(n).padStart(2, '0')

// Today on the user's own calendar. toISOString() would give tomorrow's date
// during a US evening.
export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function urgencyFromDays(days) {
  if (days == null || days < 0) return 'none'
  if (days <= 7) return 'critical'
  if (days <= 30) return 'soon'
  return 'later'
}

function result(status, label, details = [], days = null) {
  return {
    status,
    label,
    details: details.filter(Boolean),
    daysUntil: days,
    urgency: urgencyFromDays(days),
  }
}

// Without a trip date, a once-a-year release still has one next date: the one
// for the current or upcoming season.
function nextSeasonDate(rule, now) {
  if (rule.type !== 'annual' && rule.type !== 'annual-lottery') return null
  const today = localToday(now)
  const thisYear = `${today.slice(0, 4)}-${rule.season.end}`
  return today <= thisYear ? thisYear : `${Number(today.slice(0, 4)) + 1}-${rule.season.end}`
}

const GENERAL_RULE = {
  'months-ahead': (r) => `Opens ${r.months} months ahead`,
  'days-ahead': (r) => `Opens ${r.days} days ahead`,
  'weekly-lottery': () => 'Weekly lottery, about 24 weeks ahead',
  'monthly-lottery': () => 'Monthly lottery, about 4 months ahead',
  batches: () => 'Released in batches through the year',
}

export function computeBooking(sub, tripDate = '', now = new Date()) {
  if (sub.walkUp) return result('walk-up', sub.walkUp.label, [sub.walkUp.detail])

  const rule = RELEASE_RULES[sub.rule]
  const entryDate = tripDate || nextSeasonDate(rule, now)
  if (!entryDate) {
    return result('no-trip-date', GENERAL_RULE[rule.type](rule), [
      'Set a trip date to see when to book.',
      rule.note,
    ])
  }

  const release = getRelease(sub.rule, entryDate, now)
  if (!release || release.phase === 'off-season') {
    return result('off-season', 'Outside the booking season', [
      rule.offSeason || rule.offSeasonNote || 'Check the listing for how permits work on this date.',
    ])
  }

  // A later-batch date only means something for a specific trip.
  const later = tripDate ? release.later : null
  if (release.phase === 'released') {
    return result('open-now', 'On sale now', ['Popular dates may be sold out.', later, rule.note])
  }

  const status = { drawing: 'closed' }[release.phase] || release.phase
  const days = release.actionDate ? daysUntil(release.actionDate, rule.timezone, now) : null
  return result(status, release.when, [release.detail, later, rule.note], days)
}

// Soft, pastel palette — easy on the eye, low contrast tints with darker
// text. The `mapFill` colors are used by the Leaflet polygon styling.
export const URGENCY_STYLES = {
  critical: {
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    text: 'text-rose-800',
    badge: 'bg-rose-200 text-rose-900',
    mapFill: '#FDA4AF', // rose-300
    label: 'Act now',
  },
  soon: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-800',
    badge: 'bg-amber-200 text-amber-900',
    mapFill: '#FCD34D', // amber-300
    label: 'Soon',
  },
  later: {
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    text: 'text-sky-800',
    badge: 'bg-sky-200 text-sky-900',
    mapFill: '#7DD3FC', // sky-300
    label: 'Later',
  },
  none: {
    bg: 'bg-stone-50',
    border: 'border-stone-200',
    text: 'text-stone-700',
    badge: 'bg-stone-200 text-stone-700',
    mapFill: '#A7C9A4', // soft sage
    label: '',
  },
}
