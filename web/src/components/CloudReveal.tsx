import { useEffect, useRef, useState } from 'react'

/** Fired by the map once its first frame is drawn, so the clouds part over a real map. */
export const MAP_READY = 'alam-sutera-air:map-ready'

/** True while the intro is running. The map reads it to decide whether to fly in from altitude. */
export function introActive() {
  return document.documentElement.dataset.intro === '1'
}

function rand(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Paints one cumulus-like cloud: many soft puffs, denser and brighter in the middle, a faint grey underside. */
function paintCloud(seed: number, w = 760, h = 460) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const r = rand(seed)
  // Generate the puffs, then paint the low shadowed ones first so sunlit tops sit over them.
  const puffs = Array.from({ length: 70 }, () => {
    const a = r() * Math.PI * 2
    const d = Math.pow(r(), 0.7)
    return {
      x: w / 2 + Math.cos(a) * d * w * 0.32,
      y: h / 2 + Math.sin(a) * d * h * 0.26,
      rad: (0.11 + r() * 0.17) * w * (1 - d * 0.45),
    }
  }).sort((p, q) => q.y - p.y)
  for (const { x, y, rad } of puffs) {
    // Sunlit tops are pure white; the lower third picks up a cool grey-blue shadow.
    const under = Math.max(0, Math.min(1, (y - h * 0.48) / (h * 0.3)))
    const R = Math.round(255 - under * 70), G = Math.round(255 - under * 56), B = Math.round(255 - under * 34)
    const grad = g.createRadialGradient(x, y, 0, x, y, rad)
    grad.addColorStop(0, `rgba(${R},${G},${B},0.55)`)
    grad.addColorStop(0.5, `rgba(${R},${G},${B},0.26)`)
    grad.addColorStop(1, `rgba(${R},${G},${B},0)`)
    g.fillStyle = grad
    g.beginPath()
    g.arc(x, y, rad, 0, Math.PI * 2)
    g.fill()
  }
  return c.toDataURL('image/png')
}

type Puff = { src: string; x: number; y: number; w: number; angle: number; delay: number; rot: number }

/** A ring of clouds plus a dense centre, laid out to cover any viewport. */
function layout(): Puff[] {
  const r = rand(7)
  const sprites = [11, 23, 37, 41, 59].map((s) => paintCloud(s))
  const puffs: Puff[] = []
  const rings = [
    { n: 4, dist: 0.1, w: 46 },
    { n: 9, dist: 0.3, w: 48 },
    { n: 14, dist: 0.52, w: 52 },
    { n: 16, dist: 0.74, w: 50 },
  ]
  let k = 0
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const angle = (i / ring.n) * Math.PI * 2 + r() * 0.5
      puffs.push({
        src: sprites[k++ % sprites.length],
        x: 50 + Math.cos(angle) * ring.dist * 100,
        y: 50 + Math.sin(angle) * ring.dist * 100,
        w: ring.w + r() * 22,
        angle,
        delay: (1 - ring.dist) * 260 + r() * 160,
        rot: (r() - 0.5) * 20,
      })
    }
  }
  return puffs
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Opening animation: the screen starts in cloud, and when the map is ready the clouds
 * drift outward and thin away while the map descends onto Alam Sutera underneath.
 */
export function CloudReveal({ onDone }: { onDone: () => void }) {
  const [puffs] = useState(layout)
  const root = useRef<HTMLDivElement>(null)
  const started = useRef(false)

  useEffect(() => {
    if (reduced()) {
      onDone()
      return
    }
    document.documentElement.dataset.intro = '1'
    const el = root.current!
    const anims: Animation[] = []

    const part = () => {
      if (started.current) return
      started.current = true
      const longest = 2900
      el.querySelectorAll<HTMLElement>('[data-puff]').forEach((p) => {
        const a = Number(p.dataset.angle)
        const delay = Number(p.dataset.delay)
        const dx = Math.cos(a) * 75
        const dy = Math.sin(a) * 60
        anims.push(
          p.animate(
            [
              { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
              { transform: `translate(calc(-50% + ${dx}vw), calc(-50% + ${dy}vh)) scale(1.9)`, opacity: 0 },
            ],
            { duration: longest - delay, delay, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' },
          ),
        )
      })
      const fog = el.querySelector<HTMLElement>('[data-fog]')!
      anims.push(fog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1300, delay: 150, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }))
      const caption = el.querySelector<HTMLElement>('[data-caption]')!
      anims.push(caption.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(6px)' }], { duration: 700, fill: 'forwards' }))
      Promise.all(anims.map((x) => x.finished)).then(finish, () => {})
    }

    const finish = () => {
      delete document.documentElement.dataset.intro
      onDone()
    }

    // Start parting when the map has drawn, or after 2.2 s so a slow tile server never traps the visitor.
    const fallback = window.setTimeout(part, 2200)
    window.addEventListener(MAP_READY, part, { once: true })
    const skip = () => {
      anims.forEach((x) => x.finish())
      finish()
    }
    const skipKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') skip()
    }
    el.addEventListener('pointerdown', skip)
    window.addEventListener('keydown', skipKey, { once: true })
    return () => {
      window.clearTimeout(fallback)
      window.removeEventListener(MAP_READY, part)
      window.removeEventListener('keydown', skipKey)
      el.removeEventListener('pointerdown', skip)
      anims.forEach((x) => x.cancel())
      delete document.documentElement.dataset.intro
    }
  }, [onDone])

  return (
    <div ref={root} aria-hidden="true" className="fixed inset-0 z-[60] cursor-pointer overflow-hidden">
      <div data-fog className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #a9c9e8 0%, #cfe0f1 50%, #eaf2fa 100%)' }} />
      {puffs.map((p, i) => (
        <img
          key={i}
          data-puff
          data-angle={p.angle}
          data-delay={p.delay}
          src={p.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute max-w-none select-none will-change-transform"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}vmax`, transform: 'translate(-50%,-50%)', rotate: `${p.rot}deg` }}
        />
      ))}
      <div data-caption className="ui absolute inset-x-0 top-[46%] text-center">
        <p className="text-[15px] font-semibold tracking-[0.01em] text-ink">Alam Sutera, Tangerang</p>
        <p className="mt-1 font-mono text-[12px] text-ink-2 tabular-nums">6.24° S · 106.65° E</p>
      </div>
    </div>
  )
}
