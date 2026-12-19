import { useEffect, useRef, useState } from 'preact/hooks'
import { Camera, X } from 'lucide-preact'
import { arReady, measureWithCamera, onApple } from '../app/ar-ruler'
import { meters } from '../model/format'
import { applyMeasures, measuresOf, SIDES, type Measures } from '../model/measure'
import { CEILING, LIMITS } from '../model/rules'
import type { Wall } from '../model/types'
import { commit, get, set, toast } from '../app/store'
import { Segmented } from './controls'
import { t, useI18n } from '../i18n'

type Field = { label: string; value: number; min: number; max: number; set: (v: number) => void }
interface Step {
  title: string
  how: string
  
  mark: { wall: Wall; part?: 'door' | 'window'; tall?: boolean }
  fields: Field[]
  extra?: preact.ComponentChildren
}

const Sketch = ({ m, mark }: { m: Measures; mark: Step['mark'] }) => {
  const W = 220
  const k = Math.min(W / m.width, 160 / m.length)
  const w = m.width * k
  const l = m.length * k
  const x0 = (260 - w) / 2
  const y0 = 18
  const seg: Record<Wall, [number, number, number, number]> = {
    n: [x0, y0, x0 + w, y0], s: [x0, y0 + l, x0 + w, y0 + l], w: [x0, y0, x0, y0 + l], e: [x0 + w, y0, x0 + w, y0 + l],
  }
  
  const span = (wall: Wall, from: number, width: number, mirrored = wall === 'w' || wall === 's') => {
    const [ax, ay, bx, by] = seg[wall]
    const len = wall === 'n' || wall === 's' ? m.width : m.length
    const a = (mirrored ? len - from - width : from) / len
    const b = a + width / len
    return [ax + (bx - ax) * a, ay + (by - ay) * a, ax + (bx - ax) * b, ay + (by - ay) * b]
  }
  const door = span('s', m.door.from, m.door.width, false)
  const win = span(m.window.wall, m.window.from, m.window.width)
  const hot = mark.part ? (mark.part === 'door' ? door : win) : seg[mark.wall]
  return (
    <svg class="sketch" viewBox={`0 0 260 ${l + 70}`} aria-hidden="true">
      <rect x={x0} y={y0} width={w} height={l} class="floor" />
      <line x1={door[0]} y1={door[1]} x2={door[2]} y2={door[3]} class="gap" />
      <line x1={win[0]} y1={win[1]} x2={win[2]} y2={win[3]} class="glass" />
      <line x1={hot[0]} y1={hot[1]} x2={hot[2]} y2={hot[3]} class={mark.tall ? 'hot tall' : 'hot'} />
      {}
      <g transform={`translate(${x0 + w / 2} ${y0 + l - 22})`} class="you">
        <circle r="7" /><path d="M-5 -9 L0 -17 L5 -9" />
      </g>
      <text x="130" y={y0 + l + 40} text-anchor="middle">{t('measure.you')}</text>
    </svg>
  )
}

export const Measure = () => {
  useI18n()
  const [m, setM] = useState(() => measuresOf(get().project))
  const [i, setI] = useState(0)
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState('')
  const overlay = useRef<HTMLDivElement>(null)
  const apple = useState(onApple)[0]
  useEffect(() => void arReady().then(setCamera), [])

  const up = (patch: Partial<Measures>) => setM((o) => ({ ...o, ...patch }))
  const door = (patch: Partial<Measures['door']>) => setM((o) => ({ ...o, door: { ...o.door, ...patch } }))
  const win = (patch: Partial<Measures['window']>) => setM((o) => ({ ...o, window: { ...o.window, ...patch } }))
  const side = t(`measure.side${m.window.wall.toUpperCase()}`)

  const steps: Step[] = [
    { title: t('measure.front'), how: t('measure.frontHow'), mark: { wall: 'n' },
      fields: [{ label: t('measure.width'), value: m.width, min: LIMITS.min, max: LIMITS.max, set: (width) => up({ width }) }] },
    { title: t('measure.right'), how: t('measure.rightHow'), mark: { wall: 'e' },
      fields: [{ label: t('measure.length'), value: m.length, min: LIMITS.min, max: LIMITS.max, set: (length) => up({ length }) }] },
    { title: t('measure.ceiling'), how: t('measure.ceilingHow'), mark: { wall: 'n', tall: true },
      fields: [{ label: t('measure.ceilingHeight'), value: m.ceiling, min: CEILING.min, max: CEILING.max, set: (ceiling) => up({ ceiling }) }] },
    { title: t('measure.doorStep'), how: t('measure.doorHow'), mark: { wall: 's', part: 'door' },
      fields: [
        { label: t('measure.doorFrom'), value: m.door.from, min: 0, max: m.width - 60, set: (from) => door({ from }) },
        { label: t('measure.opening'), value: m.door.width, min: 60, max: 120, set: (width) => door({ width }) },
        { label: t('measure.openingHeight'), value: m.door.height, min: 180, max: m.ceiling - 5, set: (height) => door({ height }) },
      ],
      extra: (<>
        <Segmented label={t('measure.hinges')} value={m.door.hinge} options={[{ value: 'esquerda', label: t('measure.hingeLeft') }, { value: 'direita', label: t('measure.hingeRight') }]} onChange={(hinge) => door({ hinge })} />
        <Segmented label={t('measure.swing')} value={m.door.swing} options={[{ value: 'in', label: t('measure.swingIn') }, { value: 'out', label: t('measure.swingOut') }]} onChange={(swing) => door({ swing })} />
      </>) },
    { title: t('measure.windowStep'), how: t('measure.windowHow'), mark: { wall: m.window.wall, part: 'window' },
      extra: <Segmented label={t('measure.whichWall')} value={m.window.wall} options={SIDES.map((s) => ({ value: s.wall, label: t(`measure.side${s.wall.toUpperCase()}Full`).replace(', na parede da porta', '').replace(', on the door wall', '').replace(', en la pared de la puerta', '') }))} onChange={(wall) => win({ wall })} />,
      fields: [
        { label: t('measure.windowFrom', { side }), value: m.window.from, min: 0, max: (m.window.wall === 'n' || m.window.wall === 's' ? m.width : m.length) - 40, set: (from) => win({ from }) },
        { label: t('measure.windowWidth'), value: m.window.width, min: 40, max: 300, set: (width) => win({ width }) },
        { label: t('measure.sill'), value: m.window.sill, min: 0, max: m.ceiling - 40, set: (sill) => win({ sill }) },
        { label: t('measure.windowHeight'), value: m.window.height, min: 30, max: m.ceiling - m.window.sill - 5, set: (height) => win({ height }) },
      ] },
  ]
  const last = i === steps.length
  const step = steps[Math.min(i, steps.length - 1)]

  const use = () => {
    commit(applyMeasures(get().project, m), '', { sheet: null, opening: null, selected: null, tab: 'espaco' })
    toast(t('measure.ready', { size: `${meters(m.width)} × ${meters(m.length)}` }))
  }
  const shoot = async (f: Field) => {
    setBusy(true)
    try {
      const cm = await measureWithCamera({ say: setHint, overlay: overlay.current! })
      if (cm) f.set(Math.max(f.min, Math.min(f.max, cm)))
    } catch {
      toast(t('measure.cameraFail'))
    } finally {
      setBusy(false)
      setHint('')
    }
  }

  return (
    <section class="full measure" role="dialog" aria-modal="true" aria-labelledby="t-medir">
      <header>
        <h2 id="t-medir">{last ? t('measure.review') : step.title}</h2>
        <button type="button" class="round" aria-label={t('measure.close')} onClick={() => set({ sheet: null })}><X /></button>
      </header>
      <div class="measure-body">
        <ol class="dots" aria-label={t('measure.step', { n: i + 1, total: steps.length + 1 })}>
          {[...steps, null].map((_, n) => <li key={n} class={n === i ? 'on' : n < i ? 'done' : ''} />)}
        </ol>
        {last ? (
          <dl class="review">
            <dt>{t('measure.room')}</dt><dd>{t('measure.roomValue', { size: `${meters(m.width)} × ${meters(m.length)}`, ceiling: meters(m.ceiling) })}</dd>
            <dt>{t('measure.door')}</dt><dd>{t('measure.doorValue', { width: m.door.width, from: m.door.from, swing: t(m.door.swing === 'in' ? 'measure.inside' : 'measure.outside') })}</dd>
            <dt>{t('measure.window')}</dt><dd>{t('measure.windowValue', { side, width: m.window.width, height: m.window.height, from: m.window.from, sill: m.window.sill })}</dd>
            <dd class="note">{t('measure.reviewNote')}</dd>
          </dl>
        ) : (<>
          <Sketch m={m} mark={step.mark} />
          <p>{step.how}</p>
          {step.extra}
          {step.fields.map((f) => (
            <div class="field" key={f.label}>
              <label for={`medida-${f.label}`}>{f.label}</label>
              <div class="cm">
                <input id={`medida-${f.label}`} type="number" inputMode="numeric" min={f.min} max={f.max} value={f.value}
                  onChange={(e) => {
                    const v = Number((e.target as HTMLInputElement).value)
                    if (Number.isFinite(v)) f.set(Math.round(Math.max(f.min, Math.min(f.max, v))))
                  }} />
                <span>cm</span>
                {camera && <button type="button" class="ghost" disabled={busy} aria-label={t('measure.camera', { label: f.label.toLowerCase() })} onClick={() => shoot(f)}><Camera /></button>}
              </div>
            </div>
          ))}
          {!camera && apple && <p class="note apple-tip">{t('measure.apple')}</p>}
          {camera && <p class="note">{t('measure.cameraNote')}</p>}
        </>)}
      </div>
      <div ref={overlay} class="ar-overlay" hidden={!busy}><p>{hint}</p></div>
      <footer>
        <button type="button" onClick={() => (i ? setI(i - 1) : set({ sheet: null }))}>{i ? t('measure.back') : t('measure.cancel')}</button>
        {last ? <button type="button" class="primary" onClick={use}>{t('measure.use')}</button>
          : <button type="button" class="primary" onClick={() => setI(i + 1)}>{t('measure.next')}</button>}
      </footer>
    </section>
  )
}
