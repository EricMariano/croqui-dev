import { useEffect, useState } from 'preact/hooks'
import { addItem, emptyLayout, loadProject, moveItem, newId, other, patchItem, planItem, resizeItem, sampleProject, saveProject, turnItem, blankProject } from '../model/project'
import { isStarter, loadShelf, MAX_PROJECTS, put, saveShelf, withId, type Shelved } from './library'
import { kindOf, shapeOf, type Piece } from '../model/catalog'
import type { FinishGroup } from '../model/finishes'
import { alongOf, conflicts, hang, nearestFree, nextWall, pullInside, rehang } from '../model/placement'
import { fallbackPrice, findIssues, priceKey, wallOf, type Issue } from '../model/rules'
import type { Item, Layout, LayoutKey, Module, Project } from '../model/types'
import { templateOf } from '../model/templates'
import { kindName, t } from '../i18n'

export type Tab = 'espaco' | 'moveis' | 'acabamentos' | 'lista'
export type Sheet = 'comparar' | 'resumo' | 'modelos' | 'projetos' | 'medir' | 'orcamento' | 'montar' | 'foto'
export type SpacePart = 'medidas' | 'door' | 'window'

export interface Toast {
  id: number
  text: string
  action?: { label: string; run: () => void }
}

export interface App {
  project: Project
  selected: string | null
  opening: 'door' | 'window' | null
  dragging: string | null
  plan: boolean
  night: boolean
  measures: boolean
  props: boolean
  intro: boolean
  returning: boolean
  tab: Tab | null
  sheet: Sheet | null
  saved: boolean
  
  shelf: Shelved[]
  
  toast: Toast | null
  undo: number
  redo: number
}

const PREFS = 'cabe:preferencias:v1'
const prefs = (): Partial<App> => {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}')
    return { plan: p.plan === true, night: p.night === true, measures: p.measures !== false, props: p.props !== false }
  } catch {
    return {}
  }
}

const stored = loadProject()

const first = stored ?? sampleProject()

let state: App = {
  project: first,
  selected: null, opening: null, dragging: null,
  plan: false, night: false, measures: true, props: true, ...prefs(),
  intro: true, returning: !!stored, tab: null, sheet: null, saved: true, shelf: loadShelf(),
  toast: null, undo: 0, redo: 0,
}

export const ownProject = () => (stored || state.project !== first ? state.project : null)

const listeners = new Set<() => void>()
export const get = () => state
export const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

let saveTimer = 0
export const set = (patch: Partial<App>) => {
  const before = state
  state = { ...state, ...patch }
  if (state.project !== before.project && !state.dragging) {
    clearTimeout(saveTimer)
    saveTimer = window.setTimeout(flush, 250)
  }
  if (state.plan !== before.plan || state.night !== before.night || state.measures !== before.measures || state.props !== before.props) {
    try {
      const { plan, night, measures, props } = state
      const lang = JSON.parse(localStorage.getItem(PREFS) ?? '{}').lang
      localStorage.setItem(PREFS, JSON.stringify({ plan, night, measures, props, ...(lang ? { lang } : {}) }))
    } catch {  }
  }
  listeners.forEach((fn) => fn())
}
let written = state.project
const flush = () => {
  clearTimeout(saveTimer)
  if (state.project === written) return
  written = state.project
  const ok = saveProject(state.project)
  if (ok !== state.saved) set({ saved: ok })
}
addEventListener('pagehide', flush)
document.addEventListener('visibilitychange', () => document.hidden && flush())

export const useApp = <T>(pick: (s: App) => T): T => {
  const [value, update] = useState(() => pick(state))
  useEffect(() => {
    const check = () => update(() => pick(state))
    check()
    return subscribe(check)
  }, [])
  return value
}

const past: Project[] = []
const future: Project[] = []
let mergeKey = ''
let mergeAt = 0
let held: Project | null = null

const push = (before: Project) => {
  past.push(before)
  if (past.length > 80) past.shift()
  future.length = 0
}

export const commit = (project: Project, key = '', patch: Partial<App> = {}) => {
  if (project === state.project) return set(patch)
  const now = Date.now()
  if (!key || key !== mergeKey || now - mergeAt > 900) push(state.project)
  mergeKey = key
  mergeAt = now
  set({ project, undo: past.length, redo: 0, ...patch })
}

export const hold = () => {
  held = state.project
}
export const release = () => {
  if (held && held !== state.project) push(held)
  held = null
  mergeKey = ''
  const moved = state.project
  set({ dragging: null, undo: past.length, redo: future.length, project: { ...moved } })
}

const openOther = (project: Project, patch: Partial<App> = {}) => {
  past.length = 0
  future.length = 0
  mergeKey = ''
  set({ project, undo: 0, redo: 0, ...patch })
}

const worthKeeping = () => !!ownProject() && !isStarter(state.project)

const setShelf = (shelf: Shelved[]) => {
  saveShelf(shelf)
  set({ shelf })
}

const shelve = (project: Project) => setShelf(put(state.shelf, { id: project.id!, project, at: Date.now() }))

const jump = (from: Project[], to: Project[]) => {
  const p = from.pop()
  if (!p) return
  to.push(state.project)
  mergeKey = ''
  const items = p.layouts[p.active].items
  set({
    project: p, undo: past.length, redo: future.length, toast: null,
    selected: items.some((i) => i.id === state.selected) ? state.selected : null,
  })
}
export const undo = () => jump(past, future)
export const redo = () => jump(future, past)

export const layoutOf = (p: Project): Layout => p.layouts[p.active]
export const selectedItem = (s: App): Item | undefined => layoutOf(s.project).items.find((i) => i.id === s.selected)

let issueKey: [unknown, unknown] = [null, null]
let issueList: Issue[] = []
export const issuesOf = (s: App = state): Issue[] => {
  const { room } = s.project
  const { items } = layoutOf(s.project)
  if (issueKey[0] !== room || issueKey[1] !== items) {
    issueKey = [room, items]
    issueList = findIssues(room, items)
  }
  return issueList
}

const withLayout = (change: (l: Layout) => Layout, p = state.project): Project => {
  const now = layoutOf(p)
  const next = change(now)
  return next === now ? p : { ...p, layouts: { ...p.layouts, [p.active]: next } }
}
const withItems = (change: (items: Item[]) => Item[]) => withLayout((l) => ({ ...l, items: change(l.items) }))

const swap = (next: Item) => withItems((items) => items.map((i) => (i.id === next.id ? next : i)))
const itemOf = (id: string) => layoutOf(state.project).items.find((i) => i.id === id)!
export const onWallKind = (i: Pick<Item, 'kind'>) => kindOf(i.kind).wall !== undefined

let toastId = 0
let toastTimer = 0
export const toast = (text: string, action?: Toast['action'], ms = 4200) => {
  clearTimeout(toastTimer)
  set({ toast: { id: ++toastId, text, action } })
  toastTimer = window.setTimeout(() => set({ toast: null }), ms)
}

export const act = {
  
  room(then: () => void) {
    if (1 + state.shelf.length + (worthKeeping() ? 1 : 0) <= MAX_PROJECTS) return then()
    toast(t('toast.limit', { max: MAX_PROJECTS }), { label: t('toast.projects'), run: () => set({ sheet: 'projetos', toast: null }) }, 9000)
  },
  
  reopen(id: string) {
    const entry = state.shelf.find((s) => s.id === id)
    if (!entry) return
    const before = state.project
    const keep = worthKeeping()
    if (keep) shelve(withId(before))
    setShelf(state.shelf.filter((s) => s.id !== id))
    openOther(entry.project, { selected: null, opening: null, intro: false, sheet: null, plan: false, returning: true })
    toast(keep ? t('toast.openedKept', { name: entry.project.name, kept: before.name }) : t('toast.opened', { name: entry.project.name }), undefined, 6000)
  },
  
  discard(id: string) {
    const entry = state.shelf.find((s) => s.id === id)
    if (!entry) return
    setShelf(state.shelf.filter((s) => s.id !== id))
    toast(t('toast.deleted', { name: entry.project.name }), { label: t('toast.undo'), run: () => { set({ toast: null }); shelve(entry.project) } }, 7000)
  },
  add(kind: string) {
    const { layout, id, fits } = addItem(layoutOf(state.project), state.project.room, kind)
    commit(withLayout(() => layout), '', { selected: id, opening: null })
    const name = kindName(kindOf(kind))
    const adjust = { label: t('toast.adjust'), run: () => set({ tab: null, selected: id, toast: null }) }
    toast(fits ? t('toast.placed', { name }) : t('toast.blocked', { name }), adjust)
  },
  select(id: string | null) {
    if (id !== state.selected || state.opening) set({ selected: id, opening: null })
  },
  move(id: string, x: number, y: number, key = `move:${id}`) {
    const item = itemOf(id)
    if (onWallKind(item)) return commit(swap(rehang({ ...item, x, y }, state.project.room)), key)
    commit(withItems((items) => moveItem(items, id, x, y)), key)
  },
  
  raise(id: string, up: number) {
    const item = itemOf(id)
    commit(swap(hang(item, state.project.room, wallOf(item) ?? 'n', alongOf(item), up)), `up:${id}`)
  },
  hang(next: Item) {
    set({ project: swap(next), dragging: next.id })
  },
  drag(id: string, x: number, y: number) {
    set({ project: withItems((items) => moveItem(items, id, x, y)), dragging: id })
  },
  turn(id: string, rot: number, key = '') {
    commit(withItems((items) => turnItem(items, id, rot)), key)
  },
  quarter(id: string) {
    const item = itemOf(id)
    if (onWallKind(item)) {
      const next = nextWall(item, state.project.room)
      commit(swap(next))
      return toast(t('toast.wall', { side: t(`wall.${wallOf(next) ?? 'n'}`) }))
    }
    const turned = withItems((items) => turnItem(items, id, item.rot + 90))
    const was = issuesOf().some((i) => i.type === 'outside' && i.items.includes(id))
    if (was) return commit(turned)
    const now = layoutOf(turned).items.find((i) => i.id === id)!
    const fixed = pullInside(now, turned.room)
    commit(withLayout((l) => ({ ...l, items: moveItem(l.items, id, fixed.x, fixed.y) }), turned))
  },
  flip(id: string) {
    commit(withItems((items) => items.map((i) => (i.id === id ? { ...i, flip: !i.flip } : i))))
  },
  duplicate(id: string) {
    const items = layoutOf(state.project).items
    const base = items.find((i) => i.id === id)!
    const k = shapeOf(base)
    const copy = { ...base, id: newId(), finish: { ...base.finish } }
    const a = (base.rot * Math.PI) / 180
    const { room } = state.project
    const apart = k.w + (onWallKind(base) ? 6 : 1)
    const side = [1, -1]
      .map((s) => ({ ...copy, x: base.x + Math.cos(a) * s * apart, y: base.y + Math.sin(a) * s * apart }))
      .map((c) => rehang(c, room))
    const spot =
      side.find((c) => !conflicts(state.project.room, [...items, c], c.id).length) ?? nearestFree(side[0], state.project.room, items)
    const placed = spot ?? pullInside(side[0], state.project.room)
    commit(withItems((list) => [...list, placed]), '', { selected: copy.id })
    toast(spot ? t('toast.duplicated', { name: kindName(k) }) : t('toast.noRoom'))
  },
  remove(id: string) {
    const item = layoutOf(state.project).items.find((i) => i.id === id)
    if (!item) return
    commit(withItems((items) => items.filter((i) => i.id !== id)), '', { selected: null })
    toast(t('toast.removed', { name: kindName(shapeOf(item)) }), { label: t('toast.undo'), run: undo })
  },
  fix(id: string) {
    const items = layoutOf(state.project).items
    const item = items.find((i) => i.id === id)!
    const spot = nearestFree(item, state.project.room, items.filter((i) => i.id !== id))
    if (!spot) return toast(t('toast.noSpot', { name: kindName(shapeOf(item)).toLowerCase() }))
    if (onWallKind(item)) return commit(withItems((list) => list.map((i) => (i.id === id ? spot : i))), '', { selected: id })
    let p = withItems((list) => turnItem(list, id, spot.rot))
    p = withLayout((l) => ({ ...l, items: moveItem(l.items, id, spot.x, spot.y) }), p)
    commit(p, '', { selected: id })
  },
  finish(id: string, slot: string, value: string) {
    commit(withItems((items) => items.map((i) => (i.id === id ? { ...i, finish: { ...i.finish, [slot]: value } } : i))))
  },
  finishAll(group: FinishGroup, value: string) {
    commit(withItems((items) => items.map((i) => {
      const slots = kindOf(i.kind).slots.filter((s) => s.group === group && !s.own)
      return slots.length ? patchItem([i], i.id, { finish: { ...i.finish, ...Object.fromEntries(slots.map((s) => [s.id, value])) } })[0] : i
    })))
  },
  look(patch: Partial<Pick<Layout, 'floor' | 'paint'>>) {
    commit(withLayout((l) => ({ ...l, ...patch })))
  },
  go(key: LayoutKey) {
    if (key === state.project.active) return
    set({ project: { ...state.project, active: key }, selected: null, opening: null, toast: null })
  },
  copyTo(to: LayoutKey) {
    const from = state.project.layouts[other(to)]
    const had = state.project.layouts[to].items.length > 0
    
    commit({ ...state.project, active: to, layouts: { ...state.project.layouts, [to]: structuredClone(from) } }, '', { selected: null, sheet: null })
    toast(t('toast.copied', { from: other(to).toUpperCase(), to: to.toUpperCase() }), had ? { label: t('toast.undo'), run: undo } : undefined)
  },
  clear() {
    commit(withLayout((l) => ({ ...emptyLayout(), floor: l.floor, paint: l.paint })), '', { selected: null })
    toast(t('toast.cleared', { key: state.project.active.toUpperCase() }), { label: t('toast.undo'), run: undo })
  },
  resize(id: string, size: readonly number[]) {
    commit(withItems((items) => resizeItem(items, id, size, state.project.room)), `size:${id}`)
  },
  plan(id: string, modules: Module[], key = '') {
    commit(withItems((items) => planItem(items, id, modules, state.project.room)), key)
  },
  price(piece: Piece, value: number) {
    const prices = { ...state.project.prices }
    const key = priceKey(piece)
    if (value === fallbackPrice(prices, piece)) delete prices[key]
    else prices[key] = value
    commit({ ...state.project, prices }, `price:${key}`)
  },
  fresh(id = 'em-branco') {
    act.room(() => {
      const before = state.project
      const keep = worthKeeping()
      if (keep) shelve(withId(before))
      const blank = id === 'em-branco'
      const project = withId({ ...(templateOf(id)?.build() ?? blankProject()), id: undefined })
      openOther(project, { selected: null, opening: null, intro: false, tab: blank ? 'espaco' : innerWidth >= 900 ? 'moveis' : null, sheet: null, plan: false, returning: true })
      const kept = keep ? t('toast.kept', { name: before.name }) : ''
      toast(blank ? t('toast.blank', { kept }) : t('toast.openedFresh', { name: project.name, kept }), keep ? { label: t('toast.see'), run: () => set({ sheet: 'projetos', toast: null }) } : undefined, 6500)
    })
  },
  
  
  composed(project: Project, note: string, missed: string[]) {
    const before = state.project
    const keep = worthKeeping()
    if (keep) shelve(withId(before))
    openOther(withId({ ...project, id: undefined }), { selected: null, opening: null, intro: false, tab: null, sheet: null, plan: false, returning: true })
    const left = missed.length ? ` ${t('toast.missed', { names: [...new Set(missed)].join(', ') })}` : ''
    toast(`${note || t('toast.composed', { name: project.name })}${left}`, keep ? { label: t('toast.projects'), run: () => set({ sheet: 'projetos', toast: null }) } : undefined, 12000)
  },
  
  choose() {
    set({ sheet: 'modelos', intro: false, selected: null, opening: null })
  },
  sample() {
    commit(sampleProject(), '', { selected: null, opening: null, sheet: null })
    toast(t('toast.sample'), { label: t('toast.undo'), run: undo })
  },
}
if (import.meta.env.DEV) Object.assign(window, { cabe: { get, set, act } })