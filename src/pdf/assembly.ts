import { jsPDF } from 'jspdf'
import { positionsOf, WALL_SIDE } from '../model/assembly'
import { elevationsOf } from '../model/elevation'
import { linesOf } from '../model/rules'
import type { Project } from '../model/types'
import { drawPlanned } from './planned'
import { drawElevation, elevationScale } from './elevation'
import { finishPages, header, latin, Sheet } from './sheet'
import { drawPlan, pageFor, sheetKeys } from './plan'
import { drawTables } from './tables'
import { drawList } from './list'
import { drawCompare, drawCover, type Pages, type Views } from './cover'

export { pageFor, drawPlan, sheetKeys, type LegendPlace } from './plan'
export type { Views } from './cover'

export const assemblyPdf = (project: Project, views: Views = {}, date = new Date()): jsPDF => {
  const page = pageFor(project)
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
  doc.setProperties({ title: latin(project.name), creator: 'Croqui.' })
  const s = new Sheet(doc)
  const tall = elevationScale(project.room)
  const keys = sheetKeys(project)
  const two = keys.length > 1
  const toc: Pages[] = []
  let compare: number | null = null
  if (two) {
    drawCompare(s, project, keys)
    compare = s.page
  } else doc.deletePage(1)
  for (const key of keys) {
    const layout = project.layouts[key]
    doc.addPage('a4', page.orientation)
    header(s, project, key, layout.items.length ? 'Planta em escala' : 'Planta do cômodo', `Escala 1:${page.scale}`)
    drawPlan(s, project, key, page.scale, page)
    const t: Pages = { key, plan: s.page }
    toc.push(t)
    if (!layout.items.length) continue
    doc.addPage('a4', 'portrait')
    header(s, project, key, 'Posição das peças', '')
    t.tables = s.page
    t.points = drawTables(s, project, key, layout)
    doc.addPage('a4', 'portrait')
    header(s, project, key, 'Lista de compras', '')
    t.list = s.page
    drawList(s, project, key, layout)
    for (const view of elevationsOf(project.room, layout, project.prices)) {
      doc.addPage('a4', 'landscape')
      header(s, project, key, `Parede ${WALL_SIDE[view.wall]}`, `Escala 1:${tall}`)
      drawElevation(s, view, tall, !project.room.heights)
      t.walls = [t.walls?.[0] ?? s.page, s.page]
    }
    const rows = positionsOf(project.room, layout, project.prices)
    linesOf(layout, project.prices).forEach((l, n) => {
      if (!l.shape.modules) return
      
      t.planned ??= s.page + 1
      drawPlanned(s, project, key, l, n + 1, rows.filter((r) => l.ids.includes(r.item.id)))
    })
  }
  
  doc.addPage('a4', 'portrait')
  drawCover(s, project, toc, views, date, compare)
  doc.movePage(doc.getNumberOfPages(), 1)
  s.pages = Object.fromEntries(Object.entries(s.pages).map(([n, info]) => [Number(n) + 1, info]))
  finishPages(s, project, date, two)
  return doc
}
