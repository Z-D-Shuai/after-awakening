import { compactAssets } from '../game/profile'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { B, obstacles, rows, random, smooth } from '../game/config'
import type { Prison } from '../game/prison'
import { Kit, V, PI, paint, solid, type Palette } from './craft'

import { equipment as assets, clinic } from './equipment'
import { Isolation } from './isolation'

export async function wardAssets() {
  const loader = new GLTFLoader()
  return Promise.all(assets.map(async (name) => (await loader.loadAsync(compactAssets + name + '.glb')).scene))
}

// Model clones share geometry and texture atlases. Whole bays are culled
// before the depth and beauty passes, including their small loose objects.
export class Ward {
  isolation: Isolation
  groups: T.Group[] = []
  lamps: T.MeshStandardMaterial[] = []
  practical = new T.PointLight(0xe1935b, 0, 4.16, 1.64)
  glints: T.Sprite[] = []
  shafts: T.Mesh[] = []
  trails: T.Group
  chamber = new T.Group()
  leaks: T.LineSegments
  drops: Float32Array
  constructor(scene: T.Scene, m: Palette, templates: Awaited<ReturnType<typeof wardAssets>>) {
    this.isolation = new Isolation(scene, m, templates)
    const rnd = random(8371)
    const places = new Kit(),
      stains = new Kit()
    scene.add(this.chamber, this.practical)
    function place(
      parent: T.Object3D,
      id: number,
      x: number,
      y: number,
      z: number,
      angle: number,
      size: number[],
      tint: number,
      roll = 0,
    ) {
      const copy = templates[id].clone()
      const box = new T.Box3().setFromObject(copy)
      const span = box.getSize(V()),
        center = box.getCenter(V())
      const holder = new T.Group()
      const scale = V(size[0] / span.x, size[1] / span.y, size[2] / span.z)
      copy.position.set(-center.x, -box.min.y, -center.z)
      holder.add(copy)
      holder.scale.copy(scale)
      holder.position.set(x, y, z)
      holder.rotation.set(0, angle, roll, 'YXZ')
      holder.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const mat = (o.material = o.material.clone() as T.MeshStandardMaterial)
        mat.color.multiply(new T.Color(tint))
        if (mat.emissiveMap) mat.emissiveIntensity = 1.4
        o.receiveShadow = true
        o.castShadow = !mat.transparent && id !== 2
      })
      parent.add(holder)
      return holder
    }
    const halo = paint(128, 256, (c, w, h) => {
      for (let y = 0; y < h; y++) {
        const u = y / h,
          a = (1 - u) ** 2
        const grad = c.createRadialGradient(w * 0.5, y, 0, w * 0.5, y, 12 + u * 52)
        grad.addColorStop(0, 'rgba(255,255,255,' + a + ')')
        grad.addColorStop(0.41, 'rgba(252,255,236,' + a * 0.54 + ')')
        grad.addColorStop(1, 'rgba(226,236,220,0)')
        c.fillStyle = grad
        c.fillRect(0, y, w, 1)
      }
    })
    const rubber = solid(0x151810, 0.91, 0.01)
    const webbing = solid(0x523c25, 0.8, 0.08)
    for (const [i, z] of rows.entries()) {
      const bay = new T.Group()
      bay.position.z = z
      this.isolation.dress(bay, i)
      scene.add(bay)
      this.groups.push(bay)
      const side = i % 2 ? 1 : -1
      const mount = place(bay, 2, side * 1.22, 1.93, 3.07, (-side * PI) / 2, [0.235, 0.39, 0.113], 0x917d63)
      mount.traverse((o) => {
        if (o instanceof T.Mesh && o.material.emissiveMap) {
          o.material.emissive.set(i === 1 || i === 4 ? 0xe94922 : 0xf3b574)
          this.lamps.push(o.material)
        }
      })
      const bulb = new T.Sprite(
        new T.SpriteMaterial({
          map: m.halo,
          color: i === 1 || i === 4 ? 0xff4a22 : 0xfeb469,
          transparent: true,
          blending: T.AdditiveBlending,
          opacity: 0.52,
          depthWrite: false,
        }),
      )
      bulb.position.set(side * 1.08, 2.13, 3.07)
      bulb.scale.set(1.21, 1.55, 1)
      this.glints.push(bulb)
      bay.add(bulb)
      const o = obstacles[i]
      if (i === 1 || i === 3) {
        place(bay, 3, o.x, 0, o.z - z, (-side * PI) / 2, [o.d, o.h - 0.01, o.w], 0x8a7564)
      }
      if (i !== 2) {
        place(
          bay,
          1,
          o.x,
          o.h + 0.008,
          o.z - z + 0.28,
          (side * PI) / 2 + 0.14,
          [0.318, 0.141, 0.214],
          i === 3 ? 0xae7a66 : 0xb7a989,
        )
      }
      if (i === 1 || i === 2 || i === 4) {
        const cx = -side * 2.24,
          cz = i === 2 ? 0.83 : -1.54
        place(bay, 0, cx, 0.008, cz, side * 1.17, [0.788, 1.059, 1.05], 0xb4a691)
        places.flat(m.shadow, cx, z + cz, 1.5, 1.6)
      }
      if (i === 2 || i === 4) {
        // Rusted restraints on eye bolts hanging in an empty berth.
        const anchor = side * 1.87
        for (let j = 0; j < 2; j++) {
          const zz = z + 0.79 + j * 0.38
          for (let n = 0; n < 18 - j * 5; n++)
            places.ring(m.rust, anchor, 3.13 - 0.068 * n, zz, 0.042, 0.008, ((n % 2) * PI) / 2)
          places.ring(webbing, anchor, 1.878 + 0.34 * j, zz, 0.085, 0.02, PI / 2)
        }
      }
      if (i === 0 || i === 3) {
        place(bay, 5, -side * 3.83, 0.004, 0.29, side * 1.48, [1.82, 1.77, 0.51], 0x796955)
      }
      const cone = new T.Mesh(
        new T.PlaneGeometry(3.15, 2.7),
        new T.MeshBasicMaterial({
          color: i % 3 ? 0xaccfd1 : 0xffd599,
          map: halo,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          opacity: 0.085,
          side: T.DoubleSide,
        }),
      )
      cone.position.set(i % 2 ? -0.14 : 0.22, 1.52, [5.34, 11.8, 19.48, 26.38, 33.63][i])
      scene.add(cone)
      this.shafts.push(cone)
    }
    // The discarded transfer bed and its tracks point to the torn restraint.
    place(this.chamber, 4, -2.18, 0.01, B + 4.63, -0.38, [1.01, 1.14, 2.24], 0x9b9078)
    const room = new Kit()
    place(this.chamber, clinic.light, -2.13, 2.25, B + 4.28, -0.47, [1.19, 1.54, 1.18], 0x928478)
    room.rod(m.iron, -2.13, 3.83, B + 4.28, 0.09, 0.25)
    room.rod(m.steel, -2.13, 2.56, B + 4.28, 0.38, 0.016, 'y', 32)
    room.rod(m.bulb, -2.13, 2.545, B + 4.28, 0.316, 0.012, 'y', 32)
    room.flat(m.shadow, -2.18, B + 4.63, 1.78, 2.8, -0.38)
    room.flat(m.blood[0], -2.22, B + 4.63, 0.93, 1.55, -0.38, 0.694)
    for (const dir of [-1, 1]) {
      place(this.chamber, 5, dir * 2.1, 0, B + 7.37, dir * 0.28, [1.88, 1.9, 0.65], 0x736554)
      for (let i = 0; i < 8; i++) {
        const x = dir * (1.16 + 0.118 * i)
        const len = 0.34 + 1.32 * rnd()
        room.rod(i % 3 ? m.rust : m.bar, x, 3.92 - len / 2, B + 4.81 + 0.22 * i, 0.014, len)
        room.ring(
          i % 2 ? webbing : m.rust,
          x,
          3.92 - len - 0.067,
          B + 4.81 + 0.22 * i,
          0.082,
          0.012,
          0.76 * i,
        )
      }
    }
    place(this.chamber, 0, 2.22, 0.012, B + 4.74, -2.42, [0.821, 1.136, 1.1], 0xb7a287)
    place(this.chamber, 6, 1.91, 1.054, B + 4.17, -2.24, [0.411, 0.367, 0.293], 0x857c61)
    room.box(m.bar, 1.91, 1.023, B + 4.17, 0.47, 0.052, 0.356, 0, -2.24)
    room.rod(m.iron, 1.91, 0.503, B + 4.17, 0.029, 1.026)
    for (const axis of ['x', 'z']) room.rod(m.iron, 1.91, 0.043, B + 4.17, 0.02, 0.462, axis)
    room.pipe(rubber, 0.017, [
      [1.88, 1.31, B + 4.31],
      [2.19, 0.74, B + 4.1],
      [1.98, 0.12, B + 3.79],
      [2.73, 0.025, B + 3.25],
    ])
    room.done(this.chamber)
    // Coiled cables, dropped patient files and cast shadows along the safe lane.
    for (const [i, z] of [3.05, 10.67, 16.95, 24.59, 29.31, 35.86].entries()) {
      const s = i % 2 ? -1 : 1
      const x = s * 0.91
      places.pipe(
        rubber,
        0.017,
        [
          [s * 1.39, 0.063, z - 0.84],
          [s * 0.85, 0.03, z - 0.67],
          [s * 0.62, 0.027, z],
          [x, 0.029, z + 0.31],
          [s * 1.21, 0.042, z + 0.094],
          [x, 0.047, z - 0.21],
          [s * 0.56, 0.026, z + 0.37],
          [s * 1.38, 0.053, z + 1.88],
        ],
        42,
      )
      for (let n = 0; n < 5; n++) {
        const zz = z - 0.26 + n * 0.34
        stains.flat(
          m.blood[0],
          x - 0.19 * s + rnd() * 0.31,
          zz,
          0.19 + 0.19 * rnd(),
          0.56 + rnd() * 0.41,
          0.1 * n,
          0.013,
        )
      }
      places.flat(m.shadow, s * 1.2, z, 1.23, 2.8, 0, 0.004)
    }
    places.done(scene)
    this.trails = stains.done(scene)
    const count = 27
    this.drops = new Float32Array(count * 6)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(this.drops, 3).setUsage(T.DynamicDrawUsage))
    for (let i = 0; i < count; i++) {
      const x = (i % 2 ? 1 : -1) * (0.98 + rnd() * 0.17)
      const z = [5.1, 18.92, 33.7][i % 3] + rnd() * 0.35
      this.drops[i * 6] = this.drops[i * 6 + 3] = x
      this.drops[i * 6 + 2] = this.drops[i * 6 + 5] = z
    }
    this.leaks = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ color: 0x9bb9bf, transparent: true, opacity: 0.24, depthWrite: false }),
    )
    this.leaks.frustumCulled = false
    scene.add(this.leaks)
  }
  update(g: Prison, menu: boolean, clock: number, cz: number) {
    this.chamber.visible = !menu && g.roomVisible && cz > B - 11
    this.trails.visible = !g.settings.lowBlood
    const chasing = g.stage === 'chase' || g.stage === 'trap'
    this.isolation.update(cz, clock, chasing, g.settings.noFlash)
    this.practical.intensity = 0
    for (const [i, bay] of this.groups.entries()) {
      const d = Math.abs(cz - rows[i])
      bay.visible = d < 22
      const shaft = this.shafts[i]
      shaft.visible = d < 16 && g.settings.quality > 0
      shaft.rotation.y = menu ? Math.PI : g.yaw
      const dark = chasing && cz < rows[i] + 1
      const flicker =
        !g.settings.noFlash && Math.sin(clock * 1.3 + i * 3.3) > 0.91
          ? Math.max(0.12, Math.sin(clock * 12))
          : 1
      this.lamps[i].emissiveIntensity = (dark ? 0.39 : 1.7) * flicker
      const spot = this.glints[i]
      spot.material.opacity = flicker * (dark ? 0.21 : 0.49)
      const dist = Math.abs(cz - rows[i] - 3.07)
      if (dist < 3.37) {
        this.practical.position.copy(spot.position).add(bay.position)
        this.practical.position.x *= 0.89
        this.practical.color.copy(spot.material.color)
        this.practical.intensity = 1.96 * (1 - smooth((dist - 1.39) / 1.98)) * flicker
      }
      ;(shaft.material as T.MeshBasicMaterial).opacity =
        (dark ? 0.04 : 0.114) * smooth((d - 0.34) / 1.9) * flicker
    }
    this.leaks.visible = g.settings.quality > 0
    for (let i = 0; i < this.drops.length; i += 6) {
      const phase = (clock * (0.67 + 0.1 * (i % 5)) + i * 0.892) % 1
      const y = 2.92 - 4.9 * phase * phase
      this.drops[i + 1] = Math.max(0, y)
      this.drops[i + 4] = Math.max(0, y - 0.092 * phase)
    }
    this.leaks.geometry.attributes.position.needsUpdate = true
  }
}
