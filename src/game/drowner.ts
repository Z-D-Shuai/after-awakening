import { clamp } from './config.ts'
import { crossingAt, farBank, platforms, portal, solidBlocks, tuning, type Crossing } from './wardPlan.ts'
import type { Sound } from './prison.ts'

type Point = { x: number; z: number }
export type Ripple = Point & { at: number; power: number }
export type Sense = 'dormant' | 'alert' | 'approach' | 'attack' | 'search' | 'retreat'
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const grid = 0.25,
  cols = 105,
  rows = (18.75 - portal) / grid
const point = (i: number) => ({
  x: ((i % cols) - 52) * grid,
  z: (Math.floor(i / cols) + portal / grid + 1) * grid,
})
const index = ({ x, z }: Point) =>
  clamp(Math.round(z / grid) - portal / grid - 1, 0, rows - 1) * cols +
  clamp(Math.round(x / grid) + 52, 0, cols - 1)
const solids = [...solidBlocks, ...platforms.filter((p) => p.kind !== 'body')]
const blocked = Uint8Array.from({ length: cols * rows }, (_, i) => {
  const p = point(i)
  return +solids.some((b) => Math.abs(p.x - b.x) < b.w / 2 + 0.065 && Math.abs(p.z - b.z) < b.d / 2 + 0.065)
})
// Flood from the last sound. Stop at the nearest free cell for bank edges.
function path(a: Point, b: Point) {
  const start = index(a),
    dest = index(b),
    via = new Int32Array(cols * rows).fill(-1)
  const queue = [start]
  let best = start,
    min = dist(a, b)
  via[start] = start
  for (let j = 0; j < queue.length; j++) {
    const i = queue[j],
      d = dist(point(i), b)
    if (d < min) {
      best = i
      min = d
    }
    if (i === dest || min < 0.18) break
    for (const step of [-1, 1, cols, -cols]) {
      const k = i + step
      if (via[k] !== -1 || blocked[k] || Math.abs((i % cols) - (k % cols)) > 1) continue
      via[k] = i
      queue.push(k)
    }
  }
  const road = []
  for (let i = best; i !== start; i = via[i]) road.push(point(i))
  return road
}
export class Drowner {
  mode: Sense = 'dormant'
  x = 0
  z = 0
  yaw = 0
  time = 0
  exposed = 0
  window = tuning.window
  lane?: Crossing
  stride = 0
  splash = 0
  home: Point = { x: 0, z: 0 }
  target: Point = { x: 0, z: 0 }
  path: Point[] = []
  enter(mode: Sense) {
    this.mode = mode
    this.time = 0
    this.splash = 0
  }
  get danger() {
    return this.mode === 'attack'
      ? 1
      : this.mode === 'approach' || this.mode === 'alert'
        ? clamp(Math.min(this.exposed / this.window, 1 - dist(this, this.target) / 8))
        : 0
  }
  listen(p: Point) {
    const lane = crossingAt(p.x, p.z)
    this.lane = lane
    this.window = lane ? lane.length / tuning.wade + 0.35 : tuning.window
    if (this.mode === 'dormant' && lane) {
      this.home = farBank(lane, p.z)
      this.x = this.home.x
      this.z = this.home.z
    } else if (this.mode === 'dormant') {
      const side = p.x > 0 ? -1 : 1
      const candidates: Point[] = []
      for (const z of [-32.9, -29.5, -23, -18, -16.9, -13.5, -7.4, -3.5, 3.5, 7.5, 13.5, 16.9])
        for (const x of [2.22, 5.73, 9.8, -2.22, -5.73, -9.8]) {
          const spot = { x, z },
            d = dist(spot, p)
          if (!blocked[index(spot)] && d >= 4.9 && d < 10) candidates.push(spot)
        }
      this.home =
        p.z < portal + 2
          ? { x: side * 6.7, z: portal + 3.2 }
          : candidates.sort((a, b) => dist(a, p) - dist(b, p))[0] || { x: side * 6.7, z: 0 }
      this.x = this.home.x
      this.z = this.home.z
    }
    this.exposed = 0
    this.track(p)
    this.enter('alert')
  }
  private track(p: Point) {
    const lane = this.lane
    this.target = { x: p.x, z: p.z }
    // Flank a moving player first, then close the last metre for the grab.
    const x = lane && this.exposed < this.window - 0.32 ? lane.x + lane.flank : p.x
    this.path = path(this, { x, z: p.z })
  }
  move(dt: number, speed: number) {
    let step = dt * speed
    while (step > 0 && this.path.length) {
      const to = this.path.at(-1)!,
        d = dist(to, this)
      const u = Math.min(d, step) / Math.max(0.00001, d)
      this.x += (to.x - this.x) * u
      this.z += (to.z - this.z) * u
      if (d <= step) this.path.pop()
      step -= d
    }
    this.stride += dt * speed * 2.4
  }
  tick(
    dt: number,
    p: Point,
    wet: boolean,
    safe: boolean,
    at: number,
    sound: Sound,
    waves: Ripple[],
    keypadTime?: number,
  ) {
    this.time += dt
    if (safe && ['alert', 'approach', 'attack'].includes(this.mode)) {
      this.enter('search')
      sound('seep', this.x, this.z, 0.58, 0.88)
    }
    if (wet && ['dormant', 'retreat', 'search'].includes(this.mode)) {
      this.listen(p)
      sound('snarl', this.x, this.z, 0.98, 0.68)
    }
    const m = this.mode
    if (m === 'dormant') return false
    if (m === 'search' && this.time > (this.lane ? 1.05 : tuning.search)) {
      this.path = path(this, this.home)
      this.enter('retreat')
    } else if (m === 'retreat') {
      this.move(dt, 2.83)
      if (this.lane ? this.time > 0.78 : !this.path.length || this.time > tuning.retreat)
        this.enter('dormant')
    } else if (m !== 'search') {
      this.exposed += dt
      const close = this.window - 0.32
      if (
        wet &&
        (dist(this.target, p) > 0.39 || (this.lane && this.exposed >= close && this.exposed - dt < close))
      )
        this.track(p)
      if (m === 'alert' && this.time > 0.21) this.enter('approach')
      if (m === 'approach') {
        // The recessed exit has a longer approach along the wall.
        const speed =
          keypadTime !== undefined
            ? keypadTime < tuning.entryTime - 3
              ? 0.54
              : 2.35
            : this.lane && this.exposed < 0.84
              ? 1.32
              : 5.05
        if (dist(this, p) > 0.96) this.move(dt, speed)
        if (
          (keypadTime === undefined
            ? this.exposed >= this.window
            : keypadTime >= tuning.entryTime - tuning.attack) &&
          wet &&
          dist(this, p) < 1.22
        ) {
          this.enter('attack')
          sound('host1', this.x, this.z, 0.84, 0.84)
        }
      }
      if (m === 'attack' && this.time > tuning.attack) {
        if (wet && dist(this, p) < 1.46) return true
        this.enter('approach')
      }
    }
    if (dist(this, p) > 0.12) this.yaw = Math.atan2(p.x - this.x, p.z - this.z)
    this.splash -= dt
    if (this.splash <= 0) {
      const rush = this.mode === 'approach' || this.mode === 'attack'
      this.splash = rush ? 0.205 : this.mode === 'search' ? 0.76 : 0.36
      waves.push({ x: this.x, z: this.z, at, power: rush ? (this.lane ? 1.36 : 0.96) : 0.42 })
      sound('surge', this.x, this.z, rush ? 0.89 : 0.32, rush ? 0.82 : 0.65)
    }
    return false
  }
}
