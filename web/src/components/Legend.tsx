import { fmtValue } from '../lib/format'
import type { Meta, Pollutant } from '../types/data'
import { useExtras } from '../lib/extras'
import { useExplorer, type LayerMode } from '../store'

interface Props {
  pollutant: Pollutant
  layer: LayerMode
  meta: Meta
  diffPair?: string
  compact?: boolean
}

function Ramp({ colors }: { colors: string[] }) {
  return (
    <div
      className="h-3 w-full rounded-[3px] ring-1 ring-ink/10"
      style={{ background: `linear-gradient(90deg, ${colors.join(', ')})` }}
    />
  )
}

export function Legend({ pollutant: p, layer, meta, diffPair, compact }: Props) {
  const extras = useExtras()
  const hotspots = useExplorer((st) => st.hotspots)
  if (layer === 'trend') {
    const t = extras?.trend?.[p.id]
    const h = extras?.hotspot
    if (!t || !h) return <p className="ui text-sm text-ink-2">Loading the trend map…</p>
    if (hotspots)
      return (
        <div className="ui text-sm">
          <p className="mb-2 font-semibold text-ink">Clusters of change in {p.short} (Getis-Ord Gi*)</p>
          <div className="grid grid-cols-6 gap-0.5">
            {[...h.cold].reverse().concat(h.hot).map((c) => (
              <span key={c} className="h-3 first:rounded-l-[3px] last:rounded-r-[3px]" style={{ background: c }} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-ink-2">
            <span>Improving cluster</span>
            <span>Worsening cluster</span>
          </div>
          <p className="mt-1 text-xs text-ink-2">Darker = more certain (99, 95, 90 %). Blank = no cluster.</p>
        </div>
      )
    return (
      <div className="ui text-sm">
        <p className="mb-2 font-semibold text-ink">Trend in {p.short} per year, 2019–2025</p>
        <Ramp colors={t.colormap} />
        <div className="mt-1 flex justify-between text-xs text-ink-2 tnum">
          <span>−{t.limit}% cleaner</span>
          <span>no trend</span>
          <span>+{t.limit}% dirtier</span>
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-2">
          <span className="inline-block h-2.5 w-5 rounded-[2px] opacity-35" style={{ background: t.colormap[2] }} />
          Faded: not statistically significant (p ≥ {t.sigP})
        </p>
      </div>
    )
  }
  if (layer === 'builtup') {
    const [a, b] = meta.builtup.years
    return (
      <div className="ui text-sm">
        <p className="mb-2 font-semibold text-ink">Built-up land</p>
        <ul className="space-y-1.5 text-ink-2">
          <li className="flex items-center gap-2">
            <span className="size-3.5 rounded-[3px]" style={{ background: meta.builtup.color, opacity: 0.55 }} />
            Built up in {a}
          </li>
          <li className="flex items-center gap-2">
            <span className="size-3.5 rounded-[3px]" style={{ background: meta.builtup.newColor }} />
            New since {a} (built up in {b})
          </li>
        </ul>
        {!compact && <p className="mt-2 text-xs text-ink-3">{meta.builtup.source}, more than half of the year labelled "built".</p>}
      </div>
    )
  }

  if (layer === 'change') {
    const [a, b] = (diffPair ?? '2019-2025').split('-')
    const lim = fmtValue(p.diffLimit, p)
    return (
      <div className="ui text-sm">
        <p className="mb-2 font-semibold text-ink">
          Change in {p.short}, {a} to {b}
        </p>
        <Ramp colors={p.diffColormap} />
        <div className="mt-1 flex justify-between text-xs text-ink-2 tnum">
          <span>−{lim} cleaner</span>
          <span>no change</span>
          <span>+{lim} dirtier</span>
        </div>
        {!compact && <p className="mt-1.5 text-xs text-ink-3">{p.unit}</p>}
      </div>
    )
  }

  return (
    <div className="ui text-sm">
      <p className="mb-2 font-semibold text-ink">
        {p.label} <span className="font-normal text-ink-2">({p.short}), yearly average</span>
      </p>
      <Ramp colors={p.colormap} />
      <div className="mt-1 flex justify-between text-xs text-ink-2 tnum">
        <span>≤ {fmtValue(p.min, p)}</span>
        <span>{p.unit}</span>
        <span>≥ {fmtValue(p.max, p)}</span>
      </div>
      {!compact && <p className="mt-1.5 text-xs text-ink-3">Same scale for every year, so equal colours mean equal values.</p>}
    </div>
  )
}
