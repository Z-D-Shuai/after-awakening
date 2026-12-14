import { compactAssets } from '../game/profile'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { V, Kit, solid, type Palette } from '../world/craft'
import { costume } from './surface'
import { hospitalClothing, restraints, wristTag } from './restraints'
import { clamp, mix } from '../game/config'

const sides = [-1, 1]
const quat = () => new T.Quaternion()
function align(up: T.Vector3, thumb: T.Vector3) {
  const y = up.normalize(),
    z = thumb.cross(y).normalize(),
    x = y.clone().cross(z)
  return quat().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
}
export async function castAssets(preview?: (model: T.Object3D) => void) {
  const loader = new GLTFLoader()
  const ids = ['Host', 'Patient', 'Warden', 'Orderly', 'Veil']
  // Request the flashlight encounter first. Keep the campaign's template order.
  const first = preview ? [0, 2, 3, 4][Math.floor(Math.random() * 4)] : 0
  const load = (id: string) => loader.loadAsync(compactAssets + id + '.glb').then((gltf) => gltf.scene)
  const early = load(ids[first]).then((model) => {
    preview?.(model)
    return model
  })
  return Promise.all(ids.map((id, i) => (i === first ? early : load(id))))
}
export type Motion = {
  run?: number
  walk?: number
  lean?: number
  reach?: number
  twist?: number
  head?: number
  tilt?: number
  attack?: number
  kick?: number
  curl?: number
  limp?: number
}
type Arm = { upper: T.Bone; lower: T.Bone; wrist: T.Bone; fingers: T.Bone[]; axes: T.Quaternion }
export class Body {
  node = new T.Group()
  mesh!: T.SkinnedMesh
  bones: Record<string, T.Bone> = {}
  arms: Arm[] = []
  base = 0
  constructor(
    template: T.Object3D,
    public m: Palette,
    public kind = 'host',
    tint = 0xffffff,
  ) {
    const copy = clone(template)
    this.node.add(copy)
    copy.traverse((obj) => {
      if (obj instanceof T.Bone) this.bones[obj.name.replaceAll('.', '')] = obj
      if (obj instanceof T.SkinnedMesh) {
        this.mesh = obj
        obj.frustumCulled = false
        obj.castShadow = kind !== 'patient'
        obj.receiveShadow = true
        costume(obj, m, tint, kind === 'patient')
      }
    })
    const b = this.bones
    this.base = b.root.position.y
    for (const s of sides) {
      const suffix = s === 1 ? 'L' : 'R'
      const fingers = Array.from(
        { length: 10 },
        (_, i) => b['finger' + (1 + (i >> 1)) + '-' + ((i % 2) + 1) + suffix],
      ).filter(Boolean)
      this.arms.push({
        upper: b['upperarm01' + suffix],
        lower: b['lowerarm01' + suffix],
        wrist: b['wrist' + suffix],
        fingers,
        axes:
          kind === 'patient'
            ? align(V(0.48 * s, -1.08, 1.27), V(-s * 0.68, 0.54, 0.67)).invert()
            : align(fingers[0].position.clone(), V(-s, 0.1, 0.47)).invert(),
      })
    }
    if (kind === 'warden') restraints(this.bones, m)
    if (kind === 'patient') {
      hospitalClothing(this.bones, m)
      wristTag(this.arms[1].lower, this.arms[1].wrist, m)
    }
  }
  variant(n: number) {
    const k = new Kit(),
      m = this.m
    if (this.kind !== 'veil' && n % 3 === 1) {
      const dye = solid(0x766750, 0.93, 0)
      dye.map = m.old.map
      const band = new T.CylinderGeometry(0.128, 0.117, 0.043, 24, 1, true)
      band.scale(1, 1, 1.19)
      k.add(band, dye, 0, 0.115, -0.012, 0, 0, -0.21)
      k.done(this.bones.head)
    } else if (n % 3 === 2) {
      const collar = new T.CylinderGeometry(0.091, 0.103, 0.05, 24, 1, true)
      k.add(collar, m.rust, 0, 0.003, 0.001, 0, 0, 0.07)
      k.ring(m.bar, 0, -0.019, 0.101, 0.024, 0.005, 0, 0.24)
      k.done(this.bones.neck01)
    }
  }
  // Solve a two-link chain in body space so the hand can remain pinned while the head moves.
  hand(index: number, target: T.Vector3, up: T.Vector3, thumb: T.Vector3, curl = 0.07) {
    const { upper, lower, wrist, fingers, axes } = this.arms[index],
      s = sides[index]
    const p = this.bones.spine02
    const parent = this.bones.spine05
    const rot = parent.quaternion.clone().multiply(p.quaternion)
    const shoulder = upper.position
      .clone()
      .applyQuaternion(rot)
      .add(p.position.clone().applyQuaternion(parent.quaternion))
      .add(parent.position)
      .add(this.bones.root.position)
    const A = lower.position.length(),
      B = wrist.position.length()
    const ray = target.clone().sub(shoulder)
    const d = clamp(ray.length(), Math.abs(A - B) + 0.006, A + B - 0.001)
    ray.normalize()
    const pole = V(s * 0.85, -1, -0.52)
    pole.addScaledVector(ray, -ray.dot(pole)).normalize()
    const u = (A * A - B * B + d * d) / (2 * d)
    const elbow = ray
      .clone()
      .multiplyScalar(u)
      .addScaledVector(pole, Math.sqrt(Math.max(0, A * A - u * u)))
    const rotA = quat().setFromUnitVectors(lower.position.clone().normalize(), elbow.clone().normalize())
    const axis = ray.multiplyScalar(d).sub(elbow).normalize()
    const rotB = quat().setFromUnitVectors(wrist.position.clone().normalize(), axis)
    const palm = align(up, thumb).multiply(axes)
    // Share pronation between forearm and wrist instead of pinching the joint.
    const twist = palm.clone().multiply(rotB.clone().invert())
    const angle = 2 * Math.atan2(axis.dot(V(twist.x, twist.y, twist.z)), twist.w)
    rotB.premultiply(quat().setFromAxisAngle(axis, Math.atan2(Math.sin(angle), Math.cos(angle)) * 0.57))
    upper.quaternion.copy(rot.invert()).multiply(rotA)
    lower.quaternion.copy(rotA.invert()).multiply(rotB)
    wrist.quaternion.copy(rotB.invert()).multiply(palm)
    if (this.kind !== 'patient') {
      fingers[0].rotation.set(0.17 * curl, 0, -s * curl * 0.57)
      return
    }
    fingers.forEach((b, j) => {
      const angle = curl * (j < 2 ? 0.42 : 1.06 + j * 0.019)
      b.rotation.set(0.36 * angle, -s * angle * 0.56, -s * angle * 0.82)
    })
  }
  pose(t: number, o: Motion = {}) {
    const b = this.bones,
      beast = this.kind === 'warden',
      player = this.kind === 'patient'
    const stride = o.run || 0,
      force = (o.walk || 0) * (this.kind === 'veil' ? 0.38 : 1),
      lean = o.lean || 0,
      reach = o.reach || 0
    const attack = o.attack || 0,
      limp = o.limp || 0
    const swing = Math.sin(stride) * force
    b.root.position.y = this.base - 0.034 * force * Math.cos(stride * 2) - 0.037 * lean - 0.045 * limp
    b.spine05.rotation.set(lean * 0.47 + 0.055 * force, 0.136 * swing, limp * 0.21)
    b.spine02.rotation.set(
      lean * 0.54 + 0.018 * Math.cos(t * 2.94) + 0.105 * force,
      -0.29 * swing + (o.twist || 0),
      0.06 * swing - 0.04 * lean,
    )
    b.neck01.rotation.set(-0.28 * lean + Math.sin(t * 3.7) * 0.027, Math.sin(t * 1.28) * 0.11, limp * 0.37)
    b.head.rotation.set(
      (o.tilt || 0) - 0.44 * lean + 0.025 * Math.sin(t * 5),
      (o.head || 0) + Math.cos(t * 2.1) * 0.11,
      0.074 * Math.sin(t * 1.9) + limp * 0.39,
    )
    b.jaw.rotation.x = 0.026 + 0.048 * lean + 0.122 * reach + 0.05 * Math.sin(t * 7.35)
    if (beast) {
      b.spine02.rotation.z += 0.09 + 0.034 * Math.sin(t * 3.89)
      b.spine05.rotation.y += -0.13 + 0.096 * attack
      b.neck01.rotation.x -= 0.12 + 0.18 * attack
      b.jaw.rotation.x += 0.15 * attack
    }
    for (const [i, s] of sides.entries()) {
      const suf = s === 1 ? 'L' : 'R',
        f = Math.cos(stride) * s * force
      const kick = (o.kick || 0) * (i === 1 ? 1 : 0.13)
      b['upperleg01' + suf].rotation.set(
        -0.62 * swing * s - 0.22 * force - 0.16 * lean - kick,
        0,
        -s * (this.kind === 'veil' ? 0.043 : 0.103 + limp * 0.21),
      )
      b['lowerleg01' + suf].rotation.x = 0.08 * lean + 0.19 * force + Math.max(f, 0) * 0.88 + kick * 0.42
      b['foot' + suf].rotation.x = -0.055 * lean - 0.29 * force + Math.min(0, f) * 0.35
      const r = reach * clamp(1 - s * 0.11)
      const y = beast ? 1.03 : player ? 1 : 1.015
      const hand = V(
        s * (beast ? 0.435 : player ? 0.231 : 0.263) + 0.049 * Math.sin(t * 3.2 + s) * lean,
        y + 0.21 * force + 0.048 * Math.sin(t * 3 + s),
        0.136 - 0.32 * s * swing + 0.61 * lean * 0.7 + 0.174 * force,
      )
      hand.lerp(
        V(s * (0.19 + Math.cos(t * 2.6) * 0.06), 1.43 + s * 0.096 + 0.084 * Math.sin(t * 5 + s), 0.786),
        r,
      )
      if (beast && i === 1) {
        hand.set(
          0.51 + 0.07 * attack,
          0.78 + 0.14 * force + 0.4 * attack + 0.09 * Math.sin(t * 3.58),
          0.48 - 0.34 * swing + 0.29 * attack,
        )
      }
      if (beast && i === 0)
        hand.set(
          -0.466 + 0.043 * attack,
          1.01 + 0.204 * attack + 0.051 * Math.sin(t * 7),
          0.494 + 0.083 * attack,
        )
      this.hand(
        i,
        hand,
        V(s * 0.24, mix(-1, 0.053, r), 0.53 + r),
        V(-s, 0.035, 0.81 - r),
        beast ? 0.78 : (o.curl ?? 0.39),
      )
    }
  }
}
