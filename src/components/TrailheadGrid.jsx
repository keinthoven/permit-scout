import { useMemo, useState } from 'react'
import TrailheadCard from './TrailheadCard'
import ReleaseBanner from './ReleaseBanner'
import LoadFailureNotice from './LoadFailureNotice'
import { getPreset } from '../presets'

// Sort rank: available for group → limited → walk-up or couldn't load → full → not-released →
// closed or no data.
function rankZone(zone, groupSize) {
  if (zone.status === 'no-quota' || zone.status === 'no-data' || zone.status === 'closed') return 5
  if (zone.status === 'not-released') return 4
  if (zone.status === 'walk-up' || zone.status === 'failed') return 2
  if (zone.remaining === 0) return 3
  if (zone.remaining !== null && zone.remaining < groupSize) return 1
  return 0
}

export default function TrailheadGrid({
  zones,
  release,
  permitName,
  facilityMedia,
  selectedDate,
  groupSize,
  permitId,
  mapImage,
  mapEmbed,
  showFilters,
  retrying,
  onRetryFailed,
}) {
  const [search, setSearch] = useState('')
  const [showUnavailable, setShowUnavailable] = useState(false)

  const imageUrls = useMemo(
    () =>
      (facilityMedia || [])
        .map((m) => m.URL || m.url)
        .filter((url) => url && /\.(jpg|jpeg|png|webp)/i.test(url)),
    [facilityMedia]
  )

  const sorted = useMemo(
    () =>
      [...zones].sort(
        (a, b) => rankZone(a, groupSize) - rankZone(b, groupSize) || a.name.localeCompare(b.name)
      ),
    [zones, groupSize]
  )

  const query = search.trim().toLowerCase()
  const searched = query
    ? sorted.filter((z) => z.name.toLowerCase().includes(query))
    : sorted

  // "no-quota" entry points (no quota at all for the selected date) are hidden
  // behind a toggle; everything else renders in the main grid.
  const available = searched.filter((z) => z.status !== 'no-quota')
  const unavailable = searched.filter((z) => z.status === 'no-quota')

  // Site-based permits (RMNP) measure remaining in physical campsites, not
  // entry slots — group-size math doesn't apply, so just count locations with
  // any availability and label it accordingly.
  const isSites = zones[0]?.quotaUnit === 'sites'
  const availableForGroup = zones.filter((z) =>
    z.status === 'open' &&
    z.remaining !== null &&
    (isSites ? z.remaining > 0 : z.remaining >= groupSize)
  ).length
  const totalZones = zones.length
  const failed = zones.filter((z) => z.status === 'failed')
  const notOnSale = release != null && release.phase !== 'released'
  const noun = isSites
    ? 'campsites'
    : showFilters
    ? 'entry points'
    : 'destination zones'
  const availabilityLabel = isSites ? 'with availability' : 'available for your group'

  const formattedDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const shortDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })

  // Recreation.gov resets the date in the link to today for permitinyo permits,
  // whatever parameters it is given.
  const linkLosesDate =
    getPreset(permitId)?.apiType === 'permitinyo' &&
    zones.some((z) => z.status === 'open' && z.remaining > 0)

  return (
    <div className="mt-10">
      {/* Summary header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">
            {permitName || `Permit ${permitId}`}
          </h2>
          <p className="text-stone-500 text-sm mt-1">
            {formattedDate} · Group of {groupSize} · {totalZones} {noun}
          </p>
        </div>
        <div className="text-left sm:text-right">
          {notOnSale ? (
            <span className="text-lg font-semibold text-sky-700">{release.shortLabel}</span>
          ) : (
            <>
              <span className="text-3xl font-bold text-green-700">{availableForGroup}</span>
              <span className="text-stone-500 text-sm">
                {' '}of {totalZones - failed.length} {noun} {availabilityLabel}
              </span>
            </>
          )}
        </div>
      </div>

      {release && <ReleaseBanner release={release} permitId={permitId} />}

      {failed.length > 0 && (
        <LoadFailureNotice
          failed={failed}
          total={totalZones}
          noun={noun}
          retrying={retrying}
          onRetry={onRetryFailed}
        />
      )}

      {linkLosesDate && (
        <p className="mb-6 text-sm text-stone-600">
          Recreation.gov will open on today's date. Choose{' '}
          <span className="font-semibold">{shortDate}</span> there.
        </p>
      )}

      {/* Search (entry-point heavy permits only) */}
      {showFilters && (
        <div className="mb-6">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${noun} by name…`}
            className="w-full sm:max-w-sm h-[42px] px-3 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent"
          />
        </div>
      )}

      {/* Zone map (only for presets that include one). Interactive embed
          takes precedence over static image. */}
      {mapEmbed ? (
        <div className="mb-8 rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm">
          <iframe
            src={mapEmbed}
            title={`${permitName || 'Permit'} zone map`}
            className="w-full block aspect-[16/10]"
            loading="lazy"
          />
        </div>
      ) : mapImage ? (
        <div className="mb-8 rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm">
          <img
            src={mapImage}
            alt={`${permitName || 'Permit'} zone map`}
            className="max-h-[78vh] w-auto mx-auto block"
          />
        </div>
      ) : null}

      {zones.length === 0 ? (
        <div className="text-center py-20 text-stone-400">
          <p className="text-4xl mb-3">🗺️</p>
          <p className="text-lg font-medium">No zone data found.</p>
          <p className="text-sm mt-1">
            Try a different date or check that the permit ID is correct.
          </p>
        </div>
      ) : available.length === 0 && unavailable.length === 0 ? (
        <div className="text-center py-16 text-stone-400">
          <p className="text-4xl mb-3">🔍</p>
          <p className="text-lg font-medium">No {noun} match “{search.trim()}”.</p>
        </div>
      ) : available.length === 0 ? (
        <div className="text-center py-16 text-stone-400">
          <p className="text-4xl mb-3">📅</p>
          <p className="text-lg font-medium">No quota is reported for this date.</p>
          <p className="text-sm mt-1 max-w-md mx-auto">
            It may be outside the permit season, or not released yet.{' '}
            <a
              href={`https://www.recreation.gov/permits/${permitId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-green-700 hover:underline"
            >
              Check the listing on Recreation.gov
            </a>
          </p>
        </div>
      ) : isSites ? (
        // Site-based permits (RMNP): group by starting-point district.
        (() => {
          const byDistrict = new Map()
          available.forEach((z) => {
            const key = z.district || 'Other'
            if (!byDistrict.has(key)) byDistrict.set(key, [])
            byDistrict.get(key).push(z)
          })
          let cardIndex = 0
          return [...byDistrict.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([district, group]) => (
              <section key={district} className="mb-8 last:mb-0">
                <h3 className="text-sm font-semibold text-stone-500 uppercase tracking-wide mb-3">
                  {district}{' '}
                  <span className="text-stone-400 font-normal normal-case tracking-normal">
                    · {group.length} {group.length === 1 ? 'campsite' : 'campsites'}
                  </span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {group.map((zone) => {
                    const i = cardIndex++
                    return (
                      <TrailheadCard
                        key={zone.id}
                        zone={zone}
                        groupSize={groupSize}
                        permitId={permitId}
                        selectedDate={selectedDate}
                        imageUrl={imageUrls.length > 0 ? imageUrls[i % imageUrls.length] : null}
                        gradientIndex={i}
                      />
                    )
                  })}
                </div>
              </section>
            ))
        })()
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {available.map((zone, i) => (
            <TrailheadCard
              key={zone.id}
              zone={zone}
              groupSize={groupSize}
              permitId={permitId}
              selectedDate={selectedDate}
              imageUrl={imageUrls.length > 0 ? imageUrls[i % imageUrls.length] : null}
              gradientIndex={i}
            />
          ))}
        </div>
      )}

      {/* Unavailable entry points — hidden behind a toggle */}
      {unavailable.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => setShowUnavailable((v) => !v)}
            className="text-sm font-medium text-stone-500 hover:text-stone-700 transition-colors"
          >
            {showUnavailable ? '▾' : '▸'} {showUnavailable ? 'Hide' : 'Show'} {unavailable.length}{' '}
            unavailable {unavailable.length === 1 ? noun.replace(/s$/, '') : noun}
          </button>
          {showUnavailable && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {unavailable.map((zone, i) => (
                <TrailheadCard
                  key={zone.id}
                  zone={zone}
                  groupSize={groupSize}
                  permitId={permitId}
                  selectedDate={selectedDate}
                  imageUrl={null}
                  gradientIndex={i}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
