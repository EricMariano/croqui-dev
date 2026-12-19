import { ARM, dims, overhead } from '../model/catalog'
import { finish } from '../model/finishes'
import { rotate } from '../model/geometry'
import { gapLines, pointsOf, positionsOf, scaleFor, wallChain, WALL_SIDE } from '../model/assembly'
import { elevation, onWall, outline, wallOf } from '../model/rules'
import type { Layout, LayoutKey, Project, Pt, Wall } from '../model/types'
import { BOTTOM, cm, DIM, HEAD, INK, LINE, M, RED, rgb, Sheet, SOFT, tint, type Rgb } from './sheet'
import { inside } from './tables'

const WALL = 12
const FOOT = 15

const NAME = 6

const LEG = 76
const LEG_GAP = 8
const ROW = 7.2
const SHORT: Record<Wall, string> = { w: 'esq', e: 'dir', n: 'fundo', s: 'frente' }

const margins = (project: Project) => {
  const { room } = project
  const out = (wall: Wall) => (room.door.wall === wall && room.door.swing === 'out' ? room.door.width : 0)
  
  const rows = (wall: Wall) => (wallChain(room, wall).length ? 1 : 0) + (wall === 's' || wall === 'w' ? 1 : 0)
  const mm = (wall: Wall) => NAME + rows(wall) * DIM
  return { out, mm }
}


export const sheetKeys = (project: Project): LayoutKey[] => {
  const full = (['a', 'b'] as const).filter((k) => project.layouts[k].items.length)
  return full.length ? full : [project.active]
}

const legendRows = (project: Project) =>
  Math.max(0, ...sheetKeys(project).map((k) => positionsOf(project.room, project.layouts[k], project.prices).length))

const LEGEND_FITS = Math.floor((210 - M - BOTTOM - HEAD - 22) / ROW)

const belowHeight = (rows: number) => 12 + Math.ceil(rows / 2) * ROW

export type LegendPlace = 'side' | 'below' | null

export const pageFor = (project: Project) => {
  const { room } = project
  const { out, mm } = margins(project)
  const w = room.width + WALL * 2 + out('w') + out('e')
  const h = room.length + WALL * 2 + out('n') + out('s')
  const box = (pw: number, ph: number) => ({ w: pw - M * 2 - mm('w') - mm('e'), h: ph - M - BOTTOM - HEAD - FOOT - mm('n') - mm('s') })
  const landscape = scaleFor(w, h, box(297, 210))
  const portrait = scaleFor(w, h, box(210, 297))
  const orientation = landscape <= portrait ? ('landscape' as const) : ('portrait' as const)
  const scale = Math.min(landscape, portrait)
  const rows = legendRows(project)
  const free = orientation === 'landscape' ? box(297, 210) : box(210, 297)
  const spareW = free.w - (w * 10) / scale
  const spareH = free.h - (h * 10) / scale
  const legend: LegendPlace = !rows ? null
    : orientation === 'landscape' && rows <= LEGEND_FITS && spareW >= LEG + LEG_GAP ? 'side'
    : spareH >= belowHeight(rows) ? 'below'
    : null
  return { orientation, scale, w, h, legend }
}

export const drawRoom = (s: Sheet, project: Project, layout: Layout, at: (p: Pt) => Pt) => {
  const { room } = project
  const on = (wall: Wall, along: number, inward: number) => at(onWall(room, wall, along, inward))

  
  s.path([at({ x: -WALL, y: -WALL }), at({ x: room.width + WALL, y: -WALL }), at({ x: room.width + WALL, y: room.length + WALL }), at({ x: -WALL, y: room.length + WALL })], { fill: INK, stroke: false })
  s.path([at({ x: 0, y: 0 }), at({ x: room.width, y: 0 }), at({ x: room.width, y: room.length }), at({ x: 0, y: room.length })], { fill: [255, 255, 255], stroke: false })
  const hole = (wall: Wall, offset: number, width: number, stroke: boolean) => {
    const [a, b] = [offset - width / 2, offset + width / 2]
    s.pen(INK, 0.3)
    s.path([on(wall, a, 0), on(wall, b, 0), on(wall, b, -WALL), on(wall, a, -WALL)], { fill: [255, 255, 255], stroke })
  }
  const { door, window: win } = room
  hole(door.wall, door.offset, door.width, false)
  hole(win.wall, win.offset, win.width, true)
  s.line(on(win.wall, win.offset - win.width / 2, -WALL / 2), on(win.wall, win.offset + win.width / 2, -WALL / 2))

  
  const rows = positionsOf(room, layout, project.prices)
  const level = (r: (typeof rows)[number]) => (r.shape.flat ? 0 : r.shape.tabletop ? 2 : r.shape.wall !== undefined ? 3 : 1)
  const order = [...rows].sort((a, b) => level(a) - level(b) || b.shape.w * b.shape.d - a.shape.w * a.shape.d)
  for (const { item, shape } of order) {
    const slot = shape.slots[0]
    s.pen(INK, shape.flat ? 0.2 : 0.35, shape.flat || overhead(shape) ? [1.6, 1.2] : [])
    s.path(outline(item).map(at), overhead(shape) ? {} : { fill: tint(finish(slot.group, item.finish[slot.id]).swatch, shape.flat ? 0.14 : 0.36) })
  }
  s.doc.setLineDashPattern([], 0)

  
  const dir = door.hinge === 'start' ? 1 : -1
  const pivot = door.offset - (dir * door.width) / 2
  const side = door.swing === 'in' ? 1 : -1
  const base = door.swing === 'in' ? 0 : -WALL
  const arc = Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * (Math.PI / 2)
    return on(door.wall, pivot + dir * Math.cos(a) * door.width, base + side * Math.sin(a) * door.width)
  })
  s.pen(INK, 0.2)
  s.path(arc, { close: false })
  s.pen(INK, 0.6)
  s.line(on(door.wall, pivot, base), arc[arc.length - 1])
  return order
}

export const drawPlan = (s: Sheet, project: Project, key: LayoutKey, scale: number, size: { w: number; h: number; legend?: LegendPlace }) => {
  const { room } = project
  const layout = project.layouts[key]
  const { out, mm } = margins(project)
  const k = 10 / scale
  const rows = positionsOf(room, layout, project.prices)
  const legend = rows.length ? size.legend : null
  const side = legend === 'side' ? LEG + LEG_GAP : 0
  const under = legend === 'below' ? belowHeight(rows.length) : 0
  const freeW = s.w - M * 2 - mm('w') - mm('e') - side - size.w * k
  const freeH = s.h - M - BOTTOM - HEAD - FOOT - mm('n') - mm('s') - under - size.h * k
  const ox = M + mm('w') + freeW / 2 + (out('w') + WALL) * k
  const oy = M + HEAD + mm('n') + freeH / 2 + (out('n') + WALL) * k
  const at = (p: Pt): Pt => ({ x: ox + p.x * k, y: oy + p.y * k })
  const on = (wall: Wall, along: number, inward: number) => at(onWall(room, wall, along, inward))

  const order = drawRoom(s, project, layout, at)

  
  const spots = new Map<string, Pt>()
  for (const { item, shape, tag } of order) {
    if (shape.wall !== undefined) {
      
      const p = on(wallOf(item) ?? 'n', item.rot % 180 === 0 ? item.x : item.y, -WALL / 2)
      s.tag(tag, p.x, p.y)
      continue
    }
    const spot = (x: number, y: number): Pt => {
      const p = rotate({ x: item.flip ? -x : x, y }, item.rot)
      return { x: item.x + p.x, y: item.y + p.y }
    }
    const reach = 3.4 / k
    const [ex, ey] = [Math.max(0, shape.w / 2 - reach), Math.max(0, shape.d / 2 - reach)]
    const q = shape.round ? 0.68 : 1
    const mid = shape.id === 'mesa-l' ? ARM / 2 - shape.d / 2 : 0
    const tries = [spot(0, mid), spot(ex * 0.5, mid), spot(-ex * 0.5, mid), spot(ex * q, mid || ey * q), spot(-ex * q, ey * q), spot(ex * q, -ey * q), spot(-ex * q, -ey * q), spot(0, ey), spot(0, -ey)]
      .filter((p) => p.x > 0 && p.y > 0 && p.x < room.width && p.y < room.length)
    
    const above = order.slice(order.findIndex((o) => o.item.id === item.id) + 1)
    const cost = (p: Pt) =>
      [...spots.values()].filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < reach * 2).length * 4 +
      above.filter((o) => inside(outline(o.item), p, reach * 0.8)).length
    const best = tries.reduce((a, b) => (cost(b) < cost(a) ? b : a), tries[0] ?? spot(0, mid))
    spots.set(item.id, best)
    const p = at(best)
    s.tag(tag, p.x, p.y)
  }

  
  for (const p of pointsOf(room, layout, project.prices)) {
    const c = p.wall ? on(p.wall, p.wall === 'n' || p.wall === 's' ? p.item.x : p.item.y, 4 / k) : at(p.item)
    s.point(p.tag, c.x, c.y, !p.wall)
  }

  
  const r = 3.4 / k
  const busy = [...spots.values()].map((p) => ({ x0: p.x - r, x1: p.x + r, y0: p.y - r, y1: p.y + r }))
  for (const g of gapLines(room, layout.items, { w: 8 / k, h: 3.6 / k }, busy)) s.dim(at(g.from), at(g.to), cm(g.cm), 7.5)

  
  const outer = (wall: Wall, row: number) => {
    const e = out(wall) * k + WALL * k + DIM * (row + 0.6)
    const o = { n: { x: 0, y: -e }, s: { x: 0, y: e }, w: { x: -e, y: 0 }, e: { x: e, y: 0 } }[wall]
    return (along: number): Pt => {
      const p = on(wall, along, 0)
      return { x: p.x + o.x, y: p.y + o.y }
    }
  }
  for (const wall of ['n', 'e', 's', 'w'] as Wall[]) {
    const len = wall === 'n' || wall === 's' ? room.width : room.length
    const chain = wallChain(room, wall)
    const upright = wall === 'e' || wall === 'w'
    let row = 0
    if (chain.length) {
      const pt = outer(wall, row++)
      for (let i = 1; i < chain.length; i++) {
        if (chain[i] - chain[i - 1] < 0.5) continue
        const [a, b] = [pt(chain[i - 1]), pt(chain[i])]
        s.dim(a, b, cm(chain[i] - chain[i - 1]))
      }
    }
    if (wall === 's' || wall === 'w') {
      const pt = outer(wall, row++)
      s.dim(pt(0), pt(len), cm(len), 9)
    }
    const p = outer(wall, row - 0.05)(len / 2)
    const label = `Parede ${WALL_SIDE[wall]}`
    if (upright) s.text(label, p.x + 1, p.y + s.width(label, 8) / 2, 8, { color: SOFT, angle: 90 })
    else s.text(label, p.x, p.y + 1, 8, { color: SOFT, align: 'center' })
  }

  if (legend === 'side') drawLegend(s, project, rows, s.w - M - LEG, M + HEAD + 3, LEG)
  if (legend === 'below') {
    const top = s.h - BOTTOM - FOOT - under + 6
    const half = Math.ceil(rows.length / 2)
    const colW = (s.w - M * 2 - 10) / 2
    drawLegend(s, project, rows.slice(0, half), M, top, colW, false)
    drawLegend(s, project, rows.slice(half), M + colW + 10, top, colW)
  }

  
  const bar = 50
  const y = s.h - BOTTOM - 3
  s.pen(INK, 0.35)
  s.line({ x: M, y }, { x: M + bar, y })
  for (let i = 0; i <= 5; i++) s.line({ x: M + i * 10, y: y - (i % 5 ? 1.2 : 2.2) }, { x: M + i * 10, y })
  s.text('Esta barra mede 5 cm no papel', M, y + 3.4, 7.5, { color: SOFT })
  s.text('Imprima em A4, tamanho real (100%), sem ajustar à página. Se a barra não medir 5 cm, use só os números.', s.w - M, y - 0.6, 7.5, { color: SOFT, align: 'right', max: s.w - M * 2 - bar - 6 })
  s.text('Medidas em centímetros. A tabela da próxima página traz a posição de todas as peças e dos pontos.', s.w - M, y + 3.4, 7.5, { color: SOFT, align: 'right', max: s.w - M * 2 - bar - 6 })
}

const runs = (s: Sheet, parts: { t: string; bold?: boolean; color?: Rgb; gap?: number }[], right: number, y: number, size: number) => {
  
  const widths = parts.map((p) => s.width(p.t, size, { bold: p.bold }) + (p.gap ?? 0))
  const total = widths.reduce((a, b) => a + b, 0)
  let x = right - total
  parts.forEach((p, i) => {
    s.text(p.t, x, y, size, { bold: p.bold, color: p.color ?? SOFT })
    x += widths[i]
  })
  return total
}

export const drawLegend = (s: Sheet, project: Project, rows: ReturnType<typeof positionsOf>, x: number, y: number, width: number, note = true) => {
  const right = x + width
  s.label('Peça', x, y)
  s.label('Até a parede', right, y, { align: 'right' })
  y += 2
  for (const p of rows) {
    s.pen(LINE, 0.2)
    s.line({ x, y }, { x: right, y })
    s.tag(p.tag, x + 3.1, y + ROW / 2)
    const slot = p.shape.slots[0]
    if (slot) {
      s.box(x + 7.2, y + ROW / 2 - 1.5, 3, 3, rgb(finish(slot.group, p.item.finish[slot.id]).swatch), 0.5)
      s.pen([0, 0, 0], 0.08)
      s.doc.roundedRect(x + 7.2, y + ROW / 2 - 1.5, 3, 3, 0.5, 0.5, 'S')
    }
    const near: Wall[] = [p.gap.w <= p.gap.e ? 'w' : 'e', p.gap.n <= p.gap.s ? 'n' : 's']
    const parts = near.flatMap((w, i) => {
      const v = Math.round(p.gap[w])
      return [
        ...(i ? [{ t: '·', gap: 1.2 }] : []),
        { t: SHORT[w], gap: 0.9 },
        { t: v < 0 ? `passa ${-v}` : String(v), bold: true, color: v < 0 ? RED : INK, gap: i ? 0 : 1.2 },
      ]
    })
    const used = runs(s, parts, right, y + 4.4, 7.2)
    const room = width - 12.5 - used - 2
    s.text(p.shape.name, x + 12.5, y + 3.2, 8, { bold: true, max: room })
    const high = p.shape.wall === undefined ? '' : `, a ${cm(elevation(p.item))} cm do chão`
    s.text(dims(p.shape) + high, x + 12.5, y + 6.1, 6.4, { color: SOFT, max: room })
    y += ROW
  }
  s.pen(LINE, 0.2)
  s.line({ x, y }, { x: right, y })
  if (!note) return
  y += 4
  for (const l of s.wrap('Em negrito, as duas distâncias mais curtas até as paredes: bastam para marcar o lugar com a trena.', 6.8, width)) {
    s.text(l, x, y, 6.8, { color: SOFT })
    y += 3.1
  }
}

export const drawThumb = (s: Sheet, project: Project, layout: Layout, x: number, y: number, w: number, h: number) => {
  const { room } = project
  const k = Math.min(w / (room.width + WALL * 2), h / (room.length + WALL * 2))
  const ox = x + (w - (room.width + WALL * 2) * k) / 2 + WALL * k
  const oy = y + WALL * k
  drawRoom(s, project, layout, (p) => ({ x: ox + p.x * k, y: oy + p.y * k }))
  return (room.length + WALL * 2) * k
}
