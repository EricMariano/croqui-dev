import { describe, expect, it } from 'vitest'
import { isStarter, put, reviveShelf, withId, type Shelved } from '../src/app/library'
import { blankProject, makeItem, revive, sampleProject } from '../src/model/project'

const entry = (id: string, at: number): Shelved => ({ id, project: { ...blankProject(), id, name: id }, at })

describe('prateleira de projetos', () => {
  it('cada projeto ganha identidade, e o id sobrevive ao salvar', () => {
    const p = withId(blankProject())
    expect(p.id).toMatch(/^[a-z0-9]{4,40}$/)
    expect(withId(p)).toBe(p)
    expect(revive(JSON.parse(JSON.stringify(p)))!.id).toBe(p.id)
    expect(revive({ ...p, id: '../x' })!.id).toBeUndefined()
  })
  it('ignora lixo e repetidos, e põe o mais recente primeiro', () => {
    const list = reviveShelf([entry('aaaa', 1), { id: 'bbbb', project: { lixo: 1 } }, entry('aaaa', 5), entry('cccc', 3), null])
    expect(list.map((s) => s.id)).toEqual(['cccc', 'aaaa'])
    expect(put(list, entry('aaaa', 9)).map((s) => s.id)).toEqual(['aaaa', 'cccc'])
  })
  it('o exemplo e o cômodo vazio não são projetos a guardar', () => {
    expect(isStarter(sampleProject())).toBe(true)
    expect(isStarter(blankProject())).toBe(true)
    const p = sampleProject()
    expect(isStarter({ ...p, layouts: { ...p.layouts, a: { ...p.layouts.a, items: [makeItem('cadeira', 90, 90)] } } })).toBe(false)
  })
})
