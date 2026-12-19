import { PlaneGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as M from '../materials'
import { FACE, fanHead, screen } from './helpers'
import { bend, lathe, project, type Finish, type Parts, type Vec } from './parts'

export const airCon = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  const dark = M.plain('vao-ar', '#2a2b2f', 0.9)
  const [w, d, h] = [0.8, 0.2, 0.29]
  const shell = new RoundedBoxGeometry(w, h, d, 6, 0.03)
  
  bend(shell, (v) => { if (v.z > 0 && v.y < -0.06) v.z -= (-0.06 - v.y) * 0.62 })
  shell.computeVertexNormals()
  project(shell, 'x', [0.6, 1.2], 1)
  p.add(shell, b, [0, h / 2, 0])
  p.box([w - 0.12, 0.004, 0.07], dark, [0, 0.0415, 0.0665], { r: 0.001, rot: [0.95, 0, 0] })
  p.box([w - 0.13, 0.006, 0.045], b, [0, 0.034, 0.072], { r: 0.002, rot: [0.5, 0, 0] })
  p.box([w - 0.065, 0.0025, 0.003], dark, [0, 0.094, 0.099], { r: 0.0005, seg: 1 })
  for (let i = 0; i < 7; i++) p.box([w - 0.1, 0.002, 0.008], dark, [0, h, -0.065 + i * 0.018], { r: 0.0005, seg: 1 })
  p.box([0.03, 0.005, 0.002], M.plain('led', '#7fd0c0', 0.4), [0.31, 0.125, 0.1], { r: 0.0005, seg: 1 })
}

export const fanFloor = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  p.add(lathe([[0, 0], [0.185, 0], [0.19, 0.006], [0.186, 0.018], [0.05, 0.032], [0.024, 0.05], [0, 0.05]], 48), b)
  p.rod(0.015, 0.62, b, [0, 0.35, 0])
  p.rod(0.011, 0.36, M.casing('aco'), [0, 0.82, 0])
  p.rod(0.02, 0.05, b, [0, 0.66, 0])
  p.box([0.05, 0.1, 0.05], b, [0, 1.0, -0.03], { r: 0.014, seg: 3 })
  fanHead(p, f, 0.212, [0, 1.085, 0.05])
}

export const fanDesk = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  p.add(lathe([[0, 0], [0.08, 0], [0.083, 0.006], [0.08, 0.02], [0.028, 0.036], [0, 0.036]], 40), b)
  p.rod(0.015, 0.2, b, [0, 0.12, -0.035], { top: 0.012 })
  for (let i = 0; i < 3; i++) p.rod(0.007, 0.006, M.plain('botao', '#8d9399', 0.5), [-0.022 + i * 0.022, 0.026, 0.052], { seg: 14 })
  fanHead(p, f, 0.154, [0, 0.244, 0.035])
}

export const printer = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  const black = M.plain('plastico', '#1b1b1e', 0.5)
  const paper = M.plain('papel', '#f4f1ea', 0.9)
  p.box([0.42, 0.135, 0.34], b, [0, 0.0725, -0.005], { r: 0.014, seg: 4 })
  p.box([0.41, 0.034, 0.33], b, [0, 0.16, -0.005], { r: 0.01, seg: 4 })
  p.box([0.405, 0.004, 0.325], black, [0, 0.1415, -0.004], { r: 0.001, seg: 1 })
  p.box([0.27, 0.046, 0.01], black, [0, 0.062, 0.162], { r: 0.003 })
  p.box([0.21, 0.003, 0.09], paper, [0, 0.052, 0.128], { r: 0.0008, seg: 1 })
  p.box([0.1, 0.028, 0.006], M.plain('tela', '#17191f', 0.25), [-0.13, 0.113, 0.1635], { r: 0.002, seg: 1 })
  for (const x of [0.12, 0.15]) p.rod(0.007, 0.005, black, [x, 0.113, 0.166], { rot: [Math.PI / 2, 0, 0], seg: 16 })
}

export const notebook = (f: Finish, p: Parts) => {
  const shell = M.casing(f.corpo)
  const dark = M.plain('tela', '#17191f', 0.25)
  p.box([0.32, 0.014, 0.215], shell, [0, 0.009, 0.0175], { r: 0.005 })
  p.box([0.275, 0.002, 0.1], dark, [0, 0.0163, -0.016], { r: 0.0008, seg: 1 })
  p.box([0.1, 0.0015, 0.065], M.casing('aco'), [0, 0.0163, 0.078], { r: 0.0006, seg: 1 })
  const tilt = -0.2
  const at = (up: number, out: number): Vec => [0, 0.014 + up * Math.cos(tilt) - out * Math.sin(tilt), -0.087 + up * Math.sin(tilt) + out * Math.cos(tilt)]
  p.box([0.32, 0.2, 0.007], shell, at(0.1, 0), { r: 0.003, rot: [tilt, 0, 0] })
  p.box([0.308, 0.188, 0.002], dark, at(0.1, 0.0035), { r: 0.0008, seg: 1, rot: [tilt, 0, 0] })
  p.add(new PlaneGeometry(0.296, 0.176), M.screen(), at(0.1, 0.0048), [tilt, 0, 0])
}

export const monitor = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  const dark = M.plain('tela', '#17191f', 0.25)
  p.box([0.24, 0.01, 0.19], b, [0, 0.005, 0], { r: 0.004, seg: 3 })
  p.box([0.045, 0.24, 0.014], b, [0, 0.12, -0.045], { r: 0.005 })
  p.box([0.1, 0.1, 0.03], b, [0, 0.27, -0.032], { r: 0.008 })
  p.box([0.62, 0.36, 0.022], b, [0, 0.28, -0.008], { r: 0.006 })
  p.box([0.608, 0.348, 0.003], dark, [0, 0.28, 0.0032], { r: 0.001, seg: 1 })
  p.add(new PlaneGeometry(0.596, 0.33), M.screen(), [0, 0.284, 0.0052])
}

export const coffee = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  const steel = M.casing('aco')
  const black = M.plain('plastico', '#1b1b1e', 0.5)
  p.box([0.2, 0.04, 0.32], b, [0, 0.02, 0], { r: 0.008, seg: 3 })
  p.box([0.2, 0.25, 0.16], b, [0, 0.165, -0.08], { r: 0.012, seg: 3 })
  p.box([0.2, 0.09, 0.29], b, [0, 0.255, -0.015], { r: 0.016, seg: 4 })
  p.box([0.17, 0.004, 0.13], steel, [0, 0.041, 0.085], { r: 0.001 })
  for (let i = 0; i < 7; i++) p.box([0.15, 0.002, 0.005], black, [0, 0.0435, 0.036 + i * 0.016], { r: 0.0005, seg: 1 })
  p.box([0.17, 0.004, 0.2], steel, [0, 0.301, -0.03], { r: 0.0015 })
  p.rod(0.034, 0.03, steel, [0, 0.196, 0.07], { seg: 32 })
  p.rod(0.031, 0.02, steel, [0, 0.172, 0.07], { seg: 32, top: 0.034 })
  p.rod(0.011, 0.07, black, [0, 0.176, 0.123], { rot: [Math.PI / 2 + 0.12, 0, 0], top: 0.009, seg: 18 })
  p.rod(0.005, 0.024, steel, [0, 0.152, 0.07], { seg: 12 })
  for (const x of [-0.055, 0, 0.055]) p.rod(0.011, 0.008, x ? steel : black, [x, 0.26, 0.131], { rot: [Math.PI / 2, 0, 0], seg: 22 })
  p.add(lathe([[0, 0.002], [0.018, 0], [0.027, 0.012], [0.03, 0.045], [0.028, 0.045], [0.024, 0.014], [0, 0.01]], 28), M.ceramic('porcelana'), [0, 0.044, 0.07])
}

export const monitorArm = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  
  p.box([0.07, 0.02, 0.06], b, [0, 0.01, -0.11], { r: 0.004 })
  p.rod(0.014, 0.4, b, [0, 0.22, -0.11], { seg: 18 })
  p.box([0.03, 0.026, 0.15], b, [0, 0.39, -0.05], { r: 0.008, rot: [0.25, 0, 0] })
  p.box([0.03, 0.026, 0.09], b, [0, 0.355, 0.03], { r: 0.008, rot: [0.6, 0, 0] })
  p.box([0.09, 0.09, 0.02], b, [0, 0.32, 0.06], { r: 0.006 })
  screen(p, b, [0, 0.32, 0.075])
}

export const laptopStand = (f: Finish, p: Parts) => {
  const metal = M.metal(f.corpo)
  const tilt = 0.32
  
  p.box([0.28, 0.008, 0.24], metal, [0, 0.085, 0], { r: 0.003, rot: [tilt, 0, 0] })
  for (const x of [-0.12, 0.12]) {
    p.box([0.02, 0.12, 0.012], metal, [x, 0.07, -0.085], { r: 0.003, rot: [-0.2, 0, 0] })
    p.box([0.02, 0.008, 0.2], metal, [x, 0.004, -0.01], { r: 0.003 })
  }
  
  const shell = M.casing('aco')
  p.box([0.32, 0.014, 0.215], shell, [0, 0.098, 0.004], { r: 0.005, rot: [tilt, 0, 0] })
  p.box([0.32, 0.2, 0.007], shell, [0, 0.27, -0.1], { r: 0.003, rot: [-0.18, 0, 0] })
  p.box([0.308, 0.188, 0.002], M.plain('tela', '#17191f', 0.25), [0, 0.27, -0.0955], { r: 0.0008, seg: 1, rot: [-0.18, 0, 0] })
  p.add(new PlaneGeometry(0.296, 0.176), M.screen(), [0, 0.271, -0.0942], [-0.18, 0, 0])
}

export const keyboard = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  const key = M.plain('tecla', '#2b2c31', 0.55)
  p.box([0.44, 0.02, 0.14], b, [-0.07, 0.01, 0], { r: 0.006 })
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 15; c++) {
      
      if (r === 4 && c > 4 && c < 10) continue
      p.box([0.023, 0.006, 0.019], key, [-0.07 - 0.196 + c * 0.028, 0.022, -0.052 + r * 0.025], { r: 0.002, seg: 1 })
    }
  }
  p.box([0.134, 0.006, 0.019], key, [-0.07 - 0.196 + 7 * 0.028, 0.022, -0.052 + 4 * 0.025], { r: 0.002, seg: 1 })
  p.box([0.06, 0.034, 0.1], b, [0.25, 0.017, 0.01], { r: 0.026, seg: 6 })
}

export const speakers = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  const cone = M.plain('cone', '#2b2c31', 0.7)
  for (const x of [-0.34, 0.34]) {
    p.box([0.12, 0.2, 0.14], b, [x, 0.1, 0], { r: 0.012, seg: 3 })
    p.rod(0.042, 0.004, cone, [x, 0.075, 0.071], { rot: FACE, seg: 32 })
    p.rod(0.014, 0.004, cone, [x, 0.155, 0.071], { rot: FACE, seg: 24 })
  }
}

export const headsetStand = (f: Finish, p: Parts) => {
  const b = M.casing(f.corpo)
  p.rod(0.065, 0.014, b, [0, 0.007, 0], { seg: 32 })
  p.rod(0.009, 0.24, b, [0, 0.13, 0], { seg: 14 })
  p.box([0.08, 0.012, 0.03], b, [0, 0.25, 0], { r: 0.005 })
  
  p.add(new TorusGeometry(0.078, 0.011, 10, 32, Math.PI), M.plain('arco', '#25262b', 0.6), [0, 0.205, 0])
  for (const x of [-0.078, 0.078]) p.rod(0.042, 0.034, M.plain('concha', '#1d1e22', 0.5), [x, 0.19, 0], { rot: [0, 0, Math.PI / 2], seg: 24 })
}
