import { fitSize, initialFinish, isKind, kindOf, shapeOf } from './catalog'
import { FINISHES } from './finishes'
import { BUDGET, clampHeights, clampOpening, heightsOf, HEIGHTS, itemBounds, LIMITS, supportOf } from './rules'
import { findSpot, normRot, pullInside, rehang } from './placement'
import { rotate } from './geometry'
import { FILLS, fitModules, heightOf } from './planned'
import type { Heights, Item, Layout, LayoutKey, Module, Project, Room, Section, Size, Wall } from './types'

let counter = 0
export const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}`

export const other = (k: LayoutKey): LayoutKey => (k === 'a' ? 'b' : 'a')

export const makeItem = (kind: string, x = 0, y = 0, rot = 0, finish: Record<string, string> = {}): Item => ({
  id: newId(), kind, x, y, rot, finish: { ...initialFinish(kindOf(kind)), ...finish },
})

export const emptyLayout = (): Layout => ({ items: [], floor: 'piso-carvalho', paint: 'branco-gelo' })

export const defaultRoom = (): Room => ({
  width: 320, length: 280,
  door: { wall: 's', offset: 262, width: 80, hinge: 'end', swing: 'in' },
  window: { wall: 'w', offset: 130, width: 140 },
})

export const blankProject = (): Project => ({
  version: 1, name: 'Meu home office', room: defaultRoom(), active: 'a',
  layouts: { a: emptyLayout(), b: emptyLayout() }, prices: {},
})

export const sampleProject = (): Project => {
  const p = blankProject()
  p.name = 'Escritório do quarto'
  const mesa = makeItem('mesa-160', 38, 130, 270)
  const cadeira = makeItem('cadeira', 97, 132, 104, { estofado: 'terracota' })
  const tapete = makeItem('tapete', 128, 138, 90, { trama: 'linho' })
  const estante = makeItem('estante-alta', 200, 16, 0, { prateleiras: 'freijo' })
  const lum = makeItem('luminaria-mesa', 22, 66, 290)
  p.layouts.a = {
    floor: 'piso-carvalho', paint: 'branco-gelo',
    items: [
      tapete, mesa, cadeira, estante,
      makeItem('estante-alta', 280, 16, 0, { prateleiras: 'freijo' }),
      makeItem('gaveteiro', 27, 183, 270, { corpo: 'freijo', puxador: 'latao' }),
      lum,
      makeItem('luminaria-piso', 24, 24, 0, { haste: 'latao' }),
      makeItem('planta-piso', 40, 240),
      { ...makeItem('quadro-largo', 102, 1.5), up: 125 },
    ],
  }
  p.layouts.b = {
    floor: 'piso-tauari', paint: 'nevoa',
    items: [
      { ...mesa, kind: 'mesa-l', x: 80, y: 70, rot: 0, finish: { tampo: 'carvalho', pes: 'branco' } },
      { ...cadeira, x: 112, y: 84, rot: 188, finish: { estofado: 'grafite', base: 'preto' } },
      {
        ...estante, kind: 'planejado', x: 252, y: 18, rot: 0, size: [120, 36, 82], finish: { corpo: 'laca', frentes: 'carvalho', puxador: 'preto', nicho: 'argila' },
        plan: [{ w: 40, parts: [{ fill: 'gavetas', h: 82, n: 3 }] }, { w: 80, parts: [{ fill: 'portas', h: 82, n: 1 }] }],
      },
      { ...lum, x: 22, y: 28, rot: 320, finish: { corpo: 'preto' } },
      makeItem('tapete-redondo', 165, 160, 0, { trama: 'mostarda' }),
      makeItem('luminaria-piso', 26, 168, 0, { cupula: 'linho', haste: 'preto' }),
      makeItem('planta-espada', 22, 256, 0, { vaso: 'porcelana' }),
      makeItem('vaso', 208, 18),
      makeItem('quadro', 222, 1.5, 0, { arte: 'folhas', moldura: 'carvalho' }),
      makeItem('quadro', 282, 1.5, 0, { arte: 'linhas', moldura: 'carvalho' }),
    ],
  }
  return p
}

export const addItem = (layout: Layout, room: Room, kindId: string): { layout: Layout; id: string; fits: boolean } => {
  const kind = kindOf(kindId)
  const { item, fits } = findSpot(kind, room, layout.items, makeItem(kindId))
  return { layout: { ...layout, items: [...layout.items, item] }, id: item.id, fits }
}

const ridersOf = (id: string, items: Item[]) => items.filter((i) => supportOf(i, items)?.id === id).map((i) => i.id)

export const moveItem = (items: Item[], id: string, x: number, y: number): Item[] => {
  const base = items.find((i) => i.id === id)
  if (!base) return items
  const riders = new Set(ridersOf(id, items))
  const dx = x - base.x
  const dy = y - base.y
  return items.map((i) => (i.id === id ? { ...i, x, y } : riders.has(i.id) ? { ...i, x: i.x + dx, y: i.y + dy } : i))
}

export const turnItem = (items: Item[], id: string, rot: number): Item[] => {
  const base = items.find((i) => i.id === id)
  if (!base) return items
  const riders = new Set(ridersOf(id, items))
  const delta = rot - base.rot
  return items.map((i) => {
    if (i.id === id) return { ...i, rot: normRot(rot) }
    if (!riders.has(i.id)) return i
    const p = rotate({ x: i.x - base.x, y: i.y - base.y }, delta)
    return { ...i, x: base.x + p.x, y: base.y + p.y, rot: normRot(i.rot + delta) }
  })
}

export const resizeItem = (items: Item[], id: string, size: readonly number[], room: Room, plan = items.find((i) => i.id === id)?.plan): Item[] => {
  const base = items.find((i) => i.id === id)
  if (!base) return items
  const { size: _, plan: __, ...rest } = base
  const fit = fitSize(base.kind, size)
  const b0 = itemBounds(base)
  let next: Item = fit ? { ...rest, size: fit } : rest
  const { modules, w, h, wall } = kindOf(base.kind)
  
  if (modules && plan) next.plan = fitModules(plan, fit?.[0] ?? w, fit?.[2] ?? h, wall !== undefined)
  if (kindOf(base.kind).wall !== undefined) return items.map((i) => (i.id === id ? rehang(next, room) : i))
  const b1 = itemBounds(next)
  const hold = (lo0: number, hi0: number, lo1: number, hi1: number, max: number) =>
    Math.abs(lo0) < 1 ? lo0 - lo1 : Math.abs(hi0 - max) < 1 ? hi0 - hi1 : 0
  next = { ...next, x: next.x + hold(b0.x0, b0.x1, b1.x0, b1.x1, room.width), y: next.y + hold(b0.y0, b0.y1, b1.y0, b1.y1, room.length) }
  const inside = b0.x0 > -1 && b0.y0 > -1 && b0.x1 < room.width + 1 && b0.y1 < room.length + 1
  if (inside) next = pullInside(next, room)
  const riders = new Set(ridersOf(id, items))
  const [k0, k1] = [shapeOf(base), shapeOf(next)]
  return items.map((i) => {
    if (i.id === id) return next
    if (!riders.has(i.id)) return i
    const p = rotate({ x: i.x - base.x, y: i.y - base.y }, -base.rot)
    const q = rotate({ x: (p.x * k1.w) / k0.w, y: (p.y * k1.d) / k0.d }, base.rot)
    const moved = { ...i, x: next.x + q.x, y: next.y + q.y }
    return inside ? pullInside(moved, room) : moved
  })
}

export const planItem = (items: Item[], id: string, plan: Module[], room: Room): Item[] => {
  const base = items.find((i) => i.id === id)
  if (!base) return items
  const k = shapeOf(base)
  
  const pinned = plan.map((m) => ({ ...m, h: heightOf(m, k.h) }))
  return resizeItem(items, id, [plan.reduce((s, m) => s + m.w, 0), k.d, Math.max(...pinned.map((m) => m.h))], room, pinned)
}

export const patchItem = (items: Item[], id: string, patch: Partial<Item>): Item[] =>
  items.map((i) => (i.id === id ? { ...i, ...patch } : i))

export const resizeRoom = (p: Project, width: number, length: number): Project => {
  const clamp = (v: number) => Math.round(Math.max(LIMITS.min, Math.min(LIMITS.max, v)))
  const w = clamp(width)
  const l = clamp(length)
  const dw = w - p.room.width
  const dl = l - p.room.length
  const midX = p.room.width / 2
  const midY = p.room.length / 2
  const shift = (items: Item[]) =>
    items.map((i) => ({ ...i, x: i.x > midX ? i.x + dw : i.x, y: i.y > midY ? i.y + dl : i.y })).map((i) => rehang(i, base))
  const base = { ...p.room, width: w, length: l }
  const follow = <T extends { wall: Wall; offset: number; width: number }>(o: T) => {
    const horizontal = o.wall === 'n' || o.wall === 's'
    const moved = horizontal ? (o.offset > midX ? dw : 0) : o.offset > midY ? dl : 0
    return clampOpening(base, { ...o, offset: o.offset + moved })
  }
  return {
    ...p,
    room: { ...base, door: follow(p.room.door), window: follow(p.room.window) },
    layouts: {
      a: { ...p.layouts.a, items: shift(p.layouts.a.items) },
      b: { ...p.layouts.b, items: shift(p.layouts.b.items) },
    },
  }
}

export const setHeights = (p: Project, patch: Partial<Heights>): Project => {
  const room: Room = { ...p.room, heights: clampHeights({ ...heightsOf(p.room), ...patch }) }
  const fit = (l: Layout): Layout => ({ ...l, items: l.items.map((i) => rehang(i, room)) })
  return { ...p, room, layouts: { a: fit(p.layouts.a), b: fit(p.layouts.b) } }
}

const KEY = 'cabe:projeto:v1'

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback

const savedSize = (kind: string, v: unknown): Pick<Item, 'size'> => {
  if (!Array.isArray(v) || v.length !== 3 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) return {}
  const size = fitSize(kind, v)
  return size ? { size } : {}
}

const savedPlan = (kind: string, v: unknown, size?: Size): Pick<Item, 'plan'> => {
  const k = kindOf(kind)
  if (!k.modules || !Array.isArray(v)) return {}
  const H = size?.[2] ?? k.h
  const part = (p: any): Section[] => (p && Object.hasOwn(FILLS, p.fill) ? [{ fill: p.fill, h: num(p.h, H), n: num(p.n, 1) }] : [])
  const list = v.filter((m) => m && Number.isFinite(m.w)).flatMap((m): Module[] => {
    
    const parts = Array.isArray(m.parts) ? m.parts.flatMap(part) : part({ fill: m.fill, h: H, n: m.n })
    return parts.length ? [{ w: m.w, ...(Number.isFinite(m.h) ? { h: m.h } : {}), parts }] : []
  })
  return list.length ? { plan: fitModules(list, size?.[0] ?? k.w, H, k.wall !== undefined) } : {}
}

const savedHeights = (v: any): Pick<Room, 'heights'> => {
  if (!v || typeof v !== 'object') return {}
  const h = HEIGHTS
  return { heights: clampHeights({ ceiling: num(v.ceiling, h.ceiling), door: num(v.door, h.door), sill: num(v.sill, h.sill), windowTop: num(v.windowTop, h.windowTop) }) }
}

export const revive = (raw: unknown): Project | null => {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, any>
  if (r.version !== 1 || !r.room || !r.layouts) return null
  const d = defaultRoom()
  const walls = ['n', 'e', 's', 'w'] as const
  const size = {
    width: Math.max(LIMITS.min, Math.min(LIMITS.max, num(r.room.width, d.width))),
    length: Math.max(LIMITS.min, Math.min(LIMITS.max, num(r.room.length, d.length))),
  }
  const base: Room = {
    ...size,
    door: {
      wall: pick(r.room.door?.wall, walls, d.door.wall), offset: num(r.room.door?.offset, d.door.offset),
      width: num(r.room.door?.width, 80), hinge: pick(r.room.door?.hinge, ['start', 'end'], 'start'),
      swing: pick(r.room.door?.swing, ['in', 'out'], 'in'),
    },
    window: {
      wall: pick(r.room.window?.wall, walls, d.window.wall), offset: num(r.room.window?.offset, d.window.offset),
      width: num(r.room.window?.width, d.window.width),
    },
    ...savedHeights(r.room.heights),
  }
  const layout = (l: any): Layout => ({
    floor: FINISHES.floor.some((f) => f.id === l?.floor) ? l.floor : 'piso-carvalho',
    paint: FINISHES.paint.some((f) => f.id === l?.paint) ? l.paint : 'branco-gelo',
    items: (Array.isArray(l?.items) ? l.items : [])
      .filter((i: any) => i && isKind(i.kind))
      .map((i: any): Item => ({
        id: typeof i.id === 'string' ? i.id : newId(), kind: i.kind,
        x: num(i.x, size.width / 2), y: num(i.y, size.length / 2), rot: normRot(num(i.rot, 0)),
        ...(i.flip ? { flip: true } : {}),
        ...savedSize(i.kind, i.size),
        ...savedPlan(i.kind, i.plan, savedSize(i.kind, i.size).size),
        ...(kindOf(i.kind).wall !== undefined && typeof i.up === 'number' && Number.isFinite(i.up) ? { up: i.up } : {}),
        finish: { ...initialFinish(kindOf(i.kind)), ...(i.finish && typeof i.finish === 'object' ? i.finish : {}) },
      }))
      .map((i: Item) => rehang(i, base)),
  })
  return {
    version: 1,
    ...(typeof r.id === 'string' && /^[a-z0-9]{4,40}$/.test(r.id) ? { id: r.id } : {}),
    name: typeof r.name === 'string' && r.name.trim() ? r.name.slice(0, 60) : 'Meu home office',
    room: { ...base, door: clampOpening(base, base.door), window: clampOpening(base, base.window) },
    active: r.active === 'b' ? 'b' : 'a',
    layouts: { a: layout(r.layouts.a), b: layout(r.layouts.b) },
    prices: Object.fromEntries(
      Object.entries(r.prices ?? {}).filter(([k, v]) => isKind(k.split('@')[0]) && typeof v === 'number' && v >= 0),
    ) as Record<string, number>,
    ...(typeof r.budget === 'number' && r.budget >= 1 && r.budget <= BUDGET.max ? { budget: Math.round(r.budget) } : {}),
  }
}

export const loadProject = (): Project | null => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? revive(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export const saveProject = (p: Project): boolean => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
