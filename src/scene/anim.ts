
export class Spring {
  v = 0
  x: number
  to: number
  constructor(value: number, private freq = 9, private damp = 1, private eps = 0.0005) {
    this.x = value
    this.to = value
  }
  set(value: number) {
    this.x = this.to = value
    this.v = 0
  }
  get moving() {
    return this.x !== this.to || this.v !== 0
  }
  step(dt: number) {
    if (!this.moving) return false
    const n = Math.ceil(dt / 0.008)
    const h = dt / n
    for (let i = 0; i < n; i++) {
      this.v += (this.freq * this.freq * (this.to - this.x) - 2 * this.damp * this.freq * this.v) * h
      this.x += this.v * h
    }
    if (Math.abs(this.to - this.x) < this.eps && Math.abs(this.v) < this.eps * 10) this.set(this.to)
    return true
  }
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
export const easeOut = (t: number) => 1 - (1 - t) ** 3
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

export class Tween {
  t = 0
  done = false
  constructor(private seconds: number, private update: (t: number) => void, private end?: () => void, private delay = 0) {}
  step(dt: number) {
    if (this.done) return
    this.t += dt
    const p = clamp01((this.t - this.delay) / this.seconds)
    if (this.t >= this.delay) this.update(p)
    if (p >= 1) {
      this.done = true
      this.end?.()
    }
  }
}
