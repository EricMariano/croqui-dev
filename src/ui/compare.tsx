import { useEffect, useRef, useState } from 'preact/hooks'
import { ChevronsLeftRight, X } from 'lucide-preact'
import { furnitureOf, shapeOf } from '../model/catalog'
import { area, brl } from '../model/format'
import { budgetLeft, findIssues, freeArea, totalOf } from '../model/rules'
import type { LayoutKey } from '../model/types'
import { act, get, set } from '../app/store'
import type { Stage } from '../scene/stage'
import { Segmented } from './controls'
import { kindName, t, useI18n } from '../i18n'

const paint = (host: HTMLElement | null, c: HTMLCanvasElement) => host?.replaceChildren(c)

export const Compare = ({ stage }: { stage: Stage }) => {
  useI18n()
  const { project, plan } = get()
  const [view, setView] = useState<'3d' | 'planta'>(plan ? 'planta' : '3d')
  const [cut, setCut] = useState(50)
  const a = useRef<HTMLDivElement>(null)
  const b = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const r = box.current!.getBoundingClientRect()
    const d = Math.min(devicePixelRatio || 1, 2)
    const o = { plan: view === 'planta', width: Math.round(r.width * d), height: Math.round(r.height * d) }
    paint(a.current, stage.snapshot(project.layouts.a, o))
    paint(b.current, stage.snapshot(project.layouts.b, o))
  }, [view])

  
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const t0 = performance.now() + 250
    const run = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - t0) / 1300))
      setCut(50 + Math.sin(t * Math.PI * 2) * 22 * (1 - t))
      if (t < 1) raf = requestAnimationFrame(run)
    }
    raf = requestAnimationFrame(run)
    return () => cancelAnimationFrame(raf)
  }, [])

  const drag = (e: PointerEvent) => {
    const el = box.current!
    const to = (x: number) => {
      const r = el.getBoundingClientRect()
      setCut(Math.max(3, Math.min(97, ((x - r.left) / r.width) * 100)))
    }
    el.setPointerCapture(e.pointerId)
    to(e.clientX)
    const move = (m: PointerEvent) => to(m.clientX)
    const end = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
  }

  const info = (k: LayoutKey) => {
    const l = project.layouts[k]
    const issues = findIssues(project.room, l.items).filter((i) => !i.soft)
    return { cost: totalOf(l, project.prices), n: furnitureOf(l.items).length, free: freeArea(project.room, l.items), issues: issues.length, kinds: furnitureOf(l.items).map((i) => kindName(shapeOf(i))) }
  }
  const A = info('a')
  const B = info('b')
  const only = (x: string[], y: string[]) => {
    const rest = [...y]
    return x.filter((n) => {
      const i = rest.indexOf(n)
      if (i < 0) return true
      rest.splice(i, 1)
      return false
    })
  }
  const total = (project.room.width * project.room.length) / 10000
  const top = Math.max(A.cost, B.cost, 1)
  const diff = Math.abs(A.cost - B.cost)
  const rows: { label: string; a: [string, number]; b: [string, number] }[] = [
    { label: t('compare.estimate'), a: [brl(A.cost), A.cost / top], b: [brl(B.cost), B.cost / top] },
    { label: t('compare.free'), a: [area(A.free), A.free / total], b: [area(B.free), B.free / total] },
    { label: t('compare.pieces'), a: [String(A.n), A.n / Math.max(A.n, B.n, 1)], b: [String(B.n), B.n / Math.max(A.n, B.n, 1)] },
    { label: t('compare.conflicts'), a: [String(A.issues), A.issues / Math.max(A.issues, B.issues, 1)], b: [String(B.issues), B.issues / Math.max(A.issues, B.issues, 1)] },
  ]
  const pick = (k: LayoutKey) => {
    set({ sheet: null })
    act.go(k)
  }
  const empty = !A.n || !B.n
  return (
    <section class="full compare" role="dialog" aria-modal="true" aria-labelledby="t-comparar">
      <header>
        <h2 id="t-comparar">{empty ? t('compare.missing') : diff < 1 ? t('compare.same') : t('compare.cheaper', { key: A.cost < B.cost ? 'A' : 'B', value: brl(diff) })}</h2>
        <button type="button" class="round" aria-label={t('compare.close')} onClick={() => set({ sheet: null })}><X /></button>
      </header>
      <div class="compare-body">
        <div class="wipe" ref={box} style={{ '--cut': `${cut}%` }} onPointerDown={drag}>
          <div ref={a} class="shot" />
          <div ref={b} class="shot over" />
          <span class="tag a">A</span><span class="tag b">B</span>
          <input type="range" min="3" max="97" value={cut} aria-label={t('compare.split')} onInput={(e) => setCut(Number(e.currentTarget.value))} />
          <span class="handle" aria-hidden="true"><i><ChevronsLeftRight /></i></span>
        </div>
        <div class="facts">
          <Segmented label={t('view.label')} value={view} options={[{ value: '3d', label: '3D' }, { value: 'planta', label: t('view.plan') }]} onChange={setView} />
          <div class="bars">
            {rows.map((r) => (
              <div class="row">
                <span>{r.label}</span>
                {([['A', r.a], ['B', r.b]] as const).map(([n, v]) => (
                  <div class={`bar ${n.toLowerCase()}`}><em>{n}</em><span><i style={{ width: `${v[1] * 100}%` }} /></span><b>{v[0]}</b></div>
                ))}
              </div>
            ))}
          </div>
          {project.budget !== undefined && (
            <p class="budget-line">{t('compare.budget', { value: brl(project.budget) })} {(['a', 'b'] as const).map((k, i) => {
              const left = budgetLeft(project, project.layouts[k])!
              return <span data-over={left < 0}>{i ? '; ' : ''}{k.toUpperCase()} {left < 0 ? t('compare.over', { value: brl(-left) }) : t('compare.leaves', { value: brl(left) })}</span>
            })}</p>
          )}
          <div class="only">
            {([['a', only(A.kinds, B.kinds)], ['b', only(B.kinds, A.kinds)]] as const).map(([k, list]) => (
              <div>
                <p><b>{t('compare.only', { key: k.toUpperCase() })}</b>{list.length ? list.join(', ') : t('compare.none')}</p>
                <button type="button" class="primary" onClick={() => pick(k)}>{t('compare.continue', { key: k.toUpperCase() })}</button>
                <button type="button" class="ghost" onClick={() => act.copyTo(k === 'a' ? 'b' : 'a')}>{t('compare.copy', { from: k.toUpperCase(), to: k === 'a' ? 'B' : 'A' })}</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
