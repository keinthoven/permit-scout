import { useState, useCallback } from 'react'
import SearchPanel from '../components/SearchPanel'
import TrailheadGrid from '../components/TrailheadGrid'
import {
  extractPermitId,
  getPermitAvailability,
  getPermitDetails,
  getPermitDivisions,
  getFacilityMedia,
  getYosemiteContent,
  getYosemiteAvailability,
  getPermitItineraryContent,
  getPermitItineraryAvailability,
  NOT_RESPONDING,
} from '../api'
import { getPreset } from '../presets'
import { normalizeRecgov, normalizeYosemite, normalizeRmnp } from '../normalize'
import { applyRelease } from '../releaseRules'

export default function PermitCheckerPage() {
  const [permitInput, setPermitInput] = useState('233261')
  const [selectedDate, setSelectedDate] = useState('')
  const [groupSize, setGroupSize] = useState(1)
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [activePermitId, setActivePermitId] = useState(null)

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

    setLoading(true)
    setError(null)
    setResults(null)

    try {
      const preset = getPreset(permitId)

      if (preset?.apiType === 'permitinyo') {
        const [content, availability] = await Promise.all([
          getYosemiteContent(permitId),
          getYosemiteAvailability(permitId, selectedDate),
        ])

        if (!content) {
          setError('Permit not found. Double-check your permit ID.')
          return
        }

        setResults({
          date: selectedDate,
          ...applyRelease(availability ? normalizeYosemite(content, availability, selectedDate, preset.walkUp) : [], permitId, selectedDate),
          permitName: content.name,
          media: (preset.images || []).map((url) => ({ url })),
          mapImage: preset.mapImage || null,
          mapEmbed: preset.mapEmbed || null,
          showFilters: true,
          accessible: !!availability,
        })
        setActivePermitId(permitId)
      } else if (preset?.apiType === 'permititinerary') {
        const content = await getPermitItineraryContent(permitId)
        if (!content) {
          setError('Permit not found. Double-check your permit ID.')
          return
        }

        const visibleIds = Object.entries(content.divisions || {})
          .filter(([, div]) => !div.is_hidden)
          .map(([id]) => id)

        const perDivision = await getPermitItineraryAvailability(
          permitId,
          visibleIds,
          selectedDate
        )

        if (!Object.values(perDivision).some(Boolean)) {
          setError(NOT_RESPONDING)
          return
        }

        setResults({
          date: selectedDate,
          ...applyRelease(normalizeRmnp(content, perDivision, selectedDate), permitId, selectedDate),
          permitName: content.name,
          media: (preset.images || []).map((url) => ({ url })),
          mapImage: preset.mapImage || null,
          mapEmbed: preset.mapEmbed || null,
          showFilters: true,
          accessible: true,
          source: { permitId, content, perDivision }, // for retrying failed campsites
        })
        setActivePermitId(permitId)
      } else {
        const [availability, details, divisions, media] = await Promise.all([
          getPermitAvailability(permitId, selectedDate),
          getPermitDetails(permitId),
          getPermitDivisions(permitId),
          getFacilityMedia(permitId),
        ])

        const hasZones = divisions?.map && Object.keys(divisions.map).length > 0
        if (!hasZones && !availability) {
          // The permit may exist on one of Recreation.gov's newer systems.
          const content = await getYosemiteContent(permitId)
          if (content) {
            setResults({ accessible: false, unsupported: true, permitId, permitName: content.name })
            return
          }
          if (!details) {
            setError('Permit not found. Double-check your permit ID.')
            return
          }
        }

        setResults({
          date: selectedDate,
          ...applyRelease(availability ? normalizeRecgov(availability, divisions?.map, selectedDate) : [], permitId, selectedDate),
          permitName: details?.FacilityName,
          media: media || [],
          mapImage: preset?.mapImage || null,
          mapEmbed: preset?.mapEmbed || null,
          showFilters: false,
          accessible: !!availability,
        })
        setActivePermitId(permitId)
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [permitInput, selectedDate])

  const handleRetryFailed = useCallback(async () => {
    const { source, date } = results
    const { permitId, content, perDivision } = source
    const pending = { ...results, retrying: true }
    setResults(pending)

    const failedIds = Object.keys(perDivision).filter((id) => !perDivision[id])
    const merged = {
      ...perDivision,
      ...(await getPermitItineraryAvailability(permitId, failedIds, date)),
    }

    const updated = {
      ...results,
      ...applyRelease(normalizeRmnp(content, merged, date), permitId, date),
      source: { permitId, content, perDivision: merged },
    }
    // Drop the answer if a new search has replaced these results.
    setResults((current) => (current === pending ? updated : current))
  }, [results])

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

      {results && !loading && results.accessible && (
        <TrailheadGrid
          zones={results.zones || []}
          permitName={results.permitName}
          facilityMedia={results.media}
          release={results.release}
          selectedDate={results.date}
          groupSize={groupSize}
          permitId={activePermitId}
          mapImage={results.mapImage}
          mapEmbed={results.mapEmbed}
          showFilters={results.showFilters}
          retrying={!!results.retrying}
          onRetryFailed={handleRetryFailed}
        />
      )}

      {results && !loading && results.unsupported && (
        <div className="mt-20 text-center text-stone-400">
          <p className="text-4xl mb-3">🏕️</p>
          <p className="font-medium text-stone-500">
            Permit Scout can't read availability for {results.permitName || 'this permit'} yet.
          </p>
          <a
            href={`https://www.recreation.gov/permits/${results.permitId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-2 text-sm font-medium text-green-700 hover:underline"
          >
            Check the listing on Recreation.gov →
          </a>
        </div>
      )}

      {results && !loading && !results.accessible && !results.unsupported && (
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
