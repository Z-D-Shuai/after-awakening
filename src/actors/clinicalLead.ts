import * as T from 'three'
import { V, PI, solid } from '../world/craft'

// A single indexed tube per lead. Reuse the ring buffers, transporting the
// tangent frame to avoid flipping the ribbed hose at a change in curvature.
export class Lead {
  mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  curve: T.CatmullRomCurve3
  n: number
  sides: number
  start = V()
  fixed = V()
  private dirty = true
  constructor(
    public hose: boolean,
    public side: number,
    dye: number,
    endpoint: T.Vector3,
  ) {
    this.n = hose ? 448 : 48
    this.sides = hose ? 12 : 7
    this.fixed.copy(endpoint)
    this.curve = new T.CatmullRomCurve3([V(), V(), V(), V(), V(), this.fixed])
    const geo = new T.BufferGeometry(),
      idx: number[] = []
    const count = (this.n + 1) * this.sides
    for (const a of ['position', 'normal'])
      geo.setAttribute(a, new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage))
    for (let i = 0; i < this.n; i++)
      for (let j = 0; j < this.sides; j++) {
        const a = i * this.sides + j,
          b = i * this.sides + ((j + 1) % this.sides)
        idx.push(a, b, a + this.sides, b, b + this.sides, a + this.sides)
      }
    geo.setIndex(idx)
    this.mesh = new T.Mesh(geo, solid(dye, hose ? 0.28 : 0.49, 0.064))
    this.mesh.frustumCulled = false
  }
  bend(from: T.Vector3, fall: number) {
    if (!this.dirty && this.start.distanceToSquared(from) < 1e-9) return
    this.start.copy(from)
    this.dirty = false
    const { curve, mesh, n, sides, fixed, side, hose } = this,
      p = curve.points
    p[0].copy(from)
    p[1].copy(from).add(V(side * 0.061, 0.019 - 0.08 * fall, -0.041))
    p[2].set(0.396 * side, 1.223 - 0.274 * fall, from.z - 0.055)
    p[3].set(0.648 * side, 0.941 - 0.235 * fall, from.z * 0.6 + fixed.z * 0.4 - 0.082)
    p[4].set(fixed.x - side * 0.094, fixed.y - 0.167, fixed.z + 0.041)
    const pos = mesh.geometry.attributes.position,
      norm = mesh.geometry.attributes.normal
    const tangent = V(),
      axis = V(0, 0, 1),
      cross = V(),
      v = V(),
      r = V(),
      tmp = V()
    for (let i = 0; i <= n; i++) {
      const u = i / n
      curve.getPoint(u, v)
      tangent
        .subVectors(curve.getPoint(Math.min(1, u + 0.001), tmp), curve.getPoint(Math.max(0, u - 0.001), r))
        .normalize()
      axis.addScaledVector(tangent, -axis.dot(tangent)).normalize()
      cross.crossVectors(tangent, axis)
      const rib = (i * PI) / 2,
        rad = hose ? 0.0098 + 0.0008 * Math.cos(rib) : 0.00255
      for (let j = 0; j < sides; j++) {
        const a = (2 * PI * j) / sides,
          k = i * sides + j
        r.copy(axis).multiplyScalar(Math.cos(a)).addScaledVector(cross, Math.sin(a))
        pos.setXYZ(k, v.x + r.x * rad, v.y + r.y * rad, v.z + r.z * rad)
        if (hose) r.addScaledVector(tangent, 0.53 * Math.sin(rib)).normalize()
        norm.setXYZ(k, r.x, r.y, r.z)
      }
    }
    pos.needsUpdate = norm.needsUpdate = true
  }
}
