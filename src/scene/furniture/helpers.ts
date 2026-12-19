import { BufferAttribute, BufferGeometry, CylinderGeometry, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Material } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as M from '../materials'
import type { RugStyle } from '../textures'
import { bend, lathe, type Dim, type Finish, type Parts, type Vec } from './parts'

export const trestle = (p: Parts, x: number, z: number, d: number, h: number, steel: Material, turned = false) => {
  const t = 0.035
  const at = (a: number, y: number): Vec => (turned ? [x + a, y, z] : [x, y, z + a])
  const bar = (len: number): Vec => (turned ? [len, t, t] : [t, t, len])
  const post = h - 0.055
  p.box([t, post, t], steel, at(-d / 2 + t / 2, 0.01 + post / 2), { r: 0.005 })
  p.box([t, post, t], steel, at(d / 2 - t / 2, 0.01 + post / 2), { r: 0.005 })
  p.box(bar(d), steel, at(0, h - 0.047), { r: 0.005 })
  p.box(bar(d), steel, at(0, 0.0185), { r: 0.005 })
}

export const glow = () => {
  const m = M.plain('lampada', '#fff1dc', 0.6)
  m.emissive.set('#ffd9a0')
  return m
}

export const knob = (p: Parts, x: number, y: number, z: number, mat: Material) => {
  p.rod(0.005, 0.016, mat, [x, y, z + 0.008], { rot: [Math.PI / 2, 0, 0], seg: 12 })
  p.add(new SphereGeometry(0.012, 18, 12), mat, [x, y, z + 0.02])
}

export const stalk = (p: Parts, a: Vector3, b: Vector3, r: number, mat: Material, top = r) => {
  const dir = b.clone().sub(a)
  const g = new CylinderGeometry(top, r, dir.length(), 7)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()))
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  p.add(g, mat)
}

export interface LeafShape {
  len: number
  
  half: (v: number) => number
  sweep?: (v: number) => number
  
  droop?: number
  fold?: number
  rows?: number
}

export const leafGeo = ({ len, half, sweep = () => 0, droop = 0.2, fold = 0.2, rows = 12 }: LeafShape) => {
  const cols = 4
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= rows; i++) {
    const v = i / rows
    const w = half(v)
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1
      pos.push(u * w, Math.abs(u) * w * fold - droop * len * v * v, (v + Math.abs(u) ** 1.5 * sweep(v)) * len)
      uv.push(j / cols, v)
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j
      const b = a + cols + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export const pose = (g: BufferGeometry, pitch: number, yaw: number, at: Vector3, roll = 0) =>
  g.rotateZ(roll).rotateX(-pitch).rotateY(yaw).translate(at.x, at.y, at.z)

export const GREENS = ['#3f7048', '#4c8153', '#5c9059']
export const soil = (p: Parts, r: number, y: number) => p.rod(r, 0.01, M.plain('terra', '#35261f', 1), [0, y, 0], { seg: 28 })

export const pot = (p: Parts, r: number, h: number, mat: Material, at: Vec = [0, 0, 0]) => {
  p.add(lathe([[0, 0], [r * 0.74, 0], [r * 0.79, 0.006], [r * 0.99, h * 0.95], [r, h], [r * 0.94, h], [r * 0.9, h * 0.8], [0, h * 0.8]], 44), mat, at)
  p.rod(r * 0.91, 0.01, M.plain('terra', '#35261f', 1), [at[0], at[1] + h * 0.87, at[2]], { seg: 28 })
}

export const round = (w: number) => (v: number) =>
  v < 0.28 ? w * Math.sqrt(Math.max(0, 1 - ((0.28 - v) / 0.36) ** 2)) : w * Math.sqrt(Math.max(0, 1 - ((v - 0.28) / 0.72) ** 2))

export const fanHead = (p: Parts, f: Finish, r: number, at: Vec) => {
  const b = M.casing(f.corpo)
  const blade = M.plain('helice', '#8d9399', 0.35)
  const [x, y, z] = at
  const deep = r * 0.22
  for (const s of [-1, 1]) {
    const dome = (k: number) => z + s * deep * (1 - k * k * 0.75)
    for (const k of [0.3, 0.48, 0.66, 0.84]) p.add(new TorusGeometry(r * k, 0.0013, 5, 44), b, [x, y, dome(k)])
    const n = 24
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const pt = (k: number) => new Vector3(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, dome(k))
      stalk(p, pt(0.16), pt(0.6), 0.001, b)
      stalk(p, pt(0.6), pt(1), 0.001, b)
    }
    p.rod(r * 0.17, 0.008, b, [x, y, z + s * deep], { rot: [Math.PI / 2, 0, 0], seg: 28 })
  }
  for (const s of [-1, 1]) p.add(new TorusGeometry(r, 0.0035, 8, 56), b, [x, y, z + s * deep * 0.25])
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4
    const g = new RoundedBoxGeometry(r * 0.68, r * 0.46, 0.003, 4, 0.0014)
    bend(g, (v) => {
      const t = v.x / (r * 0.68) + 0.5
      v.y *= 0.55 + t * 0.55
      v.z += v.y * (0.55 - t * 0.3)
    })
    g.computeVertexNormals()
    p.add(g.translate(r * 0.5, 0, 0).rotateZ(a), blade, [x, y, z])
  }
  p.rod(r * 0.14, deep * 1.1, b, [x, y, z], { rot: [Math.PI / 2, 0, 0], seg: 24 })
  p.rod(r * 0.3, r * 0.42, b, [x, y, z - deep - r * 0.2], { rot: [Math.PI / 2, 0, 0], top: r * 0.36, seg: 28 })
}

export const cabinet = (plinth: number, grip: (door: number) => number) => (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.wood(f.corpo)
  const pull = M.metal(f.puxador)
  const body = h - plinth
  const mid = plinth + body / 2
  p.box([w, body, d - 0.022], b, [0, mid, -0.011], { grain: 'y', r: 0.003 })
  p.box([w - 0.006, body - 0.006, 0.003], M.plain('vao', '#1c1614', 0.95), [0, mid, d / 2 - 0.0205], { r: 0.001, seg: 1 })
  if (plinth) p.box([w - 0.05, plinth, d - 0.07], M.plain('rodape-movel', '#2b2422', 0.8), [0, plinth / 2, -0.015], { r: 0.002 })
  const n = Math.max(1, Math.round(w / 0.42))
  const each = w / n
  const bar = Math.min(0.16, body * 0.35)
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * each
    p.box([each - 0.004, body - 0.004, 0.018], b, [x, mid, d / 2 - 0.0105], { grain: 'y', r: 0.002 })
    const side = i % 2 === 0 && i < n - 1 ? 1 : -1
    const y = plinth + grip(body)
    p.box([0.009, bar, 0.009], pull, [x + side * (each / 2 - 0.035), y, d / 2 + 0.013], { r: 0.004 })
    for (const s of [-1, 1]) p.box([0.007, 0.007, 0.016], pull, [x + side * (each / 2 - 0.035), y + s * (bar / 2 - 0.012), d / 2 + 0.005], { r: 0.002, seg: 1 })
  }
}

export const FACE: Vec = [Math.PI / 2, 0, 0]

export const screen = (p: Parts, body: Material, at: Vec, tilt = 0) => {
  p.box([0.62, 0.36, 0.022], body, at, { r: 0.006, rot: [tilt, 0, 0] })
  p.box([0.608, 0.348, 0.003], M.plain('tela', '#17191f', 0.25), [at[0], at[1], at[2] + 0.0112], { r: 0.001, seg: 1, rot: [tilt, 0, 0] })
  p.add(new PlaneGeometry(0.596, 0.33), M.screen(), [at[0], at[1] + 0.004, at[2] + 0.0132], [tilt, 0, 0])
}

export const starBase = (p: Parts, steel: Material) => {
  const rubber = M.plain('borracha', '#1d1c1f', 0.75)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 10
    const c = Math.cos(a)
    const s = Math.sin(a)
    p.box([0.27, 0.028, 0.044], steel, [c * 0.15, 0.086, -s * 0.15], { r: 0.01, rot: [0, a, 0.05] })
    for (const side of [-1, 1]) {
      p.rod(0.028, 0.018, rubber, [c * 0.28 - s * side * 0.016, 0.028, -s * 0.28 - c * side * 0.016], { rot: [Math.PI / 2, 0, a], seg: 18 })
    }
    p.rod(0.009, 0.045, steel, [c * 0.28, 0.06, -s * 0.28], { seg: 10 })
  }
  p.rod(0.036, 0.05, steel, [0, 0.105, 0])
  p.rod(0.018, 0.24, M.metal('aco'), [0, 0.24, 0])
  p.rod(0.027, 0.12, steel, [0, 0.19, 0])
  p.box([0.26, 0.03, 0.28], steel, [0, 0.376, 0], { r: 0.012 })
  return rubber
}

export const dome = (r: number, h: number) =>
  lathe([[0.012, h], [r * 0.4, h * 0.97], [r * 0.78, h * 0.78], [r * 0.97, h * 0.4], [r, 0], [r - 0.006, 0], [r * 0.95, h * 0.38], [r * 0.75, h * 0.75], [r * 0.38, h * 0.93], [0.012, h - 0.006]], 48)

export const rugFlat = (style: RugStyle, fringe: boolean) => (f: Finish, p: Parts, { w, d }: Dim) => {
  const thick = style === 'felpudo' ? 0.024 : 0.012
  const g = new RoundedBoxGeometry(w, thick, d, 2, style === 'felpudo' ? 0.01 : 0.005)
  const pos = g.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5
    uv[i * 2 + 1] = pos.getZ(i) / d + 0.5
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  p.add(g, M.rug(f.trama, style), [0, thick / 2, 0])
  if (!fringe) return
  const tassel = M.fabric('linho')
  const n = Math.floor((d - 0.05) / 0.03 + 1e-6) + 1
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) p.box([0.024, 0.004, 0.006], tassel, [s * (w / 2 + 0.008), 0.003, (i - (n - 1) / 2) * 0.03], { r: 0.001, seg: 1, rot: [0, Math.sin(i * 7.3) * 0.3, 0] })
  }
}

export const framed = (p: Parts, f: Finish, w: number, d: number, h: number, x = 0, crop = { u0: 0, u1: 1, aspect: 0 }) => {
  const b = M.wood(f.moldura)
  const t = Math.min(0.018, w / 8, h / 8)
  for (const s of [-1, 1]) {
    p.box([w, t, d], b, [x, h / 2 + s * (h / 2 - t / 2), 0], { r: 0.002, grain: 'x' })
    p.box([t, h - t * 2, d], b, [x + s * (w / 2 - t / 2), h / 2, 0], { r: 0.002, grain: 'y' })
  }
  const z = d * 0.12
  const [iw, ih] = [w - t * 2, h - t * 2]
  p.box([iw, ih, d * 0.3], M.plain('passe-partout', '#f6f2ea', 0.95), [x, h / 2, z - d * 0.15], { r: 0.0005, seg: 1 })
  p.box([iw, ih, 0.002], M.plain('papelao', '#b59a78', 1), [x, h / 2, 0.001 - d / 2], { r: 0.0005, seg: 1 })
  const border = Math.min(iw, ih) * 0.11
  const [aw, ah] = [iw - border * 2, ih - border * 2]
  const g = new PlaneGeometry(aw, ah)
  const uv = g.attributes.uv
  const whole = crop.aspect || aw / ah
  const [cu, cv] = [Math.min(1, whole), Math.min(1, 1 / whole)]
  for (let i = 0; i < uv.count; i++) {
    const u = crop.u0 + uv.getX(i) * (crop.u1 - crop.u0)
    uv.setXY(i, 0.5 + (u - 0.5) * cu, 0.5 + (uv.getY(i) - 0.5) * cv)
  }
  p.add(g, M.art(f.arte), [x, h / 2, z + 0.0012])
}

export const pleats = (width: number, height: number, amp: number, wave: number) => {
  const g = new PlaneGeometry(width, height, Math.max(8, Math.round(width / 0.012)), 10)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const k = 0.8 + 0.35 * (0.5 - y / height)
    pos.setZ(i, Math.sin((x / wave) * Math.PI * 2) * amp * k)
    uv.setXY(i, x / 0.13, y / 0.13)
  }
  g.computeVertexNormals()
  return g
}

export const rail = (p: Parts, steel: Material, w: number, y: number, z: number, d: number) => {
  p.rod(0.011, w - 0.05, steel, [0, y, z], { rot: [0, 0, Math.PI / 2], seg: 16 })
  for (const s of [-1, 1]) {
    p.add(new SphereGeometry(0.02, 16, 12), steel, [s * (w / 2 - 0.022), y, z])
    p.box([0.012, 0.012, z + d / 2], steel, [s * (w / 2 - 0.12), y, (z - d / 2) / 2], { r: 0.003 })
  }
}
