import { act, get, hold, layoutOf, onWallKind, redo, release, set, undo } from '../app/store'
import { hang, snap, snapHang } from '../model/placement'
import { clampOpening, elevation, wallOf } from '../model/rules'
import { shapeOf } from '../model/catalog'
import type { Stage } from './stage'

interface P { x: number; y: number }

type Mode =
  | { type: 'idle' }
  | { type: 'press'; start: P; hit: ReturnType<Stage['pick']>; touch: boolean }
  | { type: 'orbit' }
  | { type: 'pinch'; dist: number; mid: P }
  | { type: 'item'; id: string; dx: number; dy: number; height: number }
  | { type: 'hang'; id: string; shift: number; lift: number }
  | { type: 'opening'; which: 'door' | 'window'; shift: number | null }

export const bindGestures = (stage: Stage, target: HTMLElement) => {
  const pointers = new Map<number, P>()
  let mode: Mode = { type: 'idle' }
  let press = 0

  const local = (e: PointerEvent | WheelEvent): P => {
    const r = target.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const items = () => layoutOf(get().project).items

  const grabItem = (id: string, p: P, height: number) => {
    const item = items().find((i) => i.id === id)
    const g = item && stage.ground(p.x, p.y, height)
    if (!item || !g) return
    hold()
    if (onWallKind(item)) {
      
      const at = stage.wallAt(p.x, p.y)
      const same = at?.wall === wallOf(item)
      const along = item.rot % 180 === 0 ? item.x : item.y
      const h = shapeOf(item).h
      mode = { type: 'hang', id, shift: same ? along - at!.offset : 0, lift: same && at!.height !== null ? elevation(item) - at!.height : -h / 2 }
    } else mode = { type: 'item', id, dx: item.x - g.x, dy: item.y - g.y, height }
    set({ selected: id, opening: null, dragging: id, tab: wide() ? get().tab : null })
    navigator.vibrate?.(8)
  }
  const wide = () => matchMedia('(min-width: 900px)').matches

  target.addEventListener('pointerdown', (e) => {
    if (get().intro || (e.pointerType === 'mouse' && e.button > 2)) return
    target.setPointerCapture(e.pointerId)
    const p = local(e)
    pointers.set(e.pointerId, p)
    clearTimeout(press)
    if (pointers.size === 2) {
      if (mode.type === 'item' || mode.type === 'hang' || mode.type === 'opening') return
      const [a, b] = [...pointers.values()]
      mode = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
      return
    }
    if (pointers.size > 2) return
    const touch = e.pointerType !== 'mouse'
    if (!touch && (e.button === 1 || e.button === 2)) {
      mode = { type: 'pinch', dist: 0, mid: p }
      return
    }
    const hit = stage.pick(p.x, p.y, touch)
    mode = { type: 'press', start: p, hit, touch }
    if (touch && hit?.type === 'item' && hit.id !== get().selected) {
      press = window.setTimeout(() => mode.type === 'press' && grabItem(hit.id, p, hit.height), 380)
    }
  })

  target.addEventListener('pointermove', (e) => {
    const p = local(e)
    const prev = pointers.get(e.pointerId)
    if (!prev) {
      if (e.pointerType === 'mouse' && !get().intro) {
        const hit = stage.pick(p.x, p.y, false)
        target.style.cursor = hit ? 'grab' : ''
      }
      return
    }
    pointers.set(e.pointerId, p)

    if (mode.type === 'press') {
      if (Math.hypot(p.x - mode.start.x, p.y - mode.start.y) < (mode.touch ? 9 : 4)) return
      clearTimeout(press)
      const { hit, touch, start } = mode
      const s = get()
      if (hit?.type === 'item' && (!touch || hit.id === s.selected)) grabItem(hit.id, start, hit.height)
      else if (hit && hit.type !== 'item' && (!touch || s.opening === hit.type)) {
        hold()
        mode = { type: 'opening', which: hit.type, shift: null }
        set({ opening: hit.type, selected: null })
      } else mode = { type: 'orbit' }
      if (mode.type === 'press') mode = { type: 'orbit' }
    }

    if (mode.type === 'orbit') {
      if (stage.rig.plan) stage.rig.pan(p.x - prev.x, p.y - prev.y)
      else stage.rig.orbit(p.x - prev.x, p.y - prev.y)
      stage.invalidate()
    } else if (mode.type === 'pinch') {
      const list = [...pointers.values()]
      if (list.length < 2) {
        stage.rig.pan(p.x - mode.mid.x, p.y - mode.mid.y)
        mode.mid = p
      } else {
        const [a, b] = list
        const dist = Math.hypot(a.x - b.x, a.y - b.y)
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        if (mode.dist > 0) stage.rig.zoom(dist / mode.dist)
        stage.rig.pan(mid.x - mode.mid.x, mid.y - mode.mid.y)
        mode.dist = dist
        mode.mid = mid
      }
      stage.invalidate()
    } else if (mode.type === 'item') {
      const g = stage.ground(p.x, p.y, mode.height)
      const { id } = mode
      const item = items().find((i) => i.id === id)
      if (!g || !item) return
      const { room } = get().project
      const reach = Math.max(shapeOf(item).w, shapeOf(item).d) / 2
      const lim = (v: number, max: number) => Math.max(-reach, Math.min(max + reach, v))
      const s = snap({ ...item, x: lim(g.x + mode.dx, room.width), y: lim(g.y + mode.dy, room.length) }, room, items().filter((i) => i.id !== id))
      if (s.x !== item.x || s.y !== item.y) act.drag(id, s.x, s.y)
    } else if (mode.type === 'hang') {
      const at = stage.wallAt(p.x, p.y)
      const { id, shift, lift } = mode
      const item = items().find((i) => i.id === id)
      if (!at || !item) return
      const { room } = get().project
      const up = at.height === null ? undefined : at.height + lift
      const next = snapHang(hang(item, room, at.wall, at.offset + shift, up), room, items().filter((i) => i.id !== id))
      
      if (at.height === null) {
        delete next.up
        if (item.up !== undefined) next.up = item.up
      }
      if (next.x !== item.x || next.y !== item.y || next.rot !== item.rot || next.up !== item.up) act.hang(next)
    } else if (mode.type === 'opening') {
      const at = stage.wallAt(p.x, p.y)
      if (!at) return
      const { project } = get()
      const o = project.room[mode.which]
      if (mode.shift === null) mode.shift = at.wall === o.wall ? o.offset - at.offset : 0
      const next = clampOpening(project.room, { ...o, wall: at.wall, offset: at.offset + (at.wall === o.wall ? mode.shift : 0) })
      if (at.wall !== o.wall) mode.shift = 0
      if (next.wall !== o.wall || next.offset !== o.offset) {
        set({ project: { ...project, room: { ...project.room, [mode.which]: next } }, dragging: mode.which })
      }
    }
  })

  const up = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    clearTimeout(press)
    if (mode.type === 'press' && e.type === 'pointerup') {
      const { hit } = mode
      const s = get()
      if (hit?.type === 'item') set({ selected: hit.id, opening: null, tab: wide() ? s.tab : null })
      else if (hit) {
        if (!wide()) stage.rig.recenter()
        set({ opening: hit.type, selected: null, tab: 'espaco' })
      }
      else if (s.selected || s.opening) set({ selected: null, opening: null })
      else if (!wide() && s.tab) set({ tab: null })
    } else if (mode.type === 'item' || mode.type === 'hang' || mode.type === 'opening') {
      if (pointers.size) return
      release()
    }
    if (pointers.size === 1 && mode.type === 'pinch') mode = { type: 'orbit' }
    else if (!pointers.size) mode = { type: 'idle' }
  }
  target.addEventListener('pointerup', up)
  target.addEventListener('pointercancel', up)
  target.addEventListener('contextmenu', (e) => e.preventDefault())
  target.addEventListener('wheel', (e) => {
    e.preventDefault()
    if (get().intro) return
    stage.rig.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)))
    stage.invalidate()
  }, { passive: false })
  target.addEventListener('dblclick', () => {
    if (get().intro) return
    stage.rig.recenter()
    stage.invalidate()
  })

  addEventListener('keydown', (e) => {
    const s = get()
    const tag = (e.target as HTMLElement).tagName
    if (s.intro || s.sheet) return
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && tag !== 'INPUT') {
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
      return
    }
    if (tag === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return
    const item = items().find((i) => i.id === s.selected)
    if (!item) return
    const step = e.shiftKey ? 10 : 1
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const a = arrows[e.key]
    if (a) {
      if (tag === 'BUTTON' && (e.target as HTMLElement).getAttribute('role') === 'radio') return
      e.preventDefault()
      if (!onWallKind(item)) return act.move(item.id, item.x + a[0] * step, item.y + a[1] * step)
      
      const wall = wallOf(item)
      const flat = wall === 'n' || wall === 's'
      const way = wall === 'n' || wall === 'e' ? 1 : -1
      if (s.plan) act.move(item.id, flat ? item.x + a[0] * step : item.x, flat ? item.y : item.y + a[1] * step)
      else if (a[0]) act.move(item.id, flat ? item.x + a[0] * way * step : item.x, flat ? item.y : item.y + a[0] * way * step)
      else act.raise(item.id, elevation(item) - a[1] * step)
    } else if (e.key.toLowerCase() === 'r') act.quarter(item.id)
    else if (e.key.toLowerCase() === 'd') act.duplicate(item.id)
    else if (e.key === 'Delete' || e.key === 'Backspace') act.remove(item.id)
    else if (e.key === 'Escape') set({ selected: null })
  })
}
