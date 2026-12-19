import * as M from '../materials'
import { lathe, type Parts } from './parts'

const SPINES = ['#8d3f2f', '#d9cdb8', '#31456e', '#c29a4a', '#5a5f4a', '#e7e1d6', '#3c3036', '#b0694b', '#8798a6']

export const books = (p: Parts, x0: number, x1: number, y: number, z: number, r: () => number, max = 0.27) => {
  let x = x0
  while (x < x1 - 0.02) {
    const t = 0.014 + r() * 0.026
    const h = max * (0.68 + r() * 0.3)
    const d = 0.13 + r() * 0.05
    const c = SPINES[Math.floor(r() * SPINES.length)]
    p.box([t, h, d], M.plain(`livro${c}`, c, 0.75), [x + t / 2, y + h / 2, z + d / 2 - 0.1], { r: 0.002, seg: 1 })
    x += t + 0.0015
  }
}

export const vase = (p: Parts, x: number, y: number, z: number, s: number, color: string) =>
  p.add(lathe([[0, 0], [0.05 * s, 0], [0.085 * s, 0.06 * s], [0.08 * s, 0.12 * s], [0.035 * s, 0.18 * s], [0.04 * s, 0.21 * s], [0.032 * s, 0.208 * s], [0, 0.17 * s]], 32),
    M.plain(`vaso${color}`, color, 0.55), [x, y, z])

export const crate = (p: Parts, x: number, y: number, z: number, c: string) =>
  p.box([0.27, 0.2, 0.25], M.fabric(c), [x, y + 0.1, z], { r: 0.012, seg: 3, cloth: true })

export const PROPS: Record<string, (p: Parts, r: () => number) => void> = {
  'estante-alta': (p, r) => {
    crate(p, -0.2, 0.132, 0, 'linho')
    crate(p, 0.13, 0.132, 0, 'grafite')
    books(p, -0.35, 0.08, 0.542, 0, r)
    vase(p, 0.22, 0.542, 0, 1, '#d8d0c4')
    vase(p, -0.24, 0.962, 0, 1.15, '#a8553c')
    books(p, 0.02, 0.35, 0.962, 0, r)
    books(p, -0.35, -0.08, 1.382, 0, r, 0.24)
  },
  'estante-escada': (p, r) => {
    books(p, -0.25, 0.08, 0.26, -0.02, r, 0.26)
    vase(p, 0.17, 0.26, -0.03, 1, '#a8553c')
    books(p, -0.06, 0.25, 0.66, -0.05, r, 0.24)
    vase(p, -0.15, 1.05, -0.12, 0.8, '#d8d0c4')
    vase(p, 0.12, 1.41, -0.15, 0.6, '#3f5f93')
  },
  'estante-baixa': (p, r) => {
    books(p, -0.57, -0.25, 0.442, 0, r)
    books(p, 0.24, 0.44, 0.442, 0, r)
    crate(p, 0, 0.088, 0, 'linho')
    books(p, 0.24, 0.55, 0.088, 0, r, 0.26)
    vase(p, 0, 0.442, 0, 1, '#d8d0c4')
  },
}

export const laptop = (p: Parts) => {
  const shell = M.metal('aco')
  const dark = M.plain('tela', '#17191f', 0.25)
  p.box([0.31, 0.012, 0.215], shell, [0, 0.006, 0], { r: 0.005 })
  p.box([0.27, 0.002, 0.1], dark, [0, 0.0122, -0.03], { r: 0.0008, seg: 1 })
  p.box([0.31, 0.205, 0.007], shell, [0, 0.107, -0.135], { r: 0.003, rot: [-0.27, 0, 0] })
  p.box([0.296, 0.19, 0.002], dark, [0, 0.1085, -0.131], { r: 0.0008, seg: 1, rot: [-0.27, 0, 0] })
}
export const mug = (p: Parts, x: number, z: number) =>
  p.add(lathe([[0, 0], [0.036, 0], [0.04, 0.006], [0.04, 0.09], [0.037, 0.09], [0.036, 0.01], [0, 0.01]], 28), M.plain('caneca', '#e9e2d6', 0.5), [x, 0, z])
