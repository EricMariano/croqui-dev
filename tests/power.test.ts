import { describe, expect, it } from 'vitest'
import { orderOf, pointsOf, positionsOf, tagsOf } from '../src/model/assembly'
import { CATALOG, furnitureOf, kindOf } from '../src/model/catalog'
import { elevationsOf } from '../src/model/elevation'
import { addItem, emptyLayout, makeItem } from '../src/model/project'
import { baseHeight, elevation, findIssues, linesOf, totalOf, wallOf } from '../src/model/rules'
import { hang } from '../src/model/placement'
import type { Item, Layout, Room } from '../src/model/types'

const room: Room = {
  width: 400, length: 300,
  door: { wall: 's', offset: 350, width: 80, hinge: 'end', swing: 'in' },
  window: { wall: 'n', offset: 200, width: 120 },
}
const layoutOf = (items: Item[]): Layout => ({ ...emptyLayout(), items })
const onWall = (kind: string, wall: 'n' | 'e' | 's' | 'w', along: number, up?: number) => hang(makeItem(kind), room, wall, along, up)

const desk = () => makeItem('mesa-120', 30, 150, 270)

describe('pontos de elétrica e rede', () => {
  it('ficam na altura de costume, medida até o centro', () => {
    const center = (kind: string) => elevation(onWall(kind, 'w', 150)) + kindOf(kind).h / 2
    expect(center('tomada')).toBe(30)
    expect(center('interruptor')).toBe(110)
    expect(center('rede')).toBe(30)
  })

  it('o ponto de luz fica rente ao teto que a pessoa informou', () => {
    const luz = makeItem('ponto-luz', 200, 150)
    expect(baseHeight(luz, [luz], 280)).toBe(280 - kindOf('ponto-luz').h)
  })

  it('não entram na lista de compras, no total nem na contagem de móveis', () => {
    const items = [desk(), onWall('tomada', 'w', 100), makeItem('ponto-luz', 200, 150)]
    const layout = layoutOf(items)
    expect(linesOf(layout, {}).map((l) => l.kind)).toEqual(['mesa-120'])
    expect(totalOf(layout, {})).toBe(totalOf(layoutOf([items[0]]), {}))
    expect(furnitureOf(items)).toHaveLength(1)
  })

  it('tomada atrás da mesa não é sobreposição', () => {
    const items = [desk(), onWall('tomada', 'w', 150)]
    expect(findIssues(room, items).filter((i) => !i.soft)).toEqual([])
  })

  it('duas tomadas no mesmo lugar se sobrepõem', () => {
    const issues = findIssues(room, [onWall('tomada', 'w', 150), onWall('tomada', 'w', 152)])
    expect(issues.map((i) => i.type)).toContain('overlap')
  })

  it('tomada no vão da porta é avisada', () => {
    const issues = findIssues(room, [onWall('tomada', 's', 350)])
    expect(issues.some((i) => i.type === 'door')).toBe(true)
  })

  it('todos os pontos entram sem conflito em um cômodo vazio', () => {
    for (const k of CATALOG.filter((k) => k.point)) {
      const { layout, fits } = addItem(emptyLayout(), room, k.id)
      expect(fits, k.id).toBe(true)
      expect(findIssues(room, layout.items).filter((i) => !i.soft), k.id).toEqual([])
    }
  })
})

describe('avisos de elétrica', () => {
  it('só aparecem depois que a pessoa marca algum ponto', () => {
    expect(findIssues(room, [desk()])).toEqual([])
    const far = onWall('tomada', 'e', 150)
    const issues = findIssues(room, [desk(), far])
    expect(issues.map((i) => i.text)).toContain('Mesa 120 sem tomada por perto')
    expect(issues.every((i) => i.soft)).toBe(true)
  })

  it('uma tomada perto da mesa resolve', () => {
    expect(findIssues(room, [desk(), onWall('tomada', 'w', 220)]).filter((i) => i.type === 'power')).toEqual([])
  })

  it('o ar-condicionado pede tomada alta', () => {
    const ar = onWall('ar-condicionado', 'e', 150)
    const low = onWall('tomada', 'e', 220)
    expect(findIssues(room, [ar, low]).map((i) => i.text)).toContain('Ar-condicionado sem tomada alta por perto')
    const high = onWall('tomada', 'e', 220, 205)
    expect(findIssues(room, [ar, high]).filter((i) => i.type === 'power')).toEqual([])
  })

  it('avisa quando a tomada fica atrás do armário', () => {
    const shelf = makeItem('armario-alto', 21, 150, 270)
    const t = onWall('tomada', 'w', 150)
    expect(findIssues(room, [shelf, t]).map((i) => i.text)).toContain('Tomada fica atrás de Armário alto')
  })
})

describe('pontos na folha', () => {
  const items = [
    desk(), onWall('tomada', 'w', 120), onWall('tomada', 'n', 40), onWall('interruptor', 's', 290),
    onWall('rede', 'w', 180), makeItem('ponto-luz', 120, 140),
  ]
  const layout = layoutOf(items)

  it('cada tipo tem o seu código, contado a partir da parede do fundo', () => {
    const tags = tagsOf(layout, {})
    expect(tags.get(items[0].id)).toBe('1')
    expect(tags.get(items[2].id)).toBe('T1')
    expect(tags.get(items[1].id)).toBe('T2')
    expect(tags.get(items[3].id)).toBe('I1')
    expect(tags.get(items[4].id)).toBe('R1')
    expect(tags.get(items[5].id)).toBe('L1')
  })

  it('mede do canto esquerdo de quem olha a parede de frente', () => {
    const rows = pointsOf(room, layout, {})
    const at = (tag: string) => rows.find((r) => r.tag === tag)!
    expect(at('T1')).toMatchObject({ wall: 'n', from: 40, height: 30 })
    
    expect(at('T2')).toMatchObject({ wall: 'w', from: 180, height: 30 })
    expect(at('I1')).toMatchObject({ wall: 's', from: 110, height: 110 })
    expect(at('L1')).toMatchObject({ wall: null, left: 120, back: 140 })
  })

  it('ficam fora da tabela de móveis e entram na vista da parede', () => {
    expect(positionsOf(room, layout, {}).map((p) => p.item.kind)).toEqual(['mesa-120'])
    const views = elevationsOf(room, layout, {})
    const left = views.find((v) => v.wall === 'w')!
    expect(left.points.map((p) => p.tag)).toEqual(['T2', 'R1'])
    expect(left.pieces.some((p) => p.item.kind === 'tomada')).toBe(false)
    expect(views.find((v) => v.wall === 'e')).toBeUndefined()
  })

  it('a parede com um ponto só já ganha vista', () => {
    const wallOnly = layoutOf([onWall('rede', 'e', 100)])
    expect(elevationsOf(room, wallOnly, {}).map((v) => v.wall)).toContain('e')
    expect(wallOf(wallOnly.items[0])).toBe('e')
  })
})

describe('folha com pontos', () => {
  it('gera a folha com a tabela dos pontos e a vista da parede que só tem tomada', async () => {
    const { assemblyPdf } = await import('../src/pdf/assembly')
    const project = { ...(await import('../src/model/project')).blankProject(), room }
    project.layouts.a = layoutOf([desk(), onWall('tomada', 'w', 200), onWall('rede', 'e', 100), makeItem('ponto-luz', 200, 150)])
    const doc = assemblyPdf(project)
    
    expect(doc.getNumberOfPages()).toBe(8)
  })
})

describe('capa da folha', () => {
  it('resume o que cada profissional vai fazer', () => {
    const layout = layoutOf([
      desk(), makeItem('cadeira', 100, 150, 90), onWall('tomada', 'w', 100), onWall('tomada', 'w', 200),
      onWall('interruptor', 's', 290), makeItem('ponto-luz', 90, 150), makeItem('planejado', 200, 27.5),
    ])
    const o = orderOf(layout, {})
    expect(o.pieces).toBe(3)
    expect(o.points).toBe('2 tomadas, 1 interruptor, 1 ponto de luz')
    expect(o.planned).toBe(1)
    expect(o.total).toBe(totalOf(layout, {}))
  })
})

describe('acessórios de mesa', () => {
  const kinds = ['braco-monitor', 'suporte-notebook', 'teclado-mouse', 'caixas-som', 'suporte-headset', 'ring-light']
  it('sobem no tampo da mesa', async () => {
    const { supportOf } = await import('../src/model/rules')
    for (const kind of kinds) {
      const d = makeItem('mesa-160', 200, 38)
      const { layout, fits } = addItem(layoutOf([d]), room, kind)
      expect(fits, kind).toBe(true)
      expect(supportOf(layout.items[1], layout.items)?.id, kind).toBe(d.id)
    }
  })
  it('teclado na frente do monitor, sem bater nele', () => {
    let layout = layoutOf([makeItem('mesa-160', 200, 38)])
    for (const kind of ['braco-monitor', 'teclado-mouse', 'caixas-som']) layout = addItem(layout, room, kind).layout
    const [, arm, keys, speakers] = layout.items
    expect(keys.y).toBeGreaterThan(arm.y)
    expect(speakers.y).toBeLessThan(keys.y)
    expect(findIssues(room, layout.items).filter((i) => !i.soft)).toEqual([])
  })
})

describe('orçamento', () => {
  it('diz quanto sobra ou passa, e só existe quando a pessoa define', async () => {
    const { budgetLeft } = await import('../src/model/rules')
    const { blankProject, revive } = await import('../src/model/project')
    const p = blankProject()
    p.layouts.a = layoutOf([desk()])
    const total = totalOf(p.layouts.a, {})
    expect(budgetLeft(p, p.layouts.a)).toBeNull()
    expect(budgetLeft({ ...p, budget: total + 100 }, p.layouts.a)).toBe(100)
    expect(budgetLeft({ ...p, budget: total - 50 }, p.layouts.a)).toBe(-50)
    expect(revive({ ...p, budget: 3000.4 })!.budget).toBe(3000)
    expect(revive({ ...p, budget: -5 })!.budget).toBeUndefined()
    expect(revive({ ...p, budget: 'muito' })!.budget).toBeUndefined()
  })
})

describe('modelos prontos', () => {
  it('nascem sem conflito e com tomada perto da mesa', async () => {
    const { TEMPLATES } = await import('../src/model/templates')
    expect(TEMPLATES[0].id).toBe('em-branco')
    for (const t of TEMPLATES) {
      const p = t.build()
      for (const key of ['a', 'b'] as const) {
        const items = p.layouts[key].items
        expect(findIssues(p.room, items).filter((i) => !i.soft || i.type === 'power'), `${t.id} ${key}`).toEqual([])
      }
    }
  })
  it('cada vez é um projeto novo, com peças novas', async () => {
    const { templateOf } = await import('../src/model/templates')
    const a = templateOf('dois-monitores')!.build()
    const b = templateOf('dois-monitores')!.build()
    expect(a.layouts.a.items.length).toBeGreaterThan(8)
    expect(a.layouts.a.items[0].id).not.toBe(b.layouts.a.items[0].id)
  })
})
