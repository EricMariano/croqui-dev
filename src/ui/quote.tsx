import { useState } from 'preact/hooks'
import { Mail, MessageCircle, Send, X } from 'lucide-preact'
import { DEADLINES, plannedLines, quoteMessage, reviveRequest, type Deadline, type QuoteRequest } from '../model/quote'
import type { Stage } from '../scene/stage'
import { saveQuote } from '../app/summary'
import { set, toast, useApp } from '../app/store'
import { t, useI18n } from '../i18n'

const KEY = 'cabe:pedido:v1'
const load = (): QuoteRequest => {
  try {
    return reviveRequest(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return reviveRequest(null)
  }
}
const keep = (r: QuoteRequest) => {
  try {
    
    localStorage.setItem(KEY, JSON.stringify({ name: r.name, contact: r.contact, place: r.place }))
  } catch {  }
}

export const Quote = ({ stage }: { stage: Stage }) => {
  useI18n()
  const project = useApp((s) => s.project)
  const key = project.active
  const pieces = plannedLines(project.layouts[key], project.prices)
  const [r, setR] = useState(load)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const up = (patch: Partial<QuoteRequest>) => setR((o) => ({ ...o, ...patch }))
  const message = quoteMessage(r, pieces.reduce((n, p) => n + p.line.ids.length, 0))

  const make = async () => {
    if (busy) return
    setBusy(true)
    keep(r)
    try {
      const view = stage.snapshot(project.layouts[key], { plan: false, width: 1200, height: 900 }).toDataURL('image/jpeg', 0.86)
      const done = await saveQuote(project, key, r, message, view)
      if (done === 'blocked') toast(t('summary.blocked'))
      
      if (done === 'shared') {
        toast(t('quote.ready'))
        set({ sheet: null })
      }
      if (done === 'saved') setSent(true)
    } catch {
      toast(t('quote.fail'))
    }
    setBusy(false)
  }

  const field = (id: keyof QuoteRequest, label: string, hint: string, auto: string) => (
    <div class="field">
      <label for={`pedido-${id}`}>{label}</label>
      <input id={`pedido-${id}`} autocomplete={auto} placeholder={hint} maxLength={80} value={r[id] as string}
        onInput={(e) => up({ [id]: (e.target as HTMLInputElement).value })} />
    </div>
  )

  return (
    <section class="full quote" role="dialog" aria-modal="true" aria-labelledby="t-pedido">
      <header>
        <h2 id="t-pedido">{t('quote.title')}</h2>
        <button type="button" class="round" aria-label={t('quote.close')} onClick={() => set({ sheet: null })}><X /></button>
      </header>
      <div class="quote-body">
        {sent ? (<>
          <p>{t('quote.saved')}</p>
          <blockquote>{message}</blockquote>
          <div class="quote-send">
            <a class="primary" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener"><MessageCircle />{t('quote.whatsapp')}</a>
            <a class="ghost" href={`mailto:?subject=${encodeURIComponent(t('quote.subject', { name: project.name }))}&body=${encodeURIComponent(message)}`}><Mail />{t('quote.email')}</a>
          </div>
          <p class="note">{t('quote.attach')}</p>
        </>) : (<>
          {pieces.length ? (
            <p>{t(pieces.length === 1 ? 'quote.intro_one' : 'quote.intro_other', { count: pieces.length })}</p>
          ) : (
            <p class="ai-gate">{t('quote.missing')}</p>
          )}
          {field('name', t('quote.name'), t('quote.nameHint'), 'name')}
          {field('contact', t('quote.contact'), t('quote.contactHint'), 'tel')}
          {field('place', t('quote.place'), t('quote.placeHint'), 'address-level2')}
          <div class="field">
            <label for="pedido-prazo">{t('quote.deadline')}</label>
            <select id="pedido-prazo" value={r.when} onChange={(e) => up({ when: (e.target as HTMLSelectElement).value as Deadline })}>
              {Object.keys(DEADLINES).map((v) => <option value={v}>{t(`deadline.${v}`)}</option>)}
            </select>
          </div>
          <div class="field">
            <label for="pedido-notas">{t('quote.notes')}</label>
            <textarea id="pedido-notas" rows={3} maxLength={600} placeholder={t('quote.notesHint')} value={r.notes}
              onInput={(e) => up({ notes: (e.target as HTMLTextAreaElement).value })} />
          </div>
          <label class="check">
            <input type="checkbox" checked={r.price} onChange={(e) => up({ price: (e.target as HTMLInputElement).checked })} />
            <span>{t('quote.showPrice')}<small>{t('quote.showPriceHint')}</small></span>
          </label>
          <p class="note">{t('quote.local')}</p>
        </>)}
      </div>
      <footer>
        {sent
          ? <button type="button" onClick={() => setSent(false)}>{t('quote.back')}</button>
          : <button type="button" class="primary" onClick={make} disabled={busy || !pieces.length}><Send />{busy ? t('quote.making') : t('quote.make')}</button>}
      </footer>
    </section>
  )
}
