import { canvasOf, gray, hex, once, tileNoise, wrap } from './noise'

export const W = 512
export const H = 1024
export const [W_GRAIN, H_GRAIN] = [W, H]
let grainField: Float32Array | null = null

const grain = () => {
  if (grainField) return grainField
  const warp = tileNoise(3, 2, 11)
  const warp2 = tileNoise(9, 5, 23)
  const broad = tileNoise(5, 2, 31)
  const fibre = tileNoise(150, 7, 47)
  const pore = tileNoise(256, 28, 59)
  const out = new Float32Array(W * H)
  for (let j = 0; j < H; j++) {
    const v = j / H
    for (let i = 0; i < W; i++) {
      const u = i / W
      const ring = Math.sin((u * 13 + warp(u, v) * 2.9 + warp2(u, v) * 0.55) * Math.PI * 2) * 0.5 + 0.5
      const p = pore(u, v)
      out[j * W + i] =
        0.2 * ring ** 1.5 + 0.38 * broad(u, v) + 0.38 * fibre(u, v) - (p > 0.78 ? (p - 0.78) * 1.3 : 0)
    }
  }
  return (grainField = out)
}


const SPECIES: Record<string, [string, string, string]> = {
  carvalho: ['#a97c4d', '#c99e6c', '#dcb887'],
  freijo: ['#7c4f28', '#a8733f', '#c18d55'],
  nogueira: ['#40261a', '#6a442e', '#876044'],
  ebano: ['#1b1716', '#2c2624', '#3c3532'],
  imbuia: ['#48301f', '#6c4a33', '#86603f'],
}

const woodCache = new Map<string, HTMLCanvasElement>()
export const woodCanvas = (species: string) => {
  const hit = woodCache.get(species)
  if (hit) return hit
  const [a, b, c] = SPECIES[species].map(hex)
  const g = grain()
  const [cv, ctx] = canvasOf(W, H)
  const img = ctx.createImageData(W, H)
  for (let i = 0; i < g.length; i++) {
    const t = Math.max(0, Math.min(1, g[i] * 1.12 + 0.02))
    const [p, q, k] = t < 0.5 ? [a, b, t * 2] : [b, c, t * 2 - 1]
    for (let n = 0; n < 3; n++) img.data[i * 4 + n] = p[n] + (q[n] - p[n]) * k
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  woodCache.set(species, cv)
  return cv
}


export const woodMap = (species: string) => wrap(woodCanvas(species), true)

export const woodBump = once(() => {
  const g = grain()
  return wrap(gray(W, H, (u, v) => g[Math.floor(v * H) * W + Math.floor(u * W)]), false)
})
