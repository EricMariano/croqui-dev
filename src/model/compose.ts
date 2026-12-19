import { CATALOG, kindOf, type Kind } from './catalog'
import { FINISHES } from './finishes'
import { addItem, blankProject, emptyLayout } from './project'
import { CEILING, clampHeights, clampOpening, findIssues, HEIGHTS, LIMITS, wallLength } from './rules'
import type { Layout, Project, Room, Wall } from './types'

export const COMPOSE = { minText: 12, maxText: 800, maxPieces: 30 }

const KIND_IDS = CATALOG.map((k) => k.id)
const FLOORS = FINISHES.floor.map((f) => f.id)
const PAINTS = FINISHES.paint.map((f) => f.id)
const WALLS: Wall[] = ['n', 'e', 's', 'w']

export interface Plan {
  name: string
  room: { width: number; length: number; ceiling: number; door: Wall; window: Wall }
  pieces: string[]
  floor: string
  paint: string
  
  note: string
}

const line = (k: Kind) => {
  const where = k.point ? 'ponto elétrico' : k.ceiling ? 'no teto' : k.wall !== undefined ? 'na parede' : k.tabletop ? 'em cima da mesa' : 'no chão'
  return `${k.id}: ${k.name} (${k.category}, ${k.w}×${k.d}×${k.h} cm, ${where}${k.price ? `, R$ ${k.price}` : ''})`
}

export const composeSystem = () => `Você monta home offices no Croqui, um planejador 3D brasileiro.
A pessoa descreve o cômodo, o trabalho e o que quer. Responda só com o JSON pedido.

Paredes: n é a do fundo, e a da direita, s a da frente, w a da esquerda, para quem olha do meio da parede s.
Medidas em centímetros. Largura é a parede n (de ${LIMITS.min} a ${LIMITS.max}); comprimento é a parede e (de ${LIMITS.min} a ${LIMITS.max}); teto de ${CEILING.min} a ${CEILING.max}, ${HEIGHTS.ceiling} se a pessoa não disser.
Porta e janela não podem ficar na mesma parede. Sem informação, porta na s e janela na w.

Escolha as peças só desta lista, pelo id, na ordem de importância. O app posiciona cada uma sozinho, então mesa e cadeira vêm primeiro, depois o que vai em cima da mesa (monitor, notebook...), depois armazenamento, luz, decoração e, por fim, tomadas, rede e interruptor.
"pieces" nunca vem vazia: tem pelo menos uma mesa e uma cadeira, e toda peça citada em "note" está nela.
Repita o id para ter mais de uma unidade (dois monitores = "monitor" duas vezes). No máximo ${COMPOSE.maxPieces} peças. Não exagere em cômodo pequeno: uma área livre para circular vale mais que um móvel a mais.
Respeite orçamento, cores e estilo quando a pessoa disser.

${CATALOG.map(line).join('\n')}

Piso: ${FLOORS.join(', ')}. Parede: ${PAINTS.join(', ')}.
"name": nome curto do projeto. "note": até duas frases em português, explicando as escolhas principais, sem promessas.`

export const composeUser = (text: string, keep: Room | null) =>
  keep
    ? `${text.trim()}\n\nMantenha o cômodo atual: ${keep.width} × ${keep.length} cm, porta na parede ${keep.door.wall}, janela na parede ${keep.window.wall}, teto de ${(keep.heights ?? HEIGHTS).ceiling} cm.`
    : text.trim()

export const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'room', 'pieces', 'floor', 'paint', 'note'],
  properties: {
    name: { type: 'string' },
    room: {
      type: 'object',
      additionalProperties: false,
      required: ['width', 'length', 'ceiling', 'door', 'window'],
      properties: {
        width: { type: 'integer' }, length: { type: 'integer' }, ceiling: { type: 'integer' },
        door: { type: 'string', enum: WALLS }, window: { type: 'string', enum: WALLS },
      },
    },
    pieces: { type: 'array', minItems: 1, items: { type: 'string', enum: KIND_IDS } },
    floor: { type: 'string', enum: FLOORS },
    paint: { type: 'string', enum: PAINTS },
    note: { type: 'string' },
  },
} as const

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.max(min, Math.min(max, v))) : fallback
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback)
const words = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

export const revivePlan = (raw: unknown): Plan | null => {
  let r = raw
  if (typeof r === 'string') {
    const json = r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1)
    try {
      r = JSON.parse(json)
    } catch {
      return null
    }
  }
  if (!r || typeof r !== 'object') return null
  const o = r as Record<string, any>
  const room = o.room && typeof o.room === 'object' ? o.room : {}
  const door = oneOf<Wall>(room.door, WALLS, 's')
  let window = oneOf<Wall>(room.window, WALLS, door === 'w' ? 'e' : 'w')
  if (window === door) window = WALLS[(WALLS.indexOf(door) + 1) % 4]
  const pieces = (Array.isArray(o.pieces) ? o.pieces : []).filter((p: unknown): p is string => typeof p === 'string' && KIND_IDS.includes(p)).slice(0, COMPOSE.maxPieces)
  if (!pieces.length) return null
  return {
    name: words(o.name, 60) || 'Projeto montado pela IA',
    room: {
      width: clamp(room.width, LIMITS.min, LIMITS.max, 320),
      length: clamp(room.length, LIMITS.min, LIMITS.max, 280),
      ceiling: clamp(room.ceiling, CEILING.min, CEILING.max, HEIGHTS.ceiling),
      door, window,
    },
    pieces,
    floor: oneOf(o.floor, FLOORS, 'piso-carvalho'),
    paint: oneOf(o.paint, PAINTS, 'branco-gelo'),
    note: words(o.note, 280),
  }
}

export const roomOf = (p: Plan['room']): Room => {
  const base = { width: p.width, length: p.length } as Room
  const along = (wall: Wall) => wallLength(base, wall)
  const doorWidth = 80
  const door = clampOpening(base, { wall: p.door, offset: along(p.door) - doorWidth / 2 - 10, width: doorWidth, hinge: 'end' as const, swing: 'in' as const })
  const window = clampOpening(base, { wall: p.window, offset: along(p.window) / 2, width: Math.min(140, along(p.window) - 60) })
  const heights = p.ceiling === HEIGHTS.ceiling ? undefined : clampHeights({ ...HEIGHTS, ceiling: p.ceiling })
  return { ...base, door, window, ...(heights ? { heights } : {}) }
}

export const buildFromPlan = (plan: Plan, keep: Room | null = null): { project: Project; missed: string[] } => {
  const room = keep ?? roomOf(plan.room)
  let layout: Layout = { ...emptyLayout(), floor: plan.floor, paint: plan.paint }
  const missed: string[] = []
  for (const kind of plan.pieces) {
    const next = addItem(layout, room, kind)
    if (next.fits) layout = next.layout
    else missed.push(kindOf(kind).name)
  }
  
  const bad = new Set(findIssues(room, layout.items).filter((i) => !i.soft).flatMap((i) => i.items))
  for (const item of layout.items) if (bad.has(item.id)) missed.push(kindOf(item.kind).name)
  layout = { ...layout, items: layout.items.filter((i) => !bad.has(i.id)) }
  return { project: { ...blankProject(), name: plan.name, room, layouts: { a: layout, b: emptyLayout() } }, missed }
}
