import { dims } from '../model/catalog'
import { area, meters } from '../model/format'
import { pointsOf, positionsOf, WALL_SIDE } from '../model/assembly'
import { elevation, findIssues, swingLabel } from '../model/rules'
import type { Layout, LayoutKey, Project, Pt, Wall } from '../model/types'
import { BOTTOM, cm, HEAD, header, LINE, M, RED, Sheet, SOFT, TEXT } from './sheet'

export const inside = (poly: Pt[], p: Pt, pad: number) => {
  const xs = poly.map((q) => q.x)
  const ys = poly.map((q) => q.y)
  return p.x > Math.min(...xs) - pad && p.x < Math.max(...xs) + pad && p.y > Math.min(...ys) - pad && p.y < Math.max(...ys) + pad
}

export const drawTables = (s: Sheet, project: Project, key: LayoutKey, layout: Layout): number | null => {
  const { room, prices } = project
  const right = s.w - M
  const bottom = s.h - BOTTOM - 6
  let y = M + HEAD + 4
  const space = (need: number, again?: () => void) => {
    if (y + need <= bottom) return
    s.doc.addPage('a4', 'portrait')
    header(s, project, key, 'Posição das peças', '')
    y = M + HEAD + 4
    again?.()
  }
  const title = (t: string, need: number) => {
    space(need)
    s.text(t, M, y, 13, { bold: true })
    y += 6
  }
  const rule = () => {
    s.pen(LINE, 0.2)
    s.line({ x: M, y }, { x: right, y })
  }
  const para = (t: string, color = SOFT) => {
    for (const l of s.wrap(t, 9, right - M)) {
      space(5)
      s.text(l, M, y, 9, { color })
      y += 4.3
    }
  }

  const issues = findIssues(room, layout.items)
  if (issues.length) {
    title('Resolva antes de comprar', 20)
    for (const i of issues) para(`• ${i.text}`, RED)
    y += 5
  }

  const { door, window: win } = room
  const from = (w: Wall) => (w === 'n' || w === 's' ? 'do canto esquerdo' : 'do canto do fundo')
  title('Cômodo', 24)
  para(`${meters(room.width)} de largura por ${meters(room.length)} de comprimento, ${area((room.width * room.length) / 10000)}.`)
  para(`Porta de ${cm(door.width)} cm na parede ${WALL_SIDE[door.wall]}, a ${cm(door.offset - door.width / 2)} cm ${from(door.wall)}, ${swingLabel(door)}.`)
  para(`Janela de ${cm(win.width)} cm na parede ${WALL_SIDE[win.wall]}, a ${cm(win.offset - win.width / 2)} cm ${from(win.wall)}.`)
  y += 5

  const cols = [118, 133, 148, 163]
  const walls: Wall[] = ['w', 'e', 'n', 's']
  const headRow = () => {
    walls.forEach((w, i) => s.text({ w: 'Esquerda', e: 'Direita', n: 'Fundo', s: 'Frente' }[w], cols[i], y, 8, { color: SOFT, align: 'right' }))
    s.text('Costas para', right, y, 8, { color: SOFT, align: 'right' })
    y += 2
  }
  title('Posição das peças', 30)
  para('Distância em cm de cada parede até a ponta mais próxima da peça. As duas em negrito são as mais curtas e bastam para marcar o lugar.')
  y += 2
  headRow()
  for (const p of positionsOf(room, layout, prices)) {
    space(12, headRow)
    rule()
    s.tag(p.tag, M + 3.4, y + 5.2)
    s.text(p.shape.name, M + 9, y + 4.3, 10, { bold: true, max: 56 })
    const high = p.shape.wall === undefined ? '' : `, base a ${cm(elevation(p.item))} cm do chão`
    s.text(dims(p.shape) + high, M + 9, y + 8.2, 8.5, { color: SOFT })
    const near = [p.gap.w <= p.gap.e ? 'w' : 'e', p.gap.n <= p.gap.s ? 'n' : 's']
    walls.forEach((w, i) => {
      const v = Math.round(p.gap[w])
      s.text(v < 0 ? `passa ${-v}` : String(v), cols[i], y + 6, 10, { bold: near.includes(w), color: v < 0 ? RED : TEXT, align: 'right' })
    })
    s.text(p.back || 'tanto faz', right, y + 6, 8.5, { color: SOFT, align: 'right' })
    y += 10.2
  }
  rule()
  y += 10

  const points = pointsOf(room, layout, prices)
  let pointsPage: number | null = null
  if (points.length) {
    const pc = [140, 163]
    const pointHead = () => {
      s.text('Do canto', pc[0], y, 8, { color: SOFT, align: 'right' })
      s.text('Do chão', pc[1], y, 8, { color: SOFT, align: 'right' })
      y += 2
    }
    title('Pontos da instalação', 30)
    pointsPage = s.page
    para('Para o eletricista. Na parede, a distância vai do canto esquerdo de quem olha a parede de frente até o centro da caixa, e a altura, do chão até o centro. No teto, vale a distância até as paredes da esquerda e do fundo.')
    y += 2
    pointHead()
    for (const p of points) {
      space(11, pointHead)
      rule()
      s.point(p.tag, M + 3.6, y + 4.6, !p.wall)
      s.text(p.shape.name, M + 10, y + 4.3, 10, { bold: true, max: 70 })
      s.text(p.wall ? `Parede ${WALL_SIDE[p.wall]}` : `No teto: ${cm(p.left)} cm da parede esquerda, ${cm(p.back)} cm da do fundo`, M + 10, y + 8.2, 8.5, { color: SOFT, max: 120 })
      if (p.wall) {
        s.text(cm(p.from), pc[0], y + 6, 10, { align: 'right' })
        s.text(cm(p.height), pc[1], y + 6, 10, { align: 'right' })
      }
      y += 10.2
    }
    rule()
  }
  return pointsPage
}
