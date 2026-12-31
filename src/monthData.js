// Loads a permit's whole month from Recreation.gov and works out any day in it.
//
// Every search downloads a month, so the page keeps that download (a "month"
// below) and picks days out of it without asking Recreation.gov again.
import {
  getPermitAvailability,
  getPermitInfo,
  getPermitItineraryAvailability,
  getPermitItineraryContent,
  getYosemiteAvailability,
  getYosemiteContent,
  NOT_RESPONDING,
} from './api'
import { getPreset } from './presets'
import { normalizeRecgov, normalizeRmnp, normalizeYosemite } from './normalize'
import { applyRelease } from './releaseRules'

const NOT_FOUND = 'Permit not found. Double-check your permit ID.'

// Counts change as people book, so a month is only reused for a short time.
export const REUSE_MS = 5 * 60 * 1000
const saved = new Map()
const keyFor = (permitId, date) => `${permitId}:${date.slice(0, 7)}`

export const isComplete = (month) =>
  month.type !== 'permititinerary' || Object.values(month.availability).every(Boolean)

// Months with missing campsites aren't saved, so they get loaded again.
export function saveMonth(month) {
  if (month.accessible && isComplete(month)) saved.set(keyFor(month.permitId, month.month), month)
  else saved.delete(keyFor(month.permitId, month.month))
}

function reusableMonth(permitId, date, now) {
  const month = saved.get(keyFor(permitId, date))
  return month && now - month.loadedAt < REUSE_MS ? month : null
}

// Returns { permitId, month, type, loadedAt, content, availability, permitName,
// media, mapImage, mapEmbed, showFilters, accessible, unsupported }.
// Throws an Error with a message for the page if nothing could be loaded.
export async function loadMonth(permitId, date, { fresh = false } = {}) {
  const reusable = fresh ? null : reusableMonth(permitId, date, Date.now())
  if (reusable) return reusable

  const preset = getPreset(permitId)
  const month = {
    permitId,
    month: date.slice(0, 7),
    type: preset?.apiType || 'recgov',
    media: (preset?.images || []).map((url) => ({ url })),
    mapImage: preset?.mapImage || null,
    mapEmbed: preset?.mapEmbed || null,
    showFilters: true,
    ...(await fetchMonth(permitId, date, preset)),
    loadedAt: Date.now(),
  }
  saveMonth(month)
  return month
}

async function fetchMonth(permitId, date, preset) {
  if (preset?.apiType === 'permitinyo') {
    const [content, availability] = await Promise.all([
      getYosemiteContent(permitId),
      getYosemiteAvailability(permitId, date),
    ])
    if (!content) throw new Error(NOT_FOUND)
    return { content, availability, permitName: content.name, accessible: !!availability }
  }

  if (preset?.apiType === 'permititinerary') {
    const content = await getPermitItineraryContent(permitId)
    if (!content) throw new Error(NOT_FOUND)
    const visibleIds = Object.entries(content.divisions || {})
      .filter(([, div]) => !div.is_hidden)
      .map(([id]) => id)
    const availability = await getPermitItineraryAvailability(permitId, visibleIds, date)
    if (!Object.values(availability).some(Boolean)) throw new Error(NOT_RESPONDING)
    return { content, availability, permitName: content.name, accessible: true }
  }

  const [availability, info] = await Promise.all([
    getPermitAvailability(permitId, date),
    getPermitInfo(permitId),
  ])
  const hasZones = info && Object.keys(info.zoneNames).length > 0
  if (!hasZones && !availability) {
    // The permit may exist on one of Recreation.gov's newer systems.
    const content = await getYosemiteContent(permitId)
    if (content) return { accessible: false, unsupported: true, permitName: content.name }
    if (!info) throw new Error(NOT_FOUND)
  }
  return {
    content: info,
    availability,
    permitName: info?.name || preset?.name,
    media: (preset?.images || info?.photos || []).map((url) => ({ url })),
    showFilters: false,
    accessible: !!availability,
  }
}

// Asks again for only the campsites that failed.
export async function retryFailed(month) {
  const failedIds = Object.keys(month.availability).filter((id) => !month.availability[id])
  const retried = await getPermitItineraryAvailability(month.permitId, failedIds, `${month.month}-01`)
  const updated = { ...month, availability: { ...month.availability, ...retried } }
  saveMonth(updated)
  return updated
}

// Zones and release info for one day of a loaded month.
export function dayOf(month, date, now = new Date()) {
  const { permitId, type, content, availability } = month
  const preset = getPreset(permitId)
  let zones
  if (type === 'permitinyo') zones = normalizeYosemite(content, availability, date, preset.walkUp)
  else if (type === 'permititinerary') zones = normalizeRmnp(content, availability, date, preset)
  else zones = normalizeRecgov(availability, content?.zoneNames, date, preset)
  return { date, ...applyRelease(zones, permitId, date, now) }
}

export function daysOf(month, now = new Date()) {
  const [y, m] = month.month.split('-').map(Number)
  const count = new Date(y, m, 0).getDate()
  return Array.from({ length: count }, (_, i) =>
    dayOf(month, `${month.month}-${String(i + 1).padStart(2, '0')}`, now)
  )
}

// The same day of the month `offset` months away, or the nearest day that
// exists and isn't in the past.
export function shiftMonth(date, offset, today) {
  const [y, m, d] = date.split('-').map(Number)
  const lastDay = new Date(y, m + offset, 0).getDate()
  const target = new Date(y, m - 1 + offset, Math.min(d, lastDay))
  const pad = (n) => String(n).padStart(2, '0')
  const shifted = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`
  return shifted < today ? today : shifted
}
