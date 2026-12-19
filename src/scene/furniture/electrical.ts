import * as M from '../materials'
import { FACE, glow } from './helpers'
import { lathe, type Finish, type Parts } from './parts'

export const plate = (f: Finish, p: Parts) => {
  p.box([0.08, 0.12, 0.007], M.casing(f.corpo), [0, 0.06, -0.0015], { r: 0.0028, seg: 3 })
  return 0.06
}
export const hole = () => M.plain('furo', '#34353a', 0.7)

export const socket = (f: Finish, p: Parts) => {
  const y = plate(f, p)
  
  p.rod(0.0215, 0.003, M.casing(f.corpo), [0, y, 0.0035], { rot: FACE, seg: 32 })
  p.rod(0.0185, 0.0006, M.plain('rebaixo', '#d9d9d6', 0.5), [0, y, 0.0052], { rot: FACE, seg: 32 })
  for (const [x, dy] of [[-0.0095, 0.002], [0.0095, 0.002], [0, -0.008]]) p.rod(0.0021, 0.0008, hole(), [x, y + dy, 0.0057], { rot: FACE, seg: 12 })
}

export const lightSwitch = (f: Finish, p: Parts) => {
  const y = plate(f, p)
  p.box([0.026, 0.044, 0.004], M.casing(f.corpo), [0, y, 0.0035], { r: 0.0015, rot: [0.08, 0, 0] })
  p.box([0.006, 0.0025, 0.0006], M.plain('led', '#7fd0c0', 0.4), [0, y - 0.016, 0.0058], { r: 0.0003, seg: 1 })
}

export const network = (f: Finish, p: Parts) => {
  const y = plate(f, p)
  p.box([0.018, 0.016, 0.0012], hole(), [0, y, 0.0026], { r: 0.0008, seg: 1 })
  p.box([0.006, 0.003, 0.0014], hole(), [0, y - 0.0088, 0.0026], { r: 0.0004, seg: 1 })
}

export const ceilingLight = (f: Finish, p: Parts) => {
  p.rod(0.15, 0.012, M.casing(f.corpo), [0, 0.054, 0], { seg: 40 })
  p.add(lathe([[0, 0], [0.11, 0], [0.135, 0.012], [0.142, 0.048], [0, 0.048]], 40), glow())
}
