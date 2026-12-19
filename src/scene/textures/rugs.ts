import { canvasOf, gray, once, rng, tileNoise, wrap } from './noise'
import { paintPixels } from './floors'
import { weave } from './surfaces'

export type RugStyle = 'borda' | 'redondo' | 'felpudo' | 'losangos' | 'listras'

export const rugMap = (style: RugStyle) => {
  const round = style === 'redondo'
  const [c, ctx] = canvasOf(1024, round ? 1024 : 716)
  const { width: w, height: h } = c
  const fuzz = weave()
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  const dark = (a: number) => `rgba(46,32,28,${a})`
  if (round) {
    for (const [r, t, a] of [[492, 26, 0.34], [440, 7, 0.28], [300, 7, 0.16], [288, 3, 0.16], [150, 7, 0.16]]) {
      ctx.strokeStyle = dark(a)
      ctx.lineWidth = t
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, r, 0, 7)
      ctx.stroke()
    }
  } else if (style === 'borda') {
    for (const x of [0, 1]) {
      const at = (d: number) => (x ? w - d : d)
      for (const [d, t, a] of [[34, 26, 0.36], [74, 6, 0.3], [92, 6, 0.3], [128, 3, 0.2]]) {
        ctx.fillStyle = dark(a)
        ctx.fillRect(at(d) - t / 2, 0, t, h)
      }
    }
    ctx.fillStyle = dark(0.07)
    for (let x = 190; x < w - 180; x += 46) ctx.fillRect(x, 0, 14, h)
  } else if (style === 'losangos') {
    
    const rows = 4
    const cols = 7
    const [dx, dy] = [(w - 120) / cols, h / rows]
    ctx.fillStyle = dark(0.42)
    ctx.fillRect(0, 0, 40, h)
    ctx.fillRect(w - 40, 0, 40, h)
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const cx = 60 + dx * (i + 0.5)
        const cy = dy * (j + 0.5)
        for (const [k, a] of [[0.48, 0.5], [0.34, 0], [0.2, 0.3], [0.08, 0]] as const) {
          ctx.fillStyle = a ? dark(a) : '#fff'
          ctx.beginPath()
          ctx.moveTo(cx, cy - dy * k)
          ctx.lineTo(cx + dx * k, cy)
          ctx.lineTo(cx, cy + dy * k)
          ctx.lineTo(cx - dx * k, cy)
          ctx.fill()
        }
      }
    }
    ctx.fillStyle = 'rgba(255,236,200,.5)'
    for (let i = 1; i < cols; i++) ctx.fillRect(60 + dx * i - 3, 0, 6, h)
  } else if (style === 'listras') {
    ctx.fillStyle = dark(0.5)
    ctx.fillRect(0, 0, w, 40)
    ctx.fillRect(0, h - 40, w, 40)
    const r = rng(11)
    for (let x = 0; x < w; ) {
      const t = 8 + r() * 46
      ctx.fillStyle = dark([0.05, 0.18, 0.32, 0][Math.floor(r() * 4)])
      ctx.fillRect(x, 40, t, h - 80)
      x += t
    }
  } else {
    
    const soft = tileNoise(9, 7, 77)
    const img = ctx.getImageData(0, 0, w, h)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const t = 235 + (soft(i / w, j / h) - 0.5) * 40
      const o = (j * w + i) * 4
      img.data[o] = img.data[o + 1] = img.data[o + 2] = t
    }
    ctx.putImageData(img, 0, 0)
    return wrap(c, true)
  }
  ctx.globalCompositeOperation = 'multiply'
  for (let x = 0; x < w; x += 192) for (let y = 0; y < h; y += 192) ctx.drawImage(fuzz, x, y, 192, 192)
  return wrap(c, true)
}

export const shagBump = once(() => {
  const a = tileNoise(160, 160, 3)
  const b = tileNoise(48, 48, 5)
  return wrap(gray(256, 256, (u, v) => 0.5 + (a(u, v) - 0.5) * 0.9 + (b(u, v) - 0.5) * 0.3), false)
})

export const sisalMap = once(() => {
  const N = 48
  const fib = tileNoise(512, 32, 41)
  const fib2 = tileNoise(32, 512, 43)
  return wrap(paintPixels(512, (u, v) => {
    const x = u * N
    const y = v * N
    const over = (Math.floor(x) + Math.floor(y / 2)) % 2 === 0
    const body = over ? Math.sin((x % 1) * Math.PI) : Math.sin(((y / 2) % 1) * Math.PI)
    const t = body * 46 + ((over ? fib(u, v) : fib2(u, v)) - 0.5) * 50
    return [150 + t, 124 + t * 0.92, 86 + t * 0.75]
  }), true)
})

export const corkMap = once(() => {
  const a = tileNoise(180, 180, 21)
  const b = tileNoise(60, 60, 25)
  const d = tileNoise(400, 400, 27)
  return wrap(paintPixels(512, (u, v) => {
    const t = (a(u, v) - 0.5) * 70 + (b(u, v) - 0.5) * 30 - (d(u, v) > 0.8 ? 60 : 0)
    return [176 + t, 128 + t * 0.85, 82 + t * 0.6]
  }), true)
})
