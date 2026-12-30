// Says when the searched date goes on sale, or when a later batch is released.
// Always links to the listing, in case a release rule is out of date.
export default function ReleaseBanner({ release, permitId }) {
  const { phase, headline, detail, later } = release
  return (
    <div className="mb-6 p-4 bg-sky-50 border border-sky-200 rounded-xl text-sky-900 text-sm">
      {headline && <p className="font-semibold">{headline}</p>}
      {detail && <p className="mt-0.5">{detail}</p>}
      {later && <p className={headline ? 'mt-0.5' : ''}>{later}</p>}
      <a
        href={`https://www.recreation.gov/permits/${permitId}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block mt-1.5 font-medium text-green-700 hover:underline"
      >
        {phase === 'lottery-open' ? 'Apply on Recreation.gov →' : 'Check the listing on Recreation.gov →'}
      </a>
    </div>
  )
}
