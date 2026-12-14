import * as T from 'three'
import { Body } from './body'
import { Bedside } from './bedside'
import { Kit, V, PI, solid, type Palette } from '../world/craft'
import { clamp, mix, smooth } from '../game/config'
import { bodies, portal } from '../game/wardPlan'
import type { Hospital } from '../game/hospital'
export class WardCast {
  patient: Body
  brute: Body
  drowned: Body
  transfer: Body
  corpses: Body[] = []
  bedside: Bedside
  constructor(scene: T.Scene, m: Palette, templates: T.Object3D[], props: T.Object3D[]) {
    const create = (id: number, tint = 0xffffff) => {
      const b = new Body(templates[id], m, ['host', 'patient', 'warden', 'orderly', 'veil'][id], tint)
      b.node.rotation.order = 'YXZ'
      scene.add(b.node)
      return b
    }
    this.patient = create(1)
    this.bedside = new Bedside(scene, m, props)
    this.brute = create(2, 0xdea997)
    this.brute.node.scale.set(1.44, 1.546, 1.49)
    const strap = new Kit()
    strap.pipe(m.old, 0.037, [
      [-0.22, 0.02, 0.157],
      [-0.32, -0.084, 0.157],
      [-0.371, -0.242, 0.129],
      [-0.274, -0.462, 0.21],
    ])
    strap.sign(m.blood[1], -0.069, 0.023, 0.206, 0.39, 0.579)
    strap.done(this.brute.bones.spine02)
    this.brute.bones.lowerarm01R.scale.y = 0.6
    this.drowned = create(4, 0x8fb7ad)
    this.drowned.node.scale.set(1.27, 0.99, 1.12)
    this.drowned.bones.lowerarm01L.scale.y = 1.17
    this.drowned.bones.lowerarm01R.scale.y = 1.17
    const slime = solid(0x4b6456, 0.29, 0.04)
    slime.map = m.wall.map
    const kelp = new Kit()
    for (let i = -3; i <= 3; i++)
      kelp.pipe(slime, 0.009, [
        [i * 0.031, 0.149, -0.054],
        [i * 0.038, 0.106, -0.126],
        [i * 0.046, -0.082, -0.136],
        [i * 0.056, -0.199 - 0.034 * Math.sin(i * 6), -0.078],
      ])
    kelp.done(this.drowned.bones.head)
    this.drowned.node.traverse((o) => {
      if (o instanceof T.SkinnedMesh) {
        o.material.roughness = 0.36
        o.material.metalness = 0.08
      }
    })
    this.transfer = create(3, 0x93a699)
    for (const [i] of bodies.entries()) this.corpses.push(create(i % 2 ? 0 : 3, i % 2 ? 0xa6b3a9 : 0xb49a83))
  }
  update(g: Hospital) {
    const a = this.patient,
      t = g.age,
      st = g.stage,
      f = g.time
    // A brief pull across the flooded threshold teaches the water rule before control returns.
    const victim = this.transfer
    victim.node.visible = st === 'rise' && f < 2.94
    if (victim.node.visible) {
      const drag = smooth((f - 1.42) / 1.12),
        sink = smooth((f - 2.08) / 0.71)
      victim.node.position.set(-0.36 + drag * 1.62 + sink * 0.51, 0.442 + 0.065 * drag - 0.89 * sink, 13.43)
      victim.node.rotation.set(-PI / 2 - 0.33 * sink, -PI / 2, 0.13 * drag)
      victim.pose(t, { limp: 0.53, lean: 0.06, reach: 0.14 + 0.27 * drag, tilt: 0.24 })
    }
    const onBed = st === 'infusion' || (st === 'rise' && f < 0.67)
    this.bedside.node.visible = g.z > 5
    if (this.bedside.node.visible) this.bedside.update(a, g, onBed)
    a.node.visible = !(
      (st === 'death' && f > 0.95) ||
      (st === 'rise' && f >= 0.67 && f < 1.3) ||
      (st === 'cross' && f < 3.24)
    )
    if (!onBed && a.node.visible) {
      const yaw = g.finish ? PI : g.yaw,
        shift = g.finish
          ? 0.115 + 0.224 * smooth((-g.pitch - 0.22) / 0.66)
          : 0.127 + 0.147 * smooth((-g.pitch - 0.34) / 0.92)
      a.node.position.set(g.x + shift * Math.sin(yaw), g.y, g.z + shift * Math.cos(yaw))
      a.node.rotation.set(0, yaw + PI, 0)
      const lean = st === 'rescue' ? 1.04 * smooth(f / 0.68) * (1 - smooth((f - 0.64) / 0.9)) : 0
      a.node.position.y -= lean * 0.39
      a.pose(t, { run: g.stride, walk: g.running, lean, kick: g.grounded ? 0 : 0.49, curl: 0.19 })
      if (st === 'keypad' || st === 'approachPanel' || st === 'withdraw') {
        const reach = st === 'keypad' ? 1 : st === 'approachPanel' ? smooth(f / 0.61) : 1 - smooth(f / 0.49)
        a.hand(
          0,
          V(-0.19, mix(1.02, 1.337, reach), mix(0.18, 0.57, reach)),
          V(0.07, -1 + 1.6 * reach, reach),
          V(0.88, 0.1, 0.12),
          0.33,
        )
      }
      if (st === 'death' || st === 'rise' || g.wet || !g.grounded) {
        for (const [i, s] of [-1, 1].entries()) {
          const raised = st === 'death' || !g.grounded
          a.hand(
            i,
            V(
              s * (raised ? 0.348 : 0.293),
              (raised ? 1.39 : 1.14) + 0.073 * Math.sin(9 * t + s),
              0.37 + 0.12 * Math.cos(7 * t + s),
            ),
            V(s * 0.24, raised ? 1 : -0.36, 0.62),
            V(-s, 0.082, 0.07),
            0.25,
          )
        }
      }
    }
    const w = this.brute,
      close = st === 'cross' && f > 2.42,
      cut = st === 'rescue'
    w.node.visible = (close || g.finish) && (!cut || f < 3.26)
    if (w.node.visible) {
      const arrive = close ? smooth((f - 2.5) / 1.61) : 1,
        back = cut ? smooth((f - 2.28) / 0.79) : 0
      const force = clamp(arrive - back)
      w.node.position.set(0.096, 0.08, portal + mix(6.7, 1.266, arrive) + back * 1.26)
      w.node.rotation.set(-0.053, PI + 0.036 * Math.sin(t * 4), 0.067 * Math.sin(t * 3))
      w.pose(t, {
        run: t * 7,
        walk: 1 - arrive,
        lean: 0.21 + 0.34 * force,
        attack: force,
        limp: 0.55,
        tilt: -0.08 + 0.079 * Math.cos(8 * t),
      })
      w.hand(
        1,
        V(0.211, 1.04 + 0.038 * Math.sin(11 * t), 0.802 - 0.33 * back),
        V(-0.47, 0.71, 0.54),
        V(-1, 0, 0),
        0.49,
      )
    }
    const d = this.drowned,
      foe = g.foe
    d.node.visible = foe.mode !== 'dormant'
    if (d.node.visible) {
      const attack = foe.mode === 'attack' ? smooth(foe.time / 0.23) : st === 'death' ? 1 : 0
      const rise =
        foe.mode === 'alert'
          ? smooth(foe.time / 0.21)
          : foe.mode === 'retreat'
            ? 1 - smooth(foe.time / (foe.lane ? 0.74 : 1.6))
            : 1
      d.node.position.set(
        foe.x - 0.31 * attack * Math.sin(foe.yaw),
        -1.15 +
          0.52 * rise +
          0.49 * attack +
          (foe.lane ? 0.18 * rise * (1 - attack) : 0) +
          0.038 * Math.cos(t * 8),
        foe.z - 0.31 * attack * Math.cos(foe.yaw),
      )
      d.node.rotation.set((foe.lane ? 0.11 : 0.241) * (1 - attack), foe.yaw, 0.143 * Math.cos(t * 4))
      d.pose(t, {
        run: foe.stride,
        walk: 0.67,
        lean: 0.69 - 0.25 * attack,
        attack,
        reach: 0.56 + 0.43 * attack,
        head: 0.23 * Math.sin(t * 5),
        tilt: -0.42,
        curl: 0.3,
      })
      for (const [i, s] of [-1, 1].entries()) {
        d.hand(
          i,
          V(
            s * 0.347,
            1.12 + 0.13 * Math.sin(foe.stride + s) + 0.271 * attack,
            0.611 + 0.16 * s * Math.sin(foe.stride),
          ),
          V(s * 0.12, -0.32 + attack, 1),
          V(-s, 0.2, 0.09),
          0.34,
        )
      }
    }
    for (const [i, b] of this.corpses.entries()) {
      const p = bodies[i],
        trap = g.traps.includes(i),
        grab = g.cause === 'body' && i === g.caught
      b.node.visible = Math.hypot(g.x - p.x, g.z - p.z) < 16
      if (!b.node.visible) continue
      const up = grab ? smooth(f / 0.49) : 0,
        sink = grab ? smooth((f - 0.74) / 0.81) : 0
      const twitch = trap ? Math.pow(Math.max(0, Math.sin(t * 2.43 + i * 3)), 12) : 0
      b.node.position.set(
        p.x,
        0.427 + 0.025 * Math.sin(t * 2 + i) - 0.439 * sink - 0.121 * up,
        p.z + 0.814 - 0.11 * up,
      )
      b.node.rotation.set(-PI / 2 + 0.038 * twitch + 0.32 * up, 0, 0.013 + 0.038 * twitch)
      b.pose(0, {
        tilt: 0.12 * twitch - 0.36 * up,
        lean: 0.23 * up,
        head: (i % 2 ? 1 : -1) * (0.57 - 0.48 * up),
        limp: 0.051,
      })
      for (const [j, s] of [-1, 1].entries()) {
        const reach = V(s * 0.311, 1.01 + 0.066 * s, 0.045 + twitch * 0.119)
        if (grab) {
          b.node.updateMatrixWorld(true)
          const ankle = b.node.worldToLocal(V(g.x + 0.112 * s, g.y + 0.197, g.z))
          reach.lerp(ankle, up)
        }
        b.hand(j, reach, V(0.1 * s, -1, 0.043 + 0.58 * up), V(-s, 0.15, 0.27), 0.26 + 0.46 * up)
      }
    }
  }
}
