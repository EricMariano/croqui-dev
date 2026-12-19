import type { Pt } from './types'

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

export const rotate = (p: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

export const bounds = (pts: Pt[]): Box => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const p of pts) {
    b.x0 = Math.min(b.x0, p.x)
    b.y0 = Math.min(b.y0, p.y)
    b.x1 = Math.max(b.x1, p.x)
    b.y1 = Math.max(b.y1, p.y)
  }
  return b
}

const span = (poly: Pt[], nx: number, ny: number): [number, number] => {
  let lo = Infinity
  let hi = -Infinity
  for (const p of poly) {
    const v = p.x * nx + p.y * ny
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  return [lo, hi]
}

export const penetration = (a: Pt[], b: Pt[]): number => {
  let min = Infinity
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      const len = Math.hypot(q.x - p.x, q.y - p.y)
      if (len < 1e-6) continue
      const nx = (q.y - p.y) / len
      const ny = -(q.x - p.x) / len
      const [a0, a1] = span(a, nx, ny)
      const [b0, b1] = span(b, nx, ny)
      const depth = Math.min(a1 - b0, b1 - a0)
      if (depth <= 0) return 0
      if (depth < min) min = depth
    }
  }
  return min
}

export const contains = (poly: Pt[], p: Pt): boolean => {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

export const circle = (cx: number, cy: number, r: number, n = 20): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }
  })

export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 },
]
