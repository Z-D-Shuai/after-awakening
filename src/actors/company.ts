import { sprint, interlock } from '../game/pace'
import * as T from 'three'
import { Body, castAssets } from './body'
import { V, type Palette } from '../world/craft'
import { B, clamp, rows, mix, smooth } from '../game/config'
import { breach, type Prison } from '../game/prison'
export class Company {
  prisoners: Body[] = []
  mob: Body[] = []
  bodies: Body[] = []
  brute: Body
  avatar: Body
  constructor(
    public scene: T.Scene,
    m: Palette,
    templates: Awaited<ReturnType<typeof castAssets>>,
  ) {
    const spawn = (type: number, tint = 0xffffff) => {
      const body = new Body(templates[type], m, ['host', 'patient', 'warden', 'orderly', 'veil'][type], tint)
      body.node.rotation.order = 'YXZ'
      scene.add(body.node)
      return body
    }
    const shades = [0x9ca09c, 0xf5c09b, 0xc7d8c9, 0xb2b7c5, 0x9f7564]
    for (let i = 0; i < 10; i++) {
      const b = spawn([3, 0, 3, 4, 4, 3, 0, 3, 4, 0][i], shades[(i * 7) % 5])
      b.node.scale.set(0.88 + (i % 4) * 0.081, 0.92 + (i % 5) * 0.037, 1)
      b.variant(i + 4)
      this.prisoners.push(b)
    }
    for (let i = 0; i < 8; i++) {
      const b = spawn([3, 0, 4, 3, 0, 0, 3, 4][i], shades[(i + 2) % 5])
      b.variant(i)
      b.node.scale.set(1 + (i % 4) * 0.054, 1 - (i % 3) * 0.058, 1)
      this.mob.push(b)
    }
    for (let i = 0; i < 5; i++) this.bodies.push(spawn(i % 2 === 0 ? 3 : 0, i === 4 ? 0xdabca2 : 0xa88f7e))
    this.avatar = spawn(1)
    this.brute = spawn(2, 0xeed3bf)
    this.brute.node.scale.set(1.44, 1.546, 1.49)
  }
  player(g: Prison, t: number) {
    const a = this.avatar,
      st = g.stage,
      f = g.time
    const slip = st === 'slip' || st === 'grip' || st === 'kick'
    const push = ['door', 'wake', 'lock', 'pry', 'open', 'rush'].includes(st)
    let yaw = g.yaw
    if (push) yaw = 0
    if (slip) yaw = -Math.PI
    if (st === 'slip') yaw = -Math.PI + 0.58 * smooth(f / 1.73) * (1 - smooth((f - 3.38) / 0.68))
    if (st === 'kick') yaw = -Math.PI + 1.47 * smooth((f - 0.43) / 0.53) * (1 - smooth((f - 1.34) / 0.6))
    const shift = push
      ? 0.074
      : slip
        ? 0.137 +
          0.115 *
            (st === 'grip' ? 1 : st === 'slip' ? smooth((f - 3.16) / 0.975) : 1 - smooth((f - 1.02) / 0.77))
        : 0.135 + 0.146 * smooth((-g.pitch - 0.45) / 0.75)
    a.node.position.set(g.x + Math.sin(yaw) * shift, g.y, g.z + Math.cos(yaw) * shift)
    a.node.rotation.set(0, yaw + Math.PI, 0)
    // The waking camera rises through chest height before the standing rig can safely appear.
    a.node.visible = !((st === 'death' && f > 0.3) || (st === 'trap' && f > 5.48) || st === 'wake')
    if (!a.node.visible) return
    const kicking =
      st === 'grip'
        ? 0.64 + 0.19 * Math.sin(f * 10)
        : st === 'kick'
          ? 1.21 * Math.sin(Math.PI * clamp(f / 0.72))
          : st === 'slip'
            ? 0.6 * smooth((f - 3.56) / 0.59)
            : 0
    a.pose(t, {
      run: g.stride,
      walk: g.running * 0.94,
      kick: kicking,
      curl: 0.26,
      lean: st === 'door' ? 0.084 + 0.034 * Math.sin(5 * t) : 0,
    })
    if (push) {
      const reach =
        st === 'door'
          ? 1
          : st === 'lock'
            ? 1 - smooth((f - 0.16) / 1.12)
            : st === 'pry'
              ? smooth(f / 0.54)
              : st === 'open'
                ? 1 - smooth((f - 0.42) / 0.48)
                : st === 'rush'
                  ? smooth(f / 0.73) * (1 - smooth((f - 1.12) / 0.77)) + smooth((f - 5.65) / 1.18)
                  : 0
      for (const [i, s] of [-1, 1].entries()) {
        const pull = st === 'open' || st === 'pry' || (st === 'rush' && f < 2)
        const y =
          (pull ? 1.42 + (st === 'pry' ? 0.036 * Math.sin(t * 14 + s) : 0) : 1.364) +
          (pull ? 0.018 : 0.047) * s +
          0.013 * Math.sin(t * 17 + s)
        const x = pull ? 0.401 + Math.min(0.13, g.gap) : Math.min(0.41, 0.182 + g.gap)
        const z = Math.min(0.645, g.z - (pull ? 0.206 : 0.082)) - 0.022 * (1 - reach)
        a.hand(
          i,
          V(s * mix(0.28, x, reach), mix(1.03, y, reach), mix(0.14, z, reach)),
          pull ? V(0.98 * s, 0.08, 1) : V(0.072 * s, reach * 2 - 1, 0.038),
          pull ? V(-s * 0.37, 1, -0.24) : V(-s, 0.014, 0.025),
          pull ? 0.38 + reach * 0.465 : 0.06,
        )
      }
    }
    if (slip) {
      const bracing =
        st === 'slip'
          ? smooth((f - 0.6) / 1.29) * (1 - smooth((f - 3.6) / 0.46))
          : st === 'kick'
            ? smooth((f - 0.57) / 0.29) * (1 - smooth((f - 1.13) / 0.32))
            : 0
      if (bracing > 0) {
        a.node.updateMatrixWorld(true)
        const d = a.node.worldToLocal(V(0.3, 1.377, B - 0.197))
        a.hand(1, V(0.24, 1.12, 0.09).lerp(d, bracing), V(0.058, 1, 0), V(-0.89, 0.02, -0.4), 0.17)
      }
      const struggle = st === 'grip' ? 1 : st === 'kick' ? 1 - smooth(f / 0.57) : 0
      if (struggle > 0)
        for (const [i, s] of [-1, 1].entries()) {
          a.hand(
            i,
            V(0.37 * s, 1.083 + Math.sin(t * 11 + s) * 0.08, 0.087 + 0.064 * struggle),
            V(-s * 0.144, -0.66, 0.954),
            V(-s, 0.22, -0.11),
            0.47,
          )
        }
    }
    if (st === 'trap' || st === 'death') {
      for (const [i, s] of [-1, 1].entries()) {
        a.hand(
          i,
          V(
            s * (0.242 + 0.11 * Math.sin(t * 4 + s)),
            1.31 + 0.156 * Math.sin(9 * t + s),
            0.41 + 0.106 * Math.sin(t * 6),
          ),
          V(0.26 * s, 1, 0.33),
          V(-s, 0.031, -0.07),
          0.12,
        )
      }
    }
  }
  update(g: Prison, menu: boolean, clock: number, cz: number) {
    const t = menu ? clock : g.age,
      st = g.stage,
      f = g.time
    this.avatar.node.visible = !menu
    if (!menu) this.player(g, t)
    for (const [id, b] of this.prisoners.entries()) {
      const i = id >> 1,
        s = id % 2 ? 1 : -1,
        z = rows[i]
      const breakout = !menu && g.broken[i] >= 0 && s === breach[i]
      // Low quality has no shadow pass. Skip skeletons well behind the camera.
      const behind = g.settings.quality === 0 && !menu && (z - cz) * Math.cos(g.yaw) > 6
      b.node.visible = !behind && Math.abs(z - cz) < 24 && (menu || breakout || (i !== 0 && g.data.cp > 0))
      if (!b.node.visible) continue
      const n = t + id * 147.64
      if (breakout) {
        const u = g.age - g.broken[i],
          r = smooth((u - 0.28) / 0.91)
        const knocked = g.thrown[i] >= 0 ? g.age - g.thrown[i] : 0
        const fall = smooth(knocked / 0.71),
          x = mix(2.39, 0.64, r)
        const crawling = i === 2
        b.node.position.set(
          s * (x + 0.43 * fall),
          0.51 * Math.sin(fall * Math.PI) + 0.164 * fall + (crawling ? 0.31 * r : 0),
          z - 0.71 * fall - 0.29 * r,
        )
        b.node.rotation.set(
          -fall * 1.5 + (crawling ? 0.96 * r : 0),
          -s * 1.57 + s * 0.49 * r - s * fall * 0.83,
          fall * s * 0.58,
        )
        b.pose(n, { lean: 0.38, reach: 1 - fall, walk: r * (1 - fall), run: n * 9, limp: fall })
      } else {
        const since = g.age - g.jolts[id]
        const lunging = !menu && since >= 0 && since < 3.7
        const p = lunging ? smooth(since / 0.29) * (1 - smooth((since - 1.57) / 2.1)) : 0
        const twitch = Math.pow(Math.max(0, Math.cos(n * 1.2)), 32)
        const jitter = Math.sin(n * 2.29) + twitch * 0.54 * Math.sin(n * 22)
        const near = menu && id === 0
        const x = mix(near ? 1.99 : 2.59 + 0.23 * Math.sin(n * 0.54), b.kind === 'orderly' ? 1.965 : 1.91, p)
        const offset = near ? 0.042 : (id % 3 === 0 ? -0.54 : 0.2) * (1 - p) + 0.078 * p * s
        b.node.position.set(x * s, 0.003, z + offset)
        b.node.rotation.set(
          0,
          (-s * PI) / 2 +
            (!menu && i === 1 ? PI - 0.24 * Math.sin(n * 0.47) : 0) +
            (near ? 0.58 : 0.26 * Math.cos(n * 0.82) * (1 - p)),
          0.036 * jitter,
        )
        b.pose(n, {
          lean: near ? 0.23 : 0.16 + p * 0.15 + 0.055 * twitch,
          walk: lunging ? clamp(1 - since / 0.31) : 0,
          run: n * 12,
          limp: (1 - p) * (0.37 + 0.12 * (id % 5)),
          head: near ? 0.48 : i === 1 ? 0.98 * smooth((g.z - 10) / 3.6) : 0.26 * Math.sin(n),
          tilt: 0.112 * jitter - 0.31 * p - (near ? 0.21 : 0),
          reach: near ? 0.68 : p,
          curl: 0.44,
        })
        if (p > 0.1 || near) {
          for (const [idx, side] of [-1, 1].entries()) {
            const goal = near ? 0.481 : x - 1.504 + 0.064 * p
            b.hand(
              idx,
              V(side * 0.248 - 0.078 * p, 1.354 + 0.17 * side + 0.056 * Math.sin(n * 7), goal),
              V(0.16 * side, 0.52, 0.94),
              V(-side, 0.1, 0.031),
              0.58,
            )
          }
        }
      }
    }
    for (const [i, b] of this.mob.entries()) {
      const ending = st === 'trap' || st === 'open'
      const dead = st === 'death' && g.data.cp === 0
      const rushing = st === 'rush'
      b.node.visible =
        !menu && cz < 8 && (st === 'trap' || dead || st === 'door' || (rushing && (i === 0 || f > 5.9)))
      if (b.node.visible && rushing) {
        // He notices the hinge first. The shoulders and feet follow the gaze.
        const notice = smooth((f - 3.13) / 1.07),
          turn = smooth((f - 3.84) / 1.46)
        const running = sprint(f),
          follower = i > 0
        const side = i % 2 ? 1 : -1
        const approach = sprint(f - 0.18 - i * 0.047)
        const progress = follower ? approach : running
        const x = follower
          ? side * mix(1.88 + (i >> 1) * 0.24, 0.275 + (i >> 1) * 0.16, approach)
          : 0.077 * Math.sin(f * 1.67) * (1 - running)
        const z = follower ? mix(-5.08, -0.9 - 0.47 * (i >> 1), approach) : mix(-5.48, -0.377, running)
        const reaching = smooth((f - interlock.impact + 0.42) / 0.42)
        const stride = (follower ? 1 : smooth((f - 5.27) / 0.36)) * (1 - 0.66 * reaching)
        const yaw = follower ? -side * 0.34 : PI * (1 - turn)
        b.node.position.set(x, 0.015, z)
        b.node.rotation.set(0, yaw, follower ? 0 : 0.046 * Math.sin(f * 2.68))
        b.pose(t + i * 3.72, {
          head: follower ? 0 : -1.14 * notice * (1 - turn),
          twist: -0.34 * notice * (1 - turn),
          tilt: 0.19 * (1 - turn) - 0.17 * turn,
          walk: stride,
          run: progress * 16.84 + i * 1.13,
          lean: 0.083 + 0.267 * stride + 0.13 * reaching,
          reach: reaching,
          limp: (1 - turn) * 0.38,
        })
        continue
      }
      if (!b.node.visible) continue
      const n = t + i * 5.33
      const close = st === 'door' ? 1 : st === 'lock' ? 0 : dead ? 1 : smooth((f - 4.12) / 2.86)
      const pull = clamp((0.197 - g.gap) / 0.135)
      let x = i === 0 ? 0 : (i % 2 ? 1 : -1) * (0.275 + (i >> 1) * 0.16)
      let z = mix(-3.74, -0.44, close) - 0.47 * (i >> 1)
      if (i > 0) z -= 0.46
      if (i === 0) z += 0.063 * close - 0.38 * pull
      const charge = st === 'trap' ? smooth(f / (1.42 + i * 0.23)) : 0
      if (ending) {
        x = (i % 2 ? 1 : -1) * (0.32 + 0.39 * ((i >> 1) % 3)) + 0.063 * Math.sin(n * 5)
        z = mix(-0.71 - 0.4 * i, Math.max(0.05, g.z - 0.82 - 0.297 * (i >> 1)), charge)
      }
      if (dead && i === 0) z += smooth(f / 0.63) * 0.42
      b.node.position.set(x, 0.015, z)
      b.node.rotation.set(
        0,
        ending ? -x * 0.38 : i === 0 ? 0 : 0.16 * Math.cos(n * 6),
        0.048 * Math.cos(n * 5),
      )
      b.pose(n, {
        walk: ending ? 1 : 0.34,
        run: t * 10 + i * 1.7,
        head: 0.12 * Math.sin(n * 3),
        reach: ending ? 0.78 : 1,
        lean: 0.3 + 0.067 * Math.sin(n * 6),
        tilt: -0.16,
      })
      if (i === 0 && !ending && !dead) {
        for (const [j, s] of [-1, 1].entries())
          b.hand(
            j,
            V(
              s * Math.max(0.046, g.gap - 0.055),
              1.32 + 0.09 * s + 0.077 * Math.sin(n * 6 + s),
              0.415 - 0.42 * pull,
            ),
            V(-0.1 * s, 0.294, 1),
            V(-s, 0.134, 0),
            0.49,
          )
      }
    }
    const corpses = [
      [-1.08, 2.79, -0.08],
      [1.05, 18.26, -0.18],
      [-1.01, 31.1, 0.12],
      [-1.11, 13.48, -0.48],
    ]
    for (const [i, b] of this.bodies.entries()) {
      const grabbing = i === 4
      const [x, z, yaw] = corpses[i] || [1.14, B - 2.11, 2.76]
      b.node.visible = Math.abs(cz - z) < 16 && (menu || g.settings.quality !== 0 || (z - cz) * Math.cos(g.yaw) < 5)
      if (!b.node.visible) continue
      const p = !grabbing
        ? 0
        : st === 'grip'
          ? 1
          : st === 'slip'
            ? smooth((f - 3.49) / 0.32)
            : st === 'kick'
              ? 1 - smooth((f - 0.12) / 0.36)
              : 0
      b.node.position.set(x, 0.164 + p * 0.046, z)
      b.node.rotation.set(-1.501 + p * 0.104 - (grabbing ? 0.116 * (1 - p) : 0), yaw, -0.061)
      b.pose(8 * i + p * t, {
        limp: grabbing ? 0.19 : 0.91,
        lean: grabbing ? 0.06 + 0.14 * p : 0.08,
        reach: p * 0.42,
        twist: -0.15,
        head: grabbing ? -0.36 + 0.64 * p : 0.53,
        tilt: grabbing ? -0.04 + p * 0.27 : -0.22,
      })
      if (grabbing && p > 0) {
        b.node.updateMatrixWorld(true)
        const shin = this.avatar.bones.lowerleg01L
        const ankle = shin.localToWorld(V(0.082, -0.295, 0.045))
        const goal = b.node.worldToLocal(ankle)
        b.hand(1, V(0.34, 1.22, 0.17).lerp(goal, p), V(0.87, -0.21, 0.48), V(-0.21, -0.38, 0.82), 0.73 * p)
      }
    }
    const w = this.brute
    w.node.visible = !menu && g.roomVisible
    if (w.node.visible) {
      const show = st === 'reveal',
        attack =
          st === 'trap'
            ? smooth((f - 3.32) / 1.4) * (1 - smooth((f - 5) / 0.46))
            : st === 'death'
              ? 1
              : show
                ? smooth((f - 2.72) / 1.25)
                : clamp(g.attacking * 1.42)
      const run =
        st === 'pry'
          ? 0.62
          : st === 'chase'
            ? 1
            : show
              ? smooth((f - 1.68) / 1.26) * 0.32
              : st === 'trap'
                ? 0.25
                : 0
      w.node.position.set(g.bx, 0.019, g.brute)
      w.node.rotation.set(
        0,
        Math.PI + clamp((g.bx - g.x) * 0.6, -0.48, 0.48) + (show ? 0.73 * (1 - smooth(f / 3.8)) : 0),
        -0.05,
      )
      w.pose(t, {
        run: t * (show ? 3.88 : 8.15),
        walk: run,
        lean: 0.21 + 0.19 * run,
        head: show ? 0.83 * (1 - smooth(f / 2.99)) : 0,
        tilt: -0.15 + 0.061 * Math.sin(t * 4) + 0.052 * attack,
        attack,
      })
    }
  }
}
const PI = Math.PI
