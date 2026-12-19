import type { jsPDF } from 'jspdf'
import type { LayoutKey, Project, Pt } from '../model/types'
import regular from '../assets/fonts/archivo-regular.ttf?inline'
import bold from '../assets/fonts/archivo-bold.ttf?inline'
import display from '../assets/fonts/archivo-display.ttf?inline'

export type Rgb = [number, number, number]
export const INK: Rgb = [29, 52, 116]
export const TEXT: Rgb = [42, 26, 32]
export const SOFT: Rgb = [107, 86, 92]
export const LINE: Rgb = [226, 214, 208]
export const RED: Rgb = [178, 42, 32]
export const GREEN: Rgb = [47, 122, 75]
export const ORANGE: Rgb = [192, 97, 43]
export const CLAY: Rgb = [220, 185, 165]

export const BRAND: Rgb = [18, 56, 172]
export const SUN: Rgb = [250, 72, 28]
export const CREAM: Rgb = [255, 245, 228]

export const KEY_COLOR: Record<LayoutKey, Rgb> = { a: INK, b: [176, 115, 90] }

export const M = 12
export const HEAD = 19

export const BOTTOM = 20

export const DIM = 7

export const latin = (s: string) => s.replace(/ /g, ' ').replace(/[^\x20-\xFF–—‘’“”•…€]/g, '').replace(/ {2,}/g, ' ').trim()

export const tint = (hex: string, k: number): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(255 - (255 - v) * k)) as Rgb
}

export const rgb = (hex: string): Rgb => tint(hex, 1)

export const cm = (v: number) => String(Math.round(v))

const FONTS = [
  ['archivo-regular.ttf', regular, 'Archivo', 'normal'],
  ['archivo-bold.ttf', bold, 'Archivo', 'bold'],
  ['archivo-display.ttf', display, 'ArchivoDisplay', 'normal'],
] as const

const register = (doc: jsPDF) => {
  for (const [file, data, family, style] of FONTS) {
    doc.addFileToVFS(file, data.slice(data.indexOf(',') + 1))
    doc.addFont(file, family, style)
  }
}

export interface PageInfo {
  key?: LayoutKey
  scale?: string
}

export interface TextOptions {
  bold?: boolean
  display?: boolean
  color?: Rgb
  align?: 'left' | 'center' | 'right'
  max?: number
  angle?: number
  
  space?: number
}

export class Sheet {
  pages: Record<number, PageInfo> = {}
  constructor(public doc: jsPDF) {
    register(doc)
  }
  get w() { return this.doc.internal.pageSize.getWidth() }
  get h() { return this.doc.internal.pageSize.getHeight() }
  get page() { return this.doc.getCurrentPageInfo().pageNumber }

  font(size: number, o: { bold?: boolean; display?: boolean } = {}) {
    this.doc.setFont(o.display ? 'ArchivoDisplay' : 'Archivo', o.bold && !o.display ? 'bold' : 'normal')
    this.doc.setFontSize(size)
  }

  width(s: string, size: number, o: { bold?: boolean; display?: boolean; space?: number } = {}) {
    this.font(size, o)
    const t = latin(s)
    return this.doc.getTextWidth(t) + (o.space ?? 0) * Math.max(0, t.length - 1)
  }

  
  wrap(s: string, size: number, width: number, o: { bold?: boolean } = {}): string[] {
    this.font(size, o)
    return this.doc.splitTextToSize(latin(s), width) as string[]
  }

  text(s: string, x: number, y: number, size: number, o: TextOptions = {}) {
    const { doc } = this
    this.font(size, o)
    doc.setTextColor(...(o.color ?? TEXT))
    let t = latin(s)
    if (o.max && doc.getTextWidth(t) > o.max) {
      while (t && doc.getTextWidth(`${t}…`) > o.max) t = t.slice(0, -1)
      t = `${t.trimEnd()}…`
    }
    if (o.space) {
      
      const w = doc.getTextWidth(t) + o.space * (t.length - 1)
      const left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x
      doc.text(t, left, y, { charSpace: o.space })
      return
    }
    doc.text(t, x, y, { align: o.align ?? 'left', angle: o.angle ?? 0 })
  }

  
  label(s: string, x: number, y: number, o: { color?: Rgb; align?: 'left' | 'right'; size?: number } = {}) {
    this.text(s.toUpperCase(), x, y, o.size ?? 6.5, { bold: true, color: o.color ?? SOFT, space: 0.35, align: o.align })
  }

  pen(color: Rgb, mm: number, dash: number[] = []) {
    this.doc.setDrawColor(...color)
    this.doc.setLineWidth(mm)
    this.doc.setLineDashPattern(dash, 0)
  }

  path(pts: Pt[], o: { fill?: Rgb; stroke?: boolean; close?: boolean } = {}) {
    if (o.fill) this.doc.setFillColor(...o.fill)
    const steps = pts.slice(1).map((p, i) => [p.x - pts[i].x, p.y - pts[i].y])
    const style = o.fill ? (o.stroke === false ? 'F' : 'FD') : 'S'
    this.doc.lines(steps, pts[0].x, pts[0].y, [1, 1], style, o.close ?? true)
  }

  line(a: Pt, b: Pt) {
    this.doc.line(a.x, a.y, b.x, b.y)
  }

  box(x: number, y: number, w: number, h: number, fill: Rgb, r = 0) {
    this.doc.setFillColor(...fill)
    if (r) this.doc.roundedRect(x, y, w, h, r, r, 'F')
    else this.doc.rect(x, y, w, h, 'F')
  }

  
  dim(a: Pt, b: Pt, label: string, size = 8) {
    const upright = Math.abs(a.x - b.x) < 0.01
    this.pen(INK, 0.18)
    this.line(a, b)
    this.pen(INK, 0.35)
    for (const p of [a, b]) this.line({ x: p.x - 0.9, y: p.y + 0.9 }, { x: p.x + 0.9, y: p.y - 0.9 })
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const tw = this.width(label, size, { bold: true })
    const cap = size * 0.25
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    this.doc.setFillColor(255, 255, 255)
    
    const beside = tw + 3 > len ? cap / 2 + 0.9 : 0
    if (upright) {
      if (!beside) this.doc.rect(mid.x - cap / 2 - 0.5, mid.y - tw / 2 - 0.7, cap + 1, tw + 1.4, 'F')
      this.text(label, mid.x + cap / 2 - beside, mid.y + tw / 2, size, { bold: true, color: INK, angle: 90 })
    } else {
      if (!beside) this.doc.rect(mid.x - tw / 2 - 0.7, mid.y - cap / 2 - 0.5, tw + 1.4, cap + 1, 'F')
      this.text(label, mid.x - tw / 2, mid.y + cap / 2 - beside, size, { bold: true, color: INK })
    }
  }

  tag(label: string, x: number, y: number) {
    const r = label.length > 2 ? 3.1 : 2.5
    this.pen(INK, 0.3)
    this.doc.setFillColor(255, 255, 255)
    this.doc.circle(x, y, r, 'FD')
    this.text(label, x, y + 0.95, 7.5, { bold: true, color: INK, align: 'center' })
  }

  
  check(x: number, y: number, size = 3.4) {
    this.pen(INK, 0.3)
    this.doc.setFillColor(255, 255, 255)
    this.doc.roundedRect(x, y, size, size, 0.5, 0.5, 'FD')
  }

  
  chip(key: LayoutKey, x: number, y: number, size = 5.5) {
    this.box(x, y, size, size, KEY_COLOR[key], size * 0.22)
    this.text(key.toUpperCase(), x + size / 2, y + size * 0.72, size * 1.45, { bold: true, color: [255, 255, 255], align: 'center' })
  }

  
  point(label: string, x: number, y: number, ceiling = false) {
    this.pen(INK, 0.3)
    this.doc.setFillColor(255, 255, 255)
    if (ceiling) {
      const r = 3.2
      this.doc.circle(x, y, r, 'FD')
      this.pen(LINE, 0.25)
      const e = r * 0.7
      this.line({ x: x - e, y: y - e }, { x: x + e, y: y + e })
      this.line({ x: x + e, y: y - e }, { x: x - e, y: y + e })
    } else this.doc.roundedRect(x - 3.4, y - 2.3, 6.8, 4.6, 0.8, 0.8, 'FD')
    this.text(label, x, y + 0.95, 7, { bold: true, color: INK, align: 'center' })
  }

  
  logo(x: number, y: number, size: number) {
    const k = size / 128
    const at = (v: number[]): Pt[] => Array.from({ length: v.length / 2 }, (_, i) => ({ x: x + v[i * 2] * k, y: y + v[i * 2 + 1] * k }))
    this.path(at([12, 38, 64, 12, 64, 32, 32, 48, 32, 80, 64, 64, 116, 90, 64, 116, 55, 111.5, 74, 102, 74, 93, 46, 107, 37, 102.5, 56, 93, 56, 84, 28, 98, 12, 90]), { fill: BRAND, stroke: false })
    this.path(at([76, 46, 116, 66, 116, 80, 76, 60]), { fill: BRAND, stroke: false })
    this.doc.setFillColor(...SUN)
    this.doc.circle(x + 92 * k, y + 28 * k, 18 * k, 'F')
  }
}

export const header = (s: Sheet, project: Project, key: LayoutKey | null, title: string, right: string, kicker?: string) => {
  s.pages[s.page] = { key: key ?? undefined, scale: right.startsWith('Escala') ? right.replace('Escala ', '') : undefined }
  s.label(kicker ?? (key ? `Alternativa ${key.toUpperCase()}` : project.name), M, M + 3)
  s.text(title, M, M + 10.5, 15, { display: true, max: s.w - M * 2 - (right ? 45 : 0) })
  if (right) s.text(right, s.w - M, M + 10.5, 13, { display: true, color: INK, align: 'right' })
  s.pen(INK, 0.45)
  s.line({ x: M, y: M + 14 }, { x: s.w - M, y: M + 14 })
}

export const finishPages = (s: Sheet, project: Project, date: Date, tabs: boolean) => {
  const { doc } = s
  const total = doc.getNumberOfPages()
  const day = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    const info = s.pages[i] ?? {}
    const h = 9.5
    const y = s.h - 6 - h
    const x0 = M
    const brand = 33
    const cells: [string, string, number][] = [
      ['Projeto', project.name, 2.4],
      ...(info.key ? [['Alternativa', info.key.toUpperCase(), 1] as [string, string, number]] : []),
      ...(info.scale ? [['Escala', info.scale, 0.9] as [string, string, number]] : []),
      ['Data', day, 1.1],
      ['Folha', `${i} de ${total}`, 0.9],
    ]
    const rest = s.w - M * 2 - brand
    const unit = rest / cells.reduce((n, c) => n + c[2], 0)
    s.box(x0, y, brand, h, CREAM)
    s.logo(x0 + 2, y + 1.6, 6.3)
    s.text('Croqui.', x0 + 9.6, y + 6.2, 9.5, { display: true, color: BRAND })
    let x = x0 + brand
    for (const [label, value, share] of cells) {
      const w = unit * share
      s.pen(INK, 0.2)
      s.line({ x, y }, { x, y: y + h })
      s.label(label, x + 2.2, y + 3.4, { size: 5 })
      if (label === 'Alternativa' && info.key) {
        s.chip(info.key, x + 2.2, y + 4.6, 3.8)
      } else s.text(value, x + 2.2, y + 7.6, 8, { bold: true, max: w - 4 })
      x += w
    }
    s.pen(INK, 0.35)
    doc.rect(x0, y, s.w - M * 2, h, 'S')
    if (tabs && info.key) {
      const top = info.key === 'a' ? 40 : 72
      s.box(s.w - 6, top, 9, 26, KEY_COLOR[info.key], 1.6)
      s.text(info.key.toUpperCase(), s.w - 3, top + 15, 12, { bold: true, color: [255, 255, 255], align: 'center' })
    }
  }
}
