import { CubicBezierCurve3, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import * as M from '../materials'
import { dome, glow } from './helpers'
import { lathe, type Dim, type Finish, type Parts } from './parts'

export const lampFloor = (f: Finish, p: Parts) => {
  const steel = M.metal(f.haste)
  p.add(lathe([[0, 0], [0.138, 0], [0.14, 0.006], [0.136, 0.018], [0.03, 0.024], [0.014, 0.04], [0, 0.04]]), steel)
  p.rod(0.0085, 1.28, steel, [0, 0.67, 0], { seg: 14 })
  p.add(lathe([[0.15, 0], [0.19, 0], [0.188, 0.004], [0.142, 0.296], [0.138, 0.3], [0.136, 0.294], [0.183, 0.006], [0.15, 0.002]], 48, true), M.shade(f.cupula), [0, 1.22, 0])
  p.add(new SphereGeometry(0.036, 20, 14), glow(), [0, 1.345, 0])
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    p.box([0.14, 0.004, 0.004], steel, [Math.cos(a) * 0.07, 1.5, -Math.sin(a) * 0.07], { rot: [0, a, 0], r: 0.001 })
  }
  p.rod(0.01, 0.2, steel, [0, 1.405, 0], { seg: 12, top: 0.006 })
}

export const lampDesk = (f: Finish, p: Parts) => {
  const steel = M.metal(f.corpo)
  const z = -0.08
  p.add(lathe([[0, 0], [0.083, 0], [0.085, 0.004], [0.082, 0.014], [0.012, 0.02], [0, 0.02]]), steel, [0, 0, z])
  const limb = (ay: number, az: number, by: number, bz: number) => {
    const len = Math.hypot(by - ay, bz - az)
    p.rod(0.0055, len, steel, [0, (ay + by) / 2, (az + bz) / 2], { rot: [Math.atan2(bz - az, by - ay), 0, 0], seg: 12 })
  }
  limb(0.015, z, 0.3, z - 0.055)
  limb(0.3, z - 0.055, 0.41, 0.07)
  p.add(new SphereGeometry(0.012, 16, 12), steel, [0, 0.3, z - 0.055])
  p.add(new SphereGeometry(0.011, 16, 12), steel, [0, 0.41, 0.07])
  p.add(lathe([[0.066, 0], [0.07, 0], [0.066, 0.012], [0.03, 0.084], [0.016, 0.094], [0, 0.096]], 36), steel, [0, 0.315, 0.095], [-0.22, 0, 0])
  p.add(lathe([[0, 0.02], [0.05, 0.014], [0.064, 0.003]], 28), glow(), [0, 0.317, 0.095], [-0.22, 0, 0])
}

export const ringLight = (f: Finish, p: Parts) => {
  const b = M.metal(f.corpo)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2
    p.box([0.1, 0.008, 0.012], b, [Math.cos(a) * 0.045, 0.012, Math.sin(a) * 0.045], { r: 0.003, rot: [0, -a, -0.2] })
  }
  p.rod(0.007, 0.34, b, [0, 0.19, 0], { seg: 12 })
  p.add(new TorusGeometry(0.13, 0.014, 12, 48), glow(), [0, 0.48, 0])
  p.box([0.06, 0.1, 0.01], M.plain('celular', '#17191f', 0.3), [0, 0.48, 0.012], { r: 0.006 })
}

export const arcLamp = (f: Finish, p: Parts) => {
  const steel = M.metal(f.haste)
  p.add(lathe([[0, 0], [0.175, 0], [0.18, 0.008], [0.178, 0.045], [0.17, 0.05], [0, 0.05]], 48), M.plain('marmore-base', '#e8e5df', 0.3), [0, 0, -0.62])
  const curve = new CubicBezierCurve3(new Vector3(0, 0.05, -0.62), new Vector3(0, 2.25, -0.62), new Vector3(0, 2.1, 0.58), new Vector3(0, 1.86, 0.58))
  p.add(new TubeGeometry(curve, 64, 0.011, 10), steel)
  p.add(dome(0.22, 0.32), M.metal(f.cupula), [0, 1.52, 0.58])
  p.add(new SphereGeometry(0.04, 20, 14), glow(), [0, 1.62, 0.58])
}

export const pendant = (f: Finish, p: Parts) => {
  const m = M.metal(f.cupula)
  p.rod(0.055, 0.018, m, [0, 0.891, 0], { seg: 32 })
  p.rod(0.0022, 0.62, M.plain('cabo', '#1d1c1f', 0.7), [0, 0.57, 0], { seg: 6 })
  p.rod(0.018, 0.05, m, [0, 0.245, 0], { seg: 20 })
  p.add(dome(0.2, 0.24), m)
  p.add(new SphereGeometry(0.035, 20, 14), glow(), [0, 0.08, 0])
}

export const track = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.metal(f.corpo)
  p.box([w, 0.03, Math.min(0.035, d)], b, [0, h - 0.015, 0], { r: 0.004 })
  const n = Math.max(2, Math.round(w / 0.4))
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * ((w - 0.12) / (n - 1))
    const tilt = -0.45
    const c = h - 0.085
    p.rod(0.006, 0.04, b, [x, h - 0.045, 0], { seg: 10 })
    p.rod(0.028, 0.09, b, [x, c, 0], { rot: [tilt, 0, 0], seg: 24 })
    p.rod(0.021, 0.004, glow(), [x, c - 0.046 * Math.cos(tilt), -0.046 * Math.sin(tilt)], { rot: [tilt, 0, 0], seg: 20 })
  }
}

export const sconce = (f: Finish, p: Parts) => {
  const b = M.metal(f.corpo)
  p.rod(0.045, 0.012, b, [0, 0.1, -0.094], { rot: [Math.PI / 2, 0, 0], seg: 32 })
  p.rod(0.007, 0.1, b, [0, 0.1, -0.036], { rot: [Math.PI / 2, 0, 0], seg: 12 })
  p.add(lathe([[0, 0], [0.03, 0], [0.08, 0.155], [0.076, 0.158], [0.027, 0.008], [0, 0.008]], 36), b, [0, 0.08, 0.015])
  p.add(new SphereGeometry(0.026, 18, 12), glow(), [0, 0.16, 0.015])
}

export const mushroom = (f: Finish, p: Parts) => {
  const m = M.opal(f.corpo)
  p.add(lathe([[0, 0], [0.085, 0], [0.087, 0.01], [0.05, 0.045], [0.044, 0.18], [0, 0.18]], 40), m)
  const cap: [number, number][] = [[0, 0]]
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * (Math.PI / 2)
    cap.push([Math.cos(a) * 0.13, Math.sin(a) * 0.13])
  }
  p.add(lathe(cap, 48), m, [0, 0.18, 0])
}
