import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { Minus, Plus } from 'lucide-preact'
import { FINISHES, type FinishGroup } from '../model/finishes'
import { finishLabel, t } from '../i18n'

export const Segmented = <T extends string>(p: {
  label: string
  value: T
  options: { value: T; label: ComponentChildren; aria?: string }[]
  onChange: (v: T) => void
  class?: string
}) => {
  const at = p.options.findIndex((o) => o.value === p.value)
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = (at + d + p.options.length) % p.options.length
    p.onChange(p.options[next].value)
    ;((e.currentTarget as HTMLElement).querySelectorAll('button')[next] as HTMLElement).focus()
  }
  return (
    <div class={`seg ${p.class ?? ''}`} role="radiogroup" aria-label={p.label} onKeyDown={key}
      style={{ '--n': p.options.length, '--i': at }}>
      <span class="seg-thumb" aria-hidden="true" />
      {p.options.map((o) => (
        <button type="button" role="radio" aria-checked={o.value === p.value} aria-label={o.aria}
          tabIndex={o.value === p.value ? 0 : -1} onClick={() => p.onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export const Stepper = (p: { id: string; label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) => {
  const [text, setText] = useState<string | null>(null)
  const timer = useRef(0)
  const live = useRef(p)
  live.current = p
  const clamp = (v: number) => Math.max(p.min, Math.min(p.max, v))
  const stop = () => {
    clearTimeout(timer.current)
    removeEventListener('pointerup', stop)
    removeEventListener('pointercancel', stop)
  }
  useEffect(() => stop, [])
  const bump = (d: number) => live.current.onChange(clamp(Math.round(live.current.value) + d * (p.step ?? 1)))
  const start = (d: number) => {
    bump(d)
    const again = (wait: number) => {
      timer.current = window.setTimeout(() => {
        bump(d)
        again(70)
      }, wait)
    }
    again(420)
    addEventListener('pointerup', stop)
    addEventListener('pointercancel', stop)
  }
  const commit = () => {
    const v = parseFloat((text ?? '').replace(',', '.'))
    if (Number.isFinite(v)) p.onChange(clamp(Math.round(v)))
    setText(null)
  }
  const button = (d: number, label: string, icon: ComponentChildren) => (
    <button type="button" aria-label={label} onPointerDown={(e) => e.button === 0 && start(d)}
      onClick={(e) => e.detail === 0 && bump(d)}>{icon}</button>
  )
  return (
    <div class="stepper">
      <label for={p.id}>{p.label}</label>
      <div>
        {button(-1, t('stepper.less', { label: p.label.toLowerCase() }), <Minus />)}
        <span class="value">
          <input id={p.id} inputMode="numeric" autocomplete="off" value={text ?? String(Math.round(p.value))}
            onFocus={(e) => { setText(String(Math.round(p.value))); const t = e.currentTarget; requestAnimationFrame(() => t.select()) }}
            onInput={(e) => setText(e.currentTarget.value)} onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <i>{p.unit ?? 'cm'}</i>
        </span>
        {button(1, t('stepper.more', { label: p.label.toLowerCase() }), <Plus />)}
      </div>
    </div>
  )
}

export const Slider = (p: { id: string; label: string; value: number; min: number; max: number; step?: number; text: string; onChange: (v: number) => void }) => (
  <div class="slider">
    <label for={p.id}>{p.label}<b>{p.text}</b></label>
    <input id={p.id} type="range" min={p.min} max={p.max} step={p.step ?? 1} value={p.value}
      style={{ '--p': `${((p.value - p.min) / Math.max(1, p.max - p.min)) * 100}%` }}
      onInput={(e) => p.onChange(Number(e.currentTarget.value))} />
  </div>
)

export const Swatches = (p: { label: string; group: FinishGroup; value: string | null; onChange: (id: string) => void }) => {
  const now = FINISHES[p.group].find((f) => f.id === p.value)
  return (
    <div class="swatches" role="radiogroup" aria-label={p.label}>
      <p>{p.label}<b>{now ? finishLabel(p.group, now.id) : t('finish.mixed')}</b></p>
      <div>
        {FINISHES[p.group].map((f) => (
          <button type="button" role="radio" aria-checked={f.id === p.value} aria-label={finishLabel(p.group, f.id)} title={finishLabel(p.group, f.id)}
            data-group={p.group} data-id={f.id} style={{ '--c': f.swatch }} onClick={() => p.onChange(f.id)}><i /></button>
        ))}
      </div>
    </div>
  )
}
