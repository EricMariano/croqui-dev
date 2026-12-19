import { CanvasTexture, MirroredRepeatWrapping, RepeatWrapping, SRGBColorSpace, NoColorSpace } from 'three'

export const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

export const smooth = (t: number) => t * t * (3 - 2 * t)

export const tileNoise = (px: number, py: number, seed: number) => {
  const r = rng(seed)
  const g = Float32Array.from({ length: px * py }, () => r())
  return (u: number, v: number) => {
    const x = (((u * px) % px) + px) % px
    const y = (((v * py) % py) + py) % py
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const fx = smooth(x - xi)
    const fy = smooth(y - yi)
    const x1 = (xi + 1) % px
    const y1 = (yi + 1) % py
    const a = g[yi * px + xi] + (g[yi * px + x1] - g[yi * px + xi]) * fx
    const b = g[y1 * px + xi] + (g[y1 * px + x1] - g[y1 * px + xi]) * fx
    return a + (b - a) * fy
  }
}

export const canvasOf = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const
}

export type RGB = [number, number, number]
export const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB

export const wrap = (c: HTMLCanvasElement, color: boolean, mirrored = false) => {
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = mirrored ? MirroredRepeatWrapping : RepeatWrapping
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace
  t.anisotropy = 8
  return t
}

export const gray = (w: number, h: number, f: (u: number, v: number) => number) => {
  const [c, ctx] = canvasOf(w, h)
  const img = ctx.createImageData(w, h)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const v = Math.max(0, Math.min(255, f(i / w, j / h) * 255))
      const o = (j * w + i) * 4
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v
      img.data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

export const once = <T>(make: () => T) => {
  let v: T | undefined
  return () => (v ??= make())
}
