import { useEffect, useMemo, useRef } from 'preact/hooks'
import { Ruler, Sparkles, X } from 'lucide-preact'
import { furnitureOf } from '../model/catalog'
import { meters } from '../model/format'
import { TEMPLATES } from '../model/templates'
import type { Stage } from '../scene/stage'
import { act, set } from '../app/store'
import { t, templateName, templateText, useI18n } from '../i18n'

export const Templates = ({ stage }: { stage: Stage }) => {
  useI18n()
  const built = useMemo(() => TEMPLATES.map((item) => ({ ...item, project: item.build() })), [])
  const shots = useRef<(HTMLSpanElement | null)[]>([])

  
  useEffect(() => {
    let live = true
    let i = 0
    const next = () => {
      if (!live || i >= built.length) return
      const { project } = built[i]
      const host = shots.current[i]
      if (host && furnitureOf(project.layouts.a.items).length) {
        host.replaceChildren(stage.snapshot(project.layouts.a, { plan: false, width: 480, height: 360, room: project.room }))
      }
      i++
      requestAnimationFrame(next)
    }
    requestAnimationFrame(next)
    return () => { live = false }
  }, [])

  return (
    <section class="full templates" role="dialog" aria-modal="true" aria-labelledby="t-modelos">
      <header>
        <h2 id="t-modelos">{t('templates.title')}</h2>
        <button type="button" class="round" aria-label={t('templates.close')} onClick={() => set({ sheet: null })}><X /></button>
      </header>
      <div class="templates-body">
        <p class="note">{t('templates.note')}</p>
        <button type="button" class="ai-go" onClick={() => set({ sheet: 'montar' })}><Sparkles /><span><b>{t('templates.ai')}</b><small>{t('templates.aiNote')}</small></span></button>
        <ul>
          {built.map((item, i) => {
            const n = furnitureOf(item.project.layouts.a.items).length
            return (
              <li key={item.id}>
                <button type="button" onClick={() => act.fresh(item.id)}>
                  <span class="shot" ref={(el) => { shots.current[i] = el }}>{!n && <Ruler />}</span>
                  <b>{templateName(item.id, item.name)}</b>
                  <small>{templateText(item.id, item.text)}</small>
                  {n > 0 && <small class="meta">{t('templates.meta', { size: `${meters(item.project.room.width)} × ${meters(item.project.room.length)}`, count: t(n === 1 ? 'projects.furniture_one' : 'projects.furniture_other', { count: n }) })}</small>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
