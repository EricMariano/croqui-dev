import { locale } from '../i18n'

const money = () => new Intl.NumberFormat(locale(), { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const brl = (v: number) => money().format(v)
export const meters = (cm: number) => `${(cm / 100).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`
export const area = (m2: number) => `${m2.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m²`
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
