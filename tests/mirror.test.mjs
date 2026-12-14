import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mirror } from '../src/game/mirror.ts'
import { defaults } from '../src/game/config.ts'
import { freshMirror, validMirror, marks, glyphs, survey, spawn, panes } from '../src/game/mirrorPlan.ts'

const make = (cp = 1) => {
  const g = new Mirror({ ...defaults })
  g.reset({ ...freshMirror(592678), cp, lights: 3 })
  return g
}
function tick(g, seconds, hz = 120) {
  for (let i = 0; i < Math.round(seconds * hz); i++) g.tick(1 / hz)
}
function press(g, code) {
  g.key(code, true)
  g.key(code, false)
}
const points = [
  spawn,
  { x: 0, z: 1.17, yaw: 0, pitch: 0 },
  { x: 1.83, z: 1.54, yaw: -0.42, pitch: -0.18 },
  { x: 0, z: 2.54, yaw: -0.32, pitch: -0.14 },
]
test('C3-04 · 4096 seeds reproduce three different marks and cover all choices', () => {
  const seen = new Set()
  for (let i = 0; i < 4096; i++) {
    const seed = (i * 2654435761) >>> 0,
      s = freshMirror(seed)
    assert.ok(validMirror(s))
    assert.equal(new Set(Object.values(marks(seed))).size, 3)
    assert.deepEqual(marks(seed), marks(seed))
    assert.equal(s.truth, marks(seed).truth)
    seen.add(s.truth)
  }
  assert.equal(seen.size, glyphs.length)
  const data = freshMirror(3094)
  for (const d of [
    { truth: data.silver },
    { shade: data.truth },
    { seed: -1 },
    { seconds: null },
    { cp: 3 },
    { done: true },
    { deaths: -1 },
    { prior: [null] },
    { version: 2 },
  ]) {
    assert.equal(validMirror({ ...data, ...d }), false)
  }
})
test('C3-02..04 · projection, viewing angle and 400ms settling determine the visible mark', () => {
  const g = make()
  for (const [mode, point] of points.entries()) {
    Object.assign(g, point)
    assert.equal(survey(g).mode, mode)
    tick(g, 0.29)
    assert.equal(g.symbol, -1)
    tick(g, 0.19)
    assert.equal(g.observed, mode)
    assert.equal(g.symbol, [-1, g.data.silver, g.data.shade, g.data.truth][mode])
  }
  assert.equal(g.data.cp, 2)
  g.pitch = 1.25
  tick(g, 0.018)
  assert.equal(g.symbol, -1)
  for (let i = 0; i < 15; i++) {
    g.pitch = i % 2 ? -0.14 : 1.25
    tick(g, 0.11)
    assert.equal(g.symbol, -1)
  }
  g.pitch = -0.14
  tick(g, 0.51)
  assert.equal(g.symbol, g.data.truth)
})
test('C3-04 · the dual view is reachable even at the smallest FOV, at 4:3 and 16:9', () => {
  for (const fov of [62, 78, 92])
    for (const aspect of [4 / 3, 16 / 9]) {
      const g = make(2)
      g.settings.fov = fov
      g.aspect = aspect
      for (let i = 0; i < 37 && survey(g).mode !== 3; i++) g.turn(0.01, 0)
      tick(g, 1)
      assert.equal(g.symbol, g.data.truth)
    }
})
test('C3-05 · a dangerous turn survives loss of sight, detaches, pursues, kills once and preserves the seed', () => {
  for (const mode of [1, 2])
    for (const fps of [30, 60, 120]) {
      const g = make()
      Object.assign(g, points[mode])
      tick(g, 1.4, fps)
      const before = marks(g.data.seed)
      assert.equal(g.turnFrom, mode)
      g.turn(0.065, 0.023)
      tick(g, 0.4, fps)
      assert.equal(g.stage, 'watch')
      g.turn(1.4, 0)
      tick(g, 0.24, fps)
      assert.equal(g.stage, 'watch')
      g.turn(0.97, 0)
      assert.equal(g.stage, 'startle')
      assert.equal(g.turnFrom, mode)
      tick(g, 1.15, fps)
      assert.equal(g.stage, 'flight')
      tick(g, 3, fps)
      assert.equal(g.stage, 'death')
      tick(g, 2.3, fps)
      assert.equal(g.stage, 'watch')
      assert.equal(g.data.deaths, 1)
      assert.deepEqual(marks(g.data.seed), before)
      assert.equal(g.x, spawn.x)
    }
})
test('C3-05 · a full turn with both conditions, a slow turn or a turn with no clue is safe', () => {
  for (const mode of [0, 1, 3]) {
    const g = make()
    Object.assign(g, points[mode])
    tick(g, 1.8)
    if (mode === 1) {
      for (let i = 0; i < 45; i++) {
        g.turn(0.07, 0)
        tick(g, 0.1)
      }
    } else press(g, 'KeyQ')
    if (mode === 3) assert.equal(g.stage, 'startle')
    tick(g, 1.25)
    assert.equal(g.stage, 'watch')
    assert.equal(g.data.deaths, 0)
  }
})
test('C3-06 · all three mirrors support cancelling, changing the selection and early success', () => {
  for (const [i, p] of panes.entries()) {
    const g = make()
    Object.assign(g, { x: p.x + 1.54 * Math.sin(p.yaw), z: p.z + 1.54 * Math.cos(p.yaw), yaw: p.yaw })
    assert.equal(g.reach, i)
    press(g, 'KeyE')
    press(g, 'Enter')
    assert.equal(g.stage, 'inscribe')
    press(g, 'Digit3')
    press(g, 'KeyQ')
    assert.equal(g.stage, 'watch')
    press(g, 'KeyE')
    press(g, 'Digit3')
    press(g, 'Digit' + (g.data.truth + 1))
    press(g, 'Enter')
    press(g, 'Enter')
    assert.equal(g.stage, 'release')
    tick(g, 8)
    assert.equal(g.stage, 'end')
    assert.ok(g.data.done && validMirror(g.data))
    assert.equal(g.data.deaths, 0)
  }
})
test('C3-06 · wrong choices cannot skip the failure or change the puzzle on recovery', () => {
  const g = make(2),
    answer = g.data.truth
  for (let i = 1; i <= 3; i++) {
    tick(g, 1.64)
    press(g, 'KeyE')
    g.select(g.data.shade)
    g.confirm()
    assert.equal(g.stage, 'reject')
    g.select(answer)
    g.confirm()
    tick(g, 2)
    assert.equal(g.stage, 'death')
    tick(g, 3)
    assert.equal(g.data.deaths, i)
    assert.equal(g.data.done, false)
    assert.equal(g.data.cp, 2)
    assert.equal(g.symbol, answer)
    assert.equal(g.held.size, 0)
  }
})
test('C3-04 · walking through the observation area does not unlock an unseen checkpoint', () => {
  const g = make()
  g.yaw = 0
  g.key('KeyW', true)
  tick(g, 7.45)
  g.key('KeyW', false)
  tick(g, 0.86)
  assert.equal(g.symbol, g.data.silver)
  assert.equal(g.data.cp, 1)
})
test('C3 · normal movement stops at the wall, a distant, off-target or airborne press cannot open the mirror', () => {
  const g = make(0)
  tick(g, 3.5)
  assert.equal(g.data.cp, 1)
  press(g, 'KeyE')
  assert.equal(g.stage, 'watch')
  g.yaw = 0
  g.key('KeyW', true)
  tick(g, 8)
  assert.ok(g.z >= 0.98 && g.z <= 1)
  g.key('KeyW', false)
  press(g, 'Space')
  tick(g, 0.25)
  press(g, 'KeyE')
  assert.equal(g.stage, 'watch')
  tick(g, 0.6)
  g.pitch = -1.36
  assert.equal(g.reach, -1)
})

test('Side mirrors light in either order, survive reload, prevent early truth at the ring', () => {
  for (const order of [
    [1, 2],
    [2, 1],
  ]) {
    const g = make()
    g.data.lights = 0
    Object.assign(g, points[3])
    tick(g, 1)
    assert.notEqual(g.symbol, g.data.truth)
    assert.equal(g.data.cp, 1)
    for (const i of order) {
      const p = panes[i]
      Object.assign(g, { x: p.x + Math.sin(p.yaw) * 2, z: p.z, yaw: p.yaw, pitch: 0 })
      tick(g, 0.45)
      assert.equal(g.data.lights & i, 0)
      tick(g, 0.4)
      assert.equal(g.data.lights & i, i)
      g.reset(g.data)
      assert.equal(g.data.lights & i, i)
    }
    Object.assign(g, points[3])
    tick(g, 1)
    assert.equal(g.symbol, g.data.truth)
    assert.equal(g.data.cp, 2)
  }
  const g = make()
  const old = { ...g.data, cp: 2 }
  delete old.lights
  assert.ok(validMirror(old))
  g.reset(old)
  tick(g, 1)
  assert.equal(g.symbol, g.data.truth)
  assert.ok(!validMirror({ ...old, lights: 9 }))
})
