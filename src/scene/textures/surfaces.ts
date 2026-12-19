import { gray, once, tileNoise, wrap } from './noise'

export const weave = once(() => {
  const slubX = tileNoise(16, 64, 5)
  const slubY = tileNoise(64, 16, 9)
  const fuzz = tileNoise(256, 256, 13)
  const N = 24
  return gray(384, 384, (u, v) => {
    const x = u * N
    const y = v * N
    const over = (Math.floor(x) + Math.floor(y)) % 2 === 0
    const fx = Math.sin((x % 1) * Math.PI)
    const fy = Math.sin((y % 1) * Math.PI)
    const body = over ? fx * (0.72 + 0.28 * fy) : fy * (0.72 + 0.28 * fx)
    const slub = over ? slubY(u, v) : slubX(u, v)
    return 0.46 + body * 0.36 + (slub - 0.5) * 0.24 + (fuzz(u, v) - 0.5) * 0.14
  })
})
export const weaveMap = once(() => wrap(weave(), true))
export const weaveBump = once(() => wrap(weave(), false))

export const brushed = once(() => {
  const a = tileNoise(4, 256, 3)
  const b = tileNoise(12, 128, 7)
  return wrap(gray(256, 256, (u, v) => 0.62 + (a(u, v) - 0.5) * 0.5 + (b(u, v) - 0.5) * 0.2), false)
})

export const plasterBump = once(() => {
  const a = tileNoise(24, 24, 3)
  const b = tileNoise(90, 90, 7)
  return wrap(gray(256, 256, (u, v) => 0.5 + (a(u, v) - 0.5) * 0.4 + (b(u, v) - 0.5) * 0.5), false, true)
})
