import { calendarCell } from '../calendarDay'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const STYLES = {
  open: 'bg-green-100 border-green-600 text-green-950 font-semibold hover:bg-green-200',
  limited: 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100',
  lottery: 'bg-amber-200 border-amber-400 text-amber-950 hover:bg-amber-300',
  later: 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100',
  'in-person': 'bg-violet-50 border-violet-200 text-violet-800 hover:bg-violet-100',
  full: 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100',
  unknown: 'bg-white border-dashed border-amber-500 text-amber-800 hover:bg-amber-50',
  none: 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50',
  past: 'bg-stone-50 border-transparent text-stone-400',
}

const LEGEND = [
  ['open', 'Room for your group'],
  ['limited', 'Too few left'],
  ['full', 'Full'],
  ['lottery', 'Lottery open until this date'],
  ['later', 'Opens, or adds more, on this date'],
  ['in-person', 'Walk-up only'],
  ['unknown', "Didn't load"],
]

const formatMonth = (ym) =>
  new Date(`${ym}-15T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

export default function MonthCalendar({
  days,
  month,
  loadedAt,
  zones,
  zoneId,
  onZoneChange,
  allLabel,
  groupSize,
  selectedDate,
  today,
  onSelectDate,
  onShiftMonth,
  onRefresh,
  loading,
  error,
}) {
  const cells = days.map((day) => ({ date: day.date, ...calendarCell(day, zoneId, groupSize, today) }))
  const kinds = new Set(cells.map((c) => c.kind))
  const openDays = cells.filter((c) => c.kind === 'open').length
  const monthName = formatMonth(month)
  const leadingBlanks = new Date(`${month}-01T12:00:00`).getDay()
  const loadedTime = new Date(loadedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const arrow =
    'w-10 h-10 rounded-xl border border-stone-200 text-lg text-stone-600 hover:bg-stone-50 disabled:text-stone-300 disabled:hover:bg-transparent'

  return (
    <section
      aria-label="Month calendar"
      aria-busy={loading}
      className="mb-8 p-3 sm:p-6 bg-white rounded-2xl shadow-sm border border-stone-200"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <select
          value={zoneId ?? ''}
          onChange={(e) => onZoneChange(e.target.value || null)}
          aria-label="Show in calendar"
          className="w-full sm:max-w-sm h-[42px] px-3 text-sm border border-stone-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent"
        >
          <option value="">{allLabel}</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
        <div className="flex items-center justify-between sm:justify-end gap-3">
          <button
            onClick={() => onShiftMonth(-1)}
            disabled={loading || month <= today.slice(0, 7)}
            aria-label="Previous month"
            className={arrow}
          >
            ‹
          </button>
          <h3 className="sm:min-w-36 text-center font-semibold text-stone-800" aria-live="polite">
            {monthName}
          </h3>
          <button
            onClick={() => onShiftMonth(1)}
            disabled={loading}
            aria-label="Next month"
            className={arrow}
          >
            ›
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </p>
      )}

      <div className={`grid grid-cols-7 gap-1 sm:gap-2 transition-opacity ${loading ? 'opacity-40' : ''}`}>
        {WEEKDAYS.map((name) => (
          <div key={name} className="text-center text-xs font-medium text-stone-500 pb-1">
            {name}
          </div>
        ))}
        {cells.map((cell, i) => {
          const selected = cell.date === selectedDate
          const label = new Date(`${cell.date}T12:00:00`).toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })
          return (
            <button
              key={cell.date}
              onClick={() => onSelectDate(cell.date)}
              disabled={loading || cell.kind === 'past'}
              aria-pressed={selected}
              aria-label={`${label}: ${cell.title}`}
              title={cell.title}
              style={i === 0 ? { gridColumnStart: leadingBlanks + 1 } : undefined}
              className={`min-w-0 min-h-[52px] sm:min-h-[60px] px-1 sm:px-2 py-1.5 rounded-lg border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-700 ${
                STYLES[cell.kind]
              } ${selected ? 'ring-2 ring-stone-800' : ''}`}
            >
              <span className="block text-xs sm:text-sm">{Number(cell.date.slice(8))}</span>
              <span className="block sm:hidden text-xs">{cell.short}</span>
              <span className="hidden sm:block text-xs leading-tight">{cell.text}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-600">
        {LEGEND.filter(([kind]) => kinds.has(kind)).map(([kind, label]) => (
          <span key={kind} className="flex items-center gap-1.5">
            <span className={`w-3.5 h-3.5 rounded border ${STYLES[kind]}`} aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <p>
          {zoneId !== null && `Open for your group on ${openDays} ${openDays === 1 ? 'day' : 'days'}. `}
          Pick a day to see it below.
        </p>
        <p>
          {loading ? 'Loading…' : `Loaded at ${loadedTime}`}{' '}
          <button
            onClick={onRefresh}
            disabled={loading}
            className="ml-1 font-medium text-green-700 hover:underline disabled:text-stone-400"
          >
            Refresh
          </button>
        </p>
      </div>
    </section>
  )
}
