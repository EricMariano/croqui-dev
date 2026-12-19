import { jsPDF } from 'jspdf'
import { describe, expect, it, vi } from 'vitest'
import { quotePdf } from '../src/pdf/quote'
import { Sheet } from '../src/pdf/sheet'
import { emptyRequest, plannedLines, quoteMessage, reviveRequest } from '../src/model/quote'
import { templateOf } from '../src/model/templates'
import { sampleProject } from '../src/model/project'

const planned = () => templateOf('planejado')!.build()

const written = (make: () => unknown) => {
  const spy = vi.spyOn(Sheet.prototype, 'text')
  make()
  const all = spy.mock.calls.map((c) => String(c[0])).join('\n')
  spy.mockRestore()
  return all
}

describe('pedido de orçamento ao marceneiro', () => {
  it('acha os planejados com o número da planta', () => {
    const p = planned()
    const list = plannedLines(p.layouts[p.active], p.prices)
    expect(list.length).toBeGreaterThan(0)
    expect(list.every((l) => l.line.shape.modules)).toBe(true)
    expect(plannedLines(sampleProject().layouts.a, {})).toEqual([])
  })
  it('lê o que veio do navegador com limites', () => {
    const r = reviveRequest({ name: '  Ana   Clara ', contact: 'x'.repeat(200), when: 'ontem', notes: 7, price: 'sim' })
    expect(r).toEqual({ ...emptyRequest(), name: 'Ana Clara', contact: 'x'.repeat(80) })
    expect(reviveRequest(null)).toEqual(emptyRequest())
  })
  it('monta a carta na frente, com planta, paredes e fichas sem preço', () => {
    const p = planned()
    let doc!: jsPDF
    const all = written(() => { doc = quotePdf(p, p.active, { ...emptyRequest(), name: 'Ana', place: 'Pinheiros, São Paulo', notes: 'Prefiro MDF branco.' }) })
    const pages = doc.getNumberOfPages()
    const n = plannedLines(p.layouts[p.active], p.prices).length
    
    expect(pages).toBeGreaterThanOrEqual(3 + n * 2)
    expect(all).toContain('Pedido de or')
    expect(all).toContain('Pinheiros')
    expect(all).not.toContain('Estimativa do Croqui')
    expect(written(() => quotePdf(p, p.active, { ...emptyRequest(), price: true }))).toContain('Estimativa do Croqui')
    
    expect(all).toMatch(/ferragens: página \d+/)
  })
  it('a mensagem diz quantos móveis e onde, sem gênero', () => {
    expect(quoteMessage({ ...emptyRequest(), name: 'Ana', place: 'Recife' }, 2)).toBe(
      'Olá! Gostaria de um orçamento para 2 móveis planejados de home office. O projeto, as medidas e a lista de peças estão no PDF anexo. Fica em Recife. Desde já, agradeço. Ana')
  })
})
