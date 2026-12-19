import type { Meta, Pollutant } from '../types/data'
import { sampleColormap } from './format'

/**
 * Reads a value back out of a colour-mapped raster PNG: find the pixel under a point, then find the nearest colour
 * on the colour ramp. The PNGs are rendered on a fixed scale in Web Mercator, so this is an inversion, not a guess.
 * It is approximate (the images are smoothed and 8-bit), which the UI says with "≈".
 */
const images = new Map<string, Promise<ImageData>>()

function load(url: string) {
  let p = images.get(url)
  if (!p) {
    p = new Promise<ImageData>((resolve, reject) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        const ctx = c.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0)
        resolve(ctx.getImageData(0, 0, c.width, c.height))
      }
      img.onerror = () => reject(new Error(`Could not read ${url}`))
      img.src = url
    })
    images.set(url, p)
  }
  return p
}

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))

export async function pixelAt(url: string, bounds: Meta['bounds'], lng: number, lat: number) {
  const data = await load(url)
  const [[w, s], [e, n]] = bounds
  const fx = (lng - w) / (e - w)
  const fy = (mercY(n) - mercY(lat)) / (mercY(n) - mercY(s))
  if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return null
  const x = Math.min(data.width - 1, Math.floor(fx * data.width))
  const y = Math.min(data.height - 1, Math.floor(fy * data.height))
  const i = (y * data.width + x) * 4
  return [data.data[i], data.data[i + 1], data.data[i + 2], data.data[i + 3]] as const
}

const ramps = new Map<string, [number, number, number][]>()
function ramp(stops: string[]) {
  const key = stops.join()
  let r = ramps.get(key)
  if (!r) {
    r = Array.from({ length: 256 }, (_, i) => {
      const m = sampleColormap(stops, i / 255).match(/\d+/g)!.map(Number)
      return [m[0], m[1], m[2]] as [number, number, number]
    })
    ramps.set(key, r)
  }
  return r
}

/** Position 0..1 on the ramp of the colour closest to rgb. */
export function invert(stops: string[], rgb: readonly number[]) {
  const r = ramp(stops)
  let best = 0
  let bd = Infinity
  for (let i = 0; i < r.length; i++) {
    const d = (r[i][0] - rgb[0]) ** 2 + (r[i][1] - rgb[1]) ** 2 + (r[i][2] - rgb[2]) ** 2
    if (d < bd) {
      bd = d
      best = i
    }
  }
  return best / 255
}

export function valueFromPixel(p: Pollutant, rgba: readonly number[], mode: 'annual' | 'change') {
  if (rgba[3] < 40) return null
  if (mode === 'annual') {
    const t = invert(p.colormap, rgba)
    return { value: p.min + t * (p.max - p.min), clampLo: t < 0.01, clampHi: t > 0.99 }
  }
  const t = invert(p.diffColormap, rgba)
  return { value: -p.diffLimit + t * 2 * p.diffLimit, clampLo: t < 0.01, clampHi: t > 0.99 }
}
