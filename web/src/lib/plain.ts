import type { AreaSummary, Pollutant } from '../types/data'

/** Plain-language translations of the statistics, so nobody needs to know what a p-value is. */

export type Confidence = { level: 0 | 1 | 2 | 3; word: string }

export function confidence(p: number): Confidence {
  if (p < 0.05) return { level: 3, word: 'High' }
  if (p < 0.1) return { level: 2, word: 'Moderate' }
  if (p < 0.25) return { level: 1, word: 'Low' }
  return { level: 0, word: 'Very low' }
}

export function linkWord(r: number) {
  const a = Math.abs(r)
  if (a < 0.3) return 'No real link'
  if (a < 0.6) return 'A weak link'
  return 'A strong link'
}

export function togetherWord(r: number) {
  if (r >= 0.7) return 'Strongly'
  if (r >= 0.4) return 'Somewhat'
  return 'Barely'
}

/** Rain-adjusted trend as a percentage of the place's typical level (2020 left out). */
export function pctPerYear(s: AreaSummary) {
  const vals = Object.entries(s.annual)
    .filter(([y, v]) => y !== '2020' && v != null)
    .map(([, v]) => v as number)
  const mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1)
  return (100 * s.rainAdjustedSlopePerYear) / (mean || 1)
}

export function pctPerYearText(s: AreaSummary) {
  const v = pctPerYear(s)
  const r = Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v)).toString()
  if (Math.abs(v) < 0.5) return 'about the same each year'
  return `about ${r}% ${v < 0 ? 'less' : 'more'} each year`
}

export function moreLess(a: number, b: number) {
  // How much more/less b is than a, in plain words
  const d = (100 * (b - a)) / a
  const n = Math.round(Math.abs(d))
  if (n < 2) return 'about the same as'
  return `${n}% ${d < 0 ? 'less' : 'more'} than`
}

/** One-sentence explanations behind the ⓘ buttons. */
export const GLOSSARY = {
  rainAdjusted:
    'Rain washes pollution out of the air, so wet years look cleaner than they really are. "Rain-adjusted" removes that effect, leaving the change caused by people and the economy.',
  confidence:
    'How sure we can be that the trend is real and not chance. It comes from a statistical test (the p-value): p = 0.07 means a trend this size would appear by luck about 7% of the time. Seven years of data limits how sure anyone can be.',
  vsJakarta: 'This place’s yearly average divided by Jakarta’s. Below 100% means cleaner air than Jakarta; above means dirtier.',
  together:
    'Whether this place’s pollution rises and falls in the same months as Jakarta’s (a correlation, from 0 = unrelated to 1 = in lockstep). A strong match means the pollution is regional, not local.',
  builtup: 'Share of the land covered by buildings, roads and paving, from Google’s Dynamic World satellite land-cover maps (10 m detail).',
  rank: 'All eight places ordered by their 2025 yearly average, from the cleanest air to the dirtiest.',
  link: 'Whether townships that built more since 2019 also had worse pollution trends. "No real link" means construction doesn’t explain the differences between them.',
  rawChange: 'The plain difference between the 2019 and 2025 yearly averages, before removing the effect of rain. Weather can make it look better or worse than the real trend.',
}

export function unitHelp(p: Pollutant) {
  if (p.id === 'no2')
    return 'µmol/m² (micromoles per square metre) is the amount of NO₂ in the whole column of air above each square metre of ground, as the satellite sees it. Higher means more polluted; compare places and years with each other rather than with health limits.'
  if (p.id === 'aod')
    return 'Aerosol optical depth has no unit: it measures how much haze, smoke and dust dim the sunlight. Around 0.1 is clear air; above 0.5 is very hazy.'
  return 'mmol/m² (millimoles per square metre) is the amount of carbon monoxide in the column of air above each square metre. Higher means more pollution from burning.'
}

export const VERDICT_PHRASE: Record<string, string> = {
  better: 'getting cleaner',
  'likely-better': 'probably getting cleaner',
  flat: 'not clearly changing',
  'likely-worse': 'probably getting worse',
  worse: 'getting worse',
}
