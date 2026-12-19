import { scaleFor } from '../model/assembly'
import { cuts, type Elevation, type Face, type FacePiece } from '../model/elevation'
import { plannedOf } from '../model/catalog'
import { finish } from '../model/finishes'
import { facade } from '../model/planned'
import { heightsOf } from '../model/rules'
import type { Pt, Room } from '../model/types'
import { BOTTOM, cm, DIM, HEAD, INK, LINE, M, RED, Sheet, SOFT, tint } from './sheet'

const PAGE = { w: 297, h: 210 }

const TABLE = 76
const GAP = 8

const SIDE = { left: DIM + 2, right: DIM * 2 + 2, top: DIM, bottom: DIM * 3 }
const NOTE = 7
const LEAVES = '#5f8256'

const area = {
  w: PAGE.w - M * 2 - TABLE - GAP - SIDE.left - SIDE.right,
  h: PAGE.h - M - BOTTOM - HEAD - SIDE.top - SIDE.bottom - NOTE,
}

export const elevationScale = (room: Room) => scaleFor(Math.max(room.width, room.length), heightsOf(room).ceiling, area)

export const drawElevation = (s: Sheet, view: Elevation, scale: number, guessed: boolean) => {
  const k = 10 / scale
  const ox = M + SIDE.left + (area.w - view.length * k) / 2
  const oy = M + HEAD + SIDE.top + area.h - (area.h - view.ceiling * k) / 2
  const at = (u: number, z: number): Pt => ({ x: ox + u * k, y: oy - z * k })
  const box = (f: Face): Pt[] => [at(f.a, f.z1), at(f.b, f.z1), at(f.b, f.z0), at(f.a, f.z0)]
  const white: [number, number, number] = [255, 255, 255]

  
  const { door, window: win } = view
  if (win) {
    s.pen(INK, 0.35)
    s.path(box(win), { fill: white })
    s.pen(INK, 0.18)
    const t = 3
    const mid = (win.a + win.b) / 2
    for (const [a, b] of [[win.a + t, mid - t / 2], [mid + t / 2, win.b - t]]) s.path(box({ a, b, z0: win.z0 + t, z1: win.z1 - t }))
  }
  if (door) {
    s.pen(INK, 0.35)
    s.path(box(door), { fill: white })
    s.pen(INK, 0.18)
    s.path(box({ ...door, a: door.a + 4, b: door.b - 4, z1: door.z1 - 4 }))
    const knob = at(door.hinge === 'left' ? door.b - 10 : door.a + 10, 102)
    s.doc.circle(knob.x, knob.y, 0.7, 'S')
  }

  
  for (const p of view.pieces) {
    const slot = p.shape.slots[0]
    s.pen(INK, 0.35)
    for (const part of p.parts) {
      if (part.leaves) {
        const c = at((part.a + part.b) / 2, (part.z0 + part.z1) / 2)
        s.doc.setFillColor(...tint(LEAVES, 0.36))
        s.doc.ellipse(c.x, c.y, ((part.b - part.a) / 2) * k, ((part.z1 - part.z0) / 2) * k, 'FD')
      } else s.path(box(part), { fill: tint(finish(slot.group, p.item.finish[slot.id]).swatch, 0.36) })
    }
    const plan = plannedOf(p.shape)
    if (!plan || p.item.rot % 90) continue
    s.pen(INK, 0.2)
    for (const b of facade(plan).bays) for (const c of b.cells) {
      if (c.fill === 'nicho') s.path(box({ a: p.a + b.in0 / 10, b: p.a + b.in1 / 10, z0: p.z0 + c.b0 / 10, z1: p.z0 + c.b1 / 10 }), { fill: tint(finish('paint', p.item.finish.nicho).swatch, 0.36) })
      for (const f of c.faces) s.path(box({ a: p.a + f.x0 / 10, b: p.a + f.x1 / 10, z0: p.z0 + f.z0 / 10, z1: p.z0 + f.z1 / 10 }), { fill: tint(finish('wood', p.item.finish.frentes).swatch, 0.36) })
      if (!c.faces.length) for (const z of c.shelves) s.line(at(p.a + b.in0 / 10, p.z0 + z / 10), at(p.a + b.in1 / 10, p.z0 + z / 10))
      if (c.rod !== undefined) s.line(at(p.a + b.in0 / 10, p.z0 + c.rod / 10), at(p.a + b.in1 / 10, p.z0 + c.rod / 10))
    }
  }

  
  for (const p of view.points) {
    const half = { w: p.shape.w / 2, h: p.shape.h / 2 }
    s.pen(INK, 0.3)
    s.path(box({ a: p.from - half.w, b: p.from + half.w, z0: p.height - half.h, z1: p.height + half.h }), { fill: white })
    const c = at(p.from, p.height + half.h)
    s.point(p.tag, c.x, c.y - 3.4)
  }

  
  s.pen(INK, 0.5)
  s.path(box({ a: 0, b: view.length, z0: 0, z1: view.ceiling }))
  s.pen(INK, 1)
  s.line({ x: at(0, 0).x - 2, y: oy + 0.5 }, { x: at(view.length, 0).x + 2, y: oy + 0.5 })

  for (const [tag, p] of tagSpots(view, 3.4 / k)) {
    const q = at(p.x, p.y)
    s.tag(tag, q.x, q.y)
  }

  
  const across = (points: number[], y: number, size?: number) => {
    const list = cuts(view.length, points)
    for (let i = 1; i < list.length; i++) s.dim({ x: at(list[i - 1], 0).x, y }, { x: at(list[i], 0).x, y }, cm(list[i] - list[i - 1]), size)
  }
  const ends = (f: Face) => [f.a, f.b]
  const hung = view.pieces.filter((p) => p.shape.wall !== undefined)
  
  const floor = view.pieces.filter((p) => p.shape.wall === undefined && p.z0 < 1 && p.shape.category !== 'Plantas')
  const outer = floor.filter((p) => !floor.some((o) => o !== p && o.a <= p.a + 0.5 && o.b >= p.b - 0.5 && o.b - o.a > p.b - p.a + 1))
  if (hung.length) across(hung.flatMap(ends), at(0, view.ceiling).y - DIM * 0.6)
  let y = oy + DIM * 0.75
  for (const list of [outer, [door, win].filter((f): f is NonNullable<typeof f> => !!f)]) {
    if (!list.length) continue
    across(list.flatMap(ends), y)
    y += DIM
  }
  across([], y, 9)

  
  const up = (points: number[], x: number, size?: number) => {
    const list = cuts(view.ceiling, points)
    for (let i = 1; i < list.length; i++) s.dim({ x, y: at(0, list[i - 1]).y }, { x, y: at(0, list[i]).y }, cm(list[i] - list[i - 1]), size)
  }
  up([], at(0, 0).x - DIM * 0.7, 9)
  let x = at(view.length, 0).x + DIM * 0.7
  for (const f of [win, door]) {
    if (!f) continue
    up([f.z0, f.z1], x)
    x += DIM
  }

  drawTable(s, view)

  const foot = s.h - BOTTOM
  s.text('Parede vista de dentro do cômodo, de frente para ela. Medidas em centímetros; nos pontos, até o centro da caixa. Cadeiras e tapetes não aparecem.', M, foot, 7.5, { color: SOFT })
  if (guessed) {
    s.text('Teto, porta e janela estão com alturas de referência. Meça as suas e informe em Espaço, no Croqui.', M, foot - 4, 7.5, { bold: true, color: RED })
  }
}

const drawTable = (s: Sheet, view: Elevation) => {
  const left = s.w - M - TABLE
  const right = s.w - M
  let y = M + HEAD + 4
  s.text('Peças nesta parede', left, y, 11, { bold: true })
  y += 6
  
  const pointRows = view.points.length ? view.points.length * 7 + 16 : 0
  if (!view.pieces.length) {
    s.text('Nenhuma peça encostada.', left, y, 9, { color: SOFT })
    y += 8
  } else y = drawPieces(s, view, left, right, y, s.h - BOTTOM - 8 - pointRows)
  if (!view.points.length) return
  y += 8
  s.text('Pontos nesta parede', left, y, 11, { bold: true })
  y += 6
  const pc = [left + 46, right]
  s.text('Do canto', pc[0], y, 7.5, { color: SOFT, align: 'right' })
  s.text('Do chão', pc[1], y, 7.5, { color: SOFT, align: 'right' })
  y += 2
  for (const p of view.points) {
    s.pen(LINE, 0.2)
    s.line({ x: left, y }, { x: right, y })
    s.point(p.tag, left + 3.6, y + 3.5)
    s.text(p.shape.name, left + 9.5, y + 4.6, 9, { bold: true, max: 30 })
    s.text(cm(p.from), pc[0], y + 4.6, 9, { align: 'right' })
    s.text(cm(p.height), pc[1], y + 4.6, 9, { align: 'right' })
    y += 7
  }
  s.pen(LINE, 0.2)
  s.line({ x: left, y }, { x: right, y })
}

const drawPieces = (s: Sheet, view: Elevation, left: number, right: number, top: number, bottom: number) => {
  let y = top
  const cols = [left + 25, left + 42, left + 59, right]
  ;['Da esquerda', 'Ocupa', 'Base', 'Topo'].forEach((t, i) => s.text(t, cols[i], y, 7.5, { color: SOFT, align: 'right' }))
  y += 2
  
  const rows = [...view.pieces].sort((p, q) => p.tag.localeCompare(q.tag, 'pt-BR', { numeric: true }))
  const h = Math.min(11, (bottom - y) / rows.length)
  for (const p of rows) {
    s.pen(LINE, 0.2)
    s.line({ x: left, y }, { x: right, y })
    s.tag(p.tag, left + 3.4, y + h / 2)
    s.text(p.shape.name, left + 9, y + h * 0.4, 9, { bold: true, max: TABLE - 9 })
    ;[p.a, p.b - p.a, p.z0, p.z1].forEach((v, i) => s.text(cm(v), cols[i], y + h * 0.82, 9, { align: 'right' }))
    y += h
  }
  s.pen(LINE, 0.2)
  s.line({ x: left, y }, { x: right, y })
  return y
}

const tagSpots = (view: Elevation, r: number): [string, Pt][] => {
  const done: [string, Pt][] = []
  const hits = (f: Face, p: Pt) => p.x > f.a - r && p.x < f.b + r && p.y > f.z0 - r && p.y < f.z1 + r
  view.pieces.forEach((piece, i) => {
    const front = view.pieces.slice(i + 1).flatMap((o: FacePiece) => o.parts)
    const tries = [...piece.parts]
      .sort((p, q) => (q.b - q.a) * (q.z1 - q.z0) - (p.b - p.a) * (p.z1 - p.z0))
      .flatMap((f) => [0.5, 0.3, 0.7, 0.15, 0.85].flatMap((u) => [0.5, 0.75, 0.25].map((z): Pt => ({ x: f.a + (f.b - f.a) * u, y: f.z0 + (f.z1 - f.z0) * z }))))
    const cost = (p: Pt) =>
      done.filter(([, o]) => Math.hypot(o.x - p.x, o.y - p.y) < r * 2).length * 4 + front.filter((f) => hits(f, p)).length
    done.push([piece.tag, tries.reduce((a, b) => (cost(b) < cost(a) ? b : a))])
  })
  return done
}
