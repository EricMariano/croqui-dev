import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as M from '../materials'
import { starBase, stalk } from './helpers'
import { bend, lathe, project, type Finish, type Parts } from './parts'
import { SphereGeometry, TorusGeometry, Vector3 } from 'three'

export const chair = (f: Finish, p: Parts) => {
  const cloth = M.fabric(f.estofado)
  const steel = M.metal(f.base)
  const rubber = M.plain('borracha', '#1d1c1f', 0.75)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 10
    const c = Math.cos(a)
    const s = Math.sin(a)
    p.box([0.25, 0.026, 0.042], steel, [c * 0.14, 0.086, -s * 0.14], { r: 0.01, rot: [0, a, 0.05] })
    for (const side of [-1, 1]) {
      p.rod(0.027, 0.018, rubber, [c * 0.262 - s * side * 0.016, 0.027, -s * 0.262 - c * side * 0.016], { rot: [Math.PI / 2, 0, a], seg: 18 })
    }
    p.rod(0.009, 0.045, steel, [c * 0.262, 0.06, -s * 0.262], { seg: 10 })
  }
  p.rod(0.034, 0.05, steel, [0, 0.105, 0])
  p.rod(0.017, 0.24, M.metal('aco'), [0, 0.24, 0])
  p.rod(0.026, 0.12, steel, [0, 0.19, 0])
  p.box([0.24, 0.03, 0.26], steel, [0, 0.376, 0], { r: 0.012 })

  const seat = new RoundedBoxGeometry(0.5, 0.085, 0.49, 6, 0.04)
  bend(seat, (v) => {
    const front = Math.max(0, v.z - 0.1)
    v.y -= front * front * 0.55
    v.y += (Math.abs(v.x) / 0.25) ** 3 * 0.012
    v.x *= 1 - Math.max(0, v.z) * 0.12
  })
  project(seat, 'z', [0.13, 0.13], 1)
  p.add(seat, cloth, [0, 0.432, 0.02])

  const back = new RoundedBoxGeometry(0.45, 0.5, 0.055, 8, 0.027)
  bend(back, (v) => {
    const t = (v.y + 0.25) / 0.5
    v.x *= 0.94 + 0.1 * Math.sin(t * Math.PI) - t * 0.05
    v.z += (v.x / 0.22) ** 2 * 0.042 + Math.sin(t * Math.PI) * 0.014
  })
  project(back, 'y', [0.13, 0.13], 2)
  p.add(back, cloth, [0, 0.72, -0.235], [-0.13, 0, 0])
  p.box([0.06, 0.36, 0.016], steel, [0, 0.52, -0.262], { r: 0.007, rot: [-0.1, 0, 0] })
  p.box([0.06, 0.016, 0.2], steel, [0, 0.365, -0.17], { r: 0.007 })

  for (const s of [-1, 1]) {
    p.box([0.05, 0.022, 0.25], rubber, [s * 0.272, 0.64, 0.0], { r: 0.01, seg: 4 })
    p.box([0.026, 0.25, 0.034], steel, [s * 0.272, 0.515, -0.02], { r: 0.008 })
    p.box([0.15, 0.018, 0.034], steel, [s * 0.208, 0.384, -0.02], { r: 0.007 })
  }
}

export const chairFixed = (f: Finish, p: Parts) => {
  const cloth = M.fabric(f.estofado)
  const steel = M.metal(f.base)
  for (const x of [-1, 1]) {
    p.rod(0.011, 0.43, steel, [x * 0.215, 0.215, 0.225], { seg: 14 })
    p.rod(0.011, 0.8, steel, [x * 0.215, 0.398, -0.225], { seg: 14, rot: [-0.06, 0, 0] })
    p.box([0.018, 0.018, 0.44], steel, [x * 0.215, 0.42, 0], { r: 0.006 })
  }
  for (const z of [-0.21, 0.21]) p.box([0.43, 0.018, 0.018], steel, [0, 0.42, z], { r: 0.006 })
  const seat = new RoundedBoxGeometry(0.45, 0.055, 0.46, 5, 0.025)
  bend(seat, (v) => { v.y += (Math.abs(v.x) / 0.225) ** 3 * 0.008 })
  project(seat, 'z', [0.13, 0.13], 3)
  p.add(seat, cloth, [0, 0.452, 0.015])
  const back = new RoundedBoxGeometry(0.43, 0.28, 0.035, 6, 0.017)
  bend(back, (v) => { v.z += (v.x / 0.215) ** 2 * 0.022 })
  project(back, 'y', [0.13, 0.13], 4)
  p.add(back, cloth, [0, 0.675, -0.232], [-0.08, 0, 0])
}

export const armchair = (f: Finish, p: Parts) => {
  const cloth = M.fabric(f.estofado)
  const b = M.wood(f.pes)
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.rod(0.012, 0.15, b, [x * 0.3, 0.075, z * 0.29], { top: 0.021, seg: 18 })
  p.box([0.72, 0.15, 0.72], cloth, [0, 0.215, 0], { r: 0.04, seg: 5, cloth: true })
  p.box([0.5, 0.15, 0.6], cloth, [0, 0.365, 0.08], { r: 0.055, seg: 6, cloth: true })
  for (const x of [-1, 1]) p.box([0.12, 0.34, 0.68], cloth, [x * 0.318, 0.43, 0.03], { r: 0.05, seg: 6, cloth: true })
  p.box([0.74, 0.58, 0.15], cloth, [0, 0.515, -0.275], { r: 0.06, seg: 6, cloth: true, rot: [-0.1, 0, 0] })
  p.box([0.49, 0.36, 0.13], cloth, [0, 0.59, -0.165], { r: 0.055, seg: 6, cloth: true, rot: [-0.16, 0, 0] })
}

export const pouf = (f: Finish, p: Parts) => {
  const cloth = M.fabric(f.estofado)
  p.add(lathe([[0, 0], [0.2, 0], [0.217, 0.008], [0.225, 0.04], [0.227, 0.21], [0.225, 0.38], [0.217, 0.412], [0.2, 0.42], [0, 0.42]], 48, true), cloth)
  for (const y of [0.012, 0.408]) p.add(new TorusGeometry(0.219, 0.006, 8, 64), cloth, [0, y, 0], [Math.PI / 2, 0, 0])
  p.add(new SphereGeometry(0.013, 14, 10), cloth, [0, 0.416, 0])
}

export const poufChest = (f: Finish, p: Parts) => {
  const cloth = M.fabric(f.estofado)
  const b = M.wood(f.pes)
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.rod(0.011, 0.06, b, [x * 0.3, 0.03, z * 0.15], { top: 0.016, seg: 14 })
  p.box([0.7, 0.26, 0.4], cloth, [0, 0.19, 0], { r: 0.02, seg: 4, cloth: true })
  p.box([0.7, 0.1, 0.4], cloth, [0, 0.37, 0], { r: 0.04, seg: 5, cloth: true })
  for (const x of [-0.24, -0.08, 0.08, 0.24]) for (const z of [-0.08, 0.08]) p.add(new SphereGeometry(0.009, 10, 8), cloth, [x, 0.418, z])
}

export const stool = (f: Finish, p: Parts) => {
  const steel = M.metal(f.pes)
  p.add(lathe([[0, 0], [0.17, 0], [0.178, 0.008], [0.178, 0.028], [0.17, 0.035], [0, 0.035]], 56), M.wood(f.assento), [0, 0.615, 0])
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    stalk(p, new Vector3(Math.cos(a) * 0.162, 0, Math.sin(a) * 0.162), new Vector3(Math.cos(a) * 0.1, 0.615, Math.sin(a) * 0.1), 0.011, steel)
  }
  p.add(new TorusGeometry(0.139, 0.006, 8, 48), steel, [0, 0.22, 0], [Math.PI / 2, 0, 0])
}

export const sofa = (f: Finish, p: Parts) => {
  const cloth = M.fabric(f.estofado)
  const b = M.wood(f.pes)
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.rod(0.013, 0.12, b, [x * 0.67, 0.06, z * 0.35], { top: 0.02, seg: 16 })
  p.box([1.5, 0.16, 0.84], cloth, [0, 0.2, 0], { r: 0.04, seg: 5, cloth: true })
  for (const x of [-1, 1]) {
    p.box([0.6, 0.15, 0.6], cloth, [x * 0.31, 0.35, 0.09], { r: 0.055, seg: 6, cloth: true })
    p.box([0.13, 0.34, 0.82], cloth, [x * 0.685, 0.44, 0.01], { r: 0.05, seg: 6, cloth: true })
    p.box([0.6, 0.38, 0.14], cloth, [x * 0.31, 0.6, -0.2], { r: 0.06, seg: 6, cloth: true, rot: [-0.14, 0, 0] })
  }
  p.box([1.5, 0.54, 0.16], cloth, [0, 0.55, -0.335], { r: 0.06, seg: 6, cloth: true, rot: [-0.06, 0, 0] })
}

export const gamer = (f: Finish, p: Parts) => {
  const cloth = M.fabric(f.estofado)
  const steel = M.metal(f.base)
  const rubber = starBase(p, steel)
  const trim = M.plain('couro-gamer', '#1e1e22', 0.55)
  const seat = new RoundedBoxGeometry(0.54, 0.09, 0.5, 6, 0.04)
  bend(seat, (v) => {
    v.y += (Math.abs(v.x) / 0.27) ** 4 * 0.05
    const front = Math.max(0, v.z - 0.12)
    v.y -= front * front * 0.4
  })
  project(seat, 'z', [0.13, 0.13], 5)
  p.add(seat, cloth, [0, 0.44, 0.03])
  const back = new RoundedBoxGeometry(0.52, 0.84, 0.08, 8, 0.035)
  bend(back, (v) => {
    const t = (v.y + 0.42) / 0.84
    v.x *= 1 - Math.max(0, t - 0.55) * 0.42
    v.z += (Math.abs(v.x) / 0.26) ** 3 * 0.07
  })
  project(back, 'y', [0.13, 0.13], 6)
  p.add(back, cloth, [0, 0.89, -0.255], [-0.1, 0, 0])
  p.box([0.24, 0.1, 0.07], trim, [0, 1.17, -0.21], { r: 0.035, seg: 5, rot: [-0.1, 0, 0] })
  p.box([0.3, 0.13, 0.07], trim, [0, 0.62, -0.19], { r: 0.035, seg: 5, rot: [-0.1, 0, 0] })
  p.box([0.06, 0.36, 0.016], steel, [0, 0.55, -0.285], { r: 0.007, rot: [-0.1, 0, 0] })
  for (const s of [-1, 1]) {
    p.box([0.075, 0.026, 0.26], rubber, [s * 0.295, 0.68, 0.0], { r: 0.012, seg: 4 })
    p.box([0.03, 0.28, 0.04], steel, [s * 0.295, 0.535, -0.02], { r: 0.008 })
    p.box([0.14, 0.02, 0.04], steel, [s * 0.235, 0.392, -0.02], { r: 0.007 })
  }
}
