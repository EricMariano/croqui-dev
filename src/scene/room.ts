import {
  BoxGeometry, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  Plane, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector2, Vector3, type DirectionalLight,
} from 'three'
import { finish } from '../model/finishes'
import { doorZone, heightsOf } from '../model/rules'
import type { Room, Wall } from '../model/types'
import { clamp01, easeOut, Spring, Tween } from './anim'
import * as M from './materials'
import { FLOOR_TILE, plasterBump } from './textures'

export const WALL_T = 0.12
const SLAB = 0.06
const STUB = 0.09
const WALLS: Wall[] = ['n', 'e', 's', 'w']
export const OUTWARD: Record<Wall, Vector3> = {
  n: new Vector3(0, 0, -1), s: new Vector3(0, 0, 1), e: new Vector3(1, 0, 0), w: new Vector3(-1, 0, 0),
}

const wallGeometry = () => {
  const g = new BoxGeometry(1, 1, 1).translate(0.5, 0.5, -0.5)
  const idx = Array.from(g.index!.array)
  const paint = idx.splice(24, 6)
  g.setIndex([...idx, ...paint])
  g.clearGroups()
  g.addGroup(0, 30, 0)
  g.addGroup(30, 6, 1)
  return g
}

interface Piece {
  mesh: Mesh
  base?: Mesh
  proxy: Mesh
  
  drop: number
  y: number
}

interface WallView {
  group: Group
  cut: Spring
  pieces: Piece[]
}

export class RoomView {
  group = new Group()
  
  w: Spring
  l: Spring
  
  rise = new Spring(1, 5)
  doorOpen = new Spring(0, 6)
  zone = new Spring(0, 8)
  private walls: Record<Wall, WallView>
  private paint = new MeshStandardMaterial({ roughness: 0.94, bumpMap: plasterBump(), bumpScale: 0.06 })
  private trim = new MeshStandardMaterial({ color: '#f1ece5', roughness: 0.9 })
  private floorMesh: Mesh
  private floorTop: Mesh
  private oldFloor: Mesh | null = null
  private floorId = ''
  private edge: Mesh
  private door = new Group()
  private leaf = new Group()
  private win = new Group()
  private glass: Mesh
  private frames: Mesh[] = []
  private casing: Mesh[] = []
  private zoneMesh: Mesh
  private zoneMat = new MeshBasicMaterial({ color: '#27489c', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, toneMapped: false })
  private paintTo = new Color()
  private paintFrom = new Color()
  private tweens: Tween[] = []
  private room: Room
  private zoneKey = ''

  constructor(room: Room, key: DirectionalLight) {
    this.room = room
    this.w = new Spring(room.width / 100, 10)
    this.l = new Spring(room.length / 100, 10)
    const geo = wallGeometry()
    const ghost = new MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    const baseMat = M.plain('rodape', '#f4f0ea', 0.6)
    this.walls = Object.fromEntries(WALLS.map((wall) => {
      const group = new Group()
      group.userData.wall = wall
      const pieces = Array.from({ length: 6 }, (_, i): Piece => {
        const mesh = new Mesh(geo, [this.trim, this.paint])
        mesh.receiveShadow = true
        
        const proxy = new Mesh(new BoxGeometry(1, 1, 1).translate(0.5, 0.5, -0.5), ghost)
        proxy.castShadow = true
        onlyFor(proxy, key)
        group.add(mesh, proxy)
        const piece: Piece = { mesh, proxy, drop: 0, y: 0 }
        if (i < 4) {
          piece.base = new Mesh(new BoxGeometry(1, 0.075, 0.012).translate(0.5, 0.0375, 0.006), baseMat)
          piece.base.receiveShadow = true
          group.add(piece.base)
        }
        return piece
      })
      this.group.add(group)
      return [wall, { group, cut: new Spring(0, 7), pieces }]
    })) as unknown as Record<Wall, WallView>

    const ceiling = new Mesh(new BoxGeometry(1, 0.05, 1), ghost)
    ceiling.castShadow = true
    ceiling.name = 'teto'
    onlyFor(ceiling, key)
    this.group.add(ceiling)

    this.floorTop = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), M.floor('piso-carvalho'))
    this.floorTop.receiveShadow = true
    this.floorMesh = new Mesh(new BoxGeometry(1, 1, 1).translate(0, -0.5, 0), this.trim)
    this.group.add(this.floorMesh, this.floorTop)

    this.edge = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { size: { value: new Vector2(1, 1) }, k: { value: 1 } },
      vertexShader: 'varying vec2 p; uniform vec2 size; void main(){ p = position.xz * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 p; uniform vec2 size; uniform float k;
        void main(){ vec2 d = size * .5 - abs(p);
          float a = .30 * exp(-d.x / .09) + .30 * exp(-d.y / .09) + .12 * exp(-d.x / .45) + .12 * exp(-d.y / .45);
          gl_FragColor = vec4(.10, .06, .05, min(a, .6) * k); }`,
    }))
    this.edge.position.y = 0.003
    this.edge.renderOrder = 1
    this.group.add(this.edge)

    this.zoneMesh = new Mesh(new BufferGeometry(), this.zoneMat)
    this.zoneMesh.position.y = 0.016
    this.zoneMesh.renderOrder = 3
    this.group.add(this.zoneMesh)

    this.buildDoor()
    this.glass = this.buildWindow()
    this.layout()
  }

  wallObject(wall: Wall) {
    return this.walls[wall].group
  }
  openings(): { door: Object3D; window: Object3D } {
    return { door: this.door, window: this.win }
  }

  private buildDoor() {
    const wood = M.plain('folha', '#efe9e0', 0.55)
    const steel = M.metal('preto')
    const slab = new Mesh(new BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0), wood)
    slab.name = 'folha'
    slab.castShadow = slab.receiveShadow = true
    const groove = [0.33, 0.66].map((y) => {
      const g = new Mesh(new BoxGeometry(0.86, 0.006, 1.05).translate(0.5, 0, 0), M.plain('sulco', '#cfc6ba', 0.8))
      g.position.y = y
      slab.add(g)
      return g
    })
    void groove
    const knob = new Group()
    for (const s of [-1, 1]) {
      const k = new Mesh(new BoxGeometry(0.11, 0.018, 0.018), steel)
      k.position.set(-0.045, 0, s * 0.05)
      const n = new Mesh(new BoxGeometry(0.018, 0.018, 0.05), steel)
      n.position.z = s * 0.03
      knob.add(k, n)
    }
    knob.name = 'macaneta'
    this.leaf.add(slab, knob)
    this.door.add(this.leaf)
    this.casing = [0, 1, 2].map(() => {
      const m = new Mesh(new BoxGeometry(1, 1, 1), M.plain('batente', '#e4dcd0', 0.6))
      m.receiveShadow = true
      this.door.add(m)
      return m
    })
    this.door.userData.pick = 'door'
    this.group.add(this.door)
  }

  private buildWindow() {
    const frame = M.metal('preto')
    this.frames = Array.from({ length: 6 }, () => {
      const m = new Mesh(new BoxGeometry(1, 1, 1), frame)
      m.receiveShadow = true
      this.win.add(m)
      return m
    })
    this.frames[5].material = M.plain('peitoril', '#f6f2ec', 0.5)
    const glass = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({
      color: '#dfeaf2', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, side: DoubleSide,
    }))
    this.win.add(glass)
    this.win.userData.pick = 'window'
    this.group.add(this.win)
    return glass
  }

  setRoom(room: Room, instant = false) {
    this.room = room
    this.w.to = room.width / 100
    this.l.to = room.length / 100
    if (instant) {
      this.w.set(this.w.to)
      this.l.set(this.l.to)
    }
    this.layout()
  }

  setPaint(id: string, instant = false) {
    const c = new Color(finish('paint', id).swatch)
    if (c.equals(this.paintTo)) return
    this.paintFrom.copy(this.paint.color)
    this.paintTo.copy(c)
    if (instant) this.paint.color.copy(c)
    else this.tweens.push(new Tween(0.55, (t) => this.paint.color.lerpColors(this.paintFrom, this.paintTo, easeOut(t))))
  }

  
  setFloor(id: string, instant = false) {
    if (id === this.floorId) return
    const first = !this.floorId
    this.floorId = id
    const next = M.floor(id)
    if (instant || first) {
      this.floorTop.material = next
      return
    }
    this.sweepFloor(next, this.floorTop.material as MeshStandardMaterial)
  }

  
  revealFloor(seconds: number, delay: number) {
    this.floorTop.visible = false
    this.tweens.push(new Tween(0.01, () => this.sweepFloor(this.floorTop.material as MeshStandardMaterial, null, seconds), undefined, delay))
  }

  private sweepFloor(next: MeshStandardMaterial, prev: MeshStandardMaterial | null, seconds = 0.85) {
    if (this.oldFloor) {
      this.group.remove(this.oldFloor)
      this.oldFloor = null
    }
    const show = new Plane(new Vector3(-1, 0, 0.25).normalize(), -10)
    const hide = show.clone().negate()
    const fresh = next.clone()
    fresh.clippingPlanes = [show]
    this.floorTop.material = fresh
    this.floorTop.visible = true
    if (prev) {
      const old = prev.clone()
      old.clippingPlanes = [hide]
      this.oldFloor = new Mesh(this.floorTop.geometry, old)
      this.oldFloor.receiveShadow = true
      this.oldFloor.position.copy(this.floorTop.position)
      this.oldFloor.scale.copy(this.floorTop.scale)
      this.group.add(this.oldFloor)
    }
    const mine = this.oldFloor
    const reach = this.w.to / 2 + this.l.to / 8 + 0.2
    this.tweens.push(new Tween(seconds, (t) => {
      show.constant = -reach + 2 * reach * easeOut(t)
      hide.constant = -show.constant
    }, () => {
      if (this.floorTop.material === fresh) this.floorTop.material = next
      if (mine) {
        this.group.remove(mine)
        if (this.oldFloor === mine) this.oldFloor = null
      }
    }))
  }

  setCut(wall: Wall, cut: boolean) {
    this.walls[wall].cut.to = cut ? 1 : 0
  }
  snapCuts() {
    for (const w of WALLS) this.walls[w].cut.set(this.walls[w].cut.to)
  }

  step(dt: number): boolean {
    let moving = false
    for (const s of [this.w, this.l, this.rise, this.doorOpen, this.zone]) moving = s.step(dt) || moving
    for (const w of WALLS) moving = this.walls[w].cut.step(dt) || moving
    for (const t of this.tweens) t.step(dt)
    moving ||= this.tweens.length > 0
    this.tweens = this.tweens.filter((t) => !t.done)
    if (moving) this.layout()
    return moving
  }

  
  private layout() {
    const w = this.w.x
    const l = this.l.x
    const { door, window: win } = this.room
    const tall = heightsOf(this.room)
    const H = tall.ceiling / 100
    const frames: Record<Wall, [number, number, number, number]> = {
      n: [-w / 2, -l / 2, 0, w], s: [w / 2, l / 2, Math.PI, w],
      w: [-w / 2, l / 2, Math.PI / 2, l], e: [w / 2, -l / 2, -Math.PI / 2, l],
    }
    this.floorTop.scale.set(w, 1, l)
    const uv = this.floorTop.geometry.attributes.uv
    uv.setXY(0, 0, 0)
    uv.setXY(1, w / FLOOR_TILE, 0)
    uv.setXY(2, 0, -l / FLOOR_TILE)
    uv.setXY(3, w / FLOOR_TILE, -l / FLOOR_TILE)
    uv.needsUpdate = true
    this.oldFloor?.scale.copy(this.floorTop.scale)
    this.floorMesh.scale.set(w + WALL_T * 2, SLAB, l + WALL_T * 2)
    this.floorMesh.position.y = -0.012
    this.edge.scale.set(w, 1, l)
    
    const built = clamp01(this.rise.x * 1.4)
    this.floorMesh.visible = built > 0.02
    ;(this.edge.material as ShaderMaterial).uniforms.k.value = built
    ;((this.edge.material as ShaderMaterial).uniforms.size.value as Vector2).set(w, l)
    const ceiling = this.group.getObjectByName('teto')!
    ceiling.scale.set(w + 0.2, 1, l + 0.2)
    ceiling.position.y = H + 0.04

    WALLS.forEach((wall, n) => {
      const view = this.walls[wall]
      const [x, z, rot, len] = frames[wall]
      view.group.position.set(x, 0, z)
      view.group.rotation.y = rot
      const flipped = wall === 's' || wall === 'w'
      const along = (offset: number) => (flipped ? len - offset / 100 : offset / 100)
      const ext = wall === 'n' || wall === 's' ? WALL_T : 0
      const holes: { a: number; b: number; kind: 'door' | 'window' }[] = []
      if (door.wall === wall) holes.push({ a: along(door.offset) - door.width / 200, b: along(door.offset) + door.width / 200, kind: 'door' })
      if (win.wall === wall) holes.push({ a: along(win.offset) - win.width / 200, b: along(win.offset) + win.width / 200, kind: 'window' })
      holes.sort((p, q) => p.a - q.a)

      const solid: [number, number, number, number][] = []
      const heads: [number, number, number, number][] = []
      let at = -ext
      for (const h of holes) {
        if (h.a > at) solid.push([at, h.a, 0, H])
        if (h.kind === 'window') solid.push([h.a, h.b, 0, tall.sill / 100])
        heads.push([h.a, h.b, (h.kind === 'door' ? tall.door : tall.windowTop) / 100, H])
        at = Math.max(at, h.b)
      }
      solid.push([at, len + ext, 0, H])
      const up = clamp01(this.rise.x * 1.45 - n * 0.15)
      const cut = Math.max(view.cut.x, 0)
      view.pieces.forEach((p, i) => {
        
        const s = i < 4 ? solid[i] : heads[i - 4]
        const extra = i < 4 ? undefined : s
        const on = !!s && s[1] - s[0] > 0.001
        p.mesh.visible = p.proxy.visible = on
        if (p.base) p.base.visible = on
        if (!on) return
        const [a, b, y0, y1] = s
        const sunk = extra ? y1 + 0.02 : y1 - STUB
        const y = y0 - sunk * cut - (y1 + 0.05) * (1 - up)
        p.mesh.position.set(a, y, 0)
        p.mesh.scale.set(b - a, y1 - y0, WALL_T)
        p.mesh.visible = y1 - y0 + y > -0.05
        p.proxy.position.set(a, y0, 0)
        p.proxy.scale.set(b - a, y1 - y0, WALL_T)
        if (p.base) {
          p.base.position.set(Math.max(a, 0), y, 0)
          p.base.scale.x = Math.min(b, len) - Math.max(a, 0)
          p.base.visible = cut < 0.98 && up > 0.02
        }
      })
      
      const sink = (h: number) => -(h + 0.06) * Math.max(cut, 1 - up)
      if (door.wall === wall) {
        const c = along(door.offset)
        const dw = door.width / 100
        const dh = tall.door / 100
        view.group.updateMatrix()
        this.door.position.copy(new Vector3(c, 0, 0).applyMatrix4(view.group.matrix))
        this.door.position.y = sink(dh)
        this.door.rotation.y = rot
        this.door.visible = Math.max(cut, 1 - up) < 0.985
        const j = 0.035
        const set = (m: Mesh, x: number, y: number, sx: number, sy: number) => {
          m.position.set(x, y, -WALL_T / 2)
          m.scale.set(sx, sy, WALL_T + 0.024)
        }
        set(this.casing[0], -dw / 2 + j / 2, dh / 2, j, dh)
        set(this.casing[1], dw / 2 - j / 2, dh / 2, j, dh)
        set(this.casing[2], 0, dh - j / 2, dw, j)
        
        const left = (door.hinge === 'start') !== flipped
        const inward = door.swing === 'in'
        const leafW = dw - 2 * j - 0.006
        this.leaf.position.set(left ? -dw / 2 + j + 0.003 : dw / 2 - j - 0.003, 0.004, inward ? -0.02 : -WALL_T + 0.02)
        const angle = this.doorOpen.x * (Math.PI / 2) * (left ? -1 : 1) * (inward ? 1 : -1)
        this.leaf.rotation.y = (left ? 0 : Math.PI) + angle
        const slab = this.leaf.getObjectByName('folha')!
        slab.scale.set(leafW, dh - j - 0.008, 0.036)
        this.leaf.getObjectByName('macaneta')!.position.set(leafW - 0.06, 1.02, 0)
      }
      if (win.wall === wall) {
        const c = along(win.offset)
        const ww = win.width / 100
        const y0 = tall.sill / 100
        const hh = (tall.windowTop - tall.sill) / 100
        view.group.updateMatrix()
        this.win.position.copy(new Vector3(c, 0, 0).applyMatrix4(view.group.matrix))
        this.win.position.y = sink(tall.windowTop / 100)
        this.win.rotation.y = rot
        this.win.visible = Math.max(cut, 1 - up) < 0.985
        const t = 0.032
        const set = (m: Mesh, x: number, y: number, sx: number, sy: number, sz = 0.05, z = -WALL_T / 2) => {
          m.position.set(x, y, z)
          m.scale.set(sx, sy, sz)
        }
        set(this.frames[0], -ww / 2 + t / 2, y0 + hh / 2, t, hh)
        set(this.frames[1], ww / 2 - t / 2, y0 + hh / 2, t, hh)
        set(this.frames[2], 0, y0 + t / 2, ww, t)
        set(this.frames[3], 0, y0 + hh - t / 2, ww, t)
        set(this.frames[4], 0, y0 + hh / 2, t * 0.9, hh)
        set(this.frames[5], 0, y0 - 0.008, ww + 0.06, 0.022, WALL_T + 0.05, -WALL_T / 2 + 0.018)
        this.glass.position.set(0, y0 + hh / 2, -WALL_T / 2)
        this.glass.scale.set(ww - t, hh - t, 1)
      }
    })

    this.zoneMat.opacity = this.zone.x
    this.zoneMesh.visible = this.zone.x > 0.01
    const key = JSON.stringify([this.room.door, w, l])
    if (key !== this.zoneKey) {
      this.zoneKey = key
      const poly = doorZone({ ...this.room, width: w * 100, length: l * 100 })
      const shape = new Shape(poly.map((p) => new Vector2(p.x / 100 - w / 2, -(p.y / 100 - l / 2))))
      this.zoneMesh.geometry.dispose()
      this.zoneMesh.geometry = new ShapeGeometry(shape).rotateX(-Math.PI / 2)
    }
  }

  
  pretend(look: { floor: string; paint: string }, room: Room) {
    const mine = this.room
    const mat = this.floorTop.material
    const color = this.paint.color.clone()
    const size = [this.w.x, this.l.x, this.rise.x, this.zone.x, this.doorOpen.x]
    const old = this.oldFloor
    if (old) old.visible = false
    
    const shown = this.floorTop.visible
    this.floorTop.visible = true
    this.room = room
    this.floorTop.material = M.floor(look.floor)
    this.paint.color.set(finish('paint', look.paint).swatch)
    ;[this.w.x, this.l.x, this.rise.x, this.zone.x, this.doorOpen.x] = [room.width / 100, room.length / 100, 1, 0, 0]
    return () => {
      this.room = mine
      this.floorTop.visible = shown
      this.floorTop.material = mat
      this.paint.color.copy(color)
      if (old) old.visible = true
      ;[this.w.x, this.l.x, this.rise.x, this.zone.x, this.doorOpen.x] = size
      this.layout()
    }
  }
  pretendCuts(cut: (w: Wall) => boolean) {
    const was = WALLS.map((w) => this.walls[w].cut.x)
    for (const w of WALLS) this.walls[w].cut.x = cut(w) ? 1 : 0
    this.layout()
    return () => WALLS.forEach((w, i) => { this.walls[w].cut.x = was[i] })
  }

  
  bounce(k: number) {
    this.paint.emissive.copy(this.paint.color)
    this.paint.emissiveIntensity = k
  }

  setZoneColor(c: string) {
    this.zoneMat.color.set(c)
  }
}

const onlyFor = (mesh: Mesh, light: DirectionalLight) => {
  mesh.onBeforeShadow = (_r, _o, _c, shadowCamera) => {
    mesh.geometry.setDrawRange(0, shadowCamera === light.shadow.camera ? Infinity : 0)
  }
  mesh.onAfterShadow = () => mesh.geometry.setDrawRange(0, Infinity)
}
