import type { Fill, Module, Section } from './types'

export const BOARD = 18
export const THIN = 15
export const BACK = 6

export const PLINTH = 70

const GAP = 3
const FRONT = BOARD + 2

const SLIDE = 13
const SLIDES = [250, 300, 350, 400, 450, 500, 550, 600]

const WIDE = 500
const DOOR = 600

const FLAP = 1000

const RAIL = 150
const LIP = 40

const SHEET_AREA = 2.75 * 1.85

export const SHEET = 270

export const FILLS: Record<Fill, string> = {
  portas: 'Portas', gavetas: 'Gavetas', aberto: 'Aberto', nicho: 'Nicho',
  basculante: 'Basculante', sapateira: 'Sapateira', cabideiro: 'Cabideiro', vao: 'Vão livre',
}
export const FILL_ORDER: Fill[] = ['portas', 'gavetas', 'aberto', 'nicho', 'basculante', 'sapateira', 'cabideiro', 'vao']

const MIN: Record<Fill, { w: number; h: number }> = {
  portas: { w: 12, h: 12 }, gavetas: { w: 18, h: 10 }, aberto: { w: 8, h: 6 }, nicho: { w: 8, h: 6 },
  basculante: { w: 20, h: 15 }, sapateira: { w: 25, h: 18 }, cabideiro: { w: 30, h: 40 }, vao: { w: 8, h: 4 },
}

const GIVE: Fill[] = ['vao', 'aberto', 'nicho', 'portas', 'basculante', 'cabideiro', 'sapateira', 'gavetas']

export interface Planned { modules: Module[]; w: number; d: number; h: number; hung: boolean }

const clamp = (v: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, v))
const total = <T>(list: T[], f: (v: T) => number) => list.reduce((s, v) => s + f(v), 0)

export const countRange = (fill: Fill, clear: number): [number, number] => {
  if (fill === 'vao' || fill === 'cabideiro') return [0, 0]
  if (fill === 'gavetas') return [1, clamp(Math.floor(clear / 10), [1, 12])]
  if (fill === 'sapateira') return [1, clamp(Math.floor(clear / 16), [1, 10])]
  
  return [0, clamp(Math.floor((clear - 12) / 13.8), [0, 12])]
}

const lost = (parts: Section[], k: number, hung: boolean) => {
  const below = k ? BOARD / 20 : parts[0].fill === 'vao' ? 0 : (hung ? BOARD : PLINTH + BOARD) / 10
  const above = k === parts.length - 1 ? BOARD / 10 : BOARD / 20
  return below + above
}
const minOf = (parts: Section[], k: number, hung: boolean) => Math.ceil(MIN[parts[k].fill].h + lost(parts, k, hung))

export const clearOf = (parts: Section[], k: number, hung: boolean) => parts[k].h - lost(parts, k, hung)

export const minHeight = (m: Module, hung: boolean) => total(m.parts.map((_, k) => k), (k) => minOf(m.parts, k, hung))

export const partRange = (m: Module, k: number, H: number, hung: boolean): [number, number] =>
  [minOf(m.parts, k, hung), H - minHeight(m, hung) + minOf(m.parts, k, hung)]
export const minWidth = (m: Module) => Math.max(...m.parts.map((p) => MIN[p.fill].w))

export const maxWidth = (m: Module) => (m.parts.every((p) => p.fill === 'vao') ? 700 : SHEET)

const spread = (list: Section[], left: number, H: number, hung: boolean, skip = -1) => {
  const order = list.map((_, k) => k).filter((k) => k !== skip)
    .sort((a, b) => GIVE.indexOf(list[a].fill) - GIVE.indexOf(list[b].fill) || b - a)
  for (const k of order) {
    if (!left) break
    const next = clamp(list[k].h + left, [minOf(list, k, hung), H])
    left -= next - list[k].h
    list[k].h = next
  }
}

const counted = (list: Section[], hung: boolean) =>
  list.map((p, k): Section => ({ fill: p.fill, h: p.h, n: clamp(Math.round(p.n), countRange(p.fill, clearOf(list, k, hung))) }))

export const fitParts = (parts: Section[], H: number, hung: boolean): Section[] => {
  let list = parts.map((p) => ({ ...p, h: Math.max(1, Math.round(p.h) || 1) }))
  if (!list.length) list = [{ fill: 'aberto', h: H, n: 1 }]
  while (list.length > 1 && total(list.map((_, k) => k), (k) => minOf(list, k, hung)) > H) list.pop()
  if (minOf(list, 0, hung) > H && list[0].fill !== 'vao') list[0] = { ...list[0], fill: 'aberto' }
  list.forEach((p, k) => { p.h = clamp(p.h, [minOf(list, k, hung), H]) })
  spread(list, H - total(list, (p) => p.h), H, hung)
  return counted(list, hung)
}

export const setPartHeight = (parts: Section[], k: number, h: number, H: number, hung: boolean): Section[] => {
  const list = parts.map((p) => ({ ...p }))
  list[k].h = clamp(Math.round(h), partRange({ w: 0, parts: list }, k, H, hung))
  spread(list, H - total(list, (p) => p.h), H, hung, k)
  return fitParts(list, H, hung)
}

const isDeskModule = (m: Module) => m.parts[0].fill === 'vao'

export const fitModules = (modules: Module[], w: number, h: number, hung: boolean): Module[] => {
  const H = Math.round(h)
  w = Math.round(w)
  let list: Module[] = modules.filter((m) => m && m.parts?.length).map((m) => ({ ...m, parts: m.parts.map((p) => ({ ...p })) }))
  if (!list.length) list = [{ w, parts: [{ fill: 'aberto', h: H, n: 1 }] }]
  list.forEach((m) => { m.w = clamp(Math.round(m.w) || 0, [minWidth(m), maxWidth(m)]) })
  while (list.length > 1 && total(list, minWidth) > w) list.pop()
  if (minWidth(list[0]) > w) list[0].parts = list[0].parts.map((p) => (MIN[p.fill].w > w ? { ...p, fill: 'aberto' } : p))
  while (total(list, maxWidth) < w) {
    const model = list.findLast((m) => !m.parts.every((p) => p.fill === 'vao')) ?? { w: 0, parts: [{ fill: 'portas', h: H, n: 1 }] }
    const copy: Module = { ...model, parts: model.parts.map((p) => ({ ...p })) }
    list.push({ ...copy, w: minWidth(copy) })
  }
  let left = w - total(list, (m) => m.w)
  while (left) {
    const step = Math.sign(left)
    const able = list.filter((m) => clamp(m.w + step, [minWidth(m), maxWidth(m)]) !== m.w)
    if (!able.length) break
    const pick = able.find(isDeskModule) ?? able.reduce((a, b) => (step * (b.w - a.w) < 0 ? b : a))
    pick.w += step
    left -= step
  }
  const out = list.map((m): Module => {
    const mh = m.h === undefined ? H : Math.min(H, Math.max(10, Math.round(m.h) || H))
    return { w: m.w, ...(mh < H ? { h: mh } : {}), parts: fitParts(m.parts, mh, hung) }
  })
  
  if (out.every((m) => m.h !== undefined)) {
    const tall = out.reduce((a, b) => (b.h! > a.h! ? b : a))
    delete tall.h
    tall.parts = fitParts(tall.parts, H, hung)
  }
  return out
}

export const heightOf = (m: Module, H: number) => m.h ?? H

export const partText = (p: Section) =>
  p.fill === 'gavetas' ? (p.n === 1 ? '1 gaveta' : `${p.n} gavetas`)
    : p.fill === 'sapateira' ? `sapateira de ${p.n} ${p.n === 1 ? 'degrau' : 'degraus'}`
      : `${FILLS[p.fill].toLowerCase()}${p.n && p.fill !== 'vao' && p.fill !== 'cabideiro' ? ` com ${p.n} ${p.n === 1 ? 'prateleira' : 'prateleiras'}` : ''}`
export const moduleText = (m: Module) =>
  `${m.w} cm${m.h ? ` por ${m.h} cm de altura` : ''}: ${m.parts.length === 1 ? partText(m.parts[0]) : `${m.parts.map((p) => `${partText(p)} (${p.h} cm)`).join(', ')}, de baixo para cima`}`

export interface Panel { x0: number; x1: number; z0: number; z1: number }
export interface Face extends Panel { type: 'porta' | 'gaveta' | 'basculante'; hinge?: 'left' | 'right' | 'top' }
export interface Cell {
  fill: Fill
  n: number
  
  z0: number
  z1: number
  
  b0: number
  b1: number
  faces: Face[]
  
  shelves: number[]
  
  rod?: number
  
  back: [number, number]
}
export interface Bay {
  
  x0: number
  x1: number
  
  in0: number
  in1: number
  
  H: number
  top: number
  
  base?: number
  
  boards: number[]
  
  rail: boolean
  cells: Cell[]
}

export interface Upright { x: number; z1: number; end: boolean }

export const facade = ({ modules, h, hung }: Planned) => {
  const H = h * 10
  const z0 = hung ? 0 : PLINTH
  let x = 0
  const bays = modules.map((m, i): Bay => {
    const [x0, x1] = [x, (x += m.w * 10)]
    const MH = heightOf(m, h) * 10
    const top = MH - BOARD
    const [f0, f1] = [x0 + 2, x1 - 2]
    const cuts = m.parts.reduce((list, p) => [...list, list[list.length - 1] + p.h * 10], [0])
    const last = m.parts.length - 1
    const vao = (k: number) => m.parts[k].fill === 'vao'
    
    const joint = (k: number) => !(vao(k - 1) && vao(k))
    const boards: number[] = []
    for (let k = 1; k <= last; k++) if (joint(k)) boards.push(cuts[k] - BOARD / 2)
    const cells = m.parts.map((p, k): Cell => {
      const b0 = k ? (joint(k) ? cuts[k] + BOARD / 2 : cuts[k]) : vao(0) ? 0 : z0 + BOARD
      const b1 = k === last ? top : joint(k + 1) ? cuts[k + 1] - BOARD / 2 : cuts[k + 1]
      const fz0 = k ? cuts[k] + GAP / 2 : z0
      const fz1 = k === last ? top - GAP : cuts[k + 1] - GAP / 2
      const faces: Face[] = []
      const row = (n: number, type: Face['type'], hinge: (d: number) => Face['hinge']) => {
        const each = (f1 - f0 - GAP * (n - 1)) / n
        for (let d = 0; d < n; d++) faces.push({ type, hinge: hinge(d), x0: f0 + d * (each + GAP), x1: f0 + d * (each + GAP) + each, z0: fz0, z1: fz1 })
      }
      if (p.fill === 'portas') {
        const n = x1 - x0 <= WIDE ? 1 : Math.max(2, Math.ceil((x1 - x0) / DOOR))
        row(n, 'porta', (d) => (n === 1 ? (i % 2 ? 'right' : 'left') : d < n / 2 ? 'left' : 'right'))
      } else if (p.fill === 'basculante') row(Math.ceil((x1 - x0) / FLAP), 'basculante', () => 'top')
      else if (p.fill === 'gavetas') {
        const each = (fz1 - fz0 - GAP * (p.n - 1)) / p.n
        for (let d = 0; d < p.n; d++) faces.push({ type: 'gaveta', x0: f0, x1: f1, z0: fz0 + d * (each + GAP), z1: fz0 + d * (each + GAP) + each })
      }
      const shelves: number[] = []
      if (p.fill !== 'gavetas' && p.fill !== 'vao' && p.fill !== 'cabideiro') {
        const gap = (b1 - b0 - BOARD * p.n) / (p.n + 1)
        for (let d = 0; d < p.n; d++) shelves.push(b0 + gap * (d + 1) + BOARD * d)
      }
      return {
        fill: p.fill, n: p.n, z0: cuts[k], z1: cuts[k + 1], b0, b1, faces, shelves,
        ...(p.fill === 'cabideiro' ? { rod: b1 - 60 } : {}),
        back: [k ? cuts[k] : z0, k === last ? top : cuts[k + 1]],
      }
    })
    return {
      x0, x1, H: MH, top, boards, cells, rail: vao(last),
      ...(vao(0) ? {} : { base: z0 }),
      in0: x0 + (i ? BOARD / 2 : BOARD), in1: x1 - (i < modules.length - 1 ? BOARD / 2 : BOARD),
    }
  })
  const n = bays.length
  const uprights: Upright[] = bays.map((b, j) => ({ x: j ? b.x0 - BOARD / 2 : 0, z1: Math.max(b.top, j ? bays[j - 1].top : 0), end: !j }))
  uprights.push({ x: x - BOARD, z1: bays[n - 1].top, end: true })
  
  const tops: Panel[] = []
  for (let a = 0; a < n;) {
    let b = a
    while (b + 1 < n && bays[b + 1].H === bays[a].H) b++
    const from = a === 0 ? 0 : bays[a - 1].H > bays[a].H ? uprights[a].x + BOARD : uprights[a].x
    const to = b === n - 1 ? x : bays[b + 1].H > bays[b].H ? uprights[b + 1].x : uprights[b + 1].x + BOARD
    tops.push({ x0: from, x1: to, z0: bays[a].top, z1: bays[a].H })
    a = b + 1
  }
  return { W: x, H, z0, bays, uprights, tops }
}

export const depthOf = (d: number) => d * 10 - BACK - FRONT

export interface Cut { name: string; n: number; a: number; b: number; t: number; front?: boolean }
export interface Hardware { name: string; n: number; unit: string }

export const cutList = (p: Planned): Cut[] => {
  const { bays, uprights, tops } = facade(p)
  const deep = depthOf(p.d)
  const cuts: Cut[] = []
  const add = (name: string, a: number, b: number, t = BOARD, n = 1, front = false) => {
    ;[a, b] = [Math.round(a), Math.round(b)]
    const same = cuts.find((c) => c.name === name && c.a === a && c.b === b && c.t === t)
    if (same) same.n += n
    else cuts.push({ name, n, a, b, t, ...(front ? { front } : {}) })
  }
  for (const t of tops) add('Tampo', t.x1 - t.x0, p.d * 10)
  for (const u of uprights) add(u.end ? 'Lateral' : 'Divisória', u.z1, deep)
  for (const b of bays) {
    const w = b.in1 - b.in0
    if (b.base !== undefined) {
      add('Base', w, deep)
      if (b.base) add('Rodapé', w, b.base)
    }
    if (b.boards.length) add('Prateleira fixa', w, deep, BOARD, b.boards.length)
    if (b.rail) add('Travessa do vão', w, RAIL)
    for (const c of b.cells) {
      if (c.fill === 'vao') continue
      add(c.fill === 'nicho' ? 'Fundo do nicho' : 'Fundo', b.x1 - b.x0 - 2, c.back[1] - c.back[0], BACK)
      if (c.shelves.length && c.fill === 'sapateira') {
        add('Degrau da sapateira', w - 2, deep - 20, BOARD, c.shelves.length)
        add('Batente da sapateira', w - 2, LIP, BOARD, c.shelves.length)
      } else if (c.shelves.length) add('Prateleira', w - 2, deep - 20, BOARD, c.shelves.length)
      for (const f of c.faces) {
        const [wide, high] = [f.x1 - f.x0, f.z1 - f.z0]
        if (f.type === 'gaveta') add('Frente de gaveta', wide, high, BOARD, 1, true)
        else add(f.type === 'porta' ? 'Porta' : 'Porta basculante', high, wide, BOARD, 1, true)
        if (f.type !== 'gaveta') continue
        const len = slideOf(p.d)
        const box = boxHeight(f)
        add('Gaveta: lateral', len, box, THIN, 2)
        add('Gaveta: frente e traseira', w - SLIDE * 2 - THIN * 2, box, THIN, 2)
        add('Gaveta: fundo', w - SLIDE * 2, len, BACK)
      }
    }
  }
  return cuts
}

const boxHeight = (f: Panel) => Math.min(200, Math.max(70, Math.floor((f.z1 - f.z0 - 45) / 10) * 10))

const slideOf = (d: number) => SLIDES.findLast((s) => s <= depthOf(d) - 10) ?? depthOf(d) - 10

const hingesOf = (f: Face) => {
  const long = f.type === 'basculante' ? f.x1 - f.x0 : f.z1 - f.z0
  return long <= 900 ? 2 : long <= 1600 ? 3 : long <= 2000 ? 4 : 5
}

export const hardware = (p: Planned): Hardware[] => {
  const { bays } = facade(p)
  const cells = bays.flatMap((b) => b.cells.map((c) => ({ b, c })))
  const faces = cells.flatMap(({ c }) => c.faces)
  const flaps = faces.filter((f) => f.type === 'basculante')
  const drawers = faces.filter((f) => f.type === 'gaveta').length
  const shelves = cells.reduce((s, { c }) => s + (c.fill === 'sapateira' ? 0 : c.shelves.length), 0)
  const rods = new Map<number, number>()
  for (const { b, c } of cells) if (c.rod !== undefined) rods.set(Math.round(b.in1 - b.in0 - 4), (rods.get(Math.round(b.in1 - b.in0 - 4)) ?? 0) + 1)
  const list: Hardware[] = [
    { name: 'Dobradiça de 35 mm', n: faces.filter((f) => f.type !== 'gaveta').reduce((s, f) => s + hingesOf(f), 0), unit: 'un.' },
    { name: 'Pistão a gás para basculante', n: flaps.length * 2, unit: 'un.' },
    { name: `Corrediça telescópica de ${slideOf(p.d)} mm`, n: drawers, unit: drawers === 1 ? 'par' : 'pares' },
    { name: 'Puxador', n: faces.length, unit: 'un.' },
    { name: 'Suporte de prateleira', n: shelves * 4, unit: 'un.' },
    ...[...rods].map(([len, n]) => ({ name: `Tubo de cabideiro de ${len} mm`, n, unit: 'un.' })),
    { name: 'Suporte de tubo de cabideiro', n: [...rods.values()].reduce((s, n) => s + n * 2, 0), unit: 'un.' },
    { name: 'Fita de borda', n: Math.ceil(edgeBand(p)), unit: 'm' },
    { name: 'Suporte de fixação na parede', n: p.hung ? p.modules.length + 1 : 0, unit: 'un.' },
  ]
  return list.filter((h) => h.n > 0)
}

const edgeBand = (p: Planned) => {
  const mm = cutList(p).reduce((s, c) => {
    if (c.t !== BOARD || c.name === 'Rodapé' || c.name === 'Travessa do vão') return s
    const run = c.front ? (c.a + c.b) * 2 : c.name === 'Tampo' ? c.a + c.b * 2 : c.a
    return s + run * c.n
  }, 0)
  return (mm / 1000) * 1.1
}

export const boards = (p: Planned, copies = 1) =>
  [BOARD, THIN, BACK].map((t) => {
    const area = cutList(p).filter((c) => c.t === t).reduce((s, c) => s + (c.a * c.b * c.n) / 1e6, 0) * copies
    return { t, area, sheets: Math.ceil((area * 1.2) / SHEET_AREA) }
  }).filter((b) => b.area > 0)

export const tooLong = (p: Planned) => cutList(p).some((c) => c.t === BOARD && Math.max(c.a, c.b) > SHEET * 10)

const RATE = { [BOARD]: 340, [THIN]: 260, [BACK]: 120 } as Record<number, number>
const UNIT = { base: 250, porta: 60, gaveta: 120, basculante: 150, cabideiro: 50 }

export const estimate = (p: Planned) => {
  const cells = facade(p).bays.flatMap((b) => b.cells)
  const faces = cells.flatMap((c) => c.faces)
  const cost = boards(p).reduce((s, b) => s + b.area * RATE[b.t], UNIT.base)
    + faces.reduce((s, f) => s + UNIT[f.type], 0) + cells.filter((c) => c.rod !== undefined).length * UNIT.cabideiro
  return Math.round(cost / 10) * 10
}
