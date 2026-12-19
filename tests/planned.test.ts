import { describe, expect, it } from 'vitest'
import { assemblyPdf } from '../src/pdf/assembly'
import { kindOf, plannedOf, shapeOf } from '../src/model/catalog'
import {
  BOARD, clearOf, countRange, cutList, facade, FILL_ORDER, fitModules, hardware, heightOf, maxWidth, minHeight, minWidth, setPartHeight, type Planned,
} from '../src/model/planned'
import { addItem, blankProject, emptyLayout, makeItem, planItem, resizeItem, revive } from '../src/model/project'
import { baseHeight, findIssues, itemBounds, linesOf, priceKey, priceOf } from '../src/model/rules'
import type { Fill, Module, Room } from '../src/model/types'

const room: Room = {
  width: 400, length: 300,
  door: { wall: 's', offset: 350, width: 80, hinge: 'end', swing: 'in' },
  window: { wall: 'e', offset: 150, width: 120 },
}
const types = (items: Parameters<typeof findIssues>[1]) => findIssues(room, items).map((i) => i.type)
const sum = (m: Module[]) => m.reduce((s, o) => s + o.w, 0)

const one = (fill: Fill, w: number, n: number): Module => ({ w, parts: [{ fill, h: 75, n }] })

describe('móvel planejado', () => {
  it('os módulos sempre somam a largura, os compartimentos a altura, e respeitam os limites', () => {
    const sets: Module[][] = [
      ...FILL_ORDER.map((fill) => [one(fill, 60, 2)]),
      [one('gavetas', 45, 3), one('vao', 90, 0), one('portas', 45, 1)],
      [one('vao', 200, 0), one('aberto', 15, 9)],
      [{ w: 80, parts: [{ fill: 'gavetas', h: 30, n: 2 }, { fill: 'nicho', h: 20, n: 0 }, { fill: 'basculante', h: 30, n: 1 }] }, { w: 60, h: 50, parts: [{ fill: 'sapateira', h: 50, n: 3 }] }],
      [{ w: 90, parts: [{ fill: 'vao', h: 65, n: 0 }, { fill: 'gavetas', h: 10, n: 1 }] }, { w: 50, parts: [{ fill: 'cabideiro', h: 120, n: 0 }, { fill: 'portas', h: 60, n: 1 }] }],
    ]
    for (const set of sets) for (const hung of [false, true]) for (const w of [8, 41, 99, 180, 333, 700]) for (const h of [20, 75, 275]) {
      const got = fitModules(set, w, h, hung)
      const tag = `${set.map((m) => m.parts.map((p) => p.fill).join('/'))} ${w}x${h}${hung ? ' aéreo' : ''}`
      expect(sum(got), tag).toBe(w)
      expect(Math.max(...got.map((m) => heightOf(m, h))), tag).toBe(h)
      for (const m of got) {
        expect(m.w, tag).toBeGreaterThanOrEqual(Math.min(minWidth(m), w))
        expect(m.w, tag).toBeLessThanOrEqual(maxWidth(m))
        expect(m.parts.reduce((s, p) => s + p.h, 0), tag).toBe(heightOf(m, h))
        m.parts.forEach((p, k) => {
          const [lo, hi] = countRange(p.fill, clearOf(m.parts, k, hung))
          expect(p.n >= lo && p.n <= hi, tag).toBe(true)
        })
      }
      
      expect(fitModules(got, w, h, hung), tag).toEqual(got)
    }
  })
  it('alargar mexe no vão livre e deixa as gavetas como estão', () => {
    const mesa = makeItem('planejado', 200, 150)
    const [larga] = resizeItem([mesa], mesa.id, [210, 55, 75], room)
    expect(shapeOf(larga).modules!.map((m) => m.w)).toEqual([45, 120, 45])
  })
  it('o corte fecha com a medida de fora', () => {
    const p: Planned = { modules: [one('portas', 60, 2), one('gavetas', 40, 3), one('vao', 80, 0)], w: 180, d: 55, h: 75, hung: false }
    p.modules = fitModules(p.modules, 180, 75, false)
    const { bays, uprights } = facade(p)
    const inner = bays.reduce((s, b) => s + b.in1 - b.in0, 0)
    expect(inner + uprights.length * BOARD).toBe(1800)
    const cuts = cutList(p)
    const named = (name: string) => cuts.filter((c) => c.name === name)
    expect(named('Tampo')).toEqual([{ name: 'Tampo', n: 1, a: 1800, b: 550, t: 18 }])
    expect(named('Lateral')[0]).toMatchObject({ n: 2, a: 732 })
    expect(named('Divisória')[0].n).toBe(2)
    expect(named('Porta')[0].n).toBe(2)
    expect(named('Frente de gaveta')[0].n).toBe(3)
    for (const b of bays) for (const c of b.cells) for (const f of c.faces) expect(f.z1 <= b.top && f.x0 >= b.x0 && f.x1 <= b.x1 && f.z1 > f.z0).toBe(true)
    expect(hardware(p).find((h) => h.name.startsWith('Corrediça'))).toMatchObject({ n: 3, unit: 'pares' })
  })
  it('empilha compartimentos: gavetas embaixo, nicho no meio, basculante em cima', () => {
    const modules = fitModules([{ w: 80, parts: [{ fill: 'gavetas', h: 40, n: 2 }, { fill: 'nicho', h: 30, n: 0 }, { fill: 'basculante', h: 50, n: 1 }] }], 80, 120, false)
    const p: Planned = { modules, w: 80, d: 50, h: 120, hung: false }
    const [bay] = facade(p).bays
    expect(bay.cells.map((c) => c.fill)).toEqual(['gavetas', 'nicho', 'basculante'])
    expect(bay.boards).toHaveLength(2)
    
    const faces = bay.cells.flatMap((c) => c.faces).sort((a, b) => a.z0 - b.z0)
    for (let k = 1; k < faces.length; k++) expect(faces[k].z0).toBeGreaterThan(faces[k - 1].z1)
    expect(faces.at(-1)).toMatchObject({ type: 'basculante', hinge: 'top' })
    const cuts = cutList(p)
    expect(cuts.find((c) => c.name === 'Prateleira fixa')).toMatchObject({ n: 2 })
    expect(cuts.find((c) => c.name === 'Fundo do nicho')).toBeDefined()
    expect(hardware(p).find((h) => h.name.startsWith('Pistão'))).toMatchObject({ n: 2 })
  })
  it('mudar a altura de um compartimento tira dos outros, sem passar do mínimo', () => {
    const parts = fitModules([{ w: 60, parts: [{ fill: 'gavetas', h: 30, n: 2 }, { fill: 'aberto', h: 45, n: 1 }] }], 60, 75, false)[0].parts
    const taller = setPartHeight(parts, 0, 40, 75, false)
    expect(taller.map((p) => p.h)).toEqual([40, 35])
    const most = setPartHeight(parts, 0, 999, 75, false)
    expect(most[0].h + most[1].h).toBe(75)
    expect(most[1].h).toBe(minHeight({ w: 60, parts: [most[1]] }, false) - 9 + 1)
  })
  it('módulos de alturas diferentes: tampos separados e a divisória até o mais alto', () => {
    const modules = fitModules([one('portas', 50, 3), { w: 120, h: 75, parts: [{ fill: 'vao', h: 75, n: 0 }] }], 170, 200, false)
    expect(modules[0].h).toBeUndefined()
    expect(modules[1].h).toBe(75)
    const p: Planned = { modules, w: 170, d: 55, h: 200, hung: false }
    const { tops, uprights } = facade(p)
    expect(tops).toHaveLength(2)
    expect(tops[0]).toMatchObject({ x0: 0, z1: 2000 })
    
    expect(tops[1]).toMatchObject({ x0: uprights[1].x + BOARD, x1: 1700, z1: 750 })
    expect(uprights.map((u) => u.z1)).toEqual([1982, 1982, 732])
    expect(cutList(p).filter((c) => c.name === 'Tampo').map((c) => c.a)).toEqual([509, 1191])
  })
  it('subir um módulo não leva os outros, e a altura do móvel é a do mais alto', () => {
    const item = makeItem('planejado', 200, 150)
    const shape = shapeOf(item)
    const tower = shape.modules!.map((m, n) => (n === 2 ? { ...m, h: 190 } : m))
    const [next] = planItem([item], item.id, tower, room)
    expect(next.size).toEqual([180, 55, 190])
    expect(shapeOf(next).modules!.map((m) => heightOf(m, 190))).toEqual([75, 75, 190])
    
    expect(shapeOf(next).surface).toBe(75)
    expect(shapeOf(next).seat).toBeDefined()
  })
  it('nenhuma medida de corte fica negativa, do menor ao maior, em qualquer tipo', () => {
    for (const fill of FILL_ORDER) for (const kind of ['planejado', 'planejado-aereo']) {
      const { range } = kindOf(kind)
      for (const i of [0, 1] as const) {
        const [w, d, h] = [range.w[i], range.d[i], range.h[i]]
        const p = plannedOf(shapeOf({ kind, size: [w, d, h], plan: [{ w, parts: [{ fill, h, n: 8 }] }] }))!
        for (const c of cutList(p)) expect(Math.min(c.a, c.b), `${fill} ${kind} ${w}x${h} ${c.name}`).toBeGreaterThan(20)
      }
    }
  })
  it('é bancada: recebe a cadeira no vão e objetos no tampo', () => {
    let l = addItem(emptyLayout(), room, 'planejado').layout
    for (const k of ['cadeira', 'notebook', 'impressora']) {
      const r = addItem(l, room, k)
      expect(r.fits, k).toBe(true)
      l = r.layout
    }
    expect(types(l.items)).toEqual([])
    expect(baseHeight(l.items[2], l.items)).toBe(75)
    expect(Math.hypot(l.items[1].x - l.items[0].x, l.items[1].y - l.items[0].y)).toBeLessThan(75)
  })
  it('o aéreo nasce em cima da bancada', () => {
    const { layout, fits } = addItem({ ...emptyLayout(), items: [makeItem('planejado', 110, 27.5)] }, room, 'planejado-aereo')
    expect(fits).toBe(true)
    expect(layout.items[1]).toMatchObject({ x: 110, rot: 0 })
    expect(types(layout.items)).toEqual([])
  })
  it('trocar módulos muda largura, preço e continua encostado na parede', () => {
    const item = makeItem('planejado', 90, 27.5)
    const [next] = planItem([item], item.id, [one('portas', 80, 2), one('gavetas', 60, 4)], room)
    expect(next.size).toEqual([140, 55, 75])
    expect(itemBounds(next)).toMatchObject({ x0: 0, y0: 0, x1: 140 })
    expect(priceKey(next)).not.toBe(priceKey(item))
    expect(priceOf({}, next)).toBeGreaterThan(500)
    
    expect(shapeOf(next).seat).toBeUndefined()
  })
  it('salva e recupera os módulos, e ignora o que não reconhece', () => {
    const p = blankProject()
    const item = makeItem('planejado', 160, 140)
    p.layouts.a.items = planItem([item], item.id, [{ w: 70, parts: [{ fill: 'cabideiro', h: 50, n: 0 }, { fill: 'nicho', h: 25, n: 1 }] }, one('vao', 80, 0)], p.room)
    expect(revive(JSON.parse(JSON.stringify(p)))!.layouts.a.items).toEqual(p.layouts.a.items)
    const bad = JSON.parse(JSON.stringify(p))
    bad.layouts.a.items[0].plan = [{ fill: 'cama', w: 90 }, null, 3, { w: 40, parts: [{ fill: 'piscina', h: 20 }] }]
    expect(revive(bad)!.layouts.a.items[0].plan).toBeUndefined()
  })
  it('lê o projeto de antes, de um tipo por módulo', () => {
    const p = blankProject()
    const old = JSON.parse(JSON.stringify({ ...p, layouts: { a: { ...p.layouts.a, items: [makeItem('planejado', 160, 140)] }, b: p.layouts.b } }))
    old.layouts.a.items[0].size = [140, 55, 75]
    old.layouts.a.items[0].plan = [{ fill: 'gavetas', w: 40, n: 3 }, { fill: 'portas', w: 100, n: 1 }]
    const [item] = revive(old)!.layouts.a.items
    expect(item.plan).toEqual([{ w: 40, parts: [{ fill: 'gavetas', h: 75, n: 3 }] }, { w: 100, parts: [{ fill: 'portas', h: 75, n: 1 }] }])
  })
  it('a ficha entra na folha, duas páginas por móvel diferente', () => {
    const p = blankProject()
    const pages = () => assemblyPdf(p).getNumberOfPages()
    p.layouts.a.items = [makeItem('mesa-120', 160, 30)]
    const before = pages()
    p.layouts.a.items = [makeItem('planejado', 160, 27.5)]
    expect(pages()).toBe(before + 2)
    expect(linesOf(p.layouts.a, {})[0].shape.modules).toHaveLength(3)
    
    const [tower] = planItem(p.layouts.a.items, p.layouts.a.items[0].id, [
      { w: 60, h: 200, parts: [{ fill: 'sapateira', h: 40, n: 2 }, { fill: 'cabideiro', h: 120, n: 0 }, { fill: 'basculante', h: 40, n: 0 }] }, one('vao', 100, 0),
    ], room)
    p.layouts.a.items = [tower]
    expect(pages()).toBeGreaterThanOrEqual(before + 2)
  })
})
