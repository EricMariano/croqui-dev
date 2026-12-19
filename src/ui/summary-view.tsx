import { useEffect, useRef, useState } from 'preact/hooks'
import { Download, FileText, Hammer, Printer, X } from 'lucide-preact'
import { dims } from '../model/catalog'
import { area, brl, meters } from '../model/format'
import { findIssues, linesOf, swingLabel, totalOf, type Line } from '../model/rules'
import { drawPlan } from './plan-drawing'
import type { Stage } from '../scene/stage'
import { get, set, toast } from '../app/store'
import { StoreLinks } from './store-links'
import { composeSheet, embedded, finishText, saveAssembly, saveSheet } from '../app/summary'
import { kindName, t, useI18n } from '../i18n'

export const PieceList = ({ lines }: { lines: Line[] }) => (
  <>
    <ol>
      {lines.map((l, i) => {
        const k = l.shape
        return (
          <li><em>{i + 1}</em><span><b>{l.ids.length} × {kindName(k)}</b><small>{dims(k)}, {finishText(l)}</small><StoreLinks piece={l} /></span><b>{brl(l.total)}</b></li>
        )
      })}
    </ol>
  </>
)

export const Summary = ({ stage }: { stage: Stage }) => {
  useI18n()
  const { project } = get()
  const layout = project.layouts[project.active]
  const lines = linesOf(layout, project.prices)
  const issues = findIssues(project.room, layout.items)
  const photo = useRef<HTMLDivElement>(null)
  const plan = useRef<HTMLDivElement>(null)
  const art = useRef<{ photo: HTMLCanvasElement; plan: HTMLCanvasElement } | null>(null)
  const [busy, setBusy] = useState<'image' | 'pdf' | null>(null)
  const [fallback, setFallback] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    const run = async () => {
      await document.fonts.load('600 20px "Archivo Variable"').catch(() => {})
      if (!live) return
      const p = stage.snapshot(layout, { plan: false, width: 1600, height: 1120 })
      const ratio = (project.room.length + 60) / (project.room.width + 60)
      const draw = (width: number, u: number) => {
        const c = document.createElement('canvas')
        c.width = Math.round(width)
        c.height = Math.round(width * Math.min(1.15, Math.max(0.55, ratio)))
        drawPlan(c.getContext('2d')!, { x: 0, y: 0, w: c.width, h: c.height }, project, layout, u)
        return c
      }
      art.current = { photo: p, plan: draw(1112, 1) }
      photo.current?.replaceChildren(p)
      plan.current?.replaceChildren(draw(plan.current.clientWidth * 2, 1.36))
    }
    run()
    return () => { live = false }
  }, [])

  const save = async () => {
    if (!art.current || busy) return
    setBusy('image')
    try {
      const sheet = composeSheet(project, layout, art.current.photo, art.current.plan)
      const r = await saveSheet(project, sheet)
      if (r === 'saved') toast(t('summary.savedImage'))
      if (r === 'blocked') setFallback(sheet.toDataURL('image/png'))
    } catch {
      toast(t('summary.imageFail'))
    }
    setBusy(null)
  }
  const savePdf = async () => {
    if (busy) return
    setBusy('pdf')
    try {
      
      const views = Object.fromEntries((['a', 'b'] as const)
        .filter((k) => project.layouts[k].items.length)
        .map((k) => [k, stage.snapshot(project.layouts[k], { plan: false, width: 1200, height: 900 }).toDataURL('image/jpeg', 0.86)]))
      const r = await saveAssembly(project, views)
      if (r === 'saved') toast(t('summary.savedPdf'))
      if (r === 'blocked') toast(t('summary.blocked'))
    } catch {
      toast(t('summary.pdfFail'))
    }
    setBusy(null)
  }
  const { door, window: win } = project.room
  const wall = { n: t('summary.wallN'), s: t('summary.wallS'), e: t('summary.wallE'), w: t('summary.wallW') }
  return (
    <section class="full summary" role="dialog" aria-modal="true" aria-labelledby="t-resumo">
      <header>
        <h2 id="t-resumo">{project.name}</h2>
        <button type="button" class="round" aria-label={t('summary.close')} onClick={() => set({ sheet: null })}><X /></button>
      </header>
      <div class="summary-body">
        <div class="photo" ref={photo} role="img" aria-label={t('summary.photo')} />
        <div class="intro-line">
          <div><b>{brl(totalOf(layout, project.prices))}</b><span>{t('summary.estimate', { key: project.active.toUpperCase() })}</span></div>
          <div><b>{area((project.room.width * project.room.length) / 10000)}</b><span>{meters(project.room.width)} × {meters(project.room.length)}</span></div>
        </div>
        <div class="cols">
          <div>
            <h3>{t('summary.plan')}</h3>
            <div class="plan" ref={plan} role="img" aria-label={t('summary.planAria')} />
            <p class="note">{t('summary.openings', { door: door.width, doorWall: wall[door.wall], swing: swingLabel(door), window: win.width, windowWall: wall[win.wall] })}</p>
          </div>
          <div>
            <h3>{t('summary.pieces')}</h3>
            <PieceList lines={lines} />
            {!lines.length && <p class="note">{t('summary.none')}</p>}
            {lines.some((l) => l.shape.modules) && (
              <div class="carpenter">
                <b>{t('summary.planned')}</b>
                <p>{t('summary.plannedNote')}</p>
                <button type="button" class="ghost" onClick={() => set({ sheet: 'orcamento' })}><Hammer />{t('summary.quote')}</button>
              </div>
            )}
            {issues.length > 0 && <div class="pending"><b>{t('summary.pending')}</b>{issues.map((i) => <p>{i.text}</p>)}</div>}
            <p class="note">{t('summary.prices')}</p>
          </div>
        </div>
        {fallback && (
          <div class="fallback">
            <p><b>{t('summary.fallback')}</b> {t('summary.fallbackHold')}</p>
            <img src={fallback} alt={t('summary.fallbackAlt')} />
          </div>
        )}
      </div>
      <footer>
        {!embedded && <button type="button" class="ghost" onClick={() => window.print()}><Printer />{t('summary.print')}</button>}
        <button type="button" class="ghost" onClick={save} disabled={!!busy}><Download />{busy === 'image' ? t('summary.generating') : t('summary.saveImage')}</button>
        <button type="button" class="primary" onClick={savePdf} disabled={!!busy}><FileText />{busy === 'pdf' ? t('summary.generating') : t('summary.sheet')}</button>
      </footer>
    </section>
  )
}
