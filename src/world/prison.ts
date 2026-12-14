import * as T from 'three'
import { Kit, label, PI, V, solid, type Palette } from './craft'
import { B, rows, obstacles, random, smooth, clamp, mix, width } from '../game/config'
import { breach, gateAngle, type Prison } from '../game/prison'

const rand = random(19321)
const color = { cold: 0xbce6dc, warm: 0xe1c9a0, red: 0xd14938 }
type Fixture = { light: T.PointLight; glare: T.Sprite; base: number; z: number; power: number }
export class Block {
  doors: T.Group[][] = []
  screens: T.Group[][] = []
  cages: T.Group[] = []
  lights: Fixture[] = []
  fill = new T.PointLight(0xc3dedb, 1.05, 5.4, 1.6)
  key = new T.SpotLight(0xffefcb, 27, 9, 1.24, 0.8, 1.85)
  back = new T.SpotLight(0xe7c095, 0, 10, 0.72, 0.48, 1.5)
  dust: T.Points

  pool: T.Group

  constructor(
    public scene: T.Scene,
    public m: Palette,
    public sample = false,
  ) {
    scene.background = new T.Color(0x0d1616)
    scene.fog = new T.FogExp2(0x1c2a2c, 0.066)
    scene.add(
      new T.HemisphereLight(0xb9d3d1, 0xb68160, 0.52),
      this.fill,
      this.key,
      this.key.target,
      this.back,
      this.back.target,
    )
    this.key.shadow.mapSize.set(1024, 1024)
    this.key.shadow.bias = -0.00027
    this.key.shadow.normalBias = 0.012
    this.key.shadow.camera.near = 0.18
    this.key.castShadow = true
    this.door(0, 1)
    if (!sample) this.door(B, -1)
    this.spine()
    const count = sample ? 1 : 5
    for (let i = 0; i < count; i++) {
      this.bay(i, -1)
      this.bay(i, 1)
      this.cart(i)
    }
    this.room()
    const motes = new Float32Array(3000 * 3)
    for (let i = 0; i < motes.length; i += 3) {
      motes[i] = rand() * 4 - 2
      motes[i + 1] = rand() * 3.2
      motes[i + 2] = rand() * (B + 9) - 1
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(motes, 3))
    this.dust = new T.Points(
      g,
      new T.PointsMaterial({
        size: 0.0065,
        color: 0xffeacc,
        transparent: true,
        map: m.halo,
        opacity: 0.18,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(this.dust)
    const p = new Kit()
    for (let i = 0; i < 36; i++) {
      const z = rand() * 38 + 0.48
      p.flat(m.blood[0], (rand() - 0.5) * 2.56, z, 0.35 + rand() * 1.61, 0.39 + rand() * 2.9, rand() * 3)
      if (i % 2 === 0)
        p.sign(m.blood[1], (i % 4 ? 1 : -1) * 1.501, 0.56, z, 1.32, 1.1, i % 4 ? -PI / 2 : PI / 2)
    }
    for (const [x, z] of [
      [-0.89, 3],
      [0.9, 17.2],
      [-1, 31.52],
      [0.52, B - 0.45],
      [0, B + 3.5],
    ]) {
      p.flat(m.blood[0], x, z, 2.13, 2.74, 0.16)
    }
    this.pool = p.done(scene)
  }
  fixture(x: number, y: number, z: number, col: number, power: number, range: number, scale: number) {
    const light = new T.PointLight(col, power, range, 1.77)
    light.position.set(x, y, z)
    const glare = new T.Sprite(
      new T.SpriteMaterial({
        map: this.m.halo,
        color: col,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glare.scale.set(scale, scale * 0.75, 1)
    glare.position.set(x, y + 0.13, z)
    this.scene.add(glare, light)
    this.lights.push({ light, glare, base: power, z, power })
  }
  door(z: number, side: number) {
    const { m } = this,
      a = side === 1,
      k = new Kit()
    const leaves: T.Group[] = []
    // The overlapping rubber leaves behind the rail block oblique and jumping
    // sightlines as well as the centre of the opening.
    const screen: T.Group[] = []
    const rubber = solid(0x111915, 0.73, 0.06)
    rubber.bumpMap = m.old.roughnessMap
    rubber.bumpScale = 0.004
    for (const s of [-1, 1]) {
      const flap = new Kit()
      flap.box(rubber, s * 0.85, 1.4, 0, 1.84, 2.84, 0.024)
      for (let n = 0; n < 12; n++) {
        flap.box(rubber, s * (0.137 * n - 0.035), 1.39, 0.021 * side, 0.125, 2.8, 0.024, 0, s * 0.16)
      }
      const part = flap.done(this.scene)
      part.position.z = z - side * (a ? 0.61 : 0.26) + s * 0.028
      screen.push(part)
      const b = new Kit()
      b.box(m.door, 0.704, 1.36, 0, 1.405, 2.72, 0.153)
      for (const h of [0.12, 0.45, 1.01, 2.26, 2.6]) {
        b.box(m.bar, 0.71, h, 0.098, 1.395, 0.09, 0.072)
        b.box(m.iron, 0.7, h - 0.048, 0.126, 1.34, 0.017, 0.014)
        for (const x of [0.19, 0.62, 1.24]) b.rod(m.steel, x, h, 0.143, 0.023, 0.031, 'z', 6)
      }
      for (const x of [0.056, 1.27]) {
        b.box(m.rust, x, 1.34, 0.112, 0.093, 2.67, 0.09)
        for (let n = 0; n < 14; n++) b.rod(m.steel, x, 0.108 + n * 0.191, 0.163, 0.017, 0.021, 'z', 7)
      }
      b.box(m.bar, 0.01, 1.33, 0.02, 0.023, 2.63, 0.24)
      b.box(m.bar, 0.48, 1.39, 0.1, 0.155, 0.56, 0.056)
      b.pipe(
        m.steel,
        0.0215,
        [
          [0.48, 1.19, 0.12],
          [0.48, 1.21, 0.208],
          [0.48, 1.28, 0.23],
          [0.48, 1.54, 0.23],
          [0.48, 1.6, 0.127],
        ],
        13,
      )
      b.box(m.iron, 0.842, 1.78, 0.093, 0.527, 0.35, 0.047)
      b.box(m.black, 0.842, 1.78, 0.126, 0.474, 0.299, 0.026)
      for (let i = 0; i < 6; i++) b.rod(m.bar, 0.638 + i * 0.082, 1.78, 0.144, 0.016, 0.306)
      b.sign(m.hazard, 0.71, 0.246, 0.081, 1.25, 0.128)
      b.sign(m.hazard, 0.71, 2.43, 0.081, 1.25, 0.125)
      b.sign(m.blood[s === 1 ? 2 : 1], 0.33, 1.74, 0.169, 0.45, 0.72, 0, 0, s * 0.16)
      b.sign(m.grime, 0.89, 0.79, 0.084, 0.83, 1.36)
      b.sign(label(a ? 'A' : 'B', '', '', '#e4d7ac', 256, 256), 0.883, 1.31, 0.089, 0.44, 0.44, 0)
      const leaf = b.done(this.scene)
      if (s === -1 && !a) {
        // The mirrored leaf must still read B.
        const uv = (leaf.children.at(-1) as T.Mesh).geometry.attributes.uv
        for (let i = 0; i < uv.count; ++i) uv.setX(i, 1 - uv.getX(i))
      }
      leaf.scale.x = s * side
      leaf.scale.z = side
      leaf.position.z = z
      leaves.push(leaf)
      k.box(m.block, s * 1.84, 1.55, z, 1.04, 3.23, 0.74)
      k.box(m.bar, s * 1.354, 1.43, z + 0.166 * side, 0.18, 2.86, 0.35)
      k.box(m.rust, s * 1.496, 1.46, z + 0.39 * side, 0.137, 2.94, 0.15)
      for (let i = 0; i < 4; i++) {
        k.box(m.iron, s * 1.3, 0.4 + i * 0.65, z + 0.32 * side, 0.22, 0.27, 0.11)
        k.rod(m.steel, s * 1.3, 0.4 + i * 0.65, z + 0.39 * side, 0.047, 0.04, 'z', 7)
      }
    }
    this.doors.push(leaves)
    this.screens.push(screen)
    k.box(m.block, 0, 2.969, z, 3.1, 0.61, 0.62)
    k.box(m.bar, 0, 2.75, z + 0.214 * side, 2.82, 0.14, 0.27)
    k.sign(
      label(
        a ? '隔 离 闸   A' : '转 运 闸   B',
        a ? 'CONTAINMENT   /   应急出口' : 'TRANSFER   /   禁止通行',
        '#37231a',
        '#f8d695',
      ),
      0,
      2.951,
      z + 0.333 * side,
      1.13,
      0.297,
      a ? 0 : PI,
    )
    for (const x of [-0.84, 0.84]) {
      k.rod(m.iron, x, 2.91, z + 0.382 * side, 0.092, 0.19, 'z')
      k.rod(m.red, x, 2.91, z + 0.491 * side, 0.079, 0.078, 'z')
    }
    k.flat(m.hazard, 0, z + 0.564 * side, 2.73, 0.13)
    k.box(m.steel, 0, 0.012, z + 0.315 * side, 2.82, 0.026, 0.115)
    k.done(this.scene)
    this.fixture(-0.83, 2.73, z + 0.61 * side, color.red, a ? 3.41 : 2.26, 4.1, 1.5)
  }
  spine() {
    const { m } = this,
      k = new Kit()
    k.box(m.floor, 0, -0.12, 20, 9.7, 0.24, 58)
    k.box(m.old, 0, 3.36, 19.45, 9.86, 0.32, 39.28)
    for (const s of [-1, 1]) {
      k.box(m.wall, 4.65 * s, 1.58, 19.5, 0.3, 3.28, 39.8)
      k.box(m.iron, s * 1.477, 0.068, 19.5, 0.126, 0.136, 39.18)
      k.box(m.black, s * 1.238, 0.003, 19.5, 0.268, 0.006, 39.3)
      for (const x of [1.11, 1.37]) k.box(m.bar, s * x, 0.011, 19.52, 0.027, 0.021, 39.22)
      for (let i = 0; i < 39 * 9; i++) k.box(m.bar, s * 1.24, 0.009, i / 9 + 0.055, 0.22, 0.017, 0.054)
      for (const [x, y, r] of [
        [1.21, 2.87, 0.097],
        [1.41, 2.77, 0.059],
        [0.82, 3.069, 0.051],
        [1.04, 2.995, 0.031],
      ]) {
        const t = s * x
        k.rod(r > 0.08 ? m.rust : m.bar, t, y, 19.5, r, B, 'z', 12)
        for (let i = 0; i < 13; i++) {
          k.rod(m.iron, t, y, 0.7 + 3.07 * i, r * 1.36, 0.085, 'z')
          k.rod(m.steel, t, y, 0.751 + 3.07 * i, r * 1.147, 0.024, 'z')
        }
      }
      for (let i = 0; i <= 5; i++) {
        const z = [1.24, 8.7, 15.74, 22.75, 30, 37.38][i]
        k.box(m.block, s * 2.917, 1.61, z, 3.12, 3.22, i === 0 || i === 5 ? 2.59 : 1.95)
        k.box(m.wall, s * 1.426, 1.51, z, 0.18, 3.06, 1.68)
        k.box(m.door, s * 1.322, 0.534, z, 0.042, 1.035, 1.6)
        k.box(m.bar, s * 1.29, 1.08, z, 0.05, 0.076, 1.68)
        k.sign(m.grime, s * 1.28, 1.27, z + 0.17, 1.55, 2.42, (-s * PI) / 2)
        k.pipe(m.bar, 0.034, [
          [s * 1.19, 3.1, z - 0.59],
          [s * 1.22, 2.66, z - 0.56],
          [s * 1.25, 2.4, z - 0.18],
          [s * 1.23, 0.72, z - 0.18],
          [s * 1.28, 0.14, z - 0.11],
          [s * 1.47, 0.1, z + 0.29],
        ])
        k.box(m.rust, s * 1.23, 1.91, z - 0.18, 0.17, 0.34, 0.28)
        for (let a = 0; a < 3; a++) k.box(m.iron, s * 1.137, 1.88 + a * 0.037, z - 0.19, 0.023, 0.012, 0.165)
        if ((i + s) % 3 !== 0)
          k.sign(
            label(i % 2 ? '严禁接触' : '感染警示', i % 2 ? 'NO CONTACT' : 'QUARANTINE', '#8c662c', '#1f1d15'),
            s * 1.32,
            1.61,
            z + 0.42,
            0.54,
            0.26,
            (-s * PI) / 2,
            0,
            0.043,
          )
        if (s === 1) {
          k.box(m.bar, 0, 2.72, z, 2.997, 0.163, 0.235)
          k.box(m.rust, 0, 2.617, z, 2.95, 0.047, 0.337)
          for (const x of [-1, 1]) k.box(m.bar, x * 1.196, 2.45, z, 0.73, 0.097, 0.18, -x * 0.71)
        }
      }
    }
    for (let i = 0; i < 10; i++) {
      const z = 0.55 + i * 3.78
      k.pipe(m.black, 0.015, [
        [1.34, 2.81, z],
        [0.68, 2.54, z + 0.11],
        [-0.29, 2.46 + rand() * 0.23, z + 0.18],
        [-1.38, 2.96, z + 0.47],
      ])
      if (i % 3 === 2)
        k.pipe(m.black, 0.012, [
          [-1.22, 2.85, z],
          [-0.99, 2.49, z + 0.43],
          [-1.11, 2.1, z + 0.37],
          [-0.993, 1.88, z + 0.55],
        ])
    }
    k.done(this.scene)
    const lamps = [1.94, 5.34, 11.8, 19.48, 26.38, 33.63, 37.42]
    for (const [i, z] of lamps.entries()) {
      const l = new Kit(),
        x = i % 2 ? 0.22 : -0.14
      l.box(m.bar, x, 3.09, z, 0.52, 0.214, 1.19)
      l.box(m.white, x, 2.97, z, 0.435, 0.05, 1.087)
      for (const o of [-0.094, 0.094])
        l.rod(i % 3 === 1 ? m.bulb : m.fluor, x + o, 2.906, z, 0.041, 1.035, 'z')
      for (const o of [-0.42, 0, 0.42]) l.box(m.steel, x, 2.867, z + o, 0.406, 0.027, 0.022)
      l.flat(m.shadow, x, z, 0.91, 2.06, 0, 0.006)
      l.done(this.scene)
      this.fixture(
        x,
        2.706,
        z,
        i % 3 === 1 ? color.warm : color.cold,
        [7.9, 9, 7.83, 9, 8.4, 6.1, 2.44][i],
        7.9,
        2.34,
      )
    }
  }
  bay(i: number, s: number) {
    const m = this.m,
      k = new Kit(),
      z = rows[i],
      id = i * 2 + (s + 1) / 2
    const x = s * width
    k.box(m.bar, x, 2.69, z, 0.22, 0.26, 5.57)
    k.box(m.block, s * 1.62, 2.996, z, 0.64, 0.426, 5.3)
    k.box(m.tile, s * 4.48, 1.08, z, 0.067, 2.13, 5.38)
    for (const t of [-1, 1]) {
      k.box(m.bar, x, 1.38, z + t * 2.52, 0.19, 2.75, 0.24)
      k.box(m.bar, x, 1.38, z + t * 0.776, 0.152, 2.74, 0.156)
      for (let n = 0; n < 9; n++) {
        const zz = z + t * (0.926 + n * 0.178)
        if ((n === 5 || n === 6) && id % 3 === 1) {
          k.pipe(m.rust, 0.029, [
            [x, 0, zz],
            [x, 0.63, zz],
            [x + s * 0.15, 1.42, zz + (n === 5 ? -0.07 : 0.09)],
            [x + s * 0.124, 1.92, zz],
            [x, 2.64, zz],
          ])
        } else k.rod(n % 3 ? m.bar : m.rust, x, 1.35, zz, 0.028, 2.72)
      }
      for (const y of [0.27, 1.03, 2.31]) k.box(m.bar, x, y, z + t * 1.7, 0.095, 0.083, 1.82)
    }
    k.box(m.door, x - s * 0.094, 2.422, z, 0.063, 0.35, 0.72)
    k.sign(
      label('0' + (id + 1).toString().padStart(2, '0'), '', '', '#e7e0c8', 452, 212),
      x - s * 0.136,
      2.43,
      z,
      0.61,
      0.264,
      (-s * PI) / 2,
    )
    const grate = new Kit()
    for (const y of [0.128, 0.93, 1.96, 2.52]) grate.box(m.bar, 0, y, 0, 0.102, 0.091, 1.45)
    for (let n = -4; n <= 4; n++) grate.rod(n % 3 ? m.bar : m.rust, 0, 1.33, 0.163 * n, 0.032, 2.58)
    for (const t of [-1, 1]) grate.box(m.bar, 0, 1.337, t * 0.692, 0.097, 2.652, 0.079)
    grate.box(m.rust, 0, 1.178, 0.496, 0.133, 0.412, 0.359)
    grate.rod(m.steel, -s * 0.085, 1.17, 0.494, 0.065, 0.093, 'x')
    for (const y of [0.32, 1.93]) grate.rod(m.iron, -0.04 * s, y, -0.732, 0.077, 0.266)
    const gate = grate.done(this.scene)
    gate.position.set(x, 0, z)
    this.cages.push(gate)
    // Berth, stained pad, wall hooks, exposed sanitary pipe, restraints.
    const f = rand() > 0.5 ? 1 : -1
    if (![0, 3, 4, 7, 8].includes(id)) {
      for (const zz of [-0.87, 0.87])
        for (const xx of [2.85, 3.63]) k.rod(m.bar, s * xx, 0.26, z + 1.17 * f + zz, 0.028, 0.516)
      k.box(m.rust, s * 3.24, 0.45, z + 1.17 * f, 0.926, 0.118, 2.04)
      k.box(m.old, s * 3.24, 0.563, z + 1.17 * f, 0.88, 0.111, 1.984)
      k.box(m.wall, s * 3.24, 0.67, z + 1.83 * f, 0.69, 0.12, 0.416, 0.06)
      k.flat(m.blood[0], s * 3.24, z + 1.22 * f, 0.77, 1.25, 0, 0.624)
      k.flat(m.shadow, s * 3.24, z + f * 1.17, 2.04, 3)
    }
    if (![0, 3, 4, 8].includes(id)) {
      k.rod(m.bar, s * 4.27, 1.56, z - 1.38 * f, 0.073, 3.15)
      k.box(m.white, s * 4.14, 0.81, z - 1.38 * f, 0.57, 0.21, 0.796)
    }
    for (let n = 0; n < 14; n++)
      k.ring(m.bar, s * 2.41, 3.17 - 0.074 * n, z - 0.89 * f, 0.046, 0.009, n % 2 ? PI / 2 : 0)
    k.ring(m.rust, s * 2.41, 2.082, z - 0.89 * f, 0.079, 0.014)
    k.sign(m.blood[1], s * 4.42, 1.36, z, 2.26, 2, (-s * PI) / 2)
    // Break up the walking surface with flaked mortar, discarded case sheets and vials.
    const page = label('医 嘱', '签名  __________________', '#c6bba6', '#554631', 325, 465)
    for (let n = 0; n < 34; n++) {
      const p = rand() * 2 - 1,
        xx = p * 1.39,
        zz = z + rand() * 5.8 - 2.9
      if (n % 7 === 0) k.flat(page, xx, zz, 0.144, 0.21, rand() * 4, 0.026)
      else if (n % 6 === 0) k.rod(m.glass, xx, 0.047, zz, 0.024, 0.115, 'z', 7)
      else
        k.box(
          n % 2 ? m.block : m.old,
          xx,
          0.019,
          zz,
          0.044 + rand() * 0.079,
          0.016 + rand() * 0.04,
          0.069,
          0.13,
          rand() * 4,
        )
    }
    k.flat(m.shadow, s * 1.474, z, 0.76, 6.14)
    k.flat(m.grime, s * 0.41, z, 2.71, 4.69)
    k.done(this.scene)
  }
  cart(i: number) {
    const m = this.m,
      k = new Kit(),
      o = obstacles[i],
      s = Math.sign(o.x)
    const { x, y, z } = V(o.x, o.h, o.z)
    if (i === 2) {
      k.box(m.door, x, y / 2, z, o.w, y, o.d)
      for (let n = 0; n < 3; n++) {
        k.box(m.rust, x - s * 0.241, 0.266 + n * 0.409, z, 0.033, 0.373, 0.812)
        k.box(m.steel, x - s * 0.272, 0.335 + n * 0.409, z, 0.061, 0.034, 0.21)
      }
    } else if (i === 0 || i === 4) {
      for (const t of [-1, 1])
        for (const p of [-1, 1]) {
          k.rod(m.bar, x + t * o.w * 0.437, y * 0.56, z + p * o.d * 0.43, 0.022, y * 0.91)
          k.rod(m.black, x + t * o.w * 0.437, 0.084, z + p * o.d * 0.43, 0.077, 0.047, 'x')
        }
      for (const yy of [0.26, y - 0.034]) {
        k.box(m.tray, x, yy, z, o.w, 0.043, o.d)
        for (const sign of [-1, 1]) k.box(m.bar, x, yy + 0.032, z + sign * o.d * 0.49, o.w, 0.058, 0.025)
      }
      for (let n = 0; n < 4; n++) {
        const xx = x + (rand() - 0.51) * 0.325,
          zz = z - 0.39 + rand() * 0.064
        k.rod(n % 2 ? m.glass : m.white, xx, y + 0.064, zz, 0.043, 0.152)
        k.rod(m.ink, xx, y + 0.158, zz, 0.03, 0.041)
      }
      k.box(m.old, x, 0.365, z - 0.21, 0.364, 0.158, 0.488)
      k.box(m.door, x, 0.47, z - 0.21, 0.382, 0.047, 0.503)
    }
    k.flat(m.shadow, x, z, 1.77, 2.16)
    k.box(m.ink, x - s * o.w * 0.28, y + 0.034, z - 0.085, 0.246, 0.043, 0.35, 0, 0.03)
    k.flat(
      label(i === 0 ? '交  接' : '留  观', '隔离病区   /   ' + (i + 1), '#decd9c', '#2a231d', 352, 456),
      x - s * o.w * 0.28,
      z - 0.085,
      0.209,
      0.294,
      (-s * PI) / 2,
      y + 0.061,
    )
    k.box(m.steel, x - s * o.w * 0.28, y + 0.068, z + 0.035, 0.123, 0.013, 0.038)
    k.done(this.scene)
  }
  room() {
    const { m } = this,
      k = new Kit()
    for (const z of [-3.51, B + 5.1]) {
      k.box(m.block, 0, 3.99, z, 9.76, 0.26, 10.64)
      for (const s of [-1, 1]) {
        k.box(m.wall, s * 4.65, 2, z, 0.26, 4, 10.55)
        for (let j = 0; j < 5; j++) {
          k.box(m.door, s * 3.68, 0.94, z - 3.7 + j * 1.74, 1.29, 1.92, 1.07)
          for (let t = 0; t < 5; t++)
            k.box(m.black, s * 3.02, 1.77 - t * 0.076, z - 3.7 + j * 1.74, 0.04, 0.041, 0.744)
        }
      }
    }
    k.box(m.tile, 0, 1.95, B + 9.67, 9.62, 4, 0.37)
    k.box(m.block, 0, 1.96, -6.63, 9.6, 4, 0.3)
    for (const s of [-1, 1]) {
      k.box(m.block, s * 2.19, 1.9, B + 5.78, 0.457, 4.2, 0.43)
      k.rod(m.rust, s * 1.82, 1.9, B + 5.78, 0.117, 4.2)
      k.rod(m.bar, s * 1.17, 3.55, B + 4.94, 0.135, 10.14, 'z')
      k.rod(m.rust, s * 2.32, 1.93, B + 8.36, 0.171, 4.04)
      k.box(m.bar, s * 1.49, 0.635, B + 4.18, 0.17, 1.22, 0.16)
      k.box(m.rust, s * 1.49, 1.25, B + 6.01, 0.102, 0.086, 3.88)
      k.box(m.bar, s * 1.49, 0.85, B + 6.01, 0.077, 0.06, 3.88)
    }
    for (let n = -12; n <= 12; n++) k.rod(m.bar, n * 0.18, 1.91, B + 8.58, 0.029, 3.82)
    k.box(m.rust, 0, 3.15, B + 8.53, 4.63, 0.12, 0.12)
    k.box(m.red, 0, 3.05, B + 8.46, 1.84, 0.075, 0.09)
    k.sign(label('留 观 病 区', 'OBSERVATION    /    17'), 1.29, 2.74, B + 8.48, 1.51, 0.417, PI)
    k.flat(m.blood[0], 0, B + 5.32, 3.69, 6.1)
    k.box(m.red, 0, 2.3, -2.75, 2.1, 0.06, 0.18)
    k.done(this.scene)
    this.fixture(0, 2.15, -1.47, color.red, 9.7, 6, 2.34)
    this.fixture(0, 2.55, B + 7.78, 0xff6946, 19, 9, 4.7)
    this.back.position.set(1.8, 3.4, B + 3.7)
    this.back.target.position.set(0, 1.5, B + 6)
  }
  update(g: Prison, menu: boolean, clock: number, cz: number) {
    const t = clock,
      f = g.settings.noFlash
    const danger = !menu && ['chase', 'pry', 'trap', 'open', 'death'].includes(g.stage)
    const lookingOut = g.stage === 'rush'
    const openA =
      lookingOut || g.stage === 'door' || g.stage === 'trap' || (g.stage === 'death' && g.data.cp === 0)
    const openB = g.stage === 'kick' ? smooth((g.time - 1.075) / 0.22) : Number(g.roomVisible)
    this.m.blood.forEach((m) => (m.opacity = g.settings.lowBlood ? 0.11 : 0.94))
    for (const [i, door] of this.doors.entries()) {
      for (const [j, o] of door.entries()) {
        const displacement = i
          ? openB
          : lookingOut
            ? smooth((g.time - 0.75) / 1.14)
            : g.stage === 'door'
              ? 1
              : openA
                ? smooth(g.time / 0.27)
                : 0
        const flap = this.screens[i][j]
        flap.position.x = (j ? 1 : -1) * displacement * 1.62
        flap.rotation.y = (j ? 1 : -1) * Math.sin(displacement * PI) * 0.28
        o.position.x = (j ? 1 : -1) * (i ? -1 : 1) * (i ? g.bGap : menu ? 0 : g.gap)
        o.position.z = (i ? B : 0) + (menu ? 0 : g.shake * Math.sin(t * 38) * 0.022)
      }
    }
    for (const [id, o] of this.cages.entries()) {
      const s = id % 2 ? 1 : -1,
        i = id >> 1
      const ago = g.age - g.jolts[id]
      const shake =
        !menu && ago > 0 && ago < 0.94 ? Math.sin(ago * 56) * 0.075 * smooth(ago * 5) * (1 - smooth(ago)) : 0
      const broken = g.broken[i]
      const u = !menu && s === breach[i] && broken >= 0 ? gateAngle(g.age - broken) : 0
      const angle = -s * u
      o.rotation.y = angle
      o.position.set((width + shake) * s + Math.sin(angle) * 0.71, 0, rows[i] + (Math.cos(angle) - 1) * 0.71)
    }
    this.fill.position.copy(this.scene.getObjectByName('Eye')?.position || V(0, 1.6, cz))
    this.fill.intensity = menu ? 0.82 : g.stage === 'door' ? 0.51 : g.stage === 'reveal' ? 0.21 : 0.49
    const sorted = this.lights.slice().sort((a, b) => Math.abs(a.z - cz) - Math.abs(b.z - cz))
    const closest = sorted.find((l) => l.light.color.g > 0.27 && l.z >= 1.8 && l.z < B) || sorted[0]
    for (const [i, l] of this.lights.entries()) {
      const blink =
        !f &&
        (i === 3 || i === 5 || i === 7 || i === 0) &&
        Math.sin(1.29 * t + i * 38) > 0.814 &&
        Math.sin(t * 13 + i) > 0.35
      const through =
        l.z > B
          ? Number(g.roomVisible) * (g.stage === 'kick' ? smooth((g.time - 1.2) / 0.9) : 1)
          : l.z < 0 && !openA
            ? 0.075
            : 1
      const mult = (blink ? 0.18 : 1) * (danger && i % 2 ? 1.21 : 1) * through
      l.power = l.base * mult
      l.glare.material.opacity = (l.base >= 10 ? 0.56 : 0.32) * mult
      l.light.intensity = l.power
    }
    this.key.position.copy(closest.light.position)
    this.key.target.position.set(0, 0, closest.z + 0.042)
    this.key.color.copy(closest.light.color)
    this.key.intensity = closest.power * 1.24 * (1 - smooth((Math.abs(closest.z - cz) - 1.25) / 1.97))
    this.key.castShadow = g.settings.quality > 0
    const grab = ['grip', 'slip', 'kick'].includes(g.stage)
    const face = g.stage === 'reveal' ? smooth((g.time - 1.8) / 2.32) : 0
    if (grab) {
      this.back.position.set(-0.77, 1.83, B - 1.72)
      this.back.target.position.set(0.46, 0.13, B - 0.81)
      this.back.color.set(0xd4ede0)
    } else {
      this.back.position.set(-1.43, 3.1, B + 3.79)
      this.back.target.position.set(0, 2.07, g.brute - 0.52)
      this.back.color.set(0xc1ded7)
    }
    if (lookingOut) {
      this.back.position.set(-0.83, 2.41, -0.76)
      this.back.target.position.set(0, 1.35, -5.3)
      this.back.color.set(0xc0d9ce)
      this.key.position.set(0.46, 3.01, -5.96)
      this.key.target.position.set(-0.12, 1.4, -3.79)
      this.key.color.set(0xc4e2d6)
      this.key.intensity = 17.2
    }
    if (menu) {
      this.back.position.set(-0.42, 1.926, 3.75)
      this.back.target.position.set(-1.83, 1.52, 5.3)
      this.back.color.set(0xffc086)
    }
    this.back.intensity = lookingOut
      ? 7.8 + 15 * smooth((g.time - 3.2) / 1.5)
      : menu
        ? 9.2
        : grab
          ? 4.23
          : g.stage === 'reveal'
            ? mix(0.125, 26, face)
            : danger
              ? 19
              : 0
    if (!menu && g.roomVisible && cz > B - 0.15) {
      // Reuse the one shadow map in the bay, tracking the advancing figure.
      this.key.position.set(-1.68, 3.44, B + 7.87)
      this.key.target.position.set(0.08, 0.38, g.brute - 0.77)
      this.key.color.set(0xff713e)
      this.key.intensity = 6 + 9 * face
    }
    this.dust.position.set(Math.sin(t * 0.19) * 0.3, 0.092 * Math.cos(t * 0.35), 0.1 * Math.sin(t * 0.26))
  }
}
