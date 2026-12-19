import {
  AmbientLight, BasicShadowMap, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, Plane,
  PlaneGeometry, PMREMGenerator, PointLight, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, type Object3D,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { deskSetAt } from './furniture'
import { kindOf, shapeOf } from '../model/catalog'
import { baseHeight, heightsOf, supportOf, wallOf, type Issue } from '../model/rules'
import { makeItem } from '../model/project'
import { LENS, type Eye } from '../model/viewpoint'
import { SCREENS } from '../model/placement'
import { rotate } from '../model/geometry'
import type { Item, Layout, Project, Room, Wall } from '../model/types'
import { mix, Spring, Tween } from './anim'
import { ItemView } from './item-view'
import * as M from './materials'
import { Overlay, projector } from './overlay'
import { Rig, type Insets } from './rig'
import { OUTWARD, RoomView } from './room'
import { softShadowsWork } from './shadow-support'

export interface SceneState {
  project: Project
  selected: string | null
  opening: 'door' | 'window' | null
  dragging: string | null
  issues: Issue[]
  plan: boolean
  night: boolean
  measures: boolean
  props: boolean
  intro: boolean
}

export type Hit = { type: 'item'; id: string; height: number } | { type: 'door' | 'window'; height: number } | null

const GROUND = {
  day: new Color('#dcb9a5'), night: new Color('#2c1c24'),
  planDay: new Color('#27489c'), planNight: new Color('#172a5e'),
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export class Stage {
  renderer: WebGLRenderer
  scene = new Scene()
  rig = new Rig()
  overlay: Overlay
  room: RoomView
  items = new Map<string, ItemView>()
  onGround: (css: string, dark: boolean) => void = () => {}
  private state: SceneState
  private sun = new DirectionalLight('#ffe2bd', 3.6)
  private sky = new DirectionalLight('#fff6ee', 1.5)
  private hemi = new HemisphereLight('#fff6ee', '#e2bfa6', 0.75)
  private fill = new AmbientLight('#ffd9b8', 0)
  private lamps = [new PointLight('#ffc27a', 0, 6, 1.7), new PointLight('#ffc27a', 0, 6, 1.7)]
  private nightT = new Spring(0, 5)
  private sunDir = new Vector3(0, 0, 0)
  private sunTo = new Vector3()
  private plane: Mesh
  private bg = new Color()
  private raf = 0
  private last = 0
  private dirty = true
  private shadowsDirty = true
  private tweens: Tween[] = []
  private ray = new Raycaster()
  private slow = 0
  private dpr: number
  private itemsRoot = new Group()
  private introUntil = 0

  constructor(private host: HTMLElement, state: SceneState) {
    this.state = state
    const coarse = matchMedia('(pointer: coarse)').matches
    this.dpr = Math.min(devicePixelRatio || 1, 2)
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    const r = this.renderer
    r.outputColorSpace = SRGBColorSpace
    r.toneMapping = NeutralToneMapping
    r.toneMappingExposure = 1
    r.shadowMap.enabled = true
    r.shadowMap.type = softShadowsWork() ? PCFShadowMap : BasicShadowMap
    r.shadowMap.autoUpdate = false
    r.localClippingEnabled = true
    r.setPixelRatio(this.dpr)
    r.domElement.className = 'stage-canvas'
    host.append(r.domElement)
    this.overlay = new Overlay(host)

    const pm = new PMREMGenerator(r)
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()

    for (const [light, size] of [[this.sun, coarse ? 1024 : 2048], [this.sky, coarse ? 1024 : 2048]] as const) {
      light.castShadow = true
      light.shadow.mapSize.set(size, size)
      light.shadow.bias = -0.0004
      light.shadow.normalBias = 0.018
      light.shadow.camera.near = 0.5
      light.shadow.camera.far = 24
      this.scene.add(light, light.target)
    }
    this.sun.shadow.radius = 2.2
    this.sky.shadow.radius = 6
    this.sky.shadow.intensity = 0.55
    this.sun.target.position.y = this.sky.target.position.y = 1.3
    this.scene.add(this.hemi, this.fill, ...this.lamps)

    this.plane = new Mesh(new PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new MeshBasicMaterial({ toneMapped: false }))
    this.plane.position.y = -0.062
    this.scene.add(this.plane)

    this.room = new RoomView(state.project.room, this.sun)
    this.scene.add(this.room.group, this.itemsRoot)

    this.nightT.set(state.night ? 1 : 0)
    this.rig.go(state.plan, true)
    this.aimSun(true)
    this.sync(state, true)
    this.room.snapCuts()

    new ResizeObserver(() => this.resize()).observe(host)
    this.resize()
    this.hangs(true)
    document.addEventListener('visibilitychange', () => !document.hidden && this.invalidate())
  }

  private layoutOf(s: SceneState): Layout {
    return s.project.layouts[s.project.active]
  }

  
  sync(state: SceneState, instant = false) {
    const prev = this.state
    this.state = state
    const layout = this.layoutOf(state)
    const still = instant || reduced.matches
    this.room.setRoom(state.project.room, still)
    this.rig.ceiling = heightsOf(state.project.room).ceiling / 100
    if (prev.project.room.heights !== state.project.room.heights) this.shadowsDirty = true
    this.room.setFloor(layout.floor, still)
    this.room.setPaint(layout.paint, still)
    this.aimSun(still)
    this.nightT.to = state.night ? 1 : 0
    if (still) this.nightT.set(this.nightT.to)
    if (state.plan !== this.rig.plan) this.rig.go(state.plan, still)

    const bad = new Set(state.issues.filter((i) => !i.soft).flatMap((i) => i.items))
    const doorBad = state.issues.some((i) => i.type === 'door')
    this.room.setZoneColor(doorBad ? '#e23b2e' : '#2f62e8')
    this.room.zone.to = state.intro ? 0 : doorBad ? 0.3 : state.opening === 'door' ? 0.22 : 0
    this.room.doorOpen.to = state.opening === 'door' || doorBad ? 0.94 : 0

    const keep = new Set(layout.items.map((i) => i.id))
    const swapping = prev.project.active !== state.project.active
    let n = 0
    for (const [id, v] of this.items) {
      if (keep.has(id) || v.leaving) continue
      if (still) this.drop(id, v)
      else v.leave(swapping ? n++ * 0.03 : 0)
    }
    let added = 0
    for (const item of layout.items) {
      const h = baseHeight(item, layout.items, heightsOf(state.project.room).ceiling)
      let v = this.items.get(item.id)
      if (v?.leaving) {
        this.drop(item.id, v)
        v = undefined
      }
      
      const before = v && v.item.kind !== item.kind ? v : null
      if (before) {
        this.drop(item.id, before)
        v = undefined
      }
      if (!v) {
        v = new ItemView(item, h)
        if (before && !still) {
          v.x.set(before.x.x)
          v.z.set(before.z.x)
          v.rot.set(before.rot.x)
        }
        this.items.set(item.id, v)
        this.itemsRoot.add(v.group, v.ground)
        if (!still) v.enter(before || !swapping ? 0 : 0.18 + added * 0.06)
        if (!before) added++
      }
      v.sync(item, h, {
        drag: state.dragging === item.id || (!!state.dragging && this.rides(item, state.dragging, layout.items)),
        selected: state.selected === item.id, bad: bad.has(item.id) && !state.intro,
        props: state.props, top: !this.covered(item, layout.items),
      })
      if (still) for (const s of [v.x, v.z, v.y, v.rot, v.lift, v.mark, v.fill]) s.set(s.to)
    }
    this.hangs(still)
    this.shadowsDirty = true
    this.invalidate()
  }

  private rides(item: Item, base: string, items: Item[]) {
    if (!kindOf(item.kind).tabletop) return false
    const b = items.find((i) => i.id === base)
    return !!b && baseHeight(item, [item, b]) > 0
  }

  
  private hangs(instant = false) {
    const { back } = this.rig
    let changed = false
    for (const v of this.items.values()) {
      if (kindOf(v.item.kind).wall === undefined) continue
      const wall = wallOf(v.item)
      const away = !!wall && this.rig.t < 0.5 && OUTWARD[wall].dot(back) > 0.04
      const to = away && !v.mark.to ? 0 : 1
      changed ||= to !== v.seen.to
      v.seen.to = to
      if (instant) v.seen.set(to)
    }
    return changed
  }

  
  private covered(item: Item, items: Item[]) {
    const at = deskSetAt(item)
    if (!at) return false
    const p = rotate({ x: at[0] * 100 * (item.flip ? -1 : 1), y: at[1] * 100 }, item.rot)
    const reach = item.kind === 'estante-baixa' ? 24 : 34
    return items.some((o) => kindOf(o.kind).tabletop && (
      Math.hypot(o.x - item.x - p.x, o.y - item.y - p.y) < reach ||
      (SCREENS.has(o.kind) && supportOf(o, items)?.id === item.id)))
  }

  private drop(id: string, v: ItemView) {
    this.itemsRoot.remove(v.group, v.ground)
    v.dispose()
    if (this.items.get(id) === v) this.items.delete(id)
  }

  private aimSun(instant: boolean) {
    sunThrough(this.state.project.room.window.wall, this.sunTo)
    if (instant || this.sunDir.lengthSq() === 0) this.sunDir.copy(this.sunTo)
  }

  setInsets(i: Insets, instant = false) {
    this.rig.setInsets(i, instant || reduced.matches)
    this.invalidate()
  }

  resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.rig.width = w
    this.rig.height = h
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(w, h)
    this.overlay.svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    this.dirty = true
    this.frame(performance.now())
  }

  invalidate() {
    this.dirty = true
    if (!this.raf && !document.hidden) {
      this.last = performance.now()
      this.raf = requestAnimationFrame(this.frame)
    }
  }

  private frame = (now: number) => {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    const real = (now - this.last) / 1000
    const dt = Math.min(Math.max(real, 0.001), 0.2)
    this.last = now

    const cam = this.rig.step(dt)
    let solid = this.room.step(dt)
    solid = this.nightT.step(dt) || solid
    for (const t of this.tweens) t.step(dt)
    const timeline = this.tweens.length > 0
    this.tweens = this.tweens.filter((t) => !t.done)
    for (const [id, v] of this.items) {
      solid = v.step(dt) || solid
      if (v.gone) this.drop(id, v)
    }
    if (this.sunDir.distanceToSquared(this.sunTo) > 1e-6) {
      this.sunDir.lerp(this.sunTo, 1 - Math.exp(-dt * 6)).normalize()
      solid = true
    }
    if (solid) this.shadowsDirty = true
    const turned = (cam || solid || timeline || this.dirty) && this.render()
    const active = cam || solid || timeline || turned
    if (active) {
      this.adapt(real)
      this.raf = requestAnimationFrame(this.frame)
    }
    this.dirty = false
  }

  
  advance(seconds: number) {
    for (let t = 0; t < seconds; t += 1 / 60) {
      this.last = performance.now() - 1000 / 60
      this.frame(performance.now())
    }
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  
  private adapt(real: number) {
    if (real > 0.1) return
    this.slow = this.slow * 0.94 + (real > 0.024 ? 1 : 0) * 0.06
    if (this.slow > 0.6 && this.dpr > 1.25) {
      this.dpr = Math.max(1.25, this.dpr - 0.35)
      this.slow = 0
      this.renderer.setPixelRatio(this.dpr)
      this.renderer.setSize(this.rig.width, this.rig.height)
    }
  }

  private lights(t: number) {
    const n = this.nightT.x
    const w = this.room.w.x
    const l = this.room.l.x
    this.sun.position.copy(this.sunDir).multiplyScalar(9).setY(this.sunDir.y * 9 + 1.3)
    
    this.sky.position.set(-this.sunDir.x * 4.4 - 1.2, 8, -this.sunDir.z * 4.4 + 2.2)
    const half = Math.hypot(w, l, 2.8) / 2 + 0.25
    for (const light of [this.sun, this.sky]) {
      const c = light.shadow.camera
      if (Math.abs(c.right - half) > 0.02) {
        c.left = c.bottom = -half
        c.right = c.top = half
        c.updateProjectionMatrix()
      }
    }
    this.sun.intensity = 6.2 * (1 - n) * mix(1, 0.5, t)
    this.sky.intensity = mix(1.35, 0.1, n)
    this.sky.color.set('#fff4ea').lerp(new Color('#8d9cd0'), n)
    this.hemi.intensity = mix(1.05, 0.16, n)
    this.fill.intensity = 0.14 * n
    this.scene.environmentIntensity = mix(0.4, 0.09, n)
    this.room.bounce(0.2 * (1 - n))
    for (const m of M.shades) m.emissiveIntensity = 1.5 * n
    const bulb = M.plain('lampada', '#fff1dc')
    bulb.emissiveIntensity = 2.6 * n

    const lit = [...this.items.values()].filter((v) => kindOf(v.item.kind).category === 'Iluminação' && !v.leaving).slice(0, 2)
    this.lamps.forEach((lamp, i) => {
      const v = lit[i]
      if (!v) {
        lamp.intensity = 0
        return
      }
      const [up, ahead, power] = BULB[v.item.kind] ?? BULB['luminaria-piso']
      lamp.position.copy(v.group.position)
      
      const k = shapeOf(v.item)
      const base = kindOf(k.id)
      lamp.position.y += up * (k.h / base.h)
      if (ahead) {
        const p = rotate({ x: 0, y: ahead * 100 * (k.d / base.d) }, v.rot.x)
        lamp.position.x += p.x / 100
        lamp.position.z += p.y / 100
      }
      lamp.intensity = power * n * Math.min(1, v.scale.x)
    })
    
    if (!lit.length) this.fill.intensity = 0.75 * n

    this.bg.lerpColors(GROUND.day, GROUND.night, n)
    const planBg = GROUND.planDay.clone().lerp(GROUND.planNight, n)
    this.bg.lerp(planBg, t)
    ;(this.plane.material as MeshBasicMaterial).color.copy(this.bg)
    this.renderer.setClearColor(this.bg, 1)
    return this.bg
  }

  private cuts(back: Vector3, t: number) {
    const planish = t > 0.28
    for (const wall of ['n', 'e', 's', 'w'] as Wall[]) {
      const d = OUTWARD[wall].dot(back)
      this.room.setCut(wall, planish || d > 0.04)
    }
  }

  private render() {
    const w = this.room.w.x
    const l = this.room.l.x
    for (const v of this.items.values()) v.apply(w, l)
    const { back } = this.rig.update(w, l)
    this.cuts(back, this.rig.t)
    const turned = this.hangs()
    const bg = this.lights(this.rig.t)
    this.renderer.shadowMap.needsUpdate = this.shadowsDirty
    this.shadowsDirty = false
    this.renderer.render(this.scene, this.rig.camera)
    this.overlay.update(
      { ...this.state, room: this.state.project.room, items: this.layoutOf(this.state).items },
      {
        at: this.at(), t: this.rig.t, az: this.rig.az.x, w, l,
        view: (id) => {
          const v = this.items.get(id)
          return v ? { x: v.x.x * 100, y: v.z.x * 100, top: v.y.x * 100 + shapeOf(v.item).h * (1 - this.rig.t * 0.9) } : null
        },
      },
    )
    const dark = this.rig.t > 0.5 || this.nightT.x > 0.5
    this.onGround(`#${bg.getHexString()}`, dark)
    return turned
  }

  at() {
    return projector(this.rig.camera, this.room.w.x, this.room.l.x, this.rig.width, this.rig.height)
  }

  

  private aim(px: number, py: number) {
    this.ray.setFromCamera(new Vector2((px / this.rig.width) * 2 - 1, -(py / this.rig.height) * 2 + 1), this.rig.camera)
    return this.ray.ray
  }

  
  ground(px: number, py: number, height = 0) {
    const p = this.aim(px, py).intersectPlane(new Plane(new Vector3(0, 1, 0), -height), new Vector3())
    return p && { x: (p.x + this.room.w.x / 2) * 100, y: (p.z + this.room.l.x / 2) * 100 }
  }

  pick(px: number, py: number, touch: boolean): Hit {
    this.aim(px, py)
    const up = (o: Object3D | null, key: string): string | null => {
      for (; o; o = o.parent) if (o.userData[key]) return o.userData[key]
      return null
    }
    const hits = this.ray.intersectObjects(this.itemsRoot.children, true)
      .filter((h) => up(h.object, 'item') && this.items.get(up(h.object, 'item')!)!.seen.x > 0.5)
      .map((h) => ({ id: up(h.object, 'item')!, height: h.point.y, flat: !!kindOf(this.items.get(up(h.object, 'item')!)!.item.kind).flat }))
    const firm = hits.find((h) => !h.flat)
    if (firm) return { type: 'item', id: firm.id, height: firm.height }

    if (touch) {
      
      const at = this.at()
      let best: { id: string; d: number; h: number } | null = null
      for (const [id, v] of this.items) {
        const k = shapeOf(v.item)
        if (k.flat || v.leaving || v.seen.x < 0.5) continue
        const mid = v.y.x * 100 + k.h * 0.5
        const p = at(v.x.x * 100, v.z.x * 100, mid)
        const d = Math.hypot(p.x - px, p.y - py)
        if (d < 26 && (!best || d < best.d)) best = { id, d, h: mid / 100 }
      }
      if (best) return { type: 'item', id: best.id, height: best.h }
    }

    const { door, window: win } = this.room.openings()
    for (const [o, type] of [[door, 'door'], [win, 'window']] as const) {
      if (!o.visible) continue
      const h = this.ray.intersectObject(o, true)[0]
      if (h) return { type, height: h.point.y }
    }
    if (hits[0]) return { type: 'item', id: hits[0].id, height: hits[0].height }
    const g = this.ground(px, py)
    if (g) {
      const room = this.state.project.room
      for (const type of ['door', 'window'] as const) {
        const o = room[type]
        const horizontal = o.wall === 'n' || o.wall === 's'
        const along = horizontal ? g.x : g.y
        const depth = o.wall === 'n' ? g.y : o.wall === 's' ? room.length - g.y : o.wall === 'w' ? g.x : room.width - g.x
        
        const reach = type === 'door' && this.rig.t > 0.5 && room.door.swing === 'in' ? o.width * 0.9 : touch ? 24 : 14
        if (Math.abs(along - o.offset) < o.width / 2 && depth < reach && depth > -40) return { type, height: 0 }
      }
    }
    return null
  }

  
  
  wallAt(px: number, py: number): { wall: Wall; offset: number; height: number | null } | null {
    const ray = this.aim(px, py)
    const { width, length } = this.state.project.room
    const w = width / 200
    const l = length / 200
    if (this.rig.t < 0.5) {
      let best: { wall: Wall; offset: number; height: number; d: number } | null = null
      for (const wall of ['n', 'e', 's', 'w'] as Wall[]) {
        const n = OUTWARD[wall]
        if (n.dot(ray.direction) < 0.05) continue
        const p = ray.intersectPlane(new Plane(n.clone(), -(n.x ? w : l)), new Vector3())
        if (!p || p.y < -0.3 || p.y > this.rig.ceiling + 0.4) continue
        const offset = (n.x ? p.z + l : p.x + w) * 100
        const len = n.x ? length : width
        if (offset < -30 || offset > len + 30) continue
        const d = p.distanceTo(ray.origin)
        if (!best || d < best.d) best = { wall, offset, height: p.y * 100, d }
      }
      return best
    }
    const g = this.ground(px, py)
    if (!g) return null
    const sides: [Wall, number, number][] = [
      ['n', Math.abs(g.y), g.x], ['s', Math.abs(length - g.y), g.x], ['w', Math.abs(g.x), g.y], ['e', Math.abs(width - g.x), g.y],
    ]
    sides.sort((a, b) => a[1] - b[1])
    return { wall: sides[0][0], offset: sides[0][2], height: null }
  }

  

  
  playIntro(done: () => void) {
    const token = ++this.introUntil
    const finish = () => token === this.introUntil && done()
    if (reduced.matches) {
      this.overlay.draw = 1
      finish()
      return
    }
    this.rig.go(true, true)
    this.room.rise.set(0)
    this.room.setCut('n', true)
    this.overlay.draw = 0
    this.room.revealFloor(0.95, 0.75)
    const order = [...this.items.values()].sort((a, b) => rank(a) - rank(b))
    order.forEach((v, i) => v.enter(2.35 + i * 0.16))
    this.tweens.push(
      new Tween(1.1, (t) => { this.overlay.draw = t }, undefined, 0.15),
      new Tween(0.01, () => {
        this.rig.az.set(-0.25)
        this.rig.az.to = 0.62
        this.rig.go(false, false, 1.7)
        this.room.rise.to = 1
      }, undefined, 1.35),
      new Tween(0.01, () => {}, finish, 2.6 + order.length * 0.16),
    )
    this.shadowsDirty = true
    this.invalidate()
  }

  

  
  async warm() {
    await this.renderer.compileAsync(this.scene, this.rig.camera).catch(() => {})
  }

  

  snapshot(layout: Layout, o: { plan: boolean; width: number; height: number; margin?: number; room?: Room; inside?: Eye }): HTMLCanvasElement {
    const saved = { items: this.items, root: this.itemsRoot, t: this.rig.t, w: this.rig.width, h: this.rig.height }
    const rig = this.rig
    const inset = Object.values(rig.inset).map((s) => s.x)
    const pose = [rig.zoom3.x, rig.zoom2.x, rig.pan3x.x, rig.pan3z.x, rig.pan2x.x, rig.pan2z.x]
    const springs = [rig.zoom3, rig.zoom2, rig.pan3x, rig.pan3z, rig.pan2x, rig.pan2z]
    const room = o.room ?? this.state.project.room
    const look = { az: rig.az.x, polar: rig.polar.x, ceiling: rig.ceiling, night: this.nightT.x, sun: this.sunDir.clone() }
    if (o.room) {
      rig.az.x = 0.62
      rig.polar.x = 0.98
      rig.ceiling = heightsOf(room).ceiling / 100
      this.nightT.x = 0
      sunThrough(room.window.wall, this.sunDir)
    }

    this.scene.remove(this.itemsRoot)
    this.itemsRoot = new Group()
    this.items = new Map()
    for (const item of layout.items) {
      const v = new ItemView(item, baseHeight(item, layout.items, heightsOf(room).ceiling))
      if (v.props) v.props.visible = this.state.props
      const top = v.props?.getObjectByName('tampo')
      if (top) top.visible = !this.covered(item, layout.items)
      this.items.set(item.id, v)
      this.itemsRoot.add(v.group, v.ground)
    }
    this.scene.add(this.itemsRoot)
    const restoreRoom = this.room.pretend(layout, room)

    rig.t = o.plan ? 1 : 0
    rig.width = o.width
    rig.height = o.height
    Object.values(rig.inset).forEach((s) => { s.x = 0 })
    springs.forEach((s, i) => { s.x = i < 2 ? 1 : 0 })
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(o.width, o.height, false)
    const w = this.room.w.x
    const l = this.room.l.x
    const { back } = rig.update(w, l, { margin: o.margin ?? (o.plan ? 0.3 : 0.16) })
    
    const lid = o.inside && this.indoors(o.inside, w, l, heightsOf(room).ceiling / 100)
    const restoreCuts = this.room.pretendCuts((wall) => o.plan || OUTWARD[wall].dot(back) > 0.04)
    this.hangs(true)
    for (const v of this.items.values()) v.apply(w, l)
    this.lights(rig.t)
    if (lid) {
      this.plane.visible = false
      this.renderer.setClearColor('#e3edf3', 1)
    }
    this.renderer.shadowMap.needsUpdate = true
    this.renderer.render(this.scene, rig.camera)
    if (lid) {
      this.plane.visible = true
      this.scene.remove(lid)
      lid.geometry.dispose()
      ;(lid.material as MeshStandardMaterial).dispose()
    }
    const out = document.createElement('canvas')
    out.width = o.width
    out.height = o.height
    out.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0)

    for (const v of this.items.values()) v.dispose()
    this.scene.remove(this.itemsRoot)
    this.itemsRoot = saved.root
    this.items = saved.items
    this.scene.add(this.itemsRoot)
    restoreCuts()
    restoreRoom()
    rig.az.x = look.az
    rig.polar.x = look.polar
    rig.ceiling = look.ceiling
    this.nightT.x = look.night
    this.sunDir.copy(look.sun)
    rig.t = saved.t
    rig.width = saved.w
    rig.height = saved.h
    Object.values(rig.inset).forEach((s, i) => { s.x = inset[i] })
    springs.forEach((s, i) => { s.x = pose[i] })
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(saved.w, saved.h)
    this.shadowsDirty = true
    this.render()
    return out
  }

  
  private indoors(eye: Eye, w: number, l: number, H: number) {
    const cam = this.rig.camera
    const { width, height } = this.rig
    cam.fov = eye.lens ?? LENS
    cam.near = 0.04
    cam.far = 40
    cam.up.set(0, 1, 0)
    cam.position.set(eye.x / 100 - w / 2, eye.h / 100, eye.y / 100 - l / 2)
    cam.lookAt(eye.at.x / 100 - w / 2, (eye.at.h ?? eye.h) / 100, eye.at.y / 100 - l / 2)
    
    cam.setViewOffset(width, height, 0, eye.at.h === undefined ? height * 0.17 : 0, width, height)
    cam.updateMatrixWorld()
    this.rig.back.set(0, 1, 0)
    const lid = new Mesh(new PlaneGeometry(w, l).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#f6f3ee', roughness: 1, emissive: '#f6f3ee', emissiveIntensity: 0.28 }))
    lid.position.y = H
    this.scene.add(lid)
    return lid
  }

  
  thumbnail(kindId: string, size = 264): string {
    const k = kindOf(kindId)
    const keep = { visible: [this.room.group.visible, this.itemsRoot.visible, this.plane.visible] }
    const view = new ItemView(makeItem(kindId), 0)
    if (view.props) view.props.visible = false
    const s = 1.24 / Math.max(Math.hypot(k.w, k.d) * 0.8, k.h * 1.05) * 100
    view.apply(0, 0)
    view.group.scale.setScalar(s)
    view.ground.scale.setScalar(s)
    const pivot = new Group()
    pivot.add(view.group, view.ground)
    pivot.position.y = k.flat ? 0 : (-k.h / 200) * s + 0.02
    this.scene.add(pivot)
    this.room.group.visible = this.itemsRoot.visible = this.plane.visible = false
    const rig = new Rig()
    const cam = rig.camera
    cam.fov = 22
    cam.aspect = 1
    cam.near = 0.5
    cam.far = 20
    const a = 0.6
    const p = k.flat ? 0.72 : 1.12
    cam.position.set(Math.sin(a) * Math.sin(p), Math.cos(p), Math.cos(a) * Math.sin(p)).multiplyScalar(4.5)
    cam.lookAt(0, 0, 0)
    cam.updateProjectionMatrix()
    const night = this.nightT.x
    this.nightT.x = 0
    this.lights(0)
    const r = this.renderer
    r.setPixelRatio(1)
    r.setSize(size, size, false)
    r.setClearColor(0x000000, 0)
    r.shadowMap.needsUpdate = true
    r.render(this.scene, cam)
    const c = document.createElement('canvas')
    c.width = c.height = size
    c.getContext('2d')!.drawImage(r.domElement, 0, 0)
    this.scene.remove(pivot)
    view.dispose()
    ;[this.room.group.visible, this.itemsRoot.visible, this.plane.visible] = keep.visible
    this.nightT.x = night
    r.setPixelRatio(this.dpr)
    r.setSize(this.rig.width, this.rig.height)
    this.shadowsDirty = true
    this.render()
    return c.toDataURL('image/png')
  }
}

const sunThrough = (wall: Wall, to: Vector3) => {
  const out = OUTWARD[wall]
  return to.set(out.x * 0.82 - out.z * 0.34, 0.62, out.z * 0.82 + out.x * 0.34).normalize()
}

const BULB: Record<string, [number, number, number]> = {
  'luminaria-piso': [1.36, 0, 7],
  'luminaria-mesa': [0.3, 0.1, 2.6],
  'ring-light': [0.48, 0, 2],
  'luminaria-arco': [1.6, 0.58, 6],
  pendente: [0.06, 0, 6],
  'trilho-spots': [0, 0, 5],
  arandela: [0.16, 0.06, 3],
  'luminaria-cogumelo': [0.24, 0, 2.2],
}

const RANK = ['Tapetes', 'Mesas', 'Estantes', 'Planejados', 'Armários', 'Cadeiras', 'Plantas', 'Iluminação', 'Clima', 'Eletrônicos', 'Quadros', 'Cortinas']
const rank = (v: ItemView) => RANK.indexOf(kindOf(v.item.kind).category)
