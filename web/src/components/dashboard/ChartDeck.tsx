import * as Dialog from '@radix-ui/react-dialog'
import { BarChart3, Building2, EyeOff, Link2, CalendarRange, ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, CloudRain, Maximize2, Scale, TrendingDown, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { AREA_NAME, colorFor } from '../../lib/areas'
import { fmtP, fmtPct, fmtSigned, fmtValue, monthName } from '../../lib/format'
import { useSize, verdictFor } from '../../lib/insight'
import { GLOSSARY, confidence, linkWord, pctPerYear, pctPerYearText, togetherWord } from '../../lib/plain'
import { InfoTip } from '../InfoTip'
import { useExplorer, type InsightTab, type SheetSize } from '../../store'
import type { AreaId, Dataset, Pollutant } from '../../types/data'
import { DumbbellChart, RainChart, SeasonalChart, TownshipScatter, VsJakartaChart } from '../charts/SmallCharts'
import { TimeSeriesChart } from '../charts/TimeSeriesChart'
import { areaOptions } from '../../lib/options'
import { Select } from '../ui'
import { Timeline } from './Timeline'
import { Compass, Gauge, Wind as WindIcon } from 'lucide-react'
import { FEATURES } from '../../features'
import { compass, compassWord, useExtras, type Extras, type WindArea } from '../../lib/extras'
import { MiniRose, PollutionRose, WindAnomalyBars } from '../charts/WindCharts'

/* ---------- sparkline ---------- */

function Spark({ values, kind = 'line', highlight }: { values: (number | null)[]; kind?: 'line' | 'bars'; highlight?: number }) {
  const v = values.map((x) => (x == null ? null : x))
  const nums = v.filter((x): x is number => x != null)
  if (nums.length < 2) return null
  const lo = Math.min(...nums, kind === 'bars' ? 0 : Infinity)
  const hi = Math.max(...nums)
  const W = 64
  const H = 26
  const y = (x: number) => H - 2 - ((x - lo) / (hi - lo || 1)) * (H - 4)
  if (kind === 'bars') {
    const bw = W / v.length
    return (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden className="shrink-0 overflow-visible">
        {v.map((x, i) =>
          x == null ? null : (
            <rect key={i} x={i * bw + 1} width={bw - 2} y={y(Math.max(x, 0))} height={Math.max(1.5, H - 2 - y(Math.max(x, 0)))} rx={1} fill="currentColor" opacity={i === highlight ? 1 : 0.32} />
          ),
        )}
      </svg>
    )
  }
  const pts = v.map((x, i) => (x == null ? null : `${(i / (v.length - 1)) * W},${y(x)}`))
  const d = pts.reduce<string>((acc, p, i) => (p == null ? acc : acc + (i === 0 || pts[i - 1] == null ? `M${p}` : `L${p}`)), '')
  const last = v.findLastIndex((x) => x != null)
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden className="shrink-0 overflow-visible">
      <path d={d} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="spark-draw" />
      <circle cx={(last / (v.length - 1)) * W} cy={y(v[last]!)} r={2.6} fill="currentColor" />
    </svg>
  )
}

/** Inline key for narrow screens, where lines lose their end labels. */
function Key({ area, compareTo }: { area: AreaId; compareTo: AreaId | null }) {
  const ids = [...new Set<AreaId>([area, ...(compareTo ? [compareTo] : []), 'jakarta', 'rural_lebak', 'alam_sutera'])]
  return (
    <ul className="ui mb-1 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-2">
      {ids.map((id) => (
        <li key={id} className={`flex items-center gap-1.5 ${id === area ? 'font-bold text-ink' : ''}`}>
          <span className="w-3.5 border-t-[3px]" style={{ borderColor: colorFor(id, area, compareTo), borderStyle: id === compareTo ? 'dashed' : 'solid' }} />
          {AREA_NAME[id]}
        </li>
      ))}
    </ul>
  )
}

/* ---------- card + view definitions ---------- */

interface ViewDef {
  id: InsightTab
  label: string
  icon: LucideIcon
  value: string
  spark: ReactNode
  headline: string
  sub: string
}

/** The dirtiest and cleanest wind directions with enough days to trust. */
function windExtremes(w: WindArea) {
  const ok = w.sectors.map((x, i) => ({ ...x, i })).filter((x) => x.days >= 8 && x.anomPct != null)
  if (ok.length < 2) return null
  const worst = ok.reduce((a, b) => (b.anomPct! > a.anomPct! ? b : a))
  const best = ok.reduce((a, b) => (b.anomPct! < a.anomPct! ? b : a))
  const common = w.sectors.reduce((a, b) => (b.share > a.share ? b : a))
  return { worst, best, common }
}

function windView(extras: Extras | null, p: Pollutant, area: AreaId): ViewDef | null {
  const w = FEATURES.wind ? extras?.wind?.[p.id]?.[area] : undefined
  const ex = w && windExtremes(w)
  if (!w || !ex) return null
  const jk = extras?.jakartaBearing?.[area]
  const fromJakarta = jk != null && compass(jk) === ex.worst.dir
  return {
    id: 'wind',
    label: 'Wind',
    icon: WindIcon,
    value: `Worst from ${ex.worst.dir}`,
    spark: <MiniRose wind={w} highlight={ex.worst.i} />,
    headline:
      area === 'jakarta'
        ? `${p.short} over Jakarta is ${Math.round(ex.worst.anomPct!)}% above usual when the wind comes from the ${compassWord(ex.worst.dir)}`
        : `${fmtSigned(ex.worst.anomPct!, 0)}% ${p.short} when the wind blows from the ${compassWord(ex.worst.dir)}${fromJakarta ? ', where Jakarta lies' : ''}; ${fmtSigned(ex.best.anomPct!, 0)}% from the ${compassWord(ex.best.dir)}`,
    sub: 'Wind at the satellite’s early-afternoon pass, every day since 2019. Petal length: how often the wind came from that side. Colour: how dirty those days were compared with the usual for the month, so the monsoon’s seasonal swing doesn’t fool it.',
  }
}

function useViews(data: Dataset, p: Pollutant, area: AreaId, extras: Extras | null): ViewDef[] {
  const s = data.summary[p.id][area]
  const ct = data.summary.crossTownship[p.id]
  const v = verdictFor(s)
  const years = ['2019', '2020', '2021', '2022', '2023', '2024', '2025']
  const MM = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']
  const peak = s.seasonal[s.peakMonth] ?? 0
  const low = s.seasonal[s.lowMonth] ?? 1
  const twnIdx = ct.points.findIndex((x) => x.id === area)
  return [
    {
      id: 'trend',
      label: 'Trend',
      icon: TrendingDown,
      value: `${fmtSigned(pctPerYear(s), 1)}% a year`,
      spark: <Spark values={years.map((y) => s.annual[y])} />,
      headline: v.kind === 'flat' ? `No clear change: no steady rise or fall since 2019` : `${v.label}: ${pctPerYearText(s)}, once rain is taken into account`,
      sub: `Every month since 2019, ${AREA_NAME[area]} in bold. Gaps are months too cloudy to measure. Rain (below) washes ${p.short} out, so wet years look cleaner than they are.`,
    },
    {
      id: 'season',
      label: 'Season',
      icon: CalendarRange,
      value: `${monthName(s.peakMonth).slice(0, 3)} peak`,
      spark: <Spark values={MM.map((m) => s.seasonal[m])} />,
      headline: `Worst in ${monthName(s.peakMonth)}, cleanest in ${monthName(s.lowMonth)}: ${(peak / low).toFixed(1)}× apart`,
      sub: 'Average for each calendar month, 2020 left out. The shaded band is the dry season, when east winds carry Jakarta’s air west.',
    },
    {
      id: 'compare',
      label: 'vs Jakarta',
      icon: Scale,
      value: area === 'jakarta' ? 'Reference' : `${Math.round(s.vsJakartaPct['2025'] ?? 0)}%`,
      spark: <Spark values={years.map((y) => s.vsJakartaPct[y])} />,
      headline:
        area === 'jakarta'
          ? 'Jakarta is the yardstick every other place is measured against'
          : `${Math.round(s.vsJakartaPct['2025'] ?? 0)}% of Jakarta’s level in 2025, against ${Math.round(s.vsJakartaPct['2019'] ?? 0)}% in 2019`,
      sub: 'Left: every place in 2019 (hollow) and 2025 (filled), cleanest at the bottom. Right: each place as a share of Jakarta’s level, year by year.',
    },
    {
      id: 'building',
      label: 'Building',
      icon: Building2,
      value: linkWord(ct.pearsonR).replace('A ', '').replace(/^./, (c) => c.toUpperCase()),
      spark: <Spark kind="bars" values={ct.points.map((x) => x.builtupChangePct)} highlight={twnIdx} />,
      headline: ct.pValue > 0.1 ? `Building more did not make ${p.short} worse: the townships that grew most are not the ones getting dirtier` : `Townships that built more had different ${p.short} trends`,
      sub: `One dot per township: new built-up land since 2019 against its ${p.short} trend. With five townships (${fmtP(ct.pValue)}), only a strong link would show.`,
    },
    ...(() => {
      const w = windView(extras, p, area)
      return w ? [w] : []
    })(),
  ]
}

function Fact({ icon: Icon, label, value, note, tip }: { icon: LucideIcon; label: string; value: ReactNode; note?: ReactNode; tip?: string }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-haze text-ink-2">
        <Icon size={16} strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <p className="ui flex items-center gap-1 text-[12px] font-semibold text-ink-2">
          {label}
          {tip && <InfoTip label={label}>{tip}</InfoTip>}
        </p>
        <p className="ui text-[1.15rem] font-bold leading-tight tnum">{value}</p>
        {note && <p className="ui mt-0.5 text-[12px] leading-snug text-ink-2">{note}</p>}
      </div>
    </div>
  )
}

/** The chart for the active view, sized to the space it's given. */
function ViewBody({ data, p, tab, area, compareTo, width, height }: { data: Dataset; p: Pollutant; tab: InsightTab; area: AreaId; compareTo: AreaId | null; width: number; height: number }) {
  const s = data.summary[p.id][area]
  const ct = data.summary.crossTownship[p.id]
  const rain = data.summary.weather.annualRainMm
  const withSide = width >= 760
  const narrow = width < 640
  const h = Math.max(180, height)
  const mainW = withSide ? 'lg:grid-cols-[minmax(0,1fr)_230px]' : ''
  const extras = useExtras()

  if (tab === 'wind') {
    const w = extras?.wind?.[p.id]?.[area]
    const ex = w && windExtremes(w)
    if (!w || !ex) return <p className="ui py-6 text-sm text-ink-2">No wind analysis for this measure.</p>
    const jk = extras?.jakartaBearing?.[area]
    const calm = w.speeds[0]
    const breezy = w.speeds[w.speeds.length - 1]
    const two = width >= 700
    return (
      <div className={`grid gap-5 ${withSide ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_230px]' : two ? 'grid-cols-2' : ''}`}>
        <div className="min-w-0">
          <p className="ui mb-1 text-xs font-semibold text-ink-2">How often the wind blows from each side</p>
          <PollutionRose wind={w} pollutant={p} jakartaBearing={area === 'jakarta' ? undefined : jk} height={two ? h - 22 : 280} />
          <div className="ui -mt-1 flex items-center justify-center gap-2 text-[11.5px] text-ink-2">
            <span>cleaner</span>
            <span className="h-2 w-24 rounded-full" style={{ background: 'linear-gradient(90deg, rgb(42,100,199), rgb(226,228,233), rgb(196,60,44))' }} />
            <span>dirtier than usual</span>
          </div>
        </div>
        <div className="min-w-0">
          <p className="ui mb-1 text-xs font-semibold text-ink-2">{p.short} compared with the usual for the month</p>
          <WindAnomalyBars wind={w} pollutant={p} height={two ? h - 22 : 280} />
        </div>
        {withSide && (
          <div className="hidden flex-col gap-4 border-l border-rule pl-5 pt-1 lg:flex">
            <Fact icon={WindIcon} label={`Dirtiest: from the ${compassWord(ex.worst.dir)}`} value={`${fmtSigned(ex.worst.anomPct!, 0)}%`} note={`${ex.worst.days} days, ± ${ex.worst.ci?.toFixed(0) ?? '?'} (95%)`} />
            {jk != null && area !== 'jakarta' && <Fact icon={Compass} label="Jakarta lies to the" value={compassWord(compass(jk))} note={`Bearing ${jk}° from ${AREA_NAME[area]}`} />}
            <Fact icon={Gauge} label="Calm vs breezy days" value={`${fmtSigned(calm.anomPct ?? 0, 0)}% / ${fmtSigned(breezy.anomPct ?? 0, 0)}%`} note={(calm.anomPct ?? 0) > 5 ? `Still air lets ${p.short} build up (${calm.days} calm days)` : `Strong wind clears the air; calm days are close to normal (${calm.days})`} />
            <Fact icon={Compass} label="Most common wind" value={`From the ${compassWord(ex.common.dir)}`} note={`${ex.common.share.toFixed(0)}% of days`} />
          </div>
        )}
      </div>
    )
  }

  if (tab === 'compare') {
    const two = width >= 820
    return (
      <div className={`grid gap-6 ${two ? 'grid-cols-2' : ''}`}>
        <DumbbellChart summary={data.summary} pollutant={p} selected={area} compareTo={compareTo} height={two ? h - 22 : Math.max(260, h - 22)} />
        <div>
          <p className="ui mb-1 text-xs font-semibold text-ink-2">Share of Jakarta's level</p>
          <VsJakartaChart summary={data.summary} pollutant={p} selected={area} compareTo={compareTo} height={two ? h - 22 : 260} />
        </div>
      </div>
    )
  }

  let main: ReactNode
  let side: ReactNode
  if (tab === 'trend') {
    // Rainfall sits under the trend (same time axis) only when there's room for both to be readable
    const showRain = h >= 340
    const rh = Math.max(76, Math.round(h * 0.26))
    main = showRain ? (
      <>
        <TimeSeriesChart timeseries={data.timeseries} pollutant={p} selected={area} compareTo={compareTo} height={h - rh - 22} />
        <p className="ui mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-ink-2">
          <CloudRain size={13} /> Monthly rainfall, {data.weather[area] ? AREA_NAME[area] : 'Alam Sutera'}
        </p>
        <RainChart weather={data.weather} area={area} height={rh} />
      </>
    ) : (
      <>
        {narrow && <Key area={area} compareTo={compareTo} />}
        <TimeSeriesChart timeseries={data.timeseries} pollutant={p} selected={area} compareTo={compareTo} height={h} compact={narrow} />
      </>
    )
    const conf = confidence(s.rainAdjustedPValue)
    const typical = (() => {
      const v = Object.entries(s.annual).filter(([y, x]) => y !== '2020' && x != null).map(([, x]) => x as number)
      return v.reduce((a, b) => a + b, 0) / (v.length || 1)
    })()
    side = (
      <>
        <Fact icon={TrendingDown} label="Change per year, rain removed" tip={GLOSSARY.rainAdjusted} value={`${fmtSigned(pctPerYear(s), 1)}%`} note={`How sure: ${conf.word.toLowerCase()} (${fmtP(s.rainAdjustedPValue)})`} />
        <Fact icon={Scale} label="Raw change, 2019 → 2025" tip={GLOSSARY.rawChange} value={fmtPct(s.changePct)} note={p.id === 'co' ? 'Yearly averages' : `Rain ${rain['2019'].toLocaleString()} → ${rain['2025'].toLocaleString()} mm`} />
        <Fact icon={CloudRain} label="A rainy month (+100 mm)" value={`${fmtSigned((100 * s.rainEffectPer100mm) / (typical || 1), 0)}%`} note={`${p.short} that month, on average`} />
        <Fact icon={Link2} label="Rises and falls with Jakarta" tip={GLOSSARY.together} value={togetherWord(s.corrWithJakarta)} note={`Match ${s.corrWithJakarta.toFixed(2)} out of 1`} />
      </>
    )
  } else if (tab === 'season') {
    main = (
      <>
        {narrow && <Key area={area} compareTo={compareTo} />}
        <SeasonalChart summary={data.summary} pollutant={p} selected={area} compareTo={compareTo} height={h} compact={narrow} />
      </>
    )
    side = (
      <>
        <Fact icon={CalendarRange} label={`Worst: ${monthName(s.peakMonth)}`} value={`${fmtValue(s.seasonal[s.peakMonth], p)}`} note={p.unit} />
        <Fact icon={CalendarRange} label={`Cleanest: ${monthName(s.lowMonth)}`} value={`${fmtValue(s.seasonal[s.lowMonth], p)}`} note={p.unit} />
        <Fact icon={CloudRain} label="Why" value="Rain + wind" note="Rain washes gas out; dry-season east winds bring Jakarta's air." />
      </>
    )
  } else {
    main = <TownshipScatter summary={data.summary} pollutant={p} selected={area} compareTo={compareTo} height={h} />
    side = (
      <>
        <Fact
          icon={Building2}
          label={`Built-up, ${AREA_NAME[area]}`}
          value={`${Math.round(100 * s.builtup['2019'])}% → ${Math.round(100 * s.builtup['2025'])}%`}
          note={`${fmtSigned(s.builtupChangePct, 1)} points since 2019`}
        />
        <Fact icon={Link2} label="Building vs pollution" tip={GLOSSARY.link} value={linkWord(ct.pearsonR)} note={`Correlation ${ct.pearsonR.toFixed(2)} across ${ct.n} townships (${fmtP(ct.pValue)})`} />
        <Fact icon={TrendingDown} label="Most growth" value={AREA_NAME[[...ct.points].sort((a, b) => b.builtupChangePct - a.builtupChangePct)[0].id]} note="And its trend is no worse than the others" />
      </>
    )
  }
  return (
    <div className={`grid gap-6 ${mainW}`}>
      <div className="min-w-0">{main}</div>
      {withSide && <div className="hidden flex-col gap-4 border-l border-rule pl-5 pt-1 lg:flex">{side}</div>}
    </div>
  )
}

/* ---------- the deck ---------- */

export function ChartDeck({ data, containerH, docked }: { data: Dataset; containerH: number; docked: boolean }) {
  const s = useExplorer()
  const p = data.meta.pollutants.find((x) => x.id === s.pollutant) ?? data.meta.pollutants[0]
  const extras = useExtras()
  const views = useViews(data, p, s.area, extras)
  // The wind tab is missing for AOD (no daily data): fall back to the first view.
  const view = views.find((v) => v.id === s.tab) ?? views[0]
  const idx = views.indexOf(view)
  const [headRef, head] = useSize<HTMLDivElement>()
  const [bodyRef, body] = useSize<HTMLDivElement>()
  const [drag, setDrag] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const start = useRef<{ y: number; h: number } | null>(null)

  const peekH = head.height + 14
  const heights: Record<SheetSize, number> = {
    closed: 0,
    peek: peekH,
    half: Math.max(peekH + 330, Math.round(containerH * 0.62)),
    full: containerH - 10,
  }
  const height = drag ?? heights[s.sheet]
  const open = docked ? height > peekH + 40 : true

  // Tell the map how much of it is covered (after a drag settles)
  const settled = heights[s.sheet]
  useEffect(() => {
    useExplorer.getState().set({ insetBottom: docked ? settled : 0 })
  }, [settled, docked])

  const onDown = (e: RPointerEvent) => {
    if (!docked) return
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    start.current = { y: e.clientY, h: heights[s.sheet] }
    setDrag(heights[s.sheet])
  }
  const onMove = (e: RPointerEvent) => {
    if (!start.current) return
    setDrag(Math.max(0, Math.min(heights.full, start.current.h + (start.current.y - e.clientY))))
  }
  const onUp = () => {
    if (!start.current || drag == null) return
    const moved = Math.abs(drag - start.current.h) > 6
    start.current = null
    if (!moved) {
      s.set({ sheet: s.sheet === 'peek' ? 'half' : s.sheet === 'half' ? 'full' : 'peek' })
    } else {
      const nearest = (Object.entries(heights) as [SheetSize, number][]).sort((a, b) => Math.abs(a[1] - drag) - Math.abs(b[1] - drag))[0][0]
      s.set({ sheet: nearest })
    }
    setDrag(null)
  }

  const closed = docked && s.sheet === 'closed' && drag == null
  const lowered = s.sheet === 'peek'
  const toggle = () => s.set({ sheet: s.sheet === 'half' || s.sheet === 'full' ? 'peek' : 'half' })

  const pick = (id: InsightTab) => {
    if (docked && s.tab === id && s.sheet !== 'peek') s.set({ sheet: 'peek' })
    else s.set({ tab: id, sheet: docked && s.sheet === 'peek' ? 'half' : s.sheet })
  }

  const compareOptions = [{ value: 'none', label: 'Compare with…' }, ...areaOptions().filter((o) => o.value !== s.area)]
  const chartH = docked ? body.height - 8 : 300

  return (
    <>
    {docked && (
      <div
        className="absolute left-1/2 z-[var(--z-drawer)] flex -translate-x-1/2 items-center gap-1.5"
        style={{ bottom: height + 10, transition: drag != null ? 'none' : 'bottom 560ms var(--ease-out-expo)' }}
      >
        <button
          type="button"
          onClick={closed ? () => s.set({ sheet: 'peek' }) : toggle}
          aria-expanded={!lowered && !closed}
          className="ui group inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-ink shadow-[0_4px_18px_rgb(20_22_28/0.2)] ring-1 ring-ink/10 transition-[background-color,transform] duration-200 hover:bg-haze active:scale-95"
        >
          {closed ? (
            <>
              <BarChart3 size={15} className="text-alam" /> Show timeline and charts
              <ChevronUp size={15} className="transition-transform duration-300 group-hover:-translate-y-0.5" />
            </>
          ) : lowered ? (
            <>
              <BarChart3 size={15} className="text-alam" /> Show charts
              <ChevronUp size={15} className="transition-transform duration-300 group-hover:-translate-y-0.5" />
            </>
          ) : (
            <>
              <ChevronDown size={15} className="transition-transform duration-300 group-hover:translate-y-0.5" /> Hide charts
            </>
          )}
        </button>
        {lowered && !closed && (
          <button
            type="button"
            onClick={() => s.set({ sheet: 'closed' })}
            aria-label="Hide the timeline too (H)"
            title="Hide the timeline too (H)"
            className="grid size-9 place-items-center rounded-full bg-white text-ink-2 shadow-[0_4px_18px_rgb(20_22_28/0.2)] ring-1 ring-ink/10 transition-colors hover:bg-haze hover:text-ink motion-safe:animate-[pop-in_300ms_var(--ease-out-expo)]"
          >
            <EyeOff size={15} />
          </button>
        )}
      </div>
    )}
    <section
      data-tour="deck"
      aria-label="Charts"
      className={
        docked
          ? 'absolute inset-x-2.5 bottom-0 z-[var(--z-drawer)] flex flex-col overflow-hidden rounded-t-[20px] bg-white shadow-[0_-6px_30px_rgb(20_22_28/0.16)] ring-1 ring-ink/5'
          : 'relative border-t border-rule bg-white'
      }
      style={docked ? { height, visibility: closed ? 'hidden' : undefined, transition: drag != null ? 'none' : 'height 560ms var(--ease-out-expo), visibility 0s linear ' + (closed ? '560ms' : '0s') } : undefined}
    >
      <div ref={headRef} className="shrink-0">
        {docked && (
          <div
            role="button"
            tabIndex={0}
            aria-label={`Resize the chart panel (now ${s.sheet})`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') s.set({ sheet: s.sheet === 'closed' ? 'peek' : s.sheet === 'peek' ? 'half' : 'full' })
              if (e.key === 'ArrowDown') s.set({ sheet: s.sheet === 'full' ? 'half' : s.sheet === 'half' ? 'peek' : 'closed' })
            }}
            className="group flex h-4 cursor-row-resize touch-none items-center justify-center"
          >
            <span className="h-1 w-10 rounded-full bg-ink/15 transition-all duration-200 group-hover:w-14 group-hover:bg-ink/35" />
          </div>
        )}
        <Timeline data={data} compact={docked && open} />

        {/* View cards with a sliding indicator */}
        <div role="tablist" aria-label="Charts" data-tour="cards" className="relative mx-3 mb-2.5 grid grid-cols-2 gap-1 rounded-2xl bg-haze p-1 sm:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ '--n': views.length } as CSSProperties}>
          <span
            aria-hidden
            className="absolute bottom-1 top-1 hidden rounded-xl bg-white shadow-[0_1px_3px_rgb(20_22_28/0.14)] ring-1 ring-ink/5 sm:block"
            style={{
              left: 4,
              width: `calc((100% - 8px - ${(views.length - 1) * 4}px) / ${views.length})`,
              transform: `translateX(calc(${idx} * (100% + 4px)))`,
              transition: 'transform 480ms var(--ease-out-expo)',
            }}
          />
          {views.map((v) => {
            const on = v.id === s.tab
            const Icon = v.icon
            return (
              <button
                key={v.id}
                role="tab"
                aria-selected={on}
                onClick={() => pick(v.id)}
                className={`ui relative flex min-h-14 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors duration-200 ${on ? 'text-ink max-sm:bg-white' : 'text-ink-2 hover:text-ink'}`}
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-300 ${on ? 'bg-alam text-white' : 'bg-white/70 text-ink-2'}`}>
                  <Icon size={16} strokeWidth={2.2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold leading-tight">{v.label}</span>
                  <span className="block truncate text-[14.5px] font-bold leading-tight text-ink tnum">{v.value}</span>
                </span>
                <span className={`hidden transition-colors ${views.length > 4 ? 'min-[1700px]:block' : 'xl:block'} ${on ? 'text-alam' : 'text-ink-3'}`}>{v.spark}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Body */}
      <div className={`flex min-h-0 flex-1 flex-col px-4 pb-3 lg:px-5 ${open ? '' : 'invisible'}`} aria-hidden={!open}>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-rule pt-3">
          <div key={`${s.tab}-${s.area}-${s.pollutant}`} className="min-w-0 flex-1 basis-full sm:basis-0 motion-safe:animate-[tour-in_420ms_var(--ease-out-expo)]">
            <h3 className="text-balance text-[1.15rem] font-bold leading-snug">{view.headline}</h3>
            <p className="mt-0.5 line-clamp-2 max-w-[95ch] text-[13px] leading-snug text-ink-2" title={view.sub}>{view.sub}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="ui hidden text-[12.5px] font-semibold text-ink-2 md:inline">Compare with</span>
            <div className="w-[170px]">
              <Select<string>
                label="Compare with another place"
                value={s.compareArea ?? 'none'}
                onChange={(v) => s.set({ compareArea: v === 'none' ? null : (v as AreaId) })}
                options={compareOptions}
              />
            </div>
            <button type="button" onClick={() => setExpanded(true)} aria-label="Open this chart full screen" title="Full screen" className="grid size-10 place-items-center rounded-xl text-ink-2 ring-1 ring-ink/15 transition-colors hover:bg-haze hover:text-ink">
              <Maximize2 size={16} />
            </button>
            {docked && (
              <button
                type="button"
                onClick={() => s.set({ sheet: s.sheet === 'full' ? 'half' : 'full' })}
                aria-label={s.sheet === 'full' ? 'Shrink the chart panel' : 'Grow the chart panel'}
                title={s.sheet === 'full' ? 'Shrink' : 'Grow'}
                className="grid size-10 place-items-center rounded-xl text-ink-2 ring-1 ring-ink/15 transition-colors hover:bg-haze hover:text-ink"
              >
                {s.sheet === 'full' ? <ChevronsDown size={17} /> : <ChevronsUp size={17} />}
              </button>
            )}
          </div>
        </div>
        <div ref={bodyRef} className="mt-3 min-h-0 flex-1 overflow-hidden">
          {open && (body.width > 0 || !docked) && (
            <div key={`${s.tab}`} className="motion-safe:animate-[fade_380ms_ease-out]">
              <ViewBody data={data} p={p} tab={view.id} area={s.area} compareTo={s.compareArea !== s.area ? s.compareArea : null} width={body.width || 360} height={chartH} />
            </div>
          )}
        </div>
      </div>

      <Dialog.Root open={expanded} onOpenChange={setExpanded}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-ink/40 backdrop-blur-[2px] data-[state=open]:animate-[fade_200ms_ease-out]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[var(--z-modal)] max-h-[94svh] w-[min(1240px,95vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl outline-none data-[state=open]:animate-[pop_300ms_var(--ease-out-expo)]">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="ui text-[12.5px] font-semibold text-ink-2">
                  {view.label} · {AREA_NAME[s.area]} · {p.label}
                </p>
                <Dialog.Title className="mt-0.5 text-[1.5rem] font-bold leading-tight">{view.headline}</Dialog.Title>
                <Dialog.Description className="mt-1 max-w-[90ch] text-[0.95rem] text-ink-2">{view.sub}</Dialog.Description>
              </div>
              <Dialog.Close aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-full ring-1 ring-ink/20 hover:bg-haze">
                <X size={18} />
              </Dialog.Close>
            </div>
            <ViewBody data={data} p={p} tab={view.id} area={s.area} compareTo={s.compareArea !== s.area ? s.compareArea : null} width={1180} height={Math.min(520, Math.round(window.innerHeight * 0.6))} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
    </>
  )
}
