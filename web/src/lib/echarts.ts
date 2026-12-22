import { BarChart, CustomChart, LineChart, ScatterChart } from 'echarts/charts'
import {
  GridComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
  AriaComponent,
  DataZoomComponent,
  PolarComponent,
} from 'echarts/components'
import * as echarts from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'

echarts.use([
  LineChart,
  BarChart,
  ScatterChart,
  CustomChart,
  GridComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
  AriaComponent,
  DataZoomComponent,
  PolarComponent,
  SVGRenderer,
])

export { echarts }

export const FONT = "'Bricolage Grotesque Variable', system-ui, sans-serif"
export const INK = '#14161c'
export const INK2 = '#4e5463'
export const RULE = '#e6e8ec'

export const axisBase = {
  axisLine: { lineStyle: { color: '#c5c9d1' } },
  axisTick: { show: false },
  axisLabel: { color: INK2, fontFamily: FONT, fontSize: 12 },
  splitLine: { lineStyle: { color: RULE } },
  nameTextStyle: { color: INK2, fontFamily: FONT, fontSize: 12 },
}

export const tooltipBase = {
  backgroundColor: '#14161c',
  borderWidth: 0,
  padding: [8, 12],
  textStyle: { color: '#fff', fontFamily: FONT, fontSize: 13 },
  extraCssText: 'border-radius:10px; box-shadow: 0 6px 20px rgb(20 22 28 / .18);',
}
