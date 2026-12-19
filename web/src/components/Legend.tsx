import { fmtValue } from '../lib/format'
import type { Meta, Pollutant } from '../types/data'
import type { LayerMode } from '../store'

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
