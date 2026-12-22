import { create } from 'zustand'
import { AREA_ORDER, POLLUTANT_ORDER } from './lib/areas'
import { FEATURES } from './features'
import type { AreaId, PollutantId } from './types/data'

export type LayerMode = 'annual' | 'change' | 'trend' | 'builtup'
export type InsightTab = 'trend' | 'season' | 'compare' | 'building' | 'wind'
export type SheetSize = 'closed' | 'peek' | 'half' | 'full'

/** A camera move requested by the tour (or anything else that isn't a place selection). */
export interface ViewRequest {
  bounds: [[number, number], [number, number]]
  id: number
}

export interface ExplorerState {
  pollutant: PollutantId
  year: number
  area: AreaId
  layer: LayerMode
  diffPair: string // "2019-2025"
  compare: boolean
  leftYear: number
  rightYear: number
  opacity: number
  playing: boolean
  tab: InsightTab
  sheet: SheetSize
  compareArea: AreaId | null
  /** Pixels of map hidden under the docked chart sheet (not in the URL) */
  insetBottom: number
  veil: boolean
  /** Trend layer: show Getis-Ord Gi* clusters instead of the per-pixel trend */
  hotspots: boolean
  buffer: boolean
  viewRequest: ViewRequest | null
  set: (patch: Partial<Omit<ExplorerState, 'set'>>) => void
}

const YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025]
const LAYERS: LayerMode[] = ['annual', 'change', ...(FEATURES.trendMap ? (['trend'] as const) : []), 'builtup']
const TABS: InsightTab[] = ['trend', 'season', 'compare', 'building', ...(FEATURES.wind ? (['wind'] as const) : [])]

function fromUrl(): Partial<ExplorerState> {
  if (typeof window === 'undefined') return {}
  const q = new URLSearchParams(window.location.search)
  const out: Partial<ExplorerState> = {}
  const p = q.get('p') as PollutantId | null
  if (p && POLLUTANT_ORDER.includes(p)) out.pollutant = p
  const y = Number(q.get('y'))
  if (YEARS.includes(y)) out.year = y
  const a = q.get('a') as AreaId | null
  if (a && AREA_ORDER.includes(a)) out.area = a
  const l = q.get('l') as LayerMode | null
  if (l && LAYERS.includes(l)) out.layer = l
  const d = q.get('d')
  if (d && /^\d{4}-\d{4}$/.test(d)) {
    const [a, b] = d.split('-').map(Number)
    if (YEARS.includes(a) && YEARS.includes(b) && a < b) out.diffPair = d
  }
  if (q.get('c') === '1') out.compare = true
  if (q.get('hs') === '1') out.hotspots = true
  const t = q.get('t') as InsightTab | null
  if (t && TABS.includes(t)) out.tab = t
  const vs = q.get('vs') as AreaId | null
  if (vs && AREA_ORDER.includes(vs)) out.compareArea = vs
  const cl = Number(q.get('cl'))
  const cr = Number(q.get('cr'))
  if (YEARS.includes(cl)) out.leftYear = cl
  if (YEARS.includes(cr)) out.rightYear = cr
  return out
}

export const useExplorer = create<ExplorerState>((set) => ({
  pollutant: 'no2',
  year: 2019,
  area: 'alam_sutera',
  layer: 'annual',
  diffPair: '2019-2025',
  compare: false,
  leftYear: 2019,
  rightYear: 2025,
  opacity: 0.78,
  playing: false,
  tab: 'trend',
  sheet: 'half',
  compareArea: null,
  insetBottom: 0,
  veil: true,
  hotspots: false,
  buffer: false,
  viewRequest: null,
  ...fromUrl(),
  set: (patch) => set(patch),
}))

/** Keep the URL in sync so any view can be shared. Only written once the explorer has been used. */
let viewId = 0
export function requestView(bounds: ViewRequest['bounds']) {
  useExplorer.getState().set({ viewRequest: { bounds, id: ++viewId } })
}

let urlSyncStarted = false
export function startUrlSync() {
  if (urlSyncStarted) return
  urlSyncStarted = true
  useExplorer.subscribe((s) => {
    const q = new URLSearchParams()
    q.set('p', s.pollutant)
    q.set('y', String(s.year))
    q.set('a', s.area)
    q.set('l', s.layer)
    if (s.layer === 'change') q.set('d', s.diffPair)
    if (s.layer === 'trend' && s.hotspots) q.set('hs', '1')
    q.set('t', s.tab)
    if (s.compareArea) q.set('vs', s.compareArea)
    if (s.compare) {
      q.set('c', '1')
      q.set('cl', String(s.leftYear))
      q.set('cr', String(s.rightYear))
    }
    const url = `${window.location.pathname}?${q.toString()}`
    window.history.replaceState(null, '', url)
  })
}

export function hasExplorerParams() {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('p')
}
