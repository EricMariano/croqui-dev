import { jsPDF } from 'jspdf'
import { drawPlan, pageFor } from './assembly'
import { drawElevation, elevationScale } from './elevation'
import { positionsOf, WALL_SIDE } from '../model/assembly'
import { elevationsOf } from '../model/elevation'
import { finish } from '../model/finishes'
import { area, brl, meters } from '../model/format'
import { plannedLines, DEADLINES, type QuoteRequest } from '../model/quote'
import { heightsOf, swingLabel } from '../model/rules'
import type { LayoutKey, Project } from '../model/types'
import { BOTTOM, cm, finishPages, header, INK, latin, LINE, M, Sheet, SOFT } from './sheet'
import { drawPlanned } from './planned'

const IMAGE = 4 / 3

export const quotePdf = (project: Project, key: LayoutKey, r: QuoteRequest, view?: string, date = new Date()): jsPDF => {
  const layout = project.layouts[key]
  const planned = plannedLines(layout, project.prices)
  const ids = new Set(planned.flatMap((p) => p.line.ids))
  const page = pageFor(project)
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
  doc.setProperties({ title: latin(`Pedido de orçamento, ${project.name}`), creator: 'Croqui.' })
  const s = new Sheet(doc)
  const now = () => doc.getCurrentPageInfo().pageNumber

  
  doc.deletePage(1)
  doc.addPage('a4', page.orientation)
  header(s, project, key, 'Pedido de orçamento: planta', `Escala 1:${page.scale}`)
  drawPlan(s, project, key, page.scale, page)
  const plan = now()
  const tall = elevationScale(project.room)
  const walls: number[] = []
  for (const v of elevationsOf(project.room, layout, project.prices)) {
    if (!v.pieces.some((p) => ids.has(p.item.id))) continue
    doc.addPage('a4', 'landscape')
    header(s, project, key, `Parede ${WALL_SIDE[v.wall]}`, `Escala 1:${tall}`)
    drawElevation(s, v, tall, !project.room.heights)
    walls.push(now())
  }
  const rows = positionsOf(project.room, layout, project.prices)
  const sheets: number[] = []
  for (const { line, number } of planned) {
    sheets.push(now() + 1)
    drawPlanned(s, project, key, line, number, rows.filter((x) => line.ids.includes(x.item.id)), r.price)
  }

  doc.addPage('a4', 'portrait')
  const right = s.w - M
  const width = right - M
  let y = M + 10
  s.text('Pedido de orçamento de marcenaria', M, y, 20, { display: true, max: width })
  y += 7
  s.text(`${project.name}, ${date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}`, M, y, 10.5, { color: SOFT, max: width })
  y += 9

  const para = (t: string, size = 9.5, color = SOFT) => {
    for (const l of s.wrap(t, size, width)) {
      s.text(l, M, y, size, { color })
      y += size * 0.5
    }
  }
  const pair = (label: string, value: string) => {
    if (!value) return
    s.text(label, M, y, 9, { color: SOFT })
    s.text(value, M + 34, y, 10.5, { bold: true, max: width - 34 })
    y += 6
  }
  pair('Quem pede', r.name)
  pair('Contato', r.contact)
  pair('Onde fica', r.place)
  pair('Prazo', DEADLINES[r.when])
  y += 2

  if (view) {
    const h = Math.min(width / IMAGE, 84)
    doc.addImage(view, 'JPEG', M + (width - h * IMAGE) / 2, y, h * IMAGE, h)
    y += h + 8
  }

  s.text('O que eu peço', M, y, 13, { bold: true })
  y += 7
  
  const pageOf = (n: number) => `página ${n + 1}`
  const pagesOf = (list: number[]) =>
    list.length === 1 ? pageOf(list[0]) : `páginas ${list.slice(0, -1).map((n) => n + 1).join(', ')} e ${list[list.length - 1] + 1}`
  planned.forEach(({ line }, i) => {
    const qty = line.ids.length > 1 ? `${line.ids.length} × ` : ''
    const size = `${cm(line.shape.w)} × ${cm(line.shape.d)} × ${cm(line.shape.h)} cm`
    s.doc.setFillColor(...INK)
    s.doc.circle(M + 1.2, y - 1.2, 0.9, 'F')
    s.text(`${qty}${line.shape.name}, ${size}`, M + 5, y, 10.5, { bold: true, max: width - 5 })
    y += 4.8
    const wood = (slot: string) => finish('wood', line.finish[slot]).name
    s.text(`Corpo em ${wood('corpo')}, frentes em ${wood('frentes')}. Desenhos, peças para cortar e ferragens: ${pageOf(sheets[i])}.${r.price ? ` Estimativa do Croqui: ${brl(line.total)}.` : ''}`, M + 5, y, 9.5, { color: SOFT, max: width - 5 })
    y += 7
  })
  para(`Planta com o lugar de cada móvel: ${pageOf(plan)}.${walls.length ? ` ${walls.length === 1 ? 'Parede vista de frente' : 'Paredes vistas de frente'}: ${pagesOf(walls)}.` : ''}`)
  y += 4

  s.text('O cômodo', M, y, 13, { bold: true })
  y += 6
  const h = heightsOf(project.room)
  const { door, window: win } = project.room
  para(`${meters(project.room.width)} por ${meters(project.room.length)}, ${area((project.room.width * project.room.length) / 10000)}, teto a ${meters(h.ceiling)}. Porta de ${cm(door.width)} cm na parede ${WALL_SIDE[door.wall]}, ${swingLabel(door)}. Janela de ${cm(win.width)} cm na parede ${WALL_SIDE[win.wall]}.`)
  para(project.room.heights ? 'Medidas tiradas por mim, com trena. Peço que confira no local antes de cortar.' : 'As alturas ainda são de referência, não medidas. Peço que confira no local antes de cortar.')
  if (r.notes) {
    y += 4
    s.text('Observações', M, y, 13, { bold: true })
    y += 6
    para(r.notes, 10, [42, 26, 32])
  }

  
  const foot = s.h - BOTTOM - 6
  y = Math.max(y + 8, foot - 34)
  if (foot - y >= 22) {
    s.text('Seu orçamento', M, y, 11, { bold: true })
    s.pen(LINE, 0.25)
    const cols = ['Valor', 'Prazo de entrega', 'Validade']
    cols.forEach((c, i) => {
      const x = M + (width / 3) * i
      s.text(c, x, y + 8, 8.5, { color: SOFT })
      s.line({ x, y: y + 16 }, { x: x + width / 3 - 6, y: y + 16 })
    })
  }
  s.text('Projeto feito no Croqui. Medidas em centímetros nesta página e em milímetros nas fichas.', M, s.h - BOTTOM, 7.5, { color: SOFT })

  doc.movePage(doc.getNumberOfPages(), 1)
  s.pages = Object.fromEntries(Object.entries(s.pages).map(([n, info]) => [Number(n) + 1, info]))
  finishPages(s, project, date, false)
  return doc
}
