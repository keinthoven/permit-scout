import { calendarCell } from '../calendarDay'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Days you can act on get a colored label, like an event. The rest is plain text.
const STYLES = {
  open: 'bg-green-100 text-green-900 font-semibold',
  limited: 'bg-amber-50 text-amber-800',
  lottery: 'bg-amber-200 text-amber-950 font-medium',
  later: 'text-stone-600',
  'in-person': 'text-stone-600',
  full: 'text-stone-500',
  unknown: 'text-amber-800',
  none: 'text-stone-400',
}
const BAR_STYLES = { ...STYLES, later: 'bg-stone-100 text-stone-700' }

// Phones only have room for a number or date, so they get a key.
const LEGEND = [
  ['open', '12', 'has room for your group'],
  ['limited', '2', 'too few left'],
  ['later', '5/21', 'opens or adds more then'],
  ['unknown', '?', "didn't load"],
]

// Splits a month into weeks of 7, with nulls outside the month.
function toWeeks(cells, leadingBlanks) {
  const slots = [...Array(leadingBlanks).fill(null), ...cells]
  while (slots.length % 7) slots.push(null)
  return Array.from({ length: slots.length / 7 }, (_, i) => slots.slice(i * 7, i * 7 + 7))
}

// Neighboring days waiting on the same date, such as a lottery week, share one
// bar. Returns [{ start, length, cell }].
function sharedBars(week) {
  const bars = []
  week.forEach((cell, i) => {
    if (cell?.kind !== 'lottery' && cell?.kind !== 'later') return
    const last = bars.at(-1)
    if (last && last.start + last.length === i && last.cell.text === cell.text) last.length++
    else bars.push({ start: i, length: 1, cell })
  })
  return bars.filter((bar) => bar.length > 1)
}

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
  const monthName = formatMonth(month)
  const weeks = toWeeks(cells, new Date(`${month}-01T12:00:00`).getDay())
  const loadedTime = new Date(loadedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const arrow =
    'w-10 h-10 rounded-full text-2xl leading-none text-stone-600 hover:bg-stone-100 disabled:text-stone-300 disabled:hover:bg-transparent'

  return (
    <section aria-label="Month calendar" aria-busy={loading} className="min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1">
          {/* Wide enough for "September 2027", so the arrows don't move between months. */}
          <h3 className="mr-auto sm:mr-0 sm:w-44 shrink-0 whitespace-nowrap text-xl font-semibold text-stone-800" aria-live="polite">
            {monthName}
          </h3>
          <button
            onClick={() => onShiftMonth(-1)}
            disabled={loading || month <= today.slice(0, 7)}
            aria-label="Previous month"
            className={arrow}
          >
            ‹
          </button>
          <button
            onClick={() => onShiftMonth(1)}
            disabled={loading}
            aria-label="Next month"
            className={arrow}
          >
            ›
          </button>
        </div>
        {/* Nothing to choose when the permit has one entry point. */}
        {days[0].zones.length > 1 && (
          <select
            value={zoneId ?? ''}
            onChange={(e) => onZoneChange(e.target.value || null)}
            aria-label="Show in calendar"
            className="w-full sm:w-64 h-10 px-3 text-sm border border-stone-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent"
          >
            <option value="">{allLabel}</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-3 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </p>
      )}

      <div className="grid grid-cols-7">
        {WEEKDAYS.map((name) => (
          <div key={name} className="text-center text-xs text-stone-500 pb-1.5">
            {name}
          </div>
        ))}
      </div>
      <div
        className={`border-l border-t border-stone-200 transition-opacity ${loading ? 'opacity-40' : ''}`}
      >
        {weeks.map((week, w) => {
          const bars = sharedBars(week)
          const inBar = (i) => bars.some((b) => i >= b.start && i < b.start + b.length)
          return (
            <div key={w} className="grid grid-cols-7">
              {week.map((cell, i) => {
                const place = { gridColumn: i + 1, gridRow: 1 }
                const box = 'min-w-0 h-14 sm:h-[72px] border-r border-b border-stone-200'
                if (!cell) return <div key={i} style={place} className={`${box} bg-stone-50`} />
                const selected = cell.date === selectedDate
                const past = cell.kind === 'past'
                const label = new Date(`${cell.date}T12:00:00`).toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })
                return (
                  <button
                    key={i}
                    style={place}
                    onClick={() => onSelectDate(cell.date)}
                    disabled={loading || past}
                    aria-pressed={selected}
                    aria-label={`${label}: ${cell.title}`}
                    title={past ? undefined : cell.title}
                    className={`${box} p-0.5 sm:p-1 flex flex-col justify-between text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-700 ${
                      past ? 'bg-stone-50' : 'bg-white hover:bg-stone-50'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 flex items-center justify-center rounded-full text-xs sm:text-sm ${
                        selected
                          ? 'bg-green-800 text-white font-semibold'
                          : past
                          ? 'text-stone-400'
                          : cell.date === today
                          ? 'text-green-800 font-bold'
                          : 'text-stone-700'
                      }`}
                    >
                      {Number(cell.date.slice(8))}
                    </span>
                    {!past && !inBar(i) && (
                      <span className={`block w-full px-1 sm:px-1.5 py-0.5 rounded text-xs truncate ${STYLES[cell.kind]}`}>
                        <span className="sm:hidden">{cell.short}</span>
                        <span className="hidden sm:inline">{cell.text}</span>
                      </span>
                    )}
                  </button>
                )
              })}
              {bars.map(({ start, length, cell }) => (
                <span
                  key={start}
                  aria-hidden="true"
                  style={{ gridColumn: `${start + 1} / span ${length}`, gridRow: 1 }}
                  className={`self-end min-w-0 m-0.5 sm:m-1 px-1.5 py-0.5 rounded text-xs truncate pointer-events-none ${
                    BAR_STYLES[cell.kind]
                  }`}
                >
                  {length > 2 ? (
                    cell.text
                  ) : (
                    <>
                      <span className="sm:hidden">{cell.short}</span>
                      <span className="hidden sm:inline">{cell.text}</span>
                    </>
                  )}
                </span>
              ))}
            </div>
          )
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
        {LEGEND.filter(([kind]) => kinds.has(kind)).map(([kind, sample, label]) => (
          <span key={kind} className="sm:hidden">
            <span className={`px-1 py-0.5 rounded ${STYLES[kind]}`}>{sample}</span> {label}
          </span>
        ))}
        <p className="ml-auto">
          {loading ? 'Loading…' : `Updated ${loadedTime}`}{' '}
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
