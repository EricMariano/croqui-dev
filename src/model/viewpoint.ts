import { isDesk, kindOf, shapeOf } from './catalog'
import { rotate } from './geometry'
import { baseHeight, heightsOf, itemBounds } from './rules'
import type { Item, Room } from './types'

export interface Eye {
  x: number
  y: number
  h: number
  
  at: { x: number; y: number; h?: number }
  
  lens?: number
}

export const LENS = 62

const HALF = (33 * Math.PI) / 180
const INSET = 20

const DESKS = new Set(['Mesas', 'Planejados'])

interface Spot { score: number; eye: Eye }

const ranked = (room: Room, items: Item[]): Spot[] => {
  const { width: w, length: l } = room
  const { ceiling } = heightsOf(room)
  const h = Math.min(148, ceiling - 60)
  const seen = items.filter((i) => !kindOf(i.kind).flat && !kindOf(i.kind).point).map((item) => {
    const b = itemBounds(item)
    const z0 = baseHeight(item, items, ceiling)
    return {
      b, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2,
      weight: DESKS.has(kindOf(item.kind).category) && z0 < 50 ? 4 : 1,
      
      tall: z0 < h + 10 && z0 + shapeOf(item).h > h - 25,
    }
  })
  const win = { n: [room.window.offset, 0], s: [room.window.offset, l], w: [0, room.window.offset], e: [w, room.window.offset] }[room.window.wall]

  
  let mass = 3
  const at = { x: (w / 2) * 3, y: (l / 2) * 3 }
  for (const s of seen) {
    mass += s.weight
    at.x += s.x * s.weight
    at.y += s.y * s.weight
  }
  at.x /= mass
  at.y /= mass

  const xs = [INSET, w / 2, w - INSET]
  const ys = [INSET, l / 2, l - INSET]
  const spots = xs.flatMap((x) => ys.map((y) => ({ x, y }))).filter((p) => p.x !== w / 2 || p.y !== l / 2)
  return spots
    .map((p) => {
      const dir = Math.atan2(at.y - p.y, at.x - p.x)
      const off = (x: number, y: number) => Math.abs(Math.atan2(Math.sin(Math.atan2(y - p.y, x - p.x) - dir), Math.cos(Math.atan2(y - p.y, x - p.x) - dir)))
      const gap = (b: { x0: number; y0: number; x1: number; y1: number }, q = p) => Math.hypot(Math.max(b.x0 - q.x, 0, q.x - b.x1), Math.max(b.y0 - q.y, 0, q.y - b.y1))
      
      let score = Math.hypot(at.x - p.x, at.y - p.y) / 50
      
      const skim = { n: p.y, s: l - p.y, w: p.x, e: w - p.x }[room.window.wall]
      if (off(win[0], win[1]) < HALF * 1.3) score += skim < 60 ? -6 : 2
      for (const s of seen) {
        const near = gap(s.b)
        if (s.tall && near < 15) score -= 100
        
        else if (s.tall && near < 80 && off(Math.max(s.b.x0, Math.min(s.b.x1, p.x)), Math.max(s.b.y0, Math.min(s.b.y1, p.y))) < HALF * 1.3) score -= 5
        const far = Math.hypot(s.x - p.x, s.y - p.y)
        if (off(s.x, s.y) > HALF || far < 60) continue
        const hidden = seen.some((o) => o !== s && o.tall && [0.25, 0.4, 0.55, 0.7].some((k) => gap(o.b, { x: p.x + (s.x - p.x) * k, y: p.y + (s.y - p.y) * k }) < 4))
        score += hidden ? s.weight * 0.2 : s.weight
      }
      return { score, eye: { x: p.x, y: p.y, h, at } }
    })
    .sort((a, b) => b.score - a.score)
    
    .filter((s, i, all) => i === 0 || s.score >= all[0].score * 0.65)
}

export const viewpoints = (room: Room, items: Item[]): Eye[] => ranked(room, items).map((s) => s.eye)

const closeUp = (room: Room, items: Item[]): Eye | null => {
  const desks = items.filter((i) => isDesk(kindOf(i.kind)))
  const riders = (d: Item) => items.filter((i) => kindOf(i.kind).tabletop && Math.hypot(i.x - d.x, i.y - d.y) < shapeOf(d).w / 2).length
  const desk = desks.sort((a, b) => riders(b) - riders(a))[0]
  if (!desk) return null
  const { ceiling } = heightsOf(room)
  const tall = items.filter((i) => i !== desk && !kindOf(i.kind).flat && baseHeight(i, items, ceiling) < 140 && baseHeight(i, items, ceiling) + shapeOf(i).h > 115).map(itemBounds)
  const spots = [-42, 42, -58, 58, -25, 25].map((turn) => {
    const dir = rotate({ x: 0, y: 1 }, desk.rot + turn)
    
    let far = 0
    for (let d = 60; d <= 180; d += 5) {
      const p = { x: desk.x + dir.x * d, y: desk.y + dir.y * d }
      if (p.x < INSET || p.y < INSET || p.x > room.width - INSET || p.y > room.length - INSET) break
      const hit = tall.some((b) => p.x > b.x0 - 12 && p.x < b.x1 + 12 && p.y > b.y0 - 12 && p.y < b.y1 + 12)
      if (!hit) far = d
    }
    return { x: desk.x + dir.x * far, y: desk.y + dir.y * far, score: far - Math.abs(Math.abs(turn) - 42) }
  }).sort((a, b) => b.score - a.score)
  const { x, y, score } = spots[0]
  return score < 40 ? null : { x, y, h: Math.min(132, ceiling - 60), at: { x: desk.x, y: desk.y, h: 88 }, lens: 48 }
}

export interface Shot { name: string; eye: Eye }

export const shots = (room: Room, items: Item[]): Shot[] => {
  const [best, ...rest] = ranked(room, items)
  const apart = (s: Spot) => Math.hypot(s.eye.x - best.eye.x, s.eye.y - best.eye.y) / Math.hypot(room.width, room.length)
  const other = rest.sort((a, b) => b.score * (0.6 + apart(b)) - a.score * (0.6 + apart(a)))[0]
  const desk = closeUp(room, items)
  return [
    { name: 'Vista geral', eye: best.eye },
    ...(other ? [{ name: 'Outro ângulo', eye: other.eye }] : []),
    ...(desk ? [{ name: 'Perto da mesa', eye: desk }] : []),
  ]
}
