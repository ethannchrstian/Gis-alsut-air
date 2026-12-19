import type { Map as MLMap } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { landuseUrl, preload, rasterUrl } from '../lib/data'
import { fmtP, fmtSigned, fmtValue, monthName, prefersReducedMotion } from '../lib/format'
import { RasterCrossfade, VIEWS, addAreaLayers, addFocusVeil, createMap, firstLabelLayer, fitView, quietBasemap, setVeil, type Bounds } from '../lib/map'
import type { Dataset, Pollutant } from '../types/data'
import type { LayerMode } from '../store'
import { Legend } from './Legend'
import { SeasonalChart, TownshipScatter } from './charts/SmallCharts'

interface StepMap {
  view: Bounds
  veil?: boolean
  layer: LayerMode
  year: number
  diffPair?: string
  buffer?: boolean
  caption: string
}

interface Step {
  id: string
  title: string
  body: ReactNode
  map: StepMap
}

function useSteps(d: Dataset): Step[] {
  return useMemo(() => {
    const no2 = d.meta.pollutants.find((p) => p.id === 'no2') as Pollutant
    const S = d.summary.no2
    const as = S.alam_sutera
    const years = ['2019', '2021', '2022', '2023', '2024', '2025']
    const vsJak = years.map((y) => as.vsJakartaPct[y] ?? 0)
    const vsLo = Math.round(Math.min(...vsJak))
    const vsHi = Math.round(Math.max(...vsJak))
    const peak = as.seasonal[as.peakMonth] ?? 0
    const low = as.seasonal[as.lowMonth] ?? 1
    const dip = (100 * ((as.annual['2020'] ?? 0) - (as.annual['2019'] ?? 0))) / (as.annual['2019'] ?? 1)
    const rain = d.summary.weather.annualRainMm
    const ct = d.summary.crossTownship.no2
    const u = (v: number) => `${fmtValue(v, no2)} µmol/m²`

    return [
      {
        id: 'region',
        title: 'Jakarta breathes out a cloud you can see from space',
        body: (
          <>
            <p>
              Every afternoon the Sentinel-5P satellite passes over Java and measures nitrogen dioxide (NO₂), a gas that comes mostly from
              exhaust pipes, factories and power plants. Averaged over 2019, the dark core sits over central Jakarta, with a second plume
              to the north-west from the coal power plants on the Banten coast.
            </p>
            <p>
              Alam Sutera, the township in Tangerang this story is about, lies 25 kilometres west of that core, at the edge of the
              orange.
            </p>
          </>
        ),
        map: { view: VIEWS.region, layer: 'annual', year: 2019, caption: 'Average NO₂, 2019' },
      },
      {
        id: 'pixel',
        title: 'Alam Sutera is smaller than one satellite pixel',
        body: (
          <>
            <p>
              The township covers about 7 km². One Sentinel-5P pixel covers roughly 19. So for the gases we measure a 10 km circle around
              it (dashed), and do the same for each neighbouring township: BSD City, Gading Serpong, Lippo Karawaci and Bintaro Jaya.
            </p>
            <p>
              In every year, the air above Alam Sutera carried <strong>{vsLo} to {vsHi}%</strong> as much NO₂ as Jakarta's. It is a
              suburb of Jakarta's pollution as much as of Jakarta itself.
            </p>
          </>
        ),
        map: { view: VIEWS.pixel, veil: true, layer: 'annual', year: 2019, buffer: true, caption: 'Average NO₂, 2019, with the 10 km analysis circle' },
      },
      {
        id: 'season',
        title: 'The dry season more than doubles it',
        body: (
          <>
            <p>
              Over Alam Sutera, NO₂ peaks in {monthName(as.peakMonth)} at {u(peak)} and bottoms out in {monthName(as.lowMonth)} at {u(low)},
              a factor of {(peak / low).toFixed(1)}. Rain washes the gas out, and from May to October the wind blows from the east,
              carrying Jakarta's air straight over Tangerang.
            </p>
            <p>
              2023 was a dry El Niño year ({rain['2023'].toLocaleString()} mm of rain against {rain['2025'].toLocaleString()} mm in 2025),
              and it had the dirtiest air of the post-pandemic years.
            </p>
            <div className="mt-5 rounded-xl bg-haze p-3 pt-2">
              <SeasonalChart summary={d.summary} pollutant={no2} selected="alam_sutera" height={200} />
            </div>
          </>
        ),
        map: { view: VIEWS.focus, veil: true, layer: 'annual', year: 2023, caption: 'Average NO₂, 2023 (a dry year)' },
      },
      {
        id: 'pandemic',
        title: 'In 2020, the city went quiet',
        body: (
          <p>
            When Jakarta's large-scale social restrictions emptied the roads, NO₂ over Alam Sutera dropped {fmtSigned(dip, 0)}% compared
            with 2019. It is the clearest sign that traffic is behind most of this gas. Because 2020 was so unusual, it is left out of every
            trend in this project.
          </p>
        ),
        map: { view: VIEWS.focus, veil: true, layer: 'annual', year: 2020, caption: 'Average NO₂, 2020' },
      },
      {
        id: 'trend',
        title: 'Cleaner, slowly, and at the same pace as Jakarta',
        body: (
          <>
            <p>
              Compare 2019 with 2025 and NO₂ over Alam Sutera fell {Math.abs(as.changePct).toFixed(0)}%. That number flatters it: 2019 was
              dry and 2025 was wet. After taking rainfall into account, the trend is{' '}
              <strong>{fmtSigned(as.rainAdjustedSlopePerYear, 1)} µmol/m² per year</strong>, about{' '}
              {Math.abs((100 * as.rainAdjustedSlopePerYear) / (as.annual['2019'] ?? 100)).toFixed(0)}% a year ({fmtP(as.rainAdjustedPValue)},
              suggestive rather than certain).
            </p>
            <p>
              Jakarta improved at almost the same rate ({fmtSigned(S.jakarta.rainAdjustedSlopePerYear, 1)} per year), and Alam Sutera's
              monthly ups and downs follow Jakarta's closely (correlation {as.corrWithJakarta.toFixed(2)}). The improvement is regional, not
              local.
            </p>
          </>
        ),
        map: { view: VIEWS.focus, veil: true, layer: 'change', year: 2025, diffPair: '2019-2025', caption: 'Change in average NO₂, 2019 to 2025' },
      },
      {
        id: 'building',
        title: 'The building boom had mostly happened already',
        body: (
          <>
            <p>
              Satellite land cover shows these townships were already built up by 2019. Alam Sutera went from{' '}
              {Math.round(100 * as.builtup['2019'])}% to {Math.round(100 * as.builtup['2025'])}% built-up land. Gading Serpong grew most, by{' '}
              {S.gading_serpong.builtupChangePct.toFixed(0)} points, and its trend is no worse than the others.
            </p>
            <p>
              Across the five townships there is no link between new construction and the NO₂ trend (r = {ct.pearsonR.toFixed(2)},{' '}
              {fmtP(ct.pValue)}). Over these seven years, weather and the whole region's traffic mattered more than what was built inside any
              one township.
            </p>
            <div className="mt-5 rounded-xl bg-haze p-3 pt-2">
              <TownshipScatter summary={d.summary} pollutant={no2} selected="alam_sutera" height={230} />
            </div>
          </>
        ),
        map: { view: VIEWS.townships, veil: true, layer: 'builtup', year: 2025, caption: 'Built-up land, with new construction 2019–2025 in red' },
      },
    ]
  }, [d])
}

export function Story({ data }: { data: Dataset }) {
  const steps = useSteps(data)
  const [active, setActive] = useState(0)
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<{ map: MLMap; raster: RasterCrossfade; built: RasterCrossfade } | null>(null)
  const [ready, setReady] = useState(false)
  const stepEls = useRef<(HTMLElement | null)[]>([])
  const no2 = data.meta.pollutants.find((p) => p.id === 'no2') as Pollutant

  // Map setup
  useEffect(() => {
    if (!mapEl.current) return
    const map = createMap(mapEl.current, { interactive: false, attributionControl: { compact: true } })
    map.on('load', () => {
      quietBasemap(map)
      const before = firstLabelLayer(map)
      const raster = new RasterCrossfade(map, data.meta, 'story-raster', before, 700)
      const built = new RasterCrossfade(map, data.meta, 'story-built', before, 700)
      addFocusVeil(map, data.focus, before)
      fitView(map, steps[0].map.view, true, storyPadding())
      addAreaLayers(map, data.aoi, { beforeId: undefined })
      mapRef.current = { map, raster, built }
      setReady(true)
    })
    preload([
      ...[2019, 2020, 2023].map((y) => rasterUrl('no2', String(y))),
      rasterUrl('no2', 'diff_2019_2025'),
      landuseUrl('builtup_2019'),
      landuseUrl('builtup_new_2019_2025'),
    ])
    return () => {
      mapRef.current = null
      map.remove()
    }
  }, [data, steps])

  // Step observer
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step))
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    for (const el of stepEls.current) if (el) io.observe(el)
    return () => io.disconnect()
  }, [steps])

  // Apply step to map
  useEffect(() => {
    const m = mapRef.current
    if (!m || !ready) return
    const s = steps[active].map
    const reduced = prefersReducedMotion()
    fitView(m.map, s.view, reduced, storyPadding(), 1800)
    setVeil(m.map, !!s.veil)
    if (s.layer === 'builtup') {
      m.raster.show(null)
      m.built.setOpacity(0.55)
      m.built.show(landuseUrl('builtup_2019'))
      // the "new" layer is drawn by a second crossfader stacked on top
      showNewBuilt(m.map, data, true)
    } else {
      showNewBuilt(m.map, data, false)
      m.built.show(null)
      m.raster.setOpacity(0.8)
      m.raster.show(rasterUrl('no2', s.layer === 'change' ? `diff_${(s.diffPair ?? '2019-2025').replace('-', '_')}` : String(s.year)))
    }
    m.map.setLayoutProperty('areas-buffer', 'visibility', s.buffer ? 'visible' : 'none')
  }, [active, ready, steps, data])

  const current = steps[active].map

  return (
    <section id="story" aria-label="The story" className="relative">
      <div className="relative lg:grid lg:grid-cols-[minmax(360px,0.85fr)_1.15fr]">
        {/* Sticky map */}
        <div className="sticky top-0 z-[var(--z-map)] h-[100svh] lg:order-2">
          <div ref={mapEl} style={{ position: 'absolute', inset: 0 }} aria-hidden />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/70 to-transparent lg:hidden" />
          <div className="ui absolute left-4 top-4 hidden max-w-[260px] rounded-xl bg-white/92 p-3.5 shadow-[0_1px_3px_rgb(20_22_28/0.12)] ring-1 ring-ink/5 backdrop-blur-sm lg:block">
            <p className="mb-2.5 text-[13px] font-semibold leading-tight text-ink" aria-live="polite">
              {current.caption}
            </p>
            <Legend pollutant={no2} layer={current.layer} meta={data.meta} diffPair={current.diffPair} compact />
          </div>
        </div>

        {/* Steps */}
        <div className="relative z-[var(--z-overlay)] -mt-[100svh] lg:order-1 lg:mt-0">
          {steps.map((s, i) => (
            <article
              key={s.id}
              ref={(el) => {
                stepEls.current[i] = el
              }}
              data-step={i}
              className="flex min-h-[100svh] items-center px-4 py-[30svh] first:pt-[40svh] lg:px-12 xl:px-16"
            >
              <div
                className={`w-full max-w-[560px] rounded-2xl bg-white/95 p-6 shadow-[0_2px_12px_rgb(20_22_28/0.10)] ring-1 ring-ink/5 backdrop-blur-sm transition-opacity duration-500 lg:bg-white lg:p-0 lg:shadow-none lg:ring-0 ${
                  i === active ? 'opacity-100' : 'lg:opacity-35'
                }`}
              >
                <p className="ui mb-3 text-sm font-semibold text-alam-ink tnum">
                  {i + 1} of {steps.length}
                </p>
                <h2 className="mb-4 text-[clamp(1.7rem,2.6vw,2.4rem)] font-bold">{s.title}</h2>
                <div className="space-y-4 text-[1.04rem] leading-[1.68] text-ink/90">{s.body}</div>
                <p className="ui mt-4 text-xs text-ink-3 lg:hidden">Map: {s.map.caption}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Leave room for the legend card on wide screens; on phones the step cards cover the lower half. */
function storyPadding() {
  if (window.matchMedia('(min-width: 1024px)').matches) return { top: 150, bottom: 40, left: 40, right: 40 }
  return { top: 30, bottom: Math.round(window.innerHeight * 0.35), left: 16, right: 16 }
}

/** Stacked "new built-up land" image, toggled on the built-up step. */
function showNewBuilt(map: MLMap, data: Dataset, on: boolean) {
  const id = 'story-built-new'
  if (!map.getSource(id)) {
    const [[w, s], [e, n]] = data.meta.bounds
    map.addSource(id, { type: 'image', url: landuseUrl('builtup_new_2019_2025'), coordinates: [[w, n], [e, n], [e, s], [w, s]] })
    map.addLayer(
      { id, type: 'raster', source: id, paint: { 'raster-opacity': 0, 'raster-opacity-transition': { duration: 700, delay: 0 }, 'raster-fade-duration': 0 } },
      firstLabelLayer(map),
    )
  }
  map.setPaintProperty(id, 'raster-opacity', on ? 0.95 : 0)
}
