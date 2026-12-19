import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane,
  PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector2, Vector3,
} from 'three'
import { ARM, kindOf, shapeKey, shapeOf } from '../model/catalog'
import { outline } from '../model/rules'
import type { Item, Pt } from '../model/types'
import { easeOut, Spring, Tween } from './anim'
import { buildModel, buildProps, disposeModel } from './furniture'

const BLUE = new Color('#2f62e8')
const RED = new Color('#e23b2e')

const ribbon = (pts: Pt[], gap: number, t: number) => {
  const ccw = pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length]
    return s + (q.x - p.x) * (q.y + p.y)
  }, 0) < 0
  const n = pts.length
  const offset = (d: number) => pts.map((p, i) => {
    const a = pts[(i + n - 1) % n]
    const b = pts[(i + 1) % n]
    const u = norm(p.x - a.x, p.y - a.y)
    const v = norm(b.x - p.x, b.y - p.y)
    const s = ccw ? 1 : -1
    const nx = (u.y + v.y) * s
    const ny = -(u.x + v.x) * s
    const k = 2 / Math.max(0.5, nx * nx + ny * ny)
    return { x: p.x + nx * k * d, y: p.y + ny * k * d }
  })
  const inner = offset(gap)
  const outer = offset(gap + t)
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i < n; i++) pos.push(inner[i].x / 100, 0, inner[i].y / 100, outer[i].x / 100, 0, outer[i].y / 100)
  for (let i = 0; i < n; i++) {
    const a = i * 2
    const b = ((i + 1) % n) * 2
    idx.push(a, a + 1, b, b, a + 1, b + 1)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}
const norm = (x: number, y: number) => {
  const l = Math.hypot(x, y) || 1
  return { x: x / l, y: y / l }
}

const contact = (w: number, d: number, strength: number, soft: number) => {
  const size = new Vector2(w + soft * 4, d + soft * 4)
  const m = new Mesh(new PlaneGeometry(size.x, size.y).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { box: { value: new Vector2(w / 2, d / 2) }, soft: { value: soft }, alpha: { value: strength } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform vec2 box; uniform float soft; uniform float alpha;
      void main(){ vec2 q = abs(p) - box + soft * .5; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
        float a = 1. - smoothstep(-soft, soft * 1.5, d); gl_FragColor = vec4(.09, .05, .045, a * a * alpha); }`,
  }))
  m.renderOrder = 2
  return m
}

const CONTACT: Record<string, [number, number]> = {
  cadeira: [0.5, 0.16], 'mesa-120': [0.26, 0.2], 'mesa-160': [0.26, 0.2], 'mesa-l': [0, 0.2],
  'luminaria-piso': [0.4, 0.08], 'luminaria-mesa': [0.4, 0.05],
  escrivaninha: [0.26, 0.2], 'escrivaninha-gavetas': [0.34, 0.14], 'planta-mesa': [0.45, 0.03], vaso: [0.45, 0.03],
  'ventilador-coluna': [0.4, 0.07], 'ventilador-mesa': [0.4, 0.04], notebook: [0.4, 0.025], monitor: [0.4, 0.03], cafeteira: [0.5, 0.035],
  planejado: [0.4, 0.1], 'mesa-redonda': [0.3, 0.16], 'mesa-apoio': [0.32, 0.1], 'cadeira-visita': [0.36, 0.12], impressora: [0.45, 0.04],
  'cadeira-gamer': [0.5, 0.16], banqueta: [0.36, 0.12], 'luminaria-arco': [0, 0], 'gaveteiro-volante': [0.4, 0.08], aparador: [0.32, 0.16],
  'luminaria-cogumelo': [0.45, 0.03], cacto: [0.45, 0.03], 'sofa-2l': [0.45, 0.14], 'estante-escada': [0.35, 0.12],
}

const FOOT: Record<string, number> = {
  'luminaria-piso': 0.26, cadeira: 0.4, 'luminaria-mesa': 0.16, 'planta-piso': 0.26, 'planta-espada': 0.22,
  'planta-mesa': 0.1, vaso: 0.1, 'ventilador-coluna': 0.36, 'ventilador-mesa': 0.16, monitor: 0.22,
  'mesa-redonda': 0.48, 'mesa-apoio': 0.36,
  'cadeira-gamer': 0.42, banqueta: 0.34, 'planta-ficus': 0.32, 'planta-palmeira': 0.34, 'planta-zamioculca': 0.28,
  'luminaria-cogumelo': 0.17, cacto: 0.17,
}

export class ItemView {
  group = new Group()
  ground = new Group()
  model!: Group
  props: Group | null = null
  x: Spring
  z: Spring
  y: Spring
  rot: Spring
  scale = new Spring(1, 13, 0.62)
  lift = new Spring(0, 14, 0.75)
  mark = new Spring(0, 12)
  fill = new Spring(0, 12)
  
  seen = new Spring(1, 12)
  leaving = false
  sig: string
  private shadow: Mesh | null = null
  private ring!: Mesh
  private plate!: Mesh
  private tweens: Tween[] = []
  private old: Group | null = null
  private finishing: Tween | null = null
  private color = BLUE.clone()
  private colorTo = BLUE
  private strength = 0
  private size: string

  constructor(public item: Item, height: number) {
    this.sig = sigOf(item)
    this.size = shapeKey(item)
    this.x = new Spring(item.x / 100, 11, 0.86)
    this.z = new Spring(item.y / 100, 11, 0.86)
    this.y = new Spring(height / 100, 12, 0.7)
    this.rot = new Spring(item.rot, 11, 0.8, 0.02)
    this.group.userData.item = item.id
    this.assemble()
  }

  
  private assemble() {
    const { item } = this
    const k = shapeOf(item)
    const [w, d, h] = [k.w / 100, k.d / 100, k.h / 100]
    this.model = buildModel(item)
    this.props = buildProps(item)
    this.group.add(this.model)
    if (this.props) this.group.add(this.props)

    const [strength, soft] = CONTACT[k.id] ?? [0.55, 0.09]
    this.strength = strength
    this.shadow = null
    const base = kindOf(k.id)
    const foot = FOOT[k.id]
    const shape = foot ? [(foot * k.w) / base.w, (foot * k.d) / base.d] : [w, d]
    if (k.wall !== undefined || k.ceiling) {
      
    } else if (!k.flat && strength) {
      this.shadow = contact(shape[0], shape[1], strength, soft)
      if (k.id === 'luminaria-mesa') this.shadow.position.z = (-0.08 * k.d) / base.d
      this.ground.add(this.shadow)
    } else if (k.id === 'mesa-l') {
      const arm = ARM / 100
      for (const [sw, sd, x, z] of [[w, arm, 0, (arm - d) / 2], [arm, d - arm, (arm - w) / 2, arm / 2]]) {
        const s = contact(sw, sd, 0.2, 0.2)
        s.position.set(x, 0, z)
        this.ground.add(s)
      }
    }
    const local = outline({ ...item, x: 0, y: 0, rot: 0, flip: false })
    const mat = () => new MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, toneMapped: false })
    this.ring = new Mesh(ribbon(local, 2.2, k.w > 100 ? 2.2 : 1.8), mat())
    this.plate = new Mesh(new ShapeGeometry(new Shape(local.map((p) => new Vector2(p.x / 100, -p.y / 100)))).rotateX(-Math.PI / 2), mat())
    this.ring.position.y = 0.0165
    this.plate.position.y = 0.0155
    this.ring.renderOrder = this.plate.renderOrder = 4
    this.ground.add(this.ring, this.plate)
    if (k.wall !== undefined) {
      
      const face = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => ({ x: (x * k.w) / 2, y: y * k.h }))
      for (const [flat, geo] of [
        [this.ring, ribbon(face, 2.2, 1.8)],
        [this.plate, new ShapeGeometry(new Shape(face.map((p) => new Vector2(p.x / 100, -p.y / 100)))).rotateX(-Math.PI / 2)],
      ] as const) {
        const m = new Mesh(geo.rotateX(-Math.PI / 2), flat.material)
        m.position.set(0, -flat.position.y, -d / 2 + 0.004)
        m.renderOrder = 4
        flat.add(m)
        
        flat.position.y += h
        m.position.y -= h
      }
    }
  }

  
  private resize() {
    this.tweens = this.tweens.filter((t) => t !== this.finishing)
    this.finishing = null
    this.old = null
    this.dispose()
    this.group.clear()
    this.ground.clear()
    this.assemble()
  }

  
  enter(delay = 0) {
    this.scale.set(0.001)
    this.lift.set(0.55)
    this.group.visible = this.ground.visible = false
    this.tweens.push(new Tween(0.001, () => {
      this.group.visible = this.ground.visible = true
      this.scale.to = 1
      this.lift.to = 0
    }, undefined, delay))
  }

  leave(delay = 0) {
    this.leaving = true
    this.mark.to = this.fill.to = 0
    this.tweens = [new Tween(0.24, (t) => {
      this.scale.set(1 - t * t)
      this.lift.set(t * 0.22)
    }, undefined, delay)]
  }
  get gone() {
    return this.leaving && this.tweens.length === 0
  }

  sync(item: Item, height: number, o: { drag: boolean; selected: boolean; bad: boolean; props: boolean; top: boolean }) {
    this.item = item
    this.x.to = item.x / 100
    this.z.to = item.y / 100
    this.y.to = height / 100
    let d = (item.rot - this.rot.to) % 360
    if (d > 180) d -= 360
    if (d < -180) d += 360
    this.rot.to += d
    if (o.drag) {
      
      this.x.x = this.x.to
      this.z.x = this.z.to
      this.x.v = this.z.v = 0
    }
    this.lift.to = o.drag ? 0.03 : 0
    this.mark.to = o.selected || o.bad ? 1 : 0
    this.fill.to = o.bad ? 0.34 : o.drag ? 0.16 : 0
    this.colorTo = o.bad ? RED : BLUE
    const sig = sigOf(item)
    const size = shapeKey(item)
    if (size !== this.size) {
      this.size = size
      this.sig = sig
      this.resize()
    } else if (sig !== this.sig) {
      this.sig = sig
      this.refinish()
    }
    if (this.props) {
      this.props.visible = o.props
      const top = this.props.getObjectByName('tampo')
      if (top) top.visible = o.top
    }
  }

  
  private refinish() {
    const next = buildModel(this.item)
    const prev = this.model
    if (this.old) {
      this.group.remove(this.old)
      disposeModel(this.old)
    }
    this.model = next
    this.group.add(next)
    this.old = prev
    const k = shapeOf(this.item)
    const show = new Plane(new Vector3(0, -1, 0), 0)
    const hide = new Plane(new Vector3(0, 1, 0), 0)
    const flat = !!k.flat
    if (flat) {
      show.normal.set(-1, 0, 0)
      hide.normal.set(1, 0, 0)
    }
    const originals = new Map<Mesh, MeshStandardMaterial>()
    const clip = (g: Group, plane: Plane) => g.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const base = mesh.material as MeshStandardMaterial
      originals.set(mesh, base)
      const m = base.clone()
      m.clippingPlanes = [plane]
      mesh.material = m
    })
    clip(next, show)
    clip(prev, hide)
    this.finishing = new Tween(flat ? 0.7 : 0.6, (t) => {
      const e = easeOut(t)
      if (flat) {
        const r = Math.hypot(k.w, k.d) / 200
        show.constant = this.group.position.x - r + 2 * r * e
      } else {
        show.constant = this.group.position.y + (k.h / 100 + 0.04) * e
      }
      hide.constant = -show.constant
    }, () => {
      next.traverse((o) => {
        const base = originals.get(o as Mesh)
        if (base) (o as Mesh).material = base
      })
      this.group.remove(prev)
      disposeModel(prev)
      if (this.old === prev) this.old = null
    })
    this.tweens.push(this.finishing)
  }

  step(dt: number) {
    let moving = false
    for (const s of [this.x, this.z, this.y, this.rot, this.scale, this.lift, this.mark, this.fill, this.seen]) moving = s.step(dt) || moving
    for (const t of this.tweens) t.step(dt)
    moving ||= this.tweens.length > 0
    this.tweens = this.tweens.filter((t) => !t.done)
    if (!this.color.equals(this.colorTo)) {
      this.color.lerp(this.colorTo, Math.min(1, dt * 14))
      if (Math.abs(this.color.r - this.colorTo.r) + Math.abs(this.color.g - this.colorTo.g) < 0.01) this.color.copy(this.colorTo)
      moving = true
    }
    return moving
  }

  
  apply(w: number, l: number) {
    const seen = Math.max(0, Math.min(1, this.seen.x))
    const s = Math.max(0.001, this.scale.x * seen)
    const x = this.x.x - w / 2
    const z = this.z.x - l / 2
    const r = (-this.rot.x * Math.PI) / 180
    const f = this.item.flip ? -1 : 1
    this.group.position.set(x, this.y.x + this.lift.x, z)
    this.group.rotation.y = r
    this.group.scale.set(s * f, s, s)
    this.ground.position.set(x, this.y.x + 0.0024, z)
    this.ground.rotation.y = r
    this.ground.scale.set(f, 1, 1)
    if (this.shadow) {
      ;(this.shadow.material as ShaderMaterial).uniforms.alpha.value = this.strength * Math.min(1, s) * (1 - Math.min(0.75, this.lift.x * 2.2))
    }
    const ring = this.ring.material as MeshBasicMaterial
    const plate = this.plate.material as MeshBasicMaterial
    ring.color.copy(this.color)
    plate.color.copy(this.color)
    ring.opacity = this.mark.x
    plate.opacity = this.fill.x
    this.ring.visible = this.mark.x > 0.01 && seen > 0.5
    this.plate.visible = this.fill.x > 0.01 && seen > 0.5
    this.model.visible = seen > 0.02
  }

  dispose() {
    disposeModel(this.group)
    this.ground.traverse((o) => {
      const m = o as Mesh
      m.geometry?.dispose()
      ;(m.material as MeshBasicMaterial | undefined)?.dispose()
    })
  }
}

export const sigOf = (item: Item) =>
  item.kind + '|' + kindOf(item.kind).slots.map((s) => item.finish[s.id]).join('|')
