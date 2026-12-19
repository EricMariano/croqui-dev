import { ARM, fitSize, isDesk, kindOf, roams, shapeOf, type Kind } from './catalog'
import { penetration, rect, rotate, type Box } from './geometry'
import { elevation, findIssues, heightsOf, itemBounds, onWall, outline, supportOf, wallLength, wallOf } from './rules'
import type { Item, Pt, Room, Wall } from './types'

const WALL_ROT: Record<Wall, number> = { n: 0, e: 90, s: 180, w: 270 }

export const normRot = (deg: number) => ((Math.round(deg) % 360) + 360) % 360

export const alongOf = (item: Item) => (item.rot % 180 === 0 ? item.x : item.y)

export const hang = (item: Item, room: Room, wall: Wall, along: number, up?: number): Item => {
  const k = shapeOf(item)
  const len = wallLength(room, wall)
  const start = Math.round(Math.max(0, Math.min(len - k.w, along - k.w / 2)))
  const p = onWall(room, wall, k.w > len ? len / 2 : start + k.w / 2, k.d / 2)
  const next: Item = { ...item, x: p.x, y: p.y, rot: WALL_ROT[wall] }
  const top = Math.max(0, heightsOf(room).ceiling - k.h)
  const want = up ?? item.up ?? k.wall ?? 0
  if (up !== undefined || want > top) next.up = Math.round(Math.max(0, Math.min(top, want)))
  return next
}

export const rehang = (item: Item, room: Room): Item =>
  kindOf(item.kind).wall === undefined ? item : hang(item, room, wallOf(item) ?? 'n', alongOf(item))

const AROUND: Wall[] = ['n', 'e', 's', 'w']

export const nextWall = (item: Item, room: Room): Item => {
  const wall = wallOf(item) ?? 'n'
  const to = AROUND[(AROUND.indexOf(wall) + 1) % 4]
  return hang(item, room, to, (alongOf(item) / wallLength(room, wall)) * wallLength(room, to))
}

const wallSpots = (item: Item, room: Room, score: (wall: Wall, along: number) => number): Item[] => {
  const list: { item: Item; score: number }[] = []
  const w = shapeOf(item).w
  for (const wall of AROUND) {
    const len = wallLength(room, wall)
    if (w > len) continue
    for (let a = w / 2; a <= len - w / 2 + 0.1; a += 5) list.push({ item: hang(item, room, wall, a), score: score(wall, a) })
  }
  return list.sort((p, q) => p.score - q.score).map((c) => c.item)
}

export const conflicts = (room: Room, items: Item[], id: string) =>
  findIssues(room, items).filter((i) => !i.soft && i.items.includes(id))

const frontZone = (item: Item): Pt[] | null => {
  const k = shapeOf(item)
  if (!k.front) return null
  return rect(-k.w / 2 + 4, k.d / 2, k.w / 2 - 4, k.d / 2 + k.front).map((p) => {
    const r = rotate(p, item.rot)
    return { x: r.x + item.x, y: r.y + item.y }
  })
}

const keepsFronts = (item: Item, others: Item[]) => {
  const mine = frontZone(item)
  const shape = outline(item)
  return others.every((o) => {
    const k = kindOf(o.kind)
    if (k.flat || k.tabletop || roams(k.id)) return true
    const theirs = frontZone(o)
    return (!mine || penetration(mine, outline(o)) < 2) && (!theirs || penetration(theirs, shape) < 2)
  })
}

const blocksWindow = (room: Room, items: Item[], id: string) =>
  findIssues(room, items).some((i) => i.type === 'window' && i.items.includes(id))

export const findSpot = (kind: Kind, room: Room, others: Item[], draft: Item): { item: Item; fits: boolean } => {
  const at = (x: number, y: number, rot = 0): Item => ({ ...draft, x: Math.round(x), y: Math.round(y), rot: normRot(rot) })
  const center = at(room.width / 2, room.length / 2)
  const ok = (item: Item) => conflicts(room, [...others, item], item.id).length === 0

  const desks = others.filter((o) => isDesk(shapeOf(o)))

  if (kind.drape) {
    
    const { wall, offset, width } = room.window
    const tall = heightsOf(room)
    const long = kind.wall! < 20
    const len = wallLength(room, wall)
    const wide = Math.min(len, width + (long ? 60 : 10))
    const top = Math.min(tall.ceiling - 2, tall.windowTop + (long ? 25 : 8))
    const up = long ? kind.wall! : Math.max(0, tall.sill - 5)
    const size = fitSize(kind.id, [wide, kind.d, top - up])
    const sized: Item = size ? { ...draft, size } : draft
    const want = hang(sized, room, wall, offset, up)
    const spots = [want, ...wallSpots(sized, room, (w, a) => (w === wall ? Math.abs(a - offset) : 1000 + Math.abs(a - wallLength(room, w) / 2))).map((it) => ({ ...it, up: want.up }))]
    const free = spots.find(ok)
    return { item: free ?? want, fits: !!free }
  }

  if (kind.ceiling && !kind.point && kind.category !== 'Iluminação') {
    
    const { wall, offset, width } = room.window
    const k = shapeOf(draft)
    const off = k.w / 2 + 12
    const spots = [offset + width / 2 + off - 6, offset - width / 2 - off + 6, off, wallLength(room, wall) - off]
      .map((a) => onWall(room, wall, a, off))
      .concat({ x: room.width / 2, y: room.length / 2 })
      .map((q) => pullInside(at(q.x, q.y), room))
    const clear = (it: Item) => ok(it) && !blocksWindow(room, [...others, it], it.id)
    const free = spots.find(clear) ?? spots.find(ok)
    return { item: free ?? spots[0], fits: !!free }
  }

  if (kind.ceiling) {
    
    const d = desks[0]
    if (!d) return { item: center, fits: true }
    const k = shapeOf(d)
    const p = rotate({ x: (k.seat?.x ?? 0) * (d.flip ? -1 : 1), y: (k.seat?.y ?? k.d / 2) - 10 }, d.rot)
    return { item: pullInside(at(d.x + p.x, d.y + p.y), room), fits: true }
  }

  if (kind.id === 'interruptor') {
    
    const { wall, offset, width, hinge } = room.door
    const side = hinge === 'start' ? 1 : -1
    const want = offset + side * (width / 2 + 15)
    const spots = wallSpots(draft, room, (w, a) => (w === wall ? Math.abs(a - want) : 1000 + Math.abs(a - wallLength(room, w) / 2)))
    const free = spots.find(ok)
    return { item: free ?? spots[0] ?? hang(draft, room, wall, want), fits: !!free }
  }

  if (kind.point) {
    
    const beside = new Map<Wall, number[]>()
    for (const d of desks) {
      const wall = wallOf(d)
      const b = itemBounds(d)
      const gap = wall && { n: b.y0, e: room.width - b.x1, s: room.length - b.y1, w: b.x0 }[wall]
      if (!wall || gap! > 15) continue
      const half = shapeOf(d).w / 2
      beside.set(wall, [...(beside.get(wall) ?? []), alongOf(d) - half + 15, alongOf(d) + half - 15])
    }
    const turn: Record<Wall, number> = { n: 0, w: 30, e: 120, s: 160 }
    const spots = wallSpots(draft, room, (wall, a) => {
      const marks = beside.get(wall)
      return marks ? Math.min(...marks.map((m) => Math.abs(a - m))) - 500 : Math.abs(a - wallLength(room, wall) / 2) + turn[wall]
    })
    
    const apart = (it: Item) => !others.some((o) => o.kind === draft.kind && wallOf(o) === wallOf(it) && Math.abs(alongOf(o) - alongOf(it)) < 20)
    const free = spots.find((it) => ok(it) && apart(it)) ?? spots.find(ok)
    return { item: free ?? spots[0] ?? hang(draft, room, 'n', room.width / 2), fits: !!free }
  }

  if (kind.wall !== undefined) {
    
    const over = new Map<Wall, number>()
    if (kind.category !== 'Clima') {
      for (const d of desks) {
        const wall = wallOf(d)
        const b = itemBounds(d)
        const gap = wall && { n: b.y0, e: room.width - b.x1, s: room.length - b.y1, w: b.x0 }[wall]
        if (wall && gap! < 15) over.set(wall, alongOf(d))
      }
    }
    const turn: Record<Wall, number> = { n: 0, w: 30, e: 120, s: 160 }
    const spots = wallSpots(draft, room, (wall, a) =>
      Math.abs(a - (over.get(wall) ?? wallLength(room, wall) / 2)) + turn[wall] - (over.has(wall) ? 100 : 0))
    
    const roomy = (it: Item) => ok({ ...it, size: [kind.w + 16, kind.d, kind.h] })
    const free = spots.find((it) => ok(it) && roomy(it)) ?? spots.find(ok)
    return { item: free ?? spots[0] ?? hang(draft, room, 'n', room.width / 2), fits: !!free }
  }

  if (kind.flat) {
    const anchor = desks[0]
    const side = room.width >= kind.w && (room.width >= room.length || room.length < kind.w) ? 0 : 90
    if (anchor) {
      const shift = rotate({ x: 0, y: shapeOf(anchor).d / 2 + 25 }, anchor.rot)
      const it = at(anchor.x + shift.x, anchor.y + shift.y, anchor.rot)
      const pulled = pullInside(it, room)
      if (ok(pulled)) return { item: pulled, fits: true }
    }
    const mid = { ...center, rot: side }
    return { item: mid, fits: ok(mid) }
  }

  if (kind.tabletop) {
    const bases = [...desks, ...others.filter((o) => shapeOf(o).surface && !desks.includes(o))]
    for (const base of bases) {
      const k = shapeOf(base)
      for (const [x, y] of tableSpots(k, kind)) {
        const p = rotate({ x: base.flip ? -x : x, y }, base.rot)
        const it = at(base.x + p.x, base.y + p.y, base.rot)
        if (supportOf(it, others)?.id === base.id && ok(it)) return { item: it, fits: true }
      }
    }
  }

  if (kind.id === 'cadeira' || kind.id === 'cadeira-gamer') {
    for (const d of desks) {
      const k = shapeOf(d)
      const x = (k.seat?.x ?? 0) * (d.flip ? -1 : 1)
      const edge = k.seat?.y ?? k.d / 2
      for (const gap of [14, 24, 34]) {
        const p = rotate({ x, y: edge + gap }, d.rot)
        const it = at(d.x + p.x, d.y + p.y, d.rot + 180)
        if (ok(it)) return { item: it, fits: true }
      }
    }
  }

  const candidates: { item: Item; score: number }[] = []
  for (const wall of ['n', 'w', 'e', 's'] as Wall[]) {
    const len = wallLength(room, wall)
    const rot = WALL_ROT[wall]
    for (let a = kind.w / 2; a <= len - kind.w / 2 + 0.5; a += 10) {
      const p = onWall(room, wall, a, kind.d / 2)
      const corner = Math.min(a, len - a) - kind.w / 2
      
      const nearWindow = isDesk(kind) && room.window.wall === wall ? Math.abs(a - room.window.offset) - 120 : 0
      candidates.push({ item: at(p.x, p.y, rot), score: corner + nearWindow })
    }
  }
  candidates.sort((p, q) => p.score - q.score)

  const clean = (c: { item: Item }) => ok(c.item) && !blocksWindow(room, [...others, c.item], c.item.id)
  const best =
    candidates.find((c) => clean(c) && keepsFronts(c.item, others)) ?? candidates.find(clean) ?? candidates.find((c) => ok(c.item))
  if (best) return { item: best.item, fits: true }

  for (let y = kind.d / 2; y <= room.length - kind.d / 2; y += 20) {
    for (let x = kind.w / 2; x <= room.width - kind.w / 2; x += 20) {
      const it = at(x, y)
      if (ok(it)) return { item: it, fits: true }
    }
  }
  return { item: center, fits: false }
}

export const SCREENS = new Set(['notebook', 'monitor', 'braco-monitor', 'suporte-notebook'])

const tableSpots = (top: Kind, k: Kind): [number, number][] => {
  const [mx, my] = [top.w / 2 - k.w / 2, top.d / 2 - k.d / 2]
  const back = -my + Math.min(3, Math.max(0, my))
  const edge = Math.max(0, mx - 8)
  const screen = SCREENS.has(k.id) || k.id === 'teclado-mouse'
  
  const sx = Math.max(-mx, Math.min(mx, top.seat?.x ?? 0))
  const arm = top.id === 'mesa-l' ? ARM - top.d / 2 - k.d / 2 : my
  
  const front = k.id === 'teclado-mouse' ? Math.max(back, arm - 4) : k.id === 'notebook' || k.id === 'suporte-notebook' ? Math.max(back, arm - 8) : back
  const spots: [number, number][] = screen ? [[sx, front], [sx, back]] : []
  spots.push([edge, back], [-edge, back], [0, back])
  for (let y = back; y <= my + 0.1; y += 8) for (let x = mx; x >= -mx - 0.1; x -= 8) spots.push([x, y])
  return spots
}

export const pullInside = (item: Item, room: Room): Item => {
  const b = itemBounds(item)
  const shift = (lo: number, hi: number, max: number) =>
    hi - lo > max ? (max - lo - hi) / 2 : lo < 0 ? -lo : hi > max ? max - hi : 0
  return { ...item, x: item.x + shift(b.x0, b.x1, room.width), y: item.y + shift(b.y0, b.y1, room.length) }
}

export const nearestFree = (item: Item, room: Room, others: Item[]): Item | null => {
  const free = (it: Item) => conflicts(room, [...others, it], it.id).length === 0
  if (kindOf(item.kind).wall !== undefined) {
    const spots = wallSpots(item, room, (wall, a) => {
      const p = onWall(room, wall, a, 0)
      return Math.hypot(p.x - item.x, p.y - item.y) + (wall === wallOf(item) ? 0 : 60)
    })
    
    const { up, ...level } = item
    return spots.find(free) ?? (up === undefined ? null : nearestFree(level, room, others))
  }
  for (const turn of [0, 90, 180, 270]) {
    const start = pullInside({ ...item, rot: normRot(item.rot + turn) }, room)
    if (free(start)) return start
    for (let r = 4; r <= 420; r += r < 60 ? 4 : 10) {
      const n = Math.max(8, Math.round(r / 3))
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        const it = { ...start, x: Math.round(start.x + Math.cos(a) * r), y: Math.round(start.y + Math.sin(a) * r) }
        const b = itemBounds(it)
        if (b.x0 < -0.5 || b.y0 < -0.5 || b.x1 > room.width + 0.5 || b.y1 > room.length + 0.5) continue
        if (free(it)) return it
      }
    }
  }
  return null
}

export interface Snap {
  x: number
  y: number
  walls: Wall[]
}

export const snap = (item: Item, room: Room, others: Item[]): Snap => {
  const b = itemBounds(item)
  const k = kindOf(item.kind)
  const walls: Wall[] = []
  let dx = 0
  let dy = 0
  const WALL = 9
  if (Math.abs(b.x0) < WALL) { dx = -b.x0; walls.push('w') }
  else if (Math.abs(b.x1 - room.width) < WALL) { dx = room.width - b.x1; walls.push('e') }
  if (Math.abs(b.y0) < WALL) { dy = -b.y0; walls.push('n') }
  else if (Math.abs(b.y1 - room.length) < WALL) { dy = room.length - b.y1; walls.push('s') }

  if (!k.flat && !k.tabletop) {
    const near = others.filter((o) => !kindOf(o.kind).flat && !kindOf(o.kind).tabletop).map(itemBounds)
    if (!dx) dx = nearestEdge(b.x0, b.x1, near, (o: Box) => [o.x0, o.x1, o.y0, o.y1], b.y0, b.y1)
    if (!dy) dy = nearestEdge(b.y0, b.y1, near, (o: Box) => [o.y0, o.y1, o.x0, o.x1], b.x0, b.x1)
  }
  return { x: Math.round((item.x + dx) * 10) / 10, y: Math.round((item.y + dy) * 10) / 10, walls }
}

export const snapHang = (item: Item, room: Room, others: Item[]): Item => {
  const wall = wallOf(item) ?? 'n'
  const k = shapeOf(item)
  const along = alongOf(item)
  const up = elevation(item)
  const pull = (v: number, targets: number[]) => {
    const best = targets.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), Infinity)
    return Math.abs(best - v) < 5 ? best : v
  }
  const across = [wallLength(room, wall) / 2]
  const levels = [k.wall ?? 0]
  for (const o of others) {
    const ok = shapeOf(o)
    if (wallOf(o) !== wall || ok.flat || ok.tabletop || roams(o.kind)) continue
    const b = itemBounds(o)
    const gap = { n: b.y0, e: room.width - b.x1, s: room.length - b.y1, w: b.x0 }[wall]
    if (gap > 15) continue
    const c = alongOf(o)
    across.push(c)
    if (ok.wall === undefined) continue
    const z = elevation(o)
    across.push(c - ok.w / 2 + k.w / 2, c + ok.w / 2 - k.w / 2)
    levels.push(z, z + ok.h - k.h, z + ok.h / 2 - k.h / 2)
  }
  return hang(item, room, wall, pull(along, across), pull(up, levels))
}

const nearestEdge = (
  lo: number, hi: number, boxes: Box[], axes: (o: Box) => [number, number, number, number], clo: number, chi: number,
) => {
  let best = 0
  let min = 5
  for (const o of boxes) {
    const [o0, o1, c0, c1] = axes(o)
    if (chi < c0 - 4 || clo > c1 + 4) continue
    for (const d of [o1 - lo, o0 - hi, o0 - lo, o1 - hi, (o0 + o1) / 2 - (lo + hi) / 2]) {
      if (Math.abs(d) < min) { min = Math.abs(d); best = d }
    }
  }
  return best
}
