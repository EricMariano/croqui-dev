import { kindName, t } from '../i18n'
import { isDesk, isPoint, kindOf, roams, shapeKey, shapeOf, type Kind, type Piece } from './catalog'
import { OFFERS } from './stores'
import { bounds, circle, contains, penetration, rect, rotate, type Box } from './geometry'
import type { Door, Heights, Item, Layout, Module, Project, Pt, Room, Size, Solid, Wall } from './types'

export const HEIGHTS: Heights = { ceiling: 260, door: 210, sill: 90, windowTop: 210 }
export const heightsOf = (room: Pick<Room, 'heights'>): Heights => room.heights ?? HEIGHTS
export const CEILING = { min: 210, max: 400 }

const PANE = 30
const LINTEL = 5

export const clampHeights = (h: Heights): Heights => {
  const lim = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, v)))
  const ceiling = lim(h.ceiling, CEILING.min, CEILING.max)
  const windowTop = lim(h.windowTop, PANE, ceiling - LINTEL)
  return { ceiling, door: lim(h.door, 180, ceiling - LINTEL), sill: lim(h.sill, 0, windowTop - PANE), windowTop }
}
export const LIMITS = { min: 180, max: 700 }

const EPS = 0.6

const PASSAGE = 60

export type IssueType = 'outside' | 'overlap' | 'door' | 'window' | 'openings' | 'power'
export interface Issue {
  key: string
  type: IssueType
  
  soft?: boolean
  items: string[]
  text: string
}

export const wallLength = (room: Room, wall: Wall) => (wall === 'n' || wall === 's' ? room.width : room.length)

export const onWall = (room: Room, wall: Wall, along: number, inward: number): Pt => {
  switch (wall) {
    case 'n': return { x: along, y: inward }
    case 's': return { x: along, y: room.length - inward }
    case 'w': return { x: inward, y: along }
    case 'e': return { x: room.width - inward, y: along }
  }
}

const place = (item: Item, p: Pt): Pt => {
  const r = rotate(item.flip ? { x: -p.x, y: p.y } : p, item.rot)
  return { x: r.x + item.x, y: r.y + item.y }
}

export const outline = (item: Item): Pt[] => {
  const k = shapeOf(item)
  if (k.outline) return k.outline.map(([x, y]) => place(item, { x, y }))
  if (k.round) return circle(item.x, item.y, k.w / 2, 28)
  return rect(-k.w / 2, -k.d / 2, k.w / 2, k.d / 2).map((p) => place(item, p))
}

export const itemBounds = (item: Item): Box => bounds(outline(item))

export const elevation = (item: Item): number => {
  const k = shapeOf(item)
  return k.wall === undefined ? 0 : Math.max(0, item.up ?? k.wall)
}

const FACING: Record<number, Wall> = { 0: 'n', 90: 'e', 180: 's', 270: 'w' }

export const wallOf = (item: Pick<Item, 'rot'>): Wall | undefined => FACING[item.rot]

export const supportOf = (item: Item, items: Item[]): Item | null => {
  if (!kindOf(item.kind).tabletop) return null
  let best: Item | null = null
  for (const other of items) {
    const top = shapeOf(other).surface
    if (!top || other.id === item.id || !contains(outline(other), item)) continue
    if (!best || top > shapeOf(best).surface!) best = other
  }
  return best
}

export const baseHeight = (item: Item, items: Item[], ceiling = HEIGHTS.ceiling): number => {
  const k = kindOf(item.kind)
  if (k.ceiling) return ceiling - k.h
  if (k.wall !== undefined) return elevation(item)
  const s = supportOf(item, items)
  return s ? shapeOf(s).surface! : 0
}

export const solidsOf = (item: Item, items: Item[], ceiling = HEIGHTS.ceiling): Solid[] => {
  const k = shapeOf(item)
  const lift = k.tabletop || k.wall !== undefined || k.ceiling ? baseHeight(item, items, ceiling) : 0
  return k.solids.map((s) => ({
    poly: (s.r
      ? circle(s.x, s.y, s.r)
      : rect(s.x - s.w / 2, s.y - s.d / 2, s.x + s.w / 2, s.y + s.d / 2)
    ).map((p) => place(item, p)),
    z0: s.z0 + lift,
    z1: s.z1 + lift,
  }))
}

export const doorZone = (room: Room): Pt[] => {
  const { wall, offset, width, hinge, swing } = room.door
  const from = offset - width / 2
  const to = offset + width / 2
  if (swing === 'out') {
    return [onWall(room, wall, from, 0), onWall(room, wall, to, 0), onWall(room, wall, to, PASSAGE), onWall(room, wall, from, PASSAGE)]
  }
  const pivot = hinge === 'start' ? from : to
  const dir = hinge === 'start' ? 1 : -1
  const arc = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * (Math.PI / 2)
    return onWall(room, wall, pivot + dir * Math.cos(a) * width, Math.sin(a) * width)
  })
  return [onWall(room, wall, pivot, 0), ...arc]
}

export const clampOpening = <T extends { wall: Wall; offset: number; width: number }>(room: Room, o: T): T => {
  const len = wallLength(room, o.wall)
  const width = Math.min(o.width, len - 20)
  const margin = width / 2 + 8
  return { ...o, width, offset: Math.round(Math.max(margin, Math.min(len - margin, o.offset))) }
}

export const openingsClash = (room: Room) =>
  room.door.wall === room.window.wall &&
  Math.abs(room.door.offset - room.window.offset) < (room.door.width + room.window.width) / 2 + 8

const worst = (a: Solid[], b: Solid[]) => {
  let depth = 0
  for (const p of a) {
    for (const q of b) {
      if (Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) <= EPS) continue
      depth = Math.max(depth, penetration(p.poly, q.poly))
    }
  }
  return depth
}

const cm = (v: number) => `${Math.max(1, Math.round(v))} cm`

export const findIssues = (room: Room, items: Item[]): Issue[] => {
  const issues: Issue[] = []
  const zone = doorZone(room)
  const { ceiling, door: doorTop } = heightsOf(room)
  const entries = items.map((item) => ({ item, kind: shapeOf(item), solids: solidsOf(item, items, ceiling) }))

  if (openingsClash(room)) {
    issues.push({ key: 'openings', type: 'openings', items: [], text: t('issue.openings') })
  }

  for (const { item, kind, solids } of entries) {
    const b = itemBounds(item)
    const over = Math.max(-b.x0, -b.y0, b.x1 - room.width, b.y1 - room.length)
    if (over > EPS) {
      issues.push({ key: `outside:${item.id}`, type: 'outside', items: [item.id], text: t('issue.outside', { name: kindName(kind), cm: cm(over) }) })
    }
    if (kind.flat) continue

    const high = Math.max(...solids.map((s) => s.z1)) - ceiling
    if (high > EPS) {
      issues.push({ key: `ceiling:${item.id}`, type: 'outside', items: [item.id], text: t('issue.ceiling', { name: kindName(kind), cm: cm(high) }) })
    }

    if (kind.wall !== undefined) {
      const z0 = elevation(item)
      const on = blockedOpening(room, item, z0, z0 + kind.h)
      
      if (on && !(kind.drape && on === 'window')) {
        issues.push({
          key: `${on}:${item.id}`, type: on, items: [item.id],
          text: t(on === 'window' ? 'issue.onWindow' : 'issue.onDoor', { name: kindName(kind) }),
        })
        continue
      }
    }

    
    if (kind.point) continue

    const inDoor = Math.max(...solids.map((s) => (s.z0 < doorTop ? penetration(s.poly, zone) : 0)))
    if (inDoor > EPS) {
      issues.push({
        key: `door:${item.id}`, type: 'door', items: [item.id],
        text: t(room.door.swing === 'in' ? 'issue.doorIn' : 'issue.doorOut', { name: kindName(kind), cm: cm(inDoor) }),
      })
    }

    if (kind.wall === undefined && windowCovered(room, solids)) {
      issues.push({ key: `window:${item.id}`, type: 'window', soft: true, items: [item.id], text: t('issue.covers', { name: kindName(kind) }) })
    }
  }

  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i]
      const b = entries[j]
      if (a.kind.flat || b.kind.flat) continue
      
      if (!!a.kind.point !== !!b.kind.point) continue
      
      if (a.kind.drape && b.kind.drape) continue
      const depth = worst(a.solids, b.solids)
      const [cloth, other] = a.kind.drape ? [a, b] : [b, a]
      if (depth > EPS && cloth.kind.drape && other.kind.wall === undefined) {
        
        issues.push({
          key: `overlap:${a.item.id}:${b.item.id}`, type: 'overlap', soft: true, items: [a.item.id, b.item.id],
          text: t('issue.drape', { name: kindName(other.kind), cloth: kindName(cloth.kind).toLowerCase() }),
        })
      } else if (depth > EPS) {
        issues.push({
          key: `overlap:${a.item.id}:${b.item.id}`, type: 'overlap', items: [a.item.id, b.item.id],
          text: t('issue.overlap', { a: kindName(a.kind), b: kindName(b.kind), cm: cm(depth) }),
        })
      }
    }
  }
  issues.push(...powerIssues(room, items))
  return issues
}

export const REACH = { desk: 120, air: 100 }

const HIGH = 150

const distanceTo = (p: Pt, b: Box) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.y0 - p.y, 0, p.y - b.y1))

const powerIssues = (room: Room, items: Item[]): Issue[] => {
  const points = items.filter((i) => isPoint(i.kind))
  if (!points.length) return []
  const issues: Issue[] = []
  const sockets = points.filter((i) => i.kind === 'tomada')
  const near = (b: Box, reach: number, min = 0) =>
    sockets.some((t) => elevation(t) + shapeOf(t).h / 2 >= min && distanceTo(t, b) <= reach)

  for (const item of items) {
    const k = shapeOf(item)
    if (isDesk(k) && !near(itemBounds(item), REACH.desk)) {
      issues.push({ key: `power:${item.id}`, type: 'power', soft: true, items: [item.id], text: t('issue.desk', { name: kindName(k) }) })
    }
    if (item.kind === 'ar-condicionado' && !near(itemBounds(item), REACH.air, HIGH)) {
      issues.push({ key: `power:${item.id}`, type: 'power', soft: true, items: [item.id], text: t('issue.air', { name: kindName(k) }) })
    }
  }

  
  for (const p of points) {
    const k = shapeOf(p)
    if (k.ceiling) continue
    const z = elevation(p) + k.h / 2
    const behind = items.find((o) => {
      const ok = shapeOf(o)
      if (isPoint(o.kind) || ok.flat || ok.tabletop || ok.wall !== undefined || roams(o.kind) || isDesk(ok)) return false
      return solidsOf(o, items).some((s) => {
        const b = bounds(s.poly)
        return s.z0 <= z && s.z1 >= z && distanceTo(p, b) < 3
      })
    })
    if (behind) {
      issues.push({ key: `hidden:${p.id}`, type: 'power', soft: true, items: [p.id], text: t('issue.hidden', { name: kindName(k), other: kindName(shapeOf(behind)) }) })
    }
  }
  return issues
}

const blockedOpening = (room: Room, item: Item, z0: number, z1: number): 'door' | 'window' | null => {
  const wall = wallOf(item)
  const tall = heightsOf(room)
  const b = itemBounds(item)
  const [a0, a1] = wall === 'n' || wall === 's' ? [b.x0, b.x1] : [b.y0, b.y1]
  const hits = (o: { wall: Wall; offset: number; width: number }, low: number, high: number) =>
    o.wall === wall && Math.min(a1, o.offset + o.width / 2) - Math.max(a0, o.offset - o.width / 2) > EPS && Math.min(z1, high) - Math.max(z0, low) > EPS
  if (hits(room.door, 0, tall.door)) return 'door'
  return hits(room.window, tall.sill, tall.windowTop) ? 'window' : null
}

const windowCovered = (room: Room, solids: Solid[]) => {
  const { wall, offset, width } = room.window
  const { sill, windowTop } = heightsOf(room)
  const zone = [
    onWall(room, wall, offset - width / 2, 0), onWall(room, wall, offset + width / 2, 0),
    onWall(room, wall, offset + width / 2, 30), onWall(room, wall, offset - width / 2, 30),
  ]
  
  return solids.some((s) => {
    const b = bounds(s.poly)
    return s.z1 > Math.min(sill + 40, windowTop) && s.z0 < windowTop && Math.max(b.x1 - b.x0, b.y1 - b.y0) > 45 && penetration(s.poly, zone) > 4
  })
}

export const freeArea = (room: Room, items: Item[]): number => {
  const step = 5
  const shapes = items
    .filter((i) => !kindOf(i.kind).flat && kindOf(i.kind).wall === undefined && !kindOf(i.kind).point && !supportOf(i, items))
    .map((i) => ({ poly: outline(i), box: itemBounds(i) }))
  let free = 0
  let total = 0
  for (let x = step / 2; x < room.width; x += step) {
    for (let y = step / 2; y < room.length; y += step) {
      total++
      const hit = shapes.some(({ poly, box }) =>
        x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1 && contains(poly, { x, y }))
      if (!hit) free++
    }
  }
  return total ? ((free / total) * room.width * room.length) / 10000 : 0
}

export const basePrice = (kind: string) => OFFERS[kind]?.find((o) => o.price !== undefined)?.price ?? kindOf(kind).price

export const priceKey = (p: Piece) => shapeKey(p)

export const fallbackPrice = (prices: Record<string, number>, p: Piece) =>
  kindOf(p.kind).modules ? shapeOf(p).price : p.size ? prices[p.kind] ?? basePrice(p.kind) : basePrice(p.kind)
export const priceOf = (prices: Record<string, number>, p: Piece) => prices[priceKey(p)] ?? fallbackPrice(prices, p)

export interface Line {
  key: string
  kind: string
  size?: Size
  plan?: Module[]
  
  shape: Kind
  finish: Record<string, string>
  ids: string[]
  unit: number
  total: number
}

export const linesOf = (layout: Layout, prices: Record<string, number>): Line[] => {
  const lines = new Map<string, Line>()
  for (const item of layout.items) {
    if (isPoint(item.kind)) continue
    const key = priceKey(item) + '|' + kindOf(item.kind).slots.map((s) => item.finish[s.id]).join('|')
    const unit = priceOf(prices, item)
    const line = lines.get(key) ?? { key, kind: item.kind, size: item.size, plan: item.plan, shape: shapeOf(item), finish: item.finish, ids: [], unit, total: 0 }
    line.ids.push(item.id)
    line.total += unit
    lines.set(key, line)
  }
  return [...lines.values()]
}

export const totalOf = (layout: Layout, prices: Record<string, number>) =>
  layout.items.reduce((sum, i) => sum + (isPoint(i.kind) ? 0 : priceOf(prices, i)), 0)

export const BUDGET = { max: 1_000_000 }

export const budgetLeft = (project: Pick<Project, 'budget' | 'prices'>, layout: Layout): number | null =>
  project.budget === undefined ? null : project.budget - totalOf(layout, project.prices)

export const swingLabel = (d: Door) => t(d.swing === 'in' ? 'swing.in' : 'swing.out')
