import { area, brl, meters } from '../model/format'
import { orderOf } from '../model/assembly'
import { findIssues, freeArea, heightsOf } from '../model/rules'
import type { LayoutKey, Project } from '../model/types'
import {
  BOTTOM, BRAND, CLAY, cm, CREAM, GREEN, HEAD, header, INK, KEY_COLOR, LINE, M, ORANGE, RED, Sheet, SOFT, TEXT,
} from './sheet'
import { drawThumb } from './plan'

export interface Pages {
  key: LayoutKey
  plan: number
  tables?: number
  points?: number | null
  list?: number
  walls?: [number, number]
  planned?: number
}

export type Views = Partial<Record<LayoutKey, string>>

const IMAGE = 4 / 3

export const drawChecklist = (s: Sheet, project: Project, y: number) => {
  const h = heightsOf(project.room)
  const items: [string, string][] = [
    ['Meça teto, porta e janela', project.room.heights
      ? 'As alturas da folha são as que você mediu. Confira de novo antes de furar.'
      : `As alturas da folha são de referência: teto a ${cm(h.ceiling)} cm, porta de ${cm(h.door)} cm, peitoril a ${cm(h.sill)} cm.`],
    ['Imprima a planta em tamanho real e confira a barra de 5 cm', 'Se bater, dá para medir direto no papel.'],
    ['Confirme medida e preço de cada peça na loja', 'Se mudar, ajuste no Croqui e gere a folha de novo.'],
    ['Marque o chão com fita crepe antes de o móvel chegar', 'Use as duas distâncias em negrito de cada peça.'],
  ]
  s.label('Antes de comprar e de furar', M, y)
  y += 2
  for (const [head, body] of items) {
    s.pen(LINE, 0.2)
    s.line({ x: M, y }, { x: s.w - M, y })
    s.check(M, y + 2, 3.4)
    s.text(head, M + 6.5, y + 4.6, 9, { bold: true })
    s.text(body, M + 6.5, y + 8.2, 7.6, { color: SOFT, max: s.w - M * 2 - 6.5 })
    y += 10.4
  }
  return y
}

const CHECKLIST = 2 + 4 * 10.4

export const drawCover = (s: Sheet, project: Project, toc: Pages[], views: Views, date: Date, compare: number | null) => {
  const { room } = project
  const right = s.w - M
  const width = right - M
  const two = toc.length > 1
  const bottom = s.h - BOTTOM

  
  s.box(0, 0, s.w, 32, CREAM)
  s.box(0, 32, s.w, 0.6, BRAND)
  s.logo(M, 9.5, 13)
  s.text('Croqui.', M + 16, 19.4, 19, { display: true, color: BRAND })
  s.label('Folha de montagem', right, 15.6, { color: BRAND, size: 7, align: 'right' })
  s.label('Home office', right, 19.8, { color: BRAND, size: 7, align: 'right' })

  let y = 47
  s.text(project.name, M, y, 26, { display: true, max: width })
  y += 7.5
  const tall = heightsOf(room)
  const day = date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
  s.text(`${meters(room.width)} × ${meters(room.length)}, teto a ${meters(tall.ceiling)} · Gerada em ${day}`, M, y, 10, { color: SOFT, max: width })
  y += 6

  
  const page = (n: number) => String(n + 1)
  const groups: { key?: LayoutKey; rows: [string, string][] }[] = []
  if (compare) groups.push({ rows: [['Comparação entre A e B', page(compare)]] })
  for (const t of toc) {
    const rows: [string, string][] = []
    rows.push([t.tables ? 'Planta em escala, com a legenda' : 'Planta do cômodo, com as medidas', page(t.plan)])
    if (t.tables) rows.push(['Posição das peças', page(t.tables)])
    if (t.points) rows.push(['Pontos da instalação, para o eletricista', page(t.points)])
    if (t.list) rows.push(['Lista de compras e ordem de montagem', page(t.list)])
    if (t.walls) rows.push(['Paredes vistas de frente', t.walls[0] === t.walls[1] ? page(t.walls[0]) : `${page(t.walls[0])}–${page(t.walls[1])}`])
    if (t.planned) rows.push(['Ficha do marceneiro', `${page(t.planned)}+`])
    groups.push({ key: two ? t.key : undefined, rows })
  }
  const tocH = 6 + groups.reduce((n, g) => n + g.rows.length * 5.6 + 3, 0)
  const extras = (room.heights ? 0 : 7) + (two ? 0 : CHECKLIST + 6)
  const view = views[toc[0]?.key]
  if (view) {
    const h = Math.max(48, Math.min(92, bottom - y - 4 - 24 - tocH - extras))
    s.box(M, y, width, h, CLAY, 2)
    s.doc.addImage(view, 'JPEG', M + (width - h * IMAGE) / 2, y, h * IMAGE, h)
    if (two) {
      s.box(M + 3, y + 3, 31, 6.5, [255, 255, 255], 1.2)
      s.chip(toc[0].key, M + 4.2, y + 4.1, 4.3)
      s.text(`Alternativa ${toc[0].key.toUpperCase()}`, M + 10, y + 7.4, 7.5, { bold: true })
    }
    y += h + 5
  }

  
  const orders = toc.map((t) => ({ key: t.key, ...orderOf(project.layouts[t.key], project.prices) }))
  const cheap = orders.reduce((a, b) => (b.total < a.total ? b : a), orders[0])
  const free = freeArea(room, project.layouts[toc[0].key].items)
  const kpis: [string, string][] = [
    [area((room.width * room.length) / 10000), 'área do cômodo'],
    two ? ['2', 'alternativas, A e B'] : [String(cheap.pieces), cheap.pieces === 1 ? 'móvel' : 'móveis'],
    [brl(cheap.total), two ? `menor total (${cheap.key.toUpperCase()})` : 'estimativa total'],
    project.budget ? [brl(project.budget), 'orçamento'] : [area(free), two ? `livre no chão (${toc[0].key.toUpperCase()})` : 'livre no chão'],
  ]
  s.pen(INK, 0.4)
  s.line({ x: M, y }, { x: right, y })
  const cw = width / 4
  kpis.forEach(([value, label], i) => {
    const x = M + i * cw + (i ? 3 : 0)
    if (i) {
      s.pen(LINE, 0.2)
      s.line({ x: M + i * cw, y: y + 2 }, { x: M + i * cw, y: y + 15 })
    }
    s.text(value, x, y + 8.6, 15, { display: true, color: INK, max: cw - 4 })
    s.text(label, x, y + 13.2, 7.2, { color: SOFT, max: cw - 4 })
  })
  y += 17
  s.pen(LINE, 0.2)
  s.line({ x: M, y }, { x: right, y })
  y += 7

  
  s.label('Nesta folha', M, y)
  y += 6
  for (const g of groups) {
    if (g.key) s.chip(g.key, M, y - 3.9, 5.2)
    for (const [label, n] of g.rows) {
      const x = M + 9
      s.text(label, x, y, 9)
      const nw = s.width(n, 9, { bold: true })
      s.text(n, right, y, 9, { bold: true, color: INK, align: 'right' })
      const from = x + s.width(label, 9) + 2
      s.pen(SOFT, 0.2, [0.25, 0.9])
      s.line({ x: from, y: y - 0.4 }, { x: right - nw - 2, y: y - 0.4 })
      s.doc.setLineDashPattern([], 0)
      y += 5.6
    }
    y += 3
  }
  if (!room.heights) {
    y += 1
    s.text('Alturas de referência: meça teto, porta e janela antes de furar a parede.', M, y, 8, { bold: true, color: RED })
    y += 6
  }
  if (!two && y + 6 + CHECKLIST <= bottom) y = drawChecklist(s, project, y + 4) + 2

  
  const lines = Math.min(4, Math.floor((bottom - y - 8) / 7.5))
  if (lines > 0) {
    y = bottom - 2 - lines * 7.5 - 4
    s.label('Anotações', M, y)
    s.pen(LINE, 0.25)
    for (let i = 1; i <= lines; i++) s.line({ x: M, y: y + i * 7.5 }, { x: right, y: y + i * 7.5 })
  }
}

const mark = (s: Sheet, text: string, x: number, y: number) => s.label(text, x, y, { color: GREEN, size: 5.8 })

const ok = (s: Sheet, x: number, y: number) => {
  s.doc.setFillColor(...GREEN)
  s.doc.circle(x + 1.7, y - 1.2, 1.7, 'F')
  s.pen([255, 255, 255], 0.35)
  s.path([{ x: x + 0.9, y: y - 1.2 }, { x: x + 1.5, y: y - 0.5 }, { x: x + 2.6, y: y - 1.9 }], { close: false })
}

const warn = (s: Sheet, x: number, y: number) => {
  s.doc.setFillColor(...ORANGE)
  s.doc.circle(x + 1.7, y - 1.2, 1.7, 'F')
  s.text('!', x + 1.7, y - 0.1, 7, { bold: true, color: [255, 255, 255], align: 'center' })
}

export const drawCompare = (s: Sheet, project: Project, keys: LayoutKey[]) => {
  header(s, project, null, 'Comparação entre as alternativas', '', 'Antes de decidir')
  const { room } = project
  const right = s.w - M
  const c0 = M + 40
  const colW = (right - c0) / 2
  const col = (i: number) => c0 + i * colW
  const data = keys.map((key) => {
    const layout = project.layouts[key]
    const o = orderOf(layout, project.prices)
    const free = freeArea(room, layout.items)
    return { key, layout, o, free, issues: findIssues(room, layout.items) }
  })
  let y = M + HEAD + 5
  data.forEach((d, i) => {
    s.chip(d.key, col(i), y - 1, 6)
    s.text(`Alternativa ${d.key.toUpperCase()}`, col(i) + 8.5, y + 3.6, 11, { bold: true })
  })
  y += 9
  const row = (label: string, draw: (d: (typeof data)[number], x: number, y: number) => number, sub?: string) => {
    s.pen(LINE, 0.2)
    s.line({ x: M, y }, { x: right, y })
    s.text(label, M, y + 5, 8.5, { color: SOFT })
    if (sub) s.text(sub, M, y + 8.6, 7, { color: SOFT })
    const h = Math.max(...data.map((d, i) => draw(d, col(i), y)))
    y += Math.max(h, 8.5)
  }
  const best = (pick: (d: (typeof data)[number]) => number, low: boolean) => {
    const vs = data.map(pick)
    if (vs[0] === vs[1]) return null
    return data[(low ? vs[0] < vs[1] : vs[0] > vs[1]) ? 0 : 1].key
  }

  row('Planta', (d, x, y) => drawThumb(s, project, d.layout, x, y + 3, colW - 8, 68) + 6)
  const cheaper = best((d) => d.o.total, true)
  row('Total estimado', (d, x, y) => {
    const t = brl(d.o.total)
    s.text(t, x, y + 5.6, 11, { bold: true })
    if (cheaper === d.key) mark(s, 'menor', x + s.width(t, 11, { bold: true }) + 2, y + 5.4)
    return 9
  })
  if (project.budget) {
    const budget = project.budget
    row('Orçamento', (d, x, y) => {
      const left = budget - d.o.total
      s.text(left < 0 ? `Passa ${brl(-left)}` : `Sobram ${brl(left)}`, x, y + 5, 9, { color: left < 0 ? RED : TEXT })
      const bw = colW - 14
      const full = Math.max(budget, d.o.total) * 1.12
      s.box(x, y + 7, bw, 2.6, [238, 230, 226], 1.3)
      s.box(x, y + 7, Math.max(2.6, (d.o.total / full) * bw), 2.6, left < 0 ? RED : KEY_COLOR[d.key], 1.3)
      s.box(x + (budget / full) * bw - 0.2, y + 6, 0.4, 4.6, TEXT)
      return 13
    }, brl(budget))
  }
  row('Peças', (d, x, y) => {
    const planned = d.o.planned ? `, ${d.o.planned === 1 ? '1 planejada' : `${d.o.planned} planejadas`}` : ''
    s.text(`${d.o.pieces} ${d.o.pieces === 1 ? 'peça' : 'peças'}${planned}`, x, y + 5.4, 9)
    return 9
  })
  const roomier = best((d) => Math.round(d.free * 10), false)
  row('Área livre no chão', (d, x, y) => {
    const t = `${area(d.free)} · ${Math.round((d.free / ((room.width * room.length) / 10000)) * 100)}%`
    s.text(t, x, y + 5.4, 9, { bold: true })
    if (roomier === d.key) mark(s, 'maior', x + s.width(t, 9, { bold: true }) + 2, y + 5.2)
    return 9
  }, 'tapetes não contam')
  if (data.some((d) => d.o.points)) row('Pontos da instalação', (d, x, y) => {
    const ls = s.wrap(d.o.points ? d.o.points[0].toUpperCase() + d.o.points.slice(1) : 'Nenhum', 8.5, colW - 6)
    ls.forEach((l, j) => s.text(l, x, y + 5.4 + j * 3.9, 8.5))
    return 5.4 + ls.length * 3.9
  })
  row('Avisos', (d, x, y) => {
    let yy = y + 5.4
    if (!d.issues.length) {
      ok(s, x, yy)
      s.text('Nenhum aviso', x + 5, yy, 8.5)
      return 9
    }
    for (const issue of d.issues.slice(0, 3)) {
      warn(s, x, yy)
      const ls = s.wrap(issue.text, 7.8, colW - 10)
      ls.forEach((l, j) => s.text(l, x + 5, yy + j * 3.6, 7.8))
      yy += ls.length * 3.6 + 1.4
    }
    if (d.issues.length > 3) {
      s.text(`e mais ${d.issues.length - 3}`, x + 5, yy, 7.8, { color: SOFT })
      yy += 3.6
    }
    return yy - y + 1
  })
  row('Precisa de', (d, x, y) => {
    const who = ['compra e montagem', ...(d.o.points ? ['eletricista'] : []), ...(d.o.planned ? ['marceneiro'] : [])]
    const t = who.join(', ').replace(/, ([^,]*)$/, ' e $1')
    s.text(t[0].toUpperCase() + t.slice(1), x, y + 5.4, 9, { max: colW - 6 })
    return 9
  })
  s.pen(LINE, 0.2)
  s.line({ x: M, y }, { x: right, y })
  if (y + 10 + CHECKLIST <= s.h - BOTTOM) drawChecklist(s, project, y + 10)
}
