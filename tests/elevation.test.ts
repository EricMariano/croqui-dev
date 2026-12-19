import { describe, expect, it } from 'vitest'
import { assemblyPdf } from '../src/pdf/assembly'
import { elevationScale } from '../src/pdf/elevation'
import { CATALOG, roams } from '../src/model/catalog'
import { cuts, elevationOf, elevationsOf } from '../src/model/elevation'
import { blankProject, emptyLayout, makeItem, resizeRoom, revive, sampleProject, setHeights } from '../src/model/project'
import { baseHeight, clampHeights, findIssues, HEIGHTS, itemBounds } from '../src/model/rules'
import type { Item, Room } from '../src/model/types'

const room: Room = {
  width: 400, length: 300,
  door: { wall: 's', offset: 350, width: 80, hinge: 'end', swing: 'in' },
  window: { wall: 'n', offset: 200, width: 120 },
}
const view = (wall: 'n' | 'e' | 's' | 'w', items: Item[], r = room) => elevationOf(r, { ...emptyLayout(), items }, {}, wall)

describe('alturas do cômodo', () => {
  it('porta e janela ficam sempre abaixo do teto', () => {
    expect(clampHeights(HEIGHTS)).toEqual(HEIGHTS)
    expect(clampHeights({ ceiling: 100, door: 300, sill: 250, windowTop: 260 })).toEqual({ ceiling: 210, door: 205, sill: 175, windowTop: 205 })
  })
  it('baixar o teto desce o que está na parede e avisa do que não cabe', () => {
    const p = blankProject()
    p.layouts.a.items = [makeItem('ar-condicionado', 100, 10), { ...makeItem('estante-alta', 280, 16), size: [80, 32, 240] }]
    const low = setHeights(p, { ceiling: 230 })
    const [ar] = low.layouts.a.items
    expect(baseHeight(ar, low.layouts.a.items)).toBe(230 - 29)
    expect(findIssues(p.room, p.layouts.a.items)).toEqual([])
    expect(findIssues(low.room, low.layouts.a.items).map((i) => i.text)).toEqual(['Estante aberta passa 10 cm da altura do teto'])
  })
  it('sobrevive ao salvamento, e projeto antigo continua com as de referência', () => {
    const p = setHeights(sampleProject(), { ceiling: 280 })
    expect(revive(JSON.parse(JSON.stringify(p)))).toEqual(p)
    expect(revive(JSON.parse(JSON.stringify(sampleProject())))!.room.heights).toBeUndefined()
    const bad = JSON.parse(JSON.stringify(p))
    bad.room.heights = { ceiling: 'x', sill: 999 }
    expect(revive(bad)!.room.heights).toEqual({ ...HEIGHTS, sill: 180 })
  })
  it('a altura da janela muda o aviso de móvel na frente dela', () => {
    const estante = makeItem('estante-baixa', 200, 18)
    expect(findIssues(room, [estante])).toEqual([])
    const low = { ...room, heights: { ...HEIGHTS, sill: 20 } }
    expect(findIssues(low, [estante]).map((i) => i.type)).toEqual(['window'])
  })
})

describe('vista da parede', () => {
  it('a esquerda é a de quem olha para a parede', () => {
    
    expect(view('s', []).door).toMatchObject({ a: 10, b: 90, z1: 210, hinge: 'left' })
    expect(view('n', []).window).toMatchObject({ a: 140, b: 260, z0: 90, z1: 210 })
    expect(view('n', [makeItem('mesa-120', 60, 30)]).pieces[0]).toMatchObject({ a: 0, b: 120, z0: 0, z1: 74 })
    expect(view('w', [makeItem('mesa-120', 30, 60, 270)]).pieces[0]).toMatchObject({ a: 180, b: 300 })
    expect(view('e', [makeItem('mesa-120', 370, 60, 90)]).pieces[0]).toMatchObject({ a: 0, b: 120 })
  })
  it('mostra o que está na parede ou sobre a mesa, sem cadeira, tapete ou peça distante', () => {
    const mesa = makeItem('mesa-120', 60, 30)
    const lum = makeItem('luminaria-mesa', 20, 20)
    const quadro = { ...makeItem('quadro', 60, 1.5), up: 130 }
    const items = [mesa, lum, quadro, makeItem('cadeira', 60, 74, 180), makeItem('tapete', 150, 100), makeItem('gaveteiro', 200, 150)]
    const ids = view('n', items).pieces.map((p) => p.item.id)
    expect(ids.sort()).toEqual([mesa.id, lum.id, quadro.id].sort())
    expect(view('n', items).pieces.find((p) => p.item.id === lum.id)!.z0).toBe(74)
    expect(view('n', items).pieces.find((p) => p.item.id === quadro.id)).toMatchObject({ z0: 130, z1: 200 })
  })
  it('ocupa na vista o mesmo que na planta, em todo o catálogo', () => {
    for (const k of CATALOG.filter((c) => !c.flat && !c.point && !roams(c.id))) {
      const item = makeItem(k.id, 200, k.d / 2)
      const [p] = view('n', [item]).pieces
      const b = itemBounds(item)
      expect([p.a, p.b, p.z1 - p.z0], k.id).toEqual([b.x0, b.x1, k.h])
      for (const s of p.parts) expect(s.a >= p.a - 0.01 && s.b <= p.b + 0.01 && s.z1 <= p.z1 + 0.01, k.id).toBe(true)
    }
  })
  it('pula a parede vazia e a que só mostra a lateral de um móvel', () => {
    const items = [makeItem('estante-alta', 360, 16)]
    expect(elevationsOf(room, { ...emptyLayout(), items }, {}).map((v) => v.wall)).toEqual(['n', 's'])
  })
  it('as cotas somam a parede inteira, sem trecho zerado', () => {
    expect(cuts(300, [120, 0, 120.2, 299.8])).toEqual([0, 120, 300])
    expect(cuts(300, [])).toEqual([0, 300])
  })
  it('cabe na página e sai no PDF em qualquer cômodo', () => {
    for (const [w, l, ceiling] of [[180, 180, 210], [320, 280, 260], [700, 180, 400], [700, 700, 400]]) {
      const p = setHeights(resizeRoom(sampleProject(), w, l), { ceiling })
      const k = 10 / elevationScale(p.room)
      expect(Math.max(w, l) * k, `${w}x${l}`).toBeLessThanOrEqual(163)
      expect(ceiling * k, `${w}x${l}`).toBeLessThanOrEqual(132)
      expect(assemblyPdf(p).getNumberOfPages()).toBeGreaterThan(4)
    }
  })
})
