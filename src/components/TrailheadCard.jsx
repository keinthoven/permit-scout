import { bookingUrl, listingUrl } from '../booking'
import { photoSearchUrl, placePhoto } from '../placePhotos'
import { groupAvailability, groupLimitReason } from '../groupFit'

const GRADIENTS = [
  'from-emerald-800 to-teal-900',
  'from-green-700 to-emerald-900',
  'from-slate-700 to-green-900',
  'from-stone-600 to-emerald-800',
  'from-teal-700 to-cyan-900',
  'from-green-600 to-slate-800',
  'from-lime-700 to-green-900',
  'from-cyan-700 to-teal-900',
]

const REMAINING_LABELS = {
  people: 'spots left',
  sites: 'sites left',
  groups: 'group permits left',
}

const REMAINING_COLORS = {
  available: 'text-green-600',
  limited: 'text-amber-500',
  full: 'text-red-500',
}

function formatReleaseDate(releaseDate) {
  if (!releaseDate) return null
  const d = new Date(releaseDate)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function Badge({ zone, groupSize }) {
  const { status } = zone
  const availability = groupAvailability(zone, groupSize)
  const limitReason = groupLimitReason(zone, groupSize)

  if (limitReason)
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-stone-200 text-stone-600 rounded-full whitespace-nowrap">
        {limitReason}
      </span>
    )
  if (status === 'no-quota')
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-stone-200 text-stone-500 rounded-full">
        Unavailable
      </span>
    )
  if (status === 'failed')
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-amber-100 text-amber-900 rounded-full whitespace-nowrap">
        Couldn't load
      </span>
    )
  if (status === 'closed')
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-stone-200 text-stone-600 rounded-full">
        Closed
      </span>
    )
  if (status === 'walk-up')
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-violet-100 text-violet-800 rounded-full whitespace-nowrap">
        Walk-up only
      </span>
    )
  if (zone.lotteryOpen)
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-amber-200 text-amber-900 rounded-full">
        Lottery open
      </span>
    )
  if (status === 'not-released')
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-sky-100 text-sky-700 rounded-full">
        Not yet released
      </span>
    )
  if (availability === null)
    return (
      <span className="px-2.5 py-1 text-xs font-medium bg-stone-100 text-stone-500 rounded-full">
        No data
      </span>
    )
  if (availability === 'full')
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-red-500 text-white rounded-full">
        Full
      </span>
    )
  if (availability === 'limited')
    return (
      <span className="px-2.5 py-1 text-xs font-semibold bg-amber-400 text-amber-900 rounded-full">
        Limited
      </span>
    )
  return (
    <span className="px-2.5 py-1 text-xs font-semibold bg-green-400 text-green-900 rounded-full">
      Available
    </span>
  )
}

export default function TrailheadCard({
  zone,
  groupSize,
  permitId,
  selectedDate,
  imageUrl,
  gradientIndex,
  openDays,
  onShowMonth,
  placePhotoArea,
  onShowPhoto,
}) {
  const {
    name,
    description,
    notice,
    remaining,
    total,
    unlimited,
    status,
    releaseDate,
    releaseLabel: ruleLabel,
    lotteryOpen,
    quotaUnit,
    capacityLabel,
  } = zone
  const photo = placePhotoArea ? placePhoto(permitId, zone.id) : null
  // Tall enough to see the place. Cards without a photo match the ones beside
  // them, and stay short in a phone's single column.
  const headerHeight = photo ? 'h-36' : placePhotoArea ? 'h-20 sm:h-36' : 'h-20'
  const headerUrl = placePhotoArea ? photo?.smallUrl : imageUrl
  const availability = groupAvailability(zone, groupSize)
  const isNotAllowed = groupLimitReason(zone, groupSize) !== null
  const gradient = GRADIENTS[gradientIndex % GRADIENTS.length]

  const isUnavailable = status === 'no-quota'
  const isNotReleased = status === 'not-released'
  const isFull = availability === 'full'
  const isWalkUp = status === 'walk-up'
  const isClosed = status === 'closed'
  const isFailed = status === 'failed'
  const isDimmed = isUnavailable || isFull || isClosed || isNotAllowed
  const isBookable =
    !isNotAllowed &&
    (lotteryOpen || (!isUnavailable && !isNotReleased && !isFull && !isWalkUp && !isClosed && !isFailed))

  const openCount = openDays.get(zone.id) ?? 0
  const monthName = new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', { month: 'long' })
  const showsMonth = !isNotAllowed && !isClosed && !isFailed

  const apiDate = formatReleaseDate(releaseDate)
  // From the release rules when they apply, otherwise from Recreation.gov.
  const releaseLabel = ruleLabel || (apiDate ? `Releases ${apiDate}` : 'Not yet released')
  // Lottery sign-up is on the listing page, not the availability table.
  const ctaUrl = lotteryOpen || isFailed ? listingUrl(permitId) : bookingUrl(permitId, selectedDate)

  let ctaLabel = 'Book on Recreation.gov →'
  if (isNotAllowed) ctaLabel = `Not for a group of ${groupSize}`
  else if (isUnavailable) ctaLabel = 'No quota reported'
  else if (isFailed) ctaLabel = 'Check on Recreation.gov →'
  else if (isClosed) ctaLabel = 'Closed'
  else if (isWalkUp) ctaLabel = 'Walk-up permits only'
  else if (lotteryOpen) ctaLabel = 'Apply for the lottery →'
  else if (isNotReleased) ctaLabel = releaseLabel
  else if (isFull) ctaLabel = 'Sold Out'

  return (
    <div
      className={`rounded-2xl overflow-hidden shadow-sm border border-stone-200 bg-white flex flex-col transition-shadow duration-200 hover:shadow-md ${
        isDimmed ? 'opacity-60' : ''
      }`}
    >
      {/* Image / gradient header */}
      <div className={`relative ${headerHeight} bg-gradient-to-br ${gradient}`}>
        {headerUrl && (
          <img
            src={headerUrl}
            alt={photo?.caption ?? name}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => {
              e.target.style.display = 'none'
            }}
          />
        )}
        {/* Overlay so text is always readable */}
        <div
          className={`absolute inset-0 bg-gradient-to-t ${
            photo ? 'from-black/85 via-black/40 to-transparent' : 'from-black/75 via-black/50 to-black/25'
          }`}
        />
        <div className="absolute bottom-0 left-0 right-0 px-3 py-2 flex items-end justify-between gap-2">
          <h3 className="text-white font-bold text-sm leading-snug drop-shadow">{name}</h3>
          <Badge zone={zone} groupSize={groupSize} />
        </div>
        {/* Mouse shortcut for the photo button below. */}
        {photo && (
          <button
            onClick={() => onShowPhoto(zone)}
            aria-hidden="true"
            tabIndex={-1}
            className="absolute inset-0 w-full cursor-zoom-in"
          />
        )}
      </div>

      {/* Body */}
      <div className="p-3 flex-1 flex flex-col gap-2">
        {photo && (
          <button
            onClick={() => onShowPhoto(zone)}
            className="text-xs font-medium text-green-700 hover:underline text-left"
          >
            See photo: {photo.caption}
          </button>
        )}
        {placePhotoArea && !photo && (
          <a
            href={photoSearchUrl({ permitId, zone, area: placePhotoArea })}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-green-700 hover:underline"
          >
            Search for photos →
          </a>
        )}

        {notice && <p className="text-amber-700 text-xs leading-relaxed">{notice}</p>}

        {description && (
          <p className="text-stone-500 text-xs leading-relaxed">{description}</p>
        )}

        {capacityLabel && (
          <p className="text-xs text-stone-500">{capacityLabel}</p>
        )}

        {/* Not-yet-released cards say when they open on the button. */}
        {!isNotReleased && remaining !== null && (
          <p className="text-sm text-stone-500">
            {unlimited ? (
              <span className="text-xl font-bold text-green-600">Unlimited</span>
            ) : (
              <>
                <span className={`text-xl font-bold ${REMAINING_COLORS[availability] || 'text-stone-700'}`}>
                  {remaining}
                </span>{' '}
                {REMAINING_LABELS[quotaUnit]}
                {total !== null && `, out of ${total}`}
              </>
            )}
          </p>
        )}

        {/* CTA */}
        <div className="mt-auto pt-1">
          {showsMonth && (
            <button
              onClick={() => onShowMonth(zone.id)}
              aria-label={`See ${name} in the calendar`}
              className="mb-1.5 text-sm font-medium text-green-700 hover:underline text-left"
            >
              {openCount > 0
                ? `Open ${openCount} ${openCount === 1 ? 'day' : 'days'} in ${monthName}`
                : `See ${monthName} calendar`}
            </button>
          )}
          <a
            href={ctaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`block w-full text-center py-2 rounded-xl text-sm font-semibold transition-colors ${
              isBookable
                ? 'bg-green-800 hover:bg-green-700 text-white'
                : isFailed && !isNotAllowed
                ? 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                : 'bg-stone-100 text-stone-400 pointer-events-none'
            }`}
          >
            {ctaLabel}
          </a>
        </div>
      </div>
    </div>
  )
}
