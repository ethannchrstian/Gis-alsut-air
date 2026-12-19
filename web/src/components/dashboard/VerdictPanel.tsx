import { ArrowRight, Building2, CalendarRange, Equal, Link2, MapPin, Medal, Scale, TrendingDown, TrendingUp, X, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { AREA_NAME, colorFor } from '../../lib/areas'
import { fmtP, fmtSigned, fmtValue, monthName, unitText } from '../../lib/format'
import { VERDICT_STYLE, ordinal, rankOf, useCountUp, verdictFor } from '../../lib/insight'
import { GLOSSARY, VERDICT_PHRASE, confidence, moreLess, pctPerYear, pctPerYearText, togetherWord, unitHelp } from '../../lib/plain'
import { useExplorer } from '../../store'
import type { AreaId, AreaSummary, Dataset, Pollutant } from '../../types/data'
import { ConfidenceMeter, InfoTip } from '../InfoTip'

function Num({ value, digits = 0, suffix = '', signed = false }: { value: number; digits?: number; suffix?: string; signed?: boolean }) {
  const v = useCountUp(value)
  return (
    <>
      {signed ? fmtSigned(v, digits) : v.toFixed(digits)}
      {suffix}
    </>
  )
}

function Row({ icon: Icon, label, tip, children, note }: { icon: LucideIcon; label: string; tip?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-haze text-ink-2">
        <Icon size={16} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="ui flex items-center gap-1 text-[13px] font-semibold text-ink">
          {label}
          {tip && <InfoTip label={label}>{tip}</InfoTip>}
        </p>
        {note && <p className="ui mt-0.5 text-[12.5px] leading-snug text-ink-2">{note}</p>}
      </div>
      <p className="ui shrink-0 text-right text-[1.15rem] font-bold leading-tight tnum">{children}</p>
    </div>
  )
}

/** Yearly averages as small bars, 2020 hatched; the year on the map is dark. */
function YearBars({ data, area, p }: { data: Dataset; area: AreaId; p: Pollutant }) {
  const s = useExplorer()
  const ys = data.meta.years
  const vals = ys.map((y) => data.summary[s.pollutant][area].annual[String(y)])
  const hi = Math.max(...vals.map((v) => v ?? 0), ...ys.map((y) => data.summary[s.pollutant].jakarta.annual[String(y)] ?? 0))
  return (
    <div>
      <div className="flex h-[74px] items-end gap-1.5">
        {ys.map((y, i) => {
          const v = vals[i]
          const jak = data.summary[s.pollutant].jakarta.annual[String(y)]
          const on = s.layer === 'annual' && (s.compare ? [s.leftYear, s.rightYear] : [s.year]).includes(y)
          return (
            <button
              key={y}
              type="button"
              onClick={() => s.set({ year: y, layer: 'annual', compare: false, playing: false })}
              title={`${y}: ${fmtValue(v, p)}${unitText(p)}`}
              aria-label={`${y}: ${fmtValue(v, p)}${unitText(p)}. Show on map`}
              className="group relative flex h-full flex-1 items-end"
            >
              {jak != null && area !== 'jakarta' && <span className="absolute inset-x-0 border-t-2 border-dotted border-jakarta/70" style={{ bottom: `${(100 * jak) / hi}%` }} />}
              <span
                className={`w-full rounded-t-[4px] transition-[height,background-color] duration-700 ease-[var(--ease-out-expo)] ${on ? 'bg-ink' : String(y) in data.meta.flaggedYears ? 'bar-hatch' : 'bg-ink/20 group-hover:bg-ink/40'}`}
                style={{ height: `${v == null ? 0 : (100 * v) / hi}%` }}
              />
            </button>
          )
        })}
      </div>
      <div className="ui mt-1 flex gap-1.5 text-center text-[11px] text-ink-2 tnum">
        {ys.map((y) => (
          <span key={y} className="flex-1">
            '{String(y).slice(2)}
          </span>
        ))}
      </div>
      <p className="ui mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink-2">
        {area !== 'jakarta' && (
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dotted border-jakarta/70" /> Jakarta
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="bar-hatch h-2.5 w-2.5 rounded-sm" /> 2020, pandemic (left out)
        </span>
      </p>
    </div>
  )
}

/* ---------- head to head ---------- */

function Pair({ label, tip, a, b, aText, bText, lowerWins = true, unit }: { label: string; tip?: string; a: number; b: number; aText: string; bText: string; lowerWins?: boolean; unit?: string }) {
  const s = useExplorer()
  const A = s.area
  const B = s.compareArea!
  const max = Math.max(Math.abs(a), Math.abs(b)) || 1
  const aWins = lowerWins ? a < b : a > b
  const tie = Math.abs(a - b) / max < 0.03
  const fill = (id: AreaId, dashed: boolean) => {
    const c = colorFor(id, A, B)
    return dashed ? `repeating-linear-gradient(135deg, ${c} 0 5px, ${c}99 5px 8px)` : c
  }
  const bar = (v: number, id: AreaId, text: string, win: boolean, dashed: boolean) => (
    <div className="flex items-center gap-2">
      <span className="ui w-[84px] shrink-0 truncate text-[12px] text-ink-2" title={AREA_NAME[id]}>
        {AREA_NAME[id]}
      </span>
      <div className="relative h-5 flex-1 rounded-md bg-haze">
        <div
          className="absolute inset-y-0 left-0 rounded-md transition-[width] duration-700 ease-[var(--ease-out-expo)]"
          style={{ width: `${Math.max(4, (100 * Math.max(0, v)) / max)}%`, background: fill(id, dashed) }}
        />
      </div>
      <span className="ui w-[58px] shrink-0 text-right text-[13px] font-bold tnum">
        {text}
        {unit}
      </span>
      <span className={`ui w-[44px] shrink-0 text-[10.5px] font-bold ${win && !tie ? 'text-[#0a6b5f]' : 'text-transparent'}`} aria-hidden={!(win && !tie)}>
        ✓ better
      </span>
    </div>
  )
  return (
    <div>
      <p className="ui mb-1.5 flex items-center gap-1 text-[12.5px] font-semibold">
        {label}
        {tip && <InfoTip label={label}>{tip}</InfoTip>}
      </p>
      <div className="space-y-1">
        {bar(a, A, aText, aWins, false)}
        {bar(b, B, bText, !aWins, true)}
      </div>
    </div>
  )
}

function HeadToHead({ p, a, b }: { p: Pollutant; a: AreaSummary; b: AreaSummary }) {
  const s = useExplorer()
  const A = AREA_NAME[s.area]
  const B = AREA_NAME[s.compareArea!]
  const av = a.annual['2025'] ?? 0
  const bv = b.annual['2025'] ?? 0
  const va = verdictFor(a)
  const vb = verdictFor(b)
  const pa = pctPerYear(a)
  const pb = pctPerYear(b)
  const similar = Math.abs(pa - pb) < 0.6
  const faster = pa < pb ? A : B
  return (
    <div className="mt-5 rounded-2xl p-4 ring-1 ring-rule motion-safe:animate-[tour-in_420ms_var(--ease-out-expo)]">
      <div className="flex items-start justify-between gap-2">
        <p className="ui text-[13px] font-bold">
          {A} vs {B}
        </p>
        <button type="button" onClick={() => s.set({ compareArea: null })} aria-label="Stop comparing" title="Stop comparing" className="-mr-1 -mt-1 grid size-7 place-items-center rounded-full text-ink-2 hover:bg-haze hover:text-ink">
          <X size={14} />
        </button>
      </div>
      <p className="mt-1.5 text-[14px] leading-snug text-ink/85">
        In 2025 <b>{B}</b> had {moreLess(av, bv)} {A}'s {p.short}.{' '}
        {va.kind === vb.kind ? `Both are ${VERDICT_PHRASE[va.kind]}` : `${A} is ${VERDICT_PHRASE[va.kind]} and ${B} is ${VERDICT_PHRASE[vb.kind]}`}
        {va.kind === 'flat' && vb.kind === 'flat' ? '.' : similar ? ', at a similar pace.' : `; ${faster} is improving faster.`}
      </p>
      <div className="mt-4 space-y-4">
        <Pair label="Yearly average, 2025 (lower is cleaner)" tip={unitHelp(p)} a={av} b={bv} aText={fmtValue(av, p)} bText={fmtValue(bv, p)} />
        <Pair
          label="Getting cleaner, per year"
          tip={GLOSSARY.rainAdjusted}
          a={-pa}
          b={-pb}
          lowerWins={false}
          aText={`${pa < 0 ? '' : '+'}${(-pa).toFixed(1)}`}
          bText={`${pb < 0 ? '' : '+'}${(-pb).toFixed(1)}`}
          unit="%"
        />
        <Pair
          label="Level compared with Jakarta"
          tip={GLOSSARY.vsJakarta}
          a={a.vsJakartaPct['2025'] ?? 100}
          b={b.vsJakartaPct['2025'] ?? 100}
          aText={`${Math.round(a.vsJakartaPct['2025'] ?? 100)}`}
          bText={`${Math.round(b.vsJakartaPct['2025'] ?? 100)}`}
          unit="%"
        />
      </div>
      <p className="ui mt-3 text-[11.5px] text-ink-2">{B} is drawn dashed on the map and striped or dashed on every chart.</p>
    </div>
  )
}

/* ---------- panel ---------- */

export function VerdictPanel({ data, onMethod }: { data: Dataset; onMethod: () => void }) {
  const s = useExplorer()
  const p = data.meta.pollutants.find((x) => x.id === s.pollutant) ?? data.meta.pollutants[0]
  const sum = data.summary[s.pollutant][s.area]
  const v = verdictFor(sum)
  const st = VERDICT_STYLE[v.kind]
  const conf = confidence(sum.rainAdjustedPValue)
  const { rank, of } = rankOf(data.summary, s.pollutant, s.area)
  const VIcon = v.kind === 'flat' ? Equal : v.kind.includes('better') ? TrendingDown : TrendingUp
  const cmp = s.compareArea && s.compareArea !== s.area ? s.compareArea : null
  const vsJ = sum.vsJakartaPct['2025'] ?? 100
  const rain = data.summary.weather.annualRainMm
  const peak = sum.seasonal[sum.peakMonth] ?? 0
  const low = sum.seasonal[sum.lowMonth] ?? 1
  const per = pctPerYearText(sum)

  return (
    <div className="flex flex-col px-5 pb-6 pt-4">
      <div key={`${s.area}-${s.pollutant}`} className="motion-safe:animate-[tour-in_420ms_var(--ease-out-expo)]">
        <p className="ui flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-2">
          <MapPin size={13} /> {p.label}
          <InfoTip label={`Measuring ${p.short}`}>{unitHelp(p)}</InfoTip>
        </p>
        <h2 className="mt-0.5 text-[1.7rem] font-bold leading-tight">{AREA_NAME[s.area]}</h2>
      </div>

      {/* Verdict, in words first */}
      <div
        data-tour="verdict"
        key={`v-${s.area}-${s.pollutant}`}
        className="mt-3 rounded-2xl p-4 motion-safe:animate-[pop-in_520ms_var(--ease-out-expo)]"
        style={{ background: st.bg, boxShadow: `inset 0 0 0 1.5px ${st.ring}` }}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white" style={{ color: st.fg }}>
            <VIcon size={24} strokeWidth={2.4} className="motion-safe:animate-[icon-in_700ms_var(--ease-out-expo)]" />
          </span>
          <div className="min-w-0">
            <p className="ui text-[12px] font-semibold" style={{ color: st.fg }}>
              Is the air getting better?
            </p>
            <p className="ui text-[1.35rem] font-bold leading-tight" style={{ color: st.fg }}>
              {v.label}
            </p>
          </div>
        </div>
        <p className="ui mt-3 text-[15px] font-semibold leading-snug text-ink">
          {v.kind === 'flat' ? 'No steady rise or fall since 2019' : `${per[0].toUpperCase() + per.slice(1)} since 2019`}
        </p>
        <div className="ui mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            How sure:
            <b className="text-ink">
              <ConfidenceMeter level={conf.level} word={conf.word} color={st.fg} />
            </b>
            <InfoTip label="How sure we can be">{`${GLOSSARY.confidence} Here: ${fmtP(sum.rainAdjustedPValue)}.`}</InfoTip>
          </span>
          <span className="inline-flex items-center gap-1">
            Effect of rain removed
            <InfoTip label="Rain-adjusted">{`${GLOSSARY.rainAdjusted} In raw units: ${fmtSigned(sum.rainAdjustedSlopePerYear, p.decimals + 1)}${unitText(p)} a year.`}</InfoTip>
          </span>
        </div>
      </div>

      {/* Rank */}
      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <p className="ui flex items-center gap-1.5 text-[13px] font-semibold">
            <Medal size={14} className="text-ink-2" /> {rank === 1 ? 'Cleanest' : `${ordinal(rank)} cleanest`} of {of} places
            <InfoTip label="Ranking">{GLOSSARY.rank}</InfoTip>
          </p>
          <p className="ui text-[12px] text-ink-2">in 2025</p>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {Array.from({ length: of }, (_, i) => (
            <span key={i} className="h-2 flex-1 rounded-full transition-colors duration-500" style={{ background: i + 1 === rank ? colorFor(s.area, s.area) : '#e6e8ec' }} />
          ))}
        </div>
        <div className="ui mt-1 flex justify-between text-[11px] text-ink-3">
          <span>cleanest air</span>
          <span>dirtiest air</span>
        </div>
      </div>

      {cmp && <HeadToHead p={p} a={sum} b={data.summary[s.pollutant][cmp]} />}

      {/* Year bars */}
      <div className="mt-5" data-tour="years">
        <p className="ui mb-2 text-[13px] font-semibold">
          Every year's average <span className="font-normal text-ink-2">· click one to map it</span>
        </p>
        <YearBars data={data} area={s.area} p={p} />
      </div>

      {/* Facts, in words */}
      <div className="mt-2 divide-y divide-rule">
        <Row
          icon={Scale}
          label="Compared with Jakarta"
          tip={GLOSSARY.vsJakarta}
          note={s.area === 'jakarta' ? 'Jakarta is the yardstick' : `${vsJ < 100 ? `${Math.round(100 - vsJ)}% cleaner` : `${Math.round(vsJ - 100)}% dirtier`} than Jakarta in 2025 (${Math.round(sum.vsJakartaPct['2019'] ?? 0)}% of it in 2019)`}
        >
          {s.area === 'jakarta' ? '100%' : <Num value={vsJ} suffix="%" />}
        </Row>
        <Row
          icon={TrendingDown}
          label="Change, 2019 → 2025"
          tip={GLOSSARY.rawChange}
          note={s.pollutant === 'co' ? 'Before removing rain' : `${sum.changePct < 0 ? 'Looks better than it is' : 'Despite'}: 2025 was much wetter (${rain['2025'].toLocaleString()} mm of rain vs ${rain['2019'].toLocaleString()} mm)`}
        >
          <Num value={sum.changePct} signed suffix="%" />
        </Row>
        <Row icon={CalendarRange} label="Worst month" note={`${(peak / low).toFixed(1)}× more than in ${monthName(sum.lowMonth)}, the cleanest`}>
          {monthName(sum.peakMonth).slice(0, 3)}
        </Row>
        <Row icon={Building2} label="Land built up" tip={GLOSSARY.builtup} note={`${sum.builtupChangePct >= 0 ? 'Up' : 'Down'} ${Math.abs(sum.builtupChangePct).toFixed(1)} points since 2019`}>
          <Num value={100 * sum.builtup['2025']} suffix="%" />
        </Row>
        {s.area !== 'jakarta' && (
          <Row icon={Link2} label="Rises and falls with Jakarta" tip={GLOSSARY.together} note={`Month-to-month match: ${sum.corrWithJakarta.toFixed(2)} out of 1`}>
            {togetherWord(sum.corrWithJakarta)}
          </Row>
        )}
      </div>

      <button type="button" onClick={onMethod} className="ui group mt-5 flex items-center justify-between rounded-xl px-4 py-3 text-left text-[13px] font-semibold ring-1 ring-rule transition-colors hover:bg-haze">
        <span>
          How these numbers were measured
          <span className="block text-[12px] font-normal text-ink-2">Sources, method and what this can't tell you</span>
        </span>
        <ArrowRight size={16} className="text-ink-2 transition-transform duration-300 group-hover:translate-x-1" />
      </button>
    </div>
  )
}
