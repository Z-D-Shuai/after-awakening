import * as T from 'three'
import { Bays } from './bays'
import { recoveryRoom } from './infirmary'
import { Blood } from './blood'
import { Airlock } from './airlock'
import { WardCast } from '../actors/wardCast'
import type { Palette } from './craft'
import type { Hospital } from '../game/hospital'
import { smooth } from '../game/config'
export class HospitalView {
  scene = new T.Scene()
  bays: Bays
  blood: Blood
  room: ReturnType<typeof recoveryRoom>
  cast: WardCast
  lock: Airlock
  fill = new T.PointLight(0xffe0ba, 1, 4.68, 1.58)
  constructor(m: Palette, people: T.Object3D[], props: T.Object3D[]) {
    const scene = this.scene
    this.room = recoveryRoom(scene, m, props)
    this.bays = new Bays(scene, m, props)
    this.cast = new WardCast(scene, m, people, props)
    this.blood = new Blood(scene, m)
    this.lock = new Airlock(scene, m)
    scene.add(this.fill)
  }
  update(g: Hospital, c: T.PerspectiveCamera) {
    const s = g.settings,
      t = g.age,
      bump = g.impact * s.shake,
      walking = s.shake * g.running
    const distortion = g.stage === 'rescue' ? smooth((g.time - 4.05) / 2.48) : 0
    c.position.set(
      g.x + 0.028 * walking * Math.cos(g.stride),
      g.y +
        g.height +
        0.028 * walking * Math.cos(g.stride * 2) +
        0.004 * Math.sin(t * 2.76) +
        bump * 0.023 * Math.sin(t * 42),
      g.z,
    )
    c.rotation.set(
      g.pitch + 0.024 * bump * Math.sin(t * 37),
      g.yaw + 0.018 * bump * Math.sin(t * 59),
      g.roll + 0.017 * walking * Math.sin(g.stride) + 0.048 * bump * Math.sin(t * 34),
      'YXZ',
    )
    c.fov =
      s.fov +
      2 * g.running -
      5 * (g.stage === 'infusion' ? 1 : 0) +
      s.shake * distortion * 15 * Math.sin(t * 4)
    c.updateProjectionMatrix()
    // The shared camera stays parented to the prison scene, which is not drawn here.
    c.updateMatrixWorld(true)
    this.fill.position.copy(c.position)
    this.fill.intensity = g.stage === 'infusion' ? 0.34 : g.finish ? 1.51 : 1.04
    this.room(g)
    this.cast.update(g)
    this.lock.update(g, this.cast.patient)
    this.bays.update(g)
    this.blood.update(t, g.waves, s.lowBlood, s.quality)
  }
}
