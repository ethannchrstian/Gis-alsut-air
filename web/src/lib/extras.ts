import { useEffect, useState } from 'react'
import type { AreaId, PollutantId } from '../types/data'

/** Shapes of public/data/extras/extras.json (written by analysis/spatial_extras.py). */
export interface TrendMeta {
  limit: number
  colormap: string[]
  sigP: number
  minMonths: number
}
export interface TrendArea {
  pct?: number
  sigDown?: number
  sigUp?: number
  cold?: number
  hot?: number
}
export interface WindSector {
  dir: string
  days: number
  share: number
  anomPct: number | null
  ci: number | null
  dry: number
}
export interface WindSpeed {
  label: string
  days: number
  anomPct: number | null
  ci: number | null
}
export interface WindArea {
  days: number
  calmDays: number
  sectors: WindSector[]
  speeds: WindSpeed[]
}
export interface Extras {
  trend?: Partial<Record<PollutantId, TrendMeta>>
  trendAreas?: Partial<Record<PollutantId, Partial<Record<AreaId, TrendArea>>>>
  hotspot?: { hot: string[]; cold: string[]; bins: number[]; radiusPixels: number }
  wind?: Partial<Record<PollutantId, Partial<Record<AreaId, WindArea>>>>
  jakartaBearing?: Partial<Record<AreaId, number>>
  windMeta?: { overpassUtc: number; calm: number; source: string; minValid: number }
}

const BASE = `${import.meta.env.BASE_URL}data/extras`
let cache: Promise<Extras> | null = null
let loaded: Extras | null = null

/** Optional data: loads after the dashboard, and a missing file just hides the extras. */
export function useExtras(): Extras | null {
  const [x, setX] = useState<Extras | null>(loaded)
  useEffect(() => {
    if (loaded) return
    cache ??= fetch(`${BASE}/extras.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Extras>) : {}))
      .catch(() => ({}))
    let alive = true
    cache.then((d) => {
      loaded = d
      if (alive) setX(d)
    })
    return () => {
      alive = false
    }
  }, [])
  return x
}

export function extrasUrl(file: string) {
  return `${BASE}/${file}.png`
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const COMPASS_WORD: Record<string, string> = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' }
export function compass(deg: number) {
  return COMPASS[Math.round(deg / 45) % 8]
}
export function compassWord(dir: string) {
  return COMPASS_WORD[dir] ?? dir
}
