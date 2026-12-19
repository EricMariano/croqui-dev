import { t } from '../i18n'
import { linesOf, type Line } from './rules'
import type { Layout } from './types'

export interface QuoteRequest {
  name: string
  
  contact: string
  
  place: string
  when: Deadline
  notes: string
  
  price: boolean
}

export const DEADLINES = {
  livre: 'Sem pressa',
  mes: 'Dentro de um mês',
  dois: 'Em até dois meses',
  data: 'Tenho uma data: veja as observações',
} as const
export type Deadline = keyof typeof DEADLINES

export const emptyRequest = (): QuoteRequest => ({ name: '', contact: '', place: '', when: 'livre', notes: '', price: false })

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '')

export const reviveRequest = (raw: unknown): QuoteRequest => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    name: clip(r.name, 80), contact: clip(r.contact, 80), place: clip(r.place, 80),
    when: typeof r.when === 'string' && r.when in DEADLINES ? (r.when as Deadline) : 'livre',
    notes: typeof r.notes === 'string' ? r.notes.trim().slice(0, 600) : '',
    price: r.price === true,
  }
}

export const plannedLines = (layout: Layout, prices: Record<string, number>): { line: Line; number: number }[] =>
  linesOf(layout, prices).flatMap((line, i) => (line.shape.modules ? [{ line, number: i + 1 }] : []))

export const quoteMessage = (r: QuoteRequest, pieces: number, place = r.place) =>
  [
    t(pieces === 1 ? 'quote.hello_one' : 'quote.hello_other', { count: pieces }),
    t('quote.pdf'),
    place ? t('quote.at', { place }) : '',
    t('quote.thanks'),
    r.name,
  ].filter(Boolean).join(' ')
