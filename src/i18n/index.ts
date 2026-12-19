import i18next from 'i18next'
import { useEffect, useState } from 'preact/hooks'
import type { Kind } from '../model/catalog'
import { finish, type FinishGroup } from '../model/finishes'
import { en } from './en'
import { es } from './es'
import { pt } from './pt'

export const LANGS = ['pt', 'en', 'es'] as const
export type Lang = (typeof LANGS)[number]

const KEY = 'cabe:preferencias:v1'

const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang)

const detect = (): Lang => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}').lang
    if (isLang(saved)) return saved
  } catch {  }
  if (import.meta.env?.MODE === 'test') return 'pt'
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'pt').toLowerCase()
  if (nav.startsWith('en')) return 'en'
  if (nav.startsWith('es')) return 'es'
  return 'pt'
}

const apply = (lang: Lang) => {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang
}

void i18next.init({
  lng: detect(),
  fallbackLng: 'pt',
  supportedLngs: [...LANGS],
  resources: {
    pt: { translation: pt },
    en: { translation: en },
    es: { translation: es },
  },
  interpolation: { escapeValue: false },
  returnNull: false,
})
apply(detect())

export const t = (key: string, vars?: Record<string, unknown>) => String(i18next.t(key, vars ?? {}))

export const lang = (): Lang => (isLang(i18next.resolvedLanguage) ? i18next.resolvedLanguage : 'pt')

export const locale = () => (lang() === 'en' ? 'en-US' : lang() === 'es' ? 'es' : 'pt-BR')

export const setLang = async (next: Lang) => {
  await i18next.changeLanguage(next)
  apply(next)
  try {
    const prefs = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    localStorage.setItem(KEY, JSON.stringify({ ...prefs, lang: next }))
  } catch {  }
}

export const useI18n = () => {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    i18next.on('languageChanged', f)
    return () => { i18next.off('languageChanged', f) }
  }, [])
  return lang()
}

export const kindName = (k: Pick<Kind, 'id' | 'name' | 'w' | 'd'>) => {
  if (k.id === 'mesa-120' || k.id === 'mesa-160') return t('kind.mesaN', { w: k.w })
  if (k.id === 'tapete') return t('kind.tapeteN', { w: k.w, d: k.d })
  return t(`kind.${k.id}`, { defaultValue: k.name })
}

export const catName = (category: string) => t(`cat.${category}`, { defaultValue: category })

export const slotLabel = (label: string) => t(`slot.${label}`, { defaultValue: label })

export const finishLabel = (group: FinishGroup, id: string) => {
  const named = t(`finishName.${group}.${id}`, { defaultValue: '' })
  if (named) return named
  return t(`finishName.${id}`, { defaultValue: finish(group, id).name })
}

export const templateName = (id: string, fallback: string) => t(`template.${id}.name`, { defaultValue: fallback })
export const templateText = (id: string, fallback: string) => t(`template.${id}.text`, { defaultValue: fallback })
