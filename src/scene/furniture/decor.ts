import { BufferAttribute, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as M from '../materials'
import { framed, pleats, rail } from './helpers'
import { lathe, rng, type Dim, type Finish, type Parts } from './parts'

export const rugRect = (f: Finish, p: Parts, { w, d }: Dim) => {
  const g = new RoundedBoxGeometry(w, 0.012, d, 2, 0.005)
  const pos = g.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5
    uv[i * 2 + 1] = pos.getZ(i) / d + 0.5
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  p.add(g, M.rug(f.trama, 'borda'), [0, 0.006, 0])
  const fringe = M.fabric('linho')
  const n = Math.floor((d - 0.05) / 0.03 + 1e-6) + 1
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) p.box([0.024, 0.004, 0.006], fringe, [s * (w / 2 + 0.008), 0.003, (i - (n - 1) / 2) * 0.03], { r: 0.001, seg: 1, rot: [0, Math.sin(i * 7.3) * 0.3, 0] })
  }
}

export const rugRound = (f: Finish, p: Parts) => {
  const g = lathe([[0.75, 0], [0.749, 0.009], [0.74, 0.013], [0, 0.013]], 72)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 1.5 + 0.5, pos.getZ(i) / 1.5 + 0.5)
  
  p.add(g, M.rug(f.trama, 'redondo'))
}

export const picture = (f: Finish, p: Parts, { w, d, h }: Dim) => framed(p, f, w, d, h)

export const whiteboard = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const steel = M.metal(f.moldura)
  const t = 0.02
  const depth = Math.min(d, 0.022)
  const z = -d / 2 + depth / 2
  p.box([w - t, h - t, depth * 0.7], M.plain('lousa', '#f6f7f7', 0.22), [0, h / 2, z], { r: 0.002, seg: 1 })
  for (const s of [-1, 1]) {
    p.box([w, t, depth], steel, [0, h / 2 + s * (h / 2 - t / 2), z], { r: 0.004 })
    p.box([t, h - 2 * t, depth], steel, [s * (w / 2 - t / 2), h / 2, z], { r: 0.004 })
  }
  p.box([Math.min(0.4, w * 0.5), 0.008, d], steel, [0, t + 0.004, 0], { r: 0.002 })
  ;['#27489c', '#b23a2a', '#232326'].forEach((c, i) =>
    p.rod(0.007, 0.1, M.plain(`caneta${c}`, c, 0.5), [(i - 1) * 0.115, t + 0.015, d / 2 - 0.009], { rot: [0, 0, Math.PI / 2], seg: 12 }))
}

export const rugSisal = (f: Finish, p: Parts, { w, d }: Dim) => {
  const b = Math.min(0.06, w / 8, d / 8)
  const g = new PlaneGeometry(w - 2 * b, d - 2 * b).rotateX(-Math.PI / 2)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.5, pos.getZ(i) / 0.5)
  p.add(g, M.sisal(), [0, 0.011, 0])
  p.box([w - 2 * b, 0.01, d - 2 * b], M.sisal(), [0, 0.005, 0], { r: 0.001, seg: 1 })
  const edge = M.fabric(f.trama)
  for (const s of [-1, 1]) {
    p.box([w, 0.013, b], edge, [0, 0.0065, s * (d / 2 - b / 2)], { r: 0.004, seg: 2, cloth: true })
    p.box([b, 0.013, d - 2 * b], edge, [s * (w / 2 - b / 2), 0.0065, 0], { r: 0.004, seg: 2, cloth: true })
  }
}

export const trio = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const gap = w * 0.0625
  const each = (w - 2 * gap) / 3
  for (let i = 0; i < 3; i++) framed(p, f, each, d, h, (i - 1) * (each + gap), { u0: i / 3, u1: (i + 1) / 3, aspect: (3 * each) / h })
}

export const roundMirror = (f: Finish, p: Parts) => {
  const z = 0
  p.add(new TorusGeometry(0.284, 0.014, 14, 96), M.metal(f.moldura), [0, 0.3, z])
  p.rod(0.282, 0.008, M.mirror(), [0, 0.3, z + 0.002], { rot: [Math.PI / 2, 0, 0], seg: 72 })
  p.rod(0.27, 0.006, M.plain('papelao', '#b59a78', 1), [0, 0.3, -0.01], { rot: [Math.PI / 2, 0, 0], seg: 48 })
}

export const corkBoard = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.wood(f.moldura)
  const t = Math.min(0.02, w / 8, h / 8)
  for (const s of [-1, 1]) {
    p.box([w, t, d], b, [0, h / 2 + s * (h / 2 - t / 2), 0], { r: 0.002, grain: 'x' })
    p.box([t, h - t * 2, d], b, [s * (w / 2 - t / 2), h / 2, 0], { r: 0.002, grain: 'y' })
  }
  const g = new PlaneGeometry(w - 2 * t, h - 2 * t)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.4, pos.getY(i) / 0.4)
  const face = d * 0.1
  p.add(g, M.cork(), [0, h / 2, face])
  p.box([w - 2 * t, h - 2 * t, d * 0.6], M.plain('papelao', '#b59a78', 1), [0, h / 2, face - d * 0.3 - 0.001], { r: 0.0005, seg: 1 })
  const r = rng(Math.round(w * 100 + h * 7))
  const NOTES = ['#f6e27a', '#f4f1ea', '#9cc7d9', '#f2a7a0', '#bfe3b4', '#f4f1ea']
  const PINS = ['#c0392b', '#2d4b8c', '#e0b23f']
  const n = Math.max(2, Math.round((w * h) / 0.09))
  for (let i = 0; i < n; i++) {
    const nw = 0.07 + r() * 0.06
    const nh = nw * (0.8 + r() * 0.6)
    const x = (r() - 0.5) * (w - 2 * t - nw - 0.02)
    const y = h / 2 + (r() - 0.5) * (h - 2 * t - nh - 0.02)
    const turn = (r() - 0.5) * 0.25
    p.box([nw, nh, 0.0015], M.plain(`nota${i % NOTES.length}`, NOTES[i % NOTES.length], 0.9), [x, y, face + 0.001 + i * 0.0003], { r: 0.0004, seg: 1, rot: [0, 0, turn] })
    p.add(new SphereGeometry(0.006, 10, 8), M.plain(`alfinete${i % 3}`, PINS[i % 3], 0.35), [x - Math.sin(turn) * nh * 0.4, y + Math.cos(turn) * nh * 0.4, face + 0.008])
  }
}

export const curtain = (sheer: boolean) => (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const steel = M.metal(f.varao)
  const z = sheer ? Math.min(0.03, d / 2 - 0.02) : 0
  const amp = Math.min(0.035, d / 2 - 0.015)
  rail(p, steel, w, h - 0.03, z, d)
  
  const pw = Math.max(0.22, Math.min(w * 0.28, w / 2 - 0.05))
  const ph = h - 0.05
  for (const s of [-1, 1]) {
    p.add(pleats(pw, ph, amp, 0.11), M.drape(f.tecido), [s * (w / 2 - pw / 2 - 0.01), ph / 2, z])
    for (let x = -pw / 2 + 0.03; x < pw / 2; x += 0.11) p.add(new TorusGeometry(0.016, 0.003, 6, 16), steel, [s * (w / 2 - pw / 2 - 0.01) + x, h - 0.03, z])
  }
  if (!sheer) return
  const back = -d / 2 + 0.03
  p.rod(0.008, w - 0.08, steel, [0, h - 0.06, back], { rot: [0, 0, Math.PI / 2], seg: 12 })
  p.add(pleats(w - 0.1, h - 0.08, Math.min(0.014, d / 2 - 0.02), 0.06), M.sheer(), [0, (h - 0.08) / 2, back + 0.002])
}

export const rollerBlind = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const box = M.casing(f.corpo)
  const depth = Math.min(0.07, d)
  p.box([w, 0.07, depth], box, [0, h - 0.035, 0], { r: 0.012, seg: 3 })
  
  const drop = (h - 0.07) * 0.48
  const g = new PlaneGeometry(w - 0.03, drop)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.13, pos.getY(i) / 0.13)
  p.add(g, M.drape(f.tecido), [0, h - 0.07 - drop / 2, depth / 2 - 0.02])
  p.box([w - 0.03, 0.02, 0.014], box, [0, h - 0.07 - drop, depth / 2 - 0.02], { r: 0.005 })
  p.rod(0.0018, h * 0.6, M.plain('corrente', '#d8d6d2', 0.5), [w / 2 - 0.03, h - 0.07 - h * 0.3, depth / 2 - 0.008], { seg: 6 })
}

export const venetian = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const slat = M.wood(f.lamina)
  const head = M.metal(f.trilho)
  const depth = Math.min(0.05, d - 0.01)
  p.box([w, 0.045, depth + 0.008], head, [0, h - 0.0225, 0], { r: 0.006 })
  const tilt = 0.55
  const pitch = 0.024
  const n = Math.max(2, Math.floor((h - 0.08) / pitch))
  for (let i = 0; i < n; i++) p.box([w - 0.012, 0.0022, depth], slat, [0, h - 0.06 - i * pitch, 0], { r: 0.0008, seg: 1, rot: [tilt, 0, 0], grain: 'x' })
  p.box([w - 0.012, 0.012, depth], head, [0, h - 0.06 - n * pitch, 0], { r: 0.004 })
  const tape = M.plain('fita-persiana', '#e9e4da', 0.9)
  for (const x of [-w / 3, w / 3]) for (const s of [-1, 1]) p.box([0.012, h - 0.06, 0.0015], tape, [x, (h - 0.06) / 2 + 0.02, (s * depth) / 2], { r: 0.0005, seg: 1 })
  p.rod(0.0016, h * 0.55, tape, [w / 2 - 0.04, h - 0.045 - h * 0.275, depth / 2 + 0.004], { seg: 6 })
}
