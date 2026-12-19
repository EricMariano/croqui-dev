import { dims, kindOf } from '../model/catalog'
import { finish } from '../model/finishes'
import { brl } from '../model/format'
import { budgetLeft, linesOf, totalOf, type Line } from '../model/rules'
import { OFFERS, SEARCH, storeLinks } from '../model/stores'
import type { Layout, LayoutKey, Project } from '../model/types'
import { BOTTOM, CLAY, GREEN, HEAD, header, INK, LINE, M, RED, rgb, Sheet, SOFT, type Rgb } from './sheet'

const GROUPS: Record<string, string> = {
  Mesas: 'Móveis', Cadeiras: 'Móveis', Estantes: 'Móveis', Armários: 'Móveis', Planejados: 'Móveis',
  Iluminação: 'Iluminação',
  Tapetes: 'Decoração', Plantas: 'Decoração', Quadros: 'Decoração', Cortinas: 'Decoração',
  Eletrônicos: 'Eletrônicos e clima', Clima: 'Eletrônicos e clima', Elétrica: 'Eletrônicos e clima',
}
const GROUP_ORDER = ['Móveis', 'Iluminação', 'Decoração', 'Eletrônicos e clima']
const groupOf = (kind: string) => GROUPS[kindOf(kind).category] ?? 'Outros'

const SPLIT: Rgb[] = [INK, [212, 166, 74], CLAY, [122, 160, 122], [140, 150, 170]]

const STEPS: { text: string; takes: (l: Line) => boolean }[] = [
  { text: 'Tapetes, antes de tudo', takes: (l) => !!l.shape.flat },
  { text: 'Planejados e móveis altos, presos na parede', takes: (l) => !!l.shape.modules || (['Estantes', 'Armários'].includes(kindOf(l.kind).category) && l.shape.wall === undefined && l.shape.h >= 120) },
  { text: 'Mesas e móveis baixos', takes: (l) => ['Mesas', 'Estantes', 'Armários'].includes(kindOf(l.kind).category) && l.shape.wall === undefined },
  { text: 'O que vai preso na parede, na altura das paredes vistas de frente', takes: (l) => l.shape.wall !== undefined },
  { text: 'Por último, cadeiras, luminárias, plantas e o resto', takes: () => true },
]

export const drawList = (s: Sheet, project: Project, key: LayoutKey, layout: Layout) => {
  const { prices } = project
  const right = s.w - M
  const bottom = s.h - BOTTOM - 4
  let y = M + HEAD + 2
  const space = (need: number) => {
    if (y + need <= bottom) return
    s.doc.addPage('a4', 'portrait')
    header(s, project, key, 'Lista de compras', '')
    y = M + HEAD + 2
  }
  const lines = linesOf(layout, prices)
  const rank = (g: string) => (GROUP_ORDER.indexOf(g) + GROUP_ORDER.length + 1) % (GROUP_ORDER.length + 1)
  const groups = new Map<string, { line: Line; n: number }[]>(
    [...new Set(lines.map((l) => groupOf(l.kind)))].sort((a, b) => rank(a) - rank(b)).map((g) => [g, []]),
  )
  lines.forEach((line, i) => groups.get(groupOf(line.kind))!.push({ line, n: i + 1 }))
  for (const [cat, rows] of groups) {
    space(9 + 11)
    y += 5
    s.text(cat, M, y, 10.5, { bold: true, color: INK })
    s.text(brl(rows.reduce((n, r) => n + r.line.total, 0)), right, y, 9.5, { bold: true, color: INK, align: 'right' })
    y += 1.8
    s.pen(INK, 0.35)
    s.line({ x: M, y }, { x: right, y })
    for (const { line, n } of rows) {
      space(11)
      s.check(M, y + 3.4)
      s.tag(String(n), M + 8.6, y + 5.1)
      s.text(`${line.ids.length} × ${line.shape.name}`, M + 13.5, y + 4.6, 9.5, { bold: true, max: 112 })
      
      let x = M + 13.5
      const limit = right - 42
      const size = dims(line.shape)
      s.text(size, x, y + 8.6, 7.2, { color: SOFT })
      x += s.width(size, 7.2) + 2.2
      for (const slot of kindOf(line.kind).slots) {
        const f = finish(slot.group, line.finish[slot.id])
        const label = `${slot.label.toLowerCase()} ${f.name.toLowerCase()}`
        const w = 3 + s.width(label, 7.2) + 2.4
        if (x + w > limit) break
        s.doc.setFillColor(...rgb(f.swatch))
        s.pen([0, 0, 0], 0.08)
        s.doc.circle(x + 1.1, y + 7.9, 1.1, 'FD')
        s.text(label, x + 3, y + 8.6, 7.2, { color: SOFT })
        x += w
      }
      s.text(brl(line.total), right, y + 4.6, 9.5, { bold: true, align: 'right' })
      const shop = storeLinks(line.kind, OFFERS, SEARCH, line.size)[0]
      if (line.shape.modules) s.text('Ficha do marceneiro adiante', right, y + 8.6, 7.2, { color: SOFT, align: 'right' })
      else if (shop) {
        const label = shop.offer ? `Ver ${shop.at}` : `Buscar ${shop.at}`
        s.text(label, right, y + 8.6, 7.2, { color: INK, align: 'right' })
        const tw = s.width(label, 7.2)
        s.doc.link(right - tw, y + 6, tw, 4, { url: shop.url })
      }
      y += 11
      s.pen(LINE, 0.2)
      s.line({ x: M, y }, { x: right, y })
    }
  }

  
  space(30)
  y += 8
  const total = totalOf(layout, prices)
  s.label('Estimativa total', M, y)
  s.text(brl(total), right, y + 7, 19, { display: true, color: INK, align: 'right' })
  const barW = right - M - 58
  let bx = M
  const cats = [...groups].map(([cat, rows], i) => ({ cat, sum: rows.reduce((n, r) => n + r.line.total, 0), color: SPLIT[i % SPLIT.length] }))
  for (const c of cats) {
    const w = total ? (c.sum / total) * barW : 0
    if (w > 0.2) s.box(bx, y + 2.6, w, 3.6, c.color)
    bx += w
  }
  let kx = M
  for (const c of cats) {
    const t = `${c.cat} ${total ? Math.round((c.sum / total) * 100) : 0}%`
    const w = 3.6 + s.width(t, 6.8) + 4
    if (kx + w > M + barW + 4) break
    s.box(kx, y + 8.6, 2.4, 2.4, c.color, 0.4)
    s.text(t, kx + 3.4, y + 10.6, 6.8, { color: SOFT })
    kx += w
  }
  y += 16
  const left = budgetLeft(project, layout)
  if (left !== null) {
    s.text(`Orçamento de ${brl(project.budget!)}`, M, y, 9.5)
    s.text(left < 0 ? `passa ${brl(-left)}` : `sobram ${brl(left)}`, right, y, 9.5, { bold: true, color: left < 0 ? RED : GREEN, align: 'right' })
    y += 6
  }
  const note = 'Preços de referência. Antes de comprar, confira na loja o preço e a medida exata do produto: se ela mudar, ajuste a peça no Croqui e gere a folha de novo.'
  for (const l of s.wrap(note, 8, right - M)) {
    space(4)
    s.text(l, M, y, 8, { color: SOFT })
    y += 3.8
  }

  
  const taken = new Set<Line>()
  const steps = STEPS.map((step) => {
    const nums = lines.flatMap((l, i) => (!taken.has(l) && step.takes(l) ? (taken.add(l), [i + 1]) : []))
    return { text: step.text, nums }
  }).filter((st) => st.nums.length)
  const drill = lines.some((l) => l.shape.wall !== undefined || l.shape.h >= 120 || l.shape.modules)
  const tools = ['Trena de 3 m e fita crepe', ...(drill ? ['Nível e lápis', 'Furadeira, brocas e buchas'] : []), 'Chave Phillips e chave Allen']
  const half = (right - M - 8) / 2
  const stepLines = steps.map((st) => s.wrap(`${st.text} (${st.nums.join(', ')})`, 8.3, half - 6))
  const need = 9 + Math.max(stepLines.reduce((n, l) => n + l.length * 3.9 + 2.6, 0), tools.length * 6.4)
  space(need + 8)
  y += 7
  s.label('Ordem de montagem', M, y)
  s.label('Ferramentas', M + half + 8, y)
  y += 2
  let sy = y
  stepLines.forEach((ls, i) => {
    s.pen(LINE, 0.2)
    s.line({ x: M, y: sy }, { x: M + half, y: sy })
    s.text(String(i + 1), M, sy + 4.2, 8.3, { bold: true, color: INK })
    ls.forEach((l, j) => s.text(l, M + 6, sy + 4.2 + j * 3.9, 8.3))
    sy += ls.length * 3.9 + 2.6
  })
  let ty = y
  const tx = M + half + 8
  for (const t of tools) {
    s.pen(LINE, 0.2)
    s.line({ x: tx, y: ty }, { x: right, y: ty })
    s.check(tx, ty + 1.6, 3.2)
    s.text(t, tx + 6, ty + 4.3, 8.3)
    ty += 6.4
  }
}

