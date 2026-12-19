import { useState } from 'preact/hooks'
import { ArrowLeftRight, BetweenHorizontalStart, Plus, Trash2 } from 'lucide-preact'
import { plannedOf, type Kind } from '../model/catalog'
import { finish } from '../model/finishes'
import {
  clearOf, countRange, facade, FILL_ORDER, heightOf, maxWidth, minHeight, minWidth, partRange, partText, setPartHeight,
} from '../model/planned'
import type { Fill, Module, Section } from '../model/types'
import { act, selectedItem, useApp } from '../app/store'
import { Stepper } from './controls'
import { t, useI18n } from '../i18n'

const guess = (fill: Fill, clear: number) => {
  const [lo, hi] = countRange(fill, clear)
  const n = fill === 'gavetas' ? 3 : fill === 'sapateira' ? Math.round(clear / 20) : Math.round(clear / 45)
  return Math.max(lo, Math.min(hi, n))
}

export const PlanEditor = ({ id, shape }: { id: string; shape: Kind }) => {
  useI18n()
  const [sel, setSel] = useState<[number, number]>([0, 0])
  const paint = useApp((s) => finish('paint', selectedItem(s)?.finish.nicho ?? ''))
  const p = plannedOf(shape)!
  const { modules, hung } = p
  const i = Math.min(sel[0], modules.length - 1)
  const m = modules[i]
  const j = Math.min(sel[1], m.parts.length - 1)
  const part = m.parts[j]
  const f = facade(p)
  const total = shape.range.w
  const MH = heightOf(m, p.h)
  const rest = p.w - m.w
  const save = (list: Module[], key = '') => act.plan(id, list, key)
  const setModule = (next: Module, key = '') => save(modules.map((o, n) => (n === i ? next : o)), key)
  const setParts = (parts: Section[], key = '') => setModule({ ...m, parts }, key)

  const refill = (fill: Fill) => {
    const parts = m.parts.map((q, k) => (k === j ? { ...q, fill } : q))
    parts[j].n = guess(fill, clearOf(parts, j, hung))
    setParts(parts)
  }
  const half = Math.floor(part.h / 2)
  const halves: Section[] = [...m.parts.slice(0, j), { ...part, h: half }, { ...part, h: part.h - half }, ...m.parts.slice(j + 1)]
  const split = () => {
    halves[j].n = guess(part.fill, clearOf(halves, j, hung))
    halves[j + 1].n = guess(part.fill, clearOf(halves, j + 1, hung))
    setParts(halves)
    setSel([i, j + 1])
  }
  const drop = () => {
        const t = j ? j - 1 : 1
    setParts(m.parts.map((q, k) => (k === t ? { ...q, h: q.h + part.h } : q)).filter((_, k) => k !== j))
    setSel([i, j ? j - 1 : 0])
  }
  const fresh: Module = { w: Math.min(60, total[1] - p.w), parts: [{ fill: 'portas', h: p.h, n: 1 }] }
  const add = () => {
    save([...modules.slice(0, i + 1), fresh, ...modules.slice(i + 1)])
    setSel([i + 1, 0])
  }
  const [lo, hi] = countRange(part.fill, clearOf(m.parts, j, hung))
  const [plo, phi] = partRange(m, j, MH, hung)
  const counts = part.fill === 'gavetas' ? t('plan.drawers') : part.fill === 'sapateira' ? t('plan.steps') : t('plan.shelves')

  return (
    <div class="more plan-editor">
      <div class="facade-row">
        <div class="facade-box">
          <div class="facade" style={{ '--r': f.W / f.H }}>
            <svg viewBox={`0 0 ${f.W} ${f.H}`} preserveAspectRatio="none" aria-hidden="true">
              {f.bays.map((b, n) => (
                <g>
                  <rect class={n === i ? 'mod on' : 'mod'} x={b.x0} width={b.x1 - b.x0} y={f.H - b.H} height={b.H} />
                  {b.cells.map((c, k) => (
                    <g>
                      {c.fill === 'nicho' && <rect class="niche" style={{ fill: paint.swatch }} x={b.in0} width={b.in1 - b.in0} y={f.H - c.b1} height={c.b1 - c.b0} />}
                      {k > 0 && <line class="cut" x1={b.x0} x2={b.x1} y1={f.H - c.z0} y2={f.H - c.z0} />}
                      {c.faces.map((q) => <rect class="ln" x={q.x0 + 8} width={q.x1 - q.x0 - 16} y={f.H - q.z1 + 8} height={q.z1 - q.z0 - 16} />)}
                      {!c.faces.length && c.shelves.map((z) => (c.fill === 'sapateira'
                        ? <line class="ln" x1={b.in0} x2={b.in1} y1={f.H - z - 30} y2={f.H - z - 30} />
                        : <line class="ln" x1={b.in0} x2={b.in1} y1={f.H - z} y2={f.H - z} />))}
                      {c.rod !== undefined && <line class="rod" x1={b.in0 + 10} x2={b.in1 - 10} y1={f.H - c.rod} y2={f.H - c.rod} />}
                      {c.fill === 'vao' && <line class="ln dash" x1={b.in0} x2={b.in1} y1={f.H - c.b0} y2={f.H - c.b1} />}
                    </g>
                  ))}
                </g>
              ))}
            </svg>
            <div class="cells" role="radiogroup" aria-label={t('plan.bay')}>
              {f.bays.map((b, n) => b.cells.map((c, k) => {
                const on = n === i && k === j
                const q = modules[n].parts[k]
                return (
                  <button type="button" role="radio" aria-checked={on}
                    aria-label={t('plan.bayAria', { mod: n + 1, part: k + 1, text: partText(q), h: q.h })}
                    style={{ left: `${(b.x0 / f.W) * 100}%`, width: `${((b.x1 - b.x0) / f.W) * 100}%`, bottom: `${(c.z0 / f.H) * 100}%`, height: `${((c.z1 - c.z0) / f.H) * 100}%` }}
                    onClick={() => setSel([n, k])}>
                    {on && <small>{q.h}</small>}
                  </button>
                )
              }))}
            </div>
            <div class="widths" aria-hidden="true">
              {modules.map((o) => <span style={{ flexGrow: o.w }}>{o.w}</span>)}
            </div>
          </div>
        </div>
        <button type="button" class="bay-add" aria-label={t('plan.addBay')} title={t('plan.addBayTitle')}
          disabled={total[1] - p.w < minWidth(fresh)} onClick={add}><Plus /></button>
      </div>

      <section class="plan-part" aria-label={t('plan.chosen')}>
        <h3>{t('plan.partOf', { n: j + 1, total: m.parts.length })}{m.parts.length > 1 && <small>{t('plan.bottomUp')}</small>}</h3>
        <div class="fills" role="radiogroup" aria-label={t('plan.fill')}>
          {FILL_ORDER.map((v) => (
            <button type="button" role="radio" class="chip" aria-checked={part.fill === v}
              onClick={() => part.fill !== v && refill(v)}>{t(`fill.${v}`)}</button>
          ))}
        </div>
        <div class="pair">
          {m.parts.length > 1 && <Stepper id="comp-altura" label={t('plan.partHeight')} value={part.h} min={plo} max={Math.max(plo, phi)}
            onChange={(h) => setParts(setPartHeight(m.parts, j, h, MH, hung), `comp:${id}:${i}:${j}`)} />}
          {hi > 0 && <Stepper id="comp-conta" label={counts} unit="" value={part.n} min={lo} max={hi}
            onChange={(n) => setParts(m.parts.map((q, k) => (k === j ? { ...q, n } : q)), `compn:${id}:${i}:${j}`)} />}
        </div>
        <div class="plan-tools">
          <button type="button" class="link" disabled={minHeight({ ...m, parts: halves }, hung) > MH} onClick={split}><BetweenHorizontalStart />{t('plan.split')}</button>
          {m.parts.length > 1 && <button type="button" class="link" onClick={drop}><Trash2 />{t('plan.dropPart')}</button>}
        </div>
      </section>

      <section class="plan-part" aria-label={t('plan.module')}>
        <h3>{t('plan.moduleOf', { n: i + 1, total: modules.length })}{modules.length > 1 && <small>{t('plan.leftRight')}</small>}</h3>
        <div class="pair">
          <Stepper id="mod-largura" label={t('plan.moduleWidth')} value={m.w} min={Math.max(minWidth(m), total[0] - rest)} max={Math.min(maxWidth(m), total[1] - rest)}
            onChange={(w) => setModule({ ...m, w }, `mod:${id}:${i}`)} />
          <Stepper id="mod-altura" label={t('plan.moduleHeight')} value={MH} min={Math.max(minHeight(m, hung), shape.range.h[0])} max={shape.range.h[1]}
            onChange={(h) => setModule({ ...m, h }, `modh:${id}:${i}`)} />
        </div>
        {modules.length > 1 && <div class="plan-tools">
          <button type="button" class="link" onClick={() => { save([...modules].reverse()); setSel([modules.length - 1 - i, j]) }}><ArrowLeftRight />{t('plan.reverse')}</button>
          <button type="button" class="link" disabled={rest < total[0]} onClick={() => { save(modules.filter((_, n) => n !== i)); setSel([Math.max(0, i - 1), 0]) }}><Trash2 />{t('plan.dropModule')}</button>
        </div>}
      </section>
      <p class="note">{t('plan.note')}</p>
    </div>
  )
}
