import { ARM, isPoint, kindOf, overhead, shapeOf } from '../model/catalog'
import { tagsOf } from '../model/assembly'
import { finish } from '../model/finishes'
import { meters } from '../model/format'
import { contains } from '../model/geometry'
import { linesOf, onWall, outline, wallOf } from '../model/rules'
import type { Layout, Project, Pt } from '../model/types'

const INK = '#1d3474'

export const drawPlan = (ctx: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, project: Pick<Project, 'room' | 'prices'>, layout: Layout, u = 1) => {
  const { room } = project
  
  const pad = 56 * u
  const s = Math.min((box.w - pad * 2) / (room.width + 24), (box.h - pad * 2) / (room.length + 24))
  const ox = box.x + (box.w - room.width * s) / 2
  const oy = box.y + (box.h - room.length * s) / 2
  const X = (v: number) => ox + v * s
  const Y = (v: number) => oy + v * s
  const trace = (pts: Pt[], close = true) => {
    ctx.beginPath()
    pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))))
    if (close) ctx.closePath()
  }
  const font = (px: number, weight = 500) => `${weight} ${px}px "Archivo Variable", Archivo, sans-serif`
  const wall = 12 * s
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  ctx.fillStyle = INK
  ctx.fillRect(X(0) - wall, Y(0) - wall, room.width * s + wall * 2, room.length * s + wall * 2)
  ctx.fillStyle = '#fff'
  ctx.fillRect(X(0), Y(0), room.width * s, room.length * s)

  const hole = (wallId: typeof room.door.wall, a: number, b: number) =>
    trace([onWall(room, wallId, a, 0.5), onWall(room, wallId, b, 0.5), onWall(room, wallId, b, -12.6), onWall(room, wallId, a, -12.6)])
  const d = room.door
  const w = room.window
  ctx.fillStyle = '#fff'
  hole(d.wall, d.offset - d.width / 2, d.offset + d.width / 2)
  ctx.fill()
  hole(w.wall, w.offset - w.width / 2, w.offset + w.width / 2)
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 2 * u
  ctx.stroke()
  trace([onWall(room, w.wall, w.offset - w.width / 2, -6), onWall(room, w.wall, w.offset + w.width / 2, -6)], false)
  ctx.stroke()

  
  const number = new Map<string, number>()
  linesOf(layout, project.prices).forEach((l, i) => l.ids.forEach((id) => number.set(id, i + 1)))
  const order = layout.items.filter((i) => !isPoint(i.kind)).sort((a, b) => level(a.kind) - level(b.kind))
  for (const item of order) {
    const k = shapeOf(item)
    const slot = k.slots[0]
    trace(outline(item))
    ctx.globalAlpha = k.flat ? 0.28 : 0.9
    ctx.fillStyle = finish(slot.group, item.finish[slot.id]).swatch
    if (!overhead(k)) ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = INK
    ctx.lineWidth = (k.flat ? 1.2 : 2) * u
    if (k.flat || overhead(k)) ctx.setLineDash([7 * u, 6 * u])
    ctx.stroke()
    ctx.setLineDash([])
  }

  const pivot = d.hinge === 'start' ? d.offset - d.width / 2 : d.offset + d.width / 2
  const dir = d.hinge === 'start' ? 1 : -1
  const side = d.swing === 'in' ? 1 : -1
  const base = d.swing === 'in' ? 0 : -12
  const arc = Array.from({ length: 19 }, (_, i) => {
    const a = (i / 18) * (Math.PI / 2)
    return onWall(room, d.wall, pivot + dir * Math.cos(a) * d.width, base + side * Math.sin(a) * d.width)
  })
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.6 * u
  trace(arc, false)
  ctx.stroke()
  ctx.lineWidth = 3.4 * u
  trace([onWall(room, d.wall, pivot, base), arc[arc.length - 1]], false)
  ctx.stroke()

  for (const item of order) {
    const k = shapeOf(item)
    const a = (item.rot * Math.PI) / 180
    const spot = (x: number, y: number) => ({ x: item.x + x * Math.cos(a) - y * Math.sin(a), y: item.y + x * Math.sin(a) + y * Math.cos(a) })
    let c = spot(0, k.id === 'mesa-l' ? ARM / 2 - k.d / 2 : 0)
    if (k.flat) {
      
      const q = k.round ? 0.62 : 1
      const [ex, ey] = [(k.w / 2) * q - 14, (k.d / 2) * q - 14]
      const free = [[ex, ey], [-ex, ey], [ex, -ey], [-ex, -ey], [0, ey], [0, -ey], [ex, 0], [-ex, 0]].map(([x, y]) => spot(x, y))
        .filter((p) => p.x > 0 && p.y > 0 && p.x < room.width && p.y < room.length)
      c = free.find((p) => !layout.items.some((o) => o.id !== item.id && contains(outline(o), p))) ?? c
    }
    
    if (k.wall !== undefined) c = onWall(room, wallOf(item) ?? 'n', item.rot % 180 === 0 ? item.x : item.y, -6)
    const px = X(c.x)
    const py = Y(c.y)
    ctx.beginPath()
    ctx.arc(px, py, 15 * u, 0, 7)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.lineWidth = 2 * u
    ctx.stroke()
    ctx.fillStyle = INK
    ctx.font = font(17 * u, 650)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(number.get(item.id) ?? ''), px, py + u)
  }

  const dim = (ax: number, ay: number, bx: number, by: number, label: string) => {
    const v = ax === bx
    ctx.lineWidth = 1.4 * u
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    for (const [x, y] of [[ax, ay], [bx, by]]) {
      ctx.moveTo(x - 6 * u, y + 6 * u)
      ctx.lineTo(x + 6 * u, y - 6 * u)
    }
    ctx.stroke()
    ctx.save()
    ctx.translate((ax + bx) / 2, (ay + by) / 2)
    if (v) ctx.rotate(-Math.PI / 2)
    ctx.font = font(21 * u, 600)
    const tw = ctx.measureText(label).width + 18 * u
    ctx.fillStyle = '#fff'
    ctx.fillRect(-tw / 2, -13 * u, tw, 26 * u)
    ctx.fillStyle = INK
    ctx.fillText(label, 0, u)
    ctx.restore()
  }
  
  const tags = tagsOf(layout, project.prices)
  for (const item of layout.items.filter((i) => isPoint(i.kind))) {
    const k = shapeOf(item)
    const c = k.ceiling ? item : onWall(room, wallOf(item) ?? 'n', item.rot % 180 === 0 ? item.x : item.y, 10)
    const [px, py] = [X(c.x), Y(c.y)]
    const r = 12 * u
    ctx.lineWidth = 1.6 * u
    ctx.strokeStyle = INK
    if (k.ceiling) {
      
      ctx.beginPath()
      ctx.arc(px, py, r * 1.1, 0, 7)
      ctx.fillStyle = '#fff'
      ctx.fill()
      ctx.stroke()
      const e = r * 0.78
      ctx.beginPath()
      ctx.moveTo(px - e, py - e); ctx.lineTo(px + e, py + e)
      ctx.moveTo(px + e, py - e); ctx.lineTo(px - e, py + e)
      ctx.globalAlpha = 0.35
      ctx.stroke()
      ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = '#fff'
      ctx.fillRect(px - r * 1.2, py - r * 0.85, r * 2.4, r * 1.7)
      ctx.strokeRect(px - r * 1.2, py - r * 0.85, r * 2.4, r * 1.7)
    }
    ctx.fillStyle = INK
    ctx.font = font(13 * u, 700)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(tags.get(item.id) ?? '', px, py + u)
  }

  dim(X(0), Y(room.length) + wall + 30 * u, X(room.width), Y(room.length) + wall + 30 * u, meters(room.width))
  dim(X(0) - wall - 30 * u, Y(room.length), X(0) - wall - 30 * u, Y(0), meters(room.length))
  ctx.restore()
}

const level = (kind: string) => (kindOf(kind).flat ? 0 : kindOf(kind).tabletop ? 2 : kindOf(kind).wall !== undefined ? 3 : 1)
