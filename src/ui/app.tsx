import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import {
  Armchair, Box, CircleAlert, ClipboardList, DoorOpen, Focus, PanelsTopLeft, Menu, Moon, Palette, Plus, Redo2, Ruler, Sun, Undo2, X, Copy,
} from 'lucide-preact'
import { act, get, issuesOf, layoutOf, redo, set, toast, undo, useApp, type Tab } from '../app/store'
import { LANGS, setLang, t, useI18n, type Lang } from '../i18n'
import type { Stage } from '../scene/stage'
import { Segmented } from './controls'
import { CatalogPanel, FinishPanel, ListPanel, SpacePanel } from './panels'
import { SelectionBar } from './selection'
import { Compare } from './compare'
import { Summary } from './summary-view'
import { Templates } from './templates'
import { MyProjects } from './projects'
import { Measure } from './measure'
import { Quote } from './quote'

const TABS: { id: Tab; icon: typeof Box; view: () => preact.JSX.Element }[] = [
  { id: 'espaco', icon: DoorOpen, view: SpacePanel },
  { id: 'moveis', icon: Armchair, view: CatalogPanel },
  { id: 'acabamentos', icon: Palette, view: FinishPanel },
  { id: 'lista', icon: ClipboardList, view: ListPanel },
]

const LangSwitch = () => {
  const current = useI18n()
  return (
    <div class="lang" role="radiogroup" aria-label={t('lang.label')}>
      {LANGS.map((id) => (
        <button type="button" role="radio" aria-checked={current === id} onClick={() => setLang(id as Lang)}>{id.toUpperCase()}</button>
      ))}
    </div>
  )
}

const useWide = () => {
  const q = matchMedia('(min-width: 900px)')
  const [w, setW] = useState(q.matches)
  useEffect(() => {
    const f = () => setW(q.matches)
    q.addEventListener('change', f)
    return () => q.removeEventListener('change', f)
  }, [])
  return w
}

export const App = ({ stage }: { stage: Stage }) => {
  useI18n()
  const intro = useApp((s) => s.intro)
  const tab = useApp((s) => s.tab)
  const selected = useApp((s) => !!s.selected && layoutOf(s.project).items.some((i) => i.id === s.selected))
  const sheet = useApp((s) => s.sheet)
  const night = useApp((s) => s.night)
  const plan = useApp((s) => s.plan)
  const wide = useWide()
  const [last, setLast] = useState<Tab>(tab ?? 'moveis')
  useEffect(() => { if (tab) setLast(tab) }, [tab])
  useEffect(() => { document.documentElement.dataset.night = String(night) }, [night])

  const shown = wide ? tab ?? last : last
  const open = wide || (!!tab && !intro)
  const bar = selected && (wide || !tab) && !intro
  const View = TABS.find((t) => t.id === shown)!.view

  const panel = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const sel = useRef<HTMLDivElement>(null)
  const float = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLDivElement>(null)

  
  useLayoutEffect(() => {
    let first = true
    const measure = () => {
      if (get().sheet) return
      const h = (r: { current: HTMLElement | null }) => r.current?.offsetHeight ?? 0
      if (intro) {
        const split = innerWidth >= 900
        stage.setInsets(split ? { top: 40, right: 40, bottom: 40, left: innerWidth * 0.4 } : { top: 24, right: 8, bottom: h(hero) - 8, left: 8 }, first)
      } else {
        const lift = wide ? (bar ? h(sel) + 28 : 0) : bar ? h(sel) : h(nav) + (open ? h(panel) : 0)
        float.current?.style.setProperty('--lift', `${lift}px`)
        
        stage.setInsets({ top: wide ? 64 : plan && tab !== 'espaco' ? 106 : 72, right: wide || (plan && (open || bar || h(float) > 70)) ? 64 : 6, bottom: lift + Math.max(64, h(float) + 16), left: wide ? 384 : 6 })
      }
      first = false
    }
    measure()
    const ro = new ResizeObserver(measure)
    for (const r of [panel, nav, sel, hero, float]) if (r.current) ro.observe(r.current)
    addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      removeEventListener('resize', measure)
    }
  }, [intro, open, bar, wide, shown, sheet, plan])

  return (
    <>
      {intro && <Intro heroRef={hero} />}
      <div class="ui" inert={intro || !!sheet} data-intro={intro}>
        <TopBar />
        <Tools stage={stage} />
        <Alerts />
        <div class="side" data-open={open} ref={panel} inert={!open} aria-label={t(`tab.${shown}`)}>
          {!wide && <button type="button" class="grip" aria-label={t('nav.closePanel')} onPointerDown={grip} onClick={(e) => e.detail === 0 && set({ tab: null })}><i /></button>}
          <div class="side-scroll" key={shown}><View /></div>
        </div>
        <nav ref={nav} aria-label={t('nav.panels')} data-hidden={bar && !wide}>
          {TABS.map((tabItem) => (
            <button type="button" aria-pressed={wide ? shown === tabItem.id : tab === tabItem.id} onClick={() => set({ tab: !wide && tab === tabItem.id ? null : tabItem.id, opening: null })}>
              <tabItem.icon /><span>{t(`tab.${tabItem.id}`)}</span>
            </button>
          ))}
        </nav>
        <div class="float" ref={float}>
          <Empty />
          <Segmented class="view" label={t('view.label')} value={plan ? 'planta' : '3d'}
            options={[{ value: '3d', label: <><Box />3D</> }, { value: 'planta', label: <><PanelsTopLeft />{t('view.plan')}</> }]}
            onChange={(v) => set({ plan: v === 'planta' })} />
        </div>
        <div class="sel" ref={sel} data-open={bar} inert={!bar}><SelectionBar /></div>
      </div>
      {sheet === 'comparar' && <Compare stage={stage} />}
      {sheet === 'resumo' && <Summary stage={stage} />}
      {sheet === 'modelos' && <Templates stage={stage} />}
      {sheet === 'projetos' && <MyProjects stage={stage} />}
      {sheet === 'medir' && <Measure />}
      {sheet === 'orcamento' && <Quote stage={stage} />}
      <ToastView />
    </>
  )
}

const grip = (e: PointerEvent) => {
  const side = (e.currentTarget as HTMLElement).parentElement!
  const y = e.clientY
  let d = 0
  const t = e.currentTarget as HTMLElement
  t.setPointerCapture(e.pointerId)
  side.style.transition = 'none'
  const move = (m: PointerEvent) => {
    d = Math.max(0, m.clientY - y)
    side.style.transform = `translateY(${d}px)`
  }
  const end = () => {
    t.removeEventListener('pointermove', move)
    t.removeEventListener('pointerup', end)
    t.removeEventListener('pointercancel', end)
    side.style.transition = ''
    side.style.transform = ''
    if (d > 50 || d < 4) set({ tab: null })
  }
  t.addEventListener('pointermove', move)
  t.addEventListener('pointerup', end)
  t.addEventListener('pointercancel', end)
}

const TopBar = () => {
  const active = useApp((s) => s.project.active)
  const u = useApp((s) => s.undo)
  const r = useApp((s) => s.redo)
  const [menu, setMenu] = useState(false)
  return (
    <div class="top">
      <button type="button" class="chip" aria-label={t('top.project')} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
      <Segmented class="ab" label={t('top.alternative')} value={active} onChange={act.go}
        options={[{ value: 'a', label: 'A', aria: t('top.alternativeA') }, { value: 'b', label: 'B', aria: t('top.alternativeB') }]} />
      <button type="button" class="chip text" onClick={() => set({ sheet: 'comparar', selected: null, opening: null })}>{t('top.compare')}</button>
      <span class="gap" />
      <button type="button" class="chip" aria-label={t('top.undo')} disabled={!u} onClick={undo}><Undo2 /></button>
      <button type="button" class="chip" aria-label={t('top.redo')} disabled={!r} onClick={redo}><Redo2 /></button>
      {menu && <ProjectMenu close={() => setMenu(false)} />}
    </div>
  )
}

const ProjectMenu = ({ close }: { close: () => void }) => {
  const project = useApp((s) => s.project)
  const saved = useApp((s) => s.saved)
  const props = useApp((s) => s.props)
  const shelf = useApp((s) => s.shelf.length)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const out = (e: Event) => {
      const t = e.target as HTMLElement
      if (!ref.current?.contains(t) && !t.closest('.top .chip[aria-expanded]')) close()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('pointerdown', out)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', out)
      removeEventListener('keydown', esc)
    }
  }, [])
  const run = (f: () => void) => () => {
    close()
    f()
  }
  const a = project.active
  const b = a === 'a' ? 'b' : 'a'
  return (
    <div class="menu" ref={ref}>
      <label for="nome">{t('menu.name')}</label>
      <input id="nome" value={project.name} maxLength={60} autocomplete="off"
        onInput={(e) => set({ project: { ...get().project, name: e.currentTarget.value } })}
        onBlur={(e) => !e.currentTarget.value.trim() && set({ project: { ...get().project, name: t('defaultName') } })} />
      <p class={saved ? 'ok' : 'bad'}>{saved ? t('menu.saved') : t('menu.blocked')}</p>
      <LangSwitch />
      <button type="button" onClick={run(() => set({ sheet: 'resumo', selected: null, opening: null }))}>{t('menu.summary')}</button>
      <button type="button" onClick={run(() => set({ sheet: 'foto', selected: null, opening: null }))}>{t('menu.photos')}</button>
      <button type="button" onClick={run(() => act.copyTo(b))}>{t('menu.copyTo', { from: a.toUpperCase(), to: b.toUpperCase() })}</button>
      <button type="button" onClick={run(act.clear)}>{t('menu.clear', { key: a.toUpperCase() })}</button>
      <button type="button" role="switch" aria-checked={props} onClick={() => set({ props: !props })}>{t('menu.props')}<i class="switch" /></button>
      <hr />
      <button type="button" onClick={run(act.sample)}>{t('menu.sample')}</button>
      <button type="button" onClick={run(() => set({ sheet: 'projetos', selected: null, opening: null }))}>{t('menu.projects')}{shelf > 0 ? ` (${shelf + 1})` : ''}</button>
      <button type="button" onClick={run(act.choose)}>{t('menu.fresh')}</button>
      <button type="button" onClick={run(() => set({ sheet: 'montar', selected: null, opening: null }))}>{t('menu.compose')}</button>
    </div>
  )
}

const Tools = ({ stage }: { stage: Stage }) => {
  const night = useApp((s) => s.night)
  const measures = useApp((s) => s.measures)
  return (
    <div class="tools">
      <button type="button" class="chip" aria-pressed={night} aria-label={night ? t('tools.day') : t('tools.night')} onClick={() => set({ night: !night })}>{night ? <Sun /> : <Moon />}</button>
      <button type="button" class="chip" aria-pressed={measures} aria-label={t('tools.measures')} onClick={() => set({ measures: !measures })}><Ruler /></button>
      <button type="button" class="chip" aria-label={t('tools.frame')} onClick={() => { stage.rig.recenter(); stage.invalidate() }}><Focus /></button>
    </div>
  )
}

const Alerts = () => {
  const issues = useApp((s) => issuesOf(s))
  const [open, setOpen] = useState(false)
  useEffect(() => { if (!issues.length) setOpen(false) }, [issues.length])
  const hard = issues.filter((i) => !i.soft)
  if (!issues.length) return <div class="alerts" role="status" />
  const label = hard.length ? t(hard.length === 1 ? 'alert.conflict_one' : 'alert.conflict_other', { count: hard.length }) : t(issues.length === 1 ? 'alert.warning_one' : 'alert.warning_other', { count: issues.length })
  return (
    <div class="alerts" role="status">
      <button type="button" class="alert" data-soft={!hard.length} aria-expanded={open} onClick={() => setOpen(!open)}>
        <CircleAlert /><span>{issues.length === 1 && !open ? issues[0].text : label}</span>
      </button>
      {open && (
        <ul>
          {issues.map((i) => (
            <li key={i.key} data-soft={!!i.soft}>
              <button type="button" class="what" onClick={() => {
                if (i.items[0]) set({ selected: i.items[i.items.length - 1], opening: null, tab: innerWidth >= 900 ? get().tab : null })
                else set({ opening: 'window', selected: null, tab: 'espaco' })
                setOpen(false)
              }}>{i.text}</button>
              {!i.soft && i.items.length > 0 && <button type="button" class="fix" onClick={() => act.fix(i.items[i.items.length - 1])}>{t('alert.fix')}</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const Empty = () => {
  const empty = useApp((s) => !layoutOf(s.project).items.length)
  const active = useApp((s) => s.project.active)
  const otherFull = useApp((s) => s.project.layouts[s.project.active === 'a' ? 'b' : 'a'].items.length > 0)
  const tab = useApp((s) => s.tab)
  if (!empty || (tab && innerWidth < 900)) return null
  const o = active === 'a' ? 'B' : 'A'
  return (
    <div class="empty-card">
      <p>{otherFull ? t('empty.blank', { key: active.toUpperCase() }) : t('empty.ready')}</p>
      {otherFull && <button type="button" class="ghost" onClick={() => act.copyTo(active)}><Copy />{t('empty.from', { key: o })}</button>}
      <button type="button" class="primary" onClick={() => set({ tab: 'moveis' })}><Plus />{t('empty.add')}</button>
    </div>
  )
}

const ToastView = () => {
  const t = useApp((s) => s.toast)
  return (
    <div class="toasts" role="status" aria-live="polite">
      {t && <div class="toast" key={t.id}><span>{t.text}</span>{t.action && <button type="button" onClick={t.action.run}>{t.action.label}</button>}</div>}
    </div>
  )
}

const Intro = ({ heroRef }: { heroRef: preact.RefObject<HTMLDivElement | null> }) => {
  const returning = useApp((s) => s.returning)
  const name = useApp((s) => s.project.name)
  const enter = () => {
    set({ intro: false, tab: innerWidth >= 900 ? 'moveis' : null, returning: true })
    if (!returning) toast(t('intro.hint'), undefined, 6500)
  }
  return (
    <div class="hero" ref={heroRef}>
      <p class="brand">Croqui.</p>
      <h1>{t('intro.title')}</h1>
      <p class="lead">{returning
        ? t('intro.saved', { name })
        : t('intro.lead')}</p>
      <div class="cta">
        {returning ? (
          <>
            <button type="button" class="primary" onClick={enter}>{t('intro.continue')}</button>
            <button type="button" class="ghost" onClick={act.choose}>{t('intro.other')}</button>
          </>
        ) : (
          <>
            <button type="button" class="primary" onClick={() => act.fresh()}>{t('intro.own')}</button>
            <button type="button" class="ghost" onClick={enter}>{t('intro.sample')}</button>
          </>
        )}
      </div>
      <p class="hero-links">
        {!returning && <button type="button" onClick={act.choose}>{t('intro.template')}</button>}
        <LangSwitch />
      </p>
    </div>
  )
}
