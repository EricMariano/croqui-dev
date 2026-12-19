import { PerspectiveCamera, Vector3 } from 'three'
import { clamp01, ease, mix, Spring } from './anim'

export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

const FOV_3D = (30 * Math.PI) / 180

const FOV_PLAN = (2.4 * Math.PI) / 180
const TAU = Math.PI * 2

const near = (angle: number, ref: number) => angle - Math.round((angle - ref) / TAU) * TAU

export class Rig {
  camera = new PerspectiveCamera(30, 1, 0.1, 100)
  az = new Spring(0.62, 14)
  polar = new Spring(0.98, 14)
  zoom3 = new Spring(1, 14)
  zoom2 = new Spring(1, 14)
  pan3x = new Spring(0, 14)
  pan3z = new Spring(0, 14)
  pan2x = new Spring(0, 14)
  pan2z = new Spring(0, 14)
  inset = { top: new Spring(0, 9), right: new Spring(0, 9), bottom: new Spring(0, 9), left: new Spring(0, 9) }
  
  t = 0
  private goal = 0
  private from = 0
  private clock = 1
  private seconds = 0.95
  width = 1
  height = 1
  
  ceiling = 2.6
  private right = new Vector3()
  private up = new Vector3()
  
  back = new Vector3()

  get plan() {
    return this.goal === 1
  }
  get moving() {
    return this.clock < 1 || this.springs().some((s) => s.moving)
  }
  private springs() {
    return [this.az, this.polar, this.zoom3, this.zoom2, this.pan3x, this.pan3z, this.pan2x, this.pan2z, ...Object.values(this.inset)]
  }

  go(plan: boolean, instant = false, seconds = 0.95) {
    const goal = plan ? 1 : 0
    if (goal === this.goal && !instant) return
    this.goal = goal
    this.seconds = seconds
    if (instant) {
      this.t = goal
      this.clock = 1
    } else {
      this.from = this.t
      this.clock = 0
      const turn = near(this.az.x, 0) - this.az.x
      this.az.x += turn
      this.az.to += turn
    }
  }

  setInsets(i: Insets, instant = false) {
    for (const k of ['top', 'right', 'bottom', 'left'] as const) {
      if (instant) this.inset[k].set(i[k])
      else this.inset[k].to = i[k]
    }
  }

  recenter() {
    if (this.plan) {
      this.zoom2.to = 1
      this.pan2x.to = this.pan2z.to = 0
    } else {
      this.az.set(near(this.az.x, 0.62))
      this.az.to = 0.62
      this.polar.to = 0.98
      this.zoom3.to = 1
      this.pan3x.to = this.pan3z.to = 0
    }
  }

  step(dt: number) {
    let moving = false
    for (const s of this.springs()) moving = s.step(dt) || moving
    if (this.clock < 1) {
      this.clock = clamp01(this.clock + dt / this.seconds)
      this.t = mix(this.from, this.goal, ease(this.clock))
      moving = true
    }
    return moving
  }

  
  update(w: number, l: number, opts: { tall?: number; margin?: number } = {}) {
    const cam = this.camera
    const t = this.t
    const az = this.az.x * (1 - t)
    const pol = Math.max(0.0005, this.polar.x * (1 - t))
    const fov = Math.exp(mix(Math.log(FOV_3D), Math.log(FOV_PLAN), t))
    const { top, right, bottom, left } = this.inset
    const fw = Math.max(80, this.width - left.x - right.x)
    const fh = Math.max(80, this.height - top.x - bottom.x)
    const tan = Math.tan(fov / 2)
    const tx = (tan * fw) / this.height
    const ty = (tan * fh) / this.height

    const sp = Math.sin(pol)
    const cp = Math.cos(pol)
    this.back.set(Math.sin(az) * sp, cp, Math.cos(az) * sp)
    this.right.set(Math.cos(az), 0, -Math.sin(az))
    this.up.crossVectors(this.back, this.right)

    const m = opts.margin ?? mix(0.34, 0.54, t)
    const tall = opts.tall ?? mix(this.ceiling - 0.15, 0.1, t)
    const pts: Vector3[] = []
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pts.push(new Vector3(sx * (w / 2 + m), 0, sz * (l / 2 + m)))
        
        const facing = sx * Math.sin(az) + sz * Math.cos(az)
        if (facing < 0.9) pts.push(new Vector3(sx * (w / 2 + 0.12), tall, sz * (l / 2 + 0.12)))
      }
    }
    const range = (axis: Vector3) => {
      let lo = Infinity
      let hi = -Infinity
      for (const p of pts) {
        const v = p.dot(axis)
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
      return (lo + hi) / 2
    }
    const target = new Vector3().addScaledVector(this.right, range(this.right)).addScaledVector(this.up, range(this.up))
    let dist = 0
    for (const p of pts) {
      const d = p.clone().sub(target)
      const c = d.dot(this.back)
      dist = Math.max(dist, Math.abs(d.dot(this.right)) / tx + c, Math.abs(d.dot(this.up)) / ty + c)
    }
    dist *= 1.03 / mix(this.zoom3.x, this.zoom2.x, t)
    target.x += mix(this.pan3x.x, this.pan2x.x, t)
    target.z += mix(this.pan3z.x, this.pan2z.x, t)

    cam.fov = (fov * 180) / Math.PI
    cam.aspect = this.width / this.height
    cam.near = Math.max(0.1, dist - 13)
    cam.far = dist + 22
    cam.up.copy(this.up)
    cam.position.copy(target).addScaledVector(this.back, dist)
    cam.lookAt(target)
    const cx = left.x + fw / 2
    const cy = top.x + fh / 2
    cam.setViewOffset(this.width, this.height, this.width / 2 - cx, this.height / 2 - cy, this.width, this.height)
    cam.updateMatrixWorld()
    return { az, back: this.back }
  }

  
  scale() {
    const d = this.camera.position.length()
    return (2 * d * Math.tan(((this.camera.fov / 2) * Math.PI) / 180)) / this.height
  }

  orbit(dx: number, dy: number) {
    this.az.to -= dx * 0.0075
    this.polar.to = Math.max(0.25, Math.min(1.36, this.polar.to - dy * 0.006))
  }

  pan(dx: number, dy: number) {
    const k = this.scale()
    if (this.plan) {
      this.pan2x.to = lim(this.pan2x.to - dx * k)
      this.pan2z.to = lim(this.pan2z.to - dy * k)
    } else {
      const a = this.az.x
      const f = (dy * k) / Math.max(0.45, Math.cos(this.polar.x))
      this.pan3x.to = lim(this.pan3x.to - (dx * Math.cos(a) * k + f * Math.sin(a)))
      this.pan3z.to = lim(this.pan3z.to - (-dx * Math.sin(a) * k + f * Math.cos(a)))
    }
  }

  zoom(f: number) {
    const s = this.plan ? this.zoom2 : this.zoom3
    s.to = Math.max(0.6, Math.min(5, s.to * f))
  }
}

const lim = (v: number) => Math.max(-3.5, Math.min(3.5, v))
