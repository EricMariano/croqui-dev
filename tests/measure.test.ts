import { describe, expect, it } from 'vitest'
import { applyMeasures, measuresOf, type Measures } from '../src/model/measure'
import { pointsOf } from '../src/model/assembly'
import { blankProject, makeItem, sampleProject } from '../src/model/project'
import { hang } from '../src/model/placement'
import { findIssues, heightsOf } from '../src/model/rules'
import { isApple } from '../src/app/ar-ruler'

const base: Measures = {
  width: 300, length: 260, ceiling: 270,
  door: { width: 80, from: 20, hinge: 'esquerda', swing: 'in', height: 210 },
  window: { wall: 'e', width: 120, from: 50, sill: 100, height: 110 },
}

describe('medir passo a passo', () => {
  it('monta o cômodo com a porta atrás de quem mediu', () => {
    const p = applyMeasures(blankProject(), base)
    expect([p.room.width, p.room.length]).toEqual([300, 260])
    expect(p.room.door).toMatchObject({ wall: 's', offset: 60, width: 80, hinge: 'start', swing: 'in' })
    
    expect(p.room.window).toMatchObject({ wall: 'e', offset: 110, width: 120 })
    expect(heightsOf(p.room)).toEqual({ ceiling: 270, door: 210, sill: 100, windowTop: 210 })
  })
  it('na parede da esquerda e na da porta a medida vem do outro lado do eixo', () => {
    const left = applyMeasures(blankProject(), { ...base, window: { ...base.window, wall: 'w' } })
    expect(left.room.window.offset).toBe(260 - 110)
    const back = applyMeasures(blankProject(), { ...base, door: { ...base.door, from: 200 }, window: { ...base.window, wall: 's', from: 30, width: 60 } })
    expect(back.room.window.offset).toBe(300 - 60)
  })
  it('ler e aplicar de novo não muda nada', () => {
    const p = applyMeasures(blankProject(), base)
    for (const wall of ['n', 'e', 's', 'w'] as const) {
      const q = applyMeasures(p, { ...base, window: { ...base.window, wall } })
      expect(measuresOf(q)).toEqual({ ...base, window: { ...base.window, wall } })
    }
  })
  it('a medida da janela segue a mesma regra da tabela de pontos da folha', () => {
    let p = applyMeasures(blankProject(), { ...base, window: { ...base.window, wall: 'w', from: 40, width: 100 } })
    
    const tomada = hang(makeItem('tomada'), p.room, 'w', p.room.window.offset)
    const [row] = pointsOf(p.room, { ...p.layouts.a, items: [tomada] }, {})
    expect(row.wall).toBe('w')
    expect(row.from).toBe(40 + 100 / 2)
  })
  it('limita o que não cabe e mantém os móveis do exemplo dentro', () => {
    const p = applyMeasures(sampleProject(), { ...base, width: 9000, door: { ...base.door, from: 5000 } })
    expect(p.room.width).toBe(700)
    expect(p.room.door.offset).toBeLessThanOrEqual(700 - 48)
    expect(findIssues(p.room, p.layouts.a.items).filter((i) => i.type === 'outside')).toEqual([])
  })
})

describe('aviso do app Medidas', () => {
  it('reconhece iPhone, iPad e iPad que se diz Mac', () => {
    expect(isApple('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/130', 'iPhone', 5)).toBe(true)
    expect(isApple('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 'iPad', 5)).toBe(true)
    expect(isApple('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', 'MacIntel', 5)).toBe(true)
  })
  it('deixa de fora Mac de mesa e Android', () => {
    expect(isApple('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', 'MacIntel', 0)).toBe(false)
    expect(isApple('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130 Mobile', 'Linux armv8l', 5)).toBe(false)
  })
})
