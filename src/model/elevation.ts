import { roams, shapeOf, type Kind } from './catalog'
import { pointsOf, tagsOf, type PointRow } from './assembly'
import { bounds } from './geometry'
import { baseHeight, heightsOf, itemBounds, outline, solidsOf, wallLength, wallOf } from './rules'
import type { Item, Layout, Pt, Room, Wall } from './types'

export interface Face {
  a: number
  b: number
  z0: number
  z1: number
}

export interface FacePiece extends Face {
  item: Item
  shape: Kind
  tag: string
  
  parts: (Face & { leaves?: boolean })[]
}

export interface Elevation {
  wall: Wall
  length: number
  ceiling: number
  door: (Face & { hinge: 'left' | 'right' }) | null
  window: Face | null
  
  pieces: FacePiece[]
  
  points: PointRow[]
}

const REACH = 30

const distance = (room: Room, wall: Wall, b: ReturnType<typeof itemBounds>) => ({
  n: [b.y0, b.y1], s: [room.length - b.y1, room.length - b.y0],
  w: [b.x0, b.x1], e: [room.width - b.x1, room.width - b.x0],
})[wall]

export const elevationOf = (room: Room, layout: Layout, prices: Record<string, number>, wall: Wall): Elevation => {
  const length = wallLength(room, wall)
  const tall = heightsOf(room)
  const mirrored = wall === 's' || wall === 'w'
  const span = (lo: number, hi: number) => (mirrored ? { a: length - hi, b: length - lo } : { a: lo, b: hi })
  const project = (poly: Pt[]) => {
    const b = bounds(poly)
    return wall === 'n' || wall === 's' ? span(b.x0, b.x1) : span(b.y0, b.y1)
  }
  const gap = (o: { offset: number; width: number }) => span(o.offset - o.width / 2, o.offset + o.width / 2)
  const tags = tagsOf(layout, prices)

  const pieces = layout.items
    .filter((item) => {
      const k = shapeOf(item)
      
      if (k.flat || k.point || roams(item.kind)) return false
      if (k.wall !== undefined && wallOf(item)) return wallOf(item) === wall
      return distance(room, wall, itemBounds(item))[0] <= REACH
    })
    .sort((p, q) => distance(room, wall, itemBounds(p))[1] - distance(room, wall, itemBounds(q))[1])
    .map((item): FacePiece => {
      const shape = shapeOf(item)
      const z0 = baseHeight(item, layout.items)
      
      const whole: Face = { ...project(outline(item)), z0, z1: z0 + shape.h }
      let parts: FacePiece['parts'] = solidsOf(item, layout.items).map((s) => ({ ...project(s.poly), z0: s.z0, z1: s.z1 }))
      if (item.kind.startsWith('planta-')) parts = [parts[0], { ...whole, z0: parts[0].z1, leaves: true }]
      return { item, shape, tag: tags.get(item.id)!, parts, ...whole }
    })

  const { door, window: win } = room
  return {
    wall, length, ceiling: tall.ceiling, pieces,
    points: pointsOf(room, layout, prices).filter((p) => p.wall === wall),
    door: door.wall === wall ? { ...gap(door), z0: 0, z1: tall.door, hinge: (door.hinge === 'start') !== mirrored ? 'left' : 'right' } : null,
    window: win.wall === wall ? { ...gap(win), z0: tall.sill, z1: tall.windowTop } : null,
  }
}

export const elevationsOf = (room: Room, layout: Layout, prices: Record<string, number>): Elevation[] =>
  (['n', 'e', 's', 'w'] as Wall[])
    .map((wall) => elevationOf(room, layout, prices, wall))
    .filter((v) => v.door || v.window || v.points.length || v.pieces.some((p) => wallOf(p.item) === v.wall))

export const cuts = (max: number, points: number[]): number[] => {
  const list: number[] = []
  for (const p of [0, ...points, max].filter((v) => v >= 0 && v <= max).sort((a, b) => a - b)) {
    if (!list.length || p - list[list.length - 1] >= 0.5) list.push(p)
  }
  
  if (max - list[list.length - 1] > 0) list[list.length - 1] = max
  return list
}
