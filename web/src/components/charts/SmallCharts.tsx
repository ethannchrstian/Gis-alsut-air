import type { EChartsOption, LineSeriesOption } from 'echarts'
import { AREA_NAME, AREA_ORDER, TOWNSHIPS, colorFor } from '../../lib/areas'
import { FONT, INK, INK2, axisBase, tooltipBase } from '../../lib/echarts'
import { MONTH_SHORT, fmtSigned, fmtValue, monthName } from '../../lib/format'
import type { AreaId, Pollutant, Summary, Weather } from '../../types/data'
import { Chart } from './Chart'

const MM = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']

/** Average by calendar month: the dry-season hump. */
export function SeasonalChart({ summary, pollutant: p, selected, height = 240, compact = false, compareTo = null }: { summary: Summary; pollutant: Pollutant; selected: AreaId; height?: number; compact?: boolean; compareTo?: AreaId | null }) {
  const ids = [...new Set<AreaId>(['rural_lebak', 'jakarta', 'alam_sutera', ...(compareTo ? [compareTo] : []), selected])]
  const series: LineSeriesOption[] = ids.map((id) => {
    const values = MM.map((m) => summary[p.id][id].seasonal[m])
    const lastIdx = values.findLastIndex((v) => v != null)
    const label = { show: true, position: 'right' as const, formatter: AREA_NAME[id], color: id === selected ? INK : INK2, fontFamily: FONT, fontSize: 12, fontWeight: id === selected ? 700 : 500 }
    return {
      name: AREA_NAME[id],
      type: 'line',
      smooth: 0.25,
      // Label the last month that has data (an end label lands at NaN when December is missing).
      data: values.map((v, i) => (i === lastIdx && !compact ? { value: v, label } : v)),
      connectNulls: false,
      symbol: 'circle',
      // Labels only render on drawn symbols, so draw a tiny one on the last real month and none elsewhere.
      symbolSize: (_v: unknown, params: { dataIndex: number }) => (params.dataIndex === lastIdx ? 6 : 0),
      showSymbol: true,
      lineStyle: { width: id === selected ? 2.5 : 1.75, color: colorFor(id, selected, compareTo), type: id === compareTo ? [5, 3] : 'solid' },
      itemStyle: { color: colorFor(id, selected, compareTo), borderColor: '#fff', borderWidth: 2 },
      labelLayout: { moveOverlap: 'shiftY' },
    }
  })
  series[0].markArea = {
    silent: true,
    itemStyle: { color: 'rgba(217,72,15,0.06)' },
    label: { show: true, position: 'insideTop', color: INK2, fontFamily: FONT, fontSize: 11, formatter: 'dry season' },
    data: [[{ xAxis: 'May' }, { xAxis: 'Oct' }]],
  }
  const option: EChartsOption = {
    grid: { left: 44, right: compact ? 12 : 108, top: 20, bottom: 28 },
    xAxis: { type: 'category', data: MONTH_SHORT, boundaryGap: false, ...axisBase, splitLine: { show: false }, axisLabel: { ...axisBase.axisLabel, formatter: (v: string) => v[0] } },
    yAxis: { type: 'value', ...axisBase },
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      formatter: (params) => {
        const ps = params as unknown as { seriesName: string; value: number; dataIndex: number; color: string }[]
        return `<b>${monthName(ps[0].dataIndex + 1)}</b><br/>${ps.map((x) => `${x.seriesName}: <b>${fmtValue(x.value, p)}</b>`).join('<br/>')}`
      },
    },
    series,
  }
  return <Chart option={option} height={height} label={`Average ${p.label} by calendar month for ${AREA_NAME[selected]}, Jakarta and the rural reference.`} />
}

/** Monthly rainfall on its own axis (never a dual-axis chart). */
export function RainChart({ weather, area, height = 120, compact = false }: { weather: Weather; area: AreaId; height?: number; compact?: boolean }) {
  const id: AreaId = weather[area] ? area : 'alam_sutera'
  const w = weather[id] ?? []
  const option: EChartsOption = {
    grid: { left: 44, right: compact ? 12 : 112, top: 14, bottom: 26 },
    xAxis: {
      type: 'category',
      data: w.map((d) => d.date),
      ...axisBase,
      axisLabel: { ...axisBase.axisLabel, interval: (_i: number, v: string) => v.endsWith('-01'), formatter: (v: string) => v.slice(0, 4) },
    },
    yAxis: { type: 'value', ...axisBase, splitNumber: 2, name: 'mm', nameGap: 8, nameTextStyle: { ...axisBase.nameTextStyle, align: 'left' } },
    tooltip: { ...tooltipBase, trigger: 'axis', valueFormatter: (v) => `${Math.round(Number(v))} mm` },
    series: [{ type: 'bar', name: 'Rainfall', data: w.map((d) => d.precipMm), barCategoryGap: '18%', itemStyle: { color: '#7a9cc6', borderRadius: [2, 2, 0, 0] } }],
  }
  return <Chart option={option} height={height} label="Monthly rainfall from ERA5-Land." />
}

/** First vs last year for every area: hollow dot = first year, filled = last year. */
export function DumbbellChart({ summary, pollutant: p, selected, from = '2019', to = '2025', height = 300, compareTo = null }: { summary: Summary; pollutant: Pollutant; selected: AreaId; from?: string; to?: string; height?: number; compareTo?: AreaId | null }) {
  const ids = [...AREA_ORDER].sort((a, b) => (summary[p.id][a].annual[to] ?? 0) - (summary[p.id][b].annual[to] ?? 0))
  const names = ids.map((id) => AREA_NAME[id])
  const option: EChartsOption = {
    grid: { left: 112, right: 24, top: 28, bottom: 30 },
    yAxis: {
      type: 'category',
      data: names,
      ...axisBase,
      axisLine: { show: false },
      axisLabel: {
        ...axisBase.axisLabel,
        formatter: (v: string) => (v === AREA_NAME[selected] || (compareTo && v === AREA_NAME[compareTo]) ? `{b|${v}}` : v),
        rich: { b: { fontWeight: 700, color: INK, fontFamily: FONT, fontSize: 12 } },
      },
    },
    xAxis: { type: 'value', ...axisBase, name: p.unit, nameLocation: 'middle', nameGap: 22 },
    tooltip: {
      ...tooltipBase,
      trigger: 'item',
      formatter: (x) => {
        const id = ids[(x as { dataIndex: number }).dataIndex]
        const s = summary[p.id][id]
        const a = s.annual[from]
        const b = s.annual[to]
        const ch = a != null && b != null ? `${fmtSigned((100 * (b - a)) / a, 0)}%` : 'n/a'
        return `<b>${AREA_NAME[id]}</b><br/>${from}: ${fmtValue(a, p)}<br/>${to}: ${fmtValue(b, p)}<br/>change: ${ch}`
      },
    },
    series: [
      {
        type: 'custom',
        renderItem: (_params, api) => {
          const a = api.coord([api.value(0), api.value(2)])
          const b = api.coord([api.value(1), api.value(2)])
          return { type: 'line', shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: '#c5c9d1', lineWidth: 2 } }
        },
        data: ids.map((id, i) => [summary[p.id][id].annual[from], summary[p.id][id].annual[to], i]),
        encode: { x: [0, 1], y: 2 },
        silent: true,
        z: 1,
      },
      {
        type: 'scatter',
        name: from,
        data: ids.map((id) => ({ value: summary[p.id][id].annual[from], itemStyle: { color: '#fff', borderWidth: 2, borderColor: colorFor(id, selected, compareTo) } })),
        symbolSize: 11,
        z: 2,
      },
      {
        type: 'scatter',
        name: to,
        data: ids.map((id) => ({ value: summary[p.id][id].annual[to], itemStyle: { color: colorFor(id, selected, compareTo), borderColor: '#fff', borderWidth: 2 } })),
        symbolSize: 11,
        z: 3,
      },
    ],
  }
  return (
    <div>
      <div className="ui mb-1 flex gap-4 text-xs text-ink-2">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border-2 border-ink-2 bg-white" /> {from}</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-ink-2" /> {to}</span>
      </div>
      <Chart option={option} height={height} label={`Yearly average ${p.label} in ${from} and ${to} for each area.`} />
    </div>
  )
}

/** One dot per township: built-up growth vs pollution trend. */
export function TownshipScatter({ summary, pollutant: p, selected, height = 280, compareTo = null }: { summary: Summary; pollutant: Pollutant; selected: AreaId; height?: number; compareTo?: AreaId | null }) {
  const ct = summary.crossTownship[p.id]
  const option: EChartsOption = {
    grid: { left: 60, right: 104, top: 24, bottom: 48 },
    xAxis: { type: 'value', ...axisBase, name: 'New built-up land, 2019–2025 (percentage points)', nameLocation: 'middle', nameGap: 30, scale: true },
    yAxis: { type: 'value', ...axisBase, name: `Trend, ${p.unit} per year`, nameLocation: 'middle', nameGap: 44, scale: true },
    tooltip: {
      ...tooltipBase,
      trigger: 'item',
      formatter: (x) => {
        const pt = ct.points[(x as { dataIndex: number }).dataIndex]
        return `<b>${AREA_NAME[pt.id]}</b><br/>built-up: ${fmtSigned(pt.builtupChangePct, 1)} pts<br/>trend: ${fmtSigned(pt.senSlopePerYear, p.decimals + 1)} / yr`
      },
    },
    series: [
      {
        type: 'scatter',
        data: ct.points.map((pt) => [pt.builtupChangePct, pt.senSlopePerYear]),
        symbolSize: (_v: unknown, params: { dataIndex: number }) => ([selected, compareTo].includes(ct.points[params.dataIndex].id) ? 17 : 12),
        itemStyle: {
          color: ((params: { dataIndex: number }) => colorFor(ct.points[params.dataIndex].id, selected, compareTo)) as never,
          borderColor: '#fff',
          borderWidth: 2,
        },
        label: {
          show: true,
          position: 'right',
          formatter: (x: { dataIndex: number }) => AREA_NAME[ct.points[x.dataIndex].id],
          fontFamily: FONT,
          fontSize: 12,
          color: INK2,
        } as never,
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: '#c5c9d1', type: 'dashed' },
          label: { show: false },
          data: [{ yAxis: 0 }],
        },
      },
    ],
  }
  return (
    <Chart
      option={option}
      height={height}
      label={`Scatter of ${TOWNSHIPS.length} townships: built-up change against ${p.short} trend. Correlation r = ${ct.pearsonR.toFixed(2)}.`}
    />
  )
}

/** Each place's yearly level as a share of Jakarta's: is the gap to the city closing? */
export function VsJakartaChart({ summary, pollutant: p, selected, height = 260, compareTo = null }: { summary: Summary; pollutant: Pollutant; selected: AreaId; height?: number; compareTo?: AreaId | null }) {
  const years = ['2019', '2020', '2021', '2022', '2023', '2024', '2025']
  const emph = new Set<AreaId>([selected, 'rural_lebak', 'alam_sutera', ...(compareTo ? [compareTo] : [])])
  const ids = AREA_ORDER.filter((id) => id !== 'jakarta').sort((a, b) => Number(emph.has(a)) - Number(emph.has(b)) || (a === selected ? 1 : -1))
  const series: LineSeriesOption[] = ids.map((id) => {
    const values = years.map((y) => summary[p.id][id].vsJakartaPct[y])
    const strong = emph.has(id)
    const lastIdx = values.findLastIndex((v) => v != null)
    return {
      name: AREA_NAME[id],
      type: 'line',
      data: values.map((v, i) =>
        strong && i === lastIdx
          ? { value: v, label: { show: true, position: 'right', formatter: AREA_NAME[id], fontFamily: FONT, fontSize: 12, color: id === selected ? INK : INK2, fontWeight: id === selected ? 700 : 500 } }
          : v,
      ),
      symbol: 'circle',
      symbolSize: strong ? 7 : 0,
      showSymbol: true,
      lineStyle: { width: id === selected ? 2.5 : strong ? 1.75 : 1, color: colorFor(id, selected, compareTo), opacity: strong ? 1 : 0.5, type: id === compareTo ? [5, 3] : 'solid' },
      itemStyle: { color: colorFor(id, selected, compareTo), borderColor: '#fff', borderWidth: 2 },
      labelLayout: { moveOverlap: 'shiftY' },
      z: id === selected ? 5 : strong ? 3 : 1,
    }
  })
  series[0].markLine = {
    silent: true,
    symbol: 'none',
    lineStyle: { color: '#2a64c7', type: 'dashed', width: 1.5 },
    label: { show: true, position: 'insideEndTop', formatter: 'Jakarta = 100%', color: '#2a64c7', fontFamily: FONT, fontSize: 11 },
    data: [{ yAxis: 100 }],
  }
  const option: EChartsOption = {
    grid: { left: 44, right: 112, top: 20, bottom: 28 },
    xAxis: { type: 'category', data: years, boundaryGap: false, ...axisBase, splitLine: { show: false } },
    yAxis: { type: 'value', ...axisBase, axisLabel: { ...axisBase.axisLabel, formatter: '{value}%' }, scale: true, max: (v: { max: number }) => Math.max(105, Math.ceil(v.max / 10) * 10) },
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      formatter: (params) => {
        const ps = (params as unknown as { seriesName: string; value: number | null; color: string; axisValue: string }[]).filter((x) => x.value != null).sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
        return `<b>${ps[0]?.axisValue}</b><br/>${ps.map((x) => `${x.seriesName}: <b>${Math.round(x.value!)}%</b>`).join('<br/>')}`
      },
    },
    series,
  }
  return <Chart option={option} height={height} label={`Yearly ${p.label} of every place as a percentage of Jakarta's level.`} />
}
