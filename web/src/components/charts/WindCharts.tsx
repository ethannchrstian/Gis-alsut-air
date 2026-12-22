import type { EChartsOption } from 'echarts'
import { compass, compassWord, type WindArea } from '../../lib/extras'
import { FONT, INK, INK2, axisBase, tooltipBase } from '../../lib/echarts'
import { fmtSigned } from '../../lib/format'
import type { Pollutant } from '../../types/data'
import { Chart } from './Chart'

const LIMIT = 25 // ± % for the colour scale
const NEG = [42, 100, 199] // cleaner
const POS = [196, 60, 44] // dirtier
const MID = [226, 228, 233]

/** Diverging colour: blue when the air is cleaner than usual, red when dirtier, grey near zero. */
export function anomColor(v: number | null) {
  if (v == null) return '#e6e8ec'
  const t = Math.max(-1, Math.min(1, v / LIMIT))
  const to = t < 0 ? NEG : POS
  const k = Math.abs(t)
  const c = MID.map((m, i) => Math.round(m + (to[i] - m) * k))
  return `rgb(${c.join(',')})`
}

/** Tiny rose for the tab card: petal length = how often, the dirtiest direction drawn solid. */
export function MiniRose({ wind, highlight }: { wind: WindArea; highlight: number }) {
  const max = Math.max(...wind.sectors.map((s) => s.share), 1)
  const R = 12
  const wedge = (i: number, r: number) => {
    const a0 = ((i * 45 - 20 - 90) * Math.PI) / 180
    const a1 = ((i * 45 + 20 - 90) * Math.PI) / 180
    return `M0,0 L${(r * Math.cos(a0)).toFixed(2)},${(r * Math.sin(a0)).toFixed(2)} A${r},${r} 0 0 1 ${(r * Math.cos(a1)).toFixed(2)},${(r * Math.sin(a1)).toFixed(2)} Z`
  }
  return (
    <svg width={28} height={28} viewBox="-14 -14 28 28" aria-hidden className="shrink-0">
      {wind.sectors.map((s, i) => (
        <path key={s.dir} d={wedge(i, Math.max(2, (s.share / max) * R))} fill="currentColor" opacity={i === highlight ? 1 : 0.32} />
      ))}
    </svg>
  )
}

/**
 * Pollution rose: one petal per wind direction. Petal length = how often the wind comes from
 * there (by day, at the satellite's overpass); colour = how much dirtier or cleaner than usual
 * for the month the air was on those days.
 */
export function PollutionRose({ wind, pollutant: p, jakartaBearing, height }: { wind: WindArea; pollutant: Pollutant; jakartaBearing?: number; height: number }) {
  const jk = jakartaBearing != null ? compass(jakartaBearing) : null
  const dirs = wind.sectors.map((s) => s.dir)
  const option: EChartsOption = {
    polar: { radius: ['8%', '76%'], center: ['50%', '52%'] },
    angleAxis: {
      type: 'category',
      data: dirs,
      startAngle: 90 + 22.5,
      clockwise: true,
      boundaryGap: true,
      axisLine: { lineStyle: { color: '#c5c9d1' } },
      axisTick: { show: false },
      splitLine: { show: true, lineStyle: { color: '#eef0f3' } },
      axisLabel: {
        fontFamily: FONT,
        fontSize: 12,
        color: INK2,
        formatter: (d: string) => (d === jk ? `{j|${d}}\n{s|Jakarta}` : d),
        rich: { j: { fontWeight: 700, color: INK, fontFamily: FONT, fontSize: 12 }, s: { color: '#2a64c7', fontFamily: FONT, fontSize: 11, fontWeight: 600 } },
      },
    },
    radiusAxis: {
      type: 'value',
      axisLabel: { show: false },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#eef0f3' } },
    },
    tooltip: {
      ...tooltipBase,
      formatter: (q) => {
        const s = wind.sectors[(q as { dataIndex: number }).dataIndex]
        const a = s.anomPct == null ? 'too few days' : `${fmtSigned(s.anomPct, 0)}% vs usual for the month${s.ci != null ? ` (± ${s.ci.toFixed(0)})` : ''}`
        return `<b>Wind from the ${compassWord(s.dir)}</b><br/>${s.days} days (${s.share.toFixed(0)}% of all)<br/>${p.short}: <b>${a}</b>`
      },
    },
    series: [
      {
        type: 'bar',
        coordinateSystem: 'polar',
        barCategoryGap: '8%',
        data: wind.sectors.map((s) => ({
          value: s.share,
          itemStyle: { color: anomColor(s.days >= 8 ? s.anomPct : null), borderColor: '#fff', borderWidth: 1.5, borderRadius: 3 },
        })),
      },
    ],
  }
  return (
    <Chart
      option={option}
      height={height}
      label={`Pollution rose for ${p.label}: how often the wind blows from each direction, coloured by how much dirtier or cleaner than usual the air was on those days.`}
    />
  )
}

/** "How much dirtier than usual" for each wind direction and for calm days, with 95% intervals. */
export function WindAnomalyBars({ wind, pollutant: p, height }: { wind: WindArea; pollutant: Pollutant; height: number }) {
  const rows = [
    ...wind.sectors.map((s) => ({ name: `From ${s.dir}`, v: s.days >= 8 ? s.anomPct : null, ci: s.ci, days: s.days })),
    ...wind.speeds.slice(0, 1).map((s) => ({ name: 'Calm', v: s.anomPct, ci: s.ci, days: s.days })),
  ]
  const option: EChartsOption = {
    grid: { left: 64, right: 44, top: 8, bottom: 26 },
    yAxis: { type: 'category', data: rows.map((r) => r.name), inverse: true, ...axisBase, axisLine: { show: false } },
    xAxis: {
      type: 'value',
      ...axisBase,
      axisLabel: { ...axisBase.axisLabel, formatter: (v: number) => `${v > 0 ? '+' : ''}${v}%` },
      min: (e: { min: number }) => Math.min(-10, Math.floor(e.min / 10) * 10),
      max: (e: { max: number }) => Math.max(10, Math.ceil(e.max / 10) * 10),
    },
    tooltip: {
      ...tooltipBase,
      formatter: (q) => {
        const r = rows[(q as { dataIndex: number }).dataIndex]
        return r.v == null
          ? `<b>${r.name}</b><br/>Too few days (${r.days})`
          : `<b>${r.name}</b><br/>${p.short} ${fmtSigned(r.v, 0)}% vs usual${r.ci != null ? ` (± ${r.ci.toFixed(0)})` : ''}<br/>${r.days} days`
      },
    },
    series: [
      {
        type: 'bar',
        barWidth: '58%',
        data: rows.map((r) => ({ value: r.v, itemStyle: { color: anomColor(r.v), borderRadius: 3 } })),
        label: {
          show: true,
          position: 'right',
          fontFamily: FONT,
          fontSize: 11,
          color: INK2,
          formatter: (q) => {
            const v = (q as { value: number | null }).value
            return v == null ? '' : `${v > 0 ? '+' : ''}${Math.round(v)}%`
          },
        },
        markLine: { silent: true, symbol: 'none', lineStyle: { color: '#9aa0ab', width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] },
      },
      {
        // 95% confidence whiskers
        type: 'custom',
        silent: true,
        renderItem: (_params, api) => {
          const i = api.value(0) as number
          const r = rows[i]
          if (r.v == null || r.ci == null) return null
          const a = api.coord([r.v - r.ci, i])
          const b = api.coord([r.v + r.ci, i])
          return { type: 'line', shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: INK, lineWidth: 1, opacity: 0.55 } }
        },
        data: rows.map((_, i) => [i]),
        encode: { y: 0 },
        z: 3,
      },
    ],
  }
  return <Chart option={option} height={height} label={`${p.label} compared with the usual level for the month, by wind direction, with 95% confidence intervals.`} />
}
