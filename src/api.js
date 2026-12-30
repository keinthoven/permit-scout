const RIDB_KEY = import.meta.env.VITE_RIDB_API_KEY

function isServerOrProxyFailure(status) {
  return status >= 500
}

function isUserFacingNetworkError(err) {
  return err instanceof Error && err.message.startsWith('Unable to reach ')
}

// Accept a full Recreation.gov URL or a bare permit ID number
export function extractPermitId(input) {
  const match = input.match(/(\d+)/)
  return match ? match[1] : null
}

// Fetch all destination zones + their availability for the given month
// Returns null (not throws) if the permit requires auth or uses a different API
export async function getPermitAvailability(permitId, date) {
  const [year, month] = date.split('-')
  const startDate = `${year}-${month}-01T00:00:00.000Z`
  try {
    const res = await fetch(`/recgov/api/permits/${permitId}/availability/month?start_date=${startDate}`)
    if (!res.ok) {
      if (isServerOrProxyFailure(res.status)) {
        throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
      }
      return null
    }
    const data = await res.json()
    // Some NPS permits return a server error body with 200 status
    if (data?.error) return null
    return data
  } catch (err) {
    if (isUserFacingNetworkError(err)) throw err
    throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
  }
}

// Fetch permit/facility details (name, description) from RIDB
export async function getPermitDetails(permitId) {
  if (!RIDB_KEY) return null
  try {
    const res = await fetch(`/ridb/api/v1/facilities/${permitId}?apikey=${RIDB_KEY}`)
    if (!res.ok) {
      if (isServerOrProxyFailure(res.status)) {
        throw new Error('Unable to reach permit details service right now. Please try again shortly.')
      }
      return null
    }
    return res.json()
  } catch {
    throw new Error('Unable to reach permit details service right now. Please try again shortly.')
  }
}

// Fetch division (zone) names from the Recreation.gov permit endpoint.
export async function getPermitDivisions(permitId) {
  try {
    const res = await fetch(`/recgov/api/permits/${permitId}`)
    if (!res.ok) {
      if (isServerOrProxyFailure(res.status)) {
        throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
      }
      return { map: {} }
    }
    const data = await res.json()
    const divisions = data?.payload?.divisions || {}
    return {
      map: Object.fromEntries(
        Object.entries(divisions).map(([id, div]) => [id, div.name || id])
      ),
    }
  } catch (err) {
    if (isUserFacingNetworkError(err)) throw err
    throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
  }
}

// Fetch photos for the permit area from RIDB
export async function getFacilityMedia(permitId) {
  if (!RIDB_KEY) return []
  try {
    const res = await fetch(`/ridb/api/v1/facilities/${permitId}/media?apikey=${RIDB_KEY}`)
    if (!res.ok) {
      if (isServerOrProxyFailure(res.status)) {
        throw new Error('Unable to reach permit media service right now. Please try again shortly.')
      }
      return []
    }
    const data = await res.json()
    return data.RECDATA || []
  } catch (err) {
    if (isUserFacingNetworkError(err)) throw err
    throw new Error('Unable to reach permit media service right now. Please try again shortly.')
  }
}

// ─── permitinyo backend (Yosemite-style wilderness permits) ─────────────────
//
// Yosemite Wilderness (and the Inyo/SEKI/Whitney permits) are not served by
// the /api/permits/{id} endpoints above. They use /api/permitcontent for
// metadata and /api/permitinyo for availability.

// Fetch permit metadata + entry points (divisions) for a permitinyo permit.
export async function getYosemiteContent(permitId) {
  try {
    const res = await fetch(`/recgov/api/permitcontent/${permitId}`)
    if (!res.ok) {
      if (isServerOrProxyFailure(res.status)) {
        throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
      }
      return null
    }
    const data = await res.json()
    return data?.payload || null
  } catch (err) {
    if (isUserFacingNetworkError(err)) throw err
    throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
  }
}

// Fetch month availability for a permitinyo permit. The API only accepts
// whole-calendar-month ranges, so the selected date is expanded to its month.
export async function getYosemiteAvailability(permitId, date) {
  const [year, month] = date.split('-').map(Number)
  const mm = String(month).padStart(2, '0')
  const lastDay = new Date(year, month, 0).getDate()
  const startDate = `${year}-${mm}-01`
  const endDate = `${year}-${mm}-${lastDay}`
  try {
    const res = await fetch(
      `/recgov/api/permitinyo/${permitId}/availabilityv2?start_date=${startDate}&end_date=${endDate}&commercial_acct=false`
    )
    if (!res.ok) {
      if (isServerOrProxyFailure(res.status)) {
        throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
      }
      return null
    }
    const data = await res.json()
    if (data?.error) return null
    return data?.payload || null
  } catch (err) {
    if (isUserFacingNetworkError(err)) throw err
    throw new Error('Unable to reach Recreation.gov right now. Please try again in a minute.')
  }
}

// ─── permititinerary backend (RMNP-style per-campsite permits) ──────────────
//
// Rocky Mountain NP uses /api/permitcontent for metadata (same as Yosemite)
// but availability is per-division: one HTTP call per campsite. There is no
// bulk endpoint. Each division returns a month of {date: {total, remaining}}.

// With this many requests per search, an occasional failure is expected, so each
// one gets a time limit and is retried.

const REQUEST_TIMEOUT_MS = 10_000
const RETRY_DELAYS_MS = [500, 1500]
const MAX_RETRY_AFTER_MS = 5_000

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// One attempt. Resolves to { data }, or { failed, retryable } for any failure.
async function attemptJson(url, stopSignal) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  const timer = setTimeout(abort, REQUEST_TIMEOUT_MS)
  stopSignal?.addEventListener('abort', abort)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) {
      return {
        failed: true,
        status: res.status,
        retryable: res.status >= 500 || res.status === 429 || res.status === 408,
        retryAfterMs: Number(res.headers.get('Retry-After')) * 1000 || 0,
      }
    }
    const data = await res.json()
    // Some errors arrive with a 200 status.
    if (!data?.payload) return { failed: true, retryable: true }
    return { data }
  } catch {
    // Dropped connection, time limit, or a body that isn't JSON.
    return { failed: true, retryable: true }
  } finally {
    clearTimeout(timer)
    stopSignal?.removeEventListener('abort', abort)
  }
}

async function getJsonWithRetry(url, stopSignal) {
  for (let attempt = 0; ; attempt++) {
    const result = await attemptJson(url, stopSignal)
    if (!result.failed || !result.retryable || attempt >= RETRY_DELAYS_MS.length) return result
    // The random part keeps parallel requests from all retrying at once.
    const backoff = RETRY_DELAYS_MS[attempt] * (1 + Math.random() / 2)
    await wait(Math.max(backoff, Math.min(result.retryAfterMs || 0, MAX_RETRY_AFTER_MS)))
    if (stopSignal?.aborted) return result
  }
}

export const NOT_RESPONDING =
  "Recreation.gov isn't responding right now. Please try again in a few minutes."

// Fetch permit metadata + campsites. Returns null if the permit doesn't exist.
export async function getPermitItineraryContent(permitId) {
  const result = await getJsonWithRetry(`/recgov/api/permitcontent/${permitId}`)
  if (result.status === 404) return null
  if (result.failed) throw new Error(NOT_RESPONDING)
  return result.data.payload
}

// Fan out per-division availability calls with a small concurrency cap.
// Returns a { divisionId: payload | null } map, where null means the campsite
// couldn't be loaded. Never throws. Once `concurrency` requests in a row have
// failed, the site is treated as down and the rest are left as null.
export async function getPermitItineraryAvailability(permitId, divisionIds, date, concurrency = 10) {
  const [year, month] = date.split('-').map(Number)
  const results = Object.fromEntries(divisionIds.map((id) => [id, null]))
  const stop = new AbortController()
  let cursor = 0
  let failuresInARow = 0

  async function worker() {
    while (cursor < divisionIds.length && !stop.signal.aborted) {
      const divisionId = divisionIds[cursor++]
      const { data } = await getJsonWithRetry(
        `/recgov/api/permititinerary/${permitId}/division/${divisionId}/availability/month?month=${month}&year=${year}`,
        stop.signal
      )
      if (data) {
        results[divisionId] = data.payload
        failuresInARow = 0
      } else if (++failuresInARow >= concurrency) {
        stop.abort()
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, divisionIds.length) }, worker)
  await Promise.all(workers)
  return results
}
