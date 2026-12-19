import {
  BufferAttribute, BufferGeometry, CylinderGeometry, Euler, Group, LatheGeometry, Matrix4, Mesh, Quaternion, Vector2, Vector3, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Vec = [number, number, number]
export type Finish = Record<string, string>

export type Dim = { w: number; d: number; h: number }

export const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

export class Parts {
  private buckets = new Map<Material, BufferGeometry[]>()
  private n = 0

  add(geo: BufferGeometry, mat: Material, pos: Vec = [0, 0, 0], rot: Vec = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.applyMatrix4(new Matrix4().compose(new Vector3(...pos), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(1, 1, 1)))
    const list = this.buckets.get(mat) ?? []
    list.push(g)
    this.buckets.set(mat, list)
    return this
  }

  
  box(size: Vec, mat: Material, pos: Vec, o: { r?: number; seg?: number; rot?: Vec; grain?: 'x' | 'y' | 'z'; cloth?: boolean } = {}) {
    const [w, h, d] = size
    const r = Math.min(o.r ?? 0.004, w / 2.01, h / 2.01, d / 2.01)
    const g = new RoundedBoxGeometry(w, h, d, o.seg ?? 2, r)
    project(g, o.grain ?? (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z'), o.cloth ? [0.13, 0.13] : [0.6, 1.2], this.n++)
    return this.add(g, mat, pos, o.rot)
  }

  rod(r: number, h: number, mat: Material, pos: Vec, o: { rot?: Vec; top?: number; seg?: number } = {}) {
    return this.add(new CylinderGeometry(o.top ?? r, r, h, o.seg ?? 20), mat, pos, o.rot)
  }

  build(shadows = true) {
    const group = new Group()
    for (const [mat, list] of this.buckets) {
      const geo = mergeGeometries(list)
      list.forEach((g) => g.dispose())
      const mesh = new Mesh(geo, mat)
      mesh.castShadow = shadows
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

export const project = (g: BufferGeometry, along: 'x' | 'y' | 'z', scale: [number, number], seed: number) => {
  const pos = g.attributes.position
  const uv = new Float32Array(pos.count * 2)
  const du = (seed * 0.377) % 1
  const dv = (seed * 0.619) % 1
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  const axis = { x: 0, y: 1, z: 2 }[along]
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i)
    b.fromBufferAttribute(pos, i + 1).sub(a)
    c.fromBufferAttribute(pos, i + 2).sub(a)
    b.cross(c)
    const n = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)]
    const face = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2
    const rest = [0, 1, 2].filter((k) => k !== face)
    const v = rest.includes(axis) ? axis : rest[1]
    const u = rest.find((k) => k !== v)!
    for (let k = 0; k < 3; k++) {
      uv[(i + k) * 2] = pos.getComponent(i + k, u) / scale[0] + du
      uv[(i + k) * 2 + 1] = pos.getComponent(i + k, v) / scale[1] + dv
    }
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
}

export const lathe = (points: [number, number][], seg = 40, cloth = false) => {
  const g = new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), seg)
  if (cloth) {
    const uv = g.attributes.uv
    const r = Math.max(...points.map((p) => p[0]))
    const h = Math.max(...points.map((p) => p[1])) - Math.min(...points.map((p) => p[1]))
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round((2 * Math.PI * r) / 0.13), uv.getY(i) * ((h * 2) / 0.13))
  }
  return g
}

export const bend = (g: BufferGeometry, f: (v: Vector3) => void) => {
  const pos = g.attributes.position
  const v = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    f(v)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
}
