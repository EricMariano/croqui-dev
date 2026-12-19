import { furnitureOf, isPoint, POINT_CODE, pointCenter, roams, shapeOf, type Kind, type Point } from './catalog'
import { count } from './format'
import { penetration, rect, type Box } from './geometry'
import { elevation, itemBounds, linesOf, outline, totalOf, wallLength, wallOf } from './rules'
import type { Item, Layout, Pt, Room, Wall } from './types'

export const WALL_NAME: Record<Wall, string> = { n: 'fundo', e: 'direita', s: 'frente', w: 'esquerda' }

export const WALL_SIDE: Record<Wall, string> = { n: 'do fundo', e: 'direita', s: 'da frente', w: 'esquerda' }

export const tagsOf = (layout: Layout, prices: Record<string, number>): Map<string, string> => {
  const tags = new Map<string, string>()
  linesOf(layout, prices).forEach((l, i) =>
    l.ids.forEach((id, j) => tags.set(id, l.ids.length > 1 ? `${i + 1}.${j + 1}` : String(i + 1))))
  const count = new Map<string, number>()
  for (const item of sortPoints(layout.items)) {
    const code = POINT_CODE[shapeOf(item).point!]
    const n = (count.get(code) ?? 0) + 1
    count.set(code, n)
    tags.set(item.id, `${code}${n}`)
  }
  return tags
}

const AROUND: Wall[] = ['n', 'e', 's', 'w']

const sortPoints = (items: Item[]) => {
  const order = Object.keys(POINT_CODE)
  const turn = (i: Item) => (shapeOf(i).ceiling ? 4 : AROUND.indexOf(wallOf(i) ?? 'n'))
  return items
    .filter((i) => isPoint(i.kind))
    .sort((a, b) => order.indexOf(shapeOf(a).point!) - order.indexOf(shapeOf(b).point!) || turn(a) - turn(b) || a.x + a.y - b.x - b.y)
}

export interface PointRow {
  item: Item
  shape: Kind
  tag: string
  
  wall: Wall | null
  
  from: number
  
  height: number
  
  left: number
  back: number
}

export const pointsOf = (room: Room, layout: Layout, prices: Record<string, number>): PointRow[] => {
  const tags = tagsOf(layout, prices)
  return sortPoints(layout.items).map((item) => {
    const shape = shapeOf(item)
    const wall = shape.ceiling ? null : wallOf(item) ?? 'n'
    const along = wall === 'n' || wall === 's' ? item.x : item.y
    const len = wall ? wallLength(room, wall) : 0
    return {
      item, shape, tag: tags.get(item.id)!, wall,
      from: wall === 's' || wall === 'w' ? len - along : along,
      height: wall ? pointCenter(shape, elevation(item)) : 0,
      left: item.x, back: item.y,
    }
  })
}

export interface Position {
  item: Item
  shape: Kind
  tag: string
  
  gap: Record<Wall, number>
  
  back: string
}

const BACKS: Record<number, Wall> = { 0: 'n', 90: 'e', 180: 's', 270: 'w' }

const backOf = (item: Item, k: Kind) => {
  if (k.round) return ''
  const wall = BACKS[item.rot]
  if (k.flat) return wall ? (wall === 'n' || wall === 's' ? 'largura na horizontal' : 'largura na vertical') : `${item.rot}°`
  const text = wall ? WALL_NAME[wall] : `girada ${item.rot}°`
  return item.flip ? `${text}, espelhada` : text
}

export const positionsOf = (room: Room, layout: Layout, prices: Record<string, number>): Position[] => {
  const tags = tagsOf(layout, prices)
  const order = [...tags.keys()]
  return layout.items
    .filter((i) => !isPoint(i.kind))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    .map((item) => {
      const b = itemBounds(item)
      const shape = shapeOf(item)
      return {
        item, shape, tag: tags.get(item.id)!, back: backOf(item, shape),
        gap: { w: b.x0, e: room.width - b.x1, n: b.y0, s: room.length - b.y1 },
      }
    })
}

export const wallChain = (room: Room, wall: Wall): number[] => {
  const cuts = [room.door, room.window]
    .filter((o) => o.wall === wall)
    .flatMap((o) => [o.offset - o.width / 2, o.offset + o.width / 2])
  return cuts.length ? [0, ...cuts, wallLength(room, wall)].sort((a, b) => a - b) : []
}

export interface GapLine {
  id: string
  from: Pt
  to: Pt
  cm: number
}

export const gapLines = (room: Room, items: Item[], label: { w: number; h: number }, busy: Box[] = []): GapLine[] => {
  const lines: GapLine[] = []
  const solid = items.filter((i) => !shapeOf(i).flat && !shapeOf(i).tabletop && shapeOf(i).wall === undefined && !shapeOf(i).point)
  const taken = [...busy]
  const poly = (b: Box) => rect(b.x0, b.y0, b.x1, b.y1)
  const clear = (b: Box, id: string) =>
    !solid.some((o) => o.id !== id && penetration(poly(b), poly(itemBounds(o))) > 0) &&
    !taken.some((t) => penetration(poly(b), poly(t)) > 0)

  for (const item of solid) {
    
    if (roams(item.kind)) continue
    const b = itemBounds(item)
    const pts = outline(item)
    const square = item.rot % 90 === 0 && !shapeOf(item).round
    for (const across of [true, false]) {
      const [lo, hi, max] = across ? [b.x0, b.x1, room.width] : [b.y0, b.y1, room.length]
      const sides = [{ cm: lo, edge: lo, wall: 0 }, { cm: max - hi, edge: hi, wall: max }].sort((p, q) => p.cm - q.cm)
      
      if (sides[0].cm < 1) continue
      const [c0, c1] = across ? [b.y0, b.y1] : [b.x0, b.x1]
      const need = (across ? label.w : label.h) + 2
      const half = (across ? label.h : label.w) / 2
      
      if (sides[0].cm < need) continue
      let found: GapLine | null = null
      for (const s of sides) {
        if (found) break
        const tip = pts.find((p) => Math.abs((across ? p.x : p.y) - s.edge) < 0.01)!
        const at = square ? [0.5, 0.25, 0.75, 0.12, 0.88].map((t) => c0 + (c1 - c0) * t) : [across ? tip.y : tip.x]
        for (const c of at) {
          const [p, q] = [Math.min(s.edge, s.wall), Math.max(s.edge, s.wall)]
          const area: Box = across ? { x0: p, x1: q, y0: c - half, y1: c + half } : { x0: c - half, x1: c + half, y0: p, y1: q }
          if (!clear(area, item.id)) continue
          taken.push(area)
          const pt = (v: number): Pt => (across ? { x: v, y: c } : { x: c, y: v })
          found = { id: item.id, from: pt(s.wall), to: pt(s.edge), cm: s.cm }
          break
        }
      }
      if (found) lines.push(found)
    }
  }
  return lines
}

export const SCALES = [10, 20, 25, 50, 75, 100]

export const scaleFor = (w: number, h: number, box: { w: number; h: number }) =>
  SCALES.find((s) => (w * 10) / s <= box.w && (h * 10) / s <= box.h) ?? SCALES[SCALES.length - 1]

const POINT_WORDS: Record<Point, [string, string]> = {
  tomada: ['tomada', 'tomadas'], interruptor: ['interruptor', 'interruptores'],
  rede: ['ponto de rede', 'pontos de rede'], luz: ['ponto de luz', 'pontos de luz'],
}

export interface Order {
  pieces: number
  total: number
  
  points: string
  
  planned: number
}

export const orderOf = (layout: Layout, prices: Record<string, number>): Order => {
  const kinds = layout.items.filter((i) => isPoint(i.kind)).map((i) => shapeOf(i).point!)
  const points = (Object.keys(POINT_WORDS) as Point[])
    .map((p) => [p, kinds.filter((k) => k === p).length] as const)
    .filter(([, n]) => n > 0)
    .map(([p, n]) => count(n, ...POINT_WORDS[p]))
    .join(', ')
  return {
    pieces: furnitureOf(layout.items).length,
    total: totalOf(layout, prices),
    points,
    planned: linesOf(layout, prices).filter((l) => l.shape.modules).reduce((n, l) => n + l.ids.length, 0),
  }
}
