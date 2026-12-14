import { B, width, rows, clamp, mix, smooth, wrap, qte, speed, obstacles, threshold } from './config.ts'
import type { Settings } from './config.ts'

import {
  interlock,
  initialTiles,
  connected,
  openingHelp,
  recordHelp,
  handleAction,
  search,
  rush,
  pry,
  panelKey,
  say,
} from './pace.ts'

export type Stage =
  | 'wake'
  | 'search'
  | 'rush'
  | 'pry'
  | 'door'
  | 'lock'
  | 'explore'
  | 'slip'
  | 'grip'
  | 'kick'
  | 'reveal'
  | 'chase'
  | 'open'
  | 'trap'
  | 'death'
  | 'end'
export type Sound = (name: string, x?: number, z?: number, gain?: number, rate?: number) => void
export type Save = {
  version: 1
  cp: number
  deaths: number
  seconds: number
  records: number[]
  scares: number[]
  seed: number
  done: boolean
  keyStage?: number
  tiles?: number[]
}
export const fresh = (): Save => ({
  version: 1,
  cp: 0,
  deaths: 0,
  seconds: 0,
  records: [],
  scares: [],
  seed: Math.floor(Math.random() * 2 ** 31),
  done: false,
  keyStage: 0,
  tiles: [...initialTiles],
})
export function valid(s: any): s is Save {
  return (
    s?.version === 1 &&
    [0, 1, 2, 3].includes(s.cp) &&
    typeof s.done === 'boolean' &&
    Number.isInteger(s.seed) &&
    Number.isSafeInteger(s.deaths) &&
    s.deaths >= 0 &&
    Number.isFinite(s.seconds) &&
    s.seconds >= 0 &&
    (s.keyStage === undefined || [0, 1, 2].includes(s.keyStage)) &&
    (s.tiles === undefined ||
      (Array.isArray(s.tiles) &&
        s.tiles.length === 9 &&
        s.tiles.every((v: number, i: number) =>
          [2, 4, 6].includes(i) ? [5, 10].includes(v) : [3, 6, 9, 12].includes(v),
        ))) &&
    [s.records, s.scares].every(
      (a) => Array.isArray(a) && a.every((i) => Number.isInteger(i) && i >= 0 && i < 10),
    )
  )
}
export const trigger = [-1, 1, -1, 1, -1]
export const breach = [1, -1, 1, -1, 1]
export const gateAngle = (t: number) => smooth((t - 0.18) / 0.46) * 0.846
export const breaches = rows.map((z, i) => ({ z, x: breach[i] }))
export class Prison {
  settings: Settings
  sound: Sound = () => {}
  save: (data: Save) => void = () => {}
  resetAudio: () => void = () => {}
  data = fresh()
  stage: Stage = 'wake'
  time = 0
  age = 0
  x = 0
  z = 2
  y = 0
  yaw = 0
  pitch = 0
  roll = 0
  height = 1.66
  vx = 0
  vz = 0
  vy = 0
  stride = 0
  running = 0
  stun = 0
  impact = 0
  breath = 0
  held = new Set<string>()
  stick = { forward: 0, right: 0, run: false }
  q = 0
  warning = 0
  message = ''
  panel = false
  cell = 3
  leverAt = -50
  signalTime = -50
  liftedAt = -50
  shadowSteps = -1
  threatStart = 0
  get powered() {
    return this.data.cp >= 2 || connected(this.data.tiles ?? initialTiles)
  }
  get gateLift() {
    return !this.data.cp ? 0 : smooth((this.age - this.liftedAt - 0.93) / 3.75)
  }
  step = 0
  thud = 0
  ambient = 0
  start = { x: 0, z: 0, yaw: 0, pitch: 0 }
  gap = 0
  bGap = 0.235
  brute = 46
  bx = 0
  attacking = 0
  pursuitTime = 0
  note = -1
  echo = -1
  echoAge = 0
  firstRead = false
  near = -1
  hint = ''
  action = ''
  jolts = new Array<number>(10).fill(-50)
  broken = new Array<number>(5).fill(-1)
  thrown = new Array<number>(5).fill(-1)
  grazed = new Set<number>()
  flip = 0
  get free() {
    return this.stage === 'search' || this.stage === 'explore' || this.stage === 'chase'
  }
  get roomVisible() {
    return this.data.cp === 3 || this.stage === 'reveal' || (this.stage === 'kick' && this.z > B + 0.26)
  }
  get mode() {
    return this.stage === 'door' || this.stage === 'grip' || this.stage === 'pry'
      ? qte[this.stage]
      : undefined
  }
  get shake() {
    return this.impact * this.settings.shake
  }
  get fade() {
    if (this.stage === 'wake') return 1 - smooth((this.time - 0.75) / 2.35)
    if (this.stage === 'death') return smooth((this.time - 0.73) / 1.46)
    if (this.stage === 'trap') return smooth((this.time - 6.55) / 2.1)
    return this.stage === 'end' ? 1 : 0
  }
  constructor(settings: Settings) {
    this.settings = settings
  }
  reset(data = fresh()) {
    const { sound, save, resetAudio, settings } = this
    resetAudio()
    Object.assign(this, new Prison(settings), { sound, save, resetAudio, data: structuredClone(data) })
    this.data.tiles ??= [...initialTiles]
    this.data.keyStage = data.cp > 0 ? 2 : (data.keyStage ?? 0)
    this.bGap = this.powered ? 0.235 : 0
    if (data.cp === 1) {
      this.gap = 0
      this.z = 1.09
      this.enter('explore')
    } else if (data.cp === 2) {
      this.gap = 0
      this.z = B - 1.28
      this.yaw = -Math.PI
      this.pitch = -0.12
      this.enter('explore')
    } else if (data.cp === 3) {
      this.gap = 0
      this.z = threshold.exit
      this.brute = B + 5.85
      this.bGap = 0.67
      this.enter('chase')
    } else if (this.data.keyStage) {
      this.z = 1.52
      this.enter('search')
    } else this.enter('wake')
    this.help()
  }
  checkpoint(cp: number) {
    this.data.cp = cp
    this.save(this.data)
  }
  enter(next: Stage) {
    this.start = { x: this.x, z: this.z, pitch: this.pitch, yaw: this.yaw }
    this.time = this.q = this.flip = 0
    this.stage = next
    this.action = this.hint = ''
    this.vx = this.vz = this.vy = this.y = 0
    this.height = 1.66
    this.roll = 0
    this.running = 0
    if (next === 'door') {
      this.impact = 1
      this.sound('slam', 0, 0)
      this.sound('host0', 0, -0.1)
    }
    if (next === 'lock') {
      this.gap = 0
      this.impact = 1
      this.sound('bolt', 0, 0)
      this.sound('gasp')
    }
    if (next === 'slip') {
      this.checkpoint(2)
      this.sound('gate', 0.4, B, 0.54, 0.81)
    }
    if (next === 'grip') {
      this.impact = 0.7
      this.sound('host3', 0.45, threshold.caught)
      this.sound('gasp')
    }
    if (next === 'kick') {
      this.height = 1.53
      this.impact = 0.63
      this.sound('crack', 0.3, threshold.caught)
      this.sound('snarl', 0.43, threshold.caught)
    }
    if (next === 'reveal') {
      this.sound('deep', 0, B + 6, 0.94, 0.72)
      this.sound('bass')
    }
    if (next === 'chase') {
      this.pitch = this.yaw = 0
      this.checkpoint(3)
      this.sound('pant')
      this.thud = 0
    }
    if (next === 'pry') {
      this.threatStart = this.brute
      this.attacking = 0
      this.thud = 0.35
      this.sound('latch', 0, 0, 0.78, 0.66)
    }
    if (next === 'open') {
      this.sound('gate', 0, 0, 0.88, 0.89)
      this.impact = 0.3
    }
    if (next === 'trap') {
      this.impact = 0.7
      this.sound('host0', 0, 0)
      this.sound('slam', 0, 0)
    }
    if (next === 'death') {
      if (this.data.cp === 3) this.gap = 0
      this.data.deaths++
      this.save(this.data)
      this.impact = 1
      this.sound('scream')
      this.sound('crack')
    }
    if (next === 'end') {
      this.data.done = true
      this.save(this.data)
      this.held.clear()
    }
  }
  turn(dx: number, dy: number) {
    if (this.note >= 0 || this.panel || this.stage === 'pry') return
    if (this.free) {
      this.yaw = wrap(this.yaw - dx)
      this.pitch = clamp(this.pitch - dy, -1.45, 1.31)
    } else if (this.mode) {
      const grip = this.stage === 'grip'
      this.yaw = clamp(this.yaw - dx, grip ? -3.45 : -0.4, grip ? -1.88 : 0.4)
      this.pitch = clamp(this.pitch - dy, grip ? -1.44 : -0.59, grip ? -0.55 : 0.38)
    }
  }
  key(code: string, down: boolean) {
    if (!down) {
      this.held.delete(code)
      return
    }
    if (this.held.has(code)) return
    this.held.add(code)
    if (this.panel) {
      panelKey(this, code)
      return
    }
    if (this.note >= 0) {
      if (code === 'KeyE' || code === 'Escape') {
        const id = this.note
        this.note = -1
        this.sound('paper', undefined, undefined, 0.44, 0.73)
        if (this.stage === 'search' && id === 0 && !this.data.keyStage && code === 'KeyE') {
          this.data.keyStage = 1
          this.sound('latch', undefined, undefined, 0.72, 1.24)
          say(this, '拿到了 A 闸的钥匙。回到 A 门右侧的黄色应急箱。', 4.5)
          this.save(this.data)
        }
        if (this.firstRead && this.stage === 'explore') {
          this.echo = id
          this.echoAge = 0
          this.firstRead = false
        }
      }
      return
    }
    if (code === 'KeyQ' && this.free && this.flip === 0) this.flip = Math.PI
    if (code === 'Space' && this.free && this.y === 0 && this.vy === 0) this.vy = speed.jump
    if (code !== 'KeyE') return
    if (this.mode) {
      this.tap()
    } else if (this.free && this.y === 0) {
      this.help()
      if (this.near >= 0) {
        this.note = this.near
        this.sound('paper')
        this.firstRead = !this.data.records.includes(this.note)
        if (this.firstRead) {
          this.data.records.push(this.note)
          this.save(this.data)
        }
      } else handleAction(this)
    }
  }
  tap() {
    if (!this.mode) return
    this.q = clamp(this.q + 1 / this.mode.taps)
    this.impact = Math.max(this.impact, this.stage === 'pry' ? 0.26 : 0.14)
    this.sound('stress', undefined, undefined, 0.32, 0.9 + 0.18 * this.q)
  }
  facing(x: number, z: number, fov: number) {
    const dx = x - this.x,
      dz = z - this.z
    return (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / Math.max(0.01, Math.hypot(dx, dz)) > fov
  }
  help() {
    this.hint = ''
    this.action = ''
    this.near = -1
    if (this.stage === 'search') openingHelp(this)
    if (this.stage === 'explore') {
      if (this.z < 2.5 && this.time > 2.1 && this.time < 10)
        this.hint = '移动鼠标回头  ·  Q 快速转身  ·  WASD 移动'
      else if (this.time < 16 && this.z < 5 && this.z >= 2.5) this.hint = 'WASD 移动　 Shift 奔跑　 空格 跳跃'
      if (this.z > B - 1.95 && this.facing(0, B + 0.26, 0.59) && Math.abs(this.pitch) < 0.94)
        this.action = this.powered ? '侧身挤过' : '检查 B 门'
      else if (this.z < 1.45 && this.facing(0, -0.08, 0.69) && Math.abs(this.pitch) < 0.85)
        this.action = '检查门锁'
      if (!this.powered && this.z > 25.6 && this.time > 33) this.hint = '沿黄线找到 006 号牢房旁的配电盘'
      recordHelp(this)
    }
    if (this.stage === 'chase') {
      if (this.z < 2.15 && this.facing(0, -0.12, 0.55) && Math.abs(this.pitch) < 1.15)
        this.action = '拉开隔离门'
      else if (this.z < 2.15) this.hint = '回头，打开 A 门'
      else if (this.z > 29) this.hint = '按住 Shift 奔跑，回到 A 门'
      else if (this.attacking > 0) this.hint = '快跑！'
    }
    if (this.mode)
      this.action = this.stage === 'door' ? '抵住隔离门' : this.stage === 'pry' ? '拉开隔离门' : '挣脱'
    if (this.action) this.hint = ''
    if (this.warning > 0 && !this.mode) {
      this.hint = this.message
      if (!['拉开 A 门', '插入钥匙，压下手柄', '侧身挤过'].includes(this.action)) {
        this.action = ''
        this.near = -1
      }
    }
  }
  move(dt: number) {
    const key = (a: string) => Number(this.held.has(a))
    const run = this.stick.run || key('ShiftLeft') || key('ShiftRight')
    const forward = this.stick.forward + key('KeyW') - key('KeyS'),
      right = this.stick.right + key('KeyD') - key('KeyA')
    const yaw = this.yaw,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    const rate =
      ((run ? speed.run : speed.walk) / Math.max(1, Math.hypot(forward, right))) * (this.stun > 0 ? 0.57 : 1)
    const k = 1 - Math.exp(-speed.acceleration * dt)
    this.vx = mix(this.vx, (-s * forward + c * right) * rate, k)
    this.vz = mix(this.vz, (-c * forward - s * right) * rate, k)
    const x = this.x,
      z = this.z
    this.vy -= dt * speed.gravity
    this.y += dt * this.vy
    if (this.y <= 0) {
      if (this.vy < -2.5) {
        this.sound('foot', undefined, undefined, 0.86, 0.75)
        this.impact = 0.4
      }
      this.y = this.vy = 0
    }
    // Sweep a vertical capsule in fixed substeps. Props are taller than the jump arc.
    const rad = 0.285
    this.x += this.vx * dt
    this.z += this.vz * dt
    this.z = clamp(this.z, 0.58, this.stage === 'chase' ? B + 2.5 : B - 0.51)
    if (this.gateLift < 0.75 && this.z < interlock.gate + 1.5)
      this.z = Math.min(this.z, interlock.gate - 0.39)
    if (Math.abs(this.z - interlock.lever) < 0.53 || Math.abs(this.z - interlock.relay) < 0.68)
      this.x = Math.min(this.x, 0.81)
    this.x = clamp(this.x, -width + rad + 0.07, width - rad - 0.07)
    for (const o of obstacles) {
      if (this.y > o.h) continue
      const dx = this.x - clamp(this.x, o.x - o.w * 0.5, o.x + o.w * 0.5),
        dz = this.z - clamp(this.z, o.z - o.d * 0.5, o.z + o.d * 0.5)
      const d = Math.hypot(dx, dz)
      if (d < rad && d > 0) {
        this.x += dx * (rad / d - 1)
        this.z += dz * (rad / d - 1)
      }
    }
    if (this.stage === 'chase') {
      // The centre line stays clear. Resolve a side approach against each swinging gate.
      for (const [i, s] of breach.entries()) {
        if (this.broken[i] < 0) continue
        const a = gateAngle(this.age - this.broken[i])
        const along = clamp(rows[i] - 0.71 + 1.42 * Math.cos(a) - this.z + 0.75, 0, 1.42 * Math.cos(a))
        if (this.z > rows[i] - 1.13 && this.z < rows[i] - 0.71 + 1.42 * Math.cos(a) + 0.37) {
          const protrusion = 1.42 * Math.sin(a)
          const safe = width - 0.35 - protrusion + Math.max(0, along - 0.72) * Math.tan(a)
          if (this.x * s > safe) this.x = s * safe
        }
      }
      this.z = Math.min(this.z, this.brute - 1.01)
    }
    const bound =
      this.stage === 'chase'
        ? clamp((Math.abs(this.z - B) - 0.22) * 1.75 + this.bGap - 0.33, 0.31, 1.18)
        : 1.18
    this.x = clamp(this.x, -bound, bound)
    const dist = Math.hypot(x - this.x, z - this.z)
    this.running = mix(this.running, Math.min(dist / dt / speed.run, 1), dt * 10)
    this.stride += dist * (run ? 2.69 : 3.77)
    if (this.stride > this.step && this.y === 0 && dist > 0.001) {
      this.step = this.stride + Math.PI
      this.sound(
        Math.abs(this.x) > 0.98
          ? 'grate'
          : [5.1, 19.1, 33.8].some((at) => Math.abs(this.z - at) < 1.43)
            ? 'puddle'
            : 'foot',
        undefined,
        undefined,
        run ? 0.7 : 0.44,
        0.89 + 0.18 * Math.sin(this.stride * 12),
      )
    }
  }
  explore(dt: number) {
    if (this.echo >= 0) {
      // A recorded event in each ward has its own spatial echo, only on the first examination.
      const id = this.echo,
        t = (this.echoAge += dt),
        z = obstacles[id].z
      const when = (at: number) => t >= at && t - dt < at
      if (id === 0 && when(0.83)) this.sound('bolt', 0, 0.34, 0.98, 0.66)
      if (id === 1) {
        if (when(0.6)) this.sound('exhale', 1.63, z + 1.58, 0.77, 0.83)
        if (when(3.15)) this.sound('exhale', this.x + 0.16, this.z - 0.52, 0.9, 0.83)
      }
      if (id === 2 && when(1.4)) {
        this.sound('heavy', -1.25, z - 1.33, 0.79)
        this.impact = 0.18
      }
      if (id === 3 && when(0.43)) {
        this.sound('gate', 0.41, B, 0.84, 0.69)
        this.sound('chain', -1.13, z + 0.74, 0.69)
      }
      if (id === 4 && when(0.75)) {
        this.sound('heavy', 0, B + 0.64, 0.7, 0.84)
        this.sound('deep', 0.26, B + 1, 0.69, 0.73)
      }
      if (t > 5) this.echo = -1
    }
    for (let i = 0; i < rows.length; i++) {
      const z = rows[i],
        x = trigger[i],
        id = i * 2 + (x === 1 ? 1 : 0)
      if (this.age - this.jolts[id] >= 0.22 && this.age - this.jolts[id] < 0.22 + dt) {
        if (i === 2) this.sound('hitBars', undefined, undefined, 0.92)
        this.sound('slam', x * 1.5, z, 0.72)
        this.impact = 0.45
      }
      if ((i !== 2 && i !== 4) || this.data.scares.includes(id)) continue
      if (Math.abs(z - this.z) < 2.95 && this.facing(x * 1.55, z, 0.5) && Math.abs(this.pitch) < 0.85) {
        this.data.scares.push(id)
        this.jolts[id] = this.age
        this.sound('host' + (i % 4), x * 1.8, z, 0.92, 1.05 - i * 0.052)
        this.save(this.data)
      }
    }
    if (this.z > 24.65 && this.shadowSteps < 0) this.shadowSteps = this.age
    if (this.shadowSteps >= 0) {
      const after = this.age - this.shadowSteps
      for (const [i, t] of [0.48, 1.17, 1.76, 2.21].entries()) {
        if (after >= t && after - dt < t && Math.cos(this.yaw) < -0.12)
          this.sound(
            i % 2 ? 'heel1' : 'heel2',
            this.x + (i % 2 ? 0.24 : -0.24),
            this.z - 3.6 + i * 0.85,
            0.62 + i * 0.08,
            0.68,
          )
      }
    }
    if (this.liftedAt >= 0 && this.age - this.liftedAt < 6) {
      const since = this.age - this.liftedAt
      if (since >= 0.93 && since - dt < 0.93) this.sound('gate', 0, interlock.gate, 0.92, 0.58)
      if (since >= 4.68 && since - dt < 4.68) this.sound('clank', 0, interlock.gate, 0.66, 0.8)
    }
    this.ambient -= dt
    if (this.ambient <= 0) {
      const i = Math.floor(clamp(this.z / 7.25, 0, 4))
      const x = (Math.sin(this.age * 13) > 0 ? 1 : -1) * 2.3
      const voices = [
        ['drop', 'rattle', 'drop'],
        ['chain', 'exhale', 'drop', 'scrape'],
        ['host3', 'chain', 'exhale', 'clank', 'snarl'],
        ['snarl', 'rattle', 'host1', 'clang', 'chain'],
        ['host2', 'snarl', 'chain', 'host3', 'clank', 'growl'],
      ][i]
      this.sound(
        voices[Math.floor(this.age * 7) % voices.length],
        x,
        rows[i] + Math.cos(this.age * 0.87) * 1.61,
        0.23 + 0.08 * i,
        0.78 + Math.abs(Math.sin(this.age)) * 0.35,
      )
      this.ambient = (6.1 - i * 1.17) * (0.61 + Math.abs(Math.sin(this.age * 33)) * 0.7)
    }
  }
  chase(dt: number) {
    this.pursuitTime += dt
    this.bGap = mix(0.67, 1.42, smooth((this.pursuitTime - 1) / 0.64))

    const t = this.pursuitTime
    if (t >= 1.16 && t - dt < 1.16) {
      this.sound('slam', 0, B)
      this.impact = 0.6
    }
    for (const [i, o] of breaches.entries()) {
      if (this.z < o.z + 5.25 && this.broken[i] < 0) {
        this.broken[i] = this.age
        this.sound('chain', o.x * 1.5, o.z, 0.73)
        this.sound('host' + (i % 4), o.x * 1.43, o.z, 0.53)
      }
      if (this.broken[i] >= 0 && this.thrown[i] < 0) {
        const a = this.age - this.broken[i]
        if (
          Math.abs(this.z - o.z) < 0.61 &&
          this.x * o.x > 0.34 &&
          a > 0.65 &&
          !this.grazed.has(i) &&
          this.y < 0.44
        ) {
          this.stun = 0.49
          this.impact = 0.7
          this.grazed.add(i)
          this.sound('gasp')
          this.sound('crack')
        }
        if (this.brute < o.z + 1.2) {
          this.thrown[i] = this.age
          this.sound('crack', 0, o.z, 0.71)
          this.sound('growl', 0, o.z, 0.61)
        }
      }
    }
    let dest = this.x
    for (const o of obstacles) if (Math.abs(o.z - this.brute) < 2.1) dest = -Math.sign(o.x) * 0.18
    this.bx = mix(this.bx, clamp(dest, -0.51, 0.51), dt * 4)
    const d = Math.hypot(this.bx - this.x, this.brute - this.z)
    if (this.brute > this.z + 1.02)
      this.brute = Math.max(this.z + 1.02, this.brute - speed.pursuit * dt * smooth((t + 0.16) / 0.74))
    if (d < 2.68) {
      if (!this.attacking) this.sound('deep', this.bx, this.brute, 0.89, 1.23)
      this.attacking += dt
      if (this.attacking > 0.92 && d < 1.77) {
        this.enter('death')
        return
      }
    } else this.attacking = 0
    this.thud -= dt
    if (this.thud <= 0) {
      this.sound('heavy', this.bx, this.brute, 0.78)
      this.thud = 0.39
      this.impact = Math.max(0.1, this.impact)
    }
  }
  tick(dt: number) {
    if (this.stage === 'end') return
    this.age += dt
    this.data.seconds += dt
    if (this.note >= 0) return
    if (this.stage === 'explore')
      this.bGap = this.powered ? 0.235 * smooth((this.age - this.signalTime) / 1.35) : 0
    if (this.panel) {
      if (this.powered && this.age - this.signalTime > 1.12) this.panel = false
      return
    }
    const t = (this.time += dt),
      last = t - dt,
      at = (v: number) => last < v && t >= v
    const s = this.start,
      ease = (a: number, b: number) => smooth((t - a) / (b - a))
    const pan = (to: number, f: number) => s.yaw + wrap(to - s.yaw) * f
    this.stun -= dt
    this.warning -= dt
    this.impact *= Math.exp(-6 * dt)
    const key = (a: string) => Number(this.held.has(a))
    if (this.flip) {
      const d = Math.min(this.flip, dt * 9.6)
      this.turn(d, 0)
      this.flip -= d
    }
    this.turn(
      (key('ArrowRight') - key('ArrowLeft')) * dt * 2.25,
      (key('ArrowDown') - key('ArrowUp')) * dt * 1.7,
    )
    if (this.free) this.move(dt)
    if (this.mode) {
      const m = this.mode
      if (this.settings.assist && this.held.has('KeyE')) this.q = clamp(this.q + dt / m.assist)
      else if (this.q < 1) this.q = clamp(this.q - dt * 0.027)
      if (this.q >= 0.999 && t >= m.min) {
        this.enter(this.stage === 'door' ? 'lock' : this.stage === 'pry' ? 'open' : 'kick')
        return
      }
      if (t > m.limit) {
        this.enter('death')
        return
      }
    }
    this.breath -= dt
    if (this.breath <= 0) {
      const intense = ['door', 'grip', 'chase', 'pry', 'trap'].includes(this.stage) || this.running > 0.69
      this.sound(
        intense ? 'pant' : 'exhale',
        undefined,
        undefined,
        intense ? 0.35 : 0.17,
        0.91 + 0.06 * Math.sin(this.age),
      )
      this.breath = intense ? 1.75 : 4.9
    }
    switch (this.stage) {
      case 'wake':
        this.gap = 0
        this.pitch = mix(-0.58, 0, ease(0.5, 4.3))
        this.height = mix(1.05, 1.66, ease(0.2, 4.4))
        this.roll = 0.113 * (1 - ease(0.1, 4.6))
        this.z = 2.34
        if (at(0.3)) this.sound('ring')
        if (at(3.28)) this.sound('seep', -1.13, 5.1, 0.31)
        if (t >= 4.68) this.enter('search')
        break
      case 'search':
        search(this, t, dt)
        break
      case 'rush':
        rush(this, t, dt)
        break
      case 'door':
        this.gap = 0.011 + (0.197 - 0.173 * this.q) + 0.012 * Math.sin(13 * t)
        if (at(1.86) || at(4.1) || at(6.5)) {
          this.sound('slam', 0, 0, 0.8)
          this.sound('host1', -0.2, 0)
          this.impact = 0.52
        }
        break
      case 'lock':
        this.z = mix(0.61, 1.09, ease(0.26, 1.65))
        this.pitch = mix(s.pitch, -0.03, ease(0.1, 1.48))
        this.yaw = pan(0, ease(0, 1.65))
        if (at(0.43)) this.sound('bolt', -0.6, 0, 0.6, 0.67)
        if (t >= 2.3) {
          this.liftedAt = this.age
          this.ambient = 7
          this.enter('explore')
          this.checkpoint(1)
        }
        break
      case 'explore':
        this.explore(dt)
        break
      case 'slip':
        this.x = mix(s.x, -0.03, ease(0, 1.52))
        this.z = mix(s.z, threshold.reach, ease(0, 2.28)) - 0.059 * ease(2.3, 3.25)
        this.z = mix(this.z, threshold.caught, ease(threshold.catchAt, 4.13))
        this.pitch = mix(s.pitch, -0.24, ease(0, 1.89)) - 1.045 * ease(threshold.catchAt, 4.2)
        this.yaw = pan(-2.66, ease(0, 2.15)) + 0.35 * ease(3.71, 4.2)
        this.roll = -0.079 * ease(0.3, 2) * (1 - ease(3.67, 4.21))
        this.height = 1.66 - 0.13 * ease(3.69, 4.19)
        if (at(2.18)) this.sound('stress', 0.3, B, 0.42, 0.63)
        if (at(threshold.catchAt)) {
          this.sound('crack', 0.42, threshold.caught)
          this.impact = 0.74
        }
        if (t > 4.21) {
          this.yaw = wrap(this.yaw)
          this.enter('grip')
          this.height = 1.53
        }
        break
      case 'grip':
        this.height = 1.53 + this.settings.shake * 0.051 * Math.sin(t * 9)
        this.roll = this.settings.shake * 0.08 * Math.sin(t * 5)
        if (at(1.25)) this.sound('host1', 0.55, threshold.caught)
        break
      case 'kick':
        this.height = mix(1.53, 1.66, ease(0.17, 0.95))
        this.z = mix(s.z, threshold.exit, ease(0.46, 2.1))
        this.x = mix(s.x, 0, ease(0.27, 1.14))
        this.yaw = pan(-1.76, ease(0.44, 1.08)) - (Math.PI - 1.76) * ease(1.32, 2.08)
        this.pitch = mix(s.pitch, -0.07, ease(0.57, 1.94))
        this.roll = -0.134 * Math.sin(Math.PI * ease(0.48, 1.83))
        if (at(0.65)) this.sound('gate', -0.18, B, 0.49, 1.14)
        if (at(1.45)) this.sound('foot', undefined, undefined, 0.69, 0.85)
        if (t > 2.1) this.enter('reveal')
        break
      case 'reveal':
        this.yaw = -Math.PI + Math.PI * ease(6.03, 7.12)
        this.pitch = -0.07 + 0.26 * ease(0.4, 2.53) - 0.19 * ease(5.7, 7.08)
        this.bx = mix(-0.32, 0, ease(1.75, 3.6))
        this.brute = mix(46.64, B + 5.85, ease(2.15, 6.3))
        this.bGap = mix(0.235, 0.67, ease(5.62, 7))
        if (at(1.98) || at(3.44) || at(5.55)) {
          this.sound('heavy', 0, this.brute)
          this.impact = 0.44
        }
        if (at(3.1)) {
          this.sound('snarl', 0, this.brute, 0.92, 0.76)
          this.sound('bass')
        }
        if (at(5.55)) this.sound('deep', 0.2, this.brute, 1, 1)
        if (t >= 7.24) this.enter('chase')
        break
      case 'chase':
        this.chase(dt)
        break
      case 'pry':
        pry(this, t, dt)
        break
      case 'open':
        this.z = mix(s.z, 0.62, ease(0.48, 1.23))
        this.pitch = mix(s.pitch, -0.12, ease(0.42, 1.08))
        this.gap = 0.095 + 0.056 * ease(0, 0.83) + 0.879 * ease(0.83, 1.31)
        if (at(0.85)) this.sound('clank', 0, 0, 0.92)
        this.brute = Math.max(2.44, this.brute - dt * 3.17)
        if (t >= 1.31) this.enter('trap')
        break
      case 'trap':
        this.z = mix(0.62, 2.79, ease(0.23, 3.12))
        this.brute = Math.max(this.z + mix(2.15, 0.91, ease(3, 6.85)), this.brute - dt * 3.2)
        this.bx = mix(this.bx, 0, dt * 3)
        this.yaw =
          -0.32 * ease(0.56, 1.44) + 3.46 * ease(1.66, 3.26) + 0.36 * Math.sin(t * 5) * ease(4.53, 5.85)
        this.pitch = -0.12 + 0.49 * ease(1.89, 3.83) - 0.51 * ease(5.04, 5.63) + 0.8 * ease(5.83, 6.98)
        this.roll = -0.16 * Math.sin(t * 4) - 1.12 * ease(5.27, 6.64)
        this.height = 1.66 - 1.36 * ease(5.29, 6.52)
        if (at(0.6) || at(1.72) || at(4.58)) this.sound('host2', -0.41, this.z - 0.5)
        if (at(3.31)) this.sound('deep', 0, this.brute)
        if (at(5.27) || at(6.34)) {
          this.impact = 1
          this.sound('crack')
          this.sound('bass')
        }
        if (at(5.53)) this.sound('scream')
        if (t > 9.32) this.enter('end')
        break
      case 'death':
        this.roll = -1.16 * ease(0.12, 1.32)
        this.pitch = mix(s.pitch, 0.6, ease(0.14, 1.34))
        this.height = 1.66 - 1.32 * ease(0.12, 1.16)
        if (t > 2.78) this.reset(this.data)
        break
    }
    this.help()
  }
}
