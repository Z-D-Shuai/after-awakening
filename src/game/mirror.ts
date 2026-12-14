import { clamp, mix, smooth, speed, wrap, type Settings } from './config.ts'
import {
  freshMirror,
  ringCenter,
  clearGallery,
  glyphs,
  lamp,
  panes,
  pickPane,
  scrutiny,
  spawn,
  survey,
  type MirrorSave,
} from './mirrorPlan.ts'
import type { Sound } from './prison.ts'
type Stage = 'stir' | 'watch' | 'inscribe' | 'startle' | 'flight' | 'reject' | 'death' | 'release' | 'end'
const bearing = (dx: number, dz: number) => Math.atan2(-dx, -dz)
const face = (a: number, b: number, t: number) => a + wrap(b - a) * smooth(t)
const boundsX = (v: number) => clamp(v, -8.02, 8.02)
const boundsZ = (v: number) => clamp(v, 0.99, 20.02)
export class Mirror {
  settings: Settings
  save: (data: MirrorSave) => void = () => {}
  sound: Sound = () => {}
  resetAudio = () => {}
  data = freshMirror()
  stage: Stage = 'stir'
  time = 0
  age = 0
  held = new Set<string>()
  stick = { forward: 0, right: 0, run: false }
  aspect = 16 / 9
  x = spawn.x
  z = spawn.z
  yaw = spawn.yaw
  pitch = spawn.pitch
  height = 1.64
  y = 0
  vx = 0
  vy = 0
  vz = 0
  stride = 0
  running = 0
  impact = 0
  observed = 0
  candidate = 0
  stable = 0
  pane = -1
  focus = -1
  selected = -1
  cursor = 0
  lampsChanged = -10
  hint = false
  turnFrom = 0
  turnYaw = 0
  turnUntil = 0
  lastTurn = -1
  cooldown = 0
  behind = { x: 0, z: 0, yaw: 0 }
  start = { ...spawn }
  target = { x: 0, z: 0 }
  nextStep = 0
  steps = 0
  echo = 0
  nextBreath = 3.8
  nextSpark = 2
  nextSave = 12
  constructor(settings: Settings) {
    this.settings = settings
  }
  reset(data = freshMirror()) {
    const { settings, save, sound, resetAudio, aspect } = this
    resetAudio()
    Object.assign(this, new Mirror(settings), {
      save,
      sound,
      resetAudio,
      aspect,
      data: structuredClone(data),
    })
    this.data.lights = data.cp === 2 ? 3 : (data.lights ?? 0)
    if (data.cp) {
      if (data.cp === 2) Object.assign(this, ringCenter)
      this.stage = 'watch'
      this.cooldown = 1.15
    }
  }
  get fade() {
    if (this.stage === 'stir') return 1 - smooth((this.time - 0.35) / 1.76)
    if (this.stage === 'death') return smooth((this.time - 0.41) / 1.14)
    if (this.stage === 'release') return smooth((this.time - 5.51) / 1.96)
    return this.stage === 'end' ? 1 : 0
  }
  get free() {
    return this.stage === 'watch'
  }
  get danger() {
    return this.turnFrom === 1 || this.turnFrom === 2
  }
  get symbol() {
    if (
      !(this.free || this.stage === 'inscribe') ||
      this.candidate !== this.observed ||
      this.stable < scrutiny.hold
    )
      return -1
    return [-1, this.data.silver, this.data.shade, this.data.truth][this.observed]
  }
  get reach() {
    return this.free && this.y === 0 ? pickPane(this) : -1
  }
  private enter(stage: Stage) {
    this.start = { x: this.x, z: this.z, yaw: this.yaw, pitch: this.pitch }
    this.stage = stage
    this.time = this.vx = this.vz = this.running = 0
    this.held.clear()
    this.hint = false
    if (stage === 'death') {
      this.impact = 1
      this.data.deaths++
      this.save(this.data)
      this.sound('hitCrash', undefined, undefined, 0.47, 0.77)
      this.sound('gasp', undefined, undefined, 0.42)
    }
    if (stage === 'watch') {
      this.observed = this.candidate = this.stable = 0
      this.turnFrom = this.turnUntil = 0
    }
  }
  turn(dx: number, dy: number) {
    if (!this.free) return
    if (Math.abs(dx) > 0.0001) this.lastTurn = this.age
    this.yaw = wrap(this.yaw - dx)
    this.pitch = clamp(this.pitch - dy, -1.37, 1.32)
    if (
      this.age < this.cooldown ||
      this.age > this.turnUntil ||
      !this.turnFrom ||
      Math.abs(wrap(this.yaw - this.turnYaw)) < scrutiny.turn
    )
      return
    this.behind = {
      x: clamp(this.x + 0.72 * Math.sin(this.turnYaw) + 0.19 * Math.cos(this.turnYaw), -4.59, 4.59),
      z: clamp(this.z + 0.72 * Math.cos(this.turnYaw) - 0.19 * Math.sin(this.turnYaw), 0.47, 10.55),
      yaw: this.turnYaw,
    }
    this.enter('startle')
    this.impact = 0.74
    this.sound('hitTurn', this.behind.x, this.behind.z, 0.41, 0.8)
    this.sound('snarl', this.behind.x, this.behind.z, this.danger ? 0.47 : 0.24, 0.85)
  }
  key(code: string, down: boolean) {
    if (!down) {
      this.held.delete(code)
      return
    }
    if (this.held.has(code)) return
    this.held.add(code)
    if (this.stage === 'inscribe') {
      if (['KeyQ', 'Escape', 'Backspace'].includes(code)) {
        this.stage = 'watch'
        this.held.clear()
        if (this.observed) {
          this.turnFrom = this.observed
          this.turnYaw = this.yaw
          this.turnUntil = this.age + scrutiny.window
        }
        return
      }
      if (['Enter', 'NumpadEnter'].includes(code)) {
        this.confirm()
        return
      }
      if (/^Digit[1-9]$/.test(code) || /^Numpad[1-9]$/.test(code)) {
        this.select(+code.slice(-1) - 1)
        return
      }
      if (code === 'Space' || code === 'KeyE') {
        this.select(this.cursor)
        return
      }
      const offset = (
        {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -3,
          ArrowDown: 3,
          KeyA: -1,
          KeyD: 1,
          KeyW: -3,
          KeyS: 3,
        } as Record<string, number>
      )[code]
      if (offset) this.cursor = (this.cursor + offset + glyphs.length) % glyphs.length
      return
    }
    if (!this.free) return
    if (code === 'KeyQ') this.turn(Math.PI, 0)
    if (code === 'KeyH') this.hint = !this.hint
    if (code === 'Space' && this.y === 0) this.vy = speed.jump
    if (code === 'KeyE' && this.reach >= 0) {
      this.focus = this.reach
      this.selected = -1
      this.cursor = 0
      this.enter('inscribe')
      this.sound('ring', undefined, undefined, 0.078, 0.32)
    }
  }
  select(index: number) {
    if (this.stage !== 'inscribe' || !Number.isInteger(index) || !glyphs[index]) return
    this.selected = this.cursor = index
    this.sound('tick', undefined, undefined, 0.3, 0.76)
  }
  confirm() {
    if (this.stage !== 'inscribe' || this.selected < 0) return
    const right = this.selected === this.data.truth
    this.enter(right ? 'release' : 'reject')
    this.sound(right ? 'ring' : 'crack', undefined, undefined, 0.35, right ? 0.41 : 0.73)
    this.sound('bass', undefined, undefined, 0.34)
  }
  private move(dt: number) {
    const down = (k: string) => Number(this.held.has(k))
    this.turn(
      (down('ArrowRight') - down('ArrowLeft')) * dt * 2.39,
      (down('ArrowDown') - down('ArrowUp')) * dt * 1.52,
    )
    if (!this.free) return
    const f = this.stick.forward + down('KeyW') - down('KeyS'),
      r = this.stick.right + down('KeyD') - down('KeyA')
    const rate =
      (this.stick.run || down('ShiftLeft') || down('ShiftRight') ? speed.run : speed.walk) / Math.max(1, Math.hypot(f, r))
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      ease = 1 - Math.exp(-speed.acceleration * dt)
    this.vx = mix(this.vx, (r * c - f * s) * rate, ease)
    this.vz = mix(this.vz, (-f * c - r * s) * rate, ease)
    const x = boundsX(this.x + this.vx * dt),
      z = boundsZ(this.z + this.vz * dt)
    const beforeX = this.x,
      beforeZ = this.z
    if (clearGallery(x, this.z)) this.x = x
    if (clearGallery(this.x, z)) this.z = z
    const d = Math.hypot(this.x - beforeX, this.z - beforeZ)
    this.running = mix(this.running, this.y > 0 ? 0 : clamp(d / dt / 3.7), ease)
    this.stride += d * 4
    if (this.y === 0 && d > 0.0001) {
      this.nextStep -= d
      if (this.nextStep <= 0) {
        this.sound(++this.steps % 2 ? 'heel1' : 'heel2', undefined, undefined, 0.27, 0.95)
        this.nextStep = 0.76
        if (this.steps % 6 === 3) this.echo = this.age + 0.53
      }
    }
  }
  private observe(dt: number) {
    const view = survey(this),
      pane = view.pane
    // The west and east mirrors each feed one half of the suspended light.
    const mode = this.data.lights === 3 ? view.mode : view.mode & 1
    if (this.candidate !== mode || pane !== this.pane) {
      this.candidate = mode
      this.stable = 0
      this.pane = pane
    }
    // Walking straight through the pool of light must not move the checkpoint
    // before the glyph has a chance to resolve.
    if (this.running > 0.27 || this.y > 0) {
      this.stable = 0
      return
    }
    this.stable += dt
    if (this.stable < scrutiny.hold) return
    if (pane > 0 && this.stable >= 0.72 && !(this.data.lights & pane)) {
      this.data.lights |= pane
      this.lampsChanged = this.age
      this.cooldown = this.age + 1.8
      this.turnUntil = 0
      this.sound('latch', panes[pane].x, panes[pane].z, 0.72, 0.7)
      this.sound('ring', lamp.x, lamp.z, 0.37, this.data.lights === 3 ? 0.48 : 0.68)
      this.save(this.data)
    }
    if (this.observed !== mode) {
      this.observed = mode
      if (mode !== 0) {
        const p = panes[Math.max(pane, 0)]
        this.sound('ring', p.x, p.z, 0.093, mode === 3 ? 0.36 : 0.49)
        this.sound('bass', p.x, p.z, mode === 3 ? 0.31 : 0.12)
      }
      if (mode === 3 && this.data.cp === 1) {
        this.data.cp = 2
        this.save(this.data)
      }
    }
    // Latch the pre-turn observation through the movement, including frames in
    // which the mirror is already off screen. A settled view takes precedence.
    if (mode && this.age >= this.cooldown && (this.turnFrom !== mode || this.age - this.lastTurn > 0.075)) {
      this.turnFrom = mode
      this.turnYaw = this.yaw
      this.turnUntil = this.age + scrutiny.window
    }
  }
  private ambience() {
    if (this.echo && this.age >= this.echo) {
      this.sound('heel2', this.x + 1.2 * Math.sin(this.yaw), this.z + 1.2 * Math.cos(this.yaw), 0.18, 0.7)
      this.echo = 0
    }
    if (this.age >= this.nextBreath) {
      this.sound(
        'exhale',
        this.x + 0.69 * Math.sin(this.yaw) + 0.33 * Math.cos(this.yaw),
        this.z + 0.69 * Math.cos(this.yaw) - 0.33 * Math.sin(this.yaw),
        0.19,
        0.63,
      )
      this.nextBreath = this.age + 6.1 + 1.7 * Math.sin(this.age)
    }
    if (this.age >= this.nextSpark) {
      this.sound('wick', lamp.x, lamp.z, 0.22, 0.9)
      this.nextSpark = this.age + 2.76 + Math.sin(this.age * 1.7)
    }
    if (this.age > this.nextSave) {
      this.nextSave = this.age + 12
      this.save(this.data)
    }
  }
  tick(dt: number) {
    if (this.stage === 'end') return
    this.time += dt
    this.age += dt
    this.data.seconds += dt
    this.impact = Math.max(0, this.impact - dt * 2.2)
    if (this.y > 0 || this.vy !== 0) {
      this.vy -= speed.gravity * dt
      this.y += this.vy * dt
      if (this.y <= 0) {
        this.y = this.vy = 0
        this.sound('foot', undefined, undefined, 0.31)
      }
    }
    const t = this.time,
      start = this.start
    switch (this.stage) {
      case 'stir': {
        const rise = smooth((t - 0.62) / 2.33)
        this.height = mix(0.65, 1.64, rise)
        this.pitch = mix(-1.14, spawn.pitch, rise)
        if (t - dt < 0.98 && t >= 0.98) this.sound('gasp', undefined, undefined, 0.31, 0.86)
        if (t > 3.1) {
          this.data.cp = 1
          this.save(this.data)
          this.enter('watch')
        }
        break
      }
      case 'watch':
        this.move(dt)
        if (this.free) {
          this.observe(dt)
          this.ambience()
        }
        break
      case 'startle': {
        const dir = bearing(this.behind.x - this.x, this.behind.z - this.z)
        this.yaw = face(start.yaw, dir, t / 0.24)
        this.pitch = mix(start.pitch, -0.039, smooth(t / 0.21))
        if (this.danger && t > 0.92) {
          // A forced retreat arcs off the wall into the clear part of the room.
          const side = this.x > 2 ? -1 : this.x < -2 ? 1 : this.behind.x >= this.x ? -1 : 1
          this.target =
            Math.abs(this.x) > 5
              ? { x: boundsX(this.x + side * 4), z: this.z }
              : { x: clamp(this.x + side * 3, -3.65, 3.65), z: boundsZ(this.z + 4) }
          this.enter('flight')
          this.sound('hostRush', this.behind.x, this.behind.z, 0.44, 0.9)
        } else if (!this.danger && t > 1.04) {
          this.cooldown = this.age + 2.1
          this.enter('watch')
        }
        break
      }
      case 'flight': {
        const k = smooth(t / 2.92)
        this.x = mix(start.x, this.target.x, k)
        this.z = mix(start.z, this.target.z, k)
        this.yaw = face(start.yaw, bearing(this.behind.x - this.x, this.behind.z - this.z), t / 0.82)
        this.pitch = -0.12 - 0.12 * Math.sin(Math.PI * k)
        this.stride += dt * 10
        this.running = 0.95
        if (Math.floor(4 * t) > Math.floor(4 * (t - dt))) this.sound('foot', undefined, undefined, 0.35, 0.8)
        if (t > 2.97) this.enter('death')
        break
      }
      case 'reject':
      case 'release': {
        const p = panes[this.focus],
          success = this.stage === 'release'
        // Reframe even an oblique submission so both the attack and the
        // final solitary reflection stay on the glass.
        const settle = smooth(t / 0.76)
        this.x = mix(start.x, p.x + Math.sin(p.yaw) * 1.38, settle)
        this.z = mix(start.z, p.z + Math.cos(p.yaw) * 1.38, settle)
        this.yaw = face(start.yaw, p.yaw, t / 0.74)
        this.pitch = mix(start.pitch, success ? -0.046 : 0.034, smooth(t / 0.74))
        if (!success) {
          if (t - dt < 0.8 && t >= 0.8) {
            this.impact = 0.95
            this.sound('scream', p.x, p.z, 0.45, 0.86)
          }
          if (t > 1.93) this.enter('death')
        } else {
          if (t - dt < 1.85 && t >= 1.85) this.sound('exhale', this.x, this.z, 0.38, 0.53)
          if (t - dt < 4.47 && t >= 4.47) this.sound('beep', undefined, undefined, 0.17, 0.8)
          if (t > 7.76) {
            this.data.done = true
            this.data.cp = 2
            this.enter('end')
            this.save(this.data)
          }
        }
        break
      }
      case 'death':
        this.height = mix(1.64, 0.57, smooth(t / 1.22))
        this.pitch = mix(start.pitch, 0.76, smooth(t / 1.24))
        if (t > 2.38) this.reset(this.data)
        break
    }
  }
}
