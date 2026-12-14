import * as T from 'three'
import { Kit, label, paint, PI, solid, basic, type Palette } from './craft'
import { cot, furnish, tubeLight } from './infirmary'
import {
  beds,
  crossings,
  monitorX,
  pad,
  platforms,
  wardDepth,
  wardCenter,
  type Platform,
} from '../game/wardPlan'
import { chart, type Hospital } from '../game/hospital'
import { Observation } from './observation'
import { random } from '../game/config'

function chartTexture(n: number) {
  const tex = paint(512, 416, () => {})
  let value = ''
  function write(digit: string) {
    if (value === digit) return
    value = digit
    const ctx = tex.image.getContext('2d')!
    const rng = random(213 + n)
    ctx.fillStyle = '#d7cba8'
    ctx.fillRect(0, 0, 512, 416)
    ctx.strokeStyle = '#3f514a'
    ctx.lineWidth = 3
    ctx.strokeRect(14, 14, 484, 388)
    ctx.fillStyle = '#254a45'
    ctx.fillRect(20, 19, 472, 81)
    ctx.fillStyle = '#ece2c7'
    ctx.font = 'bold 49px Microsoft YaHei'
    ctx.textAlign = 'center'
    ctx.fillText('留观床位   /   ' + pad(n), 256, 79)
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = '#96795266'
      ctx.fillRect(30, 149 + 54 * i, 460, 2)
    }
    ctx.fillStyle = '#304040b0'
    ctx.font = '21px monospace'
    ctx.textAlign = 'left'
    for (const [i, time] of ['01:20', '02:14', '03:47', '   —'].entries()) {
      ctx.fillText(time, 37, 140 + 54 * i)
      ctx.fillRect(112, 103, 2, 252)
      ctx.fillRect(393, 103, 2, 252)
    }
    ctx.textAlign = 'center'
    ctx.save()
    ctx.translate(443, 252)
    ctx.rotate(-0.18)
    ctx.strokeStyle = ctx.fillStyle = '#80281e99'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(0, 0, 45, 0, Math.PI * 2)
    ctx.stroke()
    ctx.font = 'bold 26px Microsoft YaHei'
    ctx.fillText('夜班', 0, 8)
    ctx.restore()
    ctx.fillStyle = '#481b14'
    ctx.save()
    ctx.translate(253, 349)
    ctx.rotate(-0.086)
    ctx.font = 'bold italic 286px Arial'
    ctx.fillText(digit, 0, 0)
    ctx.restore()
    ctx.font = '19px monospace'
    ctx.fillStyle = '#3a4c43'
    ctx.fillText('N I G H T     /     I C U    -    B', 256, 390)
    for (let j = 0; j < 3800; j++) {
      ctx.fillStyle = j % 2 ? '#22170415' : '#f4e6d01a'
      ctx.fillRect(rng() * 512, rng() * 416, rng() * 4, rng() * 4)
    }
    tex.needsUpdate = true
  }
  const material = solid(0xfffcf0, 0.94, 0)
  material.map = tex
  material.emissiveMap = tex
  material.emissive.set(0x918979)
  return { material, write }
}
function platform(k: Kit, m: Palette, p: Platform, dye: T.Material) {
  const { x, z, h, w, d, kind } = p
  if (kind === 'floor') {
    k.box(m.block, x, h / 2 - 0.05, z, w, h - 0.1, d)
    k.box(m.tile, x, h - 0.052, z, w, 0.104, d)
    for (const side of [-1, 1]) {
      k.box(m.old, x + side * (w / 2 - 0.024), h - 0.105, z, 0.044, 0.21, d)
      k.box(m.old, x, h - 0.105, z + side * (d / 2 - 0.024), w, 0.21, 0.044)
      if (p.id.startsWith('junction')) {
        k.flat(m.hazard, x + side * (w / 2 - 0.17), z, 1.84, 0.14, PI / 2, h + 0.006)
        k.box(dye, x + (side * w) / 4, h + 0.002, z + 1.09, w / 2 - 0.32, 0.004, 0.056)
        for (let j = 0; j < 11; j++) {
          const a = 1.45 + j * 0.421
          k.flat(m.grime, side * a, z + 0.22 * Math.sin(j * 3.31), 0.21, 0.38, side * 1.41, h + 0.011)
          if (j % 4 === 1) k.flat(m.blood[j % 3], side * a, z - 0.14, 0.26, 0.47, side * 1.7, h + 0.013)
        }
        for (const dir of [-1, 1]) {
          const edge = z + dir * (d / 2 - 0.1)
          k.rod(m.tray, side * 3.72, h + 0.92, edge, 0.034, 3.4, 'x')
          k.rod(m.bar, side * 3.72, h + 0.42, edge, 0.026, 3.4, 'x')
          for (const u of [2.04, 3.72, 5.4]) k.rod(m.iron, u * side, h + 0.46, edge, 0.041, 0.92)
        }
        k.flat(m.grime, x + side * 3.8, z, 3.6, 2.75, 0.06, h + 0.008)
      }
    }
    if (p.id === 'exit') k.flat(m.hazard, x, z + d / 2 - 0.13, Math.min(w, 3), 0.14, 0, h + 0.006)
    return
  }
  const trolley = kind === 'trolley',
    desk = kind === 'desk',
    trunk = kind === 'chest'
  const top = trunk ? m.old : desk ? m.tile : trolley ? m.bar : m.door
  if (trunk || desk) {
    k.box(desk ? dye : m.old, x, h / 2, z, w - 0.062, h - 0.08, d - 0.062)
    for (const s of [-1, 1]) {
      for (const dir of [-1, 1])
        k.box(m.bar, x + s * (w * 0.5 - 0.058), h / 2, z + dir * (d * 0.5 - 0.058), 0.084, h - 0.059, 0.084)
      const f = z + s * (d * 0.5 - 0.023)
      if (trunk) {
        for (const dir of [-1, 1]) k.box(m.steel, x + dir * w * 0.29, h - 0.17, f, 0.119, 0.164, 0.044)
        k.box(m.black, x, h - 0.257, f, 0.35, 0.081, 0.026)
        k.rod(m.iron, x, h - 0.251, f + s * 0.031, 0.015, 0.28, 'x')
      } else {
        for (let j = 0; j < 3; j++) {
          k.box(m.glass, x, h - 0.21 - j * 0.199, f, w * 0.836, 0.183, 0.037)
          k.box(m.tray, x, h - 0.17 - j * 0.199, f + s * 0.03, 0.29, 0.029, 0.045)
        }
      }
    }
  } else {
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const xx = x + a * (w * 0.5 - 0.098),
          zz = z + b * (d * 0.5 - 0.098)
        k.rod(m.bar, xx, h / 2, zz, 0.041, h)
        k.rod(m.steel, xx, h - 0.21, zz, 0.052, 0.087)
        if (trolley) k.ring(m.black, xx, 0.132, zz, 0.086, 0.043, PI / 2)
      }
    k.box(m.iron, x, h * 0.61, z, w - 0.071, 0.061, d - 0.071)
    k.box(m.old, x, h * 0.61 + 0.092, z, 0.51, 0.147, 0.63)
  }
  k.box(m.iron, x, h - 0.097, z, w, 0.102, d)
  k.box(top, x, h - 0.031, z, w - 0.008, 0.063, d - 0.008)
  for (const s of [-1, 1]) {
    k.box(m.tray, x + s * (w / 2 - 0.049), h + 0.003, z, 0.035, 0.008, d - 0.046)
    k.box(m.tray, x, h + 0.003, z + s * (d / 2 - 0.044), w - 0.089, 0.008, 0.033)
  }
  // Water damage, wheel guards and painted corners keep the usable edge legible.
  k.flat(m.grime, x - w * 0.07, z, w * 0.88, d * 0.93, 0.14, h + 0.008)
  if (trolley)
    for (const s of [-1, 1]) {
      k.pipe(m.steel, 0.021, [
        [x + s * (w / 2 - 0.04), h - 0.25, z - d * 0.32],
        [x + s * (w / 2 + 0.014), h - 0.04, z - d * 0.29],
        [x + s * (w / 2 + 0.014), h + 0.048, z - d * 0.24],
        [x + s * (w / 2 + 0.014), h + 0.048, z + d * 0.24],
        [x + s * (w / 2 - 0.04), h - 0.25, z + d * 0.32],
      ])
    }
  if (trolley || kind === 'dock' || p.id === 'landing') {
    for (const s of [-1, 1]) k.flat(m.hazard, x, z + s * (d * 0.5 - 0.12), w * 0.47, 0.052, 0, h + 0.009)
  }
  if (kind === 'bench' || desk) {
    k.box(m.white, x + 0.39, h + 0.009, z - 0.28, 0.236, 0.006, 0.297, 0, -0.47)
    k.flat(m.blood[0], x + 0.34, z - 0.21, 0.23, 0.32, 0.1, h + 0.014)
    k.flat(m.grime, x - 0.21, z + 0.12, w * 0.59, d * 0.72, 0.03, h + 0.011)
    k.rod(m.tray, x + 0.51, h + 0.028, z + 0.16, 0.025, 0.111, 'x')
    k.rod(m.white, x + 0.518, h + 0.028, z + 0.16, 0.027, 0.062, 'x')
  }
}
export class Bays {
  observation: Observation
  charts = Array.from({ length: 6 }, (_, i) => chartTexture(i + 1))
  pools: { x: number; z: number; colour: number }[] = []
  lamps = Array.from({ length: 6 }, () => new T.PointLight(0xffffff, 0, 9.5, 1.8))
  spots: T.Sprite[] = []
  extras: { group: T.Group; x: number; z: number }[] = []
  constructor(scene: T.Scene, m: Palette, props: T.Object3D[]) {
    this.observation = new Observation(scene, m, props)
    const k = new Kit(),
      marks = new Kit(),
      rng = random(61425)
    scene.background = new T.Color(0x121d20)
    scene.fog = new T.FogExp2(0x192727, 0.059)
    const cyan = solid(0x518580, 0.67, 0.18),
      enamel = solid(0x8a9e91, 0.68, 0.17)
    cyan.map = m.wall.map
    cyan.userData.span = 1.86
    enamel.map = m.door.map
    enamel.userData.span = 2.12
    const glow = basic(0xbfe9df),
      dim = basic(0xffffff)
    // Rain tracks and grime are lit through the glass, behind the louvers.
    dim.map = paint(512, 384, (c, w, h) => {
      const r = random(117)
      const sky = c.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#345168')
      sky.addColorStop(0.55, '#779e9e')
      sky.addColorStop(1, '#223735')
      c.fillStyle = sky
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 540; i++) {
        const x = r() * w,
          y = r() * h,
          len = 4 + r() * 134
        c.fillStyle = 'rgba(9,27,29,' + r() * 0.17 + ')'
        c.fillRect(x, y, 0.5 + 3 * r(), len)
        c.fillStyle = 'rgba(187,205,214,' + r() * 0.21 + ')'
        c.fillRect(x - 1, y + len, 1 + r(), 2 + r() * 6)
      }
      for (let j = 0; j < 9; j++) {
        c.fillStyle = '#16212944'
        c.fillRect(72 * j, h * 0.61 + r() * 148, 62 + r() * 23, h)
      }
    })
    const globe = (x: number, y: number, z: number, color: number, s: number, alpha: number) => {
      const o = new T.Sprite(
        new T.SpriteMaterial({
          map: m.halo,
          color,
          opacity: alpha,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      )
      o.position.set(x, y, z)
      o.scale.set(s, s * 0.74, 1)
      scene.add(o)
      this.spots.push(o)
    }
    k.box(m.tile, 0, -0.09, wardCenter, 27, 0.18, wardDepth)
    k.box(m.block, 0, 5.23, wardCenter, 27, 0.18, wardDepth + 1)
    for (let i = -15; i <= 8; i++) {
      k.box(m.iron, 0, 5.122, i * 2.25, 27, 0.066, 0.034)
      if (i > -6 && i < 6) k.box(m.iron, i * 2.25, 5.122, wardCenter, 0.035, 0.064, wardDepth)
    }
    for (const s of [-1, 1]) {
      k.box(m.wall, s * 13.32, 2.58, wardCenter, 0.29, 5.2, wardDepth)
      k.box(m.tile, s * 13.14, 0.91, wardCenter, 0.091, 1.82, wardDepth)
      k.box(cyan, s * 13.068, 1.86, wardCenter, 0.08, 0.29, wardDepth)
      k.box(m.iron, s * 13, 1.2, wardCenter, 0.113, 0.113, wardDepth)
      for (let j = -16; j <= 8; j++) {
        const z = j * 2.11
        k.box(dim, s * 13.13, 3.22, z, 0.064, 1.48, 1.88)
        k.box(m.bar, s * 13.04, 3.22, z, 0.082, 1.57, 0.046)
        for (let n = 0; n < 7; n++) k.box(m.iron, s * 13.02, 3.86 - n * 0.181, z, 0.101, 0.061, 1.92)
      }
      for (let i = 0; i < 5; i++) {
        const x = (2.55 + 0.16 * i) * s
        k.rod(i === 3 ? m.rust : m.bar, x, 4.35, wardCenter, 0.061, wardDepth - 0.2, 'z')
        for (let j = -8; j <= 4; j++) k.rod(m.iron, x, 4.35, j * 4, 0.079, 0.091, 'z')
      }
      for (let j = -8; j <= 4; j++) {
        k.box(m.tray, s * 2.87, 4.203, j * 4, 0.94, 0.067, 0.083)
        k.rod(m.bar, s * 2.49, 4.7, j * 4, 0.019, 1.02)
      }
      for (const z of [-31, -21, -15, -5, 5, 15]) {
        k.box(m.block, s * 6.71, 4.93, z, 13.48, 0.43, 0.79)
        for (const x of [3.3, 10.8]) {
          k.box(m.block, s * x, 2.54, z, 0.66, 5.08, 0.77)
          k.box(m.tile, s * x, 1.02, z, 0.705, 2.06, 0.81)
          for (const y of [0.7, 1.19, 2.08, 2.42, 4.61])
            k.box(y === 2.08 ? cyan : m.bar, s * x, y, z, 0.732, y === 2.08 ? 0.25 : 0.066, 0.841)
          marks.sign(m.grime, s * x, 1.56, z + 0.414, 0.64, 1.97)
        }
        k.pipe(m.black, 0.018, [
          [s * 2.73, 4.26, z],
          [s * 4.06, 3.88, z + 0.13],
          [s * 5.48, 4.17, z - 0.32],
          [s * 7.93, 4.34, z],
        ])
        k.pipe(m.iron, 0.028, [
          [s * 2.73, 4.24, z],
          [s * 4.26, 3.56, z + 0.16],
          [s * 5.21, 3.87, z - 0.31],
          [s * 7.93, 4.29, z],
        ])
      }
    }
    for (const lane of crossings) {
      for (const s of [-1, 1]) {
        const edge = lane.z + (s * lane.length) / 2
        k.flat(m.hazard, lane.x, edge + s * 0.13, lane.width, 0.18, 0, 0.85)
        for (const side of [-1, 1]) {
          const x = lane.x + side * (lane.width / 2 - 0.1)
          k.box(m.iron, x, 0.63, edge, 0.18, 0.38, 0.06)
          k.box(m.bulb, x, 0.68, edge, 0.082, 0.21, 0.073)
        }
      }
    }
    for (const p of platforms) {
      if (p.kind === 'start' || p.kind === 'body') continue
      if (p.kind !== 'bed') {
        platform(k, m, p, cyan)
        continue
      }
      const { x, z, bed: n } = p,
        s = Math.sign(x),
        a = chart(p),
        px = monitorX(x)
      const group = new T.Group()
      scene.add(group)
      this.extras.push({ group, x, z })
      cot(group, m, props[4], p)
      this.observation.bay(group, p)
      furnish(group, props[5], s * 10.54, 0.02, z + 1.75, 2.67, 2.55, 0.41, 0, 0x899883)
      furnish(group, props[6], px, 1.52, z - 0.89, 0.49, 0.41, 0.32, -s * 0.96, 0x719382)
      for (const f of [-1, 1]) {
        k.rod(m.bar, a.x + f * 0.363, 1.49, z - 1.15, 0.024, 2.114)
        k.rod(m.steel, a.x + f * 0.364, 2.18, z - 1.15, 0.036, 0.062)
      }
      for (const side of [-1, 1]) {
        const xx = x + side * 0.679
        k.pipe(m.tray, 0.022, [
          [xx, 0.59, z + 0.945],
          [xx, 1.014, z + 0.905],
          [xx, 1.046, z + 0.565],
          [xx, 1.011, z + 0.376],
          [xx, 0.611, z + 0.328],
        ])
        k.pipe(m.tray, 0.022, [
          [xx, 0.58, z - 0.946],
          [xx, 1.02, z - 0.916],
          [xx, 1.045, z - 0.692],
          [xx, 0.984, z - 0.441],
          [xx, 0.613, z - 0.41],
        ])
      }
      k.box(m.iron, a.x, a.y, z - 1.164, 0.791, 0.643, 0.086)
      k.sign(this.charts[n - 1].material, a.x, a.y, a.z, 0.673, 0.551)
      k.box(m.bar, a.x, 2.48, z - 1.15, 0.856, 0.419, 0.058)
      const room = label(
        pad(n) + ' 床',
        'ICU  /  B',
        '#1a302f',
        '#fff1c5',
        384,
        192,
      ) as T.MeshStandardMaterial
      k.sign(room, x, 3.45, z, 1.38, 0.64, (-s * PI) / 2)
      for (const j of [-1, 1]) k.rod(m.steel, x, 4.43, z + j * 0.54, 0.016, 1.32)
      room.emissiveMap = room.map
      room.emissive.set(0xa58861)
      for (const d of [1, -1]) k.sign(room, a.x, 2.48, z - 1.15 + d * 0.031, 0.814, 0.387, d < 0 ? PI : 0)
      k.rod(m.bar, px + s * 0.162, 0.729, z - 1.024, 0.039, 1.45)
      k.box(m.iron, px + s * 0.085, 0.967, z - 0.927, 0.32, 0.034, 0.056, 0, s * 0.83)
      k.box(m.iron, px, 1.48, z - 0.89, 0.66, 0.059, 0.448, 0, -s * 0.96)
      k.pipe(m.black, 0.011, [
        [px, 1.62, z - 0.72],
        [px - s * 0.1, 1.05, z - 0.35],
        [px - s * 0.28, 1.07, z - 0.21],
        [px - s * 0.41, 0.91, z - 0.28],
      ])

      for (let i = 0; i < 6; i++) {
        const zz = z - 1.88 + 0.748 * i,
          open = i % 4 === 1
        k.box(m.iron, 12.52 * s, 1.23, zz, 0.849, 2.43, 0.733)
        k.box(enamel, 12.088 * s, 1.29, zz, 0.06, 2.21, 0.695)
        k.box(m.steel, 12.036 * s, 1.32, zz + 0.19, 0.064, 0.155, 0.045)
        for (let f = 0; f < 4; f++) k.box(m.black, 12.047 * s, 2.18 - 0.045 * f, zz, 0.05, 0.017, 0.43)
        if (open) marks.sign(m.blood[1], 12.04 * s, 1.75, zz, 0.568, 0.87, (-s * PI) / 2)
      }
      for (const j of [-1, 1]) k.rod(m.bar, x - s * 0.08 + j * 0.31, 4.571, z, 0.012, 1.023)
      tubeLight(k, m, x, 4.05, z, bedColor(n, m))
      globe(x, 3.87, z, 0xffdfad, 3.75, 0.22)
      this.pools.push({ x, z, colour: [0xb7dcc7, 0xe4ca96, 0x8dd6e5, 0xfc6a38, 0x92b6b7, 0xfab670][n - 1] })
    }
    for (const [i, z] of [13.48, 9.96, 5.28, 0.04, -5, -25.85, -30.86].entries()) {
      for (const x of [-0.91, 0.91]) k.rod(m.bar, x, 4.621, z, 0.015, 0.89)
      tubeLight(k, m, 0, 4.56, z, i === 3 ? m.iron : glow)
      if (i !== 3) {
        globe(0, 3.95, z, 0xaffff1, 4.38, 0.33)
        this.pools.push({ x: 0, z, colour: i === 4 ? 0xa3cbd2 : 0xa9f7ea })
      }
      if (i === 1 || i === 3 || i === 5) {
        const a = i === 1 ? '01　←　急诊　→　02' : i === 3 ? '03　←　住院　→　04' : '05　←　隔离　→　06'
        k.box(m.bar, 0, 4.019, z, 3.68, 0.555, 0.115)
        const card = label(
          a,
          'OBSERVATION    /    ' + (i === 1 ? '南区' : i === 3 ? '中区' : '北区'),
          '#153631',
          '#f5edcf',
        ) as T.MeshStandardMaterial
        card.emissive.set(0x948264)
        card.emissiveMap = card.map
        k.sign(card, 0, 4.019, z + 0.063, 3.55, 0.56)
        k.sign(
          label(a.slice(-2) + '　←　留观　→　' + a.slice(0, 2), '观察病区'),
          0,
          4.019,
          z - 0.063,
          3.55,
          0.56,
          PI,
        )
        for (const s of [-1, 1]) k.rod(m.steel, s * 1.39, 4.563, z, 0.013, 1.021)
      }
    }
    // A fallen ceiling closes the central span. The flooded transfer gallery skirts it to the west.
    for (const [x, z] of [
      [0, -9.8],
      [-5.6, -10],
      [-5.6, -14.5],
      [-5.6, -19],
      [0, -19],
      [0, -22],
    ]) {
      tubeLight(k, m, x, 4.22, z, z === -14.5 ? m.red : m.bulb)
      for (const s of [-1, 1]) k.rod(m.bar, x + s * 0.92, 4.65, z, 0.014, 0.91)
      this.pools.push({ x, z, colour: z === -14.5 ? 0xff703b : 0x8ad8dc })
      globe(x, 4.06, z, 0xa4d3cc, 2.8, 0.23)
    }
    for (const x of [-7.22, -3.98]) {
      for (let n = 0; n <= 6; n++) k.rod(m.bar, x, 0.99, -11.65 - n * 0.95, 0.04, 1.75)
      for (const y of [1.32, 1.83]) k.rod(m.tray, x, y, -14.5, 0.046, 5.88, 'z')
    }
    for (const [x, z, yaw, name, sub] of [
      [0, -11.63, 0, '←　隔离病区', '05   /   06     TRANSFER'],
      [-5.6, -20.53, 0, '隔离病区　→', '05   /   06     ISOLATION'],
      [0, -17.37, PI, '住院部　→', '01   —   04     RETURN'],
      [-5.6, -8.46, PI, '←　住院部', '01   —   04     RETURN'],
    ] as const) {
      const card = label(name, sub, '#40271c', '#ffe7b1') as T.MeshStandardMaterial
      card.emissiveMap = card.map
      card.emissive.set(0xb18c68)
      k.sign(card, x, 3.68, z, 2.74, 0.64, yaw)
      k.box(m.iron, x, 3.68, z - 0.08 * Math.cos(yaw), 2.84, 0.74, 0.12)
      for (const s of [-1, 1]) k.rod(m.bar, x + s * 1.13, 4.54, z, 0.016, 1.08)
    }
    for (let i = 0; i < 9; i++) {
      const x = -2.7 + i * 1.6
      k.box(m.block, x, 0.77, -14.59, 1.52, 0.27, 4.43, 0.26 + 0.31 * rng(), 0.08 * rng(), 0.26 * rng())
      k.pipe(m.black, 0.03, [
        [x, 5, -13],
        [x + 0.48, 3.27, -13.43],
        [x - 0.12, 1.16 + rng(), -13.54],
      ])
      for (let j = 0; j < 4; j++) k.rod(m.rust, x + 0.22 * j, 0.89, -13.27, 0.024, 2.35, 'z')
    }
    const sign = label('留观登记', '门禁按床号顺排　01 → 06', '#1c332e', '#f4eaca')
    for (const s of [-1, 1]) {
      k.box(m.tile, s * 1.57, 0.42, 5, 0.56, 0.84, 0.84)
      k.box(m.iron, s * 1.57, 0.9, 5, 0.57, 0.14, 0.88)
      k.sign(sign, s * 1.57, 1.96, 5 + s * 0.45, 0.96, 0.28, s === 1 ? 0 : PI)
      k.box(m.bar, s * 1.57, 1.96, 5 + s * 0.41, 1.02, 0.33, 0.068)
      k.rod(m.steel, s * 1.57, 1.42, 5 + s * 0.41, 0.014, 0.94)
      k.box(m.iron, s * 1.57, 1.088, 5, 0.42, 0.346, 0.462)
      k.box(m.glass, s * 1.57, 1.359, 5, 0.51, 0.314, 0.12)
      k.box(m.black, s * 1.57, 1.361, 5.07, 0.46, 0.267, 0.024)
      k.sign(
        label(
          s < 0 ? '离 线' : '04  /  呼叫',
          '',
          s < 0 ? '#122323' : '#6d2717',
          s < 0 ? '#a3d7c4' : '#ffdd9c',
          256,
          112,
        ),
        s * 1.57,
        1.361,
        5.085,
        0.392,
        0.177,
      )
      k.box(m.iron, s * 1.57, 0.98, 5.34, 0.485, 0.059, 0.232)
      if (s < 0) furnish(scene, props[1], s * 2.85, 1.23, 4.85, 0.49, 0.234, 0.32, PI * 0.22, 0x83a595)
      furnish(scene, props[0], s * 3.52, 0.01, -4.12, 0.785, 1.14, 1.181, s * 0.51, 0x918e74)
      k.pipe(m.rust, 0.055, [
        [s * 3.51, 4.64, -4.58],
        [s * 3.51, 2.74, -4.51],
        [s * 3.86, 2.33, -4.51],
        [s * 4.31, 2.05, -4.51],
      ])
      k.sign(
        label('涉水勿停', '听见声音，它就会来。', '#62291b', '#ffe9bc'),
        s * 3.3,
        2.87,
        15.409,
        0.644,
        0.456,
      )
    }
    const alarm = label('留 观 记 录', '水位仍在上升。别踩那些会动的。', '#483126', '#ffdfa4')
    k.sign(alarm, -3.3, 2.874, 5.39, 0.649, 0.507)
    // Rolled charts, ampoules and abandoned treatment kits cluster around the drains.
    for (const [i, p] of platforms.filter((p) => p.kind === 'trolley' || p.kind === 'bench').entries()) {
      const x = p.x + 0.38 * (i % 2 ? 1 : -1),
        z = p.z - 0.37
      if (i % 3 === 1) {
        k.box(m.old, x, p.h + 0.031, z, 0.28, 0.054, 0.198, 0, 0.23)
        k.box(m.tray, x, p.h + 0.067, z, 0.251, 0.012, 0.181, 0, 0.23)
        for (let j = 0; j < 4; j++) {
          k.rod(m.white, x - 0.09 + 0.054 * j, p.h + 0.102, z, 0.017, 0.065)
          k.rod(m.glass, x - 0.09 + 0.054 * j, p.h + 0.141, z, 0.018, 0.019)
        }
      } else if (i % 3 === 0) {
        k.flat(m.blood[2], x, z, 0.282, 0.42, 0.45, p.h + 0.013)
      }
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 9; j++) {
        const z = -15.5 + j * 3.5 + rng(),
          x = s * (9.89 + rng() * 1.49)
        marks.flat(m.grime, x, z, 1.54, 1.5, rng(), 0.419)
        for (let i = 0; i < 3; i++) {
          const px = x + rng() * 0.64,
            pz = z + rng() * 0.83
          k.box(m.white, px, 0.418, pz, 0.153 + rng() * 0.126, 0.01, 0.142 + rng() * 0.197, 0, rng() * 3)
          marks.flat(m.blood[1], px, pz, 0.108, 0.17, rng(), 0.425)
        }
      }
    k.done(scene)
    marks.done(scene)
    scene.add(new T.HemisphereLight(0xb5d5de, 0x795044, 0.49), ...this.lamps)
    const sun = new T.DirectionalLight(0xb2d7db, 0.53)
    sun.position.set(-6, 8, 4)
    scene.add(sun)
  }
  update(g: Hospital) {
    this.observation.update(g)
    const dist = (p: { x: number; z: number }) => Math.hypot(p.x - g.x, p.z - g.z)
    this.charts.forEach((c, i) => c.write(dist(beds[i]) < 3.32 ? g.data.code[i] : '⋯'))
    this.extras.forEach(({ group, x, z }) => (group.visible = dist({ x, z }) < 21))
    this.pools.sort((a, b) => dist(a) - dist(b))
    this.lamps.forEach((light, i) => {
      const p = this.pools[i]
      light.position.set(p.x, 3.74, p.z)
      light.color.set(p.colour)
      light.intensity =
        (p.x ? 14.8 : 17.4) *
        (p.z < 0 && p.x > 0 && !g.settings.noFlash && Math.sin(g.age * 2.8) > 0.96 ? 0.36 : 1)
    })
  }
}
function bedColor(n: number, m: Palette) {
  return n === 4 ? m.red : m.bulb
}
