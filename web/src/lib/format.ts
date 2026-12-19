import type { Pollutant } from '../types/data'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const MONTH_SHORT = MONTHS.map((m) => m.slice(0, 3))

export function monthName(mm: string | number) {
  return MONTHS[Number(mm) - 1]
}

export function fmtDate(yyyymm: string) {
  const [y, m] = yyyymm.split('-')
  return `${MONTHS[Number(m) - 1]} ${y}`
}

export function fmtValue(v: number | null | undefined, p: Pick<Pollutant, 'decimals'>, extra = 0) {
  if (v == null || Number.isNaN(v)) return 'no data'
  return v.toLocaleString('en-US', { minimumFractionDigits: p.decimals + extra, maximumFractionDigits: p.decimals + extra })
}

export function fmtSigned(v: number, digits = 1) {
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  if (Number(s) === 0) return s
  return `${v < 0 ? '−' : '+'}${s}`
}

export function fmtPct(v: number | null | undefined, digits = 0) {
  if (v == null) return 'no data'
  return `${fmtSigned(v, digits)}%`
}

export function fmtP(p: number) {
  if (p < 0.001) return 'p < 0.001'
  return `p = ${p.toFixed(p < 0.01 ? 3 : 2)}`
}

/** Plain-language strength of evidence for a p-value. */
export function evidence(p: number) {
  if (p < 0.01) return 'strong evidence'
  if (p < 0.05) return 'clear evidence'
  if (p < 0.1) return 'weak evidence'
  return 'no clear evidence'
}

/** Sample a colormap (array of hex stops) at t in [0, 1]. */
export function sampleColormap(stops: string[], t: number) {
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(x))
  const f = x - i
  const a = hexToRgb(stops[i])
  const b = hexToRgb(stops[i + 1])
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)}, ${Math.round(a[1] + (b[1] - a[1]) * f)}, ${Math.round(a[2] + (b[2] - a[2]) * f)})`
}

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** ' µmol/m²' style suffix; dimensionless measures (AOD) get none. */
export function unitText(p: { unit: string }) {
  return p.unit === 'unitless' || p.unit === '' ? '' : ` ${p.unit}`
}
