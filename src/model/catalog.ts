import { t } from '../i18n'
import type { FinishGroup } from './finishes'
import { fitModules, type Planned } from './planned'
import type { Item, Module, Size } from './types'
import { ARM, CATALOG, desk, deskL, PEDESTAL, pedestalDesk, planned, writingDesk } from './pieces'

export interface Slot {
  id: string
  label: string
  group: FinishGroup
  initial: string
  
  own?: boolean
}

export interface LocalSolid {
  x: number
  y: number
  w: number
  d: number
  r?: number
  z0: number
  z1: number
}

export interface Kind {
  id: string
  name: string
  category: string
  w: number
  d: number
  h: number
  price: number
  slots: Slot[]
  solids: LocalSolid[]
  
  outline?: [number, number][]
  round?: boolean
  
  flat?: boolean
  
  tabletop?: boolean
  
  surface?: number
  
  wall?: number
  
  ceiling?: boolean
  
  drape?: boolean
  
  point?: Point
  flippable?: boolean
  
  seat?: { x: number; y: number }
  
  modules?: Module[]
  
  front: number
  
  range: { w: Range; d: Range; h: Range }
}
type Range = [number, number]
export type Point = 'tomada' | 'interruptor' | 'rede' | 'luz'

export { ARM, CATALOG, PEDESTAL }

const byId = new Map(CATALOG.map((k) => [k.id, k]))

export const kindOf = (id: string): Kind => {
  const k = byId.get(id)
  if (!k) throw new Error(`Móvel desconhecido: ${id}`)
  return k
}

const scaled = (k: Kind, [w, d, h]: Size): LocalSolid[] => {
  const [sx, sy, sz] = [w / k.w, d / k.d, h / k.h]
  return k.solids.map((s) => ({
    x: s.x * sx, y: s.y * sy, w: s.w * sx, d: s.d * sy, z0: s.z0 * sz, z1: s.z1 * sz,
    ...(s.r ? { r: s.r * Math.max(sx, sy) } : {}),
  }))
}

const reshape = (k: Kind, size: Size, plan?: Module[]): Kind => {
  const [w, d, h] = size
  if (k.modules) return { ...k, w, d, h, ...planned({ w, d, h, hung: k.wall !== undefined, modules: fitModules(plan ?? k.modules, w, h, k.wall !== undefined) }) }
  const base: Kind = { ...k, w, d, h, ...(k.surface ? { surface: h } : {}), solids: scaled(k, size) }
  
  if (k.id === 'mesa-120' || k.id === 'mesa-160') return { ...base, name: `Mesa ${w}`, solids: desk(w, d, h) }
  if (k.id === 'mesa-l') return { ...base, ...deskL(w, d, h) }
  if (k.id === 'escrivaninha') return { ...base, solids: writingDesk(w, d, h) }
  if (k.id === 'escrivaninha-gavetas') return { ...base, ...pedestalDesk(w, d, h) }
  if (k.id === 'tapete') return { ...base, name: `Tapete ${w} × ${d}` }
  return base
}

export const fitSize = (kind: string, size: readonly number[]): Size | undefined => {
  const k = kindOf(kind)
  const lim = ([lo, hi]: Range, v: number) => Math.round(Math.max(lo, Math.min(hi, v)))
  const w = lim(k.range.w, size[0])
  const d = k.round ? w : lim(k.range.d, size[1])
  const h = lim(k.range.h, size[2])
  return w === k.w && d === k.d && h === k.h ? undefined : [w, d, h]
}

export type Piece = Pick<Item, 'kind' | 'size' | 'plan'>

export const shapeKey = ({ kind, size, plan }: Piece) =>
  kind + (size || plan ? `@${size?.join('x') ?? ''}` : '') + (plan ? `@${plan.map((m) => `${m.w}${m.h ? `^${m.h}` : ''}:${m.parts.map((p) => `${p.fill}${p.h}.${p.n}`).join('/')}`).join('-')}` : '')

export const plannedOf = (k: Kind): Planned | undefined =>
  k.modules && { modules: k.modules, w: k.w, d: k.d, h: k.h, hung: k.wall !== undefined }

const shapes = new Map<string, Kind>()

export const shapeOf = ({ kind, size, plan }: Piece): Kind => {
  if (!size && !plan) return kindOf(kind)
  const key = shapeKey({ kind, size, plan })
  let k = shapes.get(key)
  if (!k) {
    const base = kindOf(kind)
    shapes.set(key, (k = reshape(base, size ?? [base.w, base.d, base.h], plan)))
  }
  return k
}

export const overhead = (k: Kind) => k.wall !== undefined && k.d >= 10

export const isDesk = (k: Kind) => (k.category === 'Mesas' && k.front > 0) || (!!k.modules && !!k.seat)

export const roams = (id: string) => id === 'cadeira' || id === 'cadeira-visita' || id === 'cadeira-gamer'

export const isKind = (id: string) => byId.has(id)

export const initialFinish = (k: Kind): Record<string, string> =>
  Object.fromEntries(k.slots.map((s) => [s.id, s.initial]))

export const POINT_CODE: Record<Point, string> = { tomada: 'T', interruptor: 'I', rede: 'R', luz: 'L' }

export const isPoint = (kind: string) => !!kindOf(kind).point

export const furnitureOf = <T extends Pick<Item, 'kind'>>(items: T[]): T[] => items.filter((i) => !isPoint(i.kind))

export const pointCenter = (k: Kind, base = k.wall ?? 0) => Math.round(base + k.h / 2)

export const dims = (k: Kind) =>
  k.ceiling ? t('dims.ceiling') : k.point ? t('dims.center', { n: pointCenter(k) }) : k.flat ? `${k.w} × ${k.d} cm` : k.category === 'Quadros' || k.drape ? `${k.w} × ${k.h} cm` : `${k.w} × ${k.d} × ${k.h} cm`
