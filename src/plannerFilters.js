// Filtering for the Trip Planner. Labels picked in the same row widen the
// results (Sierra Nevada or Southwest). Different rows narrow them (Sierra
// Nevada and on sale now).
//
// `filters` holds { search, state, permitType, region, booking }. The last
// three are lists of picked labels, and an empty list means no filter.
// `bookingOf(area)` returns the booking labels that any of its permits has.

export const LABEL_ROWS = ['permitType', 'region', 'booking']

export const NO_FILTERS = { search: '', state: '', permitType: [], region: [], booking: [] }

function labelsOf(area, row, bookingOf) {
  return row === 'booking' ? bookingOf(area) : [area[row]]
}

export function filterAreas(areas, filters, bookingOf) {
  const q = filters.search.trim().toLowerCase()
  return areas.filter((area) => {
    if (filters.state && area.state !== filters.state) return false
    for (const row of LABEL_ROWS) {
      const picked = filters[row]
      if (picked.length && !labelsOf(area, row, bookingOf).some((l) => picked.includes(l))) {
        return false
      }
    }
    return (
      !q ||
      [area.name, area.state, area.region, area.managing, ...(area.tags ?? [])]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  })
}

// How many areas each label in a row would show, given every other filter.
export function countLabels(areas, filters, row, bookingOf) {
  const counts = {}
  for (const area of filterAreas(areas, { ...filters, [row]: [] }, bookingOf)) {
    for (const label of new Set(labelsOf(area, row, bookingOf))) {
      counts[label] = (counts[label] ?? 0) + 1
    }
  }
  return counts
}

export function toggleLabel(filters, row, label) {
  const picked = filters[row]
  return {
    ...filters,
    [row]: picked.includes(label) ? picked.filter((l) => l !== label) : [...picked, label],
  }
}
