import { useEffect, useState } from 'react'
import type { Feature } from 'geojson'
import type { AoiCollection, Dataset, Meta, Summary, Timeseries, Weather } from '../types/data'

const BASE = `${import.meta.env.BASE_URL}data`

async function getJson<T>(name: string): Promise<T> {
  const res = await fetch(`${BASE}/${name}`)
  if (!res.ok) throw new Error(`Could not load ${name} (HTTP ${res.status})`)
  return res.json() as Promise<T>
}

let cache: Promise<Dataset> | null = null

export function loadDataset(): Promise<Dataset> {
  cache ??= Promise.all([
    getJson<AoiCollection>('aoi.geojson'),
    getJson<Meta>('meta.json'),
    getJson<Timeseries>('timeseries.json'),
    getJson<Summary>('summary.json'),
    getJson<Weather>('weather.json'),
    getJson<Feature>('focus.geojson'),
  ]).then(([aoi, meta, timeseries, summary, weather, focus]) => ({ aoi, meta, timeseries, summary, weather, focus }))
  cache.catch(() => (cache = null))
  return cache
}

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; data: Dataset }

export function useDataset(): LoadState {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    loadDataset()
      .then((data) => alive && setState({ status: 'ready', data }))
      .catch((e: Error) =>
        alive && setState({ status: 'error', message: e.message, retry: () => setAttempt((n) => n + 1) }),
      )
    return () => {
      alive = false
    }
  }, [attempt])
  return state
}

export function rasterUrl(pollutant: string, file: string) {
  return `${BASE}/rasters/${pollutant}/${file}.png`
}

export function landuseUrl(file: string) {
  return `${BASE}/landuse/${file}.png`
}

/** Preload images so year changes and autoplay don't flash. */
export function preload(urls: string[]) {
  for (const u of urls) {
    const img = new Image()
    img.decoding = 'async'
    img.src = u
  }
}
