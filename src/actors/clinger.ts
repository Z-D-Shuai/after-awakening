import * as T from 'three'
import { Body } from './body'
import { Kit, V, paint, solid, type Palette } from '../world/craft'
import { glyphs, shoulder } from '../game/mirrorPlan'
import { PI } from '../world/craft'
import type { Mirror } from '../game/mirror'
import { clamp, mix, smooth } from '../game/config'
import { panes, survey } from '../game/mirrorPlan'

export const reflectionLayer = 1

export function signInk(index: number) {
  return paint(256, 256, (c) => {
    c.scale(2.56, 2.56)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    const path = new Path2D(glyphs[index][1])
    c.strokeStyle = '#210f09'
    c.lineWidth = 14
    c.stroke(path)
    c.strokeStyle = '#fff6cf'
    c.lineWidth = 8
    c.stroke(path)
  })
}

// The first person patient GLB ends at the collar. Mount overlapping cut
// strips on the skull bone, hiding them only from the player's own camera.
function gauze(body: Body, m: Palette) {
  const k = new Kit(),
    cloth = solid(0xb9a887, 0.98, 0),
    band = solid(0x645043, 0.94, 0)
  for (const mat of [band, cloth]) {
    mat.bumpMap = m.old.roughnessMap
    mat.bumpScale = 0.0028
    mat.map = m.old.map
    mat.color.multiplyScalar(2.3)
  }
  k.rod(band, 0, -0.095, 0, 0.069, 0.18, 'y', 24)
  const rings = [
    [-0.073, 0.042, 0.05, 0.038],
    [-0.058, 0.074, 0.091, 0.027],
    [-0.012, 0.087, 0.115, 0.017],
    [0.016, 0.091, 0.122, 0.011],
    [0.049, 0.095, 0.117, 0.007],
    [0.078, 0.101, 0.116, 0],
    [0.113, 0.096, 0.112, -0.004],
    [0.143, 0.085, 0.102, -0.005],
    [0.165, 0.059, 0.071, -0.009],
    [0.178, 0.015, 0.024, -0.01],
    [0.179, 0, 0, 0],
  ]
  for (let i = 1; i < rings.length; i++) {
    const [ay, ar, az, ao] = rings[i - 1],
      [by, br, bz, bo] = rings[i]
    const strip = new T.CylinderGeometry(1, 1, 1, 42, 5, true),
      p = strip.attributes.position
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        z = p.getZ(j),
        u = p.getY(j) + 0.5
      const f = 0.002 * Math.cos(u * 12 + x * 3) + 0.003 * u,
        fold = (q: number) => 0.009 * Math.sin(q * 2.73) * x + 0.004 * Math.sin(x * 5 + q)
      const nose = Math.pow(Math.max(0, z), 32) * (i === 4 ? 0.028 : i === 3 ? 0.017 : 0)
      p.setXYZ(
        j,
        x * (ar + (br - ar) * u + f),
        ay + (by - ay) * u + (u - 0.5) * 0.014 + fold(i - 1) * (1 - u) + fold(i) * u,
        ao + (bo - ao) * u + z * (az + (bz - az) * u + f) + nose,
      )
    }
    strip.computeVertexNormals()
    k.add(strip, i === 5 ? band : cloth, 0, 0, 0)
  }
  k.pipe(band, 0.004, [
    [0.065, 0.063, 0.097],
    [0.073, 0.013, 0.102],
    [0.061, -0.03, 0.092],
    [0.059, -0.089, 0.111],
    [0.081, -0.154, 0.116],
  ])
  const head = k.done(body.bones.head)
  head.traverse((o) => o.layers.set(reflectionLayer))
}

export class Pair {
  patient: Body
  other: Body
  runes = glyphs.map((_, i) => signInk(i))
  ink = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: this.runes[0] })
  mark = new T.Mesh(new T.PlaneGeometry(0.142, 0.142), this.ink)
  trace = new T.Mesh(
    new T.PlaneGeometry(0.285, 0.285),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: this.runes[0] }),
  )
  constructor(scene: T.Scene, m: Palette, people: T.Object3D[]) {
    this.patient = new Body(people[1], m, 'patient')
    this.patient.node.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.castShadow = true
    })
    gauze(this.patient, m)
    const a = (this.other = new Body(people[0], m, 'clinger', 0x99a99a))
    const b = a.bones
    b.head.scale.set(1.35, 1.18, 1.22)
    b.neck01.position.y += 0.064
    for (const s of ['L', 'R']) {
      b['lowerarm01' + s].position.multiplyScalar(1.25)
      b['wrist' + s].position.multiplyScalar(1.31)
    }
    this.mark.position.set(0, 0.139, 0.141)
    this.mark.rotation.x = -0.15
    b.head.add(this.mark)
    a.node.traverse((o) => o.layers.set(reflectionLayer))
    scene.add(this.patient.node, a.node, this.trace)
  }
  update(g: Mirror) {
    const a = this.other,
      p = this.patient,
      t = g.time,
      s = g.stage,
      mark = g.symbol
    this.attach(g.x, g.z, g.yaw, g.age, g.running, g.stride, g.pitch, g.y)
    this.mark.visible = mark >= 0 && !!(g.observed & 1)
    this.trace.visible = mark >= 0
    if (mark >= 0) {
      this.ink.map = this.trace.material.map = this.runes[mark]
      this.ink.opacity = smooth((g.stable - 0.38) / 0.19)
      const trueMark = g.observed === 3
      this.ink.color.set(trueMark ? 0xffbd46 : 0xc4dfea)
      this.trace.material.color.copy(this.ink.color)
      const wavering = g.settings.noFlash ? 0.56 : 0.48 + 0.17 * Math.sin(g.age * 4)
      this.trace.material.opacity = this.ink.opacity * (trueMark ? 1 : wavering)
      this.trace.scale.setScalar(trueMark ? 1.34 : 0.96)
      if (g.pane >= 0) {
        const plane = panes[g.pane],
          c = Math.cos(plane.yaw),
          r = Math.sin(plane.yaw)
        const offset = clamp(
          (g.x - plane.x) * c - (g.z - plane.z) * r + 0.12,
          0.165 - plane.half,
          plane.half - 0.165,
        )
        this.trace.position.set(plane.x + offset * c + 0.014 * r, 2.47, plane.z - offset * r + 0.014 * c)
        this.trace.rotation.y = plane.yaw
      } else {
        const at = survey(g).shadow
        this.trace.position.set(at.x, at.y, 0.018)
        this.trace.rotation.y = 0
      }
    }
    const direct = s === 'startle' || s === 'flight' || s === 'death' || (s === 'reject' && t > 0.68)
    a.node.visible = true
    a.node.traverse((o) => o.layers.set(direct ? 0 : reflectionLayer))
    if (s === 'release') {
      const sink = smooth((t - 1.28) / 2.06)
      a.node.position.y -= 2.36 * sink
      a.node.position.x += Math.sin(g.yaw) * sink
      a.node.position.z += Math.cos(g.yaw) * sink
      a.node.rotation.z = sink * 0.51
      a.bones.head.rotation.x -= 0.58 * smooth(t / 1.36)
      a.node.visible = sink < 1
      p.bones.head.rotation.x += 0.29 * Math.sin(PI * smooth((t - 2) / 2.63))
      p.bones.head.rotation.y += 0.36 * smooth((t - 4.36) / 0.67)
    }
    if (!direct) return
    const c = Math.cos(g.yaw),
      r = Math.sin(g.yaw)
    const front = (d: number) => {
      a.node.position.set(g.x - r * d, 0, g.z - c * d)
      a.node.rotation.set(0, g.yaw, 0)
    }
    if (s === 'startle') {
      const pull = smooth(t / 0.32)
      a.node.position.set(g.behind.x, 0.17 * (1 - pull), g.behind.z)
      a.node.rotation.set(0, Math.atan2(g.x - g.behind.x, g.z - g.behind.z), 0.19 * (1 - pull))
      a.pose(g.age, { lean: 0.39, reach: 0.77 * pull, tilt: -0.22 })
      if (!g.danger) {
        const withdraw = smooth((t - 0.58) / 0.46)
        a.node.position.y -= withdraw * 2.23
        a.bones.head.rotation.z += withdraw * 1.37
      }
    } else if (s === 'flight') {
      const pursue = smooth((t - 0.66) / 2.36)
      const dx = g.x - g.behind.x,
        dz = g.z - g.behind.z,
        len = Math.max(0.001, Math.hypot(dx, dz))
      const follow = clamp(pursue * (1 - 0.59 / len))
      a.node.position.set(g.behind.x + dx * follow, 0, g.behind.z + dz * follow)
      a.node.rotation.set(0, Math.atan2(dx, dz), 0)
      a.pose(g.age, { walk: smooth(t / 0.96), lean: 0.4, run: t * 13.2, tilt: -0.18, reach: pursue })
    } else {
      const close = s === 'death' ? 1 : smooth((t - 0.68) / 1.23)
      // A chase can end before the player has used any mirror.
      if (s === 'reject') {
        const pane = panes[g.focus]
        front(mix(Math.hypot(pane.x - g.x, pane.z - g.z) - 0.12, 0.57, close))
      } else front(0.57)
      a.pose(g.age, { lean: 0.3, tilt: -0.12, reach: 0.91 * close })
      a.bones.head.rotation.z = -0.42 + 0.36 * close
      a.bones.jaw.rotation.x = 0.23 + 0.39 * close
      a.node.position.y = g.height - 1.69
    }
  }
  attach(x: number, z: number, yaw: number, t: number, walk = 0, stride = 0, pitch = 0, y = 0) {
    const p = this.patient,
      a = this.other,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    p.node.position.set(x + s * 0.13, y, z + c * 0.13)
    p.node.rotation.y = yaw + PI
    p.pose(t, { walk, run: stride, tilt: -pitch * 0.6 })
    p.bones.head.rotation.y *= 0.22
    a.node.scale.set(0.77, 1.055, 0.89)
    a.node.position.set(
      x + c * shoulder.right + s * shoulder.back,
      y + 0.218 + 0.009 * Math.sin(2 * t),
      z - s * shoulder.right + c * shoulder.back,
    )
    a.node.rotation.set(0, PI + yaw + 0.13, 0)
    a.pose(t, { lean: 0.29, tilt: 0.13, head: -0.18 })
    a.bones.head.rotation.z = -0.22 + 0.09 * Math.sin(t * 1.14)
    a.bones.jaw.rotation.x += 0.21
    for (const [i, suf] of ['R', 'L'].entries()) {
      const side = i * 2 - 1
      a.bones['upperleg01' + suf].rotation.set(-1.32, 0.15 * side, 0.46 * side)
      a.bones['lowerleg01' + suf].rotation.x = 2.1
      a.hand(i, V(i ? 0.622 : 0.164, i ? 1.14 : 1.207, 0.44), V(0.15, -1, 0.61), V(-side, 0, 0.5), 0.76)
    }
  }
}
