import { useState, useMemo, useCallback, useEffect } from 'react'
import { AREAS, PERMIT_TYPE_LABELS, REGIONS } from '../areas'
import AreaCard, { PERMIT_TYPE_STYLES, REGION_GRADIENTS, areaUrgency, URGENCY_RANK } from '../components/AreaCard'
import {
  TODAY_STATUSES,
  TODAY_STYLES,
  bookableTodayByArea,
  compareToday,
} from '../bookableToday'
import { computeBooking, localToday } from '../bookingCalculator'
import { LABEL_ROWS, NO_FILTERS, countLabels, filterAreas } from '../plannerFilters'
import PlannerFilters from '../components/PlannerFilters'
import RegionMap from '../components/RegionMap'

const PERMIT_TYPE_OPTIONS = Object.entries(PERMIT_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
  style: PERMIT_TYPE_STYLES[value],
}))

const REGION_OPTIONS = REGIONS.map((region) => ({
  value: region,
  label: region,
  style: `text-stone-800 bg-gradient-to-br ${REGION_GRADIENTS[region]}`,
}))

const TODAY_OPTIONS = TODAY_STATUSES.map((status) => ({
  value: status,
  label: TODAY_STYLES[status].label,
  style: TODAY_STYLES[status].badge,
}))

const URGENCY_OPTIONS = [
  { value: 'critical', label: 'Act now (≤ 7 days)', style: 'bg-rose-200 text-rose-900' },
  { value: 'soon', label: 'Soon (≤ 30 days)', style: 'bg-amber-200 text-amber-900' },
  { value: 'later', label: 'Later', style: 'bg-sky-200 text-sky-900' },
  { value: 'open-now', label: 'Open now', style: 'bg-emerald-200 text-emerald-900' },
]

// The current time, refreshed when the hour changes. Permits open and close on
// the hour, so a tab left open stays right.
function useCurrentHour() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const hourOf = (d) => Math.floor(d.getTime() / 3600000)
    const timer = setInterval(() => {
      setNow((prev) => (hourOf(new Date()) === hourOf(prev) ? prev : new Date()))
    }, 30000)
    return () => clearInterval(timer)
  }, [])
  return now
}

export default function PlannerPage() {
  const now = useCurrentHour()
  const [sortBy, setSortBy] = useState('booking')
  const [tripDate, setTripDate] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [highlightedAreaId, setHighlightedAreaId] = useState(null)

  const handleRegionClick = useCallback((areaId) => {
    const el = document.getElementById(`area-card-${areaId}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setHighlightedAreaId(areaId)
    setTimeout(() => setHighlightedAreaId((curr) => (curr === areaId ? null : curr)), 2200)
  }, [])

  const today = localToday(now)
  const todayByArea = useMemo(() => bookableTodayByArea(AREAS, now), [now])

  // The booking labels that any of an area's permits has
  const bookingOf = useCallback(
    (area) =>
      area.subLocations.map((sub) => {
        if (!tripDate) return todayByArea[area.id].subs[sub.id].status
        const { status, urgency } = computeBooking(sub, tripDate)
        return status === 'open-now' ? status : urgency
      }),
    [tripDate, todayByArea]
  )

  // Kept apart from sorting, because the map re-centers when this list changes
  const filtered = useMemo(() => filterAreas(AREAS, filters, bookingOf), [filters, bookingOf])

  const rows = useMemo(() => {
    const [type, region, booking] = LABEL_ROWS.map((key) => ({
      key,
      counts: countLabels(AREAS, filters, key, bookingOf),
    }))
    return [
      { ...booking, title: tripDate ? 'Booking urgency' : 'Booking today', options: tripDate ? URGENCY_OPTIONS : TODAY_OPTIONS },
      { ...region, title: 'Region', options: REGION_OPTIONS },
      { ...type, title: 'Permit type', options: PERMIT_TYPE_OPTIONS },
    ]
  }, [filters, bookingOf, tripDate])

  // Cards in display order, as one untitled group or one group per region
  const groups = useMemo(() => {
    const byName = (a, b) => a.name.localeCompare(b.name)
    // Most urgent sub-location first for a trip date, otherwise bookable today first
    const rank =
      tripDate &&
      Object.fromEntries(filtered.map((a) => [a.id, URGENCY_RANK[areaUrgency(a, tripDate)]]))
    const byBooking = (a, b) =>
      (rank
        ? rank[a.id] - rank[b.id]
        : compareToday(todayByArea[a.id].best, todayByArea[b.id].best)) || byName(a, b)

    const sorted = [...filtered].sort(sortBy === 'name' ? byName : byBooking)
    if (sortBy !== 'region') return [{ title: '', areas: sorted }]
    return REGIONS.map((region) => ({
      title: region,
      areas: sorted.filter((a) => a.region === region),
    })).filter((g) => g.areas.length > 0)
  }, [filtered, tripDate, sortBy, todayByArea])

  // The booking labels differ with and without a trip date
  function changeTripDate(date) {
    if (Boolean(date) !== Boolean(tripDate)) setFilters((f) => ({ ...f, booking: [] }))
    setTripDate(date)
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page intro */}
      <div className="mb-5">
        <h2 className="text-2xl font-semibold text-stone-800">Trip Planner</h2>
        <p className="text-stone-500 mt-1 max-w-2xl text-sm">
          See what you can book today, or pick a trip date to see when its permits open.
        </p>
      </div>

      {/* Soft sage hero with target trip date input */}
      <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-5 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-emerald-700 mb-1.5">
              Target trip date (optional)
            </label>
            <input
              type="date"
              value={tripDate}
              min={today}
              onChange={(e) => changeTripDate(e.target.value)}
              className="w-full sm:w-64 h-[40px] px-3 text-sm border border-emerald-200 bg-white rounded-xl text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
            />
          </div>
          {tripDate && (
            <button
              onClick={() => changeTripDate('')}
              className="h-[40px] px-4 rounded-xl text-sm font-medium text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              Clear date
            </button>
          )}
        </div>
        {tripDate && (
          <p className="mt-3 text-xs text-emerald-800">
            Booking dates for{' '}
            <span className="font-semibold">
              {new Date(tripDate + 'T12:00:00').toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
            .
          </p>
        )}
      </div>

      {/* Interactive region map — click a shaded region to scroll to its card */}
      <div>
        <RegionMap
          areas={AREAS}
          filteredAreas={filtered}
          tripDate={tripDate}
          todayByArea={todayByArea}
          onRegionClick={handleRegionClick}
        />
        <p className="mt-2 text-xs text-stone-400 text-center">
          Click a shaded region to jump to its details. Filtered-out areas are dimmed.
        </p>
      </div>

      <div className="mt-6">
        <PlannerFilters
          filters={filters}
          onChange={setFilters}
          rows={rows}
          shown={filtered.length}
          total={AREAS.length}
        />
      </div>

      <div className="mt-4 mb-4 flex justify-end">
        <label className="flex items-center gap-2 text-sm text-stone-500">
          Sort by
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-[36px] px-2 text-sm text-stone-700 border border-stone-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent"
          >
            <option value="booking">
              {tripDate ? 'Most urgent first' : 'Bookable today first'}
            </option>
            <option value="region">Region</option>
            <option value="name">Name (A to Z)</option>
          </select>
        </label>
      </div>

      {/* Area grid */}
      {filtered.length > 0 ? (
        <div className="flex flex-col gap-8">
          {groups.map(({ title, areas }) => (
            <section key={title}>
              {title && (
                <h3 className="mb-3 text-lg font-semibold text-stone-800">
                  {title}{' '}
                  <span className="text-sm font-normal text-stone-500">
                    {areas.length} {areas.length === 1 ? 'area' : 'areas'}
                  </span>
                </h3>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {areas.map((area) => (
                  <div
                    key={area.id}
                    id={`area-card-${area.id}`}
                    className={`scroll-mt-6 transition-all duration-500 ${
                      highlightedAreaId === area.id
                        ? 'ring-4 ring-emerald-300 ring-offset-2 rounded-2xl'
                        : ''
                    }`}
                  >
                    <AreaCard area={area} tripDate={tripDate} today={todayByArea[area.id]} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-20 text-center text-stone-400">
          <p className="text-4xl mb-3">🔍</p>
          <p className="font-medium text-stone-500">No areas match your filters.</p>
          <button
            onClick={() => setFilters(NO_FILTERS)}
            className="mt-3 text-sm text-green-700 hover:text-green-900 font-medium underline underline-offset-2"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* Disclaimer */}
      <p className="mt-12 text-center text-xs text-stone-400 max-w-2xl mx-auto">
        Booking windows and lottery dates change year to year. Always confirm current
        information on Recreation.gov or with the managing agency before relying on these dates.
      </p>
    </main>
  )
}
