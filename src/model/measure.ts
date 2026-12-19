import { resizeRoom, setHeights } from './project'
import { clampOpening, heightsOf, wallLength } from './rules'
import type { Project, Wall } from './types'

export interface Measures {
  width: number
  length: number
  ceiling: number
  door: { width: number; from: number; hinge: 'esquerda' | 'direita'; swing: 'in' | 'out'; height: number }
  window: { wall: Wall; width: number; from: number; sill: number; height: number }
}

export const measuresOf = (p: Project): Measures => {
  const { room } = p
  const h = heightsOf(room)
  const fromLeft = (wall: Wall, offset: number, width: number) => {
    const len = wallLength(room, wall)
    const along = wall === 's' || wall === 'w' ? len - offset : offset
    return Math.max(0, Math.round(along - width / 2))
  }
  
  const door = room.door.wall === 's'
    ? { from: Math.max(0, Math.round(room.door.offset - room.door.width / 2)), hinge: room.door.hinge === 'start' ? 'esquerda' as const : 'direita' as const }
    : { from: 40, hinge: 'esquerda' as const }
  return {
    width: room.width, length: room.length, ceiling: h.ceiling,
    door: { width: room.door.width, swing: room.door.swing, height: h.door, ...door },
    window: { wall: room.window.wall, width: room.window.width, from: fromLeft(room.window.wall, room.window.offset, room.window.width), sill: h.sill, height: h.windowTop - h.sill },
  }
}

export const applyMeasures = (p: Project, m: Measures): Project => {
  const sized = resizeRoom(p, m.width, m.length)
  const room = sized.room
  const center = (wall: Wall, from: number, width: number) => {
    const len = wallLength(room, wall)
    const along = from + width / 2
    return wall === 's' || wall === 'w' ? len - along : along
  }
  
  const door = clampOpening(room, { ...room.door, wall: 's' as Wall, width: m.door.width, offset: m.door.from + m.door.width / 2, hinge: m.door.hinge === 'esquerda' ? 'start' as const : 'end' as const, swing: m.door.swing })
  const window = clampOpening(room, { ...room.window, wall: m.window.wall, width: m.window.width, offset: center(m.window.wall, m.window.from, m.window.width) })
  const placed = { ...sized, room: { ...room, door, window } }
  return setHeights(placed, { ceiling: m.ceiling, door: m.door.height, sill: m.window.sill, windowTop: m.window.sill + m.window.height })
}

export const SIDES: { wall: Wall; label: string }[] = [
  { wall: 'n', label: 'À sua frente' }, { wall: 'e', label: 'À direita' }, { wall: 'w', label: 'À esquerda' }, { wall: 's', label: 'Atrás, na parede da porta' },
]
