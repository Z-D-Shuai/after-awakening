import * as T from 'three'
import { Trace, curtain } from './clinical'
import { clinic } from './equipment'
import { smooth } from '../game/config'
import type { Hospital } from '../game/hospital'
import { V, PI, Kit, solid, basic, paint, label, type Palette } from './craft'
import { startBed, type Platform } from '../game/wardPlan'
export function furnish(
  parent: T.Object3D,
  template: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  yaw = 0,
  tint = 0xbbc4ae,
) {
  const copy = template.clone()
  const box = new T.Box3().setFromObject(copy),
    span = box.getSize(V()),
    center = box.getCenter(V())
  const mount = new T.Group()
  copy.position.set(-center.x, -box.min.y, -center.z)
  mount.add(copy)
  mount.scale.set(w / span.x, h / span.y, d / span.z)
  mount.position.set(x, y, z)
  mount.rotation.y = yaw
  copy.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.material = o.material.clone()
      o.material.color.multiply(new T.Color(tint))
      o.receiveShadow = true
      o.castShadow = true
    }
  })
  parent.add(mount)
  return mount
}
export function tubeLight(k: Kit, m: Palette, x: number, y: number, z: number, lit: T.Material) {
  k.box(m.iron, x, y, z, 2.26, 0.115, 0.54)
  k.box(m.tray, x, y - 0.055, z, 2.19, 0.046, 0.49)
  for (const side of [-1, 1]) {
    k.rod(lit, x, y - 0.103, z + side * 0.108, 0.033, 2.04, 'x')
    for (const s of [-1, 1]) k.box(m.bar, x + s * 1.034, y - 0.119, z + side * 0.108, 0.043, 0.094, 0.095)
  }
  for (let n = -5; n <= 5; n++) k.rod(m.steel, x + n * 0.2, y - 0.151, z, 0.005, 0.501, 'z')
}
export function cot(parent: T.Object3D, m: Palette, model: T.Object3D, p: Platform) {
  const { x, h, z, w, d } = p
  const k = new Kit()
  const bed = furnish(parent, model, x, 0.004, z, w, h * 0.956, d, PI, 0x897f61)
  const fabric = solid(0xd7daca, 0.86, 0.01)
  fabric.color.set(0x78867c)
  fabric.map = m.block.map
  fabric.bumpMap = m.old.roughnessMap
  fabric.bumpScale = 0.026
  k.box(fabric, x, h - 0.066, z, w * 0.914, 0.13, d * 0.896)
  k.box(m.old, x, h - 0.127, z, w * 0.912, 0.041, d * 0.852)
  k.flat(m.grime, x, z + 0.07, w * 0.88, d * 0.77, 0.04, h + 0.002)
  if (p.bed) {
    const sheet = solid(0xb4c4b7, 0.94, 0.02)
    sheet.bumpMap = m.old.roughnessMap
    sheet.bumpScale = 0.021
    const cushion = new T.SphereGeometry(1, 32, 16).scale(0.487, 0.091, 0.267)
    k.add(cushion, sheet, x + 0.044, h + 0.039, z - 0.741, 0, 0.094)
    k.box(m.tray, x, h - 0.088, z + 1.119, w * 0.93, 0.233, 0.063)
    k.box(m.glass, x, h - 0.014, z + 1.122, w * 0.84, 0.142, 0.088)
    k.flat(m.blood[2], x - 0.18, z - 0.732, 0.18, 0.215, 0.531, h + 0.129)
    k.flat(m.grime, x, z + 0.51, w * 0.76, 0.52, 0.07, h + 0.008)
  }
  k.flat(m.blood[0], x - 0.044, z + 0.155, 0.71, 0.78, 0.24, h + 0.003)
  k.done(parent)
  return bed
}
export function recoveryRoom(scene: T.Scene, m: Palette, props: T.Object3D[]) {
  const k = new Kit(),
    monitor = new Trace('017')
  const bed = new T.Group()
  scene.add(bed)
  // An emergency transfer stretcher left inside a sealed triage alcove.
  cot(bed, m, props[clinic.gurney], startBed)
  k.box(m.iron, 0, 3.41, 15.38, 4.46, 0.37, 0.23)
  k.sign(
    label('隔 离 转 运    /    017', '急诊抢救间     RESTRICTED', '#5b251a', '#ffdfaa'),
    0,
    3.41,
    15.511,
    2.18,
    0.334,
    PI,
  )
  k.box(m.wall, 0, 4.39, 15.38, 4.48, 1.62, 0.23)
  for (const s of [-1, 1]) {
    k.box(m.tile, s * 2.22, 2.53, 17.15, 0.16, 5.06, 3.57)
    k.box(m.iron, s * 2.17, 2.19, 15.37, 0.16, 4.38, 0.27)
    k.box(m.red, s * 1.95, 3.4, 15.523, 0.16, 0.08, 0.06)
  }
  // Overhead bridge, articulated lamp and a two-leaf privacy rail.
  furnish(bed, props[clinic.light], 0.16, 2.43, 16.94, 1.12, 1.51, 1.14, -0.53, 0xbcc2ae)
  k.rod(m.steel, 0.16, 4.51, 16.94, 0.09, 1.22)
  k.rod(m.tray, 0.16, 2.74, 16.94, 0.365, 0.022, 'y', 48)
  k.rod(m.fluor, 0.16, 2.72, 16.94, 0.294, 0.009, 'y', 48)
  k.rod(m.steel, 0, 3.298, 15.39, 0.024, 4.36, 'x')
  const screens: T.Group[] = []
  for (const s of [-1, 1]) {
    const drape = curtain(bed, m, 2.16, 2.71, 0x5f8983, s + 85)
    screens.push(drape)
    drape.position.set(1.1 * s, 3.19, 15.39)
    k.rod(m.steel, s * 2.12, 4.17, 15.39, 0.015, 1.77)
    for (let j = 0; j < 4; j++) {
      k.pipe(j % 2 ? m.black : m.steel, 0.011, [
        [s * (1.397 + 0.06 * j), 1.41, 16.96],
        [s * (1.55 + 0.052 * j), 2.45, 16.87],
        [s * (1.43 + 0.08 * j), 3.51, 16.65],
        [s * 1.24, 4.31, 17.07],
        [s * 0.37, 4.38, 17.03],
      ])
    }
    const yaw = -s * 0.776
    furnish(bed, props[6], s * 1.054, 1.423, 16.98, 0.522, 0.443, 0.308, yaw, 0xcecab5)
    furnish(bed, props[3], s * 1.106, 0.035, 16.96, 1.04, 1.31, 0.642, -s * 1.11, 0x888775)
    k.box(m.bar, s * 1.068, 1.397, 16.98, 0.718, 0.043, 0.632)
    k.sign(
      monitor.mat,
      s * 1.054 + Math.sin(yaw) * 0.157 - Math.cos(yaw) * 0.05,
      1.647,
      16.98 + Math.cos(yaw) * 0.157 + Math.sin(yaw) * 0.05,
      0.343,
      0.203,
      yaw,
    )
    const px = 0.779 * s,
      pz = 16.61
    k.rod(m.steel, px, 1.383, pz, 0.018, 2.72)
    k.rod(m.tray, px, 2.73, pz, 0.01, 0.537, 'z')
    for (const [j, z] of [16.411, 16.808].entries()) {
      k.ring(m.steel, px, 2.7, z, 0.038, 0.005)
      furnish(bed, props[clinic.bag], px, 2.127, z, 0.158, 0.568, 0.094, -s * 0.86 + j * 0.47, 0xd8dac3)
      k.pipe(
        m.tray,
        0.0034,
        [
          [px, 2.146, z],
          [px - s * 0.029, 1.92, z],
          [px - s * 0.088, 1.524, 16.82],
          [px - s * 0.08, 1.312, 16.98],
          [px, 1.373, 17.258],
        ],
        32,
      )
    }
    k.pipe(m.black, 0.008, [
      [px, 1.534, pz],
      [s * 0.756, 1.16, 16.82],
      [s * 0.766, 1.188, 17.09],
      [s * 0.79, 1.38, 17.28],
    ])
    furnish(
      bed,
      props[clinic.pump],
      px - s * 0.052,
      1.486,
      pz + 0.08,
      0.251,
      0.32,
      0.186,
      -s * 0.745,
      0xbabfab,
    )
    k.rod(m.steel, px, 1.67, pz, 0.031, 0.164)
    furnish(bed, props[5], s * 2.14, 0.06, 17, 3.44, 2.72, 0.54, -s * 1.59, 0x6b8184)
    k.rod(m.iron, s * 2.15, 3.41, 17, 0.033, 4, 'z')
    k.box(m.wall, s * 2.16, 1.28, 18.84, 4.2, 2.56, 0.16)
  }
  k.box(m.tile, 0, 2.5, 19, 26, 5, 0.16)
  k.sign(label('转 运 抢 救', 'ISOLATION   /   17'), 0, 2.67, 18.88, 2, 0.65, PI)
  k.done(bed)
  const lamp = new T.PointLight(0xefffdc, 3.1, 3.39, 1.8)
  lamp.position.set(0.05, 2.4, 16.913)
  const orange = new T.PointLight(0xff723e, 2.63, 4.8, 1.7)
  orange.position.set(-1.25, 1.58, 15.97)
  scene.add(lamp, orange)
  return (g: Hospital) => {
    bed.visible = g.z > 1
    const free = g.stage === 'infusion' ? 0 : g.stage === 'rise' ? smooth((g.time - 0.137) / 1.78) : 1
    if (bed.visible && g.z > 11) monitor.draw(g.age, g.data.removed, g.lastPulse)
    screens.forEach((o, i) => {
      o.position.x = (i ? 1 : -1) * (1.104 + free * 0.638)
      o.scale.x = 1 - free * 0.714
      o.rotation.x =
        (g.settings.noFlash ? 0 : 0.018 * Math.sin(g.age * 1.41 + i)) + 0.075 * Math.sin(PI * free)
    })
    orange.intensity = (g.settings.noFlash ? 2.1 : 4.75 + 0.39 * Math.sin(g.age * 1.94)) * (1 - free * 0.8)
    lamp.intensity = 1.45 - free * 0.55
  }
}
