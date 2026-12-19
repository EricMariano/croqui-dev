import { CylinderGeometry, SphereGeometry, SplineCurve, TorusGeometry, Vector2, Vector3 } from 'three'
import * as M from '../materials'
import { GREENS, leafGeo, pose, pot, round, soil, stalk } from './helpers'
import { bend, lathe, rng, type Finish, type Parts } from './parts'

export const monstera = (f: Finish, p: Parts) => {
  const r = rng(41)
  pot(p, 0.17, 0.32, M.ceramic(f.vaso))
  const stem = M.plain('haste-verde', '#557a44', 0.7)
  const n = 15
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const yaw = i * 2.4
    const reach = 0.165 - t * 0.1 + r() * 0.02
    const y = 0.56 + t * 0.6
    const out = new Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const a = new Vector3(out.x * 0.03, 0.27, out.z * 0.03)
    const b = out.clone().multiplyScalar(reach * 0.4).setY(0.27 + (y - 0.27) * 0.62)
    const tip = out.clone().multiplyScalar(reach).setY(y)
    const m = M.leaf(GREENS[i % 3])
    stalk(p, a, b, 0.007, stem, 0.0055)
    stalk(p, b, tip, 0.0055, stem, 0.004)
    const size = 0.21 - t * 0.025 + r() * 0.015
    const full = round(size * 0.46)
    
    const half = (v: number) => {
      const k = (v * 5.2 + 0.1) % 1
      return full(v) * (v > 0.14 && v < 0.9 && k > 0.7 ? 0.42 : 1)
    }
    p.add(pose(leafGeo({ len: size, half, sweep: (v) => 0.2 * v - 0.16, droop: 0.28, fold: 0.16, rows: 52 }), 0.25 + t * 0.35 - r() * 0.3, yaw, tip, (r() - 0.5) * 0.5), m)
  }
}

export const sword = (f: Finish, p: Parts) => {
  const r = rng(77)
  pot(p, 0.14, 0.27, M.ceramic(f.vaso))
  const n = 13
  for (let i = 0; i < n; i++) {
    const yaw = i * 2.4
    const ring = 0.018 + 0.075 * Math.sqrt(i / n)
    const len = (0.64 - 0.3 * (i / n)) * (0.92 + r() * 0.08)
    const g = leafGeo({ len, half: (v) => 0.027 * Math.min(1, 0.6 + v) * (v > 0.72 ? Math.sqrt(Math.max(0, 1 - ((v - 0.72) / 0.28) ** 1.6)) : 1), droop: -0.02, fold: 0.5, rows: 18 })
    
    bend(g, (v) => {
      const a = (v.z / len) * (0.5 + r() * 0.02)
      const [x, y] = [v.x, v.y]
      v.x = x * Math.cos(a) - y * Math.sin(a)
      v.y = x * Math.sin(a) + y * Math.cos(a)
    })
    g.computeVertexNormals()
    p.add(pose(g, 1.5 - (i / n) * 0.1, yaw, new Vector3(Math.sin(yaw) * ring, 0.23, Math.cos(yaw) * ring)), M.leaf(i % 2 ? '#ffffff' : '#dfe8d8', true))
  }
}

export const plantSmall = (f: Finish, p: Parts) => {
  const r = rng(23)
  pot(p, 0.065, 0.11, M.ceramic(f.vaso))
  const stem = M.plain('haste-verde', '#557a44', 0.7)
  const n = 34
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const yaw = i * 2.4
    const polar = Math.acos(1 - t * 0.98)
    const ray = 0.072 + r() * 0.012
    const tip = new Vector3(Math.sin(yaw) * Math.sin(polar) * ray, 0.135 + Math.cos(polar) * ray * 1.45, Math.cos(yaw) * Math.sin(polar) * ray)
    stalk(p, new Vector3(tip.x * 0.2, 0.09, tip.z * 0.2), tip, 0.0014, stem)
    p.add(pose(leafGeo({ len: 0.044, half: round(0.02), sweep: (v) => 0.1 * v - 0.12, droop: 0.2, fold: 0.15, rows: 8 }), 0.9 - polar * 0.75, yaw, tip), M.leaf(['#6da05c', '#86b36b', '#588a52'][i % 3]))
  }
}

export const vaseTall = (f: Finish, p: Parts) => {
  const r = rng(9)
  const curve = new SplineCurve([[0.045, 0], [0.062, 0.03], [0.07, 0.075], [0.064, 0.13], [0.04, 0.18], [0.024, 0.205], [0.023, 0.225], [0.029, 0.236]].map(([x, y]) => new Vector2(x, y)))
  const side = curve.getPoints(48).map((q): [number, number] => [q.x, Math.max(0, q.y)])
  p.add(lathe([[0, 0], ...side, [0.025, 0.235], [0.018, 0.205], [0, 0.19]], 48), M.ceramic(f.vaso))
  const twig = M.plain('galho', '#8a6a4c', 0.95)
  const bud = M.plain('flor-seca', '#e2cfae', 1)
  for (let i = 0; i < 7; i++) {
    const yaw = i * 2.4
    const lean = 0.022 + (i / 7) * 0.05
    const top = 0.43 - (i / 7) * 0.07
    const a = new Vector3(0, 0.19, 0)
    const b = new Vector3(Math.sin(yaw) * lean, top, Math.cos(yaw) * lean)
    stalk(p, a, b, 0.0016, twig, 0.001)
    for (let j = 0; j < 8; j++) {
      const at = a.clone().lerp(b, 0.5 + j * 0.07)
      p.add(new SphereGeometry(0.0065 - j * 0.0003, 8, 6), bud, [at.x + (r() - 0.5) * 0.015, at.y, at.z + (r() - 0.5) * 0.015])
    }
  }
}

export const fiddle = (f: Finish, p: Parts) => {
  const r = rng(61)
  pot(p, 0.16, 0.32, M.ceramic(f.vaso))
  const bark = M.plain('tronco', '#6e5a45', 0.9)
  const stems: [Vector3, Vector3][] = [
    [new Vector3(0, 0.28, 0), new Vector3(0.015, 1.42, 0.01)],
    [new Vector3(0.01, 0.95, 0), new Vector3(0.14, 1.36, 0.05)],
    [new Vector3(0.008, 1.08, 0), new Vector3(-0.11, 1.33, -0.09)],
  ]
  stems.forEach(([a, b], k) => stalk(p, a, b, k ? 0.011 : 0.018, bark, k ? 0.006 : 0.01))
  const half = (v: number) => 0.105 * Math.sqrt(Math.max(0, v)) * (v < 0.72 ? 0.62 + 0.38 * (v / 0.72) : Math.sqrt(Math.max(0, 1 - ((v - 0.72) / 0.3) ** 2)))
  stems.forEach(([a, b], k) => {
    const n = k ? 7 : 13
    for (let i = 0; i < n; i++) {
      const t = (k ? 0.35 : 0.42) + (i / (n - 1)) * (k ? 0.65 : 0.58)
      const at = a.clone().lerp(b, t)
      const yaw = i * 2.4 + k * 1.3
      const len = 0.25 - t * 0.06 + r() * 0.03
      const pitch = 0.15 + t * 0.75 + (r() - 0.5) * 0.3
      p.add(pose(leafGeo({ len, half, droop: 0.12, fold: 0.12, rows: 14 }), pitch, yaw, at, (r() - 0.5) * 0.4), M.leaf(['#3b6a3e', '#47784a', '#35603a'][i % 3]))
    }
  })
}

export const palm = (f: Finish, p: Parts) => {
  const r = rng(83)
  pot(p, 0.17, 0.34, M.ceramic(f.vaso))
  const cane = M.plain('caule-palmeira', '#6b5a3c', 0.95)
  const fan = (at: Vector3, face: number, size: number) => {
    for (let j = 0; j < 7; j++) {
      const off = (j - 3) / 3
      p.add(pose(leafGeo({ len: size * (1 - Math.abs(off) * 0.25), half: (v) => 0.014 * Math.sin(Math.PI * Math.min(1, v * 1.15)), droop: 0.45, fold: 0.6, rows: 10 }),
        0.75 - Math.abs(off) * 0.5, face + off * 1.15, at), M.leaf(GREENS[j % 3]))
    }
  }
  for (let i = 0; i < 9; i++) {
    const yaw = i * 2.4
    const lean = 0.025 + r() * 0.07
    const top = new Vector3(Math.sin(yaw) * lean, 0.78 + r() * 0.48, Math.cos(yaw) * lean)
    const base = new Vector3(Math.sin(yaw) * 0.02, 0.3, Math.cos(yaw) * 0.02)
    stalk(p, base, top, 0.007, cane, 0.005)
    fan(top, yaw, 0.2)
    fan(base.clone().lerp(top, 0.62), yaw + 1.6, 0.17)
  }
}

export const zz = (f: Finish, p: Parts) => {
  const r = rng(97)
  pot(p, 0.14, 0.26, M.ceramic(f.vaso))
  const stem = M.plain('haste-zamio', '#3f6b39', 0.45)
  const gloss = M.leaf('#2f5e33')
  const oval = (v: number) => 0.022 * Math.sin(Math.PI * Math.min(1, v * 1.02)) ** 0.8
  for (let i = 0; i < 10; i++) {
    const yaw = i * 2.4
    const reach = 0.06 + r() * 0.1
    const a = new Vector3(Math.sin(yaw) * 0.02, 0.23, Math.cos(yaw) * 0.02)
    const b = new Vector3(Math.sin(yaw) * reach, 0.52 + r() * 0.17, Math.cos(yaw) * reach)
    stalk(p, a, b, 0.008, stem, 0.0045)
    for (let k = 0; k < 6; k++) {
      const at = a.clone().lerp(b, 0.35 + k * 0.12)
      for (const s of [-1, 1]) p.add(pose(leafGeo({ len: 0.07, half: oval, droop: 0.1, fold: 0.1, rows: 8 }), 0.35, yaw + s * 1.35, at), gloss)
    }
    p.add(pose(leafGeo({ len: 0.07, half: oval, droop: 0.1, fold: 0.1, rows: 8 }), 0.9, yaw, b), gloss)
  }
}

export const fern = (f: Finish, p: Parts) => {
  const r = rng(113)
  const y0 = 0.4
  const pr = 0.13
  p.add(lathe([[0, 0], [pr * 0.62, 0], [pr * 0.8, 0.02], [pr, 0.17], [pr * 0.93, 0.17], [pr * 0.88, 0.14], [0, 0.14]], 40), M.ceramic(f.vaso), [0, y0, 0])
  soil(p, pr * 0.9, y0 + 0.155)
  const rope = M.plain('corda', '#cdb894', 0.95)
  const hook = new Vector3(0, 1.08, 0)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    stalk(p, new Vector3(Math.cos(a) * pr * 0.97, y0 + 0.17, Math.sin(a) * pr * 0.97), hook, 0.0025, rope)
  }
  p.add(new TorusGeometry(0.018, 0.004, 8, 20), M.metal('latao'), [0, 1.085, 0])
  stalk(p, new Vector3(0, 1.08, 0), new Vector3(0, 1.1, 0), 0.003, M.metal('latao'))
  const teeth = (w: number) => (v: number) => w * (1 - v * v) * (((v * 26) % 1) > 0.45 ? 1 : 0.5) * Math.min(1, v * 8)
  const top = y0 + 0.165
  for (let i = 0; i < 24; i++) {
    const outer = i < 15
    const yaw = i * 2.4 + r() * 0.3
    const at = new Vector3(Math.sin(yaw) * 0.05, top, Math.cos(yaw) * 0.05)
    const len = outer ? 0.34 + r() * 0.06 : 0.18 + r() * 0.04
    const g = leafGeo({ len, half: teeth(outer ? 0.045 : 0.036), droop: outer ? 0.9 : 0.8, fold: 0.15, rows: 40 })
    p.add(pose(g, outer ? -0.5 - r() * 0.2 : r() * 0.2, yaw, at, (r() - 0.5) * 0.4), M.leaf(['#4f8a45', '#5d9a4e', '#467e40'][i % 3]))
  }
}

export const cactus = (f: Finish, p: Parts) => {
  pot(p, 0.085, 0.12, M.ceramic(f.vaso))
  const green = M.plain('cacto', '#4c7a4b', 0.65)
  const column = (r: number, len: number) => {
    const g = new CylinderGeometry(r, r, len, 32, 8)
    bend(g, (v) => {
      const a = Math.atan2(v.z, v.x)
      const k = 1 + 0.12 * Math.cos(a * 9)
      v.x *= k
      v.z *= k
    })
    g.computeVertexNormals()
    return g
  }
  p.add(column(0.05, 0.24), green, [0, 0.22, 0])
  p.add(new SphereGeometry(0.05, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), green, [0, 0.34, 0])
  p.add(column(0.022, 0.04), green, [0.045, 0.2, 0], [0, 0, Math.PI / 2])
  p.add(column(0.022, 0.08), green, [0.062, 0.24, 0])
  p.add(new SphereGeometry(0.022, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), green, [0.062, 0.28, 0])
}
