import { describe, expect, it } from 'vitest'
import { addItem, emptyLayout, sampleProject } from '../src/model/project'
import { itemBounds } from '../src/model/rules'
import { shots, viewpoints } from '../src/model/viewpoint'

describe('de onde a foto é tirada', () => {
  const { room, layouts } = sampleProject()
  it('fica dentro do cômodo, abaixo do teto', () => {
    for (const e of viewpoints(room, layouts.a.items)) {
      expect(e.x > 0 && e.x < room.width && e.y > 0 && e.y < room.length).toBe(true)
      expect(e.h).toBeLessThan(200)
    }
  })
  it('o primeiro lugar não fica dentro de um móvel alto', () => {
    let layout = emptyLayout()
    for (const k of ['mesa-120', 'cadeira', 'estante-alta', 'estante-alta']) layout = addItem(layout, room, k).layout
    const [best] = viewpoints(room, layout.items)
    for (const i of layout.items.filter((x) => x.kind === 'estante-alta')) {
      const b = itemBounds(i)
      expect(best.x > b.x0 && best.x < b.x1 && best.y > b.y0 && best.y < b.y1).toBe(false)
    }
  })
  it('todo ângulo oferecido mostra uma mesa', () => {
    const desks = layouts.a.items.filter((i) => i.kind.startsWith('mesa'))
    for (const e of viewpoints(room, layouts.a.items)) {
      const off = desks.map((m) => {
        const d = Math.atan2(m.y - e.y, m.x - e.x) - Math.atan2(e.at.y - e.y, e.at.x - e.x)
        return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))
      })
      expect(Math.min(...off)).toBeLessThan(0.7)
    }
  })
  it('um pedido mostra o cômodo, o outro lado e a mesa de perto, tudo de dentro', () => {
    const list = shots(room, layouts.a.items)
    expect(list.map((s) => s.name)).toEqual(['Vista geral', 'Outro ângulo', 'Perto da mesa'])
    for (const { eye } of list) expect(eye.x > 0 && eye.x < room.width && eye.y > 0 && eye.y < room.length).toBe(true)
    expect(list[0].eye).not.toEqual(list[1].eye)
    expect(shots(room, []).length).toBeGreaterThan(0)
  })
  it('olha para o lado da mesa e funciona sem móvel nenhum', () => {
    const mesa = layouts.a.items.find((i) => i.kind.startsWith('mesa'))!
    const [e] = viewpoints(room, layouts.a.items)
    const dot = (mesa.x - e.x) * (e.at.x - e.x) + (mesa.y - e.y) * (e.at.y - e.y)
    expect(dot).toBeGreaterThan(0)
    expect(viewpoints(room, []).length).toBeGreaterThan(0)
  })
})
