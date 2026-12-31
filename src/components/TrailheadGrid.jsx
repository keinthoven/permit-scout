import { useMemo, useState } from 'react'
import TrailheadCard from './TrailheadCard'
import ReleaseBanner from './ReleaseBanner'
import LoadFailureNotice from './LoadFailureNotice'
import MonthCalendar from './MonthCalendar'
import PhotoDialog from './PhotoDialog'
import { bookingSteps, bookingUrl, linkLosesDate } from '../booking'
import { calendarCell } from '../calendarDay'
import { allowsGroup, groupAvailability } from '../groupFit'
import { getPreset } from '../presets'

// Sort rank: available for group → limited → walk-up or couldn't load → full → not-released →
// closed or no data.
function rankZone(zone, groupSize) {
  if (zone.status === 'no-quota' || zone.status === 'no-data' || zone.status === 'closed') return 5
  if (zone.status === 'not-released') return 4
  if (zone.status === 'walk-up' || zone.status === 'failed') return 2
  return { limited: 1, full: 3 }[groupAvailability(zone, groupSize)] ?? 0
}

const byName = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })

function CollapsedZones({ zones, label, open, onToggle, cardProps }) {
  if (zones.length === 0) return null
  return (
    <div className="mt-8">
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="text-sm font-medium text-stone-500 hover:text-stone-700 transition-colors"
      >
        {open ? '▾ Hide' : '▸ Show'} {zones.length} {label}
      </button>
      {open && (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {zones.map((zone, i) => (
            <TrailheadCard key={zone.id} zone={zone} imageUrl={null} gradientIndex={i} {...cardProps} />
          ))}
        </div>
      )}
    </div>
  )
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
  calendar,
}) {
  const [search, setSearch] = useState('')
  const [showUnavailable, setShowUnavailable] = useState(false)
  const [showNotAllowed, setShowNotAllowed] = useState(false)
  const [showMap, setShowMap] = useState(false)
  // The zone in the calendar, or null for the whole permit.
  const [calendarZone, setCalendarZone] = useState(zones.length === 1 ? zones[0].id : null)
  // The zone whose photo is open full size, or null.
  const [photoZone, setPhotoZone] = useState(null)

  const imageUrls = useMemo(
    () =>
      (facilityMedia || [])
        .map((m) => m.url)
        .filter((url) => url && /\.(jpg|jpeg|png|webp)/i.test(url)),
    [facilityMedia]
  )

  const sorted = useMemo(
    () =>
      [...zones].sort(
        (a, b) => rankZone(a, groupSize) - rankZone(b, groupSize) || byName(a, b)
      ),
    [zones, groupSize]
  )

  const hasMap = Boolean(mapEmbed || mapImage)
  const query = search.trim().toLowerCase()
  const searched = query
    ? sorted.filter((z) => z.name.toLowerCase().includes(query))
    : sorted

  // Zones that don't take a group this size, and "no-quota" entry points (no
  // quota at all for the selected date), are hidden behind toggles; everything
  // else renders in the main grid.
  const notAllowed = searched.filter((z) => !allowsGroup(z, groupSize))
  const allowed = searched.filter((z) => allowsGroup(z, groupSize))
  const available = allowed.filter((z) => z.status !== 'no-quota')
  const unavailable = allowed.filter((z) => z.status === 'no-quota')

  // The header and the failure notice only cover zones the group could book.
  const isSites = zones.some((z) => z.quotaUnit === 'sites')
  const zonesForGroup = zones.filter((z) => allowsGroup(z, groupSize))
  const availableForGroup = zonesForGroup.filter(
    (z) => groupAvailability(z, groupSize) === 'available'
  ).length
  const totalZones = zones.length
  const failed = zonesForGroup.filter((z) => z.status === 'failed')
  const { groupNote, placePhotoArea, nouns } = getPreset(permitId) ?? {}
  const notOnSale = release != null && release.phase !== 'released'
  const isSingle = totalZones === 1
  const [one, many] =
    nouns ??
    (isSites
      ? ['campsite', 'campsites']
      : showFilters
      ? ['entry point', 'entry points']
      : ['destination zone', 'destination zones'])
  const noun = isSingle ? one : many

  const formattedDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  const shortDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })

  const { today } = calendar
  const calendarZones = useMemo(
    () =>
      zones
        .filter((z) => allowsGroup(z, groupSize) || z.id === calendarZone)
        .sort(byName),
    [zones, groupSize, calendarZone]
  )
  const chosenZone = zones.find((z) => z.id === calendarZone)
  const cardProps = {
    groupSize,
    permitId,
    selectedDate,
    placePhotoArea,
    onShowPhoto: setPhotoZone,
  }

  const chosenCell =
    chosenZone && calendarCell({ date: selectedDate, zones, release }, calendarZone, groupSize, today)
  const canBookChosen = chosenCell?.kind === 'open'
  // The steps under the Book button already cover the date.
  const showDateNote =
    !canBookChosen &&
    linkLosesDate(permitId) &&
    zonesForGroup.some((z) => z.status === 'open' && z.remaining > 0)

  return (
    <div className="mt-10">
      <h2 className="text-2xl font-bold text-stone-800">{permitName || `Permit ${permitId}`}</h2>
      <p className="text-stone-500 text-sm mt-1 mb-4">
        Group of {groupSize} · {totalZones} {noun}
      </p>

      {/* The month, with the chosen day beside it */}
      <div
        className="mb-8 p-3 sm:p-6 bg-white rounded-2xl shadow-sm border border-stone-200 grid lg:grid-cols-[minmax(0,1fr)_17rem] gap-6"
      >
        {zones.length > 0 && (
          <MonthCalendar
            {...calendar}
            zones={calendarZones}
            zoneId={calendarZone}
            onZoneChange={setCalendarZone}
            allLabel={`All ${noun}`}
            groupSize={groupSize}
            selectedDate={selectedDate}
          />
        )}
        <aside aria-label="Chosen day" className="lg:border-l lg:border-stone-200 lg:pl-6 text-sm text-stone-600 space-y-3">
          <h3 className="text-lg font-semibold text-stone-800">{formattedDate}</h3>
          {chosenZone && (
            <p>
              <span className="font-semibold text-stone-800">{chosenZone.name}:</span>{' '}
              {chosenCell.title}
            </p>
          )}
          {canBookChosen && (
            <div>
              <a
                href={bookingUrl(permitId, selectedDate)}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full text-center py-2.5 rounded-xl text-sm font-semibold bg-green-800 hover:bg-green-700 text-white transition-colors"
              >
                Book {shortDate} →
              </a>
              <p className="mt-2 text-xs text-stone-500">
                {bookingSteps({
                  permitId,
                  zoneName: chosenZone.name,
                  groupSize,
                  shortDate,
                  startingArea: isSites ? chosenZone.district : null,
                })}
              </p>
            </div>
          )}
          {!chosenZone && availableForGroup > 0 && !notOnSale && (
            <p>Pick one of the {noun} above the calendar to book it for this day.</p>
          )}
          {/* When nothing is on sale, the release details below say so. */}
          {!notOnSale && !isSingle && zonesForGroup.length > 0 && (
            <p>
              <span className={chosenZone ? 'font-semibold' : 'text-3xl font-bold text-green-700'}>{availableForGroup}</span> of{' '}
              {zonesForGroup.length - failed.length} {noun} available for your group
            </p>
          )}
          {release && <ReleaseBanner release={release} permitId={permitId} />}
          {groupNote && groupSize > groupNote.over && <p>{groupNote.text}</p>}
          {showDateNote && (
            <p>
              Recreation.gov will open on today's date. Choose{' '}
              <span className="font-semibold">{shortDate}</span> there.
            </p>
          )}
        </aside>
      </div>

      {failed.length > 0 && (
        <LoadFailureNotice
          failed={failed}
          total={zonesForGroup.length}
          noun={noun}
          retrying={retrying}
          onRetry={onRetryFailed}
        />
      )}

      {/* Name search (entry-point heavy permits only) and the zone map, which
          stays closed until asked for. An interactive embed beats an image. */}
      {((showFilters && !isSingle) || hasMap) && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
          {showFilters && !isSingle && (
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${noun} by name…`}
              className="w-full sm:max-w-sm h-[42px] px-3 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent"
            />
          )}
          {hasMap && (
            <button
              onClick={() => setShowMap((v) => !v)}
              aria-expanded={showMap}
              className="self-start sm:self-auto h-[42px] px-4 text-sm font-medium text-stone-700 bg-white border border-stone-200 rounded-xl hover:bg-stone-50"
            >
              {showMap ? 'Hide map' : 'Show map'}
            </button>
          )}
        </div>
      )}

      {hasMap && showMap && (
        <div className="mb-8 rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm">
          {mapEmbed ? (
            <iframe
              src={mapEmbed}
              title={`${permitName || 'Permit'} zone map`}
              className="w-full block aspect-[16/10]"
            />
          ) : (
            [mapImage].flat().map((src) => (
              <img
                key={src}
                src={src}
                alt={`${permitName || 'Permit'} zone map`}
                className="max-h-[78vh] w-auto mx-auto block"
              />
            ))
          )}
        </div>
      )}

      {zones.length === 0 ? (
        <div className="text-center py-20 text-stone-400">
          <p className="text-4xl mb-3">🗺️</p>
          <p className="text-lg font-medium">No zone data found.</p>
          <p className="text-sm mt-1">
            Try a different date or check that the permit ID is correct.
          </p>
        </div>
      ) : searched.length === 0 ? (
        <div className="text-center py-16 text-stone-400">
          <p className="text-4xl mb-3">🔍</p>
          <p className="text-lg font-medium">No {noun} match “{search.trim()}”.</p>
        </div>
      ) : allowed.length === 0 ? (
        <div className="text-center py-16 text-stone-400">
          <p className="text-4xl mb-3">👥</p>
          <p className="text-lg font-medium">
            {isSingle
              ? `One ${zones[0].name} permit doesn't cover a group of ${groupSize}.`
              : `None of these ${noun} take a group of ${groupSize}.`}
          </p>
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
        // Permits with campsites (RMNP, Joshua Tree): group by starting-point
        // district, with open camping zones above numbered campsites.
        (() => {
          const byDistrict = new Map()
          available.forEach((z) => {
            const key = z.district || 'Other'
            if (!byDistrict.has(key)) byDistrict.set(key, [])
            byDistrict.get(key).push(z)
          })
          let cardIndex = 0
          return [...byDistrict.entries()]
            .sort(
              ([a, [zoneA]], [b, [zoneB]]) =>
                (zoneA.quotaUnit === 'sites') - (zoneB.quotaUnit === 'sites') || a.localeCompare(b)
            )
            .map(([district, group]) => (
              <section key={district} className="mb-8 last:mb-0">
                <h3 className="text-sm font-semibold text-stone-500 uppercase tracking-wide mb-3">
                  {district}{' '}
                  <span className="text-stone-400 font-normal normal-case tracking-normal">
                    · {group.length} {group[0].quotaUnit === 'sites' ? 'campsite' : 'zone'}
                    {group.length === 1 ? '' : 's'}
                  </span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {group.map((zone) => {
                    const i = cardIndex++
                    return (
                      <TrailheadCard
                        key={zone.id}
                        zone={zone}
                        {...cardProps}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {available.map((zone, i) => (
            <TrailheadCard
              key={zone.id}
              zone={zone}
              {...cardProps}
              imageUrl={imageUrls.length > 0 ? imageUrls[i % imageUrls.length] : null}
              gradientIndex={i}
            />
          ))}
        </div>
      )}

      <CollapsedZones
        zones={unavailable}
        label={`unavailable ${unavailable.length === 1 ? one : noun}`}
        open={showUnavailable}
        onToggle={() => setShowUnavailable((v) => !v)}
        cardProps={cardProps}
      />
      <CollapsedZones
        zones={notAllowed}
        label={`${notAllowed.length === 1 ? `${one} that doesn't` : `${noun} that don't`} take a group of ${groupSize}`}
        open={showNotAllowed}
        onToggle={() => setShowNotAllowed((v) => !v)}
        cardProps={cardProps}
      />
      {photoZone && (
        <PhotoDialog
          zone={photoZone}
          permitId={permitId}
          area={placePhotoArea}
          onClose={() => setPhotoZone(null)}
        />
      )}
    </div>
  )
}
