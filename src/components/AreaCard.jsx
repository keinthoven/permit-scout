import { useState } from 'react'
import { PERMIT_TYPE_LABELS } from '../areas'
import { computeBooking, URGENCY_STYLES } from '../bookingCalculator'

// Soft pastel badge styles for the permit-type chip
export const PERMIT_TYPE_STYLES = {
  quota: 'bg-sky-100 text-sky-800',
  lottery: 'bg-amber-100 text-amber-800',
  'self-issue': 'bg-emerald-100 text-emerald-800',
}

// Pastel region gradients — light enough for dark text on top
export const REGION_GRADIENTS = {
  'Sierra Nevada': 'from-emerald-100 to-teal-200',
  'Bay Area / Coast': 'from-cyan-100 to-sky-200',
  'Northern California': 'from-orange-100 to-rose-200',
  'Pacific Northwest': 'from-green-100 to-emerald-200',
  'Rocky Mountains': 'from-slate-100 to-blue-200',
  'Southwest': 'from-amber-100 to-orange-200',
  'Midwest': 'from-teal-100 to-cyan-200',
  'Northern Rockies': 'from-stone-100 to-amber-100',
}

function CountdownPill({ status, daysUntil, urgency }) {
  const base =
    'inline-block shrink-0 px-2 py-0.5 text-[11px] font-semibold rounded-full text-center leading-tight'
  if (status === 'open-now') {
    return <span className={`${base} bg-emerald-200 text-emerald-900`}>Open now</span>
  }
  if (daysUntil == null || daysUntil < 0) return null
  const closing = status === 'lottery-open'
  const when = daysUntil === 0 ? 'today' : `in ${daysUntil}d`
  return (
    <span className={`${base} ${URGENCY_STYLES[urgency].badge}`}>
      {closing ? `Closes ${when}` : daysUntil === 0 ? 'Today' : `${daysUntil}d`}
    </span>
  )
}

function listingUrl(sub) {
  if (sub.url) return sub.url
  if (!sub.recGovId) return null
  const path = sub.type === 'campground' ? 'camping/campgrounds' : 'permits'
  return `https://www.recreation.gov/${path}/${sub.recGovId}`
}

function ListingLink({ sub }) {
  const url = listingUrl(sub)
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-block mt-1.5 text-[11px] font-medium text-emerald-700 hover:text-emerald-900"
    >
      {sub.url ? 'View the booking site →' : 'View on Recreation.gov →'}
    </a>
  )
}

// With a trip date: when to book that date.
function TripDateRow({ sub, tripDate }) {
  const booking = computeBooking(sub, tripDate)

  return (
    <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
      <div className="flex items-start justify-between gap-2 mb-1">
        <h4 className="font-medium text-stone-700 text-[13px] leading-tight">
          {sub.name}
        </h4>
        <CountdownPill {...booking} />
      </div>

      <p className="text-sm font-semibold text-stone-800">{booking.label}</p>
      {booking.details.map((line) => (
        <p key={line} className="text-xs text-stone-500 mt-0.5">{line}</p>
      ))}

      <ListingLink sub={sub} />
    </div>
  )
}

const STRIPES = 'repeating-linear-gradient(135deg, #57534e 0 2px, #fff 2px 5px)'

// Keep in step with SeasonBar
const BAR_KEY = [
  ['Today', 'w-0.5 h-4 bg-stone-600'],
  ['Bookable now', 'w-6 h-3 rounded-sm bg-stone-600'],
  ['Lottery open', 'w-6 h-3 border border-stone-600', STRIPES],
  ['Permit season', 'w-6 h-3 rounded-sm border border-stone-600 bg-white'],
  ['Outside permit season', 'w-6 border-t border-stone-400'],
]

export function SeasonBarKey() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-600">
      {BAR_KEY.map(([label, shape, background]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={shape} style={{ background }} />
          {label}
        </span>
      ))}
    </div>
  )
}

// The box is the permit season and the thin line is the rest of the year.
// Dates that can be booked now are filled in on both.
function SeasonBar({ timeline }) {
  const { months, today, seasonLabel, seasons, open, lottery } = timeline
  const place = ({ from, to }) => ({ left: `${from}%`, width: `${to - from}%` })
  const inSeason = (span) =>
    seasons
      .map((s) => ({ from: Math.max(s.from, span.from), to: Math.min(s.to, span.to) }))
      .filter((s) => s.to > s.from)
  const layer = (spans, className, style) =>
    spans.map((s) => (
      <div key={s.from} className={`absolute ${className}`} style={{ ...place(s), ...style }} />
    ))

  return (
    <div
      role="img"
      aria-label={seasonLabel || 'No permit season'}
      className="mt-3"
    >
      <div className="relative h-3">
        <div
          className={`absolute inset-x-0 top-1/2 border-t border-stone-400 ${
            seasons.length ? '' : 'border-dashed'
          }`}
        />
        {layer(open, 'top-1/2 -mt-px h-[3px] bg-stone-600')}
        {layer(seasons, 'inset-y-0 rounded-sm border border-stone-600 bg-white')}
        {layer(open.flatMap(inSeason), 'inset-y-0 rounded-sm bg-stone-600')}
        {layer(lottery.flatMap(inSeason), 'inset-y-0 border border-stone-600', { background: STRIPES })}
        <div
          className="absolute -inset-y-1 w-0.5 -ml-px bg-stone-600 ring-2 ring-stone-50"
          style={{ left: `${today}%` }}
        />
      </div>
      <div className="mt-1.5 grid grid-cols-12 text-[11px] text-stone-500">
        {months.map((m, i) => (
          <span key={i}>{m}</span>
        ))}
      </div>
    </div>
  )
}

// Without a trip date: what can be booked today.
function TodayRow({ sub, today, showDetails }) {
  const { headline, lines, rule, timeline } = today
  const [next, ...more] = lines
  const details = [
    ...more,
    rule,
    timeline.seasonLabel && `${timeline.seasonLabel}.`,
  ].filter(Boolean)

  return (
    <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
      <h4 className="text-xs text-stone-600 leading-tight">{sub.name}</h4>
      <p className="mt-1 text-base font-semibold leading-snug text-stone-800">{headline}</p>
      <SeasonBar timeline={timeline} />
      {next && <p className="mt-1.5 text-xs text-stone-600">{next}</p>}
      {showDetails &&
        details.map((line) => (
          <p key={line} className="mt-1 text-xs text-stone-500">{line}</p>
        ))}
      <ListingLink sub={sub} />
    </div>
  )
}

// `today` is this area's entry from bookableTodayByArea().
export default function AreaCard({ area, tripDate, today }) {
  const { name, state, region, season, notes, permitType, subLocations } = area
  const [showNotes, setShowNotes] = useState(false)

  const typeLabel = PERMIT_TYPE_LABELS[permitType]
  const typeBadge = PERMIT_TYPE_STYLES[permitType] || 'bg-stone-100 text-stone-600'
  const seasonText = season.end ? `${season.start} – ${season.end}` : season.start
  const gradient = REGION_GRADIENTS[region] || 'from-stone-100 to-stone-200'

  return (
    <div className="rounded-2xl bg-white border border-stone-200 shadow-sm hover:shadow-md transition-shadow flex flex-col overflow-hidden">
      {/* Pastel gradient header */}
      <div className={`px-5 pt-4 pb-3 bg-gradient-to-br ${gradient}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-stone-800 text-base leading-tight">
              {name}
            </h3>
            <p className="text-[11px] text-stone-600/80 mt-0.5">
              {state} · {region}{tripDate && ` · ${seasonText}`}
            </p>
          </div>
          <span
            className={`shrink-0 px-2 py-0.5 text-[11px] font-semibold rounded-full ${typeBadge}`}
          >
            {typeLabel}
          </span>
        </div>

        {/* Optional details toggle — keeps notes available without cluttering */}
        {(notes || !tripDate) && (
          <button
            onClick={() => setShowNotes((v) => !v)}
            className="mt-2 text-[11px] text-stone-700/70 hover:text-stone-900"
          >
            {showNotes ? 'Hide details' : 'Show details'}
          </button>
        )}
        {showNotes && notes && (
          <p className="mt-1.5 text-xs text-stone-700 leading-relaxed">{notes}</p>
        )}
      </div>

      {/* Sub-locations — the actionable booking info */}
      <div className="px-5 py-4 flex flex-col gap-2 flex-1">
        {subLocations.map((sub) =>
          tripDate ? (
            <TripDateRow key={sub.id} sub={sub} tripDate={tripDate} />
          ) : (
            <TodayRow key={sub.id} sub={sub} today={today.subs[sub.id]} showDetails={showNotes} />
          )
        )}
      </div>
    </div>
  )
}

export const URGENCY_RANK = { critical: 0, soon: 1, later: 2, none: 3 }

export function areaUrgency(area, tripDate) {
  return area.subLocations.reduce((best, sub) => {
    const { urgency } = computeBooking(sub, tripDate)
    return URGENCY_RANK[urgency] < URGENCY_RANK[best] ? urgency : best
  }, 'none')
}
