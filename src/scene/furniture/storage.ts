import * as M from '../materials'
import { plannedOf, type Kind } from '../../model/catalog'
import { BACK, BOARD, depthOf, facade, type Panel } from '../../model/planned'
import { finish } from '../../model/finishes'
import { PlaneGeometry, SphereGeometry, type Material } from 'three'
import { pot } from './helpers'
import { books, vase } from './props'
import { lathe, rng, type Dim, type Finish, type Parts, type Vec } from './parts'

export const shelfTall = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const board = M.wood(f.prateleiras)
  const steel = M.metal(f.estrutura)
  const t = 0.022
  const up = h / 1.82
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) p.box([t, h, t], steel, [x * (w / 2 - t / 2), h / 2, z * (d / 2 - t / 2)], { r: 0.003 })
    for (const y of [0.1, h - 0.03]) p.box([t * 0.8, t * 0.8, d - t], steel, [x * (w / 2 - t / 2), y, 0], { r: 0.003 })
  }
  for (const y of TALL) p.box([w - 2 * t - 0.002, 0.024, d - 0.006], board, [0, y * up, 0], { r: 0.003 })
  const run = Math.hypot(w - t, 0.78 * up)
  const tilt = Math.atan2(0.78 * up, w - t)
  for (const s of [-1, 1]) p.box([run, 0.012, 0.003], steel, [0, 1.36 * up, -d / 2 + 0.006], { r: 0.001, rot: [0, 0, s * tilt] })
}
const TALL = [0.12, 0.53, 0.95, 1.37, 1.78]

export const shelfLow = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.wood(f.corpo)
  const t = 0.022
  const side = h - 0.09
  const mid = 0.065 + side / 2
  p.box([w, t + 0.004, d], b, [0, h - 0.013, 0], { r: 0.004 })
  for (const x of [-w / 2 + t / 2, -w / 6, w / 6, w / 2 - t / 2]) p.box([t, side, d - 0.008], b, [x, mid, 0], { grain: 'y', r: 0.003 })
  p.box([w - t, t, d - 0.01], b, [0, 0.075, 0], { r: 0.003 })
  p.box([w - t, t, d - 0.02], b, [0, mid, 0], { r: 0.003 })
  p.box([w - 0.02, h - 0.1, 0.008], b, [0, mid, -d / 2 + 0.008], { grain: 'x', r: 0.001 })
  p.box([w - 0.08, 0.064, d - 0.07], M.plain('rodape-movel', '#2b2422', 0.8), [0, 0.032, -0.01], { r: 0.002 })
}

export const drawers = (f: Finish, p: Parts) => {
  const b = M.wood(f.corpo)
  const pull = M.metal(f.puxador)
  const inside = M.plain('vao', '#1c1614', 0.95)
  p.box([0.4, 0.02, 0.48], b, [0, 0.589, 0], { r: 0.004, grain: 'x' })
  for (const s of [-1, 1]) p.box([0.018, 0.52, 0.47], b, [s * 0.191, 0.319, -0.004], { grain: 'y', r: 0.002 })
  p.box([0.364, 0.52, 0.44], inside, [0, 0.319, -0.014], { r: 0.001 })
  let y = 0.062
  for (const h of [0.226, 0.142, 0.142]) {
    p.box([0.358, h, 0.018], b, [0, y + h / 2, 0.221], { grain: 'x', r: 0.0025 })
    p.box([0.13, 0.009, 0.009], pull, [0, y + h - 0.035, 0.2355], { r: 0.004 })
    y += h + 0.004
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.rod(0.016, 0.058, pull, [x * 0.16, 0.029, z * 0.19], { top: 0.019, seg: 16 })
}

export const shelfWall = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  p.box([w, h, d], M.wood(f.tabua), [0, h / 2, 0], { r: 0.003, grain: 'x' })
}

export const fileCabinet = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.casing(f.corpo)
  const steel = M.metal('aco')
  p.box([w, h - 0.02, d - 0.02], b, [0, 0.01 + h / 2, -0.01], { r: 0.004 })
  p.box([w - 0.02, 0.02, d - 0.05], M.plain('rodape-movel', '#2b2422', 0.8), [0, 0.01, -0.01], { r: 0.002 })
  p.box([w - 0.012, h - 0.04, 0.003], M.plain('vao', '#1c1614', 0.95), [0, 0.01 + h / 2, d / 2 - 0.019], { r: 0.001, seg: 1 })
  const n = Math.max(2, Math.round(h / 0.34))
  const each = (h - 0.04) / n
  for (let i = 0; i < n; i++) {
    const y = 0.03 + each * (i + 0.5)
    p.box([w - 0.016, each - 0.006, 0.017], b, [0, y, d / 2 - 0.0095], { r: 0.003 })
    p.box([0.12, 0.014, 0.016], steel, [0, y + each * 0.2, d / 2 + 0.005], { r: 0.005 })
    p.box([0.075, 0.034, 0.002], steel, [0, y + each * 0.2 + 0.042, d / 2], { r: 0.0008, seg: 1 })
    p.box([0.066, 0.025, 0.002], M.plain('papel', '#f4f1ea', 0.9), [0, y + each * 0.2 + 0.042, d / 2 + 0.001], { r: 0.0008, seg: 1 })
  }
}

export const plannedUnit = (f: Finish, p: Parts, _: Dim, k: Kind) => {
  const it = plannedOf(k)!
  const { W, bays, uprights, tops } = facade(it)
  const body = M.wood(f.corpo)
  const face = M.wood(f.frentes)
  const pull = M.metal(f.puxador)
  const dark = M.plain('vao', '#1c1614', 0.95)
  const paint = finish('paint', f.nicho)
  const niche = M.plain(`nicho-${paint.id}`, paint.swatch, 0.85)
  const deep = depthOf(it.d)
  const D = it.d * 10
  const back = -it.d * 5
  
  const slab = (r: Panel, a: number, b: number, mat: Material, grain: 'x' | 'y' | 'z') =>
    p.box([(r.x1 - r.x0) / 1000, (r.z1 - r.z0) / 1000, (b - a) / 1000], mat,
      [((r.x0 + r.x1) / 2 - W / 2) / 1000, (r.z0 + r.z1) / 2000, (back + (a + b) / 2) / 1000], { r: 0.002, grain })
  for (const t of tops) slab(t, 0, D, body, 'x')
  for (const u of uprights) slab({ x0: u.x, x1: u.x + BOARD, z0: 0, z1: u.z1 }, 0, BACK + deep, body, 'y')
  for (const b of bays) {
    const inner = { x0: b.in0, x1: b.in1 }
    const cx = (b.in0 + b.in1) / 2 - W / 2
    if (b.base !== undefined) {
      slab({ ...inner, z0: b.base, z1: b.base + BOARD }, 0, BACK + deep, body, 'x')
      if (b.base) slab({ ...inner, z0: 0, z1: b.base }, 20, deep - 30, M.plain('rodape-movel', '#2b2422', 0.8), 'x')
    }
    for (const z of b.boards) slab({ ...inner, z0: z, z1: z + BOARD }, 0, BACK + deep, body, 'x')
    if (b.rail) slab({ ...inner, z0: b.top - 150, z1: b.top }, 0, BOARD, body, 'x')
    for (const c of b.cells) {
      if (c.fill === 'vao') continue
      slab({ ...inner, z0: c.back[0], z1: c.back[1] }, 0, BACK, c.faces.length ? dark : c.fill === 'nicho' ? niche : body, 'y')
      if (c.faces.length) slab({ ...inner, z0: c.b0 + 2, z1: c.b1 - 2 }, deep - 4, deep, dark, 'y')
      else if (c.fill === 'sapateira') {
        
        const [L, a] = [deep - 20, 0.26]
        for (const z of c.shelves) {
          const [cy, cz] = [z + BOARD / 2 + (Math.sin(a) * L) / 2, back + BACK + L / 2]
          p.box([(b.in1 - b.in0 - 2) / 1000, BOARD / 1000, L / 1000], body, [cx / 1000, cy / 1000, cz / 1000], { r: 0.002, grain: 'x', rot: [a, 0, 0] })
          const [fy, fz] = [cy - (Math.sin(a) * L) / 2, cz + (Math.cos(a) * L) / 2]
          p.box([(b.in1 - b.in0 - 2) / 1000, 0.04, BOARD / 1000], body, [cx / 1000, (fy + 20) / 1000, fz / 1000], { r: 0.002, grain: 'x' })
        }
      } else for (const z of c.shelves) slab({ ...inner, z0: z, z1: z + BOARD }, BACK, deep - 20, body, 'x')
      if (c.rod !== undefined) p.rod(0.0125, (b.in1 - b.in0 - 4) / 1000, M.metal('aco'), [cx / 1000, c.rod / 1000, (back + BACK + deep / 2) / 1000], { rot: [0, 0, Math.PI / 2], seg: 16 })
      for (const q of c.faces) {
        const door = q.type === 'porta'
        slab(q, BACK + deep + 2, D, face, door ? 'y' : 'x')
        const high = q.z1 - q.z0
        const len = Math.min(160, (door ? high : q.x1 - q.x0) * 0.5)
        
        const z = door ? (it.hung ? q.z0 + 40 + len / 2 : Math.min(q.z1 - 40 - len / 2, Math.max(1000, q.z0 + len)))
          : q.type === 'basculante' ? q.z0 + Math.min(40, high / 2) : q.z1 - Math.min(40, high / 2)
        const x = q.hinge === 'left' ? q.x1 - 35 : q.hinge === 'right' ? q.x0 + 35 : (q.x0 + q.x1) / 2
        const size: Vec = door ? [0.009, len / 1000, 0.009] : [len / 1000, 0.009, 0.009]
        const at: Vec = [(x - W / 2) / 1000, z / 1000, it.d / 200 + 0.014]
        p.box(size, pull, at, { r: 0.004 })
        for (const e of [-1, 1]) {
          const off = (e * (len / 2 - 12)) / 1000
          p.box([0.007, 0.007, 0.016], pull, [at[0] + (door ? 0 : off), at[1] + (door ? off : 0), it.d / 200 + 0.006], { r: 0.002, seg: 1 })
        }
      }
    }
  }
}

export const pegboard = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const board = M.wood(f.painel)
  const steel = M.metal(f.ganchos)
  const t = 0.012
  const zb = -d / 2 + Math.min(0.02, Math.max(0, d - t)) + t / 2
  p.box([w, h, t], board, [0, h / 2, zb], { r: 0.002, grain: 'x' })
  const g = new PlaneGeometry(w - 0.03, h - 0.03)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.025 + 0.5, pos.getY(i) / 0.025 + 0.5)
  const front = zb + t / 2
  p.add(g, M.holes(), [0, h / 2, front + 0.0006])
  const room = d / 2 - front
  if (room < 0.03) return
  
  const sw = Math.min(0.3, w * 0.4)
  const sd = Math.min(0.1, room - 0.005)
  const sx = -w / 2 + 0.03 + sw / 2
  const sy = h * 0.42
  p.box([sw, 0.012, sd], board, [sx, sy, front + sd / 2], { r: 0.002 })
  for (const s of [-1, 1]) p.box([0.006, 0.05, sd * 0.8], steel, [sx + s * (sw / 2 - 0.03), sy - 0.03, front + sd * 0.4], { r: 0.002, seg: 1 })
  p.add(lathe([[0, 0], [0.028, 0], [0.03, 0.09], [0.027, 0.09], [0.025, 0.006], [0, 0.006]], 24), M.plain('pote-lapis', '#e2d6c2', 0.6), [sx - sw * 0.25, sy + 0.006, front + sd / 2])
  ;['#2d4b8c', '#b23a2a', '#e0b23f', '#232326'].forEach((c, i) =>
    p.rod(0.0035, 0.13, M.plain(`lapis${c}`, c, 0.5), [sx - sw * 0.25 + (i - 1.5) * 0.008, sy + 0.07, front + sd / 2 + (i % 2 ? 0.006 : -0.006)], { rot: [(i - 1.5) * 0.08, 0, (i - 1.5) * 0.12], seg: 8 }))
  const r = Math.min(0.045, sd / 2 - 0.005)
  pot(p, r, r * 1.6, M.ceramic('porcelana'), [sx + sw * 0.22, sy + 0.006, front + sd / 2])
  p.add(new SphereGeometry(r * 1.05, 14, 10), M.leaf('#5c9059'), [sx + sw * 0.22, sy + 0.006 + r * 1.9, front + sd / 2])
  const hx = w / 2 - 0.05 - Math.min(0.16, w * 0.25)
  for (let i = 0; i < 3; i++) {
    const x = hx + i * Math.min(0.06, w * 0.08)
    const reach = Math.min(0.05, room - 0.01)
    p.rod(0.0025, reach, steel, [x, h * 0.72, front + reach / 2], { rot: [Math.PI / 2, 0, 0], seg: 8 })
    p.rod(0.0025, 0.025, steel, [x, h * 0.72 + 0.0125, front + reach], { seg: 8 })
  }
  const bw = Math.min(0.16, w * 0.3)
  const bd = Math.min(0.07, room - 0.008)
  const by = h * 0.18
  const bx = w / 2 - 0.04 - bw / 2
  for (const s of [-1, 1]) {
    p.box([bw, 0.004, 0.004], steel, [bx, by + 0.045 * (s + 1), front + bd], { r: 0.001, seg: 1 })
    p.box([0.004, 0.09, 0.004], steel, [bx + (s * bw) / 2, by + 0.045, front + bd], { r: 0.001, seg: 1 })
    p.box([0.004, 0.004, bd], steel, [bx + (s * bw) / 2, by + 0.09, front + bd / 2], { r: 0.001, seg: 1 })
  }
  p.box([bw, 0.004, bd], steel, [bx, by, front + bd / 2], { r: 0.001, seg: 1 })
  p.box([bw * 0.8, 0.06, bd * 0.7], M.plain('rolo-fita', '#d9cdb8', 0.8), [bx, by + 0.032, front + bd / 2], { r: 0.01, seg: 2 })
}

export const niche = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.wood(f.corpo)
  const t = Math.min(0.018, w / 6, h / 6)
  p.box([w, t, d], b, [0, h - t / 2, 0], { r: 0.002, grain: 'x' })
  p.box([w, t, d], b, [0, t / 2, 0], { r: 0.002, grain: 'x' })
  for (const s of [-1, 1]) p.box([t, h - 2 * t, d], b, [s * (w / 2 - t / 2), h / 2, 0], { r: 0.002, grain: 'y' })
  p.box([w - 2 * t, h - 2 * t, 0.005], b, [0, h / 2, -d / 2 + 0.0025], { r: 0.001, seg: 1 })
}

export const cubbies = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.wood(f.corpo)
  const T = 0.035
  const t = 0.016
  const nc = Math.max(1, Math.round((w - T) / 0.37))
  const nr = Math.max(1, Math.round((h - T) / 0.37))
  for (const y of [T / 2, h - T / 2]) p.box([w, T, d], b, [0, y, 0], { r: 0.003, grain: 'x' })
  for (const s of [-1, 1]) p.box([T, h - 2 * T, d], b, [s * (w / 2 - T / 2), h / 2, 0], { r: 0.003, grain: 'y' })
  p.box([w - 2 * T, h - 2 * T, 0.004], b, [0, h / 2, -d / 2 + 0.002], { r: 0.001, seg: 1 })
  const [iw, ih] = [w - 2 * T, h - 2 * T]
  for (let i = 1; i < nc; i++) p.box([t, ih, d - 0.006], b, [-w / 2 + T + (iw * i) / nc, h / 2, 0.003], { r: 0.002, grain: 'y' })
  for (let j = 1; j < nr; j++) p.box([iw, t, d - 0.006], b, [0, T + (ih * j) / nr, 0.003], { r: 0.002, grain: 'x' })
  const r = rng(nc * 7 + nr * 13)
  const BOXES = ['linho', 'grafite', 'oliva', 'terracota']
  for (let i = 0; i < nc; i++) {
    for (let j = 0; j < nr; j++) {
      const x0 = -w / 2 + T + (iw * i) / nc + (i ? t / 2 : 0)
      const x1 = -w / 2 + T + (iw * (i + 1)) / nc - (i < nc - 1 ? t / 2 : 0)
      const y0 = T + (ih * j) / nr + (j ? t / 2 : 0)
      const y1 = T + (ih * (j + 1)) / nr - (j < nr - 1 ? t / 2 : 0)
      const [cw, ch] = [x1 - x0, y1 - y0]
      const pick = r()
      if (ch < 0.14 || cw < 0.12) continue
      if (pick < 0.38) books(p, x0 + 0.01, x0 + cw * 0.75, y0, Math.min(0, d / 2 - 0.09), r, Math.min(0.27, ch - 0.03))
      else if (pick < 0.62) p.box([cw - 0.03, ch - 0.03, d - 0.05], M.fabric(BOXES[Math.floor(r() * BOXES.length)]), [(x0 + x1) / 2, y0 + (ch - 0.03) / 2, 0.01], { r: 0.012, seg: 3, cloth: true })
      else if (pick < 0.78) vase(p, (x0 + x1) / 2, y0, 0, Math.min(1, (ch - 0.03) / 0.21), ['#d8d0c4', '#a8553c', '#3f5f93'][Math.floor(r() * 3)])
    }
  }
}

const LADDER = { w: 0.6, d: 0.4, h: 1.8 }
const ladderFront = (y: number) => LADDER.d / 2 - 0.02 - (LADDER.d - 0.04) * (y / LADDER.h)
const LADDER_SHELVES = [0.25, 0.65, 1.04, 1.4, 1.74]
export const ladder = (f: Finish, p: Parts) => {
  const b = M.wood(f.corpo)
  const { w, d, h } = LADDER
  const len = Math.hypot(h, d - 0.04)
  const lean = Math.atan2(d - 0.04, h)
  for (const s of [-1, 1]) p.box([0.035, len, 0.045], b, [s * (w / 2 - 0.0175), h / 2, 0], { r: 0.005, rot: [-lean, 0, 0] })
  const back = -d / 2 + 0.01
  for (const y of LADDER_SHELVES) {
    const z = ladderFront(y)
    p.box([w - 0.07, 0.02, z - back], b, [0, y, (z + back) / 2], { r: 0.003, grain: 'x' })
    p.box([w - 0.07, 0.03, 0.012], b, [0, y + 0.015, back + 0.006], { r: 0.002, grain: 'x' })
  }
}

export const pedestalRoll = (f: Finish, p: Parts) => {
  const b = M.wood(f.corpo)
  const pull = M.metal(f.puxador)
  const rubber = M.plain('borracha', '#1d1c1f', 0.75)
  p.box([0.4, 0.55, 0.45], b, [0, 0.345, -0.025], { r: 0.004, grain: 'y' })
  p.box([0.364, 0.53, 0.004], M.plain('vao', '#1c1614', 0.95), [0, 0.345, 0.2], { r: 0.001, seg: 1 })
  let y = 0.075
  for (const hh of [0.12, 0.13, 0.27]) {
    p.box([0.394, hh - 0.004, 0.018], b, [0, y + hh / 2, 0.21], { r: 0.0025, grain: 'x' })
    p.box([0.15, 0.008, 0.012], pull, [0, y + hh - 0.02, 0.225], { r: 0.003 })
    y += hh
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    p.box([0.03, 0.03, 0.04], pull, [x * 0.16, 0.058, z * 0.19], { r: 0.006 })
    p.rod(0.024, 0.022, rubber, [x * 0.16, 0.025, z * 0.19 + 0.012], { rot: [0, 0, Math.PI / 2], seg: 18 })
  }
}

export const sideboard = (f: Finish, p: Parts) => {
  const b = M.wood(f.corpo)
  const steel = M.metal(f.pes)
  p.box([1.4, 0.025, 0.4], b, [0, 0.7675, 0], { r: 0.004, grain: 'x' })
  p.box([1.4, 0.55, 0.37], b, [0, 0.48, -0.015], { r: 0.003, grain: 'y' })
  for (let x = -0.68; x <= 0.681; x += 0.04) p.box([0.03, 0.53, 0.014], b, [x, 0.48, 0.178], { r: 0.005, grain: 'y' })
  for (const x of [-0.35, 0, 0.35]) p.box([0.004, 0.53, 0.004], M.plain('vao', '#1c1614', 0.95), [x + 0.02, 0.48, 0.186], { r: 0.001, seg: 1 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.rod(0.011, 0.205, steel, [x * 0.64, 0.1025, z * 0.15], { top: 0.017, seg: 14 })
}

export const vitrine = (f: Finish, p: Parts) => {
  const b = M.wood(f.corpo)
  const pull = M.metal(f.puxador)
  const dark = M.plain('vao', '#1c1614', 0.95)
  for (const s of [-1, 1]) p.box([0.02, 1.84, 0.4], b, [s * 0.39, 0.98, 0], { r: 0.003, grain: 'y' })
  p.box([0.8, 0.025, 0.4], b, [0, 1.8875, 0], { r: 0.003, grain: 'x' })
  p.box([0.76, 0.02, 0.38], b, [0, 0.07, -0.01], { r: 0.002, grain: 'x' })
  p.box([0.76, 1.82, 0.006], b, [0, 0.97, -0.197], { r: 0.001, seg: 1 })
  p.box([0.74, 0.06, 0.34], M.plain('rodape-movel', '#2b2422', 0.8), [0, 0.03, -0.02], { r: 0.002 })
  for (const y of [0.8, 1.2, 1.55]) p.box([0.76, 0.018, 0.36], b, [0, y, -0.01], { r: 0.002, grain: 'x' })
  p.box([0.76, 0.7, 0.3], dark, [0, 0.43, -0.03], { r: 0.001, seg: 1 })
  for (const s of [-1, 1]) {
    const x = s * 0.19
    p.box([0.376, 0.72, 0.018], b, [x, 0.44, 0.191], { r: 0.002, grain: 'y' })
    p.box([0.008, 0.12, 0.008], pull, [s * 0.025, 0.7, 0.207], { r: 0.003 })
    
    const [y0, y1] = [0.82, 1.875]
    const fw = 0.035
    for (const yy of [y0 + fw / 2, y1 - fw / 2]) p.box([0.376, fw, 0.02], b, [x, yy, 0.19], { r: 0.002, grain: 'x' })
    for (const xx of [x - 0.188 + fw / 2, x + 0.188 - fw / 2]) p.box([fw, y1 - y0, 0.02], b, [xx, (y0 + y1) / 2, 0.19], { r: 0.002, grain: 'y' })
    p.box([0.376 - 2 * fw, y1 - y0 - 2 * fw, 0.004], M.glass(), [x, (y0 + y1) / 2, 0.19], { r: 0.001, seg: 1 })
    p.box([0.008, 0.12, 0.008], pull, [s * 0.025, 1.0, 0.207], { r: 0.003 })
  }
  const r = rng(5)
  books(p, -0.36, 0.08, 0.809, -0.06, r, 0.3)
  vase(p, 0.22, 0.809, -0.04, 1, '#d8d0c4')
  books(p, 0.02, 0.36, 1.209, -0.06, r, 0.28)
  vase(p, -0.2, 1.209, -0.04, 1.1, '#3f5f93')
  books(p, -0.36, -0.06, 1.559, -0.06, r, 0.26)
}
