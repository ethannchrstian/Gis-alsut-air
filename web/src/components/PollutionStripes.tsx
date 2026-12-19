import { useMemo, useState } from 'react'
import { fmtDate, fmtValue, sampleColormap } from '../lib/format'
import type { MonthPoint, Pollutant } from '../types/data'

interface Props {
  points: MonthPoint[]
  pollutant: Pollutant
  height?: number | string
  showYears?: boolean
  animate?: boolean
  label: string
}

/**
 * One vertical stripe per month, coloured on the pollutant's fixed map scale.
 * Seasonal waves and the 2020 dip read at a glance; months without enough clear-sky data are pale grey.
 */
export function PollutionStripes({ points, pollutant, height = 220, showYears = true, animate = true, label }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const n = points.length
  // The stripes use the series' own range (not the map scale), so the monthly rhythm is readable.
  const [lo, hi] = useMemo(() => {
    const v = points.map((p) => p.mean).filter((x): x is number => x != null)
    return [Math.min(...v), Math.max(...v)]
  }, [points])
  const colors = useMemo(
    () => points.map((p) => (p.mean == null ? null : sampleColormap(pollutant.colormap, (p.mean - lo) / (hi - lo)))),
    [points, pollutant, lo, hi],
  )
  const years = [...new Set(points.map((p) => p.date.slice(0, 4)))]
  const h = hover != null ? points[hover] : null

  return (
    <figure className="relative w-full select-none" aria-label={label}>
      <div className="relative" style={{ height }} onPointerLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${n} 1`}
          preserveAspectRatio="none"
          className="block h-full w-full"
          role="img"
          aria-label={label}
        >
          {points.map((p, i) => (
            <rect
              key={p.date}
              x={i}
              y={0}
              width={1.02}
              height={1}
              fill={colors[i] ?? '#eceef1'}
              style={
                animate
                  ? {
                      animation: `stripe-in 700ms cubic-bezier(0.16,1,0.3,1) backwards`,
                      animationDelay: `${120 + i * 9}ms`,
                    }
                  : undefined
              }
              onPointerEnter={() => setHover(i)}
            />
          ))}
        </svg>
        {h && hover != null && (
          <div
            className="pointer-events-none absolute top-full z-[var(--z-tooltip)] mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 ui text-sm text-white shadow-lg"
            style={{ left: `${((hover + 0.5) / n) * 100}%` }}
            role="status"
          >
            <span className="font-semibold">{fmtDate(h.date)}</span>{' '}
            <span className="tnum">
              {h.mean == null ? 'too cloudy to measure' : `${fmtValue(h.mean, pollutant)} ${pollutant.unit}`}
            </span>
          </div>
        )}
        {hover != null && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 border-x-2 border-white"
            style={{ left: `${(hover / n) * 100}%`, width: `${100 / n}%` }}
          />
        )}
      </div>
      {showYears && (
        <div className="ui mx-auto flex max-w-[1400px] items-center justify-end gap-2 px-5 pt-2 text-[11px] text-ink-2 tnum lg:px-10">
          <span>{fmtValue(lo, pollutant)}</span>
          <span className="h-2 w-24 rounded-sm" style={{ background: `linear-gradient(90deg, ${pollutant.colormap.join(', ')})` }} />
          <span>{fmtValue(hi, pollutant)} {pollutant.unit}</span>
          <span className="ml-3 size-2.5 rounded-sm bg-[#eceef1] ring-1 ring-ink/10" />
          <span>too cloudy to measure</span>
        </div>
      )}
      {showYears && (
        <div className="ui mt-2 grid text-xs font-medium text-ink-2 tnum" style={{ gridTemplateColumns: `repeat(${years.length}, 1fr)` }}>
          {years.map((y) => (
            <span key={y} className="border-l border-ink/25 pl-1.5">
              {y}
            </span>
          ))}
        </div>
      )}
      <style>{`@keyframes stripe-in { from { opacity: 0 } to { opacity: 1 } }`}</style>
    </figure>
  )
}
