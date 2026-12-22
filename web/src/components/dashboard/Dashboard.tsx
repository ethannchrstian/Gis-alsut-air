import * as Dialog from '@radix-ui/react-dialog'
import { BookOpen, Check, ChevronDown, Keyboard, Link2, Play, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../lib/format'
import { useSize } from '../../lib/insight'
import { POLLUTANT_ORDER } from '../../lib/areas'
import { hasExplorerParams, startUrlSync, useExplorer } from '../../store'
import type { Dataset } from '../../types/data'
import { ExplorerMap } from '../ExplorerMap'
import { ChartDeck } from './ChartDeck'
import { ControlsCard } from './ControlsCard'
import { MethodSheet } from './MethodSheet'
import { Tour } from './Tour'
import { VerdictPanel } from './VerdictPanel'
import { Welcome } from './Welcome'
import { CloudReveal } from '../CloudReveal'

const SEEN = 'alam-sutera-air:welcomed'
const TOURED = 'alam-sutera-air:toured'

function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}

function TopButton({ onClick, children, label }: { onClick: () => void; children: ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="ui inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-ink ring-1 ring-ink/15 transition-colors hover:bg-haze"
    >
      {children}
    </button>
  )
}

/** Rounded-rectangle hole for the one-time spotlight (even-odd path). */
function holePath(r: DOMRect, pad = 8, rad = 22) {
  const W = window.innerWidth
  const H = window.innerHeight
  const x = r.left - pad
  const y = r.top - pad
  const w = r.width + 2 * pad
  const h = r.height + 2 * pad
  const k = Math.min(rad, h / 2)
  return `path(evenodd, 'M0 0H${W}V${H}H0Z M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z')`
}

const SHORTCUTS: [string, string][] = [
  ['← →', 'Previous / next year'],
  ['Space', 'Play or pause the years'],
  ['1  2  3', 'NO₂, haze (AOD), carbon monoxide'],
  ['Y  C  B', 'Map shows: yearly, change, built-up'],
  ['H', 'Hide or show the whole panel'],
  ['T', 'Start the tour'],
  ['M', 'How this was made'],
  ['?', 'This list'],
]

export function Dashboard({ data }: { data: Dataset }) {
  const [welcome, setWelcome] = useState(() => !hasExplorerParams() && !localStorage.getItem(SEEN))
  const [tour, setTour] = useState<number | null>(null)
  const [intro, setIntro] = useState(true)
  const endIntro = useCallback(() => setIntro(false), [])
  const [toured, setToured] = useState(() => !!localStorage.getItem(TOURED))
  const [method, setMethod] = useState(false)
  const [keys, setKeys] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [controlsOpen, setControlsOpen] = useState(false)
  const [spot, setSpot] = useState<DOMRect | null>(null)
  const [glow, setGlow] = useState(false)
  const tourBtn = useRef<HTMLButtonElement>(null)
  const wide = useMedia('(min-width: 1024px)')
  const [stageRef, stage] = useSize<HTMLDivElement>()
  const insetBottom = useExplorer((s) => s.insetBottom)

  useEffect(() => startUrlSync(), [])
  // Short screens open with the chart sheet lowered, so the map has room
  useEffect(() => {
    if (window.innerHeight < 860 && !new URLSearchParams(window.location.search).has('t')) useExplorer.getState().set({ sheet: 'peek' })
  }, [])

  const say = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200)
  }

  const startTour = useCallback(() => {
    localStorage.setItem(SEEN, '1')
    localStorage.setItem(TOURED, '1')
    setWelcome(false)
    setToured(true)
    setSpot(null)
    setTour(0)
  }, [])

  /** "Explore on my own": the card shrinks into the tour button, then a one-time spotlight shows where it lives. */
  const exploreAlone = () => {
    localStorage.setItem(SEEN, '1')
    const card = document.querySelector('[data-welcome]')?.getBoundingClientRect()
    const btn = tourBtn.current?.getBoundingClientRect()
    setWelcome(false)
    if (!card || !btn || prefersReducedMotion()) {
      if (btn) setSpot(btn)
      return
    }
    const ghost = document.createElement('div')
    Object.assign(ghost.style, {
      position: 'fixed',
      left: `${card.left}px`,
      top: `${card.top}px`,
      width: `${card.width}px`,
      height: `${card.height}px`,
      borderRadius: '24px',
      background: '#fff',
      boxShadow: '0 20px 60px rgb(20 22 28 / .3)',
      zIndex: '60',
      transformOrigin: 'top left',
      pointerEvents: 'none',
    })
    document.body.appendChild(ghost)
    const sx = btn.width / card.width
    const sy = btn.height / card.height
    const anim = ghost.animate(
      [
        { transform: 'translate(0,0) scale(1,1)', opacity: 1, borderRadius: '24px' },
        { transform: `translate(${btn.left - card.left}px, ${btn.top - card.top}px) scale(${sx}, ${sy})`, opacity: 0.35, borderRadius: '999px' },
      ],
      { duration: 620, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' },
    )
    anim.onfinish = () => {
      ghost.remove()
      setGlow(true)
      setSpot(tourBtn.current?.getBoundingClientRect() ?? btn)
      window.setTimeout(() => setGlow(false), 1600)
    }
  }

  // Spotlight dismisses itself
  useEffect(() => {
    if (!spot) return
    const t = window.setTimeout(() => setSpot(null), 3600)
    return () => window.clearTimeout(t)
  }, [spot])

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      say('Link copied: it opens this exact view')
    } catch {
      say('Copy failed: your browser blocked the clipboard')
    }
  }

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (intro || tour !== null || welcome || method || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [role="combobox"], [role="listbox"], [role="slider"], [role="tab"], [role="radio"], [contenteditable]')) return
      const st = useExplorer.getState()
      const years = data.meta.years
      const i = years.indexOf(st.year)
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowLeft': {
          const d = e.key === 'ArrowRight' ? 1 : -1
          st.set({ year: years[Math.max(0, Math.min(years.length - 1, i + d))], layer: 'annual', compare: false, playing: false })
          break
        }
        case ' ':
          if (t.closest('button, a')) return
          st.set({ playing: !st.playing, layer: 'annual', compare: false })
          break
        case '1':
        case '2':
        case '3':
          st.set({ pollutant: POLLUTANT_ORDER[Number(e.key) - 1] })
          break
        case 'y':
          st.set({ layer: 'annual' })
          break
        case 'c':
          st.set({ layer: 'change', compare: false, playing: false })
          break
        case 'b':
          st.set({ layer: 'builtup', compare: false, playing: false })
          break
        case 'h':
          st.set({ sheet: st.sheet === 'closed' ? 'peek' : 'closed' })
          break
        case 't':
          startTour()
          break
        case 'm':
          setMethod(true)
          break
        case '?':
          setKeys(true)
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [data, intro, tour, welcome, method, startTour])

  return (
    <div className="flex min-h-[100svh] flex-col bg-white lg:h-[100svh] lg:overflow-hidden">
      <header className="relative z-[var(--z-sticky)] flex items-center gap-3 border-b border-rule bg-white px-4 py-2.5 lg:px-5">
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden className="shrink-0">
          <rect width="32" height="32" rx="8" fill="#14161c" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={5 + i * 3.8} y="9" width="3.2" height="14" rx="1" fill={['#fcd9b8', '#f7a26b', '#d9480f', '#f7a26b', '#9c3410', '#fcd9b8'][i]} />
          ))}
        </svg>
        <div className="min-w-0">
          <h1 className="truncate text-[1.08rem] font-bold leading-tight">Alam Sutera Air</h1>
          <p className="ui hidden truncate text-[12px] text-ink-2 sm:block">Is the air getting better? Satellite data 2019 to 2025, analysed in Google Earth Engine</p>
        </div>
        <nav aria-label="Page" className="ml-auto flex items-center gap-2">
          <button
            ref={tourBtn}
            type="button"
            onClick={startTour}
            className={`tour-btn ui relative inline-flex min-h-9 items-center gap-2 overflow-hidden whitespace-nowrap rounded-full bg-ink pl-1.5 pr-3.5 text-[13px] font-semibold text-white transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] ${toured ? '' : 'tour-btn-shimmer'} ${glow ? 'tour-btn-glow' : ''}`}
          >
            <span className="grid size-6 place-items-center rounded-full bg-alam">
              <Play size={11} fill="currentColor" strokeWidth={0} className="translate-x-[0.5px]" />
            </span>
            Take the tour
            <span className="hidden rounded-full bg-white/15 px-1.5 py-0.5 text-[10.5px] font-semibold sm:inline">1 min</span>
          </button>
          <TopButton onClick={() => setMethod(true)} label="How this was made">
            <BookOpen size={15} />
            <span className="hidden md:inline">How this was made</span>
          </TopButton>
          <span className="hidden sm:inline-flex">
            <TopButton onClick={share} label="Copy a link to this view">
              <Link2 size={15} />
              <span className="hidden xl:inline">Copy link</span>
            </TopButton>
          </span>
          <span className="hidden lg:inline-flex">
            <TopButton onClick={() => setKeys(true)} label="Keyboard shortcuts">
              <Keyboard size={15} />
            </TopButton>
          </span>
        </nav>
      </header>

      <main id="main" className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Map stage: map, floating controls, chart sheet */}
        <div ref={stageRef} data-tour="map" className="relative h-[56svh] min-h-[340px] lg:h-auto lg:min-w-0 lg:flex-1">
          <ExplorerMap data={data} />
          <aside
            aria-label="Map controls"
            className="absolute left-3 top-3 z-[var(--z-overlay)] hidden w-[292px] overflow-y-auto rounded-2xl bg-white/[0.97] p-4 shadow-[0_2px_16px_rgb(20_22_28/0.14)] ring-1 ring-ink/5 lg:block"
            style={{ maxHeight: `calc(100% - ${insetBottom + 24}px)` }}
          >
            <ControlsCard data={data} />
          </aside>
          {wide && <ChartDeck data={data} containerH={stage.height} docked />}
        </div>

        {!wide && (
          <>
            <ChartDeck data={data} containerH={0} docked={false} />
            <div className="border-t border-rule">
              <button
                type="button"
                aria-expanded={controlsOpen}
                onClick={() => setControlsOpen((v) => !v)}
                className="ui flex w-full items-center justify-between px-4 py-3.5 text-[14px] font-semibold"
              >
                Map controls
                <ChevronDown size={16} className={`transition-transform duration-300 ${controlsOpen ? 'rotate-180' : ''}`} />
              </button>
              {controlsOpen && (
                <div className="px-4 pb-5">
                  <ControlsCard data={data} />
                </div>
              )}
            </div>
          </>
        )}

        <aside aria-label="Verdict" className="border-t border-rule bg-white lg:w-[340px] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0 xl:w-[360px]">
          <VerdictPanel data={data} onMethod={() => setMethod(true)} />
        </aside>
      </main>

      {intro && <CloudReveal onDone={endIntro} />}
      <Welcome data={data} open={welcome && !intro} onTour={startTour} onClose={exploreAlone} />
      <MethodSheet data={data} open={method} onOpenChange={setMethod} />
      {tour !== null && <Tour data={data} step={tour} onStep={setTour} onClose={() => setTour(null)} />}

      {/* One-time spotlight on the tour button */}
      {spot && (
        <div className="fixed inset-0 z-[var(--z-modal)] motion-safe:animate-[fade_320ms_ease-out]" onClick={() => setSpot(null)} role="presentation">
          <div className="absolute inset-0 bg-ink/30 backdrop-blur-[5px]" style={{ clipPath: holePath(spot) }} />
          <div
            className="ui absolute w-[260px] rounded-2xl bg-white p-4 text-[13.5px] leading-snug shadow-[0_12px_40px_rgb(20_22_28/0.25)] motion-safe:animate-[tour-in_480ms_var(--ease-out-expo)]"
            style={{ top: spot.bottom + 18, left: Math.max(12, Math.min(window.innerWidth - 272, spot.left + spot.width / 2 - 130)) }}
          >
            <span aria-hidden className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-white" />
            <p className="font-bold">The tour lives here</p>
            <p className="mt-1 text-ink-2">Changed your mind? One minute, seven steps, any time.</p>
          </div>
        </div>
      )}

      {/* Shortcuts */}
      <Dialog.Root open={keys} onOpenChange={setKeys}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-ink/35 data-[state=open]:animate-[fade_200ms_ease-out]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[var(--z-modal)] w-[min(420px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl outline-none data-[state=open]:animate-[pop_300ms_var(--ease-out-expo)]">
            <div className="flex items-center justify-between">
              <Dialog.Title className="flex items-center gap-2 text-[1.3rem] font-bold">
                <Keyboard size={20} /> Keyboard shortcuts
              </Dialog.Title>
              <Dialog.Close aria-label="Close" className="grid size-9 place-items-center rounded-full ring-1 ring-ink/15 hover:bg-haze">
                <X size={16} />
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">Keys that control the dashboard</Dialog.Description>
            <dl className="ui mt-4 divide-y divide-rule">
              {SHORTCUTS.map(([k, d]) => (
                <div key={k} className="flex items-center justify-between gap-4 py-2.5 text-[14px]">
                  <dt className="text-ink-2">{d}</dt>
                  <dd className="flex gap-1">
                    {k.split(/\s+/).map((x) => (
                      <kbd key={x} className="min-w-7 rounded-md bg-haze px-2 py-1 text-center text-[12.5px] font-semibold shadow-[inset_0_-1.5px_0_rgb(20_22_28/0.15)]">
                        {x}
                      </kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Toast */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[var(--z-tooltip)] flex justify-center">
        {toast && (
          <div key={toast} className="ui flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_10px_30px_rgb(20_22_28/0.3)] motion-safe:animate-[toast-in_420ms_var(--ease-out-expo)]">
            <Check size={15} className="text-[#7fe0d3]" /> {toast}
          </div>
        )}
      </div>
    </div>
  )
}
