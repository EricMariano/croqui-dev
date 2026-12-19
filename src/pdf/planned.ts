import { scaleFor, WALL_SIDE } from '../model/assembly'
import type { positionsOf } from '../model/assembly'
import { plannedOf } from '../model/catalog'
import { finish } from '../model/finishes'
import { brl } from '../model/format'
import { BACK, BOARD, boards, cutList, depthOf, facade, hardware, moduleText, PLINTH, THIN, tooLong, type Panel, type Planned } from '../model/planned'
import { elevation, heightsOf, wallOf, type Line } from '../model/rules'
import type { LayoutKey, Project, Pt } from '../model/types'
import { BOTTOM, DIM, HEAD, header, INK, LINE, M, Sheet, SOFT, TEXT, tint } from './sheet'

type Row = ReturnType<typeof positionsOf>[number]

const PAGE = { w: 297, h: 210 }
const FOOT = 6

const PAD = { left: DIM * 1.6, top: 7, bottom: DIM * 2 + 1 }
const BETWEEN = 12
const mm = (v: number) => String(Math.round(v))

export const planView = (p: Planned) => {
  const [w, h] = [PAGE.w - M * 2, PAGE.h - M - BOTTOM - HEAD - FOOT]
  const side = scaleFor(p.w * 2 + p.d, p.h, { w: w - PAD.left * 3 - BETWEEN * 2, h: h - PAD.top - PAD.bottom })
  const stack = scaleFor(p.w + p.d, p.h * 2, { w: w - PAD.left * 2 - BETWEEN, h: h - (PAD.top + PAD.bottom) * 2 })
  return { stacked: stack < side, scale: Math.min(side, stack) }
}

const drawViews = (s: Sheet, p: Planned, colors: { body: string; front: string; niche: string }, view: ReturnType<typeof planView>) => {
  const k = 1 / view.scale
  const f = facade(p)
  const body = tint(colors.body, 0.36)
  const front = tint(colors.front, 0.36)
  const niche = tint(colors.niche, 0.36)
  const top0 = M + HEAD + PAD.top
  const [w, h, d] = [f.W * k, f.H * k, p.d * 10 * k]

  const frame = (x: number, y: number, title: string) => {
    s.text(title, x, y - 3, 10, { bold: true })
    const at = (u: number, z: number): Pt => ({ x: x + u * k, y: y + h - z * k })
    const box = (r: Panel): Pt[] => [at(r.x0, r.z1), at(r.x1, r.z1), at(r.x1, r.z0), at(r.x0, r.z0)]
    return { at, box }
  }
  const upright = (at: (u: number, z: number) => Pt, x: number, levels: number[]) => {
    for (let i = 1; i < levels.length; i++) s.dim({ x, y: at(0, levels[i - 1]).y }, { x, y: at(0, levels[i]).y }, mm(levels[i] - levels[i - 1]), 7)
  }
  
  const carcass = (box: (r: Panel) => Pt[], at: (u: number, z: number) => Pt) => {
    s.pen(INK, 0.25)
    for (const u of f.uprights) s.path(box({ x0: u.x, x1: u.x + BOARD, z0: 0, z1: u.z1 }), { fill: body })
    for (const b of f.bays) {
      const inner = { x0: b.in0, x1: b.in1 }
      if (b.base !== undefined) {
        s.path(box({ ...inner, z0: b.base, z1: b.base + BOARD }), { fill: body })
        if (b.base) s.path(box({ ...inner, z0: 0, z1: b.base }), { fill: tint('#2b2422', 0.3) })
      }
      for (const z of b.boards) s.path(box({ ...inner, z0: z, z1: z + BOARD }), { fill: body })
      if (b.rail) s.path(box({ ...inner, z0: b.top - 150, z1: b.top }), { fill: body })
      for (const c of b.cells) {
        if (c.fill === 'nicho') s.path(box({ ...inner, z0: c.b0, z1: c.b1 }), { fill: niche })
        for (const z of c.shelves) s.path(box({ ...inner, z0: z, z1: z + BOARD }), { fill: body })
        if (c.rod !== undefined) {
          s.pen(INK, 0.6)
          s.line(at(b.in0 + 4, c.rod), at(b.in1 - 4, c.rod))
          s.pen(INK, 0.25)
        }
      }
    }
    for (const t of f.tops) s.path(box(t), { fill: body })
  }
  
  const outline = (at: (u: number, z: number) => Pt) => {
    s.pen(INK, 0.5)
    const pts: Pt[] = [at(0, 0)]
    for (const b of f.bays) pts.push(at(b.x0, b.H), at(b.x1, b.H))
    pts.push(at(f.W, 0))
    s.path(pts)
  }
  const top = f.H - BOARD
  const z0 = f.bays.some((b) => b.base) ? PLINTH : 0

  
  const x1 = M + PAD.left
  const a = frame(x1, top0, 'De frente')
  carcass(a.box, a.at)
  for (const b of f.bays) for (const c of b.cells) for (const face of c.faces) {
    s.pen(INK, 0.3)
    s.path(a.box(face), { fill: front })
    if (!face.hinge) continue
    
    s.pen(INK, 0.15, [1.2, 1])
    if (face.hinge === 'top') {
      const mid = (face.x0 + face.x1) / 2
      s.line(a.at(face.x0, face.z0), a.at(mid, face.z1))
      s.line(a.at(face.x1, face.z0), a.at(mid, face.z1))
    } else {
      const [hx, px] = face.hinge === 'left' ? [face.x0, face.x1] : [face.x1, face.x0]
      s.line(a.at(px, face.z1), a.at(hx, (face.z0 + face.z1) / 2))
      s.line(a.at(px, face.z0), a.at(hx, (face.z0 + face.z1) / 2))
    }
    s.doc.setLineDashPattern([], 0)
  }
  outline(a.at)
  
  for (const b of f.bays) if (b.H < f.H) s.text(mm(b.H), a.at((b.x0 + b.x1) / 2, 0).x, a.at(0, b.H).y - 1.5, 7, { color: INK, align: 'center' })
  const under = top0 + h + DIM * 0.8
  for (const b of f.bays) s.dim({ x: a.at(b.x0, 0).x, y: under }, { x: a.at(b.x1, 0).x, y: under }, mm(b.x1 - b.x0), 7.5)
  s.dim({ x: x1, y: under + DIM }, { x: x1 + w, y: under + DIM }, mm(f.W), 9)
  s.dim({ x: x1 - DIM * 0.9, y: top0 + h }, { x: x1 - DIM * 0.9, y: top0 }, mm(f.H), 9)

  
  const x2 = x1 + w + BETWEEN + PAD.left
  const side = frame(x2, top0, 'De lado')
  const D = p.d * 10
  s.pen(INK, 0.25)
  s.path(side.box({ x0: BACK, x1: BACK + depthOf(p.d), z0: 0, z1: top }), { fill: body })
  s.path(side.box({ x0: 0, x1: BACK, z0, z1: top }), { fill: [255, 255, 255] })
  if (f.bays.some((b) => b.cells.some((c) => c.faces.length))) s.path(side.box({ x0: D - BOARD, x1: D, z0, z1: top - 3 }), { fill: front })
  s.path(side.box({ x0: 0, x1: D, z0: top, z1: f.H }), { fill: body })
  s.dim({ x: x2, y: under }, { x: x2 + d, y: under }, mm(D), 9)
  upright(side.at, x2 - DIM * 0.6, z0 ? [0, z0, top, f.H] : [0, top, f.H])

  
  const [x3, y3] = view.stacked ? [x1, top0 + h + PAD.bottom + PAD.top] : [x2 + d + BETWEEN + PAD.left, top0]
  const c = frame(x3, y3, 'Por dentro, sem as frentes')
  carcass(c.box, c.at)
  outline(c.at)
  const low = y3 + h + DIM * 0.8
  for (const b of f.bays) {
    s.dim({ x: c.at(b.in0, 0).x, y: low }, { x: c.at(b.in1, 0).x, y: low }, mm(b.in1 - b.in0), 7.5)
    const mid = c.at((b.in0 + b.in1) / 2, 0).x
    const max = (b.in1 - b.in0) * k - 1
    for (const cell of b.cells) {
      const label = cell.fill === 'gavetas' ? `${cell.n} ${cell.n === 1 ? 'gaveta' : 'gavetas'}` : cell.fill === 'vao' ? 'Vão livre'
        : cell.fill === 'sapateira' ? `Sapateira, ${cell.n} ${cell.n === 1 ? 'degrau' : 'degraus'}` : ''
      if (label) {
        s.text(label, mid, c.at(0, (cell.b0 + cell.b1) / 2).y, 7.5, { color: INK, align: 'center', max })
        continue
      }
      const floors = [cell.b0, ...cell.shelves.flatMap((z) => [z, z + BOARD]), cell.b1]
      for (let i = 0; i < floors.length; i += 2) s.dim({ x: mid, y: c.at(0, floors[i]).y }, { x: mid, y: c.at(0, floors[i + 1]).y }, mm(floors[i + 1] - floors[i]), 7)
      if (cell.rod !== undefined) s.text('Cabideiro', mid, c.at(0, cell.rod).y + 3, 7, { color: INK, align: 'center', max })
    }
  }
  s.text('Medidas em milímetros. Embaixo do desenho por dentro, a largura livre de cada módulo. O tracejado das portas aponta para as dobradiças.', M, s.h - BOTTOM, 7.5, { color: SOFT })
}

export const drawPlanned = (s: Sheet, project: Project, key: LayoutKey, line: Line, number: number, rows: Row[], price = true) => {
  const p = plannedOf(line.shape)!
  const { doc } = s
  const view = planView(p)
  const title = `Ficha do marceneiro, peça ${number}`
  const swatch = (slot: string) => finish('wood', line.finish[slot])
  doc.addPage('a4', 'landscape')
  header(s, project, key, title, `Escala 1:${view.scale}`)
  drawViews(s, p, { body: swatch('corpo').swatch, front: swatch('frentes').swatch, niche: finish('paint', line.finish.nicho).swatch }, view)

  doc.addPage('a4', 'portrait')
  header(s, project, key, title, '')
  const right = s.w - M
  let y = M + HEAD + 4
  const space = (need: number) => {
    if (y + need <= s.h - BOTTOM - 4) return
    doc.addPage('a4', 'portrait')
    header(s, project, key, title, '')
    y = M + HEAD + 4
  }
  const head = (t: string, need = 16) => {
    space(need)
    s.text(t, M, y, 13, { bold: true })
    y += 6
  }
  const para = (t: string) => {
    for (const l of s.wrap(t, 9, right - M)) {
      space(5)
      s.text(l, M, y, 9, { color: SOFT })
      y += 4.3
    }
  }
  const rule = () => {
    s.pen(LINE, 0.2)
    s.line({ x: M, y }, { x: right, y })
  }

  head('O pedido')
  para(`${line.ids.length > 1 ? `Fazer ${line.ids.length} iguais. ` : ''}${line.shape.name} de ${p.w} cm de largura, ${p.d} cm de profundidade e ${p.h} cm de altura.`)
  para(`Módulos, da esquerda para a direita: ${p.modules.map(moduleText).join('; ')}.`)
  const nicho = p.modules.some((m) => m.parts.some((q) => q.fill === 'nicho')) ? `, fundo dos nichos em ${finish('paint', line.finish.nicho).name.toLowerCase()}` : ''
  para(`Corpo em ${swatch('corpo').name}, frentes em ${swatch('frentes').name}, puxadores em ${finish('metal', line.finish.puxador).name}${nicho}.`)
  for (const r of rows) {
    const wall = wallOf(r.item)
    const base = p.hung ? `, com a base a ${mm(elevation(r.item))} cm do chão` : ''
    const along = wall === 'n' || wall === 's' ? `${mm(r.gap.w)} cm da parede esquerda e ${mm(r.gap.e)} cm da direita` : `${mm(r.gap.n)} cm da parede do fundo e ${mm(r.gap.s)} cm da frente`
    para(`Lugar: ${wall ? `costas para a parede ${WALL_SIDE[wall]}, ` : ''}a ${along}${base}.`)
  }
  para(`Altura do teto: ${heightsOf(project.room).ceiling} cm${project.room.heights ? '' : ', valor de referência ainda não medido'}.`)
  y += 5

  head('Peças para cortar', 30)
  const cols = [M + 92, M + 124, M + 154, right]
  ;['Quantidade', 'Comprimento', 'Largura', 'MDF'].forEach((t, i) => s.text(t, cols[i], y, 8, { color: SOFT, align: 'right' }))
  y += 2
  for (const c of cutList(p)) {
    space(7)
    rule()
    s.text(c.name, M, y + 4.4, 9.5, { bold: true })
    ;[c.n * line.ids.length, c.a, c.b, `${c.t} mm`].forEach((v, i) => s.text(String(v), cols[i], y + 4.4, 9.5, { align: 'right' }))
    y += 6.4
  }
  rule()
  y += 5
  para(`Chapas de 2,75 × 1,85 m, com 20% de perda: ${boards(p, line.ids.length).map((b) => `${b.sheets} de ${b.t} mm`).join(', ')}.`)
  y += 5

  const parts = hardware(p)
  head('Ferragens', 12 + parts.length * 6)
  for (const h of parts) {
    space(7)
    rule()
    s.text(h.name, M, y + 4.4, 9.5, { bold: true })
    s.text(`${h.n * line.ids.length} ${h.unit}`, right, y + 4.4, 9.5, { align: 'right' })
    y += 6.4
  }
  rule()
  y += 9

  head('Antes de cortar', 34)
  para(`Conta feita com corpo e frentes de ${BOARD} mm, caixas de gaveta de ${THIN} mm, fundos de ${BACK} mm${p.hung ? '' : `, rodapé de ${PLINTH} mm`} e corrediças com 13 mm de folga de cada lado. O marceneiro deve conferir as medidas no local e ajustar a lista ao material e às ferragens que usar.`)
  if (tooLong(p)) para('Há peça mais comprida que a chapa: o tampo ou a lateral precisa de emenda.')
  if (p.hung) para('A fixação depende do tipo de parede. Em drywall, peça reforço antes de pendurar.')
    if (!price) return
  y += 3
  space(10)
  s.text('Estimativa do Croqui, com mão de obra', M, y, 10, { bold: true, color: TEXT })
  s.text(brl(line.total), right, y, 12, { bold: true, align: 'right' })
  y += 5
  para('Serve de ponto de partida para a conversa. O preço que vale é o do orçamento do marceneiro.')
}
