import { describe, expect, it } from 'vitest'
import { assemblyPdf, pageFor } from '../src/pdf/assembly'
import { gapLines, positionsOf, scaleFor, wallChain } from '../src/model/assembly'
import { CATALOG, shapeOf } from '../src/model/catalog'
import { addItem, blankProject, emptyLayout, makeItem, moveItem, resizeItem, resizeRoom, revive, sampleProject, turnItem } from '../src/model/project'
import { baseHeight, basePrice, clampOpening, elevation, findIssues, freeArea, itemBounds, linesOf, totalOf } from '../src/model/rules'
import { hang, nearestFree, nextWall, snap, snapHang } from '../src/model/placement'
import { offerProblems, OFFERS, storeLinks, type Offer } from '../src/model/stores'
import type { Item, Room } from '../src/model/types'

const room: Room = {
  width: 400, length: 300,
  door: { wall: 's', offset: 350, width: 80, hinge: 'end', swing: 'in' },
  window: { wall: 'n', offset: 200, width: 120 },
}
const types = (items: Item[], r = room) => findIssues(r, items).map((i) => i.type)

describe('limites do cômodo', () => {
  it('encostar na parede é permitido, passar dela não', () => {
    expect(types([makeItem('mesa-120', 60, 30)])).toEqual([])
    const [issue] = findIssues(room, [makeItem('mesa-120', 50, 30)])
    expect(issue.type).toBe('outside')
    expect(issue.text).toContain('10 cm')
  })
  it('considera a rotação', () => {
    expect(types([makeItem('mesa-120', 30, 60, 90)])).toEqual([])
    expect(types([makeItem('mesa-120', 30, 60, 0)])).toContain('outside')
  })
})

describe('sobreposição por volume', () => {
  it('gaveteiro cabe sob o tampo, mas não em cima do pé da mesa', () => {
    const mesa = makeItem('mesa-120', 200, 130)
    expect(types([mesa, makeItem('gaveteiro', 225, 130)])).toEqual([])
    expect(types([mesa, makeItem('gaveteiro', 250, 130)])).toEqual(['overlap'])
  })
  it('cadeira entra sob o tampo até o encosto', () => {
    const mesa = makeItem('mesa-120', 200, 130)
    expect(types([mesa, makeItem('cadeira', 200, 174, 180)])).toEqual([])
    expect(types([mesa, makeItem('cadeira', 200, 138, 180)])).toEqual(['overlap'])
  })
  it('tapete aceita móveis por cima', () => {
    expect(types([makeItem('tapete', 150, 150), makeItem('mesa-120', 150, 150)])).toEqual([])
  })
  it('o vão da mesa em L fica livre e acompanha o espelhamento', () => {
    const l = makeItem('mesa-l', 120, 120)
    const alta = makeItem('estante-alta', 165, 150)
    expect(types([l, alta])).toEqual([])
    expect(types([{ ...l, flip: true }, alta])).toEqual(['overlap'])
  })
})

describe('porta', () => {
  const perto = makeItem('gaveteiro', 340, 240)
  it('avisa quando um móvel está no giro', () => {
    expect(types([perto])).toEqual(['door'])
  })
  it('o arco respeita o lado da dobradiça', () => {
    const canto = makeItem('gaveteiro', 380, 214)
    expect(types([canto])).toEqual(['door'])
    const start: Room = { ...room, door: { ...room.door, offset: 345, hinge: 'start' } }
    expect(types([makeItem('gaveteiro', 380, 214)], start)).toEqual([])
  })
  it('abrindo para fora só a passagem precisa ficar livre', () => {
    const out: Room = { ...room, door: { ...room.door, swing: 'out' } }
    expect(types([makeItem('gaveteiro', 340, 210)], out)).toEqual([])
    expect(types([perto], out)).toEqual(['door'])
  })
  it('tapete não impede a porta', () => {
    expect(types([makeItem('tapete', 300, 230)])).toEqual([])
  })
})

describe('apoio sobre o tampo', () => {
  it('luminária de mesa sobe, acompanha o móvel e gira junto', () => {
    const mesa = makeItem('mesa-120', 200, 150)
    const lum = makeItem('luminaria-mesa', 240, 140)
    expect(baseHeight(lum, [mesa, lum])).toBe(74)
    expect(types([mesa, lum])).toEqual([])
    const moved = moveItem([mesa, lum], mesa.id, 180, 100)
    expect(moved[1]).toMatchObject({ x: 220, y: 90 })
    const turned = turnItem([mesa, lum], mesa.id, 90)
    expect(turned[1].x).toBeCloseTo(210)
    expect(turned[1].y).toBeCloseTo(190)
    expect(turned[1].rot).toBe(90)
  })
})

describe('sugestão de posição', () => {
  it('todo o catálogo entra sem conflito em um cômodo vazio', () => {
    for (const k of CATALOG) {
      const { layout, fits } = addItem(emptyLayout(), room, k.id)
      expect(fits, k.id).toBe(true)
      expect(findIssues(room, layout.items), k.id).toEqual([])
    }
  })
  it('avisa quando não cabe', () => {
    const small: Room = { ...room, width: 180, length: 180, door: { ...room.door, offset: 130 }, window: { ...room.window, offset: 90 } }
    let layout = emptyLayout()
    let fits = true
    for (let i = 0; i < 6; i++) ({ layout, fits } = addItem(layout, small, 'mesa-120'))
    expect(fits).toBe(false)
  })
  it('encontra o lugar livre mais próximo', () => {
    const mesa = makeItem('mesa-120', 200, 130)
    const g = makeItem('gaveteiro', 250, 130)
    const fixed = nearestFree(g, room, [mesa])!
    expect(types([mesa, fixed])).toEqual([])
    expect(Math.hypot(fixed.x - g.x, fixed.y - g.y)).toBeLessThan(40)
  })
  it('imã encosta na parede', () => {
    const s = snap(makeItem('mesa-120', 65, 34), room, [])
    expect(s).toMatchObject({ x: 60, y: 30 })
  })
})

describe('projeto', () => {
  it('os dois exemplos não têm nenhum aviso', () => {
    const p = sampleProject()
    expect(findIssues(p.room, p.layouts.a.items)).toEqual([])
    expect(findIssues(p.room, p.layouts.b.items)).toEqual([])
  })
  it('redimensionar mantém móveis junto da parede', () => {
    const p = blankProject()
    p.layouts.a.items = [makeItem('estante-alta', p.room.width - 40, 16)]
    const r = resizeRoom(p, p.room.width + 100, p.room.length)
    expect(itemBounds(r.layouts.a.items[0]).x1).toBeCloseTo(r.room.width)
  })
  it('porta nunca sai da parede', () => {
    expect(clampOpening(room, { ...room.door, offset: 999 }).offset).toBe(352)
  })
  it('agrupa iguais, separa acabamentos e usa o preço alterado', () => {
    const layout = {
      ...emptyLayout(),
      items: [makeItem('estante-alta'), makeItem('estante-alta'), makeItem('estante-alta', 0, 0, 0, { prateleiras: 'ebano' })],
    }
    expect(linesOf(layout, {}).map((l) => l.ids.length)).toEqual([2, 1])
    expect(totalOf(layout, { 'estante-alta': 100 })).toBe(300)
    expect(totalOf(layout, {})).toBe(basePrice('estante-alta') * 3)
  })
  it('área livre desconta os móveis e ignora o tapete', () => {
    expect(freeArea(room, [])).toBeCloseTo(12)
    expect(freeArea(room, [makeItem('mesa-120', 100, 100), makeItem('tapete', 200, 200)])).toBeCloseTo(11.28, 1)
  })
  it('recupera o que foi salvo e ignora lixo', () => {
    const p = sampleProject()
    expect(revive(JSON.parse(JSON.stringify(p)))).toEqual(p)
    expect(revive({ version: 9 })).toBeNull()
    const bad = JSON.parse(JSON.stringify(p))
    bad.layouts.a.items.push({ kind: 'sofa' })
    bad.room.door.offset = 'x'
    expect(revive(bad)!.layouts.a.items).toHaveLength(p.layouts.a.items.length)
  })
})

describe('lojas', () => {
  const offer: Offer = { store: 'Loja', product: 'Mesa', url: 'https://loja.com.br/mesa', price: 899, seen: '2026-12-14', size: [120, 60, 75] }
  it('toda peça do catálogo tem um caminho até a loja', () => {
    
    for (const k of CATALOG.filter((c) => !c.modules && !c.point)) {
      const links = storeLinks(k.id)
      expect(links.length, k.id).toBeGreaterThan(0)
      for (const l of links) expect(() => new URL(l.url)).not.toThrow()
    }
  })
  it('oferta cadastrada toma o lugar da busca', () => {
    expect(storeLinks('mesa-120', { 'mesa-120': [offer] })).toEqual([{ kind: 'offer', store: 'Loja', at: 'na Loja', url: offer.url, offer }])
    expect(storeLinks('cadeira', {}, null)).toEqual([])
  })
  it('ofertas cadastradas estão completas e apontam para peças que existem', () => {
    for (const [kind, list] of Object.entries(OFFERS)) {
      expect(CATALOG.some((k) => k.id === kind), kind).toBe(true)
      for (const o of list) expect(offerProblems(o), `${kind}: ${o.product}`).toEqual([])
    }
  })
  it('acusa cadastro com erro', () => {
    expect(offerProblems(offer)).toEqual([])
    expect(offerProblems({ ...offer, url: 'loja.com', price: 0, seen: '14/12/2026' })).toHaveLength(3)
    expect(offerProblems({ ...offer, price: undefined })).toEqual(['preço inválido'])
  })
  it('sem oferta, a peça ganha só a busca', () => {
    expect(storeLinks('mesa-120').map((l) => l.kind)).toEqual(['search'])
    expect(storeLinks('tapete').map((l) => l.kind)).toEqual(['search'])
    expect(storeLinks('mesa-120', { 'mesa-120': [offer] }).map((l) => l.kind)).toEqual(['offer'])
    expect(storeLinks('planejado')).toEqual([])
  })
  it('a busca leva a medida da peça e nenhum código de afiliado', () => {
    const [l] = storeLinks('mesa-120')
    expect(l).toMatchObject({ kind: 'search', store: 'Amazon', at: 'na Amazon' })
    expect([...new URL(l.url).searchParams.keys()]).toEqual(['k'])
    expect(new URL(l.url).searchParams.get('k')).toBe('mesa escritorio 120x60')
  })
})

describe('medida própria', () => {
  it('muda o volume, o nome e o encaixe', () => {
    const mesa = { ...makeItem('mesa-120', 200, 130), size: [140, 60, 110] as [number, number, number] }
    expect(shapeOf(mesa)).toMatchObject({ name: 'Mesa 140', w: 140, h: 110, surface: 110 })
    expect(itemBounds(mesa)).toMatchObject({ x0: 130, x1: 270 })
    expect(baseHeight(makeItem('luminaria-mesa', 200, 130), [mesa])).toBe(110)
    
    const gaveteiro = makeItem('gaveteiro', 240, 130)
    expect(types([makeItem('mesa-120', 200, 130), gaveteiro])).toEqual(['overlap'])
    expect(types([mesa, gaveteiro])).toEqual([])
  })
  it('na medida do catálogo, cada volume é igual ao da peça original', () => {
    for (const k of CATALOG) expect(shapeOf({ kind: k.id, size: [k.w, k.d, k.h] }), k.id).toEqual(k)
  })
  it('mantém a peça encostada na parede e o que está em cima dela', () => {
    const mesa = makeItem('mesa-160', 37.5, 130, 270)
    const lum = makeItem('luminaria-mesa', 22, 66, 290)
    const [m, l] = resizeItem([mesa, lum], mesa.id, [120, 60, 74], room)
    expect(itemBounds(m).x0).toBeCloseTo(0)
    expect(itemBounds(m).x1).toBeCloseTo(60)
    expect(baseHeight(l, [m, l])).toBe(74)
    expect(types([m, l])).toEqual([])
  })
  it('respeita os limites e esquece a medida igual à do catálogo', () => {
    const mesa = makeItem('mesa-120', 200, 130)
    const [big] = resizeItem([mesa], mesa.id, [9999, 60, 74], room)
    expect(big.size).toEqual([260, 60, 74])
    expect(resizeItem([big], mesa.id, [120, 60, 74], room)[0].size).toBeUndefined()
    const t = makeItem('tapete-redondo', 200, 150)
    expect(resizeItem([t], t.id, [180, 150, 1], room)[0].size).toEqual([180, 180, 1])
  })
  it('separa linhas e preços, e sobrevive ao salvamento', () => {
    const p = blankProject()
    const size = [140, 60, 74] as [number, number, number]
    p.layouts.a.items = [makeItem('mesa-120', 100, 40), { ...makeItem('mesa-120', 100, 140), size }]
    p.prices = { 'mesa-120@140x60x74': 1000 }
    expect(linesOf(p.layouts.a, p.prices).map((l) => l.unit)).toEqual([basePrice('mesa-120'), 1000])
    expect(revive(JSON.parse(JSON.stringify(p)))).toEqual(p)
    const bad = JSON.parse(JSON.stringify(p))
    bad.layouts.a.items[1].size = [140, 'x', 74]
    expect(revive(bad)!.layouts.a.items[1].size).toBeUndefined()
  })
  it('a busca na loja usa a medida nova', () => {
    expect(storeLinks('mesa-120', {}, undefined, [140, 60, 74])[0].url).toContain('140x60')
  })
})

describe('folha de montagem', () => {
  it('dá a distância de cada peça até as quatro paredes', () => {
    const layout = { ...emptyLayout(), items: [makeItem('mesa-120', 100, 30), makeItem('estante-alta', 384, 150, 90), makeItem('estante-alta', 384, 60, 90)] }
    const [mesa, e1, e2] = positionsOf(room, layout, {})
    expect(mesa).toMatchObject({ tag: '1', back: 'fundo', gap: { w: 40, e: 240, n: 0, s: 240 } })
    expect([e1.tag, e2.tag]).toEqual(['2.1', '2.2'])
    expect(e1.back).toBe('direita')
    expect(e1.gap.e).toBeCloseTo(0)
  })
  it('a soma das cotas de uma parede é o comprimento dela', () => {
    expect(wallChain(room, 's')).toEqual([0, 310, 390, 400])
    expect(wallChain(room, 'w')).toEqual([])
  })
  it('cota no desenho não cruza outra peça', () => {
    const livre = makeItem('gaveteiro', 150, 100)
    const label = { w: 20, h: 9 }
    expect(gapLines(room, [livre], label).map((g) => g.cm).sort((a, b) => a - b)).toEqual([76, 130])
    const meio = makeItem('estante-alta', 60, 100, 90)
    const g = gapLines(room, [livre, meio], label).find((x) => x.id === livre.id && x.from.y === x.to.y)!
    expect(g.cm).toBe(230)
  })
  it('escolhe uma escala de escalímetro que cabe no A4', () => {
    expect(scaleFor(300, 300, { w: 150, h: 150 })).toBe(20)
    expect(scaleFor(301, 300, { w: 150, h: 150 })).toBe(25)
    for (const [w, l] of [[180, 180], [320, 280], [700, 180], [180, 700], [700, 700]]) {
      for (const swing of ['in', 'out'] as const) {
        const p = resizeRoom(blankProject(), w, l)
        p.room.door.swing = swing
        const page = pageFor(p)
        const [pw, ph] = page.orientation === 'landscape' ? [297, 210] : [210, 297]
        expect((page.w * 10) / page.scale, `${w}x${l}`).toBeLessThan(pw - 24)
        expect((page.h * 10) / page.scale, `${w}x${l}`).toBeLessThan(ph - 24)
      }
    }
  })
  it('gera planta, tabelas e paredes para cada alternativa com móveis', () => {
    
    expect(assemblyPdf(sampleProject()).getNumberOfPages()).toBe(16)
    const p = sampleProject()
    p.layouts.b = emptyLayout()
    p.layouts.a.items = p.layouts.a.items.slice(0, 5)
    
    expect(assemblyPdf(p).getNumberOfPages()).toBe(7)
    expect(assemblyPdf(blankProject()).getNumberOfPages()).toBe(2)
  })
  it('põe a legenda da planta onde sobra espaço, sem diminuir a escala', () => {
    const p = sampleProject()
    expect(pageFor(p)).toMatchObject({ orientation: 'portrait', scale: 25, legend: 'below' })
    expect(pageFor(blankProject()).legend).toBeNull()
    const wide = resizeRoom(sampleProject(), 700, 180)
    expect(pageFor(wide).legend).not.toBe('below')
  })
})

describe('peça de parede', () => {
  const quadro = () => makeItem('quadro', 60, 1.5)
  it('fica presa na parede, sem passar do canto nem do teto', () => {
    expect(hang(quadro(), room, 'e', 5, 400)).toMatchObject({ x: 398.5, y: 25, rot: 90, up: 190 })
    expect(hang(quadro(), room, 's', 900)).toMatchObject({ x: 375, y: 298.5, rot: 180 })
  })
  it('não bate no móvel baixo embaixo dela, só no alto', () => {
    expect(types([quadro(), makeItem('mesa-120', 60, 30)])).toEqual([])
    expect(types([quadro(), makeItem('estante-alta', 60, 16)])).toEqual(['overlap'])
    expect(types([{ ...quadro(), up: 185 }, makeItem('estante-alta', 60, 16)])).toEqual([])
  })
  it('avisa em cima da janela ou no vão da porta, e aceita o ar-condicionado acima delas', () => {
    expect(types([makeItem('quadro', 200, 1.5)])).toEqual(['window'])
    expect(types([hang(quadro(), room, 's', 350)])).toEqual(['door'])
    expect(types([makeItem('ar-condicionado', 200, 10)])).toEqual([])
    expect(types([hang(makeItem('ar-condicionado'), room, 's', 350)])).toEqual([])
  })
  it('dá a volta nas quatro paredes e mantém a altura', () => {
    let i: Item = { ...quadro(), up: 100 }
    const rots = [0, 1, 2, 3].map(() => (i = nextWall(i, room)).rot)
    expect(rots).toEqual([90, 180, 270, 0])
    expect(elevation(i)).toBe(100)
  })
  it('imã alinha com o móvel embaixo e com a altura da vizinha', () => {
    const mesa = makeItem('mesa-120', 80, 30)
    const vizinha = { ...makeItem('quadro', 160, 1.5), up: 130 }
    expect(snapHang({ ...makeItem('quadro', 77, 1.5), up: 133 }, room, [mesa, vizinha])).toMatchObject({ x: 80, up: 130 })
  })
  it('o quadro novo vai para cima da mesa encostada e o conflito se resolve na parede', () => {
    const sem = { ...room, window: { ...room.window, wall: 'w' as const, offset: 150 } }
    const mesa = makeItem('mesa-120', 90, 30)
    const { layout, fits } = addItem({ ...emptyLayout(), items: [mesa] }, sem, 'quadro')
    expect(fits).toBe(true)
    expect(layout.items[1]).toMatchObject({ x: 90, rot: 0 })
    const livre = nearestFree(makeItem('quadro', 200, 1.5), room, [])!
    expect(types([livre])).toEqual([])
    expect([0, 90, 180, 270]).toContain(livre.rot)
  })
  it('continua na parede quando o cômodo ou a medida mudam, e sobrevive ao salvamento', () => {
    const p = blankProject()
    p.layouts.a.items = [hang(quadro(), p.room, 'e', 60, 140)]
    const maior = resizeRoom(p, 420, 280)
    expect(itemBounds(maior.layouts.a.items[0]).x1).toBe(420)
    const [largo] = resizeItem(p.layouts.a.items, p.layouts.a.items[0].id, [120, 5, 90], p.room)
    expect(itemBounds(largo)).toMatchObject({ x1: 320, y0: 0 })
    expect(elevation(revive(JSON.parse(JSON.stringify(p)))!.layouts.a.items[0])).toBe(140)
  })
  it('não ocupa piso', () => {
    expect(freeArea(room, [makeItem('ar-condicionado', 100, 10)])).toBe(freeArea(room, []))
  })
})

describe('escrivaninhas e objetos', () => {
  it('a cadeira nova fica no vão, fora do gaveteiro, também espelhada', () => {
    for (const flip of [false, true]) {
      const mesa = { ...makeItem('escrivaninha-gavetas', 200, 150), flip }
      const { layout, fits } = addItem({ ...emptyLayout(), items: [mesa] }, room, 'cadeira')
      expect(fits).toBe(true)
      expect(types(layout.items)).toEqual([])
      expect(Math.sign(layout.items[1].x - 200)).toBe(flip ? 1 : -1)
    }
  })
  it('notebook, monitor, cafeteira e vaso sobem na mesa sem se sobrepor', () => {
    let layout = { ...emptyLayout(), items: [makeItem('mesa-160', 100, 250, 180)] }
    for (const k of ['monitor', 'notebook', 'cafeteira', 'planta-mesa', 'vaso']) {
      const r = addItem(layout, room, k)
      expect(r.fits, k).toBe(true)
      layout = r.layout
    }
    expect(types(layout.items)).toEqual([])
    for (const i of layout.items.slice(1)) expect(baseHeight(i, layout.items), i.kind).toBe(74)
  })
})

describe('móveis de escritório', () => {
  const novas = ['mesa-redonda', 'mesa-apoio', 'cadeira-visita', 'poltrona', 'prateleira', 'armario-alto', 'armario-baixo', 'armario-aereo', 'arquivo', 'quadro-branco', 'impressora']
  it('cada peça nova acha lugar num cômodo com mesa, sem aviso', () => {
    for (const k of novas) {
      const { layout, fits } = addItem({ ...emptyLayout(), items: [makeItem('mesa-120', 200, 30)] }, room, k)
      expect(fits, k).toBe(true)
      expect(types(layout.items), k).toEqual([])
    }
  })
  it('a mesa de apoio não chama a cadeira, a redonda chama', () => {
    const perto = (kind: string) => {
      const { layout } = addItem({ ...emptyLayout(), items: [makeItem(kind, 200, 150)] }, room, 'cadeira')
      return Math.hypot(layout.items[1].x - 200, layout.items[1].y - 150)
    }
    expect(perto('mesa-redonda')).toBeLessThan(85)
    expect(perto('mesa-apoio')).toBeGreaterThan(90)
  })
  it('o armário aéreo e a prateleira ficam acima da mesa sem bater nela', () => {
    const items = [makeItem('mesa-120', 60, 30), makeItem('armario-aereo', 60, 16), makeItem('prateleira', 60, 11)]
    expect(types(items.slice(0, 2))).toEqual([])
    expect(types([items[0], items[2]])).toEqual([])
  })
})
