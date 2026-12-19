import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'

// Mirrors the data contract in ROADMAP.md. Produced by analysis/build_web_data.py.

export type PollutantId = 'no2' | 'aod' | 'co'
export type AreaType = 'study' | 'township' | 'urban' | 'rural'
export type AreaId =
  | 'alam_sutera'
  | 'bsd_city'
  | 'gading_serpong'
  | 'lippo_karawaci'
  | 'bintaro_jaya'
  | 'jakarta'
  | 'tangerang_city'
  | 'rural_lebak'

export interface AreaProps {
  id: AreaId | 'alam_sutera_10km'
  name: string
  type: AreaType
  areaKm2: number
  label?: [number, number]
  buffer?: string
}

export type AoiCollection = FeatureCollection<Polygon | MultiPolygon, AreaProps>

export interface Pollutant {
  id: PollutantId
  label: string
  short: string
  unit: string
  source: string
  description: string
  decimals: number
  min: number
  max: number
  colormap: string[]
  diffLimit: number
  diffColormap: string[]
  minValidObs: number
}

export interface Meta {
  years: number[]
  flaggedYears: Record<string, string>
  bounds: [[number, number], [number, number]]
  diffPairs: [number, number][]
  builtup: { color: string; newColor: string; years: number[]; source: string }
  pollutants: Pollutant[]
  ghsl: Record<AreaId, Record<string, number>>
  generated: string
}

export interface MonthPoint {
  date: string // YYYY-MM
  mean: number | null
  validObs: number | null
}

export type Timeseries = Record<PollutantId, Record<AreaId, MonthPoint[]>>

export interface AreaSummary {
  changePct: number
  senSlopePerYear: number
  trendPValue: number
  trend: 'increasing' | 'decreasing' | 'no significant trend'
  peakMonth: string
  lowMonth: string
  builtupChangePct: number
  builtup: Record<string, number>
  annual: Record<string, number | null>
  seasonal: Record<string, number | null>
  vsJakartaPct: Record<string, number | null>
  corrWithJakarta: number
  validMonths: number
  rainAdjustedSlopePerYear: number
  rainAdjustedPValue: number
  rainEffectPer100mm: number
  rainEffectPValue: number
}

export interface CrossTownship {
  pearsonR: number
  pValue: number
  n: number
  points: { id: AreaId; builtupChangePct: number; senSlopePerYear: number }[]
}

export interface Correlation {
  pearsonR: number
  pValue: number
  n: number
}

export type Summary = Record<PollutantId, Record<AreaId, AreaSummary>> & {
  crossTownship: Record<PollutantId, CrossTownship>
  weather: { annualRainMm: Record<string, number> } & Record<string, Correlation | Record<string, number>>
}

export interface WeatherPoint {
  date: string
  precipMm: number
  u: number
  v: number
}

export type Weather = Partial<Record<AreaId, WeatherPoint[]>>

export interface Dataset {
  aoi: AoiCollection
  meta: Meta
  timeseries: Timeseries
  summary: Summary
  weather: Weather
  focus: Feature
}
