const MAX_NAMES = 5

// Lists campsites whose availability couldn't be loaded, with a button to try
// only those again.
export default function LoadFailureNotice({ failed, total, noun, retrying, onRetry }) {
  const names = failed.slice(0, MAX_NAMES).map((z) => z.name.replace(/\s*\(Snow-free[^)]*\)/i, ''))
  const more = failed.length - names.length
  return (
    <div
      role="status"
      className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div>
        <p className="font-semibold">
          {failed.length} of {total} {noun} didn't load
        </p>
        <p className="mt-0.5">
          {names.join(', ')}
          {more > 0 && `, and ${more} more`}
        </p>
      </div>
      <button
        onClick={onRetry}
        disabled={retrying}
        className="shrink-0 px-4 py-2 rounded-xl bg-amber-900 hover:bg-amber-800 disabled:opacity-60 text-white font-semibold transition-colors"
      >
        {retrying ? 'Trying again…' : 'Try these again'}
      </button>
    </div>
  )
}
