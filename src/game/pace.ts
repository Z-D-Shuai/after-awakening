import { B, clamp, mix, smooth, obstacles, wrap, qte } from './config.ts'
import type { Prison } from './prison.ts'

export const interlock = { gate: 9.52, lever: 1.65, relay: 22.97, impact: 6.86, run: 5.4 }
export const initialTiles = [3, 6, 5, 6, 10, 9, 5, 9, 12]
export const turnTile = (tile: number) => ((tile << 1) & 15) | (tile >> 3)

// Four terminals per porcelain switch, clockwise from north. Only matching contacts conduct.
export function current(tiles: number[]) {
  const live = new Set<number>()
  const pending = tiles[3] & 8 ? [3] : []
  while (pending.length) {
    const i = pending.pop()!
    if (live.has(i)) continue
    live.add(i)
    for (const [dir, offset] of [-3, 1, 3, -1].entries()) {
      if ((dir === 1 && i % 3 === 2) || (dir === 3 && i % 3 === 0)) continue
      const n = i + offset
      if (tiles[i] & (1 << dir) && tiles[n] & (1 << (dir + 2) % 4)) pending.push(n)
    }
  }
  return live
}
export function connected(tiles: number[]) {
  return Boolean(tiles[5] & 2) && current(tiles).has(5)
}

export function panelKey(g: Prison, code: string) {
  const i = g.cell
  if (code === 'KeyQ' || code === 'Escape') {
    g.panel = false
    g.held.clear()
    g.help()
    return
  }
  if (g.powered) return
  const col = i % 3,
    row = Math.floor(i / 3)
  if (code === 'KeyA' || code === 'ArrowLeft') g.cell = i - (col > 0 ? 1 : 0)
  if (code === 'KeyD' || code === 'ArrowRight') g.cell = i + (col < 2 ? 1 : 0)
  if (code === 'KeyW' || code === 'ArrowUp') g.cell = i - (row > 0 ? 3 : 0)
  if (code === 'KeyS' || code === 'ArrowDown') g.cell = i + (row < 2 ? 3 : 0)
  if (g.cell !== i) g.sound('tick', undefined, undefined, 0.19)
  if (code !== 'KeyE' && code !== 'Enter' && code !== 'Space') return
  const turns = g.data.tiles!
  turns[i] = turnTile(turns[i])
  g.sound('latch', undefined, undefined, 0.51, 0.9 + 0.052 * i)
  if (connected(turns)) {
    g.signalTime = g.age
    g.sound('gate', 0, B, 1, 0.69)
    g.sound('bolt', 1.06, interlock.relay, 0.84)
    say(g, '转运闸通电了。尽头传来一声闷响。', 4.9)
    g.ambient = 3.8
  }
  g.save(g.data)
}
export function say(g: Prison, msg: string, duration = 3.6) {
  g.message = msg
  g.warning = duration
}
const aim = (g: Prison, x: number, z: number, d = 1.96) =>
  Math.hypot(x - g.x, z - g.z) < d && g.facing(x, z, 0.61) && g.pitch < 0.64 && g.pitch > -1.37

export function openingHelp(g: Prison) {
  const step = g.data.keyStage ?? 0
  const o = obstacles[0]
  if (g.z < 2.05 && g.facing(0, 0, 0.65) && Math.abs(g.pitch) < 1.08) {
    g.action = step === 2 ? '拉开 A 门' : '试拉 A 门'
  } else if (aim(g, 1.12, interlock.lever) && step !== 2) {
    g.action = step === 1 ? '插入钥匙，压下手柄' : '查看应急锁'
  } else if (aim(g, o.x, o.z, 2.16)) {
    g.near = 0
    g.action = '翻看夜班交接'
  } else if (g.z > 7.45 && g.facing(0, interlock.gate + 0.04, 0.7)) {
    g.action = '检查内栅'
  }
  if (g.time < 8 && !step) g.hint = 'WASD 移动　 鼠标观察　 Q 回头'
  else if (step === 1) g.hint = '回到 A 门，寻找右墙的黄色应急箱'
  else if (step === 2) g.hint = '锁舌已脱开。试着拉开 A 门。'
  else if (g.time > 32) g.hint = '内栅边的推车上压着一张交接单。'
  else g.hint = '找一条出去的路'
}

export function handleAction(g: Prison) {
  const act = g.action
  if (
    act === '试拉 A 门' ||
    act === '查看应急锁' ||
    act === '检查内栅' ||
    act === '检查门锁' ||
    act === '检查 B 门'
  ) {
    g.impact = 0.18
    g.sound('rattle', g.x, g.z, 0.68)
    if (act === '试拉 A 门') say(g, '锁死了。右边墙上有个黄色的应急箱。')
    if (act === '查看应急锁') say(g, '钥匙不在锁上。标签写着「夜班推车保管」。')
    if (act === '检查内栅') say(g, '内栅与 A 门互锁。栅栏旁有辆值班推车。')
    if (act === '检查门锁') say(g, '门外还有人。只能往走廊深处走。')
    if (act === '检查 B 门') say(g, '转运闸断电了。顺着黄线回到 006 号牢房旁的配电盘。', 5.1)
  } else if (act === '插入钥匙，压下手柄') {
    g.data.keyStage = 2
    g.leverAt = g.age
    g.sound('latch', 1.02, interlock.lever, 0.83)
    g.sound('bolt', 0, 0, 0.84, 0.74)
    say(g, '锁舌弹开了。拉开 A 门。', 2.35)
    g.save(g.data)
  } else if (act === '拉开 A 门') {
    g.warning = 0
    g.enter('rush')
    g.sound('gate', 0, 0, 0.64, 0.68)
  } else if (act === '检查配电盘') {
    g.panel = true
    g.held.clear()
    g.flip = g.vx = g.vz = g.running = 0
    g.warning = 0
    g.sound('clank', 1, interlock.relay, 0.47)
  } else if (act === '侧身挤过') g.enter('slip')
  else if (act === '拉开隔离门') {
    g.enter('pry')
    g.tap()
  }
}

export function recordHelp(g: Prison) {
  if (!g.powered && aim(g, 1.076, interlock.relay, 2.15)) {
    g.action = '检查配电盘'
    return
  }
  for (const [i, o] of obstacles.entries()) {
    if (aim(g, o.x, o.z) && g.pitch < 0.26) {
      g.action = '翻看记录'
      g.near = i
      break
    }
  }
}
export function search(g: Prison, t: number, dt: number) {
  for (const [at, name, x, z, gain] of [
    [7.5, 'drop', -1, 5.9, 0.52],
    [16, 'scrape', 0.7, -2, 0.55],
    [32, 'clank', -1, 8.7, 0.72],
    [49, 'whine', 1.1, 1.5, 0.32],
  ] as const) {
    if (t >= at && t - dt < at) g.sound(name, x, z, gain, 0.84)
  }
  if (t > 55) {
    g.ambient -= dt
    if (g.ambient < 0) {
      g.sound('drop', 1.55, 7, 0.51)
      g.ambient = 9 + 4 * Math.sin(t)
    }
  }
}
export const sprint = (f: number) => {
  const x = clamp((f - interlock.run) / (interlock.impact - interlock.run))
  // Accelerate out of a dead stop, reaching full speed in the last few strides.
  return x * x * (1.6 - 0.6 * x)
}

export function rush(g: Prison, t: number, dt: number) {
  const at = (a: number) => t >= a && t - dt < a
  const ease = (a: number, b: number) => smooth((t - a) / (b - a))
  const start = g.start
  const run = sprint(t)
  g.x = mix(start.x, 0, ease(0, 0.72))
  g.z = mix(start.z, 0.84, ease(0, 0.81)) - 0.23 * ease(5.77, 6.85)
  g.yaw = start.yaw + wrap(-start.yaw) * ease(0, 0.76)
  g.pitch = mix(start.pitch, -0.22, ease(0, 0.69)) + 0.148 * ease(0.83, 2.24) - 0.018 * run
  g.gap = 0.285 * ease(0.72, 1.92) - 0.077 * ease(5.93, 6.86)
  if (at(0.71)) g.sound('scrape', -0.23, 0, 0.53, 0.75)
  if (at(1.18)) g.sound('hinge', -0.4, 0, 0.38, 0.66)
  if (at(3.62)) g.sound('hitTurn', undefined, undefined, 1.03)
  if (at(2.93)) g.sound('creak', 0.31, 0.23, 0.63, 0.68)
  if (at(4.64)) g.sound('exhale', 0, -4.93, 0.8, 0.74)
  for (const [i, beat] of [5.4, 5.78, 6.06, 6.29, 6.49, 6.66, 6.81].entries()) {
    if (!at(beat)) continue
    g.sound(i % 2 ? 'heel1' : 'heel2', i % 2 ? 0.19 : -0.19, mix(-5.48, -0.39, run), 0.89, 0.94 + 0.04 * i)
    g.impact = 0.11 + 0.26 * run
  }
  if (at(5.68)) g.sound('hostRush', 0, -2.86, 0.98, 1.07)
  if (at(6.62)) g.sound('hitCrash', undefined, undefined, 0.66)
  if (at(6.34)) g.sound('snarl', -0.8, -2.2, 0.91, 0.91)
  if (t >= interlock.impact) g.enter('door')
}
export function pry(g: Prison, t: number, dt: number) {
  const settle = smooth(t / 0.63),
    p = g.q
  g.x = mix(g.start.x, 0, settle)
  g.z = mix(g.start.z, 0.804, settle) + 0.021 * Math.sin(t * 11) * settle
  g.yaw = mix(g.start.yaw, 0, settle)
  g.pitch = mix(g.start.pitch, -0.28, settle)
  g.gap = settle * p * (0.095 + 0.008 * Math.sin(14 * t))
  const pressure = clamp(t / qte.pry.limit)
  g.bx = mix(g.bx, 0, dt * 3)
  g.brute = mix(g.threatStart, 1.71, pressure)
  g.attacking = smooth((pressure - 0.58) / 0.4)
  g.thud -= dt
  if (g.thud <= 0) {
    g.sound('heavy', g.bx, g.brute, 0.77 + pressure * 0.18)
    g.thud = 0.67 - 0.38 * pressure
    g.impact = 0.19 + pressure * 0.26
  }
  if (t >= 0.34 && t - dt < 0.34) g.sound('hitPull', undefined, undefined, 0.63)
  if (t >= 0.8 && t - dt < 0.8) g.sound('strain', undefined, undefined, 0.42, 0.84)
  if (t >= 2.2 && t - dt < 2.2) g.sound('pryMetal', -0.46, 0, 0.56, 0.68)
  if (t >= 4.8 && t - dt < 4.8) g.sound('deep', g.bx, g.brute, 0.97, 1.15)
}
