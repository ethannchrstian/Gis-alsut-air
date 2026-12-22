import * as maplibregl from 'maplibre-gl'
import type { MapLayerMouseEvent, Map as MLMap } from 'maplibre-gl'
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { AREA_NAME } from '../lib/areas'
import { landuseUrl, preload, rasterUrl } from '../lib/data'
import { extrasUrl, useExtras, type Extras } from '../lib/extras'
import { fmtSigned, fmtValue, prefersReducedMotion } from '../lib/format'
import { MAP_READY, introActive } from './CloudReveal'
import { RasterCrossfade, VIEWS, addAreaLayers, addFocusVeil, boundsToCorners, createMap, featureBounds, firstLabelLayer, fitView, quietBasemap, setCompareArea, setSelectedArea, setVeil } from '../lib/map'
import { invert, pixelAt, valueFromPixel } from '../lib/probe'
import { useExplorer } from '../store'
import type { AreaId, Dataset } from '../types/data'

type Features = ReturnType<typeof addAreaLayers>

interface Handle {
  map: MLMap
  raster: RasterCrossfade
  features: Features
}

function setupMap(el: HTMLElement, data: Dataset, onReady: (h: Handle) => void, withControls: boolean) {
  const map = createMap(el, { attributionControl: withControls ? { compact: true } : false })
  if (withControls) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
  map.on('load', () => {
    quietBasemap(map)
    const before = firstLabelLayer(map)
    const corners = boundsToCorners(data.meta.bounds)
    map.addSource('built-base', { type: 'image', url: landuseUrl(`builtup_${data.meta.builtup.years[0]}`), coordinates: corners })
    map.addLayer({ id: 'built-base', type: 'raster', source: 'built-base', paint: { 'raster-opacity': 0, 'raster-opacity-transition': { duration: 400, delay: 0 }, 'raster-fade-duration': 0 } }, before)
    const [a, b] = data.meta.builtup.years
    map.addSource('built-new', { type: 'image', url: landuseUrl(`builtup_new_${a}_${b}`), coordinates: corners })
    map.addLayer({ id: 'built-new', type: 'raster', source: 'built-new', paint: { 'raster-opacity': 0, 'raster-opacity-transition': { duration: 400, delay: 0 }, 'raster-fade-duration': 0 } }, before)
    const raster = new RasterCrossfade(map, data.meta, 'ex-raster', before, 380)
    addFocusVeil(map, data.focus, before)
    const features = addAreaLayers(map, data.aoi)
    onReady({ map, raster, features })
  })
  return map
}

/** Townships are framed with their surroundings; the coarse-pixel areas use their 10 km circle. */
function areaBounds(data: Dataset, area: AreaId) {
  if (['alam_sutera', 'bsd_city', 'gading_serpong', 'lippo_karawaci', 'bintaro_jaya'].includes(area)) {
    const f = data.aoi.features.find((x) => x.properties.id === area)!
    const [[w, s], [e, n]] = featureBounds(f)
    const pad = 0.035
    return [[w - pad, s - pad], [e + pad, n + pad]] as [[number, number], [number, number]]
  }
  if (area === 'jakarta' || area === 'tangerang_city') return featureBounds(data.aoi.features.find((x) => x.properties.id === area)!)
  if (area === 'rural_lebak') return featureBounds(data.aoi.features.find((x) => x.properties.id === area)!)
  return VIEWS.focus
}

/** On wide screens the control panel covers the left 360 px of the map. */
function explorerPadding() {
  if (window.matchMedia('(min-width: 1024px)').matches) return { top: 40, bottom: useExplorer.getState().insetBottom + 24, left: 340, right: 40 }
  return 24
}

export function ExplorerMap({ data }: { data: Dataset }) {
  const s = useExplorer()
  const elA = useRef<HTMLDivElement>(null)
  const elB = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const [A, setA] = useState<Handle | null>(null)
  const [B, setB] = useState<Handle | null>(null)
  const [split, setSplit] = useState(50)
  const extras = useExtras()
  const extrasRef = useRef<Extras | null>(null)
  extrasRef.current = extras

  const p = data.meta.pollutants.find((x) => x.id === s.pollutant) ?? data.meta.pollutants[0]

  // Main map
  useEffect(() => {
    if (!elA.current) return
    const map = setupMap(elA.current, data, setA, true)
    map.once('load', () => {
      if (introActive()) {
        // Start high over West Java, then descend onto Alam Sutera as the clouds part.
        map.fitBounds(VIEWS.wide, { duration: 0 })
        map.once('idle', () => {
          window.dispatchEvent(new Event(MAP_READY))
          fitView(map, VIEWS.focus, false, explorerPadding(), 3200)
        })
      } else window.setTimeout(() => fitView(map, VIEWS.focus, true, explorerPadding()), 60)
    })
    const ro = new ResizeObserver(() => map.resize())
    ro.observe(elA.current)
    return () => {
      ro.disconnect()
      setA(null)
      map.remove()
    }
  }, [data])

  // Compare map (created only in compare mode)
  useEffect(() => {
    if (!s.compare || !elB.current || !A) return
    const map = setupMap(elB.current, data, setB, false)
    const c = A.map
    map.jumpTo({ center: c.getCenter(), zoom: c.getZoom() })
    let lock = false
    const sync = (from: MLMap, to: MLMap) => () => {
      if (lock) return
      lock = true
      to.jumpTo({ center: from.getCenter(), zoom: from.getZoom(), bearing: from.getBearing(), pitch: from.getPitch() })
      lock = false
    }
    const ab = sync(c, map)
    const ba = sync(map, c)
    c.on('move', ab)
    map.on('move', ba)
    return () => {
      c.off('move', ab)
      setB(null)
      map.remove()
    }
  }, [s.compare, A, data])

  // Hover + click on areas, for every live map
  useEffect(() => {
    const handles = [A, B].filter(Boolean) as Handle[]
    const cleanups: (() => void)[] = []
    for (const h of handles) {
      const hoverPopup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, maxWidth: '260px' })
      let hovered: number | null = null
      let probing = false
      const probePopup = new maplibregl.Popup({ closeButton: true, closeOnClick: false, offset: 14, maxWidth: '280px', className: 'probe-popup' })
      const dot = document.createElement('div')
      dot.className = 'probe-dot'
      const marker = new maplibregl.Marker({ element: dot })
      probePopup.on('close', () => {
        probing = false
        marker.remove()
      })
      const move = (e: MapLayerMouseEvent) => {
        const f = e.features?.[0]
        if (!f) return
        if (probing) {
          h.map.getCanvas().style.cursor = 'crosshair'
          return
        }
        h.map.getCanvas().style.cursor = 'pointer'
        if (hovered !== null) h.map.setFeatureState({ source: 'areas', id: hovered }, { hover: false })
        hovered = f.id as number
        h.map.setFeatureState({ source: 'areas', id: hovered }, { hover: true })
        const id = f.properties.id as AreaId
        const st = useExplorer.getState()
        const summ = data.summary[st.pollutant]?.[id]
        const year = st.compare ? (h === B ? st.rightYear : st.leftYear) : st.year
        const val = summ?.annual[String(year)]
        const pp = data.meta.pollutants.find((x) => x.id === st.pollutant)!
        hoverPopup
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="font-weight:700;font-size:14px">${AREA_NAME[id] ?? f.properties.name}</div>` +
              (summ && st.layer !== 'builtup'
                ? `<div style="font-size:13px;color:#4e5463">${pp.short} ${year}: <b style="color:#14161c;font-variant-numeric:tabular-nums">${fmtValue(val, pp)}</b> ${pp.unit}</div>`
                : summ
                  ? `<div style="font-size:13px;color:#4e5463">Built-up: <b style="color:#14161c">${Math.round(100 * summ.builtup['2019'])}% → ${Math.round(100 * summ.builtup['2025'])}%</b></div>`
                  : '') +
              `<div style="font-size:12px;color:#6b7180;margin-top:2px">Click to select and read the value</div>`,
          )
          .addTo(h.map)
      }
      const leave = () => {
        h.map.getCanvas().style.cursor = ''
        if (hovered !== null) h.map.setFeatureState({ source: 'areas', id: hovered }, { hover: false })
        hovered = null
        hoverPopup.remove()
      }
      const click = (e: MapLayerMouseEvent) => {
        const id = e.features?.[0]?.properties.id as AreaId | undefined
        if (id && id in AREA_NAME) useExplorer.getState().set({ area: id })
      }
      // Click anywhere: read the value under the cursor back out of the raster
      const probe = async (e: maplibregl.MapMouseEvent) => {
        const st = useExplorer.getState()
        const pp = data.meta.pollutants.find((x) => x.id === st.pollutant)!
        const year = st.compare ? (h === B ? st.rightYear : st.leftYear) : st.year
        const hit = h.map.queryRenderedFeatures(e.point, { layers: ['areas-fill'] })[0]
        const inside = hit ? (hit.properties.id as AreaId) : null
        const { lng, lat } = e.lngLat
        let head = ''
        let big = ''
        let sub = ''
        try {
          if (st.layer === 'builtup') {
            const [a, b] = data.meta.builtup.years
            const nw = await pixelAt(landuseUrl(`builtup_new_${a}_${b}`), data.meta.bounds, lng, lat)
            const base = await pixelAt(landuseUrl(`builtup_${a}`), data.meta.bounds, lng, lat)
            head = 'Land cover here'
            big = nw && nw[3] > 60 ? `Built since ${a}` : base && base[3] > 60 ? `Built up by ${a}` : 'Not built up'
            sub = 'Dynamic World, 10 m pixels'
          } else if (st.layer === 'trend') {
            const ex = extrasRef.current
            const t = ex?.trend?.[st.pollutant]
            if (!t || !ex?.hotspot) return
            if (st.hotspots) {
              const px = await pixelAt(extrasUrl(`hotspot_${st.pollutant}`), data.meta.bounds, lng, lat)
              head = `${pp.short} trend clusters here`
              if (!px || px[3] < 60) {
                big = 'No cluster'
                sub = 'Changed no differently from its surroundings'
              } else {
                const levels = ['90%', '95%', '99%']
                const all = [...ex.hotspot.cold.map((c, i) => ({ c, hot: false, i })), ...ex.hotspot.hot.map((c, i) => ({ c, hot: true, i }))]
                const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
                const best = all.reduce((a, b) => {
                  const d = (x: typeof a) => rgb(x.c).reduce((acc, v, k) => acc + (v - px[k]) ** 2, 0)
                  return d(b) < d(a) ? b : a
                })
                big = best.hot ? 'Worsening cluster' : 'Improving cluster'
                sub = `${levels[best.i]} confidence (Getis-Ord Gi*)`
              }
            } else {
              const px = await pixelAt(extrasUrl(`trend_${st.pollutant}`), data.meta.bounds, lng, lat)
              head = `${pp.short} trend here, 2019–2025`
              if (!px || px[3] < 20) {
                big = 'No trend'
                sub = 'Too few clear months to measure'
              } else {
                const tt = invert(t.colormap, px)
                const v = -t.limit + tt * 2 * t.limit
                big = `${tt < 0.01 ? '≤ ' : tt > 0.99 ? '≥ ' : '≈ '}${fmtSigned(v, 1)}% <span class="u">a year</span>`
                sub = px[3] > 200 ? 'Statistically significant (p < 0.05)' : 'Not significant: could be noise'
              }
            }
          } else {
            const mode = st.layer === 'change' ? 'change' : 'annual'
            const url = mode === 'change' ? rasterUrl(st.pollutant, `diff_${st.diffPair.replace('-', '_')}`) : rasterUrl(st.pollutant, String(year))
            const px = await pixelAt(url, data.meta.bounds, lng, lat)
            const v = px && valueFromPixel(pp, px, mode)
            if (!v) {
              head = `${pp.short} here`
              big = 'No data'
              sub = 'Outside the mapped region'
            } else if (mode === 'annual') {
              head = `${pp.short} here, ${year}`
              big = `${v.clampLo ? '≤ ' : v.clampHi ? '≥ ' : '≈ '}${fmtValue(v.value, pp)} <span class="u">${pp.unit}</span>`
              const avg = inside ? data.summary[st.pollutant][inside]?.annual[String(year)] : null
              sub = inside && avg != null ? `${AREA_NAME[inside]} average: ${fmtValue(avg, pp)}` : `Jakarta average: ${fmtValue(data.summary[st.pollutant].jakarta.annual[String(year)], pp)}`
            } else {
              head = `Change here, ${st.diffPair.replace('-', ' → ')}`
              big = `${v.clampLo ? '≤ ' : v.clampHi ? '≥ ' : '≈ '}${fmtSigned(v.value, pp.decimals)} <span class="u">${pp.unit}</span>`
              sub = v.value < 0 ? 'Cleaner than before' : 'Dirtier than before'
            }
          }
        } catch {
          return
        }
        probing = true
        hoverPopup.remove()
        marker.setLngLat(e.lngLat).addTo(h.map)
        probePopup
          .setLngLat(e.lngLat)
          .setHTML(
            `<div class="probe"><div class="h">${head}</div><div class="v">${big}</div><div class="s">${sub}</div>` +
              (inside ? `<div class="in">Inside <b>${AREA_NAME[inside]}</b></div>` : '') +
              `<div class="c">${lat.toFixed(3)}°, ${lng.toFixed(3)}°</div></div>`,
          )
          .addTo(h.map)
      }
      h.map.on('mousemove', 'areas-fill', move)
      h.map.on('mouseleave', 'areas-fill', leave)
      h.map.on('click', 'areas-fill', click)
      h.map.on('click', probe)
      cleanups.push(() => {
        h.map.off('click', probe)
        probePopup.remove()
        marker.remove()
        h.map.off('mousemove', 'areas-fill', move)
        h.map.off('mouseleave', 'areas-fill', leave)
        h.map.off('click', 'areas-fill', click)
        hoverPopup.remove()
      })
    }
    return () => cleanups.forEach((f) => f())
  }, [A, B, data])

  // Layers follow state
  useEffect(() => {
    const apply = (h: Handle | null, year: number) => {
      if (!h) return
      const { map, raster } = h
      raster.setOpacity(s.opacity)
      const builtup = s.layer === 'builtup'
      map.setPaintProperty('built-base', 'raster-opacity', builtup ? 0.5 : 0)
      map.setPaintProperty('built-new', 'raster-opacity', builtup ? 0.95 : 0)
      if (builtup) raster.show(null)
      else if (s.layer === 'change') raster.show(rasterUrl(s.pollutant, `diff_${s.diffPair.replace('-', '_')}`))
      else if (s.layer === 'trend') raster.show(extrasUrl(`${s.hotspots ? 'hotspot' : 'trend'}_${s.pollutant}`))
      else raster.show(rasterUrl(s.pollutant, String(year)))
      setSelectedArea(map, h.features, s.area)
      setCompareArea(map, s.compareArea && s.compareArea !== s.area ? s.compareArea : null)
      map.setLayoutProperty('areas-buffer', 'visibility', s.buffer || (s.pollutant !== 'aod' && s.area === 'alam_sutera') ? 'visible' : 'none')
      setVeil(map, s.veil)
    }
    apply(A, s.compare ? s.leftYear : s.year)
    apply(B, s.rightYear)
  }, [A, B, s.layer, s.pollutant, s.year, s.leftYear, s.rightYear, s.compare, s.diffPair, s.hotspots, s.opacity, s.area, s.veil, s.buffer, s.compareArea])

  // Keep the view centred in the visible part of the map when the chart sheet grows or shrinks
  const lastInset = useRef(s.insetBottom)
  useEffect(() => {
    if (!A || !A.map.loaded()) {
      lastInset.current = s.insetBottom
      return
    }
    const d = s.insetBottom - lastInset.current
    lastInset.current = s.insetBottom
    if (Math.abs(d) > 4) A.map.panBy([0, d / 2], { duration: prefersReducedMotion() ? 0 : 560, easing: (t) => 1 - Math.pow(1 - t, 4) })
  }, [A, s.insetBottom])

  // Camera moves requested by the tour
  useEffect(() => {
    if (A && s.viewRequest) fitView(A.map, s.viewRequest.bounds, prefersReducedMotion(), explorerPadding(), 1700)
  }, [A, s.viewRequest])

  // Fly to the chosen area
  const lastArea = useRef<AreaId | null>(null)
  useEffect(() => {
    if (!A) return
    if (lastArea.current !== null && lastArea.current !== s.area) fitView(A.map, areaBounds(data, s.area), prefersReducedMotion(), explorerPadding(), 1400)
    lastArea.current = s.area
  }, [A, s.area, data])

  // Preload this pollutant's years for smooth playback
  useEffect(() => {
    preload(data.meta.years.map((y) => rasterUrl(s.pollutant, String(y))))
  }, [s.pollutant, data])

  // Slower cross-fade during autoplay reads as motion, not flicker
  useEffect(() => {
    A?.raster.setTransition(s.playing ? 700 : 380)
  }, [A, s.playing])

  // Swipe divider
  const dragging = useRef(false)
  const onDown = (e: RPointerEvent) => {
    dragging.current = true
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onMove = (e: RPointerEvent) => {
    if (!dragging.current || !wrap.current) return
    const r = wrap.current.getBoundingClientRect()
    setSplit(Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100)))
  }

  return (
    <div ref={wrap} className="absolute inset-0">
      <div ref={elA} style={{ position: 'absolute', inset: 0 }} />
      {s.compare && (
        <>
          <div ref={elB} style={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${split}%)` }} />
          <div className="pointer-events-none absolute inset-y-0 z-[var(--z-overlay)] w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(20_22_28/0.25)]" style={{ left: `${split}%` }} />
          <div
            role="slider"
            tabIndex={0}
            aria-label="Swipe between the two years"
            aria-valuemin={5}
            aria-valuemax={95}
            aria-valuenow={Math.round(split)}
            aria-valuetext={`${Math.round(split)}% showing ${s.leftYear}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={() => (dragging.current = false)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setSplit((v) => Math.max(5, v - 4))
              if (e.key === 'ArrowRight') setSplit((v) => Math.min(95, v + 4))
            }}
            className="ui absolute top-1/2 z-[var(--z-overlay)] flex h-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center gap-1 rounded-full bg-ink px-3 text-sm font-semibold text-white shadow-lg tnum"
            style={{ left: `${split}%` }}
          >
            <span>{s.leftYear}</span>
            <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden>
              <path d="M5 2 1 6l4 4M13 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{s.rightYear}</span>
          </div>
        </>
      )}
      <span className="sr-only" aria-live="polite">
        Map showing {s.layer === 'builtup' ? 'built-up land' : `${p.label}${s.layer === 'change' ? `, change ${s.diffPair}` : s.layer === 'trend' ? (s.hotspots ? ', trend clusters' : ', trend per year') : s.compare ? `, ${s.leftYear} versus ${s.rightYear}` : `, ${s.year}`}`}
      </span>
    </div>
  )
}
