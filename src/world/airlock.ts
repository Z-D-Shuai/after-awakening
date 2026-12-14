import * as T from 'three'
import { Kit, label, solid, basic, V, PI, type Palette } from './craft'
import { type Hospital, propSpot } from '../game/hospital'
import { portal as z } from '../game/wardPlan'
import { smooth } from '../game/config'
import type { Body } from '../actors/body'

export class Airlock {
  leaves: T.Group[] = []
  axe: T.Group
  lamp = new T.PointLight(0xff7654, 7, 5, 1.62)
  spill = new T.PointLight(0xffc07e, 1.2, 2.38, 1.68)
  signal = basic(0xff3519)
  constructor(scene: T.Scene, m: Palette) {
    const k = new Kit(),
      red = solid(0xaf2e1b, 0.42, 0.33)
    red.bumpMap = m.rust.roughnessMap
    red.bumpScale = 0.033
    for (const s of [-1, 1]) {
      k.box(m.wall, s * 7.48, 2.58, z, 12.02, 5.16, 0.41)
      k.box(m.tile, s * 7.48, 1.19, z + 0.214, 12.02, 2.38, 0.041)
      k.box(m.door, s * 1.66, 1.9, z, 0.41, 3.82, 0.82)
      k.box(m.rust, s * 1.435, 1.84, z, 0.118, 3.68, 0.79)
      k.box(m.tile, s * 1.58, 2.3, z - 3.24, 0.21, 4.6, 6.38)
      k.sign(m.hazard, s * 1.591, 1.88, z + 0.425, 0.182, 3.37)
      k.rod(m.rust, s * 2.17, 2.08, z + 0.33, 0.062, 4.16)
      k.rod(m.iron, s * 2.17, 4.16, z + 0.33, 0.102, 0.12)
      k.box(m.bar, s * 1.25, 2.93, z - 0.65, 0.193, 0.78, 0.218)
      k.box(m.bulb, s * 1.25, 2.91, z - 0.771, 0.089, 0.553, 0.054)
      k.sign(
        label(
          s < 0 ? '请核对床头记录' : '由小到大，依次输入',
          '01   /   02   /   03   /   04   /   05   /   06',
        ),
        s * 3.64,
        2.31,
        z + 0.28,
        2.18,
        0.84,
      )
      const gate = new Kit()
      gate.box(m.door, s * 0.765, 1.82, 0, 1.526, 3.56, 0.218)
      for (const face of [-1, 1]) {
        const d = face * 0.117
        gate.box(m.bar, s * 0.73, 1.9, d, 1.209, 3.09, 0.046)
        gate.box(m.door, s * 0.73, 1.87, d + face * 0.035, 1.123, 2.84, 0.04)
        gate.box(m.iron, s * 0.067, 1.84, d + face * 0.041, 0.107, 3.42, 0.061)
        for (const y of [0.72, 1.16, 2.45, 3, 3.21])
          gate.box(m.steel, s * 0.757, y, d + face * 0.071, 1.31, 0.064, 0.028)
        for (let i = 0; i < 13; i++)
          gate.rod(m.tray, s * 0.067, 0.43 + 0.239 * i, d + face * 0.081, 0.014, 0.014, 'z')
        gate.sign(m.hazard, s * 0.184, 1.89, face * 0.196, 0.094, 2.78, face > 0 ? 0 : PI)
        gate.sign(m.blood[1], s * 0.55, 2.11, face * 0.197, 0.646, 1.33, face > 0 ? 0 : PI)
        gate.rod(m.tray, s * 0.33, 1.82, face * 0.242, 0.028, 0.65)
        for (const y of [1.52, 2.12]) gate.rod(m.iron, s * 0.33, y, face * 0.215, 0.04, 0.116, 'z')
      }
      if (s === 1) {
        gate.box(m.iron, 0.215, 1.51, 0.278, 0.397, 0.66, 0.162)
        gate.box(m.black, 0.215, 1.493, 0.369, 0.351, 0.547, 0.047)
        gate.sign(label('01 → 06', '', '#082d28', '#a3eeca', 264, 96), 0.215, 1.677, 0.396, 0.291, 0.103)
        for (let i = 0; i < 12; i++)
          gate.box(
            i === 11 ? this.signal : m.tray,
            0.117 + (i % 3) * 0.097,
            1.562 - 0.094 * Math.floor(i / 3),
            0.401,
            0.074,
            0.067,
            0.021,
          )
      }
      this.leaves.push(gate.done(scene))
    }
    k.box(m.wall, 0, 4.36, z, 3.09, 1.69, 0.62)
    k.box(m.iron, 0, 3.65, z, 3.73, 0.45, 0.91)
    k.box(m.black, 0, 2.24, z - 6, 3.3, 4.48, 0.2)
    k.box(m.floor, 0, 0.346, z - 3.18, 3, 0.328, 6.02)
    k.box(m.block, 0, 4, z - 3.18, 3, 0.32, 6.02)
    k.rod(this.signal, 0, 3.721, z + 0.568, 0.088, 0.32)
    const sign = label(
      '电子隔离门',
      'B   /   NEGATIVE  PRESSURE',
      '#48261b',
      '#fff0ce',
    ) as T.MeshStandardMaterial
    sign.emissiveMap = sign.map
    sign.emissive.set(0xecd5ad)
    k.sign(sign, 0, 4.39, z + 0.505, 3.23, 0.8)
    k.box(m.iron, 0.722, 1.035, z - 0.192, 0.837, 0.983, 0.088)
    k.box(red, 0.723, 1.039, z - 0.25, 0.814, 0.945, 0.023)
    k.sign(label('消 防', '', '#912519', '#fff5da', 348, 120), 0.895, 1.392, z - 0.266, 0.359, 0.11, PI)
    k.done(scene)
    const prop = new Kit()
    prop.rod(red, 0, 0.01, 0, 0.028, 0.739, 'y', 18)
    prop.rod(m.black, 0, -0.234, 0, 0.032, 0.249)
    prop.rod(m.iron, 0, 0.29, 0, 0.04, 0.104)
    const profile = new T.Shape()
    profile.moveTo(-0.125, 0.24)
    profile.lineTo(0.045, 0.238)
    profile.lineTo(0.186, 0.162)
    profile.quadraticCurveTo(0.213, 0.271, 0.169, 0.394)
    profile.lineTo(0.047, 0.343)
    profile.lineTo(-0.125, 0.354)
    profile.closePath()
    prop.add(
      new T.ExtrudeGeometry(profile, {
        depth: 0.062,
        bevelSegments: 2,
        bevelSize: 0.009,
        bevelThickness: 0.006,
      }),
      red.clone(),
      0,
      0,
      -0.031,
    )
    prop.box(m.tray, 0.179, 0.281, 0, 0.024, 0.193, 0.073, -0.076)
    this.axe = prop.done(scene)
    this.lamp.position.set(0, 3.45, z + 1.12)
    this.spill.position.set(0.48, 1.32, z - 0.85)
    scene.add(this.lamp, this.spill)
  }
  update(g: Hospital, player: Body) {
    const t = g.time,
      cut = g.stage === 'rescue',
      power = g.data.cp === 3
    this.lamp.color.set(power ? 0xbcddc1 : 0xff6041)
    this.lamp.intensity = power ? 8 : 6 + Math.sin(g.age * 3)
    this.signal.color.set(power ? 0x5cf3ad : 0xff3c16)
    this.spill.intensity = g.finish ? 1.36 : 0.72
    this.leaves.forEach((b, i) => b.position.set((i * 2 - 1) * g.gap, 0, z))
    const pick = cut ? smooth((t - 0.27) / 0.49) : 0,
      raise = cut ? smooth((t - 0.7) / 0.93) : 0
    const strike = cut ? smooth((t - 1.98) / 0.29) : 0,
      drop = cut ? smooth((t - 2.42) / 0.78) : 0
    const a = this.axe
    a.visible = drop < 1
    a.position.set(propSpot.x, propSpot.y, propSpot.z)
    a.rotation.set(0.02, 0.08, -0.43, 'YXZ')
    if (!g.finish) return
    const effort = g.mode ? Math.sin(g.age * 12) * 0.047 : 0
    for (const [i, s] of [-1, 1].entries()) {
      const reach = V(s * Math.min(0.486, 0.087 + g.gap), 1.33 + 0.059 * s + effort, 0.557)
      const upper = V(0.08 * s, 1, 0.06)
      if (i === 1 && !cut && g.strain > 4.3)
        reach.lerp(V(0.37, 1.01, 0.064), smooth((-0.09 - g.pitch) / 0.49))
      if (i === 1 && cut) {
        const low = V(propSpot.x, 0.712, 0.451),
          high = V(0.244, 1.543, 0.543)
        reach
          .lerp(low, pick)
          .lerp(high, raise)
          .lerp(V(0.033, 1.116, 0.576), strike)
          .lerp(V(0.35, 0.91, 0.087), drop)
        upper.lerp(V(0.12, 0.32, 1), pick)
      }
      if (i === 0 && cut) reach.lerp(V(-0.238, 1.19, 0.14), smooth((t - 1.62) / 0.53))
      player.hand(i, reach, upper, V(-s, 0.22, -0.11), cut && i === 1 ? 0.71 : 0.09)
    }
    if (cut && t > 0.53) {
      player.node.updateMatrixWorld(true)
      const grip = player.arms[1].wrist.getWorldPosition(V())
      grip.z += 0.114
      grip.y += 0.077
      a.position.lerp(grip, smooth((t - 0.53) / 0.36))
      a.rotation.set(0.02 - 0.68 * raise + 1.78 * strike, 0.08 + 0.39 * raise, -0.43 + 0.25 * raise, 'YXZ')
    }
  }
}
