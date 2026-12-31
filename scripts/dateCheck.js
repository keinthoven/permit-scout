// Works out what changed on the Recreation.gov listings and which permits to
// look at today. No network here, so it can be tested. checkDates.mjs runs it.

import { createHash } from 'node:crypto'
import { addDays, getRelease } from '../src/releaseRules.js'

// Every Recreation.gov listing in the app. Havasupai is sold elsewhere.
export const PERMITS = {
  233261: 'Desolation',
  233262: 'Inyo',
  233273: 'Enchantments',
  233359: 'Point Reyes',
  233396: 'Boundary Waters',
  234652: 'Half Dome',
  445856: 'Hoover',
  445857: 'Sequoia and Kings Canyon',
  445858: 'Sierra NF',
  445859: 'Yosemite',
  445864: 'King Range',
  4675311: 'Central Cascades',
  4675318: 'Indian Peaks',
  4675320: 'Rocky Mountain',
  4675329: 'Joshua Tree',
  4675333: 'Maroon Bells',
  4675334: 'Lassen',
  4675337: 'Grand Canyon',
  4675339: 'Zion Narrows',
  4675343: 'Death Valley',
}

const POINT_REYES = '233359' // a campground, so its listing works differently

export const dataUrl = (id) =>
  id === POINT_REYES
    ? `https://www.recreation.gov/api/camps/campgrounds/${id}`
    : `https://www.recreation.gov/api/permitcontent/${id}`

const pageUrl = (id) =>
  id === POINT_REYES
    ? `https://www.recreation.gov/camping/campgrounds/${id}`
    : `https://www.recreation.gov/permits/${id}`

// Permits with one big release a year, and a date list that names the year.
const YEARLY = ['4675311', '234652', '233273', '4675318']
const DAILY_BEFORE = 21 // days before the expected release to start daily checks
const DAILY_AFTER = 30 // days after it to keep looking

const clean = (text) =>
  String(text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

// Point Reyes has no date list, but describes its booking windows in text:
// a paragraph per campground, then a bullet per window.
export function readBookingWindows(json) {
  const text = json?.campground?.facility_description_map?.Facilities ?? ''
  const start = text.indexOf('BOOKING WINDOWS')
  if (start < 0) throw new Error('The booking windows section is missing')
  const end = text.indexOf('More facility information', start)
  const section = text.slice(start, end < 0 ? start + 3000 : end)
  let camp = ''
  const lines = []
  for (const [, tag, html] of section.matchAll(/<(p|li)\b[^>]*>(.*?)<\/\1>/gs)) {
    const line = clean(html)
    if (tag === 'li') lines.push(`${camp}: ${line}`)
    else if (/^[A-Z ]+$/.test(line)) camp = line
    else if (line) lines.push(line)
  }
  if (lines.length === 0) throw new Error('The booking windows section is empty')
  return lines.map((what) => ({ start: '', end: '', what }))
}

// Some listings give their quota season only as text, like Desolation's "Friday
// before Memorial Day to September 30".
const MONTH = /January|February|March|April|May|June|July|August|September|October|November|December/
const quotaSeasonText = (payload) =>
  clean(payload.description?.quota_details)
    .split(/(?<=\.)\s/)
    .filter((line) => /quota season/i.test(line) && MONTH.test(line))
    .map((what) => ({ start: '', end: '', what }))

// The listing's date list in a stable order. Throws if the answer isn't a
// listing, so an error page never looks like "all dates removed".
export function readDates(json, id) {
  if (id === POINT_REYES) return readBookingWindows(json)
  const payload = json?.payload
  if (!payload?.name) throw new Error('The answer is not a permit listing')
  return (payload.important_dates ?? [])
    .map((d) => ({ start: clean(d.start_date), end: clean(d.end_date), what: clean(d.description) }))
    .concat(quotaSeasonText(payload))
    .sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
}

export function diffDates(before = [], after = []) {
  const key = (d) => JSON.stringify([d.start, d.end, d.what])
  const old = new Set(before.map(key))
  const now = new Set(after.map(key))
  return {
    removed: before.filter((d) => !now.has(key(d))),
    added: after.filter((d) => !old.has(key(d))),
  }
}

// The yearly release to look out for: this year's, until 30 days after it.
export function nextYearly(id, today) {
  const expectedIn = (year) =>
    getRelease(id, `${year}-07-15`, new Date(`${year}-01-01T12:00:00Z`)).actionDate
  const year = Number(today.slice(0, 4))
  const expected = expectedIn(year)
  return today <= addDays(expected, DAILY_AFTER)
    ? { year, expected }
    : { year: year + 1, expected: expectedIn(year + 1) }
}

export const isAnnounced = (dates, year) => dates.some((d) => d.start.includes(String(year)))

// Everything on Mondays. Other days, only yearly releases that are due soon and
// weren't announced in the saved copy.
export function permitsToCheck(today, saved, everything = false) {
  if (everything || new Date(`${today}T00:00:00Z`).getUTCDay() === 1) return Object.keys(PERMITS)
  return YEARLY.filter((id) => {
    const { year, expected } = nextYearly(id, today)
    return today >= addDays(expected, -DAILY_BEFORE) && !isAnnounced(saved[id] ?? [], year)
  })
}

export function findingsFor(today, saved, live) {
  const findings = []
  for (const [id, dates] of Object.entries(live)) {
    const { added, removed } = diffDates(saved[id], dates)
    if (added.length || removed.length) {
      findings.push({ kind: 'changed', id, permit: PERMITS[id], removed, added })
    }
    if (!YEARLY.includes(id)) continue
    const { year, expected } = nextYearly(id, today)
    if (today > expected && !isAnnounced(dates, year)) {
      findings.push({ kind: 'overdue', id, permit: PERMITS[id], year, expected })
    }
  }
  return findings
}

// Same findings, same fingerprint, so each one is only reported once.
export const fingerprint = (finding) =>
  createHash('sha256').update(JSON.stringify(finding)).digest('hex').slice(0, 16)

const dateLine = (d) => (d.start ? `${d.start}${d.end ? ` to ${d.end}` : ''}: ${d.what}` : d.what)

export function describe(finding) {
  const link = pageUrl(finding.id)
  if (finding.kind === 'overdue') {
    return `${finding.permit}: the ${finding.year} date was expected by ${finding.expected}, but the listing doesn't show it yet. ${link}`
  }
  if (finding.kind === 'unreadable') {
    return `${finding.permit}: the listing couldn't be read two checks in a row. ${link}`
  }
  return [
    `${finding.permit}: the listing changed. ${link}`,
    ...finding.removed.map((d) => `  - was: ${dateLine(d)}`),
    ...finding.added.map((d) => `  - now: ${dateLine(d)}`),
  ].join('\n')
}
