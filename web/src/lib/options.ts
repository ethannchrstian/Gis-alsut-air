import type { Dataset } from '../types/data'
import { AREA_COLOR, AREA_NAME, AREA_ORDER, POLLUTANT_ORDER } from './areas'

const GROUPS = ['Study area', 'Neighbouring townships', 'Cities', 'Reference']

export function areaOptions() {
  return AREA_ORDER.map((id) => ({
    value: id,
    label: AREA_NAME[id],
    swatch: AREA_COLOR[id],
    group: id === 'alam_sutera' ? GROUPS[0] : ['jakarta', 'tangerang_city'].includes(id) ? GROUPS[2] : id === 'rural_lebak' ? GROUPS[3] : GROUPS[1],
  })).sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
}

export function pollutantOptions(data: Dataset) {
  return POLLUTANT_ORDER.filter((id) => data.meta.pollutants.some((x) => x.id === id)).map((id) => {
    const pp = data.meta.pollutants.find((x) => x.id === id)!
    return { value: id, label: pp.short, title: pp.label }
  })
}

