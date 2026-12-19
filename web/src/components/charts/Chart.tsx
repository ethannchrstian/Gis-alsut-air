import ReactECharts from 'echarts-for-react/lib/core'
import type { EChartsOption } from 'echarts'
import { echarts } from '../../lib/echarts'
import { prefersReducedMotion } from '../../lib/format'

interface Props {
  option: EChartsOption
  height: number
  label: string
  className?: string
}

/** Thin wrapper: SVG renderer, tree-shaken echarts, aria description, reduced motion. */
export function Chart({ option, height, label, className }: Props) {
  const reduced = prefersReducedMotion()
  return (
    <div className={className} role="img" aria-label={label}>
      <ReactECharts
        echarts={echarts}
        option={{
          animation: !reduced,
          animationDuration: 700,
          animationEasing: 'quarticOut',
          aria: { enabled: true, label: { description: label } },
          ...option,
        }}
        notMerge
        lazyUpdate
        style={{ height, width: '100%' }}
        opts={{ renderer: 'svg' }}
      />
    </div>
  )
}
