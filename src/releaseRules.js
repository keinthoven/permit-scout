// When does each permit go on sale for a given entry date? Used by both the
// Permit Checker and the Trip Planner. Keyed by Recreation.gov ID, or by name
// for permits sold elsewhere.
//
// Recreation.gov doesn't reliably mark unreleased dates: Desolation reports a
// quota of 0, Central Cascades, Inyo, Hoover and RMNP report nothing, and
// Yosemite reports its full quota. So the release date is worked out here.
//
// Real quota in the live data beats a rule, so a stale rule can't hide permits
// that are on sale. Rules with quotaBeforeRelease are the exception, because their
// live data can show quota before it can be booked.
//
// Recheck these every season. Leave `time` null when no official page gives an
// hour; never guess one. Season dates are MM-DD. Last checked: Dec 29, 2026.
//
// Fields any rule can have:
//   season         entry dates the rule covers
//   quotaSeason    dates with a quota, when permits can be booked outside them too.
//                  Only draws the season bar. Read it with quotaSeasonIn()
//   offSeason      set only if dates outside the season can't be booked online
//   offSeasonNote  shown in the Trip Planner for dates outside the season
//   later          a second batch: { what, daysAhead, time, season? }
//   confirmedYears if present, other years are labeled as not confirmed
//   note           anything else worth knowing before booking

const PT = 'America/Los_Angeles'
const MT = 'America/Denver'
const CT = 'America/Chicago'
const MST = 'America/Phoenix' // Arizona, no daylight saving

const ZONE_LABELS = { [PT]: 'PT', [MT]: 'MT', [CT]: 'CT', [MST]: 'MST' }

export const RELEASE_RULES = {
  // Desolation. Outside quota season permits are unlimited but still open
  // 6 months ahead, so there is no season limit here.
  233261: {
    type: 'months-ahead',
    months: 6,
    time: null,
    timezone: PT,
    quotaSeason: { start: 'friday-before-memorial-day', end: '09-30' },
  },
  // Inyo NF
  233262: {
    type: 'months-ahead',
    months: 6,
    time: '07:00',
    timezone: PT,
    season: { start: '05-01', end: '11-01' },
    offSeasonNote: 'Outside quota season, permits open 2 weeks ahead.',
    later: { what: 'About 40% of the quota is', daysAhead: 14, time: '07:00' },
  },
  // Hoover. The second half is only held back in quota season.
  445856: {
    type: 'months-ahead',
    months: 6,
    time: null,
    timezone: PT,
    quotaSeason: { start: '06-15', end: '10-15' },
    later: {
      what: 'About 50% of the quota is',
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
    leftoverTime: '09:00',
    timezone: PT,
    quotaBeforeRelease: true,
    season: { start: '04-30', end: '10-24' },
    offSeason: 'Outside the reservation season, permits are self-registered in the park.',
    later: { what: 'About 40% of the quota is', daysAhead: 7, time: '07:00' },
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
    later: { what: 'About 60% of the quota is', daysAhead: 7, time: '07:00' },
  },
  // Sierra NF
  445858: {
    type: 'months-ahead',
    months: 6,
    time: null,
    timezone: PT,
    // Dates with quota in live data: May 7, 2027 on, and through Nov 28 in 2026.
    season: { start: '05-07', end: '11-28' },
    offSeasonNote: 'A permit is still required year-round. Check the listing for these dates.',
    later: { what: 'About 40% of the quota is', daysAhead: 14, time: null },
  },
  // Sequoia & Kings Canyon
  445857: {
    type: 'months-ahead',
    months: 6,
    time: '07:00',
    timezone: PT,
    season: { start: '05-28', end: '09-25' },
    offSeason: 'Outside quota season, permits are free and self-issued at visitor centers.',
    note: 'Book at least 1 week ahead. Part of the quota is held for walk-ups.',
  },

  // ─── Not Permit Checker presets ────────────────────────────────────────────────────

  // Half Dome cables
  234652: {
    type: 'annual-lottery',
    opens: '03-01',
    closes: '03-31',
    dailyLotteryDaysAhead: 2,
    timezone: PT,
    season: { start: '05-15', end: '10-13' },
    offSeasonNote: 'The cables are usually up from mid-May to mid-October.',
    note: "The 2027 cable dates aren't published yet. Preseason results come out in mid-April.",
  },
  // Point Reyes (a campground listing)
  233359: {
    type: 'months-ahead',
    months: 3,
    time: '07:00',
    timezone: PT,
    later: { what: 'Some sites are', daysAhead: 14, time: '07:00' },
  },
  // Death Valley
  4675343: { type: 'months-ahead', months: 6, time: null, timezone: PT },
  // Joshua Tree
  4675329: {
    type: 'months-ahead',
    months: 6,
    time: null,
    timezone: PT,
    // Live data runs 14 nights (the longest stay) past the last start date on sale.
    quotaBeforeRelease: true,
  },
  // King Range
  445864: { type: 'days-ahead', days: 90, time: '07:00', timezone: PT },
  // Lassen. The listing says 10 AM Eastern.
  4675334: { type: 'days-ahead', days: 90, time: '07:00', timezone: PT },
  // Enchantments
  233273: {
    type: 'annual-lottery',
    opens: '02-15',
    openTime: '07:00',
    closes: '03-01',
    leftovers: '04-01',
    leftoverTime: '07:00',
    timezone: PT,
    // Counts seen before April 1 can't be booked outside the lottery.
    quotaBeforeRelease: true,
    season: { start: '05-15', end: '10-31' },
    offSeason: 'Reserved overnight permits are only needed from May 15 to October 31.',
    note: 'Results come out March 15.',
  },
  // Indian Peaks
  4675318: {
    type: 'annual',
    month: 3,
    firstWeekday: 2, // first Tuesday
    time: '08:00',
    timezone: MT,
    season: { start: '06-01', end: '09-15' },
    later: { what: 'About 25% of the quota is', daysAhead: 3, time: null },
  },
  // Maroon Bells
  4675333: {
    type: 'batches',
    time: '08:00',
    timezone: MT,
    batches: [
      { from: '01-01', to: '03-31', opens: '10-15', yearBefore: true },
      { from: '04-01', to: '07-31', opens: '02-15' },
      { from: '08-01', to: '11-30', opens: '06-15' },
      { from: '12-01', to: '12-31', opens: '10-15' },
    ],
  },
  // Zion Narrows
  4675339: {
    type: 'batches',
    time: '10:00',
    timezone: MT,
    batches: [
      { from: '01-01', to: '03-31', opens: '12-05', yearBefore: true },
      { from: '04-01', to: '06-30', opens: '03-05' },
      { from: '07-01', to: '09-30', opens: '06-05' },
      { from: '10-01', to: '12-31', opens: '09-05' },
    ],
  },
  // Grand Canyon. Dates vary by month, so each one is copied from the listing.
  // The listing prints the May closing date as 2026, a typo for 2027.
  4675337: {
    type: 'monthly-lottery',
    closeTime: '17:00',
    leftoverTime: '08:00',
    timezone: MST,
    months: {
      '2027-01': ['2026-08-16', '2026-09-01', '2026-10-01'],
      '2027-02': ['2026-09-16', '2026-10-01', '2026-11-01'],
      '2027-03': ['2026-10-16', '2026-11-01', '2026-12-01'],
      '2027-04': ['2026-11-16', '2026-12-01', '2027-01-01'],
      '2027-05': ['2026-12-16', '2027-01-01', '2027-02-01'],
      '2027-06': ['2027-01-16', '2027-02-01', '2027-03-01'],
      '2027-07': ['2027-02-15', '2027-02-28', '2027-04-01'],
      '2027-08': ['2027-03-16', '2027-04-01', '2027-05-01'],
      '2027-09': ['2027-04-13', '2027-05-03', '2027-06-01'],
      '2027-10': ['2027-05-12', '2027-06-01', '2027-07-01'],
      '2027-11': ['2027-06-15', '2027-07-01', '2027-08-01'],
      '2027-12': ['2027-07-14', '2027-08-02', '2027-09-01'],
    },
    note: 'Areas reached by the North Kaibab Trail, including Bright Angel and Cottonwood campgrounds, are closed until further notice.',
  },
  // Boundary Waters
  233396: {
    type: 'annual',
    month: 1,
    lastWeekday: 3, // last Wednesday
    time: '09:00',
    timezone: CT,
    season: { start: '05-01', end: '09-30' },
  },
  // Havasupai, sold by the tribe. The lottery ended with the 2026 season.
  havasupai: {
    type: 'annual',
    month: 2,
    day: 1,
    time: '08:00',
    timezone: MST,
    confirmedYears: [],
    season: { start: '02-01', end: '11-30' },
    note: 'In 2026, a paid early-access sale ran January 21 to 31.',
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

function lastWeekdayOf(year, month, weekday) {
  const last = new Date(Date.UTC(year, month, 0))
  return addDays(toYmd(last), -((last.getUTCDay() - weekday + 7) % 7))
}

// The quota season in one year, as { start, end } in MM-DD.
export function quotaSeasonIn({ start, end }, year) {
  if (start !== 'friday-before-memorial-day') return { start, end }
  const memorialDay = lastWeekdayOf(year, 5, 1)
  return { start: addDays(memorialDay, -3).slice(5), end }
}

export function daysUntil(ymd, timezone, now = new Date()) {
  return Math.round((utc(ymd) - utc(clockIn(timezone, now).slice(0, 10))) / 86400000)
}

// Building a formatter is slow, and the Trip Planner looks up hundreds of dates
// per permit, so each one is kept.
const formatters = new Map()
function formatter(options) {
  const key = JSON.stringify(options)
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat('en-US', options))
  return formatters.get(key)
}

// The current date and time on the clock in `timezone`, as 'YYYY-MM-DD HH:MM',
// so it can be compared directly with a release date and time.
export function clockIn(timezone, now) {
  const format = formatter({
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const parts = Object.fromEntries(format.formatToParts(now).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`
}

function formatDay(ymd, withYear = false) {
  return formatter({
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(utc(ymd))
}

function formatShort(ymd) {
  return formatter({ timeZone: 'UTC', month: 'short', day: 'numeric' }).format(utc(ymd))
}

export function formatTime(time, timezone) {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  const minutes = m ? `:${pad(m)}` : ''
  return ` at ${((h + 11) % 12) + 1}${minutes} ${h < 12 ? 'AM' : 'PM'} ${ZONE_LABELS[timezone]}`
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
  if (clock >= `${date} ${later.time ?? '24:00'}`) return null
  return `${later.what} released later, on ${formatDay(date)}${formatTime(later.time, timezone)}.`
}

// Lottery dates for an entry date, or null if they aren't published.
function lotteryWindow(rule, entryDate) {
  const year = entryDate.slice(0, 4)
  if (rule.type === 'weekly-lottery') {
    const entryWeek = addDays(entryDate, -utc(entryDate).getUTCDay())
    const opens = addDays(entryWeek, -7 * rule.weeksAhead)
    return { opens, closes: addDays(opens, 6), leftovers: addDays(opens, rule.leftoverDays) }
  }
  if (rule.type === 'monthly-lottery') {
    const dates = rule.months[entryDate.slice(0, 7)]
    return dates ? { opens: dates[0], closes: dates[1], leftovers: dates[2] } : null
  }
  return {
    opens: `${year}-${rule.opens}`,
    closes: `${year}-${rule.closes}`,
    leftovers: rule.leftovers ? `${year}-${rule.leftovers}` : null,
  }
}

function lotteryRelease(rule, entryDate, clock, later) {
  let window = lotteryWindow(rule, entryDate)
  if (!window) {
    return {
      phase: 'unknown',
      when: "Lottery dates aren't published yet",
      headline: "Lottery dates for this trip aren't published yet",
      detail: null,
      shortLabel: 'Dates not published',
      later,
    }
  }

  let name = 'lottery'
  let { openTime = '00:00', closeTime = '23:59' } = rule
  if (rule.dailyLotteryDaysAhead && clock > `${window.closes} ${closeTime}`) {
    const day = addDays(entryDate, -rule.dailyLotteryDaysAhead)
    window = { opens: day, closes: day, leftovers: null }
    name = 'daily lottery'
    openTime = '00:00'
    closeTime = '23:59'
  }

  const { opens, closes, leftovers } = window
  const leftoverText =
    leftovers &&
    `Any leftover permits open first come, first served on ${formatDay(leftovers)}${formatTime(rule.leftoverTime, rule.timezone)}.`

  if (leftovers && clock >= `${leftovers} ${rule.leftoverTime}`) {
    return { phase: 'released', opens: leftovers, later }
  }
  if (clock > `${closes} ${closeTime}`) {
    return {
      phase: 'drawing',
      actionDate: leftovers,
      when: 'The lottery has closed',
      headline: 'The lottery for this date has closed',
      detail: leftoverText,
      shortLabel: leftovers ? `Leftovers open ${formatShort(leftovers)}` : 'Lottery closed',
      later,
    }
  }

  const closeText = `${formatDay(closes, true)}${closeTime === '23:59' ? '' : formatTime(closeTime, rule.timezone)}`
  if (clock >= `${opens} ${openTime}`) {
    const when = `${name[0].toUpperCase()}${name.slice(1)} open now, closes ${closeText}`
    return {
      phase: 'lottery-open',
      actionDate: closes,
      when,
      headline: when,
      detail: leftoverText,
      shortLabel: `Lottery closes ${formatShort(closes)}`,
      later,
    }
  }

  const openText = `${formatDay(opens)}${openTime === '00:00' ? '' : formatTime(openTime, rule.timezone)}`
  const runs =
    opens === closes ? `${name} runs ${closeText}` : `${name} runs ${openText} to ${closeText}`
  return {
    phase: 'upcoming',
    actionDate: opens,
    when: `${runs[0].toUpperCase()}${runs.slice(1)}`,
    headline: `Not on sale yet. The ${runs}`,
    detail: leftoverText,
    shortLabel: `Lottery opens ${formatShort(opens)}`,
    later,
  }
}

// First day an entry date is on sale, for permits without a lottery.
function openingDay(rule, entryDate) {
  const year = Number(entryDate.slice(0, 4))
  switch (rule.type) {
    case 'months-ahead':
      return monthsBefore(entryDate, rule.months)
    case 'days-ahead':
      return addDays(entryDate, -rule.days)
    case 'batches': {
      const md = entryDate.slice(5)
      const batch = rule.batches.find((b) => md >= b.from && md <= b.to)
      return `${batch.yearBefore ? year - 1 : year}-${batch.opens}`
    }
    default:
      if (rule.firstWeekday != null) return firstWeekdayOf(year, rule.month, rule.firstWeekday)
      if (rule.lastWeekday != null) return lastWeekdayOf(year, rule.month, rule.lastWeekday)
      return `${year}-${pad(rule.month)}-${pad(rule.day)}`
  }
}

// Returns null when there is no rule for this permit and date. Otherwise:
//   phase:      'upcoming' | 'today' | 'lottery-open' | 'drawing' | 'released' |
//               'off-season' | 'unknown'
//   actionDate: the next date to act on (opening, lottery closing, leftovers)
//   opens:      for 'released', the day it went on sale
//   when:       one-line summary, e.g. "Opens Fri, Jan 15, 2027 at 7 AM PT"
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
      when: 'Not booked online',
      headline: "This date can't be booked online",
      detail: rule.offSeason,
      shortLabel: 'Not booked online',
      later: null,
    }
  }

  const clock = clockIn(rule.timezone, now)
  const later = laterRelease(rule, entryDate, clock)
  if (rule.type.endsWith('-lottery')) return lotteryRelease(rule, entryDate, clock, later)

  const opens = openingDay(rule, entryDate)
  // With no confirmed hour, the whole day counts as "opens today".
  if (clock >= `${opens} ${rule.time ?? '24:00'}`) return { phase: 'released', opens, later }

  const isToday = clock.slice(0, 10) === opens
  const year = Number(entryDate.slice(0, 4))
  const unconfirmed = rule.confirmedYears && !rule.confirmedYears.includes(year)
  const time = formatTime(rule.time, rule.timezone)
  const when = isToday ? `Opens today${time}` : `Opens ${formatDay(opens, true)}${time}`
  return {
    phase: isToday ? 'today' : 'upcoming',
    actionDate: opens,
    when,
    headline: isToday ? when : `Not on sale yet. ${when}`,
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

  const offSeason = release.phase === 'off-season'
  return {
    release,
    zones: zones.map((z) => {
      if (z.status === 'failed') return z
      // These never go on sale, so an opening date would be wrong.
      if (!offSeason && (z.status === 'walk-up' || z.status === 'closed')) return z
      return {
        ...z,
        // Walk-up details don't apply when permits are self-issued.
        description: z.status === 'walk-up' ? '' : z.description,
        status: offSeason ? 'no-quota' : 'not-released',
        remaining: null,
        total: null,
        unlimited: false,
        releaseLabel: release.shortLabel,
        lotteryOpen: release.phase === 'lottery-open',
      }
    }),
  }
}
