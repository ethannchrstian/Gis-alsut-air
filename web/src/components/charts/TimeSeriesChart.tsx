import type { EChartsOption, LineSeriesOption } from 'echarts'
import { AREA_NAME, AREA_ORDER, colorFor } from '../../lib/areas'
import { FONT, INK2, axisBase, tooltipBase } from '../../lib/echarts'
import { fmtDate, fmtValue } from '../../lib/format'
import type { AreaId, Pollutant, Timeseries } from '../../types/data'
import { Chart } from './Chart'

interface Props {
  timeseries: Timeseries
  pollutant: Pollutant
  selected: AreaId
  height?: number
  /** Narrow panels: no line-end labels (an inline legend sits above instead) */
  compact?: boolean
  compareTo?: AreaId | null
}

const NAMED: AreaId[] = ['alam_sutera', 'jakarta', 'rural_lebak']

/** Monthly values; the chosen area plus Jakarta and the rural reference stand out, the rest stay grey. */
export function TimeSeriesChart({ timeseries, pollutant: p, selected, height = 300, compact = false, compareTo = null }: Props) {
  const data = timeseries[p.id]
  const dates = data.alam_sutera.map((d) => d.date)
  const emphasised = new Set<AreaId>([...NAMED, selected, ...(compareTo ? [compareTo] : [])])
  const order = [...AREA_ORDER.filter((a) => !emphasised.has(a)), ...AREA_ORDER.filter((a) => emphasised.has(a) && a !== selected), selected]

  const series: LineSeriesOption[] = order.map((id) => {
    const strong = emphasised.has(id) && !compact
    const emph = emphasised.has(id)
    const color = colorFor(id, selected, compareTo)
    const values = data[id].map((d) => d.mean)
    // ECharts places an end label at NaN when the final month is missing, so carry the label on the last real point instead.
    const lastIdx = values.findLastIndex((v) => v != null)
    return {
      name: AREA_NAME[id],
      type: 'line',
      data: values.map((v, i) =>
        strong && i === lastIdx && lastIdx < values.length - 1
          ? {
              value: v,
              label: {
                show: true,
                position: 'right',
                formatter: AREA_NAME[id],
                color: id === selected ? '#14161c' : INK2,
                fontFamily: FONT,
                fontSize: 12,
                fontWeight: id === selected ? 700 : 500,
              },
            }
          : v,
      ),
      connectNulls: false,
      symbol: 'circle',
      symbolSize: (_v: unknown, params: { dataIndex: number }) => (strong && params.dataIndex === lastIdx && lastIdx < values.length - 1 ? 6 : 0),
      showSymbol: true,
      lineStyle: { width: id === selected ? 2.5 : id === compareTo ? 2.2 : emph ? 1.75 : 1, color, opacity: emph ? 1 : 0.5, type: id === compareTo ? [5, 3] : 'solid' },
      itemStyle: { color, borderColor: '#fff', borderWidth: 2 },
      emphasis: { focus: 'series', lineStyle: { width: 3 } },
      z: id === selected ? 5 : id === compareTo ? 4 : emph ? 3 : 1,
      endLabel: strong && lastIdx === values.length - 1
        ? {
            show: true,
            formatter: AREA_NAME[id],
            color: id === selected ? '#14161c' : INK2,
            fontFamily: FONT,
            fontSize: 12,
            fontWeight: id === selected ? 700 : 500,
          }
        : undefined,
      labelLayout: { moveOverlap: 'shiftY' },
      ...(id === order[0]
        ? {
            markArea: {
              silent: true,
              itemStyle: { color: 'rgba(20,22,28,0.05)' },
              label: { show: true, position: 'insideTop', color: INK2, fontFamily: FONT, fontSize: 11, formatter: '2020, reduced activity' },
              data: [[{ xAxis: '2020-01' }, { xAxis: '2020-12' }]],
            },
          }
        : {}),
    }
  })

  const option: EChartsOption = {
    grid: { left: 44, right: compact ? 12 : 112, top: 24, bottom: 28 },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: false,
      ...axisBase,
      splitLine: { show: false },
      axisLabel: {
        ...axisBase.axisLabel,
        interval: (_i: number, v: string) => v.endsWith('-01'),
        formatter: (v: string) => (compact ? `'${v.slice(2, 4)}` : v.slice(0, 4)),
      },
    },
    yAxis: { type: 'value', ...axisBase, name: p.unit, nameLocation: 'end', nameGap: 10, nameTextStyle: { ...axisBase.nameTextStyle, align: 'left' } },
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      axisPointer: { type: 'line', lineStyle: { color: '#14161c', width: 1, type: 'dashed' } },
      formatter: (params) => {
        const ps = (Array.isArray(params) ? params : [params]) as { seriesName: string; value: number | null; dataIndex: number; color: string }[]
        const rows = [...ps]
          .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
          .map(
            (x) =>
              `<div style="display:flex;gap:10px;justify-content:space-between"><span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${x.color};margin-right:6px"></span>${x.seriesName}</span><b style="font-variant-numeric:tabular-nums">${x.value == null ? 'no data' : fmtValue(x.value, p)}</b></div>`,
          )
          .join('')
        return `<div style="font-weight:700;margin-bottom:4px">${fmtDate(dates[ps[0].dataIndex])}</div>${rows}`
      },
    },
    series,
  }

  return (
    <Chart
      option={option}
      height={height}
      label={`Monthly ${p.label} for all areas, 2019 to 2025. ${AREA_NAME[selected]} highlighted. Gaps are months without enough clear-sky data.`}
    />
  )
}
