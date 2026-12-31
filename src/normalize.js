import { readGroupLimits } from './groupFit'

// Normalizes availability data from all Recreation.gov permit backends into a
// single `zone` shape the Permit Checker UI renders:
//
//   { id, code, name, description, remaining, total, status, releaseDate,
//     quotaUnit, minGroup, maxGroup, capacityLabel?, notice? }
//
// status:
//   'open'         — released; remaining/total are live counts
//   'not-released' — quota exists but the remaining portion is not yet on sale
//                    (carries releaseDate)
//   'no-quota'     — no quota for the selected date (permitinyo omits the cell,
//                    the legacy backend reports a total of 0)
//   'walk-up'      — nothing to book online, but permits are issued in person
//                    (only for presets with `walkUp`)
//   'closed'       — Recreation.gov marks the entry point as closed
//   'no-data'      — availability not reported (legacy /api/permits backend)
//   'failed'       — the request for this campsite failed (RMNP), so its
//                    availability is unknown
//
// quotaUnit (what total/remaining count; see groupFit.js):
//   'people' — daily entry spots, one per person (the default)
//   'groups' — group permits (Central Cascades, most Enchantments zones,
//              Joshua Tree camping zones)
//   'sites'  — physical campsites at a fixed location (RMNP, Joshua Tree)

// Recreation.gov reports sentinel totals for entry points with no quota cap
// (999999 for self-issue trailheads, 900000 for Desolation in winter); these
// should display as "Unlimited", not a number.
const UNLIMITED_QUOTA = 900000
// The same for the permititinerary backend (Joshua Tree zones).
const UNLIMITED_SITES = 99999

// On days nobody has booked yet, Recreation.gov counts an Enchantments group zone
// in people: 32 of 32 instead of 4 of 4 groups. Seen in all of the 2025 and 2026
// seasons, always as groups times the largest group.
function toGroups(count, total, maxGroup) {
  return maxGroup && total > maxGroup && total % maxGroup === 0 ? count / maxGroup : count
}

// Legacy /api/permits backend (Desolation, Central Cascades, …). This backend
// doesn't say what it counts or how big a group can be, so that comes from the
// preset.
export function normalizeRecgov(availability, divisions, selectedDate, preset = null) {
  const raw = availability?.payload?.availability
  if (!raw) return []

  // The API keys date_availability by full timestamp, not the bare date.
  const sampleDiv = Object.values(raw)[0]
  const dateKey = Object.keys(sampleDiv?.date_availability || {}).find((k) =>
    k.startsWith(selectedDate)
  )

  const shown = Object.values(raw).filter((div) => !preset?.hiddenZones?.includes(div.division_id))

  return shown.map((div) => {
    const dayData = dateKey ? div.date_availability?.[dateKey] : null
    const quotaUnit = preset?.quotaUnitByZone?.[div.division_id] || preset?.quotaUnit || 'people'
    let remaining = dayData?.remaining ?? null
    let total = dayData?.total ?? null
    if (preset?.quotaUnitByZone && quotaUnit === 'groups' && remaining === total) {
      remaining = toGroups(remaining, total, preset.maxGroup)
      total = remaining
    }
    let status = 'open'
    if (remaining === null) status = 'no-data'
    else if (total === 0) status = 'no-quota'
    return {
      id: div.division_id,
      code: div.division_id,
      name: (divisions?.[div.division_id] || div.division_id).replace(/\s+/g, ' '),
      description: '',
      remaining,
      total,
      unlimited: total !== null && total >= UNLIMITED_QUOTA,
      status,
      releaseDate: null,
      quotaUnit,
      minGroup: null,
      maxGroup: preset?.maxGroup ?? null,
    }
  })
}

// Some Sierra NF names carry a warning: "Badger -- This trailhead is not for…".
// Keep the trailhead as the name and move the warning to the description.
function splitName(name) {
  const match = name.match(/^(.+?)\s*-+\s+((?:Please note|This trailhead|Access to)\b.*)$/i)
  return match ? { name: match[1], description: match[2] } : { name, description: '' }
}

// Alerts sit in the entry point description between asterisks, for example
// "<strong>** Closed due to fire until further notice **</strong>".
function extractNotice(description) {
  const match = (description || '').replace(/<[^>]+>/g, '').match(/\*\*\s*([^*]+?)\s*\*\*/)
  return match ? match[1] : null
}

// permitinyo backend (Yosemite Wilderness, …). `availability` is the payload
// from getYosemiteAvailability: a { date: { divisionId: cell } } map. `walkUp`
// comes from the preset; see presets.js.
export function normalizeYosemite(content, availability, selectedDate, walkUp = null) {
  const divisions = content?.divisions || {}
  const dayMap = availability?.[selectedDate] || {}
  const groupLimits = readGroupLimits(content)
  const zones = []

  for (const [internalId, div] of Object.entries(divisions)) {
    // is_hidden covers winter-only trailheads and non-public admin entries.
    if (div.is_hidden) continue

    const cell = dayMap[internalId]
    let status, remaining, total, releaseDate
    let unlimited = false

    if (!cell) {
      status = 'no-quota'
      remaining = null
      total = null
      releaseDate = null
    } else {
      const quota = cell.quota_usage_by_member_daily || {}
      remaining = quota.remaining ?? null
      total = quota.total ?? null
      unlimited = total !== null && total >= UNLIMITED_QUOTA
      if (cell.not_yet_released) {
        status = 'not-released'
        releaseDate = cell.release_date || null
      } else {
        status = 'open'
        releaseDate = null
      }
    }

    let { name, description } = splitName(div.name || div.code || internalId)
    const notice = extractNotice(div.description)
    const noReservations = walkUp?.noReservations.includes(internalId)
    if (/^closed/i.test(notice || '') && !(status === 'open' && remaining > 0)) {
      status = 'closed'
    } else if (noReservations || (walkUp && status === 'open' && cell.is_walkup && !remaining)) {
      status = 'walk-up'
      description = `${
        noReservations ? "Can't be reserved online." : 'Online reservations are full or closed.'
      } ${walkUp.pickup}`
    }
    // Any total sent with these is what was reserved, not the real quota.
    if (status === 'closed' || status === 'walk-up') {
      remaining = null
      total = null
    }

    zones.push({
      id: internalId,
      code: div.code || internalId,
      name,
      description,
      notice,
      remaining,
      total,
      unlimited,
      status,
      releaseDate,
      viewOrder: div.view_order ?? 9999,
      quotaUnit: 'people',
      ...groupLimits(internalId),
    })
  }

  zones.sort((a, b) => a.viewOrder - b.viewOrder || a.name.localeCompare(b.name))
  return zones
}

// Extract a human-readable capacity caption from an RMNP division description.
// Source descriptions contain HTML like:
//   "<p>Number of Sites: 2 (1-7 people per site)</p>"
//   "<p>Number of Sites:  1 Group site (8-12 people)</p>"
// We return just the parenthetical capacity (e.g. "1–7 people per site").
function extractRmnpCapacity(description) {
  if (!description) return null
  // [^(<]* keeps us inside the same "<p>Number of Sites: ...</p>" element —
  // some divisions omit the parenthetical, and without the < bound we'd
  // wander into an Elevation paragraph further down.
  const match = description.match(/Number of Sites:\s*\d+[^(<]*\(([^)]+)\)/i)
  if (!match) return null
  return match[1].trim().replace(/(\d)-(\d)/g, '$1–$2')
}

// The description's caption can include tent limits, so prefer it, unless it is
// missing or disagrees with the limits Recreation.gov applies to bookings.
function rmnpCapacityLabel(description, { minGroup, maxGroup }) {
  const caption = extractRmnpCapacity(description)
  if (!maxGroup) return caption
  const range = `${minGroup ?? 1}–${maxGroup} people`
  return caption?.startsWith(range) ? caption : range
}

// permititinerary backend (RMNP and Joshua Tree wilderness camping).
//
// `perDivisionAvailability` is the { divisionId: payload | null } map produced
// by getPermitItineraryAvailability. Each payload's quota_type_maps can hold two
// maps keyed by date: ConstantQuotaUsageDaily counts campsites and
// QuotaUsageByMemberDaily counts people. We want the campsites.
export function normalizeRmnp(content, perDivisionAvailability, selectedDate, preset = null) {
  const divisions = content?.divisions || {}
  const groupLimits = readGroupLimits(content)
  const zones = []

  for (const [internalId, div] of Object.entries(divisions)) {
    if (div.is_hidden) continue

    const payload = perDivisionAvailability?.[internalId]
    let status, remaining, total, releaseDate

    if (!payload) {
      status = 'failed'
      remaining = null
      total = null
      releaseDate = null
    } else {
      const cell = payload.quota_type_maps?.ConstantQuotaUsageDaily?.[selectedDate]
      if (!cell) {
        status = 'no-quota'
        remaining = null
        total = null
        releaseDate = null
      } else {
        remaining = cell.remaining ?? null
        total = cell.total ?? null
        status = 'open'
        releaseDate = null
      }
    }

    const limits = groupLimits(internalId)

    zones.push({
      id: internalId,
      code: div.code || internalId,
      name: div.name || div.code || internalId,
      description: '',
      remaining,
      total,
      status,
      releaseDate,
      district: div.district || null,
      unlimited: total !== null && total >= UNLIMITED_SITES,
      quotaUnit: preset?.zoneDistricts?.includes(div.district) ? 'groups' : 'sites',
      ...limits,
      capacityLabel: rmnpCapacityLabel(div.description, limits),
      viewOrder: div.view_order ?? 9999,
    })
  }

  // Group by district, then by name within district.
  zones.sort(
    (a, b) =>
      (a.district || '').localeCompare(b.district || '') ||
      a.name.localeCompare(b.name, 'en', { numeric: true })
  )
  return zones
}
