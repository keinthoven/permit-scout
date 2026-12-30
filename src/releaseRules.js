// When does each built-in permit go on sale for a given entry date?
//
// Recreation.gov doesn't reliably mark unreleased dates: Desolation reports a
// quota of 0, Central Cascades, Inyo, Hoover and RMNP report nothing, and
// Yosemite reports its full quota. So the release date is worked out here.
//
// Real quota in the live data beats a rule, so a stale rule can't hide permits
// that are on sale. Yosemite is the exception (quotaBeforeRelease), because its
// live data shows quota before the lottery.
//
// Recheck these every season. Leave `time` null when no official page gives an
// hour; never guess one. Season dates are MM-DD.

const PT = 'America/Los_Angeles'
const MT = 'America/Denver'

export const RELEASE_RULES = {
  // Desolation. Outside quota season permits are unlimited but still open
  // 6 months ahead, so there is no season limit here.
  233261: { type: 'months-ahead', months: 6, time: null, timezone: PT },
  // Inyo NF
  233262: {
    type: 'months-ahead',
    months: 6,
    time: '07:00',
    timezone: PT,
    season: { start: '05-01', end: '11-01' },
    later: { share: '40%', daysAhead: 14, time: '07:00' },
  },
  // Hoover. The second half is only held back in quota season.
  445856: {
    type: 'months-ahead',
    months: 6,
    time: null,
    timezone: PT,
    later: {
      share: '50%',
      daysAhead: 3,
      time: '07:00',
      season: { start: '06-15', end: '10-15' },
    },
  },
  // Yosemite. Live bookings show lottery weeks covering Sunday to Saturday
  // entry dates, although nps.gov says Saturday to Friday.
  445859: {
    type: 'weekly-lottery',
    weeksAhead: 25, // lottery-opening Sunday to entry-week Sunday
    leftoverDays: 12, // lottery-opening Sunday to first-come, first-served Friday
    time: '09:00',
    timezone: PT,
    quotaBeforeRelease: true,
    season: { start: '04-30', end: '10-24' },
    offSeason: 'Outside the reservation season, permits are self-registered in the park.',
    later: { share: '40%', daysAhead: 7, time: '07:00' },
  },
  // Rocky Mountain NP
  4675320: {
    type: 'annual',
    month: 3,
    day: 1,
    time: '08:00',
    timezone: MT,
    season: { start: '05-01', end: '10-31' },
  },
  // Central Cascades
  4675311: {
    type: 'annual',
    month: 4,
    firstWeekday: 2, // first Tuesday
    time: '07:00',
    timezone: PT,
    confirmedYears: [], // add a year once Recreation.gov publishes its date
    season: { start: '06-15', end: '10-15' },
    later: { share: '60%', daysAhead: 7, time: '07:00' },
  },
}

// ─── Date helpers. Calendar dates are 'YYYY-MM-DD' strings throughout. ───────

const pad = (n) => String(n).padStart(2, '0')
const toYmd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const utc = (ymd) => new Date(`${ymd}T00:00:00Z`)

export function addDays(ymd, days) {
  const d = utc(ymd)
  d.setUTCDate(d.getUTCDate() + days)
  return toYmd(d)
}

// First day on which "today + months" reaches the entry date. When the month is
// too short (Aug 31 less 6 months), that is the 1st of the following month.
export function monthsBefore(ymd, months) {
  const [y, m, d] = ymd.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(y, m - months, 0)).getUTCDate()
  return toYmd(new Date(Date.UTC(y, m - 1 - months, 1 + Math.min(d - 1, daysInMonth))))
}

function firstWeekdayOf(year, month, weekday) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  return `${year}-${pad(month)}-${pad(1 + ((weekday - first + 7) % 7))}`
}

// The current date and time on the clock in `timezone`, as 'YYYY-MM-DD HH:MM',
// so it can be compared directly with a release date and time.
function clockIn(timezone, now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  )
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`
}

function formatDay(ymd, withYear = false) {
  return utc(ymd).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

function formatShort(ymd) {
  return utc(ymd).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
}

function formatTime(time, timezone) {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  const minutes = m ? `:${pad(m)}` : ''
  return ` at ${((h + 11) % 12) + 1}${minutes} ${h < 12 ? 'AM' : 'PM'} ${timezone === MT ? 'MT' : 'PT'}`
}

function inSeason(season, ymd) {
  if (!season) return true
  const md = ymd.slice(5)
  return md >= season.start && md <= season.end
}

// ─── Release lookup ─────────────────────────────────────────────────────────

function laterRelease(rule, entryDate, clock) {
  const { later, timezone } = rule
  if (!later || !inSeason(later.season, entryDate)) return null
  const date = addDays(entryDate, -later.daysAhead)
  if (clock >= `${date} ${later.time}`) return null
  return `About ${later.share} of the quota is released later, on ${formatDay(date)}${formatTime(later.time, timezone)}.`
}

// Returns null when there is no rule for this permit and date. Otherwise:
//   phase:      'upcoming' | 'today' | 'lottery-open' | 'drawing' | 'released' | 'off-season'
//   headline, detail: banner text
//   shortLabel: card text, e.g. "Opens Jan 15"
//   later:      sentence about a later batch, or null
export function getRelease(permitId, entryDate, now = new Date()) {
  const rule = RELEASE_RULES[permitId]
  if (!rule || !entryDate) return null

  if (!inSeason(rule.season, entryDate)) {
    if (!rule.offSeason) return null
    return {
      phase: 'off-season',
      headline: "This date can't be booked online",
      detail: rule.offSeason,
      shortLabel: 'Not booked online',
      later: null,
    }
  }

  const clock = clockIn(rule.timezone, now)
  const later = laterRelease(rule, entryDate, clock)

  if (rule.type === 'weekly-lottery') {
    const entryWeek = addDays(entryDate, -utc(entryDate).getUTCDay())
    const opens = addDays(entryWeek, -7 * rule.weeksAhead)
    const closes = addDays(opens, 6)
    const leftovers = addDays(opens, rule.leftoverDays)
    const leftoverText = `${formatDay(leftovers)}${formatTime(rule.time, rule.timezone)}`

    if (clock >= `${leftovers} ${rule.time}`) return { phase: 'released', later }
    if (clock.slice(0, 10) > closes) {
      return {
        phase: 'drawing',
        headline: 'The lottery for this date has closed',
        detail: `Any leftover permits open first come, first served on ${leftoverText}.`,
        shortLabel: `Leftovers open ${formatShort(leftovers)}`,
        later,
      }
    }
    const open = clock.slice(0, 10) >= opens
    return {
      phase: open ? 'lottery-open' : 'upcoming',
      headline: open
        ? `Lottery open now, closes ${formatDay(closes, true)}`
        : `Not on sale yet. The lottery runs ${formatDay(opens)} to ${formatDay(closes, true)}`,
      detail: `Any leftover permits open first come, first served on ${leftoverText}.`,
      shortLabel: open
        ? `Lottery closes ${formatShort(closes)}`
        : `Lottery opens ${formatShort(opens)}`,
      later,
    }
  }

  const year = Number(entryDate.slice(0, 4))
  let opens
  if (rule.type === 'months-ahead') opens = monthsBefore(entryDate, rule.months)
  else if (rule.firstWeekday != null) opens = firstWeekdayOf(year, rule.month, rule.firstWeekday)
  else opens = `${year}-${pad(rule.month)}-${pad(rule.day)}`

  const isToday = clock.slice(0, 10) === opens
  // With no confirmed hour, the whole day counts as "opens today".
  if (clock >= `${opens} ${rule.time ?? '24:00'}`) {
    return { phase: 'released', later }
  }

  const unconfirmed = rule.confirmedYears && !rule.confirmedYears.includes(year)
  return {
    phase: isToday ? 'today' : 'upcoming',
    headline: isToday
      ? `Opens today${formatTime(rule.time, rule.timezone)}`
      : `Not on sale yet. Opens ${formatDay(opens, true)}${formatTime(rule.time, rule.timezone)}`,
    detail: unconfirmed
      ? `This follows the usual schedule. The ${year} date hasn't been confirmed.`
      : null,
    shortLabel: isToday ? 'Opens today' : `Opens ${formatShort(opens)}`,
    later,
  }
}

// Combine live zones with the release rule. Returns the zones to show and the
// release info for the banner (null when there is nothing to say).
export function applyRelease(zones, permitId, entryDate, now = new Date()) {
  const release = getRelease(permitId, entryDate, now)
  if (!release) return { zones, release: null }

  const hasRealQuota =
    !RELEASE_RULES[permitId].quotaBeforeRelease && zones.some((z) => z.total > 0)

  if (release.phase === 'released' || hasRealQuota) {
    return { zones, release: release.later ? { phase: 'released', later: release.later } : null }
  }

  return {
    release,
    zones: zones.map((z) => ({
      ...z,
      status: release.phase === 'off-season' ? 'no-quota' : 'not-released',
      remaining: null,
      total: null,
      unlimited: false,
      releaseLabel: release.shortLabel,
      lotteryOpen: release.phase === 'lottery-open',
    })),
  }
}
