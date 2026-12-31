// Answers "what can I book today?" for the Trip Planner when no trip date is
// set. Every date comes from getRelease(), so a rule only ever changes in
// releaseRules.js.
//
// bookableToday() returns:
//   status:   'on-sale' | 'lottery-open' | 'not-yet' | 'no-booking'
//   title:    small status line, e.g. "On sale now"
//   headline: the answer, e.g. "Booking through June 29"
//   lines:    supporting text, with the next opening first
//   rule:     small print
//   timeline: the season bar, see timelineFor()
//   sortDate: orders cards inside a group (next deadline or opening)

import { RELEASE_RULES, addDays, clockIn, daysUntil, formatTime, getRelease, quotaSeasonIn } from './releaseRules'
import { localToday } from './bookingCalculator'

export const TODAY_STATUSES = ['on-sale', 'lottery-open', 'not-yet', 'no-booking']

export const TODAY_STYLES = {
  'on-sale': { label: 'On sale now', badge: 'bg-emerald-200 text-emerald-900', mapFill: '#34D399' },
  'lottery-open': { label: 'Lottery open now', badge: 'bg-amber-200 text-amber-900', mapFill: '#FBBF24' },
  'not-yet': { label: 'Not on sale yet', badge: 'bg-stone-200 text-stone-700', mapFill: '#A8A29E' },
  'no-booking': { label: 'Walk-up', badge: 'bg-sky-200 text-sky-900', mapFill: '#7DD3FC' },
}

const MONTHS = ['Jan', 'Feb', 'March', 'April', 'May', 'June', 'July', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const RULE_TEXT = {
  'months-ahead': (r) => `Opens ${r.months} months ahead.`,
  'days-ahead': (r) => `Opens ${r.days} days ahead.`,
  annual: () => 'Released once a year.',
  batches: () => 'Released in batches through the year.',
  'weekly-lottery': () => 'Weekly lottery, about 24 weeks ahead.',
  'monthly-lottery': () => 'Monthly lottery, about 4 months ahead.',
  'annual-lottery': (r) =>
    r.dailyLotteryDaysAhead
      ? `Lottery once a year, then a daily lottery ${r.dailyLotteryDaysAhead} days ahead.`
      : 'Lottery once a year, then leftovers are first come, first served.',
}

function monthDay(md) {
  const [month, day] = md.split('-').map(Number)
  return `${MONTHS[month - 1]} ${day}`
}

function ruleText(rule) {
  const { later } = rule
  const season = later?.season
    ? `, for ${monthDay(later.season.start)} – ${monthDay(later.season.end)} trips`
    : ''
  return [
    RULE_TEXT[rule.type](rule),
    later && `${later.what} released ${later.daysAhead} days ahead${season}.`,
  ]
    .filter(Boolean)
    .join(' ')
}

// Runs of entry dates that share a phase and the same next date to act on,
// from today through the end of next year.
function dateGroups(permitId, today, now) {
  const groups = []
  const end = `${Number(today.slice(0, 4)) + 1}-12-31`
  for (let date = today; date <= end; date = addDays(date, 1)) {
    const release = getRelease(permitId, date, now)
    if (!release || release.phase === 'off-season' || release.phase === 'unknown') continue
    // "Opens today" is still ahead, so treat it like any other upcoming date.
    const phase = release.phase === 'today' ? 'upcoming' : release.phase
    const actionDate = phase === 'released' ? null : release.actionDate
    const last = groups.at(-1)
    if (last && last.phase === phase && last.actionDate === actionDate && addDays(last.end, 1) === date) {
      last.end = date
    } else {
      groups.push({ phase, actionDate, start: date, end: date })
    }
  }
  return groups
}

function computeToday(permitId, now) {
  const rule = RELEASE_RULES[permitId]
  const { timezone, season } = rule
  const today = clockIn(timezone, now).slice(0, 10)
  const groups = dateGroups(permitId, today, now)
  const isLottery = rule.type.endsWith('-lottery')

  // Name the year only when the date is far enough off to be ambiguous.
  const day = (ymd) =>
    monthDay(ymd.slice(5)) + (daysUntil(ymd, timezone, now) > 330 ? `, ${ymd.slice(0, 4)}` : '')
  const relativeDay = (ymd) =>
    ({ 0: 'today', 1: 'tomorrow' })[daysUntil(ymd, timezone, now)] ?? day(ymd)
  const isWholeSeason = (g) =>
    season && g.start.slice(5) === season.start && g.end.slice(5) === season.end
  const dates = (g) => {
    if (isWholeSeason(g)) return `${g.start.slice(0, 4)} season`
    if (g.start === g.end) return day(g.start)
    const sameMonth = g.start.slice(0, 7) === g.end.slice(0, 7)
    return sameMonth
      ? `${monthDay(g.start.slice(5))}–${day(g.end).replace(/^\S+ /, '')}`
      : `${monthDay(g.start.slice(5))} – ${day(g.end)}`
  }
  const forDates = (g) => `for ${isWholeSeason(g) ? 'the ' : ''}${dates(g)}`
  // Rolling releases open a new season a day at a time.
  const startsSeason = (g) => season && !isWholeSeason(g) && g.start.slice(5) === season.start
  const opens = (g) => {
    if (startsSeason(g)) return `${g.start.slice(0, 4)} season starts opening`
    return `${dates(g)} ${isWholeSeason(g) || g.start === g.end ? 'opens' : 'open'}`
  }
  const isUnconfirmed = (g) =>
    Boolean(rule.confirmedYears && !rule.confirmedYears.includes(Number(g.start.slice(0, 4))))

  const released = groups.filter((g) => g.phase === 'released')
  const lottery = groups.find((g) => g.phase === 'lottery-open')
  const drawing = groups.find((g) => g.phase === 'drawing' && g.actionDate)
  const upcoming = groups.find((g) => g.phase === 'upcoming')
  const openTime = formatTime(isLottery ? rule.openTime : rule.time, timezone)

  const nextLine = () => {
    if (!upcoming) return null
    const when = relativeDay(upcoming.actionDate)
    if (isLottery) return `Next lottery opens ${when}${openTime} ${forDates(upcoming)}.`
    if (isUnconfirmed(upcoming)) return `${dates(upcoming)} is expected to open ${when}, not confirmed yet.`
    return `${opens(upcoming)} ${when}${openTime}.`
  }
  const leftoverLine = () =>
    drawing &&
    `Leftovers ${forDates(drawing)} open ${relativeDay(drawing.actionDate)}${formatTime(rule.leftoverTime, timezone)}.`

  // A year nobody confirmed is not shown as bookable.
  const timeline = timelineFor(today, rule, groups.filter((g) => !isUnconfirmed(g)))

  const card = (status, headline, lines, extra = {}) => ({
    status,
    title: TODAY_STYLES[status].label,
    headline,
    lines: [...lines, rule.note].filter(Boolean),
    rule: ruleText(rule),
    sortDate: '',
    timeline,
    ...extra,
  })

  if (lottery) {
    const closes = lottery.actionDate
    const time = formatTime(rule.closeTime, timezone)
    const deadline =
      closes === today ? `today${time.replace(' at ', ' by ')}` : `by ${day(closes)}${time}`
    return card(
      'lottery-open',
      `Apply ${deadline} ${forDates(lottery)}`,
      [
        leftoverLine(),
        nextLine(),
        released.length > 0 &&
          `Earlier dates: leftovers are first come, first served through ${day(released.at(-1).end)}.`,
      ],
      { sortDate: closes }
    )
  }

  if (released.length > 0) {
    const last = released.at(-1)
    const year = last.end.slice(0, 4)
    // The usual date has passed, but nobody confirmed it for this year.
    if (isUnconfirmed(last)) {
      return card(
        'not-yet',
        `${year} season is usually on sale by now`,
        [`The ${year} date was never confirmed here. Check the listing.`],
        { title: 'Not confirmed', sortDate: today }
      )
    }
    return card('on-sale', `Booking through ${day(last.end)}`, [
      leftoverLine(),
      nextLine(),
      'Dates on sale may already be full.',
      isLottery && 'These are lottery leftovers, first come, first served.',
    ])
  }

  if (drawing) {
    return card(
      'not-yet',
      `Leftovers open ${day(drawing.actionDate)}`,
      [
        countdown(drawing.actionDate, rule.leftoverTime, rule, now),
        `The lottery ${forDates(drawing)} has closed.`,
      ],
      { title: 'Lottery closed', sortDate: drawing.actionDate }
    )
  }

  if (upcoming) {
    const { actionDate } = upcoming
    const sort = { sortDate: actionDate }
    if (isUnconfirmed(upcoming)) {
      return card(
        'not-yet',
        `${dates(upcoming)} expected ${day(actionDate)}`,
        ["Based on the usual schedule. The date isn't confirmed yet."],
        sort
      )
    }
    if (isLottery) {
      const yearly = rule.type === 'annual-lottery' && isWholeSeason(upcoming)
      return card(
        'not-yet',
        `Lottery opens ${day(actionDate)}`,
        [
          countdown(actionDate, rule.openTime, rule, now),
          yearly
            ? `Runs through ${monthDay(rule.closes)}, ${forDates(upcoming)}.`
            : `For ${dates(upcoming)}.`,
        ],
        sort
      )
    }
    return card(
      'not-yet',
      `${opens(upcoming)} ${day(actionDate)}`,
      [countdown(actionDate, rule.time, rule, now)],
      sort
    )
  }

  return card('not-yet', "Next dates aren't published yet", ['Check the listing.'], {
    sortDate: '9999',
  })
}

function countdown(ymd, time, rule, now) {
  const days = daysUntil(ymd, rule.timezone, now)
  const hour = formatTime(time, rule.timezone).replace(' at ', '')
  if (days <= 1) {
    const when = days === 1 ? 'tomorrow' : 'today'
    return hour ? `${hour} ${when}` : `${when[0].toUpperCase()}${when.slice(1)}`
  }
  return `${hour ? `${hour}, ` : ''}${days} days from now`
}

// The 12 months from the start of this one, for the season bar. Positions run
// from 0 to 100.
//   seasons: the permit season, or the whole year if it has no set season
//   open:    entry dates that can be booked today
//   lottery: entry dates with a lottery open today
function timelineFor(today, rule, groups = []) {
  const start = `${today.slice(0, 7)}-01`
  const startYear = Number(start.slice(0, 4))
  const end = `${startYear + 1}${start.slice(4)}`
  const at = (ymd) =>
    ((Date.parse(ymd) - Date.parse(start)) / (Date.parse(end) - Date.parse(start))) * 100
  const spans = (ranges) =>
    ranges
      .map((r) => ({ from: Math.max(0, at(r.start)), to: Math.min(100, at(addDays(r.end, 1))) }))
      .filter((r) => r.to > r.from)

  const seasonIn = (year) =>
    rule?.quotaSeason ? quotaSeasonIn(rule.quotaSeason, year) : rule?.season
  // The label names this year's season until it ends, then next year's.
  const thisYear = seasonIn(startYear)
  const season = thisYear && today.slice(5) > thisYear.end ? seasonIn(startYear + 1) : thisYear
  const seasonLabel = season
    ? `${rule.quotaSeason ? 'Quota' : 'Permit'} season: ${monthDay(season.start)} – ${monthDay(season.end)}`
    : rule
      ? 'Permit season: year-round'
      : ''
  const seasonSpans = () =>
    season
      ? spans([startYear, startYear + 1].map((y) => ({ start: `${y}-${seasonIn(y).start}`, end: `${y}-${seasonIn(y).end}` })))
      : [{ from: 0, to: 100 }]
  const inPhase = (phase) => spans(groups.filter((g) => g.phase === phase))
  return {
    months: Array.from({ length: 12 }, (_, i) => MONTHS[(Number(today.slice(5, 7)) - 1 + i) % 12][0]),
    today: at(today),
    seasonLabel,
    seasons: rule ? seasonSpans() : [],
    open: inPhase('released'),
    lottery: inPhase('lottery-open'),
  }
}

export function bookableToday(sub, now = new Date()) {
  if (sub.walkUp) {
    return {
      status: 'no-booking',
      title: sub.walkUp.unconfirmed ? 'Not confirmed' : TODAY_STYLES['no-booking'].label,
      headline: sub.walkUp.label,
      lines: [sub.walkUp.detail],
      rule: '',
      sortDate: '',
      timeline: timelineFor(localToday(now)),
    }
  }
  return computeToday(sub.rule, now)
}

// Every sub-location's answer, plus the best one for each area. Several areas
// share a permit, so each rule is worked out once.
export function bookableTodayByArea(areas, now = new Date()) {
  const byRule = new Map()
  const answer = (sub) => {
    if (!sub.rule) return bookableToday(sub, now)
    if (!byRule.has(sub.rule)) byRule.set(sub.rule, bookableToday(sub, now))
    return byRule.get(sub.rule)
  }
  return Object.fromEntries(
    areas.map((area) => {
      const subs = Object.fromEntries(area.subLocations.map((s) => [s.id, answer(s)]))
      return [area.id, { subs, best: Object.values(subs).sort(compareToday)[0] }]
    })
  )
}

export function compareToday(a, b) {
  return (
    TODAY_STATUSES.indexOf(a.status) - TODAY_STATUSES.indexOf(b.status) ||
    a.sortDate.localeCompare(b.sortDate)
  )
}
