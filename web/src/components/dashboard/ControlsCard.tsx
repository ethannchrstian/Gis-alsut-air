import { ChevronDown, Columns2, Layers, MapPin, MousePointerClick, SlidersHorizontal, Wind } from 'lucide-react'
import { useState } from 'react'
import { FEATURES } from '../../features'
import { useExtras } from '../../lib/extras'
import { AREA_NAME } from '../../lib/areas'
import { areaOptions, pollutantOptions } from '../../lib/options'
import { useExplorer, type LayerMode } from '../../store'
import type { AreaId, Dataset, PollutantId } from '../../types/data'
import { Legend } from '../Legend'
import { Field, Segmented, Select, Slider, Switch } from '../ui'

/** Floating control card over the map: what, where, which layer, plus the legend. */
export function ControlsCard({ data }: { data: Dataset }) {
  const s = useExplorer()
  const { meta } = data
  const p = meta.pollutants.find((x) => x.id === s.pollutant) ?? meta.pollutants[0]
  const years = meta.years
  const [more, setMore] = useState(false)
  const extras = useExtras()

  return (
    <div className="flex flex-col gap-4">
      <div data-tour="place">
        <Field label={<><MapPin size={14} className="text-ink-2" /> Place</>}>
          <Select<AreaId> label="Place" value={s.area} onChange={(v) => s.set({ area: v })} options={areaOptions()} />
        </Field>
      </div>

      <div data-tour="pollutant">
        <Field label={<><Wind size={14} className="text-ink-2" /> Measure</>}>
          <Segmented<PollutantId> label="Pollutant" value={s.pollutant} onChange={(v) => s.set({ pollutant: v })} options={pollutantOptions(data)} />
          <p className="ui text-[12px] leading-snug text-ink-3">
            {p.label} · {p.source}
          </p>
        </Field>
      </div>

      <div data-tour="layer">
        <Field label={<><Layers size={14} className="text-ink-2" /> Map shows</>}>
          <Segmented<LayerMode>
            label="Map layer"
            value={s.layer}
            onChange={(v) => s.set({ layer: v, playing: false, compare: v === 'annual' ? s.compare : false })}
            options={[
              { value: 'annual', label: 'Yearly' },
              { value: 'change', label: 'Change' },
              ...(FEATURES.trendMap ? [{ value: 'trend' as const, label: 'Trend' }] : []),
              { value: 'builtup', label: 'Built' },
            ]}
          />
        </Field>
      </div>

      {s.layer === 'change' && (() => {
        const [from, to] = s.diffPair.split('-').map(Number)
        const setPair = (a: number, b: number) => {
          if (a >= b) b = years.find((y) => y > a) ?? years[years.length - 1]
          s.set({ diffPair: `${a}-${b}` })
        }
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <label className="ui block text-[12px] font-semibold text-ink-2">
                From
                <div className="mt-1">
                  <Select label="Change from year" value={String(from)} onChange={(v) => setPair(Number(v), to)} options={years.slice(0, -1).map((y) => ({ value: String(y), label: String(y) }))} />
                </div>
              </label>
              <span className="ui pb-2.5 text-ink-2" aria-hidden>
                →
              </span>
              <label className="ui block text-[12px] font-semibold text-ink-2">
                To
                <div className="mt-1">
                  <Select label="Change to year" value={String(to)} onChange={(v) => setPair(from, Number(v))} options={years.filter((y) => y > from).map((y) => ({ value: String(y), label: String(y) }))} />
                </div>
              </label>
            </div>
            {(from === 2020 || to === 2020) && <p className="ui text-[12px] leading-snug text-ink-2">2020 was the pandemic year, with unusually little traffic.</p>}
          </div>
        )
      })()}

      {s.layer === 'trend' && (() => {
        const t = extras?.trendAreas?.[s.pollutant]?.[s.area]
        const pc = (x?: number) => `${Math.round((x ?? 0) * 100)}%`
        return (
          <div className="space-y-2.5">
            <Switch checked={s.hotspots} onChange={(v) => s.set({ hotspots: v })} label="Show hotspot clusters (Gi*)" />
            <p className="ui text-[12px] leading-snug text-ink-2">
              {s.hotspots
                ? 'Groups of neighbouring squares that changed the same way, more than chance would give.'
                : 'Each square’s own trend, seasons removed, 2020 left out. Faded squares could be noise.'}
            </p>
            {t && (
              <p className="ui rounded-lg bg-haze px-3 py-2 text-[12.5px] leading-snug text-ink">
                <b>{AREA_NAME[s.area]}:</b>{' '}
                {s.hotspots
                  ? `${pc(t.cold)} of the area is in an improving cluster, ${pc(t.hot)} in a worsening one.`
                  : `${pc(t.sigDown)} of squares got significantly cleaner, ${pc(t.sigUp)} significantly dirtier.`}
              </p>
            )}
          </div>
        )
      })()}

      {s.layer === 'annual' && (
        <div className="space-y-2.5" data-tour="compare">
          <div className="flex items-center gap-1.5"><Columns2 size={14} className="shrink-0 text-ink-2" /><div className="flex-1"><Switch checked={s.compare} onChange={(v) => s.set({ compare: v, playing: false })} label="Swipe-compare two years" /></div></div>
          {s.compare && (
            <div className="grid grid-cols-2 gap-2">
              <Select label="Left year" value={String(s.leftYear)} onChange={(v) => s.set({ leftYear: Number(v) })} options={years.map((y) => ({ value: String(y), label: `Left ${y}` }))} />
              <Select label="Right year" value={String(s.rightYear)} onChange={(v) => s.set({ rightYear: Number(v) })} options={years.map((y) => ({ value: String(y), label: `Right ${y}` }))} />
            </div>
          )}
        </div>
      )}

      <p className="ui -mt-1 flex items-center gap-1.5 text-[12px] text-ink-2">
        <MousePointerClick size={13} /> Click anywhere on the map to read its value
      </p>

      <div className="border-t border-rule pt-3.5">
        <Legend pollutant={p} layer={s.layer} meta={meta} diffPair={s.diffPair} compact />
      </div>

      <div>
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore((m) => !m)}
          className="ui flex w-full items-center justify-between rounded-lg py-1 text-[13px] font-semibold text-ink-2 hover:text-ink"
        >
          <span className="flex items-center gap-1.5">
            <SlidersHorizontal size={14} /> Map settings
          </span>
          <ChevronDown size={14} className={`transition-transform duration-300 ${more ? 'rotate-180' : ''}`} />
        </button>
        {more && (
          <div className="mt-3 space-y-4">
            <Field label={`Layer opacity: ${Math.round(s.opacity * 100)}%`}>
              <Slider label="Layer opacity" min={0.2} max={1} step={0.05} value={s.opacity} onChange={(v) => s.set({ opacity: v })} valueText={`${Math.round(s.opacity * 100)}%`} />
            </Field>
            <Switch checked={s.veil} onChange={(v) => s.set({ veil: v })} label="Fade areas outside the study region" />
            <Switch checked={s.buffer} onChange={(v) => s.set({ buffer: v })} label="Show the 10 km analysis circle" />
          </div>
        )}
      </div>
    </div>
  )
}
