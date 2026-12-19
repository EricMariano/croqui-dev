import { describe, expect, it } from 'vitest'
import { CATALOG } from '../src/model/catalog'
import { buildFromPlan, composeSystem, composeUser, PLAN_SCHEMA, revivePlan, roomOf } from '../src/model/compose'
import { defaultRoom } from '../src/model/project'
import { findIssues, heightsOf, openingsClash } from '../src/model/rules'

const plan = {
  name: 'Edição de vídeo', note: 'Mesa em L no canto, com as duas telas de frente para a parede.',
  room: { width: 260, length: 300, ceiling: 270, door: 's', window: 'e' },
  pieces: ['mesa-l', 'cadeira', 'monitor', 'monitor', 'estante-alta', 'luminaria-piso', 'tomada', 'tomada', 'rede'],
  floor: 'piso-tauari', paint: 'branco-gelo',
}

describe('montar por texto', () => {
  it('lê o plano e monta sem conflito, no cômodo pedido', () => {
    const p = revivePlan(plan)!
    const { project, missed } = buildFromPlan(p)
    expect(project.room.width).toBe(260)
    expect(project.room.length).toBe(300)
    expect(heightsOf(project.room).ceiling).toBe(270)
    expect(project.room.window.wall).toBe('e')
    expect(openingsClash(project.room)).toBe(false)
    expect(project.layouts.a.floor).toBe('piso-tauari')
    expect(project.layouts.a.items.filter((i) => i.kind === 'monitor')).toHaveLength(2)
    expect(missed).toEqual([])
    expect(findIssues(project.room, project.layouts.a.items).filter((i) => !i.soft)).toEqual([])
  })

  it('aceita resposta com texto em volta e corta o que não existe', () => {
    const p = revivePlan(`Claro! \`\`\`json\n${JSON.stringify({ ...plan, pieces: ['mesa-120', 'nave-espacial', 'poltrona', 'cadeira'] })}\n\`\`\``)!
    expect(p.pieces).toEqual(['mesa-120', 'poltrona', 'cadeira'])
  })

  it('segura medidas e paredes fora do limite', () => {
    const p = revivePlan({ ...plan, room: { width: 5000, length: 10, ceiling: 999, door: 'w', window: 'w' }, floor: 'marmore', name: '' })!
    expect(p.room).toMatchObject({ width: 700, length: 180, ceiling: 400, door: 'w' })
    expect(p.room.window).not.toBe('w')
    expect(p.floor).toBe('piso-carvalho')
    expect(p.name).toBe('Projeto montado pela IA')
    expect(openingsClash(roomOf(p.room))).toBe(false)
  })

  it('recusa resposta sem peça nenhuma ou quebrada', () => {
    expect(revivePlan({ ...plan, pieces: [] })).toBeNull()
    expect(revivePlan('não sei')).toBeNull()
    expect(revivePlan(null)).toBeNull()
  })

  it('deixa de fora o que não cabe e avisa', () => {
    const tiny = revivePlan({ ...plan, room: { ...plan.room, width: 180, length: 180 }, pieces: ['mesa-160', 'cadeira', 'estante-alta', 'estante-alta', 'estante-alta', 'estante-alta', 'estante-alta', 'estante-alta', 'estante-alta', 'estante-alta'] })!
    const { project, missed } = buildFromPlan(tiny)
    expect(missed.length).toBeGreaterThan(0)
    expect(findIssues(project.room, project.layouts.a.items).filter((i) => !i.soft)).toEqual([])
  })

  it('mantém o cômodo atual quando a pessoa pede', () => {
    const room = { ...defaultRoom(), width: 410 }
    const { project } = buildFromPlan(revivePlan(plan)!, room)
    expect(project.room).toBe(room)
    expect(composeUser('  quero estudar  ', room)).toContain('410 × 280 cm')
  })

  it('o catálogo inteiro vai nas instruções e no formato', () => {
    const system = composeSystem()
    for (const k of CATALOG) expect(system).toContain(`${k.id}: `)
    expect(PLAN_SCHEMA.properties.pieces.items.enum).toEqual(CATALOG.map((k) => k.id))
  })
})
