import * as T from 'three'
import { Kit, PI, label, paint, solid, basic, type Palette } from './craft'
import { clinic } from './equipment'
import { Trace, curtain } from './clinical'
import { furnish } from './infirmary'
import { random } from '../game/config'
import type { Hospital } from '../game/hospital'
import { beds, monitorX, platforms, wardRows, water, type Platform } from '../game/wardPlan'

function caseSheet() {
  const paper = solid(0xede1bf)
  paper.map = paint(256, 368, (c, w, h) => {
    c.fillStyle = '#ddcfb0'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#3c615b'
    c.fillRect(13, 18, 230, 44)
    c.fillStyle = '#efe9cc'
    c.font = 'bold 24px Microsoft YaHei'
    c.fillText('留观护理记录', 28, 50)
    c.fillStyle = '#716e5d'
    for (let i = 0; i < 15; i++) c.fillRect(12, 76 + i * 19, 232, 1)
    for (const x of [12, 52, 107, 244]) c.fillRect(x, 76, 1, 267)
    c.strokeStyle = '#333d4e'
    c.lineWidth = 2
    const rng = random(751)
    for (let j = 0; j < 9; j++) {
      c.beginPath()
      for (let i = 0; i < 130; i++) c.lineTo(109 + i, 86 + j * 19 + 3 * Math.sin(i * 0.42) + 5 * rng())
      c.stroke()
    }
    c.strokeStyle = '#932d18'
    c.lineWidth = 5
    c.beginPath()
    c.arc(185, 283, 34, 0, 2 * PI)
    c.stroke()
  })
  return paper
}

export class Observation {
  chart = new Trace('04')
  sheets = caseSheet()
  blinds: T.Group[] = []
  drawers = solid(0x374e4c, 0.71, 0.38)
  constructor(
    private scene: T.Scene,
    private m: Palette,
    private props: T.Object3D[],
  ) {
    const k = new Kit(),
      rng = random(2134),
      dark = solid(0x233031, 0.46, 0.36),
      stripe = solid(0x997c49, 0.73)
    this.drawers.map = m.door.map
    this.drawers.userData.span = 1.6
    const glass = solid(0x4c726b, 0.19, 0.3)
    glass.transparent = true
    glass.opacity = 0.43
    glass.depthWrite = false
    glass.roughnessMap = m.old.roughnessMap
    // Ribbed observation glass breaks up long sight lines. All partitions and
    // freestanding equipment use matching collision bounds from wardPlan.
    for (const s of [-1, 1]) {
      for (const z of [5, -5]) {
        const x = s * 4.98
        k.box(m.tile, x, 0.75, z, 2.92, 1.5, 0.25)
        k.box(dark, x, 1.52, z, 3.08, 0.12, 0.32)
        k.box(glass, x, 2.435, z, 2.87, 1.77, 0.036)
        k.box(m.wall, x, 4.28, z, 3.03, 1.8, 0.358)
        k.box(m.bar, x, 3.36, z, 3.17, 0.123, 0.35)
        k.box(m.iron, s * 6.459, 1.84, z, 0.104, 3.68, 0.279)
        for (let i = 0; i < 4; i++) k.rod(m.steel, s * (3.64 + i * 0.89), 2.44, z, 0.025, 1.8)
        for (let i = 0; i < (z * s > 0 ? 14 : 6); i++) {
          k.box(this.drawers, x, 3.21 - 0.088 * i, z + 0.064, 2.86, 0.026, 0.112, rng() * 0.013, 0, 0.59)
        }
        for (const side of [-1, 1]) {
          k.box(this.drawers, x, 1.029, z + side * 0.158, 3, 0.188, 0.074)
          k.box(stripe, x, 1.029, z + side * 0.198, 2.84, 0.021, 0.018)
          k.sign(m.grime, x, 1.13, z + side * 0.21, 2.8, 1.39, side > 0 ? 0 : PI)
        }
        const hanging = curtain(
          scene,
          m,
          s * z > 0 ? 0.89 : 1.51,
          2.71,
          s < 0 ? 0x6d8276 : 0x869087,
          z + 23 * s,
        )
        hanging.position.set(s * (s * z > 0 ? 4.06 : 5.61), 3.23, z - 0.179)
        this.blinds.push(hanging)
        k.rod(m.steel, x, 3.34, z - 0.17, 0.02, 2.89, 'x')
      }
      for (const [j, z] of [15, 5, -5, -31].entries()) {
        const name = ['复 苏', '南 区', '北 区', '隔 离'][j]
        const sign = label(
          name,
          ['17 / RECOVERY', 'A / OBSERVATION', 'B / INTENSIVE', 'C / ISOLATION'][j],
          j === 3 ? '#662d25' : '#15332e',
          '#dfdcbd',
          380,
          488,
        )
        k.sign(sign, s * 3.3, 2.017, z + 0.399, 0.52, 0.704)
        for (const d of [-1, 1]) {
          k.box(m.door, s * 3.3, 1.097, z + d * 0.399, 0.665, 0.23, 0.037)
          k.sign(m.grime, s * 3.3, 0.531, z + d * 0.423, 0.66, 0.57, d > 0 ? 0 : PI)
        }
        k.box(m.black, s * 3.3, 2.52, z + 0.41, 0.45, 0.113, 0.072)
        k.box(j === 3 ? m.red : m.bulb, s * 3.3, 2.52, z + 0.454, 0.32, 0.042, 0.025)
      }
      for (let i = 0; i < 3; i++) {
        const z = wardRows[i]
        k.rod(m.iron, s * 6.41, 3.68, z, 0.039, 7.8, 'z')
        for (const j of [-1, 1]) k.rod(m.steel, s * 6.41, 4.386, z + j * 3.68, 0.018, 1.46)
        const shade = curtain(
          scene,
          m,
          i === 1 ? 1.27 : 1.69,
          2.83,
          [0x727e6b, 0x617b79, 0x6a635c][i],
          i + s * 11,
        )
        shade.position.set(s * 6.41, 3.57, z + (i === 1 ? -3.46 : 3.18))
        shade.rotation.y = PI / 2
        this.blinds.push(shade)
      }
      for (let i = 0; i < 2; i++) {
        const z = i === 0 ? 14.56 : -30.66
        if (i === 0)
          furnish(
            scene,
            props[clinic.seats],
            s * 10.71,
            0.04,
            z - 0.96,
            3.32,
            1.26,
            0.906,
            s * 0.19 + PI,
            0x99977e,
          )
        else
          furnish(scene, props[clinic.locker], s * 10.73, 0, z + 1.12, 1.25, 1.87, 0.873, -s * 0.23, 0x8f9074)
      }
      // Open instrument cupboards at the nurses' counter.
      const x = s * 2.675
      furnish(scene, props[clinic.stand], x, 0.017, 4.78, 1.064, 1.212, 0.704, -s * 0.17, 0xacb095)
      if (s < 0) {
        k.box(m.door, s * 2.01, 1.12, 4.464, 0.25, 0.36, 0.192)
        for (let i = 0; i < 9; i++) {
          k.box(
            i % 3 ? m.old : this.drawers,
            s * (2.11 + 0.056 * i),
            1.37,
            4.64,
            0.047,
            0.318 + rng() * 0.076,
            0.249,
            rng() * 0.051,
          )
          k.box(m.white, s * (2.11 + 0.056 * i), 1.4, 4.77, 0.033, 0.076, 0.007)
        }
        k.box(m.bar, 2.296 * s, 1.177, 4.64, 0.751, 0.062, 0.33)
        k.box(m.door, 2.079 * s, 0.69, 4.64, 0.428, 0.939, 0.34)
      } else {
        // A single examination lamp warms the abandoned night shift desk.
        const copper = solid(0x795235, 0.41, 0.53),
          glow = basic(0xffd39b)
        k.rod(m.black, 2.59, 1.25, 4.78, 0.164, 0.04, 'y', 28)
        k.pipe(copper, 0.017, [
          [2.59, 1.27, 4.78],
          [2.72, 1.73, 4.72],
          [2.7, 1.85, 4.7],
          [2.42, 1.91, 4.74],
          [2.25, 1.86, 4.84],
        ])
        copper.side = T.DoubleSide
        k.add(
          new T.CylinderGeometry(0.084, 0.221, 0.151, 32, 1, true),
          copper,
          2.24,
          1.79,
          4.85,
          0.145,
          0,
          -0.35,
        )
        k.add(new T.CylinderGeometry(0.193, 0.209, 0.012, 32), glow, 2.214, 1.721, 4.84, 0.145, 0, -0.35)
        k.pipe(m.black, 0.009, [
          [2.58, 1.26, 4.77],
          [2.31, 1.25, 4.59],
          [2.05, 1.19, 4.68],
          [1.97, 0.78, 4.68],
          [1.81, 0.62, 4.73],
        ])
        const lamp = new T.PointLight(0xffac62, 2.45, 4.4, 1.7)
        lamp.position.set(2.16, 1.625, 4.98)
        scene.add(lamp)
      }
      for (let i = 0; i < (s < 0 ? 7 : 2); i++) {
        k.flat(
          this.sheets,
          s * (0.975 + rng() * 0.31),
          4.58 + rng() * 0.759,
          0.208,
          0.29,
          rng() * 2,
          water + 0.018 + i * 0.002,
        )
      }
      for (let i = 0; i < (s < 0 ? 1 : 4); i++) {
        const x = s * (1.396 + 0.092 * i)
        k.rod(m.glass, x, 1.08, 5.39, 0.035, 0.134)
        k.rod(m.white, x, 1.082, 5.39, 0.0355, 0.062)
        k.rod(m.rust, x, 1.16, 5.39, 0.031, 0.027)
      }
      // Service trays, descending bundled conduits and a few torn ends.
      for (const h of [3.76, 3.84, 4.11]) k.rod(m.rust, s * (2.84 + h * 0.089), h, -8, 0.048, 53.4, 'z')
      for (let j = 0; j < 10; j++) {
        const z = rng() * 31 - 15
        const a = rng() * 1.12 + 0.56
        k.pipe(
          m.black,
          0.012,
          [
            [s * 3.18, 3.82, z],
            [s * 2.79, 3.68, z + 0.38],
            [s * 2.62, 3.59 - a, z + 0.57],
            [s * 2.8, 3.38 - a, z + 0.79],
            [s * 3.2, 3.76, z + 1.3],
          ],
          22,
        )
      }
    }
    // Paper rafts accumulate downstream of pillars. Skip the jump surfaces.
    for (const [sx, sz] of [
      [-2.65, 5.98],
      [2.28, 5.49],
      [2.7, -4.2],
      [-4.5, -7.61],
      [6.89, 1.51],
      [-1.3, 12.28],
      [1.54, -26.8],
    ]) {
      k.flat(m.grime, sx, sz, 2.3, 1.67, rng(), water + 0.014)
      for (let n = 0; n < 11; n++) {
        const x = sx + (rng() - 0.5) * 1.51,
          z = sz + rng() * 1.47
        if (platforms.some((p) => Math.abs(p.x - x) < p.w / 2 + 0.14 && Math.abs(p.z - z) < p.d / 2 + 0.14))
          continue
        if (n % 3 === 0) {
          k.rod(m.glass, x, water + 0.019, z, 0.038, 0.151, 'x')
          k.rod(m.rust, x + 0.084, water + 0.019, z, 0.023, 0.027, 'x')
          k.rod(m.white, x, water + 0.019, z, 0.0385, 0.083, 'x')
        } else k.flat(this.sheets, x, z, 0.202, 0.281, rng() * 6.28, water + 0.016 + n * 0.001)
      }
    }
    k.box(m.bar, 0, 3.78, 5, 5.83, 0.326, 1.1)
    k.box(this.drawers, 0, 3.67, 5, 5.91, 0.11, 1.18)
    for (const s of [-1, 1]) {
      k.rod(m.steel, s * 2.53, 4.5, 5, 0.02, 1.31)
      k.box(m.bulb, s * 1.145, 3.595, 5.21, 1.95, 0.04, 0.108)
      const cross = basic(0xffbd8c)
      k.box(cross, s * 1.687, 3.78, 5.56, 0.218, 0.056, 0.027)
      k.box(cross, s * 1.687, 3.78, 5.56, 0.056, 0.218, 0.027)
    }
    k.sign(
      label('护士工作站   /   NURSES', '#  01     02     03     04     05     06', '#153531', '#c7decd'),
      0,
      3.78,
      5.565,
      2.56,
      0.316,
    )
    k.done(scene)
  }
  bay(group: T.Group, p: Platform) {
    const { x, z, bed: n } = p,
      s = Math.sign(x),
      m = this.m,
      k = new Kit(),
      props = this.props
    const px = monitorX(x),
      yaw = -s * 0.96,
      sy = 1.52
    if (n === 4)
      k.sign(
        this.chart.mat,
        px + Math.sin(yaw) * 0.164 - Math.cos(yaw) * 0.046,
        sy + 0.202,
        z - 0.89 + Math.cos(yaw) * 0.164 + Math.sin(yaw) * 0.046,
        0.316,
        0.19,
        yaw,
      )
    if (n === 2 || n === 4 || n === 5) {
      k.box(m.steel, px, 0.992, z - 0.84, 0.324, 0.022, 0.254, 0, yaw)
      furnish(group, props[clinic.pump], px, 1.001, z - 0.84, 0.245, 0.318, 0.186, yaw + 0.41, 0xc0d0bb)
    }
    // A clamp behind the screen carries the IV pole. Keep metal clear
    // of the housing and leave the front of the monitor unobstructed.
    const mast = px + 0.303 * s,
      rear = z - 1.038
    k.box(m.bar, px + 0.22 * s, 1.451, z - 0.992, 0.252, 0.041, 0.094, 0, s * 0.34)
    k.rod(m.steel, mast, 1.482, rear, 0.046, 0.125, 'y', 20)
    k.rod(m.steel, mast, 2.159, rear, 0.019, 1.37, 'y', 16)
    k.rod(m.iron, mast, 2.082, rear, 0.026, 0.081)
    k.rod(m.steel, mast, 2.837, rear, 0.015, 0.42, 'x')
    k.ring(m.tray, mast + 0.16 * s, 2.786, rear, 0.047, 0.006)
    const bag = furnish(
      group,
      props[clinic.bag],
      mast + 0.16 * s,
      2.165,
      rear,
      0.171,
      0.614,
      0.098,
      yaw * 0.5,
      0xd2c9b4,
    )
    bag.rotation.z = (n - 3) * 0.041
    k.pipe(m.tray, 0.004, [
      [mast + 0.16 * s, 2.17, rear],
      [px + 0.49 * s, 1.82, z - 0.82],
      [px + 0.318 * s, 1.411, z - 0.62],
      [px + 0.041 * s, 1.16, z - 0.61],
      [px - 0.578 * s, 0.924, z - 0.25],
    ])
    if (n === 5 || n === 1) {
      furnish(
        group,
        props[clinic.locker],
        s * 11.266,
        0,
        z - 1.47,
        1.237,
        1.986,
        0.864,
        (-s * PI) / 2,
        0x909782,
      )
    }
    if (n === 3 || n === 6) {
      const cot = furnish(
        group,
        props[clinic.gurney],
        s * 11.186,
        0.13,
        z - 0.62,
        0.999,
        1.526,
        1.65,
        -s * 0.945,
        0x9b927c,
      )
      cot.rotation.z = s * 0.23
    }
    if (n === 4 || n === 2) {
      k.flat(this.sheets, x + s * 0.309, z + 0.53, 0.207, 0.31, 0.36, 0.902)
      for (let j = 0; j < 2; j++)
        k.pipe(m.black, 0.007, [
          [px, 1.16, z - 0.74],
          [px - s * 0.289, 0.882, z - 0.345],
          [x + s * 0.36, 0.93, z + 0.247],
          [x + s * 0.59, 0.962, z + 0.51],
          [x + s * 0.77, 0.619, z + 0.77 + j * 0.07],
        ])
    }
    k.done(group)
  }
  update(g: Hospital) {
    if (Math.hypot(g.x - beds[3].x, g.z - beds[3].z) < 9) this.chart.draw(g.age, 0, 0, true)
    this.blinds.forEach((obj, i) => {
      const gust = 1 + g.foe.danger * 1.8
      obj.rotation.x = g.settings.noFlash ? 0 : Math.sin(g.age * 1.46 + i * 2.4) * 0.014 * gust
    })
  }
}
