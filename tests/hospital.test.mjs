import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Hospital, chart, propSpot } from '../src/game/hospital.ts'
import { defaults } from '../src/game/config.ts'
import {
  platforms,
  crossings,
  wardRows,
  puzzle,
  freshWard,
  beds,
  bodies,
  contacts,
  dock,
  validWard,
  tuning,
} from '../src/game/wardPlan.ts'

const make = (cp = 1, seed = 1612) => {
  const g = new Hospital({ ...defaults })
  g.reset({ ...freshWard(seed), cp, removed: cp ? 255 : 0, records: cp >= 2 ? [3, 5, 1, 2, 6, 4] : [] })
  return g
}
function wait(g, t, hz = 120) {
  for (let i = 0; i < Math.round(t * hz); i++) g.tick(1 / hz)
}
function press(g, code = 'KeyE') {
  g.key(code, true)
  g.key(code, false)
}
function face(g, p) {
  g.yaw = Math.atan2(g.x - p.x, g.z - p.z)
  g.pitch = Math.atan2(p.y - g.y - g.height, Math.hypot(g.x - p.x, g.z - p.z))
}
function travel(g, x, z, launch, wade = 0) {
  const len = Math.hypot(x - g.x, z - g.z)
  face(g, { x, z, y: 1.3 })
  g.key('KeyW', true)
  if (launch !== undefined) {
    wait(g, launch / 3)
    press(g, 'Space')
  }
  wait(g, (len - (launch || 0)) / 3 + wade)
  g.key('KeyW', false)
  wait(g, 0.45)
  assert.ok(
    g.ground && Math.hypot(g.x - x, g.z - z) < 0.27,
    JSON.stringify([x, z, g.x, g.z, g.stage, g.ground?.id]),
  )
  assert.equal(g.stage, 'ward')
}
test('C2-01 require all eight distinct, aimed and released terminals before rising', () => {
  const g = make(0)
  wait(g, 3.5)
  for (const i of [5, 0, 1, 2, 3, 7, 4, 6]) {
    face(g, contacts[i])
    press(g)
    assert.equal(g.active, i)
    press(g)
    wait(g, 0.9)
    assert.ok(g.data.removed & (1 << i))
    assert.equal(g.data.cp, 0)
    if (i !== 6) assert.equal(g.stage, 'infusion')
  }
  assert.equal(g.stage, 'rise')
  wait(g, 3.3)
  assert.equal(g.data.cp, 1)
  assert.equal(g.ground.id, 'landing')
})
test('C2-02/05 walk and jump to all beds and dock at normal speed', () => {
  const g = make()
  travel(g, 0, 10, 0.68)
  for (const [i, p] of beds.entries()) {
    if (i === 2) travel(g, 0, 0, undefined, 0.223)
    if (i === 4) {
      travel(g, 0, -10, undefined, 0.314)
      travel(g, -5.6, -10)
      travel(g, -5.6, -19, undefined, 0.325)
      travel(g, 0, -19)
      travel(g, 0, -26)
    }
    travel(g, p.x, p.z, 6.59)
    face(g, chart(p))
    press(g)
    assert.ok(g.data.records.includes(i + 1))
    travel(g, 0, wardRows[Math.floor(i / 2)], 0.82)
  }
  travel(g, 0, dock.z, 4.52)
  assert.equal(g.data.cp, 2)
  assert.equal(g.data.deaths, 0)
})
test('C2-03 jump on each kind of body, only traps grab', () => {
  for (const p of bodies) {
    const g = make()
    g.x = p.x
    g.z = p.z
    g.ground = undefined
    g.grounded = false
    g.y = 1
    wait(g, 0.41)
    assert.equal(g.stage === 'death', g.traps.includes(bodies.indexOf(p)))
  }
})
test('C2-04 normal player can leave the water during grace, search clears, remaining in water kills', () => {
  for (const hz of [30, 60, 120]) {
    const g = make()
    g.z = 13.73
    g.y = 0
    g.ground = undefined
    wait(g, 1.37, hz)
    assert.equal(g.stage, 'ward')
    assert.equal(g.foe.mode, 'approach')
    g.key('KeyS', true)
    press(g, 'Space')
    wait(g, 0.64, hz)
    g.key('KeyS', false)
    wait(g, 0.19, hz)
    assert.equal(g.stage, 'ward')
    assert.equal(g.foe.mode, 'search')
    wait(g, 5.4, hz)
    assert.equal(g.foe.mode, 'dormant')
    const c = make()
    c.z = 13.73
    c.y = 0
    c.ground = undefined
    wait(c, 1.54, hz)
    assert.equal(c.data.deaths, 0)
    wait(c, 1, hz)
    assert.equal(c.data.deaths, 1)
    wait(c, 3, hz)
    assert.equal(c.stage, 'ward')
    assert.equal(c.data.code, g.data.code)
  }
})
test('C2-05 2048 seeds, repeats, leading zeroes, save corruption', () => {
  const codes = new Set()
  for (let seed = 0; seed < 2048; seed++) {
    const p = puzzle(seed)
    assert.deepEqual(p, puzzle(seed))
    assert.match(p.code, /^\d{6}$/)
    assert.equal(new Set(p.traps).size, 3)
    assert.ok(validWard(freshWard(seed)))
    codes.add(p.code)
  }
  assert.ok(codes.size > 1900 && [...codes].some((x) => x[0] === '0' && new Set(x).size < 6))
  for (const s of [
    { cp: 5 },
    { seed: '5' },
    { records: [2, 2] },
    { home: 'corpse2' },
    { prefix: 443 },
    { code: 'x' },
    { removed: -1 },
    { cp: 3 },
  ])
    assert.ok(!validWard({ ...freshWard(4), ...s }))
})
test('C2-06 withdraw, prefix, wrong code, retry, C2-07 obstruction and scripted completion', () => {
  const g = make(2)
  press(g)
  wait(g, 0.78)
  assert.equal(g.stage, 'keypad')
  for (const n of '111111') press(g, 'Digit' + n)
  press(g, 'Enter')
  assert.ok(g.wrong > 0)
  const code = g.data.code
  for (const n of code.slice(0, 3)) press(g, 'Digit' + n)
  wait(g, 0.3)
  press(g)
  wait(g, 0.6)
  assert.equal(g.ground, dock)
  assert.equal(g.data.prefix, code.slice(0, 3))
  wait(g, 5.2)
  press(g)
  wait(g, 0.95)
  for (const n of code.slice(3)) press(g, 'Digit' + n)
  press(g, 'Enter')
  assert.equal(g.stage, 'cross')
  wait(g, 4.4)
  for (let i = 0; i < 42; i++) {
    press(g)
    wait(g, 0.22)
  }
  assert.equal(g.stage, 'jam')
  assert.ok(g.gap > 0.25 && g.q <= 0.74)
  g.pitch = 0
  press(g, 'KeyF')
  assert.equal(g.stage, 'jam')
  face(g, propSpot)
  press(g, 'KeyF')
  assert.equal(g.stage, 'rescue')
  wait(g, 8.4)
  assert.ok(g.data.done)
  assert.equal(g.data.deaths, 0)
})
test('C2-01 partial removal and C2-07 assisted hold survive pause and release', () => {
  const g = make(0)
  wait(g, 3.53)
  face(g, contacts[0])
  press(g)
  wait(g, 1)
  assert.equal(g.data.removed, 1)
  g.reset(g.data)
  assert.equal(g.remaining, 7)
  assert.ok(validWard(g.data))
  const h = make(3)
  h.settings.assist = true
  wait(h, 4.4)
  h.key('KeyE', true)
  wait(h, 6.7)
  assert.equal(h.stage, 'jam')
  assert.ok(h.canReach)
  h.held.clear()
  h.key('KeyF', true)
  wait(h, 8.5)
  assert.ok(h.data.done)
})
function bank(lane, side) {
  const g = make()
  g.x = lane.x
  g.z = lane.z + side * (lane.length / 2 + 1.1)
  g.yaw = side === 1 ? 0 : Math.PI
  wait(g, 0.1)
  assert.ok(g.ground)
  return g
}
test('C2-02 three uninterrupted water gaps exceed a running jump even with late takeoff', () => {
  assert.equal(crossings.length, 3)
  for (const lane of crossings) {
    for (const p of platforms) assert.ok(Math.abs(p.z - lane.z) >= (lane.length + p.d) / 2 - 1e-6, p.id)
    for (const side of [-1, 1]) {
      const g = bank(lane, side)
      g.key('ShiftLeft', true)
      g.key('KeyW', true)
      while (g.ground && g.age < 1) g.tick(1 / 120)
      wait(g, 0.1)
      press(g, 'Space')
      wait(g, 0.1)
      assert.ok(g.vy > 0)
      wait(g, 0.72)
      assert.ok(g.foe.exposed > 0)
    }
  }
})
test('C2-04 normal walk both ways surfaces a visible threat and clears each bank without jumping manually', () => {
  for (const lane of crossings)
    for (const side of [-1, 1])
      for (const hz of [30, 60, 120]) {
        const g = bank(lane, side)
        assert.equal(g.foe.mode, 'dormant')
        assert.equal(g.foe.exposed, 0)
        assert.ok(g.waves.some((w) => w.power === 1.5 && (w.z - lane.z) * side < 0))
        const sounds = []
        g.sound = (name, x, z) => sounds.push({ name, x, z })
        g.key('KeyW', true)
        wait(g, 1.05, hz)
        assert.ok(g.wet)
        assert.equal(g.foe.mode, 'approach')
        assert.ok((g.z - g.foe.z) * side > 1)
        assert.ok(sounds.some((s) => s.name === 'snarl' && Number.isFinite(s.x)))
        assert.ok(g.waves.some((w) => w.power > 1 && Math.abs(w.x - lane.x) > 0.5))
        wait(g, lane.length / tuning.wade - 0.25, hz)
        assert.ok(g.ground, JSON.stringify([lane, side, hz, g.z, g.y]))
        assert.ok((g.z - lane.z) * side < -lane.length / 2)
        assert.equal(g.foe.mode, 'search')
        assert.equal(g.data.deaths, 0)
      }
})
test('C2-04 stopping in any crossing is fatal and recovers at the last recorded bed', () => {
  for (const [i, lane] of crossings.entries()) {
    const g = bank(lane, 1)
    const p = beds[i ? 3 : 1]
    g.data.records = [p.bed]
    g.checkpoint(1, p)
    g.key('KeyW', true)
    wait(g, 1.05)
    g.key('KeyW', false)
    wait(g, 3)
    assert.equal(g.cause, 'water')
    assert.equal(g.stage, 'death')
    wait(g, 3)
    assert.equal(g.ground, p)
    assert.equal(g.data.deaths, 1)
    assert.deepEqual(g.data.records, [p.bed])
  }
})
test('C2-06 warning at seven seconds, complete with time to spare, same after immediate retreat', () => {
  for (const hz of [30, 60, 120]) {
    const g = make(2)
    let warning = false
    g.sound = (id) => {
      if (id === 'snarl' && g.time >= 7) warning = true
    }
    press(g)
    wait(g, 8, hz)
    assert.ok(warning)
    press(g, 'Digit' + g.data.code[0])
    press(g)
    wait(g, 0.6, hz)
    press(g)
    wait(g, 10, hz)
    assert.equal(g.stage, 'keypad')
    for (const digit of g.data.code.slice(1)) press(g, 'Digit' + digit)
    press(g, 'Enter')
    assert.equal(g.stage, 'cross')
  }
})
test('C2-06 live keypad and C2-07 inactivity both reset to latest checkpoint', () => {
  const g = make(2)
  press(g)
  wait(g, 0.77)
  press(g, 'Digit1')
  wait(g, 10.1)
  assert.equal(g.data.deaths, 1)
  wait(g, 3)
  assert.equal(g.ground, dock)
  assert.equal(g.data.prefix, '1')
  const h = make(3)
  wait(h, 4.37 + tuning.giveUp)
  assert.equal(h.data.deaths, 1)
  wait(h, 3)
  assert.equal(h.stage, 'cross')
  assert.equal(h.data.records.length, 6)
})
