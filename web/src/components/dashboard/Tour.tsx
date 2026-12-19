import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fmtP, fmtSigned, fmtValue, monthName, prefersReducedMotion } from '../../lib/format'
import { VIEWS, type Bounds } from '../../lib/map'
import { requestView, useExplorer, type ExplorerState } from '../../store'
import type { Dataset, Pollutant } from '../../types/data'

type Patch = Partial<Omit<ExplorerState, 'set'>>

interface TourStep {
  target: string
  title: string
  body: ReactNode
  state: Patch
  view?: Bounds
}

const BASE: Patch = { pollutant: 'no2', area: 'alam_sutera', compare: false, playing: false, buffer: false, veil: true, layer: 'annual' }

function useTourSteps(d: Dataset): TourStep[] {
  return useMemo(() => {
    const no2 = d.meta.pollutants.find((p) => p.id === 'no2') as Pollutant
    const S = d.summary.no2
    const as = S.alam_sutera
    const ys = ['2019', '2021', '2022', '2023', '2024', '2025']
    const vs = ys.map((y) => as.vsJakartaPct[y] ?? 0)
    const peak = as.seasonal[as.peakMonth] ?? 0
    const low = as.seasonal[as.lowMonth] ?? 1
    const dip = (100 * ((as.annual['2020'] ?? 0) - (as.annual['2019'] ?? 0))) / (as.annual['2019'] ?? 1)
    const rain = d.summary.weather.annualRainMm
    const ct = d.summary.crossTownship.no2
    const u = (v: number) => `${fmtValue(v, no2)} µmol/m²`
    return [
      {
        target: 'map',
        title: 'Jakarta breathes out a cloud you can see from space',
        body: (
          <p>
            This is nitrogen dioxide (NO₂) averaged over 2019, measured by the Sentinel-5P satellite. The dark core is central Jakarta. Alam
            Sutera, outlined in orange, sits 25 km west of it, at the edge of the plume.
          </p>
        ),
        state: { ...BASE, year: 2019, veil: false, tab: 'trend', sheet: 'peek' },
        view: VIEWS.region,
      },
      {
        target: 'map',
        title: 'Smaller than one satellite pixel',
        body: (
          <p>
            Alam Sutera covers about 7 km²; one Sentinel-5P pixel covers roughly 19. So every township is measured as a 10 km circle (dashed).
            In every year its air carried <b>{Math.round(Math.min(...vs))} to {Math.round(Math.max(...vs))}%</b> as much NO₂ as Jakarta's.
          </p>
        ),
        state: { ...BASE, year: 2019, buffer: true, tab: 'compare', sheet: 'peek' },
        view: VIEWS.pixel,
      },
      {
        target: 'timeline',
        title: 'Each stripe is one month',
        body: (
          <p>
            Darker means more NO₂. The pattern repeats every year: it peaks in {monthName(as.peakMonth)} ({u(peak)}) and drops in{' '}
            {monthName(as.lowMonth)} ({u(low)}), when rain washes it out. Click any year here to put it on the map, or press play.
          </p>
        ),
        state: { ...BASE, year: 2023, tab: 'season', sheet: 'peek' },
        view: VIEWS.focus,
      },
      {
        target: 'timeline',
        title: 'In 2020, the city went quiet',
        body: (
          <p>
            Pandemic restrictions emptied the roads and NO₂ over Alam Sutera fell {fmtSigned(dip, 0)}% against 2019: the clearest sign that
            traffic is behind most of it. 2020 is left out of every trend.
          </p>
        ),
        state: { ...BASE, year: 2020, tab: 'trend', sheet: 'peek' },
        view: VIEWS.focus,
      },
      {
        target: 'verdict',
        title: 'Cleaner, slowly, at Jakarta’s pace',
        body: (
          <p>
            The raw drop since 2019 ({Math.abs(as.changePct).toFixed(0)}%) flatters it: 2019 was dry ({rain['2019'].toLocaleString()} mm) and
            2025 wet ({rain['2025'].toLocaleString()} mm). Adjusted for rain, NO₂ falls <b>{fmtSigned(as.rainAdjustedSlopePerYear, 1)} a year</b>{' '}
            ({fmtP(as.rainAdjustedPValue)}), almost the same as Jakarta ({fmtSigned(S.jakarta.rainAdjustedSlopePerYear, 1)}).
          </p>
        ),
        state: { ...BASE, layer: 'change', diffPair: '2019-2025', tab: 'trend', sheet: 'peek' },
        view: VIEWS.focus,
      },
      {
        target: 'deck',
        title: 'Building is not the driver',
        body: (
          <p>
            Red on the map is land built up since 2019. These townships were already {Math.round(100 * as.builtup['2019'])}% built up, and
            across the five, more construction did not mean a worse trend (r = {ct.pearsonR.toFixed(2)}, {fmtP(ct.pValue)}).
          </p>
        ),
        state: { ...BASE, layer: 'builtup', tab: 'building', sheet: 'half' },
        view: VIEWS.townships,
      },
      {
        target: 'place',
        title: 'Your turn',
        body: (
          <p>
            Pick any place here, or click the map to read the value at any spot. Switch to haze (AOD) or carbon monoxide, compare two
            places in the chart panel below, or swipe-compare two years. <b>How this was made</b> (top right) explains the data and its limits.
          </p>
        ),
        state: { ...BASE, year: 2025, tab: 'trend', sheet: 'half' },
        view: VIEWS.focus,
      },
    ]
  }, [d])
}

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

const PAD = 8
const CARD_W = 380

/** Where the card goes: beside the target if there's room, otherwise above or below; on phones, docked at the bottom. */
function placeCard(r: Rect, cardH: number): { top: number; left: number } | null {
  const vw = window.innerWidth
  const vh = window.innerHeight
  if (vw < 640) return null
  const m = 16
  const clampTop = (t: number) => Math.max(m, Math.min(vh - cardH - m, t))
  const clampLeft = (l: number) => Math.max(m, Math.min(vw - CARD_W - m, l))
  // Big targets (the map): put the card inside, top-right (the controls sit top-left, the charts at the bottom)
  if (r.width > vw * 0.45 && r.height > vh * 0.6) return { top: clampTop(r.top + 24), left: clampLeft(r.left + r.width - CARD_W - 24) }
  if (r.left + r.width + m + CARD_W < vw) return { top: clampTop(r.top), left: r.left + r.width + m }
  if (r.left - m - CARD_W > 0) return { top: clampTop(r.top), left: r.left - m - CARD_W }
  if (r.top - m - cardH > 0) return { top: r.top - m - cardH, left: clampLeft(r.left) }
  return { top: clampTop(r.top + r.height + m), left: clampLeft(r.left) }
}

export function Tour({ data, step, onStep, onClose }: { data: Dataset; step: number; onStep: (i: number) => void; onClose: () => void }) {
  const steps = useTourSteps(data)
  const s = steps[step]
  const [rect, setRect] = useState<Rect | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(220)
  const reduced = prefersReducedMotion()

  // Drive the dashboard: state + camera
  useEffect(() => {
    useExplorer.getState().set(s.state)
    if (s.view) requestView(s.view)
    const el = document.querySelector(`[data-tour="${s.target}"]`)
    if (el) {
      const r = el.getBoundingClientRect()
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
    }
    cardRef.current?.focus({ preventScroll: true })
  }, [s, reduced])

  // Follow the target (layouts shift when tabs and layers change)
  useLayoutEffect(() => {
    let raf = 0
    const tick = () => {
      const el = document.querySelector(`[data-tour="${s.target}"]`)
      if (el) {
        const b = el.getBoundingClientRect()
        setRect((prev) =>
          prev && Math.abs(prev.top - b.top) < 0.5 && Math.abs(prev.left - b.left) < 0.5 && Math.abs(prev.width - b.width) < 0.5 && Math.abs(prev.height - b.height) < 0.5
            ? prev
            : { top: b.top, left: b.left, width: b.width, height: b.height },
        )
      }
      if (cardRef.current) setCardH(cardRef.current.offsetHeight)
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [s.target])

  const next = useCallback(() => (step < steps.length - 1 ? onStep(step + 1) : onClose()), [step, steps.length, onStep, onClose])
  const prev = useCallback(() => step > 0 && onStep(step - 1), [step, onStep])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, onClose])

  const hole = rect && { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + 2 * PAD, height: rect.height + 2 * PAD }
  const pos = hole ? placeCard(hole, cardH) : null
  const ease = reduced ? 'none' : 'top 520ms var(--ease-out-expo), left 520ms var(--ease-out-expo), width 520ms var(--ease-out-expo), height 520ms var(--ease-out-expo)'

  return (
    <div className="fixed inset-0 z-[var(--z-modal)]" role="presentation">
      {/* Click-blocker; the spotlight hole is cut by a huge shadow */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {hole && (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl"
          style={{ ...hole, transition: ease, boxShadow: '0 0 0 2px #fff, 0 0 0 5px rgb(217 72 15 / 0.9), 0 0 0 200vmax rgb(20 22 28 / 0.5)' }}
        />
      )}

      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className={`absolute rounded-2xl bg-white p-5 shadow-[0_12px_40px_rgb(20_22_28/0.28)] outline-none ${pos ? '' : hole && hole.top + hole.height / 2 > window.innerHeight / 2 ? 'inset-x-3 top-3' : 'inset-x-3 bottom-3'}`}
        style={pos ? { top: pos.top, left: pos.left, width: CARD_W, transition: reduced ? 'none' : 'top 520ms var(--ease-out-expo), left 520ms var(--ease-out-expo)' } : undefined}
      >
        <div key={step} className="motion-safe:animate-[tour-in_380ms_var(--ease-out-expo)]">
          <p className="ui text-[12.5px] font-semibold text-alam-ink tnum">
            {step + 1} of {steps.length}
          </p>
          <h2 id="tour-title" className="mt-1 text-[1.3rem] font-bold leading-tight">
            {s.title}
          </h2>
          <div className="mt-2 text-[0.95rem] leading-relaxed text-ink/85">{s.body}</div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex gap-1.5" aria-hidden>
            {steps.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-5 bg-alam' : i < step ? 'w-1.5 bg-ink/40' : 'w-1.5 bg-rule'}`} />
            ))}
          </div>
          <button type="button" onClick={onClose} className="ui ml-auto min-h-9 px-2 text-[13px] font-semibold text-ink-2 hover:text-ink">
            {step === steps.length - 1 ? 'Close' : 'Skip'}
          </button>
          {step > 0 && (
            <button type="button" onClick={prev} className="ui min-h-9 rounded-full px-3.5 text-[13px] font-semibold ring-1 ring-ink/20 hover:bg-haze">
              Back
            </button>
          )}
          <button type="button" onClick={next} className="ui min-h-9 whitespace-nowrap rounded-full bg-ink px-4 text-[13px] font-semibold text-white hover:bg-ink/85">
            {step === steps.length - 1 ? 'Start exploring' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}
