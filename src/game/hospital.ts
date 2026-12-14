import { clamp, mix, smooth, wrap, type Settings } from './config.ts'
import {
  beds,
  bodies,
  contacts,
  connectors,
  chartOffset,
  crossingAt,
  crossings,
  farBank,
  type Crossing,
  dock,
  freshWard,
  landing,
  monitorX,
  pad,
  panel,
  pillow,
  platforms,
  portal,
  puzzle,
  solidBlocks,
  tuning as cfg,
  water,
  type Platform,
  type WardSave,
} from './wardPlan.ts'
import { Drowner, type Ripple } from './drowner.ts'
import type { Sound } from './prison.ts'
type Stage =
  | 'infusion'
  | 'rise'
  | 'ward'
  | 'approachPanel'
  | 'keypad'
  | 'withdraw'
  | 'cross'
  | 'jam'
  | 'rescue'
  | 'death'
  | 'end'
type Position = { x: number; y: number; z: number }
export const chart = (p: Platform) => ({ x: p.x + Math.sign(p.x) * chartOffset, y: 1.75, z: p.z - 1.115 })
export const propSpot = { x: 0.584, y: 1.137, z: portal - 0.308 }
export const near = (b: { x: number; z: number; w: number; d: number }, x: number, z: number, r: number) =>
  Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z)
const xyz = (p: Position) => ({ x: p.x, y: p.y, z: p.z })
export class Hospital {
  settings: Settings
  sound: Sound = () => {}
  save: (data: WardSave) => void = () => {}
  resetAudio = () => {}
  data = freshWard()
  stage: Stage = 'infusion'
  time = 0
  age = 0
  x = pillow.x
  z = pillow.z
  y = 0
  height = pillow.y
  yaw = 0
  pitch = 1.12
  roll = 0
  vx = 0
  vz = 0
  vy = 0
  stride = 0
  running = 0
  grounded = true
  coyote = 0
  jumpBuffer = 0
  ground: Platform | undefined
  held = new Set<string>()
  stick = { forward: 0, right: 0, run: false }
  impact = 0
  waves: Ripple[] = []
  foe = new Drowner()
  traps: number[] = []
  caught = -1
  nextDrop = 0
  warnedLane?: Crossing
  echoAt = -1
  echoBeat = 0
  lastPulse = 0
  nextBeat = 0
  nextStep = 0
  active = -1
  pull = 0
  current = -1
  message = ''
  messageUntil = 0
  action = ''
  hint = ''
  promptKey = 'E'
  strength = 0
  strain = 0
  q = 0
  idle = 0
  gap = 0
  flash = 0
  wrong = 0
  start = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, height: 0 }
  cause = ''
  constructor(settings: Settings) {
    this.settings = settings
  }
  get fade() {
    if (this.stage === 'infusion' && this.data.removed === 0) return 1 - smooth((this.time - 0.43) / 1.93)
    if (this.stage === 'rescue') return smooth((this.time - 5.64) / 2.22)
    if (this.stage === 'death') return smooth((this.time - 1.07) / 1.14)
    return this.stage === 'end' ? 1 : 0
  }
  get free() {
    return this.stage === 'ward'
  }
  get note() {
    return -1
  }
  get showNotes() {
    return (this.held.has('Tab') && this.free) || this.stage === 'keypad'
  }
  get canReach() {
    return this.stage === 'jam' && this.strain >= cfg.jam && this.aim(propSpot) > 0.925
  }
  get mode() {
    return this.stage === 'jam' && !this.canReach
  }
  get remaining() {
    return contacts.filter((_, i) => !(this.data.removed & (1 << i))).length
  }
  get wet() {
    return this.y <= water && !this.ground
  }
  get finish() {
    return ['jam', 'rescue'].includes(this.stage) || (this.stage === 'death' && this.cause === 'jam')
  }
  get danger() {
    return this.stage === 'keypad' ? clamp(this.time / cfg.entryTime) : this.foe.danger
  }
  get eyes() {
    return { x: this.x, y: this.y + this.height, z: this.z }
  }
  aim(p: Position) {
    const dx = p.x - this.x,
      dy = p.y - this.height - this.y,
      dz = p.z - this.z
    return (
      (dy * Math.sin(this.pitch) -
        (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) * Math.cos(this.pitch)) /
      Math.max(0.001, Math.hypot(dx, dy, dz))
    )
  }
  reset(data = freshWard()) {
    const { settings, sound, save, resetAudio } = this
    resetAudio()
    Object.assign(this, new Hospital(settings), { sound, save, resetAudio, data: structuredClone(data) })
    this.traps = puzzle(data.seed).traps
    if (!data.cp) {
      if (data.removed) {
        this.pitch = -0.4
        this.time = 4
      }
    } else {
      const p = data.cp >= 2 ? dock : (platforms.find((p) => p.id === data.home) ?? landing)
      this.ground = p
      this.x = p.x
      this.z = p.z
      this.y = p.h
      this.pitch = -0.39
      this.height = 1.65
      this.yaw = p.bed ? (Math.sign(p.x) * Math.PI) / 2 : 0
      this.enter('ward')
      if (data.cp === 3) this.enter('cross')
    }
    this.guide()
  }
  checkpoint(n: number, home?: Platform) {
    this.data.cp = n
    if (home) this.data.home = home.id
    this.save(this.data)
  }
  enter(stage: Stage) {
    this.start = { ...xyz(this), yaw: this.yaw, pitch: this.pitch, height: this.height }
    this.stage = stage
    this.time = this.idle = this.jumpBuffer = this.vx = this.vy = this.vz = this.running = 0
    this.action = this.hint = this.message = ''
    this.messageUntil = 0
    this.held.clear()
    if (stage === 'jam') {
      this.gap = 0.401
      this.q = 0.19
      this.impact = 1
      this.sound('slam')
      this.sound('growl')
    }
    if (stage === 'cross') {
      this.foe = new Drowner()
      this.sound('bolt')
      this.sound('gate')
    }
    if (stage === 'rescue') this.sound('scrape')
  }
  fail(why: string) {
    this.cause = why
    this.data.deaths++
    this.enter('death')
    this.impact = 1
    this.sound('gasp')
    this.sound(why === 'jam' ? 'growl' : 'host2')
    this.save(this.data)
  }
  inform(text: string, duration = 3) {
    this.message = text
    this.messageUntil = this.age + duration
  }
  turn(dx: number, dy: number) {
    if (this.free) {
      this.yaw = wrap(this.yaw - dx)
      this.pitch = clamp(this.pitch - dy, -1.47, 1.38)
    } else if (this.stage === 'infusion' && this.time > 3.36 && this.active < 0) {
      this.yaw = clamp(this.yaw - dx, -1.33, 1.33)
      this.pitch = clamp(this.pitch - dy, -1.24, 1.32)
      this.idle = 0
    } else if (this.stage === 'jam') {
      this.yaw = Math.PI + clamp(this.yaw - Math.PI - dx, -1.03, 1.03)
      this.pitch = clamp(this.pitch - dy, -1.34, 0.67)
      this.flash = 0
    }
  }
  key(code: string, down: boolean) {
    if (!down) {
      this.held.delete(code)
      return
    }
    if (this.held.has(code)) return
    this.held.add(code)
    if (this.stage === 'keypad') {
      if (['KeyE', 'KeyS', 'Space', 'Escape'].includes(code)) {
        this.enter('withdraw')
        this.sound('puddle')
        return
      }
      const digit = /^(Digit|Numpad)(\d)$/.exec(code)?.[2]
      if (digit !== undefined && this.data.prefix.length < 6) {
        this.data.prefix += digit
        this.sound('beep', undefined, undefined, 0.26, 0.89 + Number(digit) * 0.032)
        this.wrong = 0
      } else if (code === 'Backspace' || code === 'Delete') {
        this.data.prefix = this.data.prefix.slice(0, -1)
        this.sound('tick')
      } else if (code === 'Enter' || code === 'NumpadEnter') {
        if (this.data.prefix === this.data.code && this.data.records.length === 6) {
          this.data.prefix = ''
          this.checkpoint(3, dock)
          this.enter('cross')
        } else {
          if (this.data.prefix.length === 6) this.data.prefix = ''
          this.wrong = 1.55
          this.sound('beep', undefined, undefined, 0.5, 0.36)
        }
      }
      this.save(this.data)
      return
    }
    if (this.free && code === 'KeyQ') {
      this.yaw = wrap(this.yaw + Math.PI)
      return
    }
    if (this.free && code === 'Space') {
      this.jumpBuffer = 0.15
      return
    }
    if (this.stage === 'jam') {
      if (code === 'KeyE' && !this.settings.assist) this.push(0.134)
      if (code === 'KeyF' && this.canReach) this.enter('rescue')
      return
    }
    if (code !== 'KeyE') return
    this.guide()
    if (this.stage === 'infusion' && this.current >= 0 && this.active < 0) {
      this.active = this.current
      this.pull = 0
      this.sound('paper', undefined, undefined, 0.31)
      return
    }
    if (!this.free || !this.action) return
    if (this.current === 10) {
      if (this.data.records.length !== 6) {
        this.inform('缺少床号记录　' + this.missing(), 4)
        return
      }
      this.checkpoint(2, dock)
      if (this.wet) {
        if (this.foe.mode === 'attack') this.foe.enter('approach')
        this.enter('keypad')
      } else this.enter('approachPanel')
      return
    }
    const p = beds[this.current]
    if (!p) return
    if (!this.data.records.includes(p.bed)) {
      this.data.records.push(p.bed)
      this.sound('paper')
      this.checkpoint(1, p)
    }
    this.inform(pad(p.bed) + ' 床　已记下「' + this.data.code[p.bed - 1] + '」　按住 Tab 核对', 2.5)
  }
  push(v: number) {
    this.idle = 0
    this.q = Math.min(0.74, this.q + v)
    if (this.time >= this.nextBeat) {
      this.sound('stress')
      this.impact = 0.33
      this.nextBeat = this.time + 0.29
    }
  }
  missing() {
    return beds
      .filter((p) => !this.data.records.includes(p.bed))
      .map((p) => pad(p.bed))
      .join(' · ')
  }
  guide() {
    this.current = -1
    this.action = ''
    this.hint = ''
    this.promptKey = 'E'
    if (this.stage === 'infusion' && this.time > 3.36 && this.active < 0) {
      let best = 0.988
      for (const [i, p] of contacts.entries()) {
        if (this.data.removed & (1 << i)) continue
        const { light, middle } = connectors[i]
        const c = Math.max(this.aim(p), this.aim(middle), this.aim(light))
        if (c > best) {
          best = c
          this.current = i
        }
      }
      if (this.current >= 0) this.action = '解除' + contacts[this.current].name
      else this.hint = '移动视线，寻找连接处的指示灯'
      if (this.idle > 4.6) {
        const p = contacts.find((_, i) => !(this.data.removed & (1 << i)))
        if (p)
          this.hint =
            '还有' +
            this.remaining +
            '处连接　' +
            (p.x < -0.14 ? '看左侧' : p.x > 0.14 ? '看右侧' : '看向身前') +
            '的' +
            p.name
      }
      return
    }
    if (this.stage === 'jam') {
      this.action = '抵住隔离门'
      if (this.strain >= cfg.jam) {
        this.hint = '卡死了……左下方有东西。'
        if (this.canReach) {
          this.action = '拿起消防斧'
          this.promptKey = 'F'
          this.hint = ''
        }
      }
      return
    }
    if (!this.free) return
    const message = this.age < this.messageUntil ? this.message : ''
    this.hint = message
    if ((this.ground === dock || this.wet) && distance(this, panel) < 2.67 && this.aim(panel) > 0.83) {
      this.current = 10
      this.action = this.data.records.length < 6 ? '查看门禁要求' : this.wet ? '输入密码' : '涉水靠近面板'
      return
    }
    if (this.wet) {
      this.hint = crossingAt(this.x, this.z) ? '别停！朝岸灯走，靠岸自动跃起' : '水里有东西！　空格跳回高处'
      return
    }
    for (const [i, p] of beds.entries()) {
      const a = chart(p)
      if (this.ground !== p || distance(a, this) > 2.42 || this.z < a.z + 0.04) continue
      if (this.aim(a) > 0.921) {
        if (!this.data.records.includes(p.bed)) {
          this.current = i
          this.action = '记下 ' + pad(p.bed) + ' 床的数字'
        } else if (!message) this.hint = pad(p.bed) + ' 床已记录　按住 Tab 核对'
      } else if (!message && !this.data.records.includes(p.bed)) this.hint = '抬眼看床头的记录牌'
    }
    if (!this.action && !message && !this.hint) {
      if (this.ground === landing) this.hint = '空格跳过积水　从 01 和 02 床开始查找数字'
      if (this.ground?.id === 'west') this.hint = '沿左侧栏杆涉水，去隔离区'
      if (this.ground?.id === 'east') this.hint = '右转进入隔离区　寻找 05 和 06 床'
      if (this.ground === dock)
        this.hint =
          this.data.records.length === 6 ? '看向门中央的操作面板' : '缺少床号记录　' + this.missing()
      if (this.ground?.id.startsWith('junction'))
        this.hint =
          this.data.records.length === 6 ? '记录齐了，去尽头的隔离门' : '两侧床头有数字　按住 Tab 核对'
      if (this.ground?.kind === 'floor' && this.laneAhead()) this.hint = '对准两盏岸灯，按住 W 涉水'
    }
  }
  private laneAhead() {
    return crossings.find((lane) => {
      const dz = this.z - lane.z
      const edge = Math.abs(dz) - lane.length / 2
      return (
        edge >= 0 &&
        edge < 1.85 &&
        Math.abs(this.x - lane.x) < lane.width / 2 &&
        Math.sign(dz) * Math.cos(this.yaw) > 0.82
      )
    })
  }
  wave(x: number, z: number, power: number) {
    this.waves.push({ x, z, power, at: this.age })
  }
  move(dt: number) {
    const k = (s: string) => +this.held.has(s)
    const f = this.stick.forward + k('KeyW') - k('KeyS'),
      r = this.stick.right + k('KeyD') - k('KeyA')
    const run = this.stick.run || k('ShiftLeft') || k('ShiftRight')
    const speed = (this.wet ? (run ? 3 : cfg.wade) : run ? cfg.run : cfg.walk) / Math.max(1, Math.hypot(f, r))
    const ease = 1 - Math.exp(-dt * (this.grounded ? 19 : 10))
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw)
    this.vx = mix(this.vx, (r * cos - f * sin) * speed, ease)
    this.vz = mix(this.vz, (-r * sin - f * cos) * speed, ease)
    const prev = this.ground,
      wet = this.wet,
      was = this.grounded
    const lane = wet && was && crossingAt(this.x, this.z)
    if (
      lane &&
      (f || r) &&
      (this.z - lane.z) * this.vz > 0 &&
      Math.abs(this.z - lane.z) > lane.length / 2 - 0.82
    ) {
      this.jumpBuffer = 0.1
    }
    if (this.jumpBuffer > 0 && (was || this.coyote > 0)) {
      this.vy = cfg.jump + (wet ? 0.45 : 0)
      this.jumpBuffer = this.coyote = 0
      this.grounded = false
      this.sound(wet ? 'surge' : 'foot', undefined, undefined, 0.35)
    }
    this.jumpBuffer -= dt
    this.coyote -= dt
    this.vy -= cfg.gravity * dt
    const bottom = this.y + this.vy * dt
    const blocked = (x: number, z: number) =>
      solidBlocks.some((b) => near(b, x, z, 0.223) && bottom < b.h) ||
      platforms.some(
        (b) =>
          this.y < b.h - 0.107 &&
          bottom < b.h - 0.107 &&
          near(b, x, z, 0.13) &&
          !near(b, this.x, this.z, 0.128),
      )
    const nx = clamp(this.x + this.vx * dt, -12.79, 12.79)
    const nz = clamp(this.z + this.vz * dt, portal + 0.72, 18.45)
    if (!blocked(nx, this.z)) this.x = nx
    if (!blocked(this.x, nz)) this.z = nz
    this.ground = undefined
    if (this.vy <= 0) {
      for (const p of platforms) {
        if (!near(p, this.x, this.z, 0.087) || bottom > p.h + 0.01 || this.y < p.h - 0.11) continue
        this.ground = p
        break
      }
    }
    this.grounded = !!this.ground || bottom <= 0
    if (this.grounded) {
      this.y = this.ground?.h || 0
      this.vy = 0
      if (!was) {
        this.impact = 0.32
        if (this.ground) this.sound(this.ground.kind === 'bed' ? 'foot' : 'grate', undefined, undefined, 0.63)
        if (this.ground?.kind === 'body') {
          this.caught = bodies.indexOf(this.ground)
          if (this.traps.includes(this.caught)) {
            this.fail('body')
            return
          }
        }
      }
      if (this.ground === dock && this.data.records.length === 6 && this.data.cp !== 2)
        this.checkpoint(2, dock)
    } else {
      if (prev && this.vy <= 0) this.coyote = 0.115
      this.y = bottom
    }
    this.running = mix(this.running, this.grounded ? Math.hypot(this.vx, this.vz) / cfg.run : 0, dt * 11)
    this.stride += dt * this.running * 10
    if (!wet && this.wet) {
      this.wave(this.x, this.z, 1.24)
      this.sound('surge')
      this.sound('puddle')
    }
    if (this.grounded && this.running > 0.17 && this.age > this.nextStep) {
      this.nextStep = this.age + 0.32 / Math.max(0.64, this.running)
      this.sound(
        this.wet ? 'puddle' : this.ground?.kind === 'bed' ? 'foot' : 'grate',
        undefined,
        undefined,
        0.36 + 0.22 * this.running,
        0.92 + 0.17 * this.running,
      )
      if (this.wet) this.wave(this.x, this.z, 0.41 + 0.51 * this.running)
    }
  }
  monitor(dt: number) {
    // Telegraph the side of the ambush before the first splash by the player.
    // The reaction window still starts only at actual water contact.
    if (this.ground?.kind === 'floor' && this.foe.mode === 'dormant') {
      const lane = this.laneAhead()
      if (lane && this.warnedLane !== lane) {
        this.warnedLane = lane
        const p = farBank(lane, this.z)
        this.wave(p.x, p.z, 1.5)
        this.sound('surge', p.x, p.z, 0.75, 0.64)
      }
    }
    if (
      this.foe.tick(
        dt,
        this,
        this.wet,
        !!this.ground,
        this.age,
        this.sound,
        this.waves,
        this.stage === 'keypad' ? this.time : undefined,
      )
    )
      this.fail('water')
  }
  tick(dt: number) {
    if (this.stage === 'end') return
    this.data.seconds += dt
    this.age += dt
    this.time += dt
    this.idle += dt
    this.impact = Math.max(0, this.impact - dt * 2.3)
    this.wrong = Math.max(0, this.wrong - dt)
    const t = this.time,
      a = this.start
    const at = (s: number) => t >= s && t - dt < s
    const k = (name: string) => +this.held.has(name)
    if (k('ArrowRight') || k('ArrowLeft') || k('ArrowDown') || k('ArrowUp'))
      this.turn((k('ArrowRight') - k('ArrowLeft')) * dt * 1.92, (k('ArrowDown') - k('ArrowUp')) * dt * 1.43)
    while (this.waves.length && this.waves[0].at < this.age - 1.8) this.waves.shift()
    if (this.age >= this.nextDrop) {
      this.nextDrop = this.age + 1.68 + 0.31 * Math.sin(this.age)
      const i = this.traps[Math.floor(this.age * 0.53) % 3],
        b = bodies[i]
      this.wave(b.x, b.z + 0.46, 0.46)
      this.sound('drop', b.x, b.z, 0.43, 0.72)
      this.wave(this.x + 1.34, this.z - 1.76, 0.22)
    }
    // Bed 04 answers the player's breathing, as foreshadowed by the night report.
    if (this.stage === 'ward' && this.echoAt < 0 && distance(this, beds[3]) < 3.8) {
      this.echoAt = this.age
    }
    if (this.echoAt >= 0 && this.stage === 'ward') {
      const elapsed = this.age - this.echoAt
      if (this.echoBeat < 4 && elapsed >= [0.18, 0.76, 1.83, 3.11][this.echoBeat]) {
        const n = this.echoBeat++
        if (n < 2) this.sound('beep', monitorX(beds[3].x), beds[3].z - 0.89, 0.27, n ? 0.76 : 1.02)
        else if (n === 2) this.sound('exhale', beds[3].x, beds[3].z, 0.41, 0.82)
        else
          this.sound(
            'exhale',
            this.x + 0.81 * Math.sin(this.yaw),
            this.z + 0.81 * Math.cos(this.yaw),
            0.29,
            0.68,
          )
      }
    }
    switch (this.stage) {
      case 'infusion': {
        if (t < 3.37) this.pitch = mix(1.12, -0.515, smooth((t - 1.38) / 1.97))
        if (at(0.54)) this.sound('ring', undefined, undefined, 0.49)
        if (at(1.88)) this.sound('gasp')
        if (this.age > this.nextBeat) {
          this.lastPulse = this.age
          this.nextBeat = this.age + 1.15 + Math.sin(this.age * 2) * 0.19
          this.sound('beep', 1.15, 17, 0.28, this.remaining === 8 ? 1 : 0.72 + this.remaining * 0.05)
        }
        // A short glance after inactivity helps locate the last hidden lead.
        if (this.idle > 5.7 && this.active < 0 && this.current < 0 && this.settings.shake > 0.05) {
          const p = contacts.find((_, i) => !(this.data.removed & (1 << i)))
          if (p) {
            const u = 1 - Math.exp(-3.7 * dt)
            this.yaw = mix(this.yaw, Math.atan2(this.x - p.x, this.z - p.z), u)
            this.pitch = mix(this.pitch, Math.atan2(p.y - this.height, distance(this, p)), u)
          }
        }
        if (this.active >= 0) {
          this.pull += dt
          if (this.pull >= 0.39 && this.pull - dt < 0.39) {
            this.impact = 0.32
            this.sound(contacts[this.active].sound, undefined, undefined, 0.5, 1.22)
            this.sound('exhale', undefined, undefined, 0.43, 0.94 + 0.06 * this.active)
          }
          if (this.pull >= cfg.pull) {
            this.data.removed |= 1 << this.active
            this.active = -1
            this.pull = 0
            this.idle = 0
            this.save(this.data)
            if (!this.remaining) {
              this.enter('rise')
              this.sound('gasp')
            }
          }
        }
        if (this.stage === 'infusion' && !this.remaining) this.enter('rise')
        break
      }
      case 'rise': {
        if (at(0.19)) this.sound('scrape', -1.3, 15.38, 0.32, 1.21)
        if (at(1.27)) this.sound('rattle', 1.7, 15.36, 0.22, 1.06)
        const up = smooth(t / 1.41),
          off = smooth((t - 1.43) / 1.49)
        this.pitch = mix(a.pitch, -0.49, up) - 0.42 * Math.sin(off * PI) + 0.28 * off
        this.yaw = mix(a.yaw, 0, up) - 0.51 * Math.sin(PI * off)
        this.z = mix(a.z, 16.88, up) - 2.03 * off
        this.height = mix(a.height, 1.65, up)
        this.y = 0.23 * up + 0.61 * off + 0.125 * Math.sin(off * PI)
        if (at(1.61) || at(2.24)) {
          const x = t < 2 ? 0.17 : 1.26
          this.wave(x, 13.43, 1.59)
          this.sound('surge', x, 13.43, 0.91, 0.68)
        }
        if (at(2.54)) {
          this.sound('grate')
          this.wave(0.84, 14, 0.52)
        }
        if (t >= 3.14) {
          this.ground = landing
          this.y = landing.h
          this.enter('ward')
          this.checkpoint(1, landing)
        }
        break
      }
      case 'ward':
        this.move(dt)
        if (this.free) this.monitor(dt)
        break
      case 'approachPanel':
      case 'withdraw': {
        const back = this.stage === 'withdraw',
          u = smooth(t / (back ? 0.47 : 0.61))
        this.yaw = a.yaw * (1 - u)
        this.pitch = mix(a.pitch, back ? -0.29 : -0.11, u)
        this.x = a.x * (1 - u)
        this.z = mix(a.z, back ? dock.z : portal + 0.98, u)
        this.y = mix(a.y, back ? dock.h : 0, u) + 0.13 * Math.sin(u * PI)
        if ((!back && at(0.39)) || (back && at(0.1))) {
          this.wave(0, portal + 1.19, 1.07)
          this.sound('surge')
        }
        if (u === 1) {
          this.ground = back ? dock : undefined
          this.enter(back ? 'ward' : 'keypad')
          if (back) {
            this.monitor(dt)
            this.sound('grate')
          }
        }
        break
      }
      case 'keypad':
        if (at(cfg.entryTime - 3)) {
          this.sound('snarl', this.foe.x, this.foe.z, 1, 0.86)
          this.wave(this.foe.x, this.foe.z, 1.65)
        }
        this.monitor(dt)
        break
      case 'cross': {
        const pass = smooth((t - 0.88) / 2.02)
        this.gap = 1.41 * smooth(t / 1.24) - 1.01 * smooth((t - 3.26) / 1.02)
        this.x = a.x * (1 - pass)
        this.z = mix(a.z, portal - 0.711, pass)
        this.y = mix(a.y, 0.51, pass)
        this.yaw = mix(a.yaw, 0, smooth(t / 0.78)) + PI * smooth((t - 2.35) / 1.01)
        this.pitch = mix(a.pitch, -0.06, smooth(t / 0.89)) - 0.14 * Math.sin(pass * PI)
        if (at(1.72)) this.sound('surge')
        if (at(2.33)) {
          this.sound('heavy', 0, portal + 3)
          this.impact = 0.58
        }
        if (at(3.04)) this.sound('engine', 0, portal + 2)
        if (t >= 4.25) {
          this.enter('jam')
          this.nextBeat = 0
          this.flash = 1
        }
        break
      }
      case 'jam': {
        if (this.settings.assist && k('KeyE')) this.push(0.43 * dt)
        this.q = clamp(this.q - dt * 0.153, 0.05, 0.74)
        this.gap = 0.484 - 0.329 * this.q + 0.036 * Math.sin(t * 13)
        if (this.q > 0.31) this.strain += dt
        if (this.strain >= cfg.jam && this.flash > 0) {
          const down = smooth((this.strain - cfg.jam) / 1.24)
          this.pitch = mix(-0.06, -0.943, down)
          this.yaw = PI + 0.91 * down
        }
        if (this.idle > cfg.giveUp || t > 45) this.fail('jam')
        break
      }
      case 'rescue': {
        const lift = smooth((t - 0.38) / 1.14),
          strike = smooth((t - 1.98) / 0.32)
        this.pitch =
          mix(a.pitch, -0.98, smooth(t / 0.41)) +
          0.98 * lift -
          0.36 * strike +
          0.17 * smooth((t - 2.56) / 1.1) -
          0.74 * smooth((t - 4.29) / 2.89)
        this.yaw = mix(a.yaw, PI + 0.69, smooth(t / 0.41)) - 0.69 * lift
        this.height = 1.65 - 0.69 * smooth(t / 0.54) * (1 - lift) - 0.41 * smooth((t - 4.56) / 2.24)
        this.roll = (0.086 * Math.sin(t * 4) * lift + 0.23 * smooth((t - 4.64) / 2.06)) * this.settings.shake
        this.gap = mix(this.gap, 0.31, dt * 3) * (1 - smooth((t - 2.68) / 0.5))
        if (at(0.61)) this.sound('latch')
        if (at(1.63)) this.sound('growl')
        if (at(2.26)) {
          this.sound('clang')
          this.sound('crack')
          this.sound('surge')
          this.impact = 1
          this.wave(0, portal + 0.09, 1.47)
        }
        if (at(3.19)) {
          this.gap = 0
          this.sound('slam')
          this.sound('bolt')
          this.impact = 1
        }
        if (t > 3.17) this.gap = 0
        if (at(3.68)) this.sound('pant')
        if (at(4.68)) this.sound('ring')
        if (at(5.47)) this.sound('gasp', undefined, undefined, 0.84, 0.59)
        if (t >= 8.06) {
          this.data.done = true
          this.save(this.data)
          this.enter('end')
        }
        break
      }
      case 'death': {
        const p = this.cause === 'body' ? bodies[this.caught] : this.foe
        if (this.cause !== 'jam') {
          const sink = smooth((t - 0.6) / 1.07)
          this.pitch = mix(a.pitch, this.cause === 'body' ? -1.21 : -0.39, smooth(t / 0.51)) + 0.87 * sink
          const angle = Math.atan2(this.x - p.x, this.z - p.z + (this.cause === 'body' ? 0.71 : 0))
          this.yaw = a.yaw + wrap(angle - a.yaw) * smooth(t / 0.51)
          this.height = mix(a.height, 0.427, sink)
          this.y = a.y * (1 - sink)
          this.roll = 0.94 * sink
          if (at(0.83)) {
            this.sound('surge')
            this.wave(this.x, this.z, 1.28)
          }
        } else {
          this.gap = 0.71 + 0.51 * smooth(t)
          this.pitch = 0.65 * smooth(t)
        }
        if (t > 2.79) this.reset(this.data)
        break
      }
    }
    this.guide()
  }
}
const PI = Math.PI
