import * as M from '../materials'
import { ARM, PEDESTAL } from '../../model/catalog'
import { knob, trestle } from './helpers'
import { TorusGeometry } from 'three'
import { lathe, type Dim, type Finish, type Parts } from './parts'

export const desk = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const top = M.wood(f.tampo)
  const steel = M.metal(f.pes)
  p.box([w, 0.028, d], top, [0, h - 0.014, 0], { r: 0.006, seg: 3 })
  trestle(p, -w / 2 + 0.05, 0, d - 0.06, h, steel)
  trestle(p, w / 2 - 0.05, 0, d - 0.06, h, steel)
  p.box([w - 0.1, 0.04, 0.02], steel, [0, h - 0.05, -d / 2 + 0.06], { r: 0.004 })
}

export const deskL = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const top = M.wood(f.tampo)
  const steel = M.metal(f.pes)
  const arm = ARM / 100
  const [x, z] = [w / 2, d / 2]
  p.box([w, 0.028, arm], top, [0, h - 0.014, arm / 2 - z], { r: 0.006, seg: 3 })
  p.box([arm, 0.028, d - arm - 0.002], top, [arm / 2 - x, h - 0.014, arm / 2 + 0.001], { r: 0.006, seg: 3, grain: 'z' })
  trestle(p, x - 0.05, arm / 2 - z, 0.54, h, steel)
  trestle(p, 0.05 - x, arm / 2 - z, 0.54, h, steel)
  trestle(p, arm / 2 - x, z - 0.05, 0.54, h, steel, true)
  p.box([w - 0.1, 0.04, 0.02], steel, [0, h - 0.05, 0.06 - z], { r: 0.004 })
  p.box([0.02, 0.04, d - 0.2], steel, [0.06 - x, h - 0.05, 0.03], { r: 0.004 })
}

export const writing = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.wood(f.corpo)
  const pull = M.metal(f.puxador)
  p.box([w, 0.022, d], b, [0, h - 0.011, 0], { r: 0.006, seg: 3 })
  p.box([w - 0.03, 0.066, d - 0.055], b, [0, h - 0.056, -0.0125], { r: 0.003, grain: 'x' })
  const n = w < 0.85 ? 1 : w > 1.35 ? 3 : 2
  const each = (w - 0.09) / n
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * each
    p.box([each - 0.008, 0.052, 0.014], b, [x, h - 0.055, d / 2 - 0.036], { r: 0.003, grain: 'x' })
    knob(p, x, h - 0.055, d / 2 - 0.033, pull)
  }
  const leg = h - 0.088
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.rod(0.011, leg, b, [x * (w / 2 - 0.04), leg / 2, z * (d / 2 - 0.04)], { top: 0.02, seg: 20 })
}

export const pedestal = (f: Finish, p: Parts, { w, d, h }: Dim) => {
  const b = M.wood(f.corpo)
  const pull = M.metal(f.puxador)
  const t = 0.022
  const pw = PEDESTAL / 100
  const x = w / 2 - pw / 2
  const deep = d - 0.02
  const tall = h - 0.04
  p.box([w, 0.036, d], b, [0, h - 0.018, 0], { r: 0.005, seg: 3 })
  p.box([0.028, tall, deep], b, [0.014 - w / 2, tall / 2, 0], { r: 0.003, grain: 'y' })
  p.box([w - pw - 0.03, tall * 0.42, 0.014], b, [-pw / 2 + 0.014, h - 0.04 - tall * 0.21, 0.03 - d / 2], { r: 0.002, grain: 'x' })
  for (const s of [-1, 1]) p.box([t, tall, deep], b, [x + s * (pw / 2 - t / 2), tall / 2, 0], { r: 0.003, grain: 'y' })
  p.box([pw - t * 2, tall - 0.06, deep - 0.03], M.plain('vao', '#1c1614', 0.95), [x, tall / 2 + 0.02, -0.01], { r: 0.001 })
  p.box([pw - t * 2, 0.05, 0.014], M.plain('rodape-movel', '#2b2422', 0.8), [x, 0.028, deep / 2 - 0.04], { r: 0.001 })
  let y = 0.058
  const room = tall - y - 0.004
  for (const part of [0.42, 0.29, 0.29]) {
    const dh = room * part - 0.004
    p.box([pw - t * 2 - 0.006, dh, 0.018], b, [x, y + dh / 2, deep / 2 - 0.012], { grain: 'x', r: 0.0025 })
    p.box([0.13, 0.009, 0.009], pull, [x, y + dh - 0.035, deep / 2 + 0.002], { r: 0.004 })
    y += room * part
  }
}

export const tableRound = (f: Finish, p: Parts) => {
  const steel = M.metal(f.pes)
  p.rod(0.45, 0.028, M.wood(f.tampo), [0, 0.736, 0], { seg: 80 })
  p.rod(0.14, 0.012, steel, [0, 0.716, 0], { seg: 36 })
  p.rod(0.03, 0.69, steel, [0, 0.365, 0], { seg: 28 })
  p.add(lathe([[0, 0], [0.235, 0], [0.24, 0.006], [0.234, 0.016], [0.06, 0.026], [0.032, 0.05], [0, 0.05]], 56), steel)
}

export const tableSide = (f: Finish, p: Parts) => {
  const steel = M.metal(f.pes)
  p.rod(0.225, 0.022, M.wood(f.tampo), [0, 0.489, 0], { seg: 64 })
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    p.rod(0.008, 0.478, steel, [Math.cos(a) * 0.17, 0.239, Math.sin(a) * 0.17], { seg: 14 })
  }
  p.add(new TorusGeometry(0.17, 0.006, 10, 56), steel, [0, 0.12, 0], [Math.PI / 2, 0, 0])
}
