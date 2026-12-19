import { useEffect, useMemo, useState } from 'react'
import { AREA_NAME } from '../../lib/areas'
import { fmtDate, fmtValue, sampleColormap } from '../../lib/format'
import { useExplorer } from '../../store'
import type { Dataset } from '../../types/data'
import { IconButton } from '../ui'

/**
 * The monthly stripes, used as the time control: one stripe per month for the chosen place and pollutant.
 * Click a year to jump to it; play steps through the years. The selected year is bracketed.
 */
export function Timeline({ data, compact = false }: { data: Dataset; compact?: boolean }) {
  const s = useExplorer()
  const p = data.meta.pollutants.find((x) => x.id === s.pollutant) ?? data.meta.pollutants[0]
  const points = data.timeseries[s.pollutant][s.area]
  const years = data.meta.years
  const [hover, setHover] = useState<number | null>(null)

  const [lo, hi] = useMemo(() => {
    const v = points.map((x) => x.mean).filter((x): x is number => x != null)
    return [Math.min(...v), Math.max(...v)]
  }, [points])

  // Autoplay
  useEffect(() => {
    if (!s.playing) return
    const t = window.setInterval(() => {
      const st = useExplorer.getState()
      st.set({ year: years[(years.indexOf(st.year) + 1) % years.length] })
    }, 1500)
    return () => window.clearInterval(t)
  }, [s.playing, years])

  const active = s.layer === 'annual' && !s.compare
  const highlighted: number[] =
    s.layer === 'change' ? s.diffPair.split('-').map(Number) : s.compare ? [s.leftYear, s.rightYear] : s.layer === 'annual' ? [s.year] : []
  const n = points.length
  const h = hover != null ? points[hover] : null

  return (
    <div data-tour="timeline" className="ui flex items-stretch gap-3 px-3 pb-2.5 pt-1 lg:px-4">
      <div className="flex flex-col items-center justify-center">
        <IconButton
          label={s.playing ? 'Pause' : 'Play through the years'}
          pressed={s.playing}
          onClick={() => s.set({ playing: !s.playing, layer: 'annual', compare: false })}
        >
          {s.playing ? (
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
              <rect x="2.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
              <rect x="8.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
              <path d="M3.5 2.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L4.4 1.7a.6.6 0 0 0-.9.5Z" fill="currentColor" />
            </svg>
          )}
        </IconButton>
      </div>

      <div className="relative min-w-0 flex-1">
        <div className={`mb-1 flex items-baseline justify-between gap-3 text-[12px] text-ink-2 ${compact ? 'hidden' : ''}`}>
          <span className="truncate">
            {h ? (
              <>
                <b className="text-ink">{fmtDate(h.date)}</b>: {h.mean == null ? 'too cloudy to measure' : `${fmtValue(h.mean, p)} ${p.unit}`}
              </>
            ) : (
              <>
                <b className="text-ink">{p.short} every month</b> over {AREA_NAME[s.area]}, darker is more. Click a year.
              </>
            )}
          </span>
          <span className="hidden shrink-0 items-center gap-1.5 sm:flex tnum">
            {fmtValue(lo, p)}
            <span className="h-1.5 w-14 rounded-sm" style={{ background: `linear-gradient(90deg, ${p.colormap.join(',')})` }} />
            {fmtValue(hi, p)}
          </span>
        </div>

        <div className={`relative transition-[height] duration-500 ease-[var(--ease-out-expo)] ${compact ? 'h-6' : 'h-9'}`} onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${n} 1`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-hidden rounded-md" aria-hidden>
            {points.map((pt, i) => (
              <rect
                key={pt.date}
                x={i}
                width={1.03}
                height={1}
                fill={pt.mean == null ? '#eceef1' : sampleColormap(p.colormap, (pt.mean - lo) / (hi - lo))}
                onPointerEnter={() => setHover(i)}
              />
            ))}
          </svg>
          {/* Year buttons over the stripes */}
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${years.length}, 1fr)` }}>
            {years.map((y) => {
              const on = highlighted.includes(y)
              return (
                <button
                  key={y}
                  type="button"
                  aria-label={`Show ${y}`}
                  aria-pressed={on}
                  onClick={() => s.set({ year: y, layer: 'annual', compare: false, playing: false })}
                  onPointerMove={(e) => {
                    const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect()
                    setHover(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n))))
                  }}
                  className={`relative rounded-md transition-shadow duration-200 ${on ? '' : 'hover:shadow-[inset_0_0_0_2px_rgb(255_255_255/0.9)]'}`}
                />
              )
            })}
          </div>
          {/* Selection frames slide between years */}
          {highlighted.map((y, k) => (
            <span
              key={k}
              aria-hidden
              className="pointer-events-none absolute inset-y-0 rounded-md shadow-[inset_0_0_0_2.5px_#14161c,inset_0_0_0_4px_#fff]"
              style={{
                left: `${(100 * years.indexOf(y)) / years.length}%`,
                width: `${100 / years.length}%`,
                transition: 'left 520ms var(--ease-out-expo)',
              }}
            />
          ))}
        </div>

        <div className="mt-1 grid text-[11.5px] tnum" style={{ gridTemplateColumns: `repeat(${years.length}, 1fr)` }}>
          {years.map((y) => (
            <span
              key={y}
              className={`text-center ${highlighted.includes(y) ? 'font-bold text-ink' : 'text-ink-2'} ${String(y) in data.meta.flaggedYears ? 'underline decoration-dotted underline-offset-2' : ''}`}
              title={String(y) in data.meta.flaggedYears ? 'Pandemic year: left out of trends' : undefined}
            >
              {y}
            </span>
          ))}
        </div>
      </div>
      {!active && <span className="sr-only">Timeline shows the selected years; click a year to switch to the yearly map.</span>}
    </div>
  )
}
