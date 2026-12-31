import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet'
import { useEffect, useMemo } from 'react'
import 'leaflet/dist/leaflet.css'
import shapes from '../wildernessShapes.json'
import { areaUrgency } from './AreaCard'
import { TODAY_STYLES } from '../bookableToday'
import { URGENCY_STYLES } from '../bookingCalculator'

function styleFor(color, isVisible) {
  if (!isVisible) {
    return {
      color: '#9ca3af',
      weight: 1,
      fillColor: '#cbd5d1',
      fillOpacity: 0.15,
      opacity: 0.3,
    }
  }
  return {
    color,
    weight: 1.5,
    fillColor: color,
    fillOpacity: 0.5,
    opacity: 0.85,
  }
}

// Rough size of a shape, from its bounding box.
function shapeSize(feature) {
  const points = feature.geometry.coordinates.flat(feature.geometry.type === 'Polygon' ? 1 : 2)
  const lngs = points.map(([lng]) => lng)
  const lats = points.map(([, lat]) => lat)
  return (Math.max(...lngs) - Math.min(...lngs)) * (Math.max(...lats) - Math.min(...lats))
}

// Hook to fit the map bounds to all visible features when filters change.
// Compares the ids themselves, so a refresh that changes nothing leaves the map
// where the user moved it.
function FitBounds({ visibleIds }) {
  const map = useMap()
  const idKey = visibleIds.join(',')
  useEffect(() => {
    const visibleIds = idKey ? idKey.split(',') : []
    if (!visibleIds.length) return
    const bounds = visibleIds
      .map((id) => shapes[id])
      .filter(Boolean)
      .reduce((acc, feature) => {
        const coords =
          feature.geometry.type === 'Polygon'
            ? feature.geometry.coordinates.flat()
            : feature.geometry.coordinates.flat(2)
        coords.forEach(([lng, lat]) => {
          acc.push([lat, lng])
        })
        return acc
      }, [])
    if (bounds.length) {
      // Leaflet ignores a new zoom while one is still animating (250 ms), so
      // wait it out. Quick taps on several filters then end in the right place.
      const timer = setTimeout(() => {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 8, animate: true })
      }, 300)
      return () => clearTimeout(timer)
    }
  }, [idKey, map])
  return null
}

export default function RegionMap({ areas, filteredAreas, tripDate, todayByArea, onRegionClick }) {
  const filteredIds = useMemo(
    () => new Set(filteredAreas.map((a) => a.id)),
    [filteredAreas],
  )
  const visibleIds = useMemo(() => filteredAreas.map((a) => a.id), [filteredAreas])

  // Matches the cards: urgency for a trip date, otherwise what's bookable today
  const colorFor = (area) =>
    tripDate
      ? URGENCY_STYLES[areaUrgency(area, tripDate)].mapFill
      : TODAY_STYLES[todayByArea[area.id].best.status].mapFill

  // Build a stable key so GeoJSON re-renders when filters, trip date or colors change
  const geoJsonKey = `${[...filteredIds].sort().join(',')}|${tripDate || areas.map(colorFor).join()}`

  // Layer-by-layer style + interactivity
  const onEachFeature = (feature, layer) => {
    const id = feature.properties.areaId
    const area = areas.find((a) => a.id === id)
    if (!area) return

    layer.bindTooltip(area.name, {
      direction: 'top',
      sticky: true,
      className: 'region-tooltip',
    })

    layer.on({
      click: () => onRegionClick?.(id),
      mouseover: (e) => {
        e.target.setStyle({ weight: 3, fillOpacity: 0.6 })
      },
      mouseout: (e) => {
        const isVisible = filteredIds.has(id)
        e.target.setStyle(styleFor(colorFor(area), isVisible))
      },
    })
  }

  // Build a single FeatureCollection — one feature per area we have a shape for
  const featureCollection = useMemo(() => {
    const features = []
    for (const area of areas) {
      const shape = shapes[area.id]
      if (!shape) continue
      features.push({
        ...shape,
        properties: { ...shape.properties, areaId: area.id, name: area.name },
      })
    }
    // Later shapes draw on top. Forest-wide permits cover several smaller
    // wildernesses, so draw filtered-out areas first, then large to small.
    features.sort(
      (a, b) =>
        filteredIds.has(a.properties.areaId) - filteredIds.has(b.properties.areaId) ||
        shapeSize(b) - shapeSize(a)
    )
    return { type: 'FeatureCollection', features }
  }, [areas, filteredIds])

  const styleFn = (feature) => {
    const id = feature.properties.areaId
    const area = areas.find((a) => a.id === id)
    return styleFor(area && colorFor(area), Boolean(area) && filteredIds.has(id))
  }

  return (
    <div className="rounded-2xl overflow-hidden border border-stone-200 shadow-sm bg-white">
      <MapContainer
        center={[42, -110]} // Roughly centered on Western US
        zoom={4}
        scrollWheelZoom={false}
        style={{ height: 460, width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON
          key={geoJsonKey}
          data={featureCollection}
          style={styleFn}
          onEachFeature={onEachFeature}
        />
        <FitBounds visibleIds={visibleIds} />
      </MapContainer>
    </div>
  )
}
