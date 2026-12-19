import { BOARD, estimate, facade, fitModules, type Planned } from './planned'
import type { Fill, Module } from './types'
import type { Kind, LocalSolid, Point, Slot } from './catalog'

const wood = (id: string, label: string, initial = 'carvalho'): Slot => ({ id, label, group: 'wood', initial })
const metal = (id: string, label: string, initial = 'preto'): Slot => ({ id, label, group: 'metal', initial })
const casing = (initial = 'preto'): Slot => ({ ...metal('corpo', 'Corpo', initial), own: true })
const ceramic = (id: string, label: string, initial = 'barro'): Slot => ({ id, label, group: 'ceramic', initial })
const fabric = (id: string, label: string, initial = 'linho'): Slot => ({ id, label, group: 'fabric', initial })
const tube = (r: number, z0: number, z1: number, x = 0, y = 0): LocalSolid => ({ x, y, w: r * 2, d: r * 2, r, z0, z1 })
const box = (x: number, y: number, w: number, d: number, z0: number, z1: number): LocalSolid => ({ x, y, w, d, z0, z1 })

const PLATE = { w: 8, d: 1, h: 12 }
const socket = (id: Point, name: string, center: number): Kind => ({
  id, name, category: 'Elétrica', ...PLATE, price: 0, point: id,
  slots: [casing('branco')], solids: [box(0, 0, PLATE.w, PLATE.d, 0, PLATE.h)], wall: center - PLATE.h / 2, front: 0,
  range: { w: [PLATE.w, PLATE.w], d: [PLATE.d, PLATE.d], h: [PLATE.h, PLATE.h] },
})

export const desk = (w: number, d: number, h = 74): LocalSolid[] => [
  box(0, 0, w, d, h - 4, h),
  box(-w / 2 + 5, 0, 5, d - 6, 0, h - 4),
  box(w / 2 - 5, 0, 5, d - 6, 0, h - 4),
]

export const ARM = 60
export const deskL = (w: number, d: number, h = 74): Pick<Kind, 'solids' | 'outline' | 'seat'> => {
  const [x, y] = [w / 2, d / 2]
  return {
    solids: [
      box(0, ARM / 2 - y, w, ARM, h - 4, h), box(ARM / 2 - x, ARM / 2, ARM, d - ARM, h - 4, h),
      box(x - 5, ARM / 2 - y, 5, 54, 0, h - 4), box(ARM / 2 - x, y - 5, 54, 5, 0, h - 4), box(5 - x, ARM / 2 - y, 5, 54, 0, h - 4),
    ],
    outline: [[-x, -y], [x, -y], [x, ARM - y], [ARM - x, ARM - y], [ARM - x, y], [-x, y]],
    seat: { x: ARM / 2 + 2, y: ARM - y },
  }
}

export const writingDesk = (w: number, d: number, h: number): LocalSolid[] => {
  const [x, y] = [w / 2 - 4, d / 2 - 4]
  return [box(0, 0, w, d, h - 9, h), ...[[-x, -y], [x, -y], [-x, y], [x, y]].map(([a, b]) => box(a, b, 5, 5, 0, h - 9))]
}

export const PEDESTAL = 38
export const pedestalDesk = (w: number, d: number, h: number): Pick<Kind, 'solids' | 'seat'> => ({
  solids: [box(0, 0, w, d, h - 4, h), box(w / 2 - PEDESTAL / 2, 0, PEDESTAL, d - 2, 0, h - 4), box(-w / 2 + 1.5, 0, 3, d - 2, 0, h - 4)],
  seat: { x: (3 - PEDESTAL) / 2, y: d / 2 },
})

const BENCH = 110
export const planned = (p: Planned): Pick<Kind, 'solids' | 'surface' | 'seat' | 'modules' | 'price'> => {
  const { w, d, h, hung } = p
  const left = -w / 2
  const f = facade(p)
  const solids: LocalSolid[] = []
  const open = (i: number) => !!f.bays[i]?.cells.some((c) => c.fill === 'vao')
  f.bays.forEach((b, i) => {
    const [cx, bw, top] = [left + (b.x0 + b.x1) / 20, (b.x1 - b.x0) / 10, b.H / 10]
    solids.push(box(cx, 0, bw, d, top - 2, top))
    b.cells.forEach((c, k) => { if (c.fill !== 'vao') solids.push(box(cx, 0, bw, d, k ? c.z0 / 10 : 0, Math.min(top - 2, c.z1 / 10))) })
    
    if (open(i) || open(i - 1)) solids.push(box(left + (f.uprights[i].x + BOARD / 2) / 10, 0, BOARD / 10, d, 0, f.uprights[i].z1 / 10))
  })
  if (open(f.bays.length - 1)) { const u = f.uprights[f.bays.length]; solids.push(box(left + (u.x + BOARD / 2) / 10, 0, BOARD / 10, d, 0, u.z1 / 10)) }
  
  const desk = f.bays.filter((b) => b.cells[0].fill === 'vao' && b.cells[0].z1 >= 600).sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0))[0]
  const level = desk ? desk.H / 10 : f.bays.every((b) => b.H === f.H) ? h : undefined
  const bench = !hung && level !== undefined && level <= BENCH
  return {
    solids, modules: p.modules, price: estimate(p),
    surface: bench ? level : undefined,
    seat: bench && desk ? { x: left + (desk.x0 + desk.x1) / 20, y: d / 2 } : undefined,
  }
}

const single = (w: number, fill: Fill, n: number): Module => ({ w, parts: [{ fill, h: 0, n }] })
const nicho: Slot = { id: 'nicho', label: 'Fundo do nicho', group: 'paint', initial: 'argila' }

export const CATALOG: Kind[] = [
  {
    id: 'mesa-120', name: 'Mesa 120', category: 'Mesas', w: 120, d: 60, h: 74, price: 890,
    slots: [wood('tampo', 'Tampo'), metal('pes', 'Pés')],
    solids: desk(120, 60), surface: 74, front: 75,
    range: { w: [70, 260], d: [40, 120], h: [60, 120] },
  },
  {
    id: 'mesa-160', name: 'Mesa 160', category: 'Mesas', w: 160, d: 75, h: 74, price: 1390,
    slots: [wood('tampo', 'Tampo', 'freijo'), metal('pes', 'Pés')],
    solids: desk(160, 75), surface: 74, front: 75,
    range: { w: [70, 260], d: [40, 120], h: [60, 120] },
  },
  {
    id: 'mesa-l', name: 'Mesa em L', category: 'Mesas', w: 160, d: 140, h: 74, price: 1890,
    slots: [wood('tampo', 'Tampo', 'nogueira'), metal('pes', 'Pés')],
    ...deskL(160, 140),
    surface: 74, flippable: true, front: 60,
    range: { w: [110, 260], d: [110, 260], h: [60, 120] },
  },
  {
    id: 'escrivaninha', name: 'Escrivaninha', category: 'Mesas', w: 100, d: 50, h: 76, price: 690,
    slots: [wood('corpo', 'Madeira'), metal('puxador', 'Puxador', 'latao')],
    solids: writingDesk(100, 50, 76), surface: 76, front: 70,
    range: { w: [70, 180], d: [40, 80], h: [70, 90] },
  },
  {
    id: 'escrivaninha-gavetas', name: 'Escrivaninha com gavetas', category: 'Mesas', w: 120, d: 55, h: 76, price: 980,
    slots: [wood('corpo', 'Madeira', 'nogueira'), metal('puxador', 'Puxadores', 'latao')],
    ...pedestalDesk(120, 55, 76), surface: 76, flippable: true, front: 70,
    range: { w: [105, 200], d: [45, 80], h: [70, 90] },
  },  {
    id: 'mesa-redonda', name: 'Mesa redonda', category: 'Mesas', w: 90, d: 90, h: 75, price: 790,
    slots: [wood('tampo', 'Tampo', 'laca'), metal('pes', 'Pé')],
    solids: [tube(45, 71, 75), tube(4, 3, 71), tube(24, 0, 3)], round: true, surface: 75, front: 60,
    range: { w: [60, 150], d: [60, 150], h: [60, 110] },
  },
  {
    id: 'mesa-apoio', name: 'Mesa de apoio', category: 'Mesas', w: 45, d: 45, h: 50, price: 290,
    slots: [wood('tampo', 'Tampo', 'nogueira'), metal('pes', 'Pés')],
    solids: [tube(22.5, 0, 50)], round: true, surface: 50, front: 0,
    range: { w: [25, 80], d: [25, 80], h: [30, 70] },
  },

  {
    id: 'planejado', name: 'Móvel planejado', category: 'Planejados', w: 180, d: 55, h: 75,
    slots: [wood('corpo', 'Corpo e tampo', 'laca'), wood('frentes', 'Frentes', 'freijo'), metal('puxador', 'Puxadores'), nicho],
    ...planned({ w: 180, d: 55, h: 75, hung: false, modules: fitModules([single(45, 'gavetas', 3), single(90, 'vao', 0), single(45, 'portas', 1)], 180, 75, false) }),
    front: 75,
    range: { w: [8, 700], d: [15, 120], h: [20, 275] },
  },
  {
    id: 'planejado-aereo', name: 'Planejado aéreo', category: 'Planejados', w: 180, d: 30, h: 40, wall: 150,
    slots: [wood('corpo', 'Corpo', 'laca'), wood('frentes', 'Frentes', 'freijo'), metal('puxador', 'Puxadores'), nicho],
    ...planned({ w: 180, d: 30, h: 40, hung: true, modules: fitModules([single(60, 'portas', 0), single(60, 'aberto', 1), single(60, 'portas', 0)], 180, 40, true) }),
    front: 0,
    range: { w: [8, 700], d: [15, 120], h: [15, 275] },
  },
  {
    id: 'cadeira', name: 'Cadeira de trabalho', category: 'Cadeiras', w: 62, d: 62, h: 98, price: 980,
    slots: [fabric('estofado', 'Estofado', 'indigo'), metal('base', 'Base')],
    solids: [
      { x: 0, y: 0, w: 60, d: 60, r: 30, z0: 0, z1: 12 },
      box(0, 1, 60, 50, 12, 66), box(0, -24, 48, 12, 50, 98),
    ],
    front: 20,
    range: { w: [45, 85], d: [45, 85], h: [75, 140] },
  },  {
    id: 'cadeira-visita', name: 'Cadeira fixa', category: 'Cadeiras', w: 48, d: 54, h: 82, price: 380,
    slots: [fabric('estofado', 'Estofado', 'grafite'), metal('base', 'Pés')],
    solids: [box(0, 2, 48, 50, 0, 47), box(0, -23, 46, 8, 47, 82)], front: 30,
    range: { w: [38, 70], d: [40, 70], h: [70, 110] },
  },
  {
    id: 'poltrona', name: 'Poltrona', category: 'Cadeiras', w: 76, d: 78, h: 82, price: 1290,
    slots: [fabric('estofado', 'Estofado', 'oliva'), wood('pes', 'Pés', 'nogueira')],
    solids: [box(0, 0, 76, 78, 0, 45), box(0, -28, 76, 22, 45, 82), box(-32, 4, 12, 66, 45, 60), box(32, 4, 12, 66, 45, 60)], front: 45,
    range: { w: [55, 120], d: [60, 110], h: [65, 120] },
  },
  {
    id: 'cadeira-gamer', name: 'Cadeira gamer', category: 'Cadeiras', w: 66, d: 66, h: 132, price: 1190,
    slots: [fabric('estofado', 'Estofado', 'grafite'), metal('base', 'Base')],
    solids: [tube(33, 0, 12), box(0, 1, 60, 52, 12, 58), box(0, -26, 56, 14, 50, 132)],
    front: 20,
    range: { w: [55, 85], d: [55, 85], h: [110, 150] },
  },
  {
    id: 'puff', name: 'Puff redondo', category: 'Cadeiras', w: 45, d: 45, h: 42, price: 220,
    slots: [fabric('estofado', 'Tecido', 'mostarda')],
    solids: [tube(22.5, 0, 42)], round: true, front: 0,
    range: { w: [30, 80], d: [30, 80], h: [25, 60] },
  },
  {
    id: 'puff-bau', name: 'Puff baú', category: 'Cadeiras', w: 70, d: 40, h: 42, price: 340,
    slots: [fabric('estofado', 'Tecido', 'grafite'), wood('pes', 'Pés', 'nogueira')],
    solids: [box(0, 0, 70, 40, 0, 42)], front: 0,
    range: { w: [35, 140], d: [30, 60], h: [30, 55] },
  },
  {
    id: 'banqueta', name: 'Banqueta', category: 'Cadeiras', w: 36, d: 36, h: 65, price: 260,
    slots: [wood('assento', 'Assento', 'freijo'), metal('pes', 'Pés')],
    solids: [tube(18, 0, 65)], round: true, front: 0,
    range: { w: [28, 50], d: [28, 50], h: [45, 80] },
  },
  {
    id: 'sofa-2l', name: 'Sofá de dois lugares', category: 'Cadeiras', w: 150, d: 85, h: 82, price: 2490,
    slots: [fabric('estofado', 'Estofado', 'linho'), wood('pes', 'Pés', 'nogueira')],
    solids: [box(0, 0, 150, 85, 0, 45), box(0, -31, 150, 23, 45, 82), box(-68, 4, 14, 77, 45, 62), box(68, 4, 14, 77, 45, 62)], front: 50,
    range: { w: [120, 240], d: [70, 110], h: [65, 110] },
  },

  {
    id: 'estante-alta', name: 'Estante aberta', category: 'Estantes', w: 80, d: 32, h: 182, price: 760,
    slots: [wood('prateleiras', 'Prateleiras'), metal('estrutura', 'Estrutura')],
    solids: [box(0, 0, 80, 32, 0, 182)], front: 55,
    range: { w: [40, 200], d: [20, 60], h: [90, 250] },
  },
  {
    id: 'estante-baixa', name: 'Estante baixa', category: 'Estantes', w: 120, d: 36, h: 82, price: 690,
    slots: [wood('corpo', 'Corpo')],
    solids: [box(0, 0, 120, 36, 0, 82)], surface: 82, front: 55,
    range: { w: [60, 260], d: [20, 60], h: [45, 130] },
  },  {
    id: 'prateleira', name: 'Prateleira de parede', category: 'Estantes', w: 80, d: 22, h: 4, price: 120,
    slots: [wood('tabua', 'Madeira')],
    solids: [box(0, 0, 80, 22, 0, 4)], wall: 140, front: 0,
    range: { w: [25, 240], d: [10, 45], h: [2, 8] },
  },
  {
    id: 'pegboard', name: 'Pegboard', category: 'Estantes', w: 80, d: 12, h: 60, price: 180,
    slots: [wood('painel', 'Painel', 'laca'), metal('ganchos', 'Ganchos')],
    solids: [box(0, 0, 80, 12, 0, 60)], wall: 110, front: 0,
    range: { w: [30, 200], d: [4, 25], h: [30, 150] },
  },
  {
    id: 'nicho', name: 'Nicho de parede', category: 'Estantes', w: 40, d: 22, h: 40, price: 110,
    slots: [wood('corpo', 'Madeira', 'freijo')],
    solids: [box(0, 0, 40, 22, 0, 40)], wall: 150, front: 0,
    range: { w: [20, 120], d: [12, 40], h: [20, 80] },
  },
  {
    id: 'estante-nichos', name: 'Estante de nichos', category: 'Estantes', w: 77, d: 39, h: 147, price: 590,
    slots: [wood('corpo', 'Corpo', 'laca')],
    solids: [box(0, 0, 77, 39, 0, 147)], front: 55,
    range: { w: [40, 200], d: [25, 50], h: [40, 220] },
  },
  {
    id: 'estante-escada', name: 'Estante escada', category: 'Estantes', w: 60, d: 40, h: 180, price: 380,
    slots: [wood('corpo', 'Madeira')],
    solids: [box(0, 0, 60, 40, 0, 180)], front: 45,
    range: { w: [40, 100], d: [30, 55], h: [120, 220] },
  },
  {
    id: 'armario-alto', name: 'Armário alto', category: 'Armários', w: 80, d: 42, h: 180, price: 1190,
    slots: [wood('corpo', 'Corpo'), metal('puxador', 'Puxadores')],
    solids: [box(0, 0, 80, 42, 0, 180)], front: 70,
    range: { w: [40, 300], d: [25, 70], h: [100, 300] },
  },
  {
    id: 'armario-baixo', name: 'Armário baixo', category: 'Armários', w: 120, d: 42, h: 75, price: 890,
    slots: [wood('corpo', 'Corpo', 'freijo'), metal('puxador', 'Puxadores')],
    solids: [box(0, 0, 120, 42, 0, 75)], surface: 75, front: 65,
    range: { w: [40, 300], d: [25, 70], h: [45, 99] },
  },
  {
    id: 'armario-aereo', name: 'Armário aéreo', category: 'Armários', w: 80, d: 32, h: 45, price: 420,
    slots: [wood('corpo', 'Corpo'), metal('puxador', 'Puxadores')],
    solids: [box(0, 0, 80, 32, 0, 45)], wall: 150, front: 0,
    range: { w: [30, 300], d: [20, 60], h: [25, 110] },
  },

  {
    id: 'gaveteiro', name: 'Gaveteiro', category: 'Armários', w: 40, d: 48, h: 60, price: 540,
    slots: [wood('corpo', 'Corpo'), metal('puxador', 'Puxadores')],
    solids: [box(0, 0, 40, 48, 0, 60)], surface: 60, front: 50,
    range: { w: [30, 80], d: [30, 80], h: [40, 90] },
  },  {
    id: 'arquivo', name: 'Arquivo de aço', category: 'Armários', w: 47, d: 57, h: 105, price: 860,
    slots: [metal('corpo', 'Corpo', 'branco')],
    solids: [box(0, 0, 47, 57, 0, 105)], surface: 105, front: 65,
    range: { w: [35, 100], d: [35, 75], h: [55, 150] },
  },
  {
    id: 'gaveteiro-volante', name: 'Gaveteiro volante', category: 'Armários', w: 40, d: 50, h: 62, price: 480,
    slots: [wood('corpo', 'Corpo', 'laca'), metal('puxador', 'Puxadores')],
    solids: [box(0, 0, 40, 50, 0, 62)], surface: 62, front: 50,
    range: { w: [30, 60], d: [35, 65], h: [45, 75] },
  },
  {
    id: 'aparador', name: 'Aparador', category: 'Armários', w: 140, d: 40, h: 78, price: 1290,
    slots: [wood('corpo', 'Corpo', 'nogueira'), metal('pes', 'Pés', 'latao')],
    solids: [box(0, 0, 140, 40, 20, 78), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => box(x * 64, y * 15, 4, 4, 0, 20))],
    surface: 78, front: 55,
    range: { w: [80, 240], d: [30, 55], h: [60, 95] },
  },
  {
    id: 'armario-vitrine', name: 'Armário com vitrine', category: 'Armários', w: 80, d: 40, h: 190, price: 1490,
    slots: [wood('corpo', 'Corpo', 'freijo'), metal('puxador', 'Puxadores', 'latao')],
    solids: [box(0, 0, 80, 40, 0, 190)], front: 65,
    range: { w: [50, 200], d: [30, 60], h: [120, 240] },
  },

  {
    id: 'luminaria-piso', name: 'Luminária de piso', category: 'Iluminação', w: 38, d: 38, h: 152, price: 420,
    slots: [fabric('cupula', 'Cúpula'), metal('haste', 'Haste')],
    solids: [
      { x: 0, y: 0, w: 28, d: 28, r: 14, z0: 0, z1: 4 },
      { x: 0, y: 0, w: 4, d: 4, r: 3, z0: 4, z1: 122 },
      { x: 0, y: 0, w: 38, d: 38, r: 19, z0: 122, z1: 152 },
    ],
    round: true, front: 0,
    range: { w: [20, 70], d: [20, 70], h: [90, 210] },
  },
  {
    id: 'luminaria-mesa', name: 'Luminária de mesa', category: 'Iluminação', w: 18, d: 34, h: 46, price: 260,
    slots: [metal('corpo', 'Corpo', 'latao')],
    solids: [{ x: 0, y: -8, w: 17, d: 17, r: 8.5, z0: 0, z1: 3 }, box(0, 2, 14, 30, 24, 46)],
    tabletop: true, front: 0,
    range: { w: [10, 40], d: [10, 60], h: [20, 90] },
  },
  {
    id: 'luminaria-arco', name: 'Luminária de arco', category: 'Iluminação', w: 44, d: 160, h: 205, price: 690,
    slots: [metal('cupula', 'Cúpula'), metal('haste', 'Haste', 'aco')],
    solids: [tube(18, 0, 5, 0, -62), box(0, -62, 4, 4, 5, 195), box(0, 0, 4, 128, 185, 205), tube(22, 150, 182, 0, 58)],
    front: 0,
    range: { w: [36, 60], d: [100, 200], h: [170, 230] },
  },
  {
    id: 'pendente', name: 'Pendente', category: 'Iluminação', w: 40, d: 40, h: 90, price: 320,
    slots: [metal('cupula', 'Cúpula')],
    solids: [tube(20, 0, 24), tube(1, 24, 90)], round: true, ceiling: true, front: 0,
    range: { w: [20, 70], d: [20, 70], h: [40, 160] },
  },
  {
    id: 'trilho-spots', name: 'Trilho de spots', category: 'Iluminação', w: 120, d: 10, h: 16, price: 360,
    slots: [metal('corpo', 'Trilho')],
    solids: [box(0, 0, 120, 10, 0, 16)], ceiling: true, front: 0,
    range: { w: [50, 300], d: [6, 15], h: [10, 30] },
  },
  {
    id: 'arandela', name: 'Arandela', category: 'Iluminação', w: 16, d: 20, h: 26, price: 190,
    slots: [metal('corpo', 'Corpo', 'latao')],
    solids: [box(0, 0, 16, 20, 0, 26)], wall: 160, front: 0,
    range: { w: [10, 40], d: [10, 35], h: [15, 50] },
  },
  {
    id: 'luminaria-cogumelo', name: 'Luminária cogumelo', category: 'Iluminação', w: 26, d: 26, h: 32, price: 240,
    slots: [ceramic('corpo', 'Cúpula', 'porcelana')],
    solids: [tube(13, 0, 32)], round: true, tabletop: true, front: 0,
    range: { w: [15, 45], d: [15, 45], h: [20, 55] },
  },
  {
    id: 'tapete', name: 'Tapete 200 × 140', category: 'Tapetes', w: 200, d: 140, h: 1, price: 620,
    slots: [fabric('trama', 'Trama')],
    solids: [box(0, 0, 200, 140, 0, 1)], flat: true, front: 0,
    range: { w: [50, 400], d: [50, 400], h: [1, 1] },
  },
  {
    id: 'tapete-redondo', name: 'Tapete redondo', category: 'Tapetes', w: 150, d: 150, h: 1, price: 540,
    slots: [fabric('trama', 'Trama', 'terracota')],
    solids: [{ x: 0, y: 0, w: 150, d: 150, r: 75, z0: 0, z1: 1 }], flat: true, round: true, front: 0,
    range: { w: [50, 350], d: [50, 350], h: [1, 1] },
  },
  {
    id: 'tapete-felpudo', name: 'Tapete felpudo', category: 'Tapetes', w: 200, d: 150, h: 1, price: 790,
    slots: [fabric('trama', 'Fio', 'linho')],
    solids: [box(0, 0, 200, 150, 0, 1)], flat: true, front: 0,
    range: { w: [50, 400], d: [50, 400], h: [1, 1] },
  },
  {
    id: 'tapete-geometrico', name: 'Tapete geométrico', category: 'Tapetes', w: 230, d: 160, h: 1, price: 890,
    slots: [fabric('trama', 'Trama', 'terracota')],
    solids: [box(0, 0, 230, 160, 0, 1)], flat: true, front: 0,
    range: { w: [50, 400], d: [50, 400], h: [1, 1] },
  },
  {
    id: 'tapete-sisal', name: 'Tapete de sisal', category: 'Tapetes', w: 200, d: 140, h: 1, price: 560,
    slots: [fabric('trama', 'Borda', 'grafite')],
    solids: [box(0, 0, 200, 140, 0, 1)], flat: true, front: 0,
    range: { w: [50, 400], d: [50, 400], h: [1, 1] },
  },
  {
    id: 'passadeira', name: 'Passadeira', category: 'Tapetes', w: 200, d: 70, h: 1, price: 320,
    slots: [fabric('trama', 'Trama', 'indigo')],
    solids: [box(0, 0, 200, 70, 0, 1)], flat: true, front: 0,
    range: { w: [80, 400], d: [40, 120], h: [1, 1] },
  },
  {
    id: 'planta-piso', name: 'Costela-de-adão', category: 'Plantas', w: 80, d: 80, h: 125, price: 260,
    slots: [ceramic('vaso', 'Vaso', 'porcelana')],
    solids: [tube(18, 0, 34), tube(30, 50, 120)], round: true, front: 0,
    range: { w: [40, 140], d: [40, 140], h: [60, 220] },
  },
  {
    id: 'planta-espada', name: 'Espada-de-são-jorge', category: 'Plantas', w: 28, d: 28, h: 84, price: 130,
    slots: [ceramic('vaso', 'Vaso', 'carvao')],
    solids: [tube(14, 0, 28), tube(12, 28, 83)], round: true, front: 0,
    range: { w: [18, 60], d: [18, 60], h: [40, 140] },
  },
  {
    id: 'planta-mesa', name: 'Planta de mesa', category: 'Plantas', w: 24, d: 24, h: 28, price: 70,
    slots: [ceramic('vaso', 'Vaso')],
    solids: [tube(7, 0, 12), tube(10, 12, 27)], round: true, tabletop: true, front: 0,
    range: { w: [10, 45], d: [10, 45], h: [12, 60] },
  },
  {
    id: 'vaso', name: 'Vaso de cerâmica', category: 'Plantas', w: 15, d: 15, h: 43, price: 110,
    slots: [ceramic('vaso', 'Cerâmica', 'azul')],
    solids: [tube(7, 0, 22), tube(6, 22, 43)], round: true, tabletop: true, front: 0,
    range: { w: [8, 45], d: [8, 45], h: [15, 80] },
  },
  {
    id: 'planta-ficus', name: 'Figueira-lira', category: 'Plantas', w: 64, d: 64, h: 170, price: 320,
    slots: [ceramic('vaso', 'Vaso', 'barro')],
    solids: [tube(16, 0, 34), tube(3, 34, 80), tube(32, 80, 170)], round: true, front: 0,
    range: { w: [40, 110], d: [40, 110], h: [90, 240] },
  },
  {
    id: 'planta-palmeira', name: 'Palmeira-ráfis', category: 'Plantas', w: 70, d: 70, h: 150, price: 280,
    slots: [ceramic('vaso', 'Vaso', 'carvao')],
    solids: [tube(17, 0, 36), tube(35, 36, 150)], round: true, front: 0,
    range: { w: [40, 120], d: [40, 120], h: [70, 220] },
  },
  {
    id: 'planta-zamioculca', name: 'Zamioculca', category: 'Plantas', w: 52, d: 52, h: 78, price: 150,
    slots: [ceramic('vaso', 'Vaso', 'porcelana')],
    solids: [tube(14, 0, 28), tube(26, 28, 78)], round: true, front: 0,
    range: { w: [30, 90], d: [30, 90], h: [40, 120] },
  },
  {
    id: 'samambaia', name: 'Samambaia suspensa', category: 'Plantas', w: 64, d: 64, h: 110, price: 120,
    slots: [ceramic('vaso', 'Vaso', 'barro')],
    solids: [tube(32, 0, 58), tube(13, 58, 110)], round: true, ceiling: true, front: 0,
    range: { w: [40, 100], d: [40, 100], h: [60, 160] },
  },
  {
    id: 'cacto', name: 'Cacto', category: 'Plantas', w: 18, d: 18, h: 40, price: 60,
    slots: [ceramic('vaso', 'Vaso', 'barro')],
    solids: [tube(8.5, 0, 12), tube(7, 12, 40)], round: true, tabletop: true, front: 0,
    range: { w: [10, 40], d: [10, 40], h: [15, 90] },
  },
  {
    id: 'quadro', name: 'Quadro', category: 'Quadros', w: 50, d: 3, h: 70, price: 180,
    slots: [{ id: 'arte', label: 'Arte', group: 'art', initial: 'arcos' }, wood('moldura', 'Moldura')],
    solids: [box(0, 0, 50, 3, 0, 70)], wall: 120, front: 0,
    range: { w: [15, 200], d: [1, 8], h: [15, 160] },
  },
  {
    id: 'quadro-largo', name: 'Quadro largo', category: 'Quadros', w: 100, d: 3, h: 70, price: 290,
    slots: [{ id: 'arte', label: 'Arte', group: 'art', initial: 'serra' }, wood('moldura', 'Moldura', 'ebano')],
    solids: [box(0, 0, 100, 3, 0, 70)], wall: 120, front: 0,
    range: { w: [15, 200], d: [1, 8], h: [15, 160] },
  },  {
    id: 'quadro-branco', name: 'Quadro branco', category: 'Quadros', w: 120, d: 4, h: 80, price: 260,
    slots: [metal('moldura', 'Moldura', 'aco')],
    solids: [box(0, 0, 120, 4, 0, 80)], wall: 100, front: 0,
    range: { w: [40, 300], d: [2, 9], h: [30, 130] },
  },
  {
    id: 'poster', name: 'Pôster vertical', category: 'Quadros', w: 60, d: 3, h: 90, price: 210,
    slots: [{ id: 'arte', label: 'Arte', group: 'art', initial: 'ondas' }, wood('moldura', 'Moldura', 'ebano')],
    solids: [box(0, 0, 60, 3, 0, 90)], wall: 110, front: 0,
    range: { w: [20, 120], d: [1, 8], h: [30, 160] },
  },
  {
    id: 'trio-quadros', name: 'Trio de quadros', category: 'Quadros', w: 120, d: 3, h: 50, price: 360,
    slots: [{ id: 'arte', label: 'Arte', group: 'art', initial: 'sol' }, wood('moldura', 'Moldura', 'laca')],
    solids: [-42.5, 0, 42.5].map((x) => box(x, 0, 35, 3, 0, 50)), wall: 130, front: 0,
    range: { w: [60, 240], d: [1, 8], h: [25, 100] },
  },
  {
    id: 'espelho', name: 'Espelho redondo', category: 'Quadros', w: 60, d: 3, h: 60, price: 330,
    slots: [metal('moldura', 'Moldura', 'latao')],
    solids: [box(0, 0, 60, 3, 0, 60)], wall: 140, front: 0,
    range: { w: [30, 120], d: [2, 6], h: [30, 120] },
  },
  {
    id: 'cortica', name: 'Painel de cortiça', category: 'Quadros', w: 90, d: 3, h: 60, price: 150,
    slots: [wood('moldura', 'Moldura', 'carvalho')],
    solids: [box(0, 0, 90, 3, 0, 60)], wall: 120, front: 0,
    range: { w: [30, 200], d: [1, 6], h: [30, 120] },
  },

  
  {
    id: 'cortina', name: 'Cortina de linho', category: 'Cortinas', w: 200, d: 14, h: 240, price: 590,
    slots: [fabric('tecido', 'Tecido', 'linho'), metal('varao', 'Varão')],
    solids: [box(0, 0, 200, 14, 0, 240)], wall: 2, drape: true, front: 0,
    range: { w: [60, 500], d: [8, 25], h: [80, 300] },
  },
  {
    id: 'cortina-voil', name: 'Cortina com voil', category: 'Cortinas', w: 200, d: 16, h: 240, price: 790,
    slots: [fabric('tecido', 'Tecido', 'grafite'), metal('varao', 'Varão', 'aco')],
    solids: [box(0, 0, 200, 16, 0, 240)], wall: 2, drape: true, front: 0,
    range: { w: [60, 500], d: [8, 25], h: [80, 300] },
  },
  {
    id: 'persiana-rolo', name: 'Persiana rolô', category: 'Cortinas', w: 150, d: 8, h: 130, price: 390,
    slots: [fabric('tecido', 'Tela', 'linho'), casing('branco')],
    solids: [box(0, 0, 150, 8, 0, 130)], wall: 85, drape: true, front: 0,
    range: { w: [40, 400], d: [5, 15], h: [40, 300] },
  },
  {
    id: 'persiana-horizontal', name: 'Persiana horizontal', category: 'Cortinas', w: 150, d: 6, h: 130, price: 450,
    slots: [wood('lamina', 'Lâminas', 'carvalho'), metal('trilho', 'Trilho', 'branco')],
    solids: [box(0, 0, 150, 6, 0, 130)], wall: 85, drape: true, front: 0,
    range: { w: [40, 400], d: [4, 12], h: [40, 300] },
  },

  {
    id: 'ar-condicionado', name: 'Ar-condicionado', category: 'Clima', w: 80, d: 20, h: 29, price: 2190,
    slots: [casing('branco')],
    solids: [box(0, 0, 80, 20, 0, 29)], wall: 216, front: 0,
    range: { w: [60, 130], d: [15, 35], h: [22, 45] },
  },
  {
    id: 'ventilador-coluna', name: 'Ventilador de coluna', category: 'Clima', w: 44, d: 44, h: 130, price: 260,
    slots: [casing()],
    solids: [tube(20, 0, 5), tube(3, 5, 86), box(0, 2, 44, 24, 86, 130)], round: true, front: 30,
    range: { w: [30, 70], d: [30, 70], h: [80, 170] },
  },
  {
    id: 'ventilador-mesa', name: 'Ventilador de mesa', category: 'Clima', w: 32, d: 22, h: 40, price: 150,
    slots: [casing('branco')],
    solids: [box(0, 0, 32, 22, 0, 40)], tabletop: true, front: 0,
    range: { w: [15, 50], d: [10, 35], h: [18, 60] },
  },
  {
    id: 'notebook', name: 'Notebook', category: 'Eletrônicos', w: 32, d: 25, h: 21, price: 3500,
    slots: [casing('aco')],
    solids: [box(0, 1.5, 32, 22, 0, 2), box(0, -9, 32, 7, 0, 21)], tabletop: true, front: 0,
    range: { w: [24, 42], d: [18, 34], h: [12, 32] },
  },
  {
    id: 'monitor', name: 'Monitor', category: 'Eletrônicos', w: 62, d: 20, h: 46, price: 950,
    slots: [casing()],
    solids: [box(0, 0, 24, 20, 0, 12), box(0, -1, 62, 6, 10, 46)], tabletop: true, front: 0,
    range: { w: [40, 125], d: [12, 35], h: [28, 70] },
  },  {
    id: 'impressora', name: 'Impressora', category: 'Eletrônicos', w: 42, d: 35, h: 18, price: 890,
    slots: [casing('branco')],
    solids: [box(0, 0, 42, 35, 0, 18)], tabletop: true, front: 0,
    range: { w: [25, 60], d: [20, 55], h: [8, 45] },
  },

  {
    id: 'cafeteira', name: 'Cafeteira', category: 'Eletrônicos', w: 20, d: 32, h: 30, price: 480,
    slots: [casing()],
    solids: [box(0, 0, 20, 32, 0, 30)], tabletop: true, front: 0,
    range: { w: [10, 40], d: [15, 50], h: [15, 50] },
  },

  
  {
    id: 'braco-monitor', name: 'Braço articulado para monitor', category: 'Eletrônicos', w: 62, d: 28, h: 50, price: 340,
    slots: [casing()],
    solids: [box(0, -11, 8, 6, 0, 42), box(0, 4, 62, 5, 14, 50)], tabletop: true, front: 0,
    range: { w: [40, 125], d: [20, 40], h: [35, 75] },
  },
  {
    id: 'suporte-notebook', name: 'Suporte para notebook', category: 'Eletrônicos', w: 32, d: 26, h: 38, price: 130,
    slots: [metal('corpo', 'Suporte', 'aco')],
    solids: [box(0, 0, 28, 24, 0, 15), box(0, -10, 32, 5, 15, 38)], tabletop: true, front: 0,
    range: { w: [24, 42], d: [20, 34], h: [25, 50] },
  },
  {
    id: 'teclado-mouse', name: 'Teclado e mouse', category: 'Eletrônicos', w: 58, d: 16, h: 4, price: 190,
    slots: [casing()],
    solids: [box(-7, 0, 44, 14, 0, 3), box(25, 1, 6, 10, 0, 4)], tabletop: true, front: 0,
    range: { w: [30, 80], d: [10, 25], h: [2, 6] },
  },
  {
    id: 'caixas-som', name: 'Caixas de som', category: 'Eletrônicos', w: 80, d: 14, h: 20, price: 280,
    slots: [casing()],
    solids: [box(-34, 0, 12, 14, 0, 20), box(34, 0, 12, 14, 0, 20)], tabletop: true, front: 0,
    range: { w: [40, 140], d: [8, 25], h: [12, 35] },
  },
  {
    id: 'suporte-headset', name: 'Suporte de headset', category: 'Eletrônicos', w: 18, d: 14, h: 30, price: 90,
    slots: [casing()],
    solids: [box(0, 0, 14, 14, 0, 2), tube(1, 2, 22), box(0, 0, 18, 8, 12, 30)], tabletop: true, front: 0,
    range: { w: [12, 25], d: [10, 20], h: [22, 40] },
  },
  {
    id: 'ring-light', name: 'Ring light de mesa', category: 'Iluminação', w: 30, d: 20, h: 62, price: 160,
    slots: [metal('corpo', 'Haste')],
    solids: [box(0, 0, 20, 18, 0, 3), tube(1.5, 3, 34), box(0, 0, 30, 3, 34, 62)], tabletop: true, front: 0,
    range: { w: [20, 46], d: [14, 30], h: [40, 90] },
  },

  
  socket('tomada', 'Tomada', 30),
  socket('interruptor', 'Interruptor', 110),
  socket('rede', 'Ponto de rede', 30),
  {
    id: 'ponto-luz', name: 'Ponto de luz', category: 'Elétrica', w: 30, d: 30, h: 6, price: 0, point: 'luz',
    slots: [casing('branco')], solids: [tube(15, 0, 6)], round: true, ceiling: true, front: 0,
    range: { w: [30, 30], d: [30, 30], h: [6, 6] },
  },
]
