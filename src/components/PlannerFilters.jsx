import { STATES } from '../areas'
import { toggleLabel } from '../plannerFilters'

const FIELD =
  'h-[42px] px-3 text-sm border border-stone-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent'

// `rows` is [{ key, title, options: [{ value, label, style }], counts }]
const FIELD_LABEL = 'block text-xs font-medium text-stone-500 mb-1.5'

export default function PlannerFilters({
  filters,
  onChange,
  tripDate,
  minDate,
  onTripDate,
  onClear,
  rows,
  shown,
  total,
}) {
  const picked = rows.flatMap((row) =>
    row.options
      .filter((o) => filters[row.key].includes(o.value))
      .map((o) => ({ ...o, clear: () => onChange(toggleLabel(filters, row.key, o.value)) }))
  )
  const plain = 'bg-stone-100 text-stone-700'
  if (filters.state) {
    picked.unshift({
      value: 'state',
      label: filters.state,
      style: plain,
      clear: () => onChange({ ...filters, state: '' }),
    })
  }
  if (filters.search.trim()) {
    picked.unshift({
      value: 'search',
      label: `“${filters.search.trim()}”`,
      style: plain,
      clear: () => onChange({ ...filters, search: '' }),
    })
  }
  if (tripDate) {
    const date = new Date(tripDate + 'T12:00:00').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    picked.unshift({
      value: 'tripDate',
      label: `Trip date: ${date}`,
      style: plain,
      clear: () => onTripDate(''),
    })
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
      <div className="p-5">
        <div className="flex flex-wrap items-baseline gap-x-3 mb-4">
          <h2 className="text-base font-semibold text-stone-700">Filter areas</h2>
          <p className="text-xs text-stone-500">
            Tap labels to filter. Their colors match the cards and map.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-[auto_1fr_auto] gap-3 mb-5">
          <label className="col-span-2 sm:col-span-1">
            <span className={FIELD_LABEL}>Target trip date (optional)</span>
            <input
              type="date"
              value={tripDate}
              min={minDate}
              onChange={(e) => onTripDate(e.target.value)}
              className={`${FIELD} w-full sm:w-52`}
            />
          </label>
          <label>
            <span className={FIELD_LABEL}>Search</span>
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              placeholder="Name or keyword"
              className={`${FIELD} w-full`}
            />
          </label>
          <label>
            <span className={FIELD_LABEL}>State</span>
            <select
              value={filters.state}
              onChange={(e) => onChange({ ...filters, state: e.target.value })}
              className={`${FIELD} w-full`}
            >
              <option value="">All states</option>
              {STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-4 sm:gap-3">
          {rows.map((row) => (
            <div
              key={row.key}
              role="group"
              aria-label={row.title}
              className="flex flex-col sm:flex-row gap-2"
            >
              <span className="text-xs text-stone-500 font-medium sm:w-28 shrink-0 sm:pt-1.5">
                {row.title}
              </span>
              <div className="flex flex-wrap gap-2">
                {row.options.map((o) => {
                  const on = filters[row.key].includes(o.value)
                  const count = row.counts[o.value] ?? 0
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      disabled={!on && count === 0}
                      onClick={() => onChange(toggleLabel(filters, row.key, o.value))}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 ${o.style} ${
                        on ? 'ring-2 ring-stone-800' : 'enabled:hover:ring-2 enabled:hover:ring-stone-300'
                      }`}
                    >
                      {on && <span aria-hidden="true">✓ </span>}
                      {o.label} <span className="font-normal opacity-70">{count}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-5 py-3 min-h-[54px] bg-stone-50 border-t border-stone-200 text-sm text-stone-600">
        <p className="mr-1" aria-live="polite">
          Showing <span className="font-semibold text-stone-800">{shown}</span> of {total} areas
        </p>
        {picked.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={p.clear}
            aria-label={`Remove filter: ${p.label}`}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${p.style}`}
          >
            {p.label} <span aria-hidden="true" className="ml-0.5">×</span>
          </button>
        ))}
        {picked.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="ml-1 text-sm text-green-700 hover:text-green-900 font-medium underline underline-offset-2"
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  )
}
