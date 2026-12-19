import { Vector3 } from 'three'
import { ARM, shapeOf } from '../model/catalog'
import { rotate } from '../model/geometry'
import { meters } from '../model/format'
import { elevation, itemBounds, onWall, wallOf, type Issue } from '../model/rules'
import type { Item, Room } from '../model/types'
import { clamp01 } from './anim'

const NS = 'http://www.w3.org/2000/svg'
const el = <K extends keyof SVGElementTagNameMap>(tag: K, parent: Element, cls = '') => {
  const e = document.createElementNS(NS, tag)
  if (cls) e.setAttribute('class', cls)
  parent.append(e)
  return e
}

interface Px { x: number; y: number }
type Project = (x: number, y: number, h?: number) => Px

class Dim {
  g: SVGGElement
  private line: SVGPathElement
  private text: SVGTextElement
  constructor(parent: Element, cls: string) {
    this.g = el('g', parent, cls)
    this.line = el('path', this.g)
    this.text = el('text', this.g)
  }
  hide() {
    this.g.style.display = 'none'
  }
  set(a: Px, b: Px, label: string, opacity = 1, upright = false, min = 0) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len < 4 || opacity < 0.02) return this.hide()
    this.g.style.display = ''
    this.g.style.opacity = String(opacity)
    const nx = (-dy / len) * 5
    const ny = (dx / len) * 5
    const f = (v: number) => v.toFixed(1)
    this.line.setAttribute('d',
      `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}M${f(a.x - nx)} ${f(a.y - ny)}L${f(a.x + nx)} ${f(a.y + ny)}M${f(b.x - nx)} ${f(b.y - ny)}L${f(b.x + nx)} ${f(b.y + ny)}`)
    this.text.textContent = label
    this.text.style.display = len < min ? 'none' : ''
    const turn = upright && Math.abs(dx) < Math.abs(dy) * 0.03 ? ' rotate(-90)' : ''
    this.text.setAttribute('transform', `translate(${f((a.x + b.x) / 2)} ${f((a.y + b.y) / 2)})${turn}`)
  }
}

export interface OverlayState {
  room: Room
  items: Item[]
  issues: Issue[]
  selected: string | null
  opening: 'door' | 'window' | null
  measures: boolean
  intro: boolean
}

export class Overlay {
  svg: SVGSVGElement
  
  draw = 0
  private outline: SVGPathElement
  private door: SVGPathElement
  private win: SVGPathElement
  private width: Dim
  private length: Dim
  private gaps: Dim[]
  private labels = new Map<string, SVGGElement>()
  private pins = new Map<string, SVGGElement>()
  private labelLayer: SVGGElement
  private pinLayer: SVGGElement

  constructor(host: HTMLElement) {
    this.svg = document.createElementNS(NS, 'svg')
    this.svg.setAttribute('class', 'overlay')
    this.svg.setAttribute('aria-hidden', 'true')
    host.append(this.svg)
    this.outline = el('path', this.svg, 'ov-outline')
    this.outline.setAttribute('pathLength', '1')
    this.door = el('path', this.svg, 'ov-door')
    this.win = el('path', this.svg, 'ov-window')
    this.width = new Dim(this.svg, 'ov-dim')
    this.length = new Dim(this.svg, 'ov-dim')
    this.labelLayer = el('g', this.svg)
    this.gaps = Array.from({ length: 4 }, () => new Dim(this.svg, 'ov-gap'))
    this.pinLayer = el('g', this.svg)
  }

  
  update(s: OverlayState, o: {
    at: Project; t: number; az: number; w: number; l: number
    view: (id: string) => { x: number; y: number; top: number } | null
  }) {
    const { at, t } = o
    const room: Room = { ...s.room, width: o.w * 100, length: o.l * 100 }
    const { width: w, length: l } = room
    const drawn = s.intro ? clamp01(this.draw) : 1
    const dims = (s.measures || s.intro) ? clamp01(drawn * 3 - 2) : 0

    const corners = [at(0, 0), at(w, 0), at(w, l), at(0, l)]
    const path = (p: Px[]) => 'M' + p.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')
    this.outline.style.opacity = s.intro ? String(clamp01((t - 0.5) * 3)) : '0'
    this.outline.setAttribute('d', path(corners) + 'Z')
    this.outline.style.strokeDashoffset = String(1 - drawn)

    const ax = Math.cos(o.az) >= 0 ? 1 : -1
    const az = Math.sin(o.az) >= 0 ? 1 : -1
    const gap = 34
    const ry = ax > 0 ? l + gap : -gap
    const rx = az > 0 ? w + gap : -gap
    
    const busy = s.opening && s.room[s.opening].wall
    this.width.set(at(0, ry), at(w, ry), meters(Math.round(w)), busy === (ax > 0 ? 's' : 'n') ? 0 : dims)
    this.length.set(at(rx, 0), at(rx, l), meters(Math.round(l)), busy === (az > 0 ? 'e' : 'w') ? 0 : dims, true)

    
    const sym = clamp01((t - 0.55) * 2.6) * (s.intro ? clamp01(drawn * 4 - 3) : 1)
    this.door.style.opacity = this.win.style.opacity = String(sym)
    if (sym > 0.01) {
      const d = s.room.door
      const a = d.offset - d.width / 2
      const b = d.offset + d.width / 2
      const pivot = d.hinge === 'start' ? a : b
      const dir = d.hinge === 'start' ? 1 : -1
      const side = d.swing === 'in' ? 1 : -1
      const base = d.swing === 'in' ? 0 : -12
      const pt = (u: number, v: number) => {
        const p = onWall(room, d.wall, u, v)
        return at(p.x, p.y)
      }
      const arc = Array.from({ length: 17 }, (_, i) => {
        const q = (i / 16) * (Math.PI / 2)
        return pt(pivot + dir * Math.cos(q) * d.width, base + side * Math.sin(q) * d.width)
      })
      const jamb = [a, b].map((u) => path([pt(u, 0), pt(u, -12)])).join('')
      this.door.setAttribute('d', path([pt(pivot, base), ...arc.slice().reverse()]) + jamb)
      const n = s.room.window
      const [c, e] = [n.offset - n.width / 2, n.offset + n.width / 2]
      const wp = (u: number, v: number) => {
        const p = onWall(room, n.wall, u, v)
        return at(p.x, p.y)
      }
      this.win.setAttribute('d', path([wp(c, 0), wp(e, 0), wp(e, -12), wp(c, -12)]) + 'Z' + path([wp(c, -6), wp(e, -6)]))
    }

    
    const sel = s.items.find((i) => i.id === s.selected)
    if (sel && !s.intro) {
      const b = itemBounds(sel)
      const mx = (b.x0 + b.x1) / 2
      const my = (b.y0 + b.y1) / 2
      const k = shapeOf(sel)
      const hung = k.wall === undefined ? null : elevation(sel)
      const wall = wallOf(sel)
      
      const z = hung === null ? 1 : hung + k.h / 2
      const put = (i: number, dist: number, p: [number, number], q: [number, number]) =>
        dist >= 1 ? this.gaps[i].set(at(...p, z), at(...q, z), `${Math.round(dist)}`) : this.gaps[i].hide()
      put(0, b.x0, [0, my], [b.x0, my])
      put(1, s.room.width - b.x1, [b.x1, my], [w, my])
      put(2, b.y0, [mx, 0], [mx, b.y0])
      put(3, s.room.length - b.y1, [mx, b.y1], [mx, l])
      if (hung !== null) {
        
        const spare = wall === 'n' || wall === 's' ? [2, 3] : [0, 1]
        const foot = onWall(room, wall ?? 'n', wall === 'n' || wall === 's' ? mx : my, 0)
        if (hung >= 1) this.gaps[spare[0]].set(at(foot.x, foot.y, 0), at(foot.x, foot.y, hung), `${hung}`, 1 - clamp01(t * 3))
        else this.gaps[spare[0]].hide()
        this.gaps[spare[1]].hide()
      }
    } else if (s.opening && !s.intro) {
      const op = s.room[s.opening]
      const len = op.wall === 'n' || op.wall === 's' ? w : l
      const pt = (u: number) => {
        const p = onWall(room, op.wall, u, -gap)
        return at(p.x, p.y, 1)
      }
      const a = op.offset - op.width / 2
      const b = op.offset + op.width / 2
      this.gaps[0].set(pt(0), pt(a), `${Math.round(a)}`, 1, true, 24)
      this.gaps[1].set(pt(b), pt(len), `${Math.round(len - b)}`, 1, true, 24)
      this.gaps[2].set(pt(a), pt(b), `${op.width}`, 1, true, 24)
      this.gaps[3].hide()
    } else this.gaps.forEach((g) => g.hide())

    
    const show = s.measures && !s.intro && !sel && !s.opening ? clamp01((t - 0.75) * 4) : 0
    const seen = new Set<string>()
    if (show > 0) {
      const taken: (Px & { hx: number; hy: number })[] = []
      const bySize = [...s.items].sort((a, b) => shapeOf(b).h * shapeOf(b).w - shapeOf(a).h * shapeOf(a).w)
      for (const item of bySize) {
        const k = shapeOf(item)
        if (k.tabletop || item.id === s.selected) continue
        const b = itemBounds(item)
        const arm = rotate({ x: 0, y: ARM / 2 - k.d / 2 }, item.rot)
        const p0 = at(b.x0, b.y0)
        const p1 = at(b.x1, b.y1)
        const px = Math.abs(p1.x - p0.x)
        const py = Math.abs(p1.y - p0.y)
        if (Math.max(px, py) < 50 || Math.min(px, py) < 17) continue
        const turn = px < 54 && py > px
        const c = k.flat ? at((b.x0 + b.x1) / 2, b.y1 - 12) : k.id === 'mesa-l' ? at(item.x + arm.x, item.y + arm.y) : at((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2)
        const half = turn ? { x: 10, y: 27 } : { x: 27, y: 10 }
        if (taken.some((q) => Math.abs(q.x - c.x) < q.hx + half.x && Math.abs(q.y - c.y) < q.hy + half.y)) continue
        taken.push({ ...c, hx: half.x, hy: half.y })
        seen.add(item.id)
        let g = this.labels.get(item.id)
        if (!g) {
          g = el('g', this.labelLayer, 'ov-label')
          el('text', g)
          this.labels.set(item.id, g)
        }
        const text = g.firstChild as SVGTextElement
        text.textContent = `${k.w} × ${k.d}`
        g.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})${turn ? ' rotate(-90)' : ''}`)
        g.style.opacity = String(show)
      }
    }
    for (const [id, g] of this.labels) {
      if (!seen.has(id)) {
        g.remove()
        this.labels.delete(id)
      }
    }

    
    const bad = new Set(s.intro ? [] : s.issues.filter((i) => !i.soft).flatMap((i) => i.items))
    for (const [id, g] of this.pins) {
      if (!bad.has(id)) {
        g.remove()
        this.pins.delete(id)
      }
    }
    for (const id of bad) {
      const v = o.view(id)
      if (!v) continue
      let g = this.pins.get(id)
      if (!g) {
        g = el('g', this.pinLayer, 'ov-pin')
        const inner = el('g', g)
        el('circle', inner).setAttribute('r', '11')
        const mark = el('path', inner)
        mark.setAttribute('d', 'M0 -5.5V1M0 5v.01')
        this.pins.set(id, g)
      }
      const p = at(v.x, v.y, v.top + 8)
      g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
    }
  }
}

export const projector = (camera: { matrixWorldInverse: any; projectionMatrix: any }, w: number, l: number, width: number, height: number): Project => {
  const v = new Vector3()
  return (x, y, h = 0) => {
    v.set(x / 100 - w / 2, h / 100, y / 100 - l / 2).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height }
  }
}
