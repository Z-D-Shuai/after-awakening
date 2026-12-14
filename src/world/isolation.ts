import * as T from 'three'
import { Kit, basic, PI, solid, paint, type Palette } from './craft'
import { clinic } from './equipment'
import { curtain, Trace } from './clinical'
import { furnish } from './infirmary'
import { random, rows, smooth } from '../game/config'

// A stamped intake slip survives on the outside of selected cells.
function intake(id: number) {
  const sheet = solid(0xded3b9, 0.91, 0),
    rng = random(id * 329 + 121)
  sheet.map = paint(256, 348, (c, w, h) => {
    c.fillStyle = '#ded6b8'
    c.fillRect(0, 0, w, h)
    c.fillStyle = id === 3 || id === 8 ? '#7d3228' : '#294339'
    c.fillRect(9, 24, 238, 54)
    c.fillStyle = '#f5efd9'
    c.font = 'bold 30px Microsoft YaHei'
    c.fillText(
      ['入院登记', '留观', '隔离', '持续监护', '转入', '转出', '隔离', '留置', '停止转运', '转运'][id],
      21,
      62,
    )
    c.font = '24px monospace'
    c.fillText(String(id + 1).padStart(3, '0'), 186, 60)
    c.fillStyle = '#5e5b49'
    for (let i = 0; i < 8; i++) c.fillRect(12, 95 + i * 24, 232, 1)
    for (const x of [12, 68, 168, 244]) c.fillRect(x, 95, 1, 168)
    c.strokeStyle = '#34464d'
    c.lineWidth = 2
    for (let j = 0; j < 5; j++) {
      c.fillText('0' + (j + 1), 21, 115 + j * 24)
      c.beginPath()
      const n = 48 + rng() * 43
      for (let x = 0; x < n; x++) c.lineTo(73 + x, 109 + j * 24 + Math.sin(x * 0.63) * rng() * 8)
      c.stroke()
    }
    c.fillStyle = '#303433'
    for (let x = 15; x < 143; x += 3 + rng() * 6) c.fillRect(x, 292, 2 + rng() * 3, 34)
    c.strokeStyle = '#852a22'
    c.lineWidth = 5
    c.beginPath()
    c.arc(194, 258, 37, 0, 2 * PI)
    c.stroke()
    c.fillStyle = '#852a22'
    c.font = 'bold 24px Microsoft YaHei'
    c.fillText(id === 8 ? '注销' : '封存', 171, 266)
  })
  return sheet
}

export class Isolation {
  private trace = new Trace('04')
  private light = new T.PointLight(0x99cdc9, 0, 4.36, 1.72)
  private shades: T.Group[] = []
  private amber = basic(0xff9652)
  private cold = basic(0xb9ecdb)
  constructor(
    scene: T.Scene,
    private m: Palette,
    private props: T.Object3D[],
  ) {
    scene.add(this.light)
  }
  dress(group: T.Group, i: number) {
    const m = this.m,
      k = new Kit(),
      source = this.props
    // Signs are attached to the fixed bars beside each gate. Nothing crosses
    // a hinge, the walking line or the scripted infection approach.
    const s = [-1, 1, -1, 1, -1][i],
      id = i * 2 + Number(s > 0),
      z = i === 1 || i === 3 ? 1.34 : -1.29,
      yaw = (-s * PI) / 2
    const plate = new Kit()
    plate.box(m.old, 0, 0, 0, 0.373, 0.508, 0.022)
    plate.sign(intake(id), 0, -0.006, 0.014, 0.34, 0.467)
    plate.box(m.steel, 0, 0.201, 0.022, 0.139, 0.056, 0.016)
    plate.ring(m.bar, 0, 0.265, 0, 0.04, 0.009)
    const clip = plate.done(group)
    clip.position.set(s * 1.461, 1.459, z)
    clip.rotation.set(0, yaw, [0.05, -0.09, 0.12, -0.24, 0.31][i], 'YXZ')
    k.pipe(m.rust, 0.008, [
      [s * 1.47, 1.715, z],
      [s * 1.48, 1.921, z - 0.051],
      [s * 1.55, 2.316, z],
      [s * 1.62, 2.261, z],
    ])
    k.box(m.bar, 3.357 * s, 2.69, 0.07, 0.23, 0.091, 1.99)
    k.box(i === 2 || i === 4 ? this.amber : this.cold, 3.357 * s, 2.635, 0.07, 0.178, 0.025, 1.872)
    for (const d of [-1, 1]) k.rod(m.steel, s * 3.357, 2.947, 0.07 + d * 0.843, 0.011, 0.438)
    if (i === 0 || i === 2 || i === 3) {
      const x = 1.856 * s,
        at = i === 3 ? -1.741 : 1.53
      const fold = curtain(group, m, i === 0 ? 1.27 : 1.61, 2.218, i === 2 ? 0x846f59 : 0x6d8b81, 91 + i)
      fold.position.set(x, 2.652, at)
      fold.rotation.y = yaw
      this.shades.push(fold)
      k.rod(m.iron, x, 2.759, at, 0.021, 1.81, 'z')
      for (const j of [-1, 1]) k.rod(m.bar, x, 2.95, at + 0.69 * j, 0.015, 0.414)
    }
    if (i === 0) {
      furnish(group, source[clinic.seats], -3.368, 0, -0.61, 2.31, 1.04, 0.764, 1.42, 0xb0b49a)
      furnish(group, source[clinic.locker], -3.57, 0, 1.64, 0.996, 1.764, 0.684, 1.76, 0x91a093)
    } else if (i === 1 || i === 3) {
      const x = s * 2.37,
        zz = i === 1 ? -1.84 : 1.49
      furnish(group, source[clinic.stand], x, 0.016, zz, 0.85, 0.962, 0.678, yaw, 0x88947e)
      if (i === 1) {
        furnish(group, source[6], x, 0.987, zz, 0.588, 0.486, 0.37, yaw, 0x98b8ac)
        k.sign(this.trace.mat, x - s * 0.191, 1.225, zz - s * 0.056, 0.371, 0.222, yaw)
        k.pipe(m.black, 0.009, [
          [x, 1.24, zz + 0.13],
          [x - 0.23, 0.95, zz + 0.47],
          [x - 0.16, 0.44, zz + 0.61],
          [x + 0.17, 0.38, zz + 0.52],
          [x + 0.43, 0.79, zz + 0.45],
        ])
      } else furnish(group, source[1], x, 0.982, zz, 0.462, 0.242, 0.289, yaw - 0.45, 0xdab390)
      const h = x + 0.413 * s
      k.rod(m.tray, h, 1.19, zz, 0.021, 2.38)
      k.rod(m.steel, h, 2.358, zz, 0.014, 0.489, 'z')
      k.ring(m.tray, h, 2.31, zz + 0.16, 0.041, 0.005, yaw)
      furnish(group, source[clinic.bag], h, 1.772, zz + 0.16, 0.183, 0.518, 0.076, yaw - 0.2, 0xc6c2aa)
      k.pipe(m.tray, 0.005, [
        [h, 1.79, zz + 0.16],
        [h + 0.16, 1.491, zz + 0.42],
        [h + 0.19, 1.02, zz + 0.53],
        [h + 0.26, 0.531, zz + 0.64],
        [h + 0.21, 0.273, zz + 0.43],
      ])
      if (i === 1) furnish(group, source[clinic.gurney], 3.34, 0, 1.097, 0.928, 1.129, 1.966, 0.11, 0xaeaa90)
    } else if (i === 2) {
      furnish(group, source[clinic.locker], -3.37, 0, -1.596, 1.293, 1.831, 0.737, 1.317, 0xb3a18e)
    } else {
      const trolley = furnish(
        group,
        source[clinic.gurney],
        -3.67,
        0.392,
        -0.995,
        0.902,
        1.16,
        1.957,
        -0.17,
        0x976e57,
      )
      trolley.rotation.z = -1.12
      k.pipe(m.black, 0.016, [
        [-2.18, 3.15, -1.823],
        [-2.14, 2.41, -1.806],
        [-2.04, 1.91, -1.496],
        [-2.076, 1.42, -1.48],
        [-2.243, 1.12, -1.54],
      ])
    }
    k.done(group)
  }
  update(cz: number, t: number, chase: boolean, still: boolean) {
    let i = 0
    for (let j = 1; j < rows.length; j++) if (Math.abs(cz - rows[j]) < Math.abs(cz - rows[i])) i = j
    const d = Math.abs(cz - rows[i])
    this.light.position.set(i % 2 ? 3.31 : -3.31, 2.473, rows[i])
    this.light.color.set(i === 2 || i === 4 ? 0xff8a49 : 0x99d6d2)
    this.light.intensity = (chase ? 0.72 : 5.44) * (1 - smooth((d - 2.44) / 1.06))
    if (Math.abs(cz - rows[1]) < 10) this.trace.draw(t, chase ? 63 : 0, 0)
    this.shades.forEach(
      (g, i) => (g.rotation.x = still ? 0 : Math.sin(i * 3 + t * 1.63) * (chase ? 0.044 : 0.014)),
    )
  }
}
