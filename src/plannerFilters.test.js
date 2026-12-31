import { describe, expect, it } from 'vitest'
import { AREAS } from './areas'
import { bookableTodayByArea } from './bookableToday'
import { NO_FILTERS, countLabels, filterAreas, toggleLabel } from './plannerFilters'
import shapes from './wildernessShapes.json'

const today = bookableTodayByArea(AREAS, new Date('2026-12-30T20:00:00-08:00'))
const bookingOf = (area) => Object.values(today[area.id].subs).map((s) => s.status)
const show = (filters) => filterAreas(AREAS, { ...NO_FILTERS, ...filters }, bookingOf)
const names = (filters) => show(filters).map((a) => a.name).sort()

describe('filterAreas', () => {
  it('shows everything with no filters', () => {
    expect(show({})).toHaveLength(AREAS.length)
  })
  it('shows only areas with an open lottery', () => {
    expect(names({ booking: ['lottery-open'] })).toEqual([
      'Grand Canyon Backcountry',
      'Yosemite Wilderness',
    ])
  })
  it('matches an area on any of its permits', () => {
    // Yosemite has an open lottery and leftovers that are not on sale yet
    expect(names({ booking: ['not-yet'] })).toContain('Yosemite Wilderness')
  })
  it('widens within a row and narrows across rows', () => {
    const sierra = show({ region: ['Sierra Nevada'] })
    const southwest = show({ region: ['Southwest'] })
    const both = show({ region: ['Sierra Nevada', 'Southwest'] })
    expect(both).toHaveLength(sierra.length + southwest.length)
    expect(show({ region: ['Sierra Nevada', 'Southwest'], booking: ['on-sale'] })).toEqual(
      both.filter((a) => bookingOf(a).includes('on-sale'))
    )
  })
  it('combines search and state with the labels', () => {
    expect(names({ search: ' yosemite ', state: 'CA', permitType: ['lottery'] })).toEqual([
      'Yosemite Wilderness',
    ])
    expect(show({ search: 'yosemite', state: 'WA' })).toEqual([])
  })
})

describe('countLabels', () => {
  const count = (filters, row) =>
    countLabels(AREAS, { ...NO_FILTERS, ...filters }, row, bookingOf)

  it('counts what each label would show, given the other rows', () => {
    const counts = count({ booking: ['lottery-open'] }, 'region')
    expect(counts).toEqual({ 'Sierra Nevada': 1, Southwest: 1 })
  })
  it('ignores picks in its own row', () => {
    expect(count({ region: ['Midwest'] }, 'region')).toEqual(count({}, 'region'))
  })
  it('counts an area once when several permits share a label', () => {
    expect(count({}, 'booking')['on-sale']).toBe(show({ booking: ['on-sale'] }).length)
  })
})

it('toggles a label on and off without touching other filters', () => {
  const start = { ...NO_FILTERS, state: 'CA' }
  const on = toggleLabel(start, 'region', 'Southwest')
  expect(on).toEqual({ ...start, region: ['Southwest'] })
  expect(toggleLabel(on, 'region', 'Southwest')).toEqual(start)
})

it('keeps the Inyo map shape in the Sierra, so filters zoom in on it', () => {
  const lngs = shapes['inyo-national-forest'].geometry.coordinates.flat(2).map(([lng]) => lng)
  expect(Math.max(...lngs)).toBeLessThan(-117)
})
