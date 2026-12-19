import { canvasOf, rng, tileNoise, wrap, hex, type RGB } from './noise'
import { H, H_GRAIN, W, W_GRAIN, woodCanvas } from './wood'

export const FLOOR_TILE = 2.4

const planks = (species: string, rows: number, perRow: number, gap: string) => {
  const S = 1024
  const src = woodCanvas(species)
  const [c, ctx] = canvasOf(S, S)
  const r = rng(species.length * 97 + rows)
  const ph = S / rows
  const pl = S / perRow
  for (let j = 0; j < rows; j++) {
    const shift = ((j * 0.37 + r() * 0.12) % 1) * pl
    for (let k = -1; k < perRow - 1; k++) {
      const x = k * pl + shift
      const tone = 0.86 + r() * 0.26
      const su = r() * (W - 130)
      const sv = r() * (H - 560)
      const paint = (px: number) => {
        ctx.save()
        ctx.beginPath()
        ctx.rect(px, j * ph, pl, ph)
        ctx.clip()
        ctx.translate(px, (j + 1) * ph)
        ctx.rotate(-Math.PI / 2)
        ctx.filter = 'none'
        ctx.drawImage(src, su, sv, 130, 560, 0, 0, ph, pl)
        ctx.fillStyle = tone < 1 ? `rgba(30,14,4,${(1 - tone) * 1.3})` : `rgba(255,240,215,${(tone - 1) * 1.2})`
        ctx.fillRect(0, 0, ph, pl)
        ctx.restore()
        ctx.fillStyle = gap
        ctx.fillRect(px, j * ph, 2, ph)
        ctx.fillRect(px, j * ph, pl, 1.6)
        ctx.fillStyle = 'rgba(255,244,225,.12)'
        ctx.fillRect(px + 2, j * ph + 1.6, pl - 2, 1.2)
      }
      paint(x)
      if (x < 0) paint(x + S)
    }
  }
  return c
}

const cement = () => {
  const a = tileNoise(4, 4, 91)
  const b = tileNoise(13, 13, 17)
  const d = tileNoise(220, 220, 71)
  const [c, ctx] = canvasOf(1024, 1024)
  const img = ctx.createImageData(1024, 1024)
  for (let j = 0; j < 1024; j++) {
    for (let i = 0; i < 1024; i++) {
      const u = i / 1024
      const v = j / 1024
      const t = (a(u, v) - 0.5) * 26 + (b(u, v) - 0.5) * 16 + (d(u, v) - 0.5) * 13
      const o = (j * 1024 + i) * 4
      img.data[o] = 184 + t
      img.data[o + 1] = 179 + t
      img.data[o + 2] = 172 + t * 0.95
      img.data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export const paintPixels = (S: number, f: (u: number, v: number) => RGB) => {
  const [c, ctx] = canvasOf(S, S)
  const img = ctx.createImageData(S, S)
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const [r, g, b] = f(i / S, j / S)
      const o = (j * S + i) * 4
      img.data[o] = r
      img.data[o + 1] = g
      img.data[o + 2] = b
      img.data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

const tiles = (base: string, n: number, grout: string, o: { spread?: number; grain?: number; vein?: boolean; seed?: number } = {}) => {
  const S = 1024
  const [br, bg, bb] = hex(base)
  const [gr, gg, gb] = hex(grout)
  const cloud = tileNoise(6 * n, 6 * n, (o.seed ?? 3) + 5)
  const fine = tileNoise(256, 256, (o.seed ?? 3) + 9)
  const warp = tileNoise(4, 4, 61)
  const warp2 = tileNoise(11, 11, 67)
  const line = 1.6 / S
  return paintPixels(S, (u, v) => {
    const cu = u * n
    const cv = v * n
    const [iu, iv] = [Math.floor(cu), Math.floor(cv)]
    const [fu, fv] = [cu - iu, cv - iv]
    if (fu < line * n || fv < line * n) return [gr, gg, gb]
    const id = iu * 17 + iv * 131
    let t = (hash(id) - 0.5) * (o.spread ?? 10) + (cloud(u, v) - 0.5) * 9 + (fine(u, v) - 0.5) * (o.grain ?? 8)
    if (o.vein) {
      const a = hash(id + 3) * Math.PI
      const x = fu * Math.cos(a) + fv * Math.sin(a)
      const w = warp((u + hash(id + 5)) % 1, (v + hash(id + 7)) % 1) * 3.2 + warp2(u, v) * 0.8
      const s = Math.abs(Math.sin((x * 2.1 + w) * Math.PI))
      t -= (s < 0.06 ? (0.06 - s) * 900 : 0) + (s < 0.3 ? (0.3 - s) * 26 : 0)
    }
    return [br + t, bg + t, bb + t * 0.96]
  })
}

const herringbone = () => {
  const S = 1024
  const C = 24
  const n = 6
  const W = S / C
  const src = woodCanvas('carvalho')
  const [c, ctx] = canvasOf(S, S)
  const r = rng(29)
  const plank = (x: number, y: number, along: boolean) => {
    const [pw, ph] = along ? [n * W, W] : [W, n * W]
    if (x > S || y > S || x + pw < 0 || y + ph < 0) return
    const tone = 0.86 + r() * 0.26
    const su = r() * (W_GRAIN - 130)
    const sv = r() * (H_GRAIN - 560)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, pw, ph)
    ctx.clip()
    if (along) {
      ctx.translate(x, y + ph)
      ctx.rotate(-Math.PI / 2)
      ctx.drawImage(src, su, sv, 130, 560, 0, 0, ph, pw)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    } else ctx.drawImage(src, su, sv, 130, 560, x, y, pw, ph)
    ctx.fillStyle = tone < 1 ? `rgba(30,14,4,${(1 - tone) * 1.3})` : `rgba(255,240,215,${(tone - 1) * 1.2})`
    ctx.fillRect(x, y, pw, ph)
    ctx.restore()
    ctx.fillStyle = 'rgba(60,32,12,.6)'
    ctx.fillRect(x, y, pw, 1.4)
    ctx.fillRect(x, y, 1.4, ph)
  }
  
  for (let b = -8; b <= 8; b++) {
    for (let k = -2 * C; k <= 2 * C; k++) {
      const x0 = k + b * n
      const y0 = k - b * n
      plank(x0 * W, y0 * W, true)
      plank((x0 + n) * W, (y0 - n + 1) * W, false)
    }
  }
  return c
}

const terrazzo = () => {
  const S = 1024
  const base = tiles('#d6d0c5', 2, '#c9c2b6', { spread: 4, grain: 6, seed: 41 })
  const ctx = base.getContext('2d')!
  const r = rng(53)
  const CHIPS = ['#4a4849', '#efebe4', '#b8684c', '#8b8d8f', '#2c2b2d', '#c9a77c', '#f7f4ee']
  for (let i = 0; i < 9000; i++) {
    const x = r() * S
    const y = r() * S
    const size = 1.5 + r() ** 3 * 9
    ctx.fillStyle = CHIPS[Math.floor(r() * CHIPS.length)]
    const sides = 4 + Math.floor(r() * 3)
    const turn = r() * 6.3
    for (const [dx, dy] of [[0, 0], [-S, 0], [S, 0], [0, -S], [0, S]]) {
      if ((dx && Math.abs(x + dx - S / 2) > S / 2 + size) || (dy && Math.abs(y + dy - S / 2) > S / 2 + size)) continue
      ctx.beginPath()
      for (let k = 0; k < sides; k++) {
        const a = turn + (k / sides) * 6.283
        const q = size * (0.6 + r() * 0.5)
        ctx.lineTo(x + dx + Math.cos(a) * q, y + dy + Math.sin(a) * q)
      }
      ctx.fill()
    }
  }
  return base
}

const hydraulic = () => {
  const S = 1024
  const n = 12
  const T = S / n
  const [c, ctx] = canvasOf(S, S)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = i * T
      const y = j * T
      ctx.fillStyle = '#e6dece'
      ctx.fillRect(x, y, T, T)
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, T, T)
      ctx.clip()
      ctx.fillStyle = '#2f5561'
      for (const [cx, cy] of [[x, y], [x + T, y], [x, y + T], [x + T, y + T]]) {
        ctx.beginPath()
        ctx.arc(cx, cy, T * 0.34, 0, 7)
        ctx.fill()
      }
      ctx.fillStyle = '#e6dece'
      for (const [cx, cy] of [[x, y], [x + T, y], [x, y + T], [x + T, y + T]]) {
        ctx.beginPath()
        ctx.arc(cx, cy, T * 0.18, 0, 7)
        ctx.fill()
      }
      ctx.fillStyle = '#b8684c'
      ctx.beginPath()
      ctx.moveTo(x + T / 2, y + T * 0.2)
      ctx.lineTo(x + T * 0.8, y + T / 2)
      ctx.lineTo(x + T / 2, y + T * 0.8)
      ctx.lineTo(x + T * 0.2, y + T / 2)
      ctx.fill()
      ctx.fillStyle = '#e6dece'
      ctx.beginPath()
      ctx.arc(x + T / 2, y + T / 2, T * 0.09, 0, 7)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = 'rgba(90,80,70,.55)'
      ctx.fillRect(x, y, T, 1.4)
      ctx.fillRect(x, y, 1.4, T)
    }
  }
  
  const wear = tileNoise(40, 40, 7)
  const img = ctx.getImageData(0, 0, S, S)
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const t = (wear(i / S, j / S) - 0.5) * 22
      const o = (j * S + i) * 4
      for (let k = 0; k < 3; k++) img.data[o + k] += t
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

const carpet = () => {
  const a = tileNoise(512, 512, 19)
  const b = tileNoise(40, 40, 23)
  return paintPixels(1024, (u, v) => {
    const t = (a(u, v) - 0.5) * 38 + (b(u, v) - 0.5) * 10
    return [107 + t, 106 + t, 110 + t]
  })
}

export const floorMap = (id: string) => {
  switch (id) {
    case 'piso-tauari': return wrap(planks('freijo', 14, 2, 'rgba(38,18,6,.65)'), true)
    case 'piso-imbuia': return wrap(planks('imbuia', 12, 2, 'rgba(18,8,4,.7)'), true)
    case 'piso-espinha': return wrap(herringbone(), true)
    case 'piso-cimento': return wrap(cement(), true)
    case 'piso-porcelanato': return wrap(tiles('#e3ded5', 4, '#cfc8bd', { spread: 6, grain: 5 }), true)
    case 'piso-porcelanato-grafite': return wrap(tiles('#5d5e62', 4, '#47484c', { spread: 6, grain: 7, seed: 13 }), true)
    case 'piso-marmore': return wrap(tiles('#ecebe7', 3, '#dcd9d3', { spread: 5, grain: 4, vein: true, seed: 31 }), true)
    case 'piso-granilite': return wrap(terrazzo(), true)
    case 'piso-ceramica': return wrap(tiles('#b46a4d', 8, '#8f7b6c', { spread: 26, grain: 12, seed: 7 }), true)
    case 'piso-hidraulico': return wrap(hydraulic(), true)
    case 'piso-carpete': return wrap(carpet(), true)
    default: return wrap(planks('carvalho', 16, 2, 'rgba(70,40,16,.55)'), true)
  }
}

export const FLOOR_ROUGH: Record<string, number> = {
  'piso-cimento': 0.72, 'piso-porcelanato': 0.28, 'piso-porcelanato-grafite': 0.3, 'piso-marmore': 0.16,
  'piso-granilite': 0.34, 'piso-ceramica': 0.62, 'piso-hidraulico': 0.55, 'piso-carpete': 1,
}
