import { useEffect, useRef, useState } from 'preact/hooks'
import { Plus, Trash2, X } from 'lucide-preact'
import { MAX_PROJECTS } from '../app/library'
import { furnitureOf } from '../model/catalog'
import { meters } from '../model/format'
import type { Project } from '../model/types'
import type { Stage } from '../scene/stage'
import { act, set, useApp } from '../app/store'
import { locale, t, useI18n } from '../i18n'

const when = (at: number) => (at ? new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : '')
const about = (p: Project) => {
  const n = furnitureOf(p.layouts.a.items).length + furnitureOf(p.layouts.b.items).length
  return t('projects.about', { size: `${meters(p.room.width)} × ${meters(p.room.length)}`, count: t(n === 1 ? 'projects.furniture_one' : 'projects.furniture_other', { count: n }) })
}

export const MyProjects = ({ stage }: { stage: Stage }) => {
  useI18n()
  const project = useApp((s) => s.project)
  const shelf = useApp((s) => s.shelf)
  const [asking, setAsking] = useState<string | null>(null)
  const shots = useRef(new Map<string, HTMLSpanElement>())

  useEffect(() => {
    let live = true
    const list = [{ id: '', project }, ...shelf]
    let i = 0
    const next = () => {
      if (!live || i >= list.length) return
      const { id, project: p } = list[i++]
      const host = shots.current.get(id)
      const layout = p.layouts[p.active].items.length ? p.layouts[p.active] : p.layouts.a
      if (host && !host.firstChild) host.replaceChildren(stage.snapshot(layout, { plan: false, width: 360, height: 270, room: p.room }))
      requestAnimationFrame(next)
    }
    requestAnimationFrame(next)
    return () => { live = false }
  }, [shelf.length])

  const total = 1 + shelf.length
  const shot = (id: string) => (el: HTMLSpanElement | null) => { if (el) shots.current.set(id, el) }

  return (
    <section class="full projects" role="dialog" aria-modal="true" aria-labelledby="t-projetos">
      <header>
        <h2 id="t-projetos">{t('projects.title')}</h2>
        <button type="button" class="round" aria-label={t('projects.close')} onClick={() => set({ sheet: null })}><X /></button>
      </header>
      <div class="projects-body">
        <p class="note">
          {t(total === 1 ? 'projects.note_one' : 'projects.note_other', { count: total, max: MAX_PROJECTS })}
        </p>
        <ul>
          <li class="open">
            <span class="shot" ref={shot('')} />
            <span><b>{project.name}</b><small>{about(project)}</small><small class="tag">{t('projects.open')}</small></span>
          </li>
          {shelf.map((s) => (
            <li key={s.id}>
              <button type="button" class="pick" onClick={() => act.reopen(s.id)}>
                <span class="shot" ref={shot(s.id)} />
                <span><b>{s.project.name}</b><small>{about(s.project)}</small><small>{t('projects.stored', { when: when(s.at) })}</small></span>
              </button>
              {asking === s.id
                ? <button type="button" class="danger" onClick={() => { setAsking(null); act.discard(s.id) }}>{t('projects.confirm')}</button>
                : <button type="button" class="round ghost" aria-label={t('projects.delete', { name: s.project.name })} onClick={() => setAsking(s.id)}><Trash2 /></button>}
            </li>
          ))}
        </ul>
      </div>
      <footer>
        <button type="button" class="primary" onClick={() => act.choose()}>
          <Plus />{t('projects.fresh')}
        </button>
      </footer>
    </section>
  )
}
