import { useState, useCallback, useMemo, useRef } from 'react'
import SearchPanel from '../components/SearchPanel'
import TrailheadGrid from '../components/TrailheadGrid'
import { extractPermitId } from '../api'
import { localToday } from '../bookingCalculator'
import { daysOf, loadMonth, retryFailed, shiftMonth } from '../monthData'

export default function PermitCheckerPage() {
  const [permitInput, setPermitInput] = useState('233261')
  const [selectedDate, setSelectedDate] = useState('')
  const [groupSize, setGroupSize] = useState(1)
  // The loaded month and the day being shown: { month, date }.
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [monthLoading, setMonthLoading] = useState(false)
  const [monthError, setMonthError] = useState(null)
  const [retrying, setRetrying] = useState(false)
  // Goes up with each load, so a slow answer can't replace a newer one.
  const latestLoad = useRef(0)

  const month = results?.month
  const days = useMemo(() => (month?.accessible ? daysOf(month) : []), [month])
  const day = days.find((d) => d.date === results?.date)

  const handleSearch = useCallback(async () => {
    const permitId = extractPermitId(permitInput)
    if (!permitId) {
      setError('Please enter a valid permit ID or Recreation.gov permit URL.')
      return
    }
    if (!selectedDate) {
      setError('Please select an entry date.')
      return
    }

    const load = ++latestLoad.current
    setLoading(true)
    setMonthLoading(false)
    setRetrying(false)
    setError(null)
    setMonthError(null)
    setResults(null)
    try {
      const loaded = await loadMonth(permitId, selectedDate, { fresh: true })
      if (load === latestLoad.current) setResults({ month: loaded, date: selectedDate })
    } catch (err) {
      if (load === latestLoad.current) setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      if (load === latestLoad.current) setLoading(false)
    }
  }, [permitInput, selectedDate])

  const showDate = (date) => {
    setSelectedDate(date)
    setResults((current) => ({ ...current, date }))
  }

  // Loads a month for the permit on screen, keeping the current one until the
  // new one arrives.
  async function changeMonth(date, options) {
    const load = ++latestLoad.current
    setMonthLoading(true)
    setRetrying(false)
    setMonthError(null)
    try {
      const loaded = await loadMonth(month.permitId, date, options)
      if (load !== latestLoad.current) return
      if (loaded.accessible) {
        setResults({ month: loaded, date })
        setSelectedDate(date)
      } else {
        setMonthError("Recreation.gov didn't return availability for that month.")
      }
    } catch (err) {
      if (load === latestLoad.current) setMonthError(err.message || 'Something went wrong. Please try again.')
    } finally {
      if (load === latestLoad.current) setMonthLoading(false)
    }
  }

  async function handleRetryFailed() {
    setRetrying(true)
    const load = latestLoad.current
    const updated = await retryFailed(month)
    if (load !== latestLoad.current) return
    setResults((current) => ({ ...current, month: updated }))
    setRetrying(false)
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SearchPanel
        permitInput={permitInput}
        onPermitInputChange={setPermitInput}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        groupSize={groupSize}
        onGroupSizeChange={setGroupSize}
        onSearch={handleSearch}
        loading={loading}
      />

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          ⚠️ {error}
        </div>
      )}

      {loading && (
        <div className="mt-20 flex flex-col items-center gap-4 text-stone-400">
          <div className="w-10 h-10 border-4 border-green-700 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Scanning all destination zones…</p>
        </div>
      )}

      {day && !loading && (
        <TrailheadGrid
          key={month.permitId}
          zones={day.zones}
          release={day.release}
          selectedDate={day.date}
          permitName={month.permitName}
          facilityMedia={month.media}
          groupSize={groupSize}
          permitId={month.permitId}
          mapImage={month.mapImage}
          mapEmbed={month.mapEmbed}
          showFilters={month.showFilters}
          retrying={retrying}
          onRetryFailed={handleRetryFailed}
          calendar={{
            days,
            month: month.month,
            loadedAt: month.loadedAt,
            today: localToday(),
            loading: monthLoading,
            error: monthError,
            onSelectDate: showDate,
            onShiftMonth: (offset) => changeMonth(shiftMonth(day.date, offset, localToday())),
            onRefresh: () => changeMonth(day.date, { fresh: true }),
          }}
        />
      )}

      {month && !loading && month.unsupported && (
        <div className="mt-20 text-center text-stone-400">
          <p className="text-4xl mb-3">🏕️</p>
          <p className="font-medium text-stone-500">
            Permit Scout can't read availability for {month.permitName || 'this permit'} yet.
          </p>
          <a
            href={`https://www.recreation.gov/permits/${month.permitId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-2 text-sm font-medium text-green-700 hover:underline"
          >
            Check the listing on Recreation.gov →
          </a>
        </div>
      )}

      {month && !loading && !month.accessible && !month.unsupported && (
        <div className="mt-20 text-center text-stone-400">
          <p className="text-4xl mb-3">🔒</p>
          <p className="font-medium text-stone-500">Availability data is not accessible for this permit.</p>
          <p className="text-sm mt-2">Try a different permit ID or check Recreation.gov directly.</p>
        </div>
      )}

      {!results && !loading && !error && (
        <div className="mt-20 text-center text-stone-400">
          <p className="text-5xl mb-4">🌲</p>
          <p className="text-lg font-medium text-stone-500">
            Enter a permit ID, date, and group size to get started.
          </p>
          <p className="text-sm mt-2 max-w-md mx-auto">
            Paste a Recreation.gov permit URL or just the ID number — the app scans every
            destination zone and shows availability on one screen.
          </p>
        </div>
      )}
    </main>
  )
}
