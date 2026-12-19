import { blankProject, newId, revive, sampleProject } from '../model/project'
import type { Layout, Project, Room } from '../model/types'

export interface Shelved {
  id: string
  project: Project
  
  at: number
}

export const MAX_PROJECTS = 20

const KEY = 'cabe:projetos:v1'
const ID = /^[a-z0-9]{4,40}$/

export const reviveShelf = (raw: unknown): Shelved[] => {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const list: Shelved[] = []
  for (const r of raw.slice(0, 40)) {
    const id = typeof r?.id === 'string' && ID.test(r.id) ? r.id : null
    const project = revive(r?.project)
    if (!id || !project || seen.has(id)) continue
    seen.add(id)
    list.push({ id, project: { ...project, id }, at: Number.isFinite(r.at) ? r.at : 0 })
  }
  return list.sort((a, b) => b.at - a.at)
}

export const loadShelf = (): Shelved[] => {
  try {
    return reviveShelf(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return []
  }
}

export const saveShelf = (list: Shelved[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {  }
}

export const withId = (p: Project): Project => (p.id ? p : { ...p, id: newId() })

export const put = (list: Shelved[], entry: Shelved): Shelved[] => [entry, ...list.filter((s) => s.id !== entry.id)]

const sameDesign = (a: { room: Room; layout: Layout }, b: { room: Room; layout: Layout }) => {
  const sorted = (_: string, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v
  const mark = ({ room, layout }: { room: Room; layout: Layout }) =>
    JSON.stringify({ room, layout: { ...layout, items: layout.items.map(({ id: _, ...i }) => i) } }, sorted)
  return mark(a) === mark(b)
}

export const isStarter = (p: Project) =>
  [sampleProject(), blankProject()].some((s) => (['a', 'b'] as const).every((k) => sameDesign({ room: p.room, layout: p.layouts[k] }, { room: s.room, layout: s.layouts[k] })))
