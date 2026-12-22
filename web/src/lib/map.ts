import * as maplibregl from 'maplibre-gl'
import type { ImageSource, Map as MLMap } from 'maplibre-gl'
// Bundle MapLibre's worker (with its shared chunk) as one ES module file, so it loads in dev and in production.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

import type * as GeoJSON from 'geojson'
import type { AoiCollection, Meta } from '../types/data'

maplibregl.setWorkerUrl(workerUrl)

export const BASEMAP = 'https://tiles.openfreemap.org/styles/positron'
export const HOME: [number, number, number] = [106.72, -6.22, 10.2]

export type Bounds = [[number, number], [number, number]]

/** Named views used by the story and explorer; fitted to the screen, so they work on phones too. */
export const VIEWS = {
  wide: [[105.6, -7.3], [107.8, -5.6]] as Bounds,
  region: [[106.0, -6.62], [107.0, -5.95]] as Bounds,
  focus: [[106.54, -6.36], [106.98, -6.1]] as Bounds,
  townships: [[106.565, -6.345], [106.765, -6.205]] as Bounds,
  pixel: [[106.56, -6.33], [106.76, -6.15]] as Bounds,
}

/** Basemap layers that only add noise at this scale (villages, minor roads, shields, rail). */
const NOISE = [
  'label_other', 'label_village', 'waterway_line_label', 'water_name_line_label', 'airport',
  'highway-name-path', 'highway-name-minor', 'highway-name-major', 'highway-shield-non-us',
  'highway-shield-us-interstate', 'road_shield_us', 'highway_path', 'highway_minor', 'railway_transit',
  'railway_transit_dashline', 'railway_service', 'railway_service_dashline', 'railway', 'railway_dashline',
  'aeroway-taxiway', 'aeroway-runway-casing', 'aeroway-runway', 'boundary_3',
]

export function quietBasemap(map: MLMap) {
  for (const id of NOISE) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none')
  for (const id of ['label_town', 'label_city', 'label_city_capital']) {
    if (!map.getLayer(id)) continue
    map.setPaintProperty(id, 'text-color', '#6b7180')
    map.setPaintProperty(id, 'text-halo-color', 'rgba(255,255,255,0.9)')
  }
  if (map.getLayer('label_town')) map.setLayerZoomRange('label_town', 10.5, 24)
}

/** White veil over everything outside the study region (with holes for the focus areas). */
export function addFocusVeil(map: MLMap, focus: GeoJSON.Feature, beforeId?: string) {
  const g = focus.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon
  const holes = g.type === 'Polygon' ? [g.coordinates[0]] : g.coordinates.map((p) => p[0])
  map.addSource('focus-veil', {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [[[100, -12], [113, -12], [113, 0], [100, 0], [100, -12]], ...holes] },
    },
  })
  map.addLayer(
    {
      id: 'focus-veil',
      type: 'fill',
      source: 'focus-veil',
      paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.62, 'fill-opacity-transition': { duration: 600, delay: 0 } },
    },
    beforeId,
  )
}

export function setVeil(map: MLMap, on: boolean) {
  if (map.getLayer('focus-veil')) map.setPaintProperty('focus-veil', 'fill-opacity', on ? 0.62 : 0)
}

export function fitView(map: MLMap, b: Bounds, reduced: boolean, padding: maplibregl.PaddingOptions | number = 32, duration = 1600) {
  const opts = { padding, duration: reduced ? 0 : duration, easing: (t: number) => 1 - Math.pow(1 - t, 4), essential: false, maxZoom: 13 }
  map.fitBounds(b, opts)
}

export function featureBounds(f: GeoJSON.Feature): Bounds {
  let w = 180, s = 90, e = -180, n = -90
  const walk = (c: unknown): void => {
    if (typeof (c as number[])[0] === 'number') {
      const [x, y] = c as number[]
      w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y)
    } else (c as unknown[]).forEach(walk)
  }
  walk((f.geometry as GeoJSON.Polygon).coordinates)
  return [[w, s], [e, n]]
}

export function createMap(container: HTMLElement, opts: Partial<maplibregl.MapOptions> = {}) {
  return new maplibregl.Map({
    container,
    style: BASEMAP,
    center: [HOME[0], HOME[1]],
    zoom: HOME[2],
    minZoom: 8.8,
    maxZoom: 14,
    // Keep the view close to the satellite layer's extent so its edges rarely show.
    maxBounds: [
      [105.75, -7.1],
      [107.25, -5.8],
    ],
    attributionControl: { compact: true, customAttribution: 'Satellite data: Copernicus Sentinel-5P, NASA MODIS, Google Dynamic World via Google Earth Engine' },
    cooperativeGestures: false,
    ...opts,
  })
}

/** First symbol (label) layer of the basemap, so data layers sit under place names. */
export function firstLabelLayer(map: MLMap) {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id
}

export function boundsToCorners(b: Meta['bounds']): [[number, number], [number, number], [number, number], [number, number]] {
  const [[w, s], [e, n]] = b
  return [
    [w, n],
    [e, n],
    [e, s],
    [w, s],
  ]
}

/**
 * Two stacked image layers that cross-fade, so changing year or pollutant never flashes white.
 * Call `show(url)`; the hidden layer loads the new image, then the two opacities swap.
 */
export class RasterCrossfade {
  private active: 0 | 1 = 0
  private urls: [string | null, string | null] = [null, null]
  private opacity = 0.8
  private token = 0
  private map: MLMap
  private prefix: string
  private fadeMs: number

  constructor(map: MLMap, meta: Meta, prefix: string, beforeId?: string, fadeMs = 450) {
    this.map = map
    this.prefix = prefix
    this.fadeMs = fadeMs
    const corners = boundsToCorners(meta.bounds)
    const blank = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
    for (const i of [0, 1]) {
      map.addSource(`${prefix}-${i}`, { type: 'image', url: blank, coordinates: corners })
      map.addLayer(
        {
          id: `${prefix}-${i}`,
          type: 'raster',
          source: `${prefix}-${i}`,
          paint: {
            'raster-opacity': 0,
            'raster-opacity-transition': { duration: fadeMs, delay: 0 },
            'raster-fade-duration': 0,
            'raster-resampling': 'linear',
          },
        },
        beforeId,
      )
    }
  }

  setOpacity(o: number) {
    this.opacity = o
    if (this.urls[this.active]) this.map.setPaintProperty(`${this.prefix}-${this.active}`, 'raster-opacity', o)
  }

  show(url: string | null) {
    const token = ++this.token
    if (url === this.urls[this.active]) {
      this.setOpacity(this.opacity)
      return
    }
    if (!url) {
      this.urls = [null, null]
      for (const i of [0, 1]) this.map.setPaintProperty(`${this.prefix}-${i}`, 'raster-opacity', 0)
      return
    }
    const next = (1 - this.active) as 0 | 1
    const img = new Image()
    img.onload = () => {
      if (token !== this.token) return
      const src = this.map.getSource(`${this.prefix}-${next}`) as ImageSource | undefined
      if (!src) return
      src.updateImage({ url })
      this.urls[next] = url
      // Give the GPU a frame to upload the texture before fading it in.
      requestAnimationFrame(() => {
        if (token !== this.token) return
        this.map.setPaintProperty(`${this.prefix}-${next}`, 'raster-opacity', this.opacity)
        this.map.setPaintProperty(`${this.prefix}-${this.active}`, 'raster-opacity', 0)
        this.active = next
      })
    }
    img.src = url
  }

  setTransition(ms: number) {
    for (const i of [0, 1]) this.map.setPaintProperty(`${this.prefix}-${i}`, 'raster-opacity-transition', { duration: ms, delay: 0 })
  }

  get fade() {
    return this.fadeMs
  }
}

const STUDY = '#d9480f'

/** Area outlines + labels. Alam Sutera is always emphasised. */
export function addAreaLayers(map: MLMap, aoi: AoiCollection, opts: { interactive?: boolean; beforeId?: string } = {}) {
  const features = aoi.features.map((f, i) => ({ ...f, id: i }))
  map.addSource('areas', { type: 'geojson', data: { ...aoi, features }, promoteId: undefined })
  map.addLayer(
    {
      id: 'areas-fill',
      type: 'fill',
      source: 'areas',
      filter: ['!', ['has', 'buffer']],
      paint: {
        'fill-color': ['match', ['get', 'type'], 'study', STUDY, 'rural', '#0b9b8a', '#14161c'],
        'fill-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 0.09, ['boolean', ['feature-state', 'hover'], false], 0.08, 0],
      },
    },
    opts.beforeId,
  )
  map.addLayer(
    {
      id: 'areas-buffer',
      type: 'line',
      source: 'areas',
      filter: ['has', 'buffer'],
      layout: { visibility: 'none' },
      paint: { 'line-color': STUDY, 'line-width': 1.6, 'line-dasharray': [3, 2.5], 'line-opacity': 0.9 },
    },
    opts.beforeId,
  )
  map.addLayer(
    {
      id: 'areas-halo',
      type: 'line',
      source: 'areas',
      filter: ['!', ['has', 'buffer']],
      paint: { 'line-color': '#ffffff', 'line-width': ['match', ['get', 'type'], 'study', 5.5, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.5, 11, 0.85] },
    },
    opts.beforeId,
  )
  map.addLayer(
    {
      id: 'areas-line',
      type: 'line',
      source: 'areas',
      filter: ['!', ['has', 'buffer']],
      paint: {
        'line-color': ['match', ['get', 'type'], 'study', STUDY, 'rural', '#0b9b8a', 'urban', '#2a3040', '#2a3040'],
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          9,
          ['case', ['boolean', ['feature-state', 'selected'], false], 2.6, ['match', ['get', 'type'], 'study', 2.2, 'urban', 1, 0.6]],
          11,
          ['case', ['boolean', ['feature-state', 'selected'], false], 3, ['match', ['get', 'type'], 'study', 2.6, 'urban', 1.1, 1.4]],
        ],
        'line-dasharray': ['match', ['get', 'type'], 'urban', ['literal', [2, 1.5]], ['literal', [1, 0]]],
      },
    },
    opts.beforeId,
  )
  map.addLayer(
    {
      id: 'areas-compare',
      type: 'line',
      source: 'areas',
      filter: ['==', ['get', 'id'], '__none__'],
      paint: { 'line-color': '#14161c', 'line-width': 2.4, 'line-dasharray': [2, 1.2] },
    },
    opts.beforeId,
  )
  map.addSource('area-labels', {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: aoi.features
        .filter((f) => !f.properties.buffer && f.properties.label)
        .map((f) => ({ type: 'Feature', properties: f.properties, geometry: { type: 'Point', coordinates: f.properties.label! } })),
    },
  })
  map.addLayer({
    id: 'areas-label',
    type: 'symbol',
    source: 'area-labels',
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 9, ['match', ['get', 'type'], 'study', 13, 11], 12, ['match', ['get', 'type'], 'study', 16, 13]],
      'text-letter-spacing': 0.01,
      'text-allow-overlap': false,
      'text-padding': 4,
      'symbol-sort-key': ['match', ['get', 'type'], 'study', 0, 'urban', 2, 1],
    },
    paint: {
      'text-color': ['match', ['get', 'type'], 'study', '#b23a0a', 'rural', '#08766a', '#14161c'],
      'text-halo-color': '#ffffff',
      'text-halo-width': 2,
    },
  })
  return features
}

export function setSelectedArea(map: MLMap, features: { id: number; properties: { id: string } }[], areaId: string) {
  for (const f of features) map.setFeatureState({ source: 'areas', id: f.id }, { selected: f.properties.id === areaId })
}

/** The second place in a two-place comparison gets a dashed ink outline. */
export function setCompareArea(map: MLMap, areaId: string | null) {
  map.setFilter('areas-compare', ['all', ['!', ['has', 'buffer']], ['==', ['get', 'id'], areaId ?? '__none__']])
}

export function easeView(map: MLMap, view: [number, number, number], reduced: boolean, duration = 1600) {
  const target = { center: [view[0], view[1]] as [number, number], zoom: view[2] }
  if (reduced) map.jumpTo(target)
  else map.flyTo({ ...target, duration, curve: 1.3, essential: false, easing: (t) => 1 - Math.pow(1 - t, 4) })
}
