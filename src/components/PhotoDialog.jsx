import { useEffect, useRef } from 'react'
import { photoSearchUrl, placePhoto } from '../placePhotos'

const linkClass = 'text-green-700 hover:underline'

// A place's photo at full size, with its credit.
export default function PhotoDialog({ zone, permitId, area, onClose }) {
  const ref = useRef(null)
  const photo = placePhoto(permitId, zone.id)

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the backdrop lands on the dialog itself.
      onClick={(e) => e.target === ref.current && ref.current.close()}
      aria-label={`Photo of ${photo.caption}`}
      className="p-0 w-[min(56rem,calc(100vw-2rem))] max-w-none rounded-2xl bg-white shadow-xl backdrop:bg-black/70"
    >
      <img src={photo.url} alt={photo.caption} className="block w-full max-h-[70vh] object-contain bg-stone-900" />
      <div className="p-4 flex items-start justify-between gap-4 text-sm text-stone-600">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-stone-800">{photo.caption}</h3>
          <p>{zone.name}</p>
          <p className="text-xs text-stone-500">
            Photo:{' '}
            {photo.author}, from{' '}
            <a href={photo.source} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {photo.source.includes('wikimedia.org') ? 'Wikimedia Commons' : 'nps.gov'}
            </a>
            ,{' '}
            {photo.licenseUrl ? (
              <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {photo.license}
              </a>
            ) : (
              photo.license.toLowerCase()
            )}
            , resized
          </p>
          <p>
            <a
              href={photoSearchUrl({ permitId, zone, area })}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              Search for more photos →
            </a>
          </p>
        </div>
        <button
          onClick={() => ref.current.close()}
          className="shrink-0 h-10 px-4 font-medium text-stone-700 border border-stone-200 rounded-xl hover:bg-stone-50"
        >
          Close
        </button>
      </div>
    </dialog>
  )
}
