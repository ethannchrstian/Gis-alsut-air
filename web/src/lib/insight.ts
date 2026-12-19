import { useEffect, useRef, useState } from 'react'
import { AREA_ORDER } from './areas'
import { prefersReducedMotion } from './format'
import type { AreaId, AreaSummary, PollutantId, Summary } from '../types/data'

export type VerdictKind = 'better' | 'likely-better' | 'flat' | 'likely-worse' | 'worse'

export interface Verdict {
  kind: VerdictKind
  label: string
  sentence: string
}

/** Plain-language verdict from the rain-adjusted trend: the evidence decides the wording, not the sign alone. */
export function verdictFor(s: AreaSummary): Verdict {
  const p = s.rainAdjustedPValue
  const down = s.rainAdjustedSlopePerYear < 0
  if (p < 0.05) return down ? { kind: 'better', label: 'Improving', sentence: 'Strong evidence the air is getting cleaner.' } : { kind: 'worse', label: 'Getting worse', sentence: 'Strong evidence the air is getting dirtier.' }
  if (p < 0.1)
    return down
      ? { kind: 'likely-better', label: 'Probably improving', sentence: 'The trend points cleaner, but seven years is not enough to be certain.' }
      : { kind: 'likely-worse', label: 'Probably worse', sentence: 'The trend points dirtier, but seven years is not enough to be certain.' }
  return { kind: 'flat', label: 'No clear change', sentence: 'Year-to-year swings are bigger than any trend.' }
}

export const VERDICT_STYLE: Record<VerdictKind, { fg: string; bg: string; ring: string }> = {
  better: { fg: '#0a6b5f', bg: '#e3f4f1', ring: '#0b9b8a' },
  'likely-better': { fg: '#0a6b5f', bg: '#eef8f6', ring: '#7cc9bd' },
  flat: { fg: '#4e5463', bg: '#f1f2f4', ring: '#c5c9d1' },
  'likely-worse': { fg: '#9c3410', bg: '#fdf0e9', ring: '#f2a57f' },
  worse: { fg: '#9c3410', bg: '#fbe4d8', ring: '#d9480f' },
}

/** 1 = cleanest place in that year. */
export function rankOf(summary: Summary, pollutant: PollutantId, area: AreaId, year = '2025') {
  const vals = AREA_ORDER.map((id) => [id, summary[pollutant][id]?.annual[year]] as const).filter((x): x is readonly [AreaId, number] => x[1] != null)
  vals.sort((a, b) => a[1] - b[1])
  return { rank: vals.findIndex(([id]) => id === area) + 1, of: vals.length }
}

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

/** Animate a number towards its new value (ease-out-quart). Instant under reduced motion. */
export function useCountUp(value: number, duration = 700) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (prefersReducedMotion() || !Number.isFinite(value)) {
      setShown(value)
      from.current = value
      return
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration)
      const e = 1 - Math.pow(1 - k, 4)
      setShown(a + (value - a) * e)
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      from.current = value
    }
  }, [value, duration])
  return shown
}

/** Element size via ResizeObserver. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setSize({ width: Math.round(e.contentRect.width), height: Math.round(e.contentRect.height) }))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}
