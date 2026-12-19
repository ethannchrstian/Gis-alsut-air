import type { AreaId, PollutantId } from '../types/data'

export const AREA_ORDER: AreaId[] = [
  'alam_sutera',
  'bsd_city',
  'gading_serpong',
  'lippo_karawaci',
  'bintaro_jaya',
  'tangerang_city',
  'jakarta',
  'rural_lebak',
]

export const TOWNSHIPS: AreaId[] = ['alam_sutera', 'bsd_city', 'gading_serpong', 'lippo_karawaci', 'bintaro_jaya']

export const AREA_NAME: Record<AreaId, string> = {
  alam_sutera: 'Alam Sutera',
  bsd_city: 'BSD City',
  gading_serpong: 'Gading Serpong',
  lippo_karawaci: 'Lippo Karawaci',
  bintaro_jaya: 'Bintaro Jaya',
  tangerang_city: 'Tangerang City',
  jakarta: 'Jakarta',
  rural_lebak: 'Rural Lebak',
}

/** Colour follows the entity, never its rank. Three validated identity hues; everything else is neutral. */
export const AREA_COLOR: Record<AreaId, string> = {
  alam_sutera: '#d9480f',
  jakarta: '#2a64c7',
  rural_lebak: '#0b9b8a',
  bsd_city: '#9aa0ab',
  gading_serpong: '#9aa0ab',
  lippo_karawaci: '#9aa0ab',
  bintaro_jaya: '#9aa0ab',
  tangerang_city: '#9aa0ab',
}

/** A chosen area that has no identity hue is drawn in ink, so it stands out from the grey crowd. */
export const SELECTED_NEUTRAL = '#14161c'

export function colorFor(id: AreaId, selected: AreaId, compareTo?: AreaId | null) {
  if (AREA_COLOR[id] !== '#9aa0ab') return AREA_COLOR[id]
  return id === selected || id === compareTo ? SELECTED_NEUTRAL : AREA_COLOR[id]
}

export const AREA_TYPE_LABEL: Record<string, string> = {
  study: 'Study area',
  township: 'Township',
  urban: 'City',
  rural: 'Rural reference',
}

/** Where to fly the map for each area [lng, lat, zoom]. */
export const AREA_VIEW: Record<AreaId, [number, number, number]> = {
  alam_sutera: [106.657, -6.24, 12.2],
  bsd_city: [106.65, -6.3, 11.6],
  gading_serpong: [106.625, -6.255, 12.3],
  lippo_karawaci: [106.603, -6.23, 12.8],
  bintaro_jaya: [106.71, -6.265, 12],
  tangerang_city: [106.65, -6.18, 11],
  jakarta: [106.83, -6.2, 10.1],
  rural_lebak: [106.12, -6.72, 10.4],
}

export const POLLUTANT_ORDER: PollutantId[] = ['no2', 'aod', 'co']
