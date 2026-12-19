import { addItem, blankProject, emptyLayout, sampleProject } from './project'
import type { Item, Layout, Project, Room } from './types'

export interface Template {
  id: string
  name: string
  
  text: string
  build: () => Project
}

type Pick = string | [string, Partial<Item>]

const furnish = (room: Room, picks: Pick[], look: Partial<Layout> = {}): Layout => {
  let layout = { ...emptyLayout(), ...look }
  for (const p of picks) {
    const [kind, patch] = typeof p === 'string' ? [p, {}] : p
    const next = addItem(layout, room, kind)
    layout = next.layout
    if (patch.finish) {
      layout.items = layout.items.map((i) => (i.id === next.id ? { ...i, finish: { ...i.finish, ...patch.finish } } : i))
    }
  }
  return layout
}

const project = (name: string, room: Room, picks: Pick[], look?: Partial<Layout>): Project => {
  const p = blankProject()
  return { ...p, name, room, layouts: { a: furnish(room, picks, look), b: emptyLayout() } }
}

export const TEMPLATES: Template[] = [
  {
    id: 'em-branco', name: 'Em branco', text: 'Só o cômodo: comece pelas suas medidas.',
    build: () => ({ ...blankProject() }),
  },
  {
    id: 'canto', name: 'Canto compacto', text: 'Escrivaninha e notebook num cômodo pequeno.',
    build: () => project('Canto compacto', {
      width: 220, length: 260,
      door: { wall: 's', offset: 170, width: 70, hinge: 'end', swing: 'in' },
      window: { wall: 'n', offset: 110, width: 100 },
    }, [
      ['escrivaninha', { finish: { corpo: 'freijo' } }], 'cadeira', 'notebook', 'luminaria-mesa',
      ['estante-baixa', { finish: { prateleiras: 'freijo' } }], 'planta-espada', 'quadro', 'tomada', 'interruptor',
    ], { paint: 'nevoa' }),
  },
  {
    id: 'dois-monitores', name: 'Dois monitores', text: 'Mesa larga, duas telas e arquivo à mão.',
    build: () => project('Dois monitores', {
      width: 320, length: 300,
      door: { wall: 's', offset: 270, width: 80, hinge: 'end', swing: 'in' },
      window: { wall: 'w', offset: 150, width: 140 },
    }, [
      'mesa-160', 'cadeira', 'monitor', 'monitor', 'luminaria-mesa', 'gaveteiro', 'estante-alta',
      'tapete', 'planta-piso', 'tomada', 'tomada', 'rede', 'interruptor', 'ponto-luz',
    ]),
  },
  {
    id: 'mesa-l', name: 'Mesa em L', text: 'Canto de trabalho com bastante tampo e estante.',
    build: () => project('Mesa em L', {
      width: 300, length: 300,
      door: { wall: 's', offset: 250, width: 80, hinge: 'end', swing: 'in' },
      window: { wall: 'e', offset: 150, width: 120 },
    }, [
      'mesa-l', 'cadeira', 'monitor', 'notebook', 'estante-alta', 'luminaria-piso', 'tapete-redondo',
      'planta-piso', 'quadro-largo', 'tomada', 'interruptor',
    ], { floor: 'piso-tauari' }),
  },
  {
    id: 'planejado', name: 'Bancada planejada', text: 'Móvel sob medida com vão para a cadeira e armário aéreo.',
    build: () => project('Bancada planejada', {
      width: 280, length: 260,
      door: { wall: 's', offset: 230, width: 80, hinge: 'end', swing: 'in' },
      window: { wall: 'e', offset: 130, width: 120 },
    }, ['planejado', 'planejado-aereo', 'cadeira', 'monitor', 'notebook', 'luminaria-piso', 'tomada', 'tomada', 'interruptor']),
  },
  {
    id: 'exemplo', name: 'Escritório do quarto', text: 'O exemplo do Croqui, com duas alternativas para comparar.',
    build: sampleProject,
  },
]

export const templateOf = (id: string) => TEMPLATES.find((t) => t.id === id)
