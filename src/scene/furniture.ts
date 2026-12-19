import { Group, Mesh } from 'three'
import { kindOf, plannedOf, shapeOf, type Kind, type Piece } from '../model/catalog'
import { BOARD, facade } from '../model/planned'
import type { Item } from '../model/types'
import { desk, deskL, pedestal, tableRound, tableSide, writing } from './furniture/desks'
import { armchair, chair, chairFixed, gamer, pouf, poufChest, sofa, stool } from './furniture/seating'
import {
  cubbies, drawers, fileCabinet, ladder, niche, pegboard, pedestalRoll, plannedUnit,
  shelfLow, shelfTall, shelfWall, sideboard, vitrine,
} from './furniture/storage'
import { cabinet, rugFlat } from './furniture/helpers'
import { arcLamp, lampDesk, lampFloor, mushroom, pendant, ringLight, sconce, track } from './furniture/lighting'
import { cactus, fern, fiddle, monstera, palm, plantSmall, sword, vaseTall, zz } from './furniture/plants'
import {
  airCon, coffee, fanDesk, fanFloor, keyboard, laptopStand, monitor, monitorArm, notebook, printer, speakers, headsetStand,
} from './furniture/electronics'
import { corkBoard, curtain, picture, rollerBlind, rugRect, rugRound, rugSisal, trio, roundMirror, venetian, whiteboard } from './furniture/decor'
import { ceilingLight, lightSwitch, network, socket } from './furniture/electrical'
import { books, laptop, mug, PROPS, vase } from './furniture/props'
import { Parts, rng, type Dim, type Finish } from './furniture/parts'

const BUILD: Record<string, (f: Finish, p: Parts, size: Dim, k: Kind) => void> = {
  'mesa-120': desk,
  'mesa-160': desk,
  'mesa-l': deskL,
  cadeira: chair,
  'estante-alta': shelfTall,
  'estante-baixa': shelfLow,
  gaveteiro: drawers,
  'luminaria-piso': lampFloor,
  'luminaria-mesa': lampDesk,
  tapete: rugRect,
  'tapete-redondo': rugRound,
  escrivaninha: writing,
  'escrivaninha-gavetas': pedestal,
  'planta-piso': monstera,
  'planta-espada': sword,
  'planta-mesa': plantSmall,
  vaso: vaseTall,
  quadro: picture,
  'quadro-largo': picture,
  'ar-condicionado': airCon,
  'ventilador-coluna': fanFloor,
  'ventilador-mesa': fanDesk,
  notebook,
  monitor,
  cafeteira: coffee,
  planejado: plannedUnit,
  'planejado-aereo': plannedUnit,
  'mesa-redonda': tableRound,
  'mesa-apoio': tableSide,
  'cadeira-visita': chairFixed,
  poltrona: armchair,
  prateleira: shelfWall,
  'armario-alto': cabinet(0.06, (body) => Math.min(body / 2, 0.95)),
  'armario-baixo': cabinet(0.06, (body) => body - 0.14),
  'armario-aereo': cabinet(0, () => 0.1),
  arquivo: fileCabinet,
  'quadro-branco': whiteboard,
  impressora: printer,
  'braco-monitor': monitorArm,
  'suporte-notebook': laptopStand,
  'teclado-mouse': keyboard,
  'caixas-som': speakers,
  'suporte-headset': headsetStand,
  'ring-light': ringLight,
  tomada: socket,
  interruptor: lightSwitch,
  rede: network,
  'ponto-luz': ceilingLight,
  'cadeira-gamer': gamer,
  puff: pouf,
  'puff-bau': poufChest,
  banqueta: stool,
  'sofa-2l': sofa,
  pegboard,
  nicho: niche,
  'estante-nichos': cubbies,
  'estante-escada': ladder,
  'gaveteiro-volante': pedestalRoll,
  aparador: sideboard,
  'armario-vitrine': vitrine,
  'luminaria-arco': arcLamp,
  pendente: pendant,
  'trilho-spots': track,
  arandela: sconce,
  'luminaria-cogumelo': mushroom,
  'tapete-felpudo': rugFlat('felpudo', false),
  'tapete-geometrico': rugFlat('losangos', true),
  'tapete-sisal': rugSisal,
  passadeira: rugFlat('listras', true),
  'planta-ficus': fiddle,
  'planta-palmeira': palm,
  'planta-zamioculca': zz,
  samambaia: fern,
  cacto: cactus,
  poster: picture,
  'trio-quadros': trio,
  espelho: roundMirror,
  cortica: corkBoard,
  cortina: curtain(false),
  'cortina-voil': curtain(true),
  'persiana-rolo': rollerBlind,
  'persiana-horizontal': venetian,
}

const EXACT = new Set(['mesa-120', 'mesa-160', 'mesa-l', 'estante-alta', 'estante-baixa', 'tapete', 'escrivaninha', 'escrivaninha-gavetas', 'quadro', 'quadro-largo', 'prateleira', 'armario-alto', 'armario-baixo', 'armario-aereo', 'arquivo', 'quadro-branco', 'planejado', 'planejado-aereo',
  'pegboard', 'nicho', 'estante-nichos', 'trilho-spots', 'tapete-felpudo', 'tapete-geometrico', 'tapete-sisal', 'passadeira',
  'poster', 'trio-quadros', 'cortica', 'cortina', 'cortina-voil', 'persiana-rolo', 'persiana-horizontal'])
const meters = (k: Kind): Dim => ({ w: k.w / 100, d: k.d / 100, h: k.h / 100 })
const stretch = (g: Group, k: Kind) => {
  const base = kindOf(k.id)
  g.scale.set(k.w / base.w, k.h / base.h, k.d / base.d)
  return g
}

export const deskSetAt = (item: Piece): [number, number] | undefined => {
  const k = shapeOf(item)
  const { w, d } = meters(k)
  if (item.kind === 'estante-baixa') return [(0.4 * w) / (kindOf(k.id).w / 100), 0]
  if (item.kind === 'escrivaninha' || item.kind === 'escrivaninha-gavetas') return [(k.seat?.x ?? 0) / 100, d / 2 - 0.2]
  if (item.kind === 'mesa-l') return [(0.3 * w) / 1.6, 0.37 - d / 2]
  if (k.modules) return k.seat && [k.seat.x / 100, d / 2 - 0.24]
  if (item.kind === 'mesa-120' || item.kind === 'mesa-160') return [0, d / 2 - (item.kind === 'mesa-120' ? 0.24 : 0.295)]
}

export const buildModel = (item: Piece & Pick<Item, 'finish'>): Group => {
  const p = new Parts()
  const k = shapeOf(item)
  BUILD[k.id](item.finish, p, meters(k), k)
  const g = p.build(!k.flat)
  return EXACT.has(k.id) ? g : stretch(g, k)
}

export const buildProps = (item: Piece & Pick<Item, 'id'>): Group | null => {
  const p = new Parts()
  const k = shapeOf(item)
  if (PROPS[k.id]) {
    PROPS[k.id](p, rng([...item.id].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 7)))
    const g = stretch(p.build(), k)
    if (k.id === 'estante-baixa') {
      const q = new Parts()
      vase(q, 0.4, 0.82, 0, 1.25, '#8f4a37')
      g.add(onTop(q.build()))
    }
    return g
  }
  if (k.id === 'prateleira') {
    const r = rng([...item.id].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 7))
    const { w, h } = meters(k)
    books(p, -w / 2 + 0.05, -w / 2 + 0.05 + w * 0.42, h, 0, r, 0.22)
    vase(p, w / 2 - 0.13, h, 0, 0.85, '#d8d0c4')
    return p.build()
  }
  if (k.id === 'nicho') {
    const r = rng([...item.id].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 7))
    const { w, d, h } = meters(k)
    const t = Math.min(0.018, w / 6, h / 6)
    if (h - 2 * t < 0.12 || w < 0.18) return null
    books(p, -w / 2 + t + 0.01, -w / 2 + t + 0.01 + (w - 2 * t) * 0.5, t, Math.min(0, d / 2 - 0.09), r, Math.min(0.27, h - 2 * t - 0.02))
    vase(p, w / 4, t, 0, Math.min(0.85, (h - 2 * t - 0.02) / 0.21), '#d8d0c4')
    return p.build()
  }
  const it = plannedOf(k)
  const shown = new Group()
  if (it) {
    const { W, bays } = facade(it)
    const r = rng([...item.id].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 7))
    const q = new Parts()
    let any = false
    for (const b of bays) for (const c of b.cells.filter((c) => c.fill === 'aberto' || c.fill === 'nicho')) {
      const floors = [c.b0, ...c.shelves.map((z) => z + BOARD)]
      const gap = ((c.shelves[0] ?? c.b1) - c.b0) / 1000
      if (gap < 0.16) continue
      const [x0, x1] = [(b.in0 - W / 2) / 1000, (b.in1 - W / 2) / 1000]
      floors.forEach((z, i) => books(q, x0 + 0.01, x0 + 0.01 + (x1 - x0 - 0.02) * (i % 2 ? 0.45 : 0.75), z / 1000, 0, r, Math.min(0.27, gap - 0.02)))
      any = true
    }
    if (any) shown.add(q.build())
  }
  const at = deskSetAt(item)
  if (!at) return shown.children.length ? shown : null
  laptop(p)
  mug(p, 0.25, 0.02)
  const g = p.build()
  g.position.set(at[0], k.h / 100, at[1])
  return shown.add(onTop(g))
}

const onTop = (g: Group) => {
  g.name = 'tampo'
  return g
}

export const disposeModel = (g: Group) => g.traverse((o) => (o as Mesh).geometry?.dispose())
