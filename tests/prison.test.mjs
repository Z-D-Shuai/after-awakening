import test from 'node:test'
import assert from 'node:assert/strict'
import { Prison, fresh, valid } from '../src/game/prison.ts'
import { defaults, B } from '../src/game/config.ts'
function game(cp = 0, assist = false) {
  const g = new Prison({ ...defaults, assist })
  g.reset({ ...fresh(), cp })
  return g
}
function run(g, t, step = 1 / 120) {
  for (let i = 0; i < Math.round(t / step); i++) g.tick(step)
}
function tap(g, key = 'KeyE') {
  g.key(key, true)
  g.key(key, false)
}
function startRush(g, go = (t) => run(g, t)) {
  go(5)
  assert.equal(g.stage, 'search')
  Object.assign(g, { z: 8.5, yaw: Math.PI / 2 })
  tap(g)
  assert.equal(g.note, 0)
  tap(g)
  assert.equal(g.data.keyStage, 1)
  Object.assign(g, { z: 1.6, yaw: -Math.PI / 2 })
  tap(g)
  assert.equal(g.data.keyStage, 2)
  g.yaw = 0
  tap(g)
  assert.equal(g.stage, 'rush')
}
function solve(g, go = (t) => run(g, t)) {
  Object.assign(g, { z: 22.96, yaw: -Math.PI / 2 })
  tap(g)
  assert.ok(g.panel)
  for (const code of 'EEWED ESESE DEWEE'.replaceAll(' ', '')) tap(g, 'Key' + code)
  assert.ok(g.powered)
  go(1.45)
  assert.ok(!g.panel)
  assert.ok(g.bGap > 0.2)
}
test('搜寻无倒计时，内栅不能穿过，未解锁不能触发冲刺', () => {
  const g = game()
  run(g, 75)
  assert.equal(g.stage, 'search')
  assert.equal(g.gap, 0)
  Object.assign(g, { z: 1, yaw: 0 })
  tap(g)
  assert.equal(g.data.keyStage, 0)
  g.yaw = Math.PI
  g.key('KeyW', true)
  run(g, 6)
  g.key('KeyW', false)
  assert.ok(g.z > 9 && g.z < 9.52)
  g.yaw = Math.PI / 2
  tap(g)
  tap(g, 'Escape')
  assert.equal(g.data.keyStage, 0)
  tap(g)
  tap(g)
  assert.equal(g.data.keyStage, 1)
  g.reset(g.data)
  assert.equal(g.stage, 'search')
  assert.equal(g.data.keyStage, 1)
  assert.deepEqual(g.data.records, [0])
})
test('配电需要接通两端，退出、重载保留接线，旧进度仍能通过 B 门', () => {
  const g = game(1)
  Object.assign(g, { z: B - 1.2, yaw: Math.PI })
  tap(g)
  assert.equal(g.stage, 'explore')
  assert.equal(g.bGap, 0)
  run(g, 5.3)
  Object.assign(g, { z: 22.96, yaw: -Math.PI / 2 })
  tap(g)
  tap(g)
  assert.ok(g.panel && !g.powered)
  const state = structuredClone(g.data)
  tap(g, 'KeyQ')
  assert.ok(!g.panel)
  g.reset(state)
  assert.deepEqual(g.data.tiles, state.tiles)
  Object.assign(g, { z: 22.96, yaw: -Math.PI / 2 })
  tap(g)
  for (let n = 0; n < 3; n++) tap(g)
  tap(g, 'KeyQ')
  solve(g)
  g.reset(g.data)
  assert.ok(g.powered)
  const legacy = { ...fresh(), cp: 2 }
  delete legacy.tiles
  delete legacy.keyStage
  assert.ok(valid(legacy))
  g.reset(legacy)
  tap(g)
  assert.equal(g.stage, 'slip')
})
test('A 门按住不计连打，失败保留已解锁的应急箱', () => {
  const g = game()
  startRush(g)
  run(g, 7)
  assert.equal(g.stage, 'door')
  for (let n = 0; n < 40; n++) {
    g.key('KeyE', true)
    run(g, 0.1)
  }
  assert.ok(g.q < 0.1)
  run(g, 8)
  assert.equal(g.data.deaths, 1)
  assert.equal(g.stage, 'search')
  assert.equal(g.data.keyStage, 2)
  tap(g)
  assert.equal(g.stage, 'rush')
})
test('3.5 次每秒手动关门，间隔锁定', () => {
  const g = game()
  startRush(g)
  run(g, 7)
  for (let n = 0; n < 18; n++) {
    tap(g)
    run(g, 0.28)
  }
  assert.equal(g.stage, 'lock')
  run(g, 2.4)
  assert.equal(g.data.cp, 1)
  assert.equal(g.stage, 'explore')
  assert.equal(g.gap, 0)
  g.key('KeyW', true)
  run(g, 2)
  assert.ok(g.z >= 0.58)
})
test('门缝抓腿失败后重置到穿门前', () => {
  const g = game(2)
  tap(g)
  run(g, 4.27)
  assert.equal(g.stage, 'grip')
  assert.ok(g.z < B - 0.5 && !g.roomVisible)
  run(g, 5.7)
  assert.equal(g.stage, 'death')
  assert.ok(g.z < B - 0.5 && !g.roomVisible)
  run(g, 2.8)
  assert.equal(g.stage, 'explore')
  assert.equal(g.data.cp, 2)
  assert.equal(g.data.deaths, 1)
  assert.ok(g.z < B)
  assert.ok(g.held.size === 0)
})
test('A 门在第一次撞击之前闭合，回程必须交互才能开启', () => {
  const g = game()
  const heard = []
  g.sound = (key) => heard.push(key)
  startRush(g)
  run(g, 0.6)
  assert.equal(g.gap, 0)
  run(g, 4.56)
  assert.ok(g.gap > 0.1)
  assert.ok(heard.includes('hitTurn') && !heard.includes('hostRush'))
  run(g, 1.8)
  assert.ok(heard.includes('hostRush') && heard.includes('hitCrash'))
  assert.equal(g.stage, 'door')
  g.reset({ ...fresh(), cp: 3 })
  g.z = 1.24
  run(g, 0.2)
  assert.equal(g.gap, 0)
  tap(g)
  run(g, 0.56)
  assert.equal(g.stage, 'pry')
  assert.ok(g.q > 0 && g.q < 0.1 && g.gap < 0.02)
  for (let i = 0; i < 18; i++) {
    tap(g)
    run(g, 0.21)
  }
  assert.equal(g.stage, 'open')
  run(g, 1.4)
  assert.equal(g.stage, 'trap')
  assert.ok(g.gap > 0.9)
})
test('返程只按一次或按住 E 都无法开门，失败只重试追逐', () => {
  for (const hold of [true, false]) {
    const g = game(3)
    tap(g)
    assert.equal(g.stage, 'chase')
    Object.assign(g, { z: 1.38, yaw: Math.PI })
    tap(g)
    assert.equal(g.stage, 'chase')
    g.yaw = 0
    g.key('KeyE', true)
    if (!hold) g.key('KeyE', false)
    for (let i = 0; i < 68; i++) {
      if (hold) g.key('KeyE', true)
      run(g, 0.1)
    }
    assert.equal(g.stage, 'pry')
    assert.ok(g.q < 0.07)
    run(g, 0.6)
    assert.equal(g.stage, 'death')
    run(g, 2.6)
    assert.equal(g.stage, 'chase')
    assert.equal(g.data.cp, 3)
    assert.ok(!g.data.done && g.data.deaths === 1)
  }
})
test('正面、贴门和侧向进入均在 B 门外被抓，成功之后才过门并揭示室内', () => {
  for (const [x, z] of [
    [0, B - 1.91],
    [-0.95, B - 0.53],
    [1.06, B - 1.15],
  ]) {
    const g = game(2)
    Object.assign(g, { x, z, yaw: Math.atan2(x, z - B) })
    tap(g)
    assert.equal(g.stage, 'slip')
    let cross = 0
    for (let i = 0; i < 540; i++) {
      g.tick(1 / 120)
      assert.ok(g.z < B - 0.45 && !g.roomVisible && g.data.cp === 2)
    }
    assert.equal(g.stage, 'grip')
    for (let i = 0; i < 10; i++) {
      tap(g)
      run(g, 0.2)
      assert.ok(g.z < B - 0.45 && !g.roomVisible)
    }
    assert.equal(g.stage, 'kick')
    for (let i = 0; i < 280; i++) {
      const prev = g.z
      g.tick(1 / 120)
      if (prev < B && g.z >= B) cross++
      if (g.z <= B) assert.ok(!g.roomVisible)
      assert.ok(Math.abs(g.z - prev) < 0.03)
    }
    assert.equal(cross, 1)
    assert.equal(g.stage, 'reveal')
    assert.ok(g.roomVisible)
  }
})
test('普通追逐死亡回滚，不能提前剧情通关', () => {
  const g = game(3)
  run(g, 2.9)
  assert.equal(g.stage, 'death')
  run(g, 2.7)
  assert.equal(g.data.cp, 3)
  assert.ok(!g.data.done)
  assert.equal(g.stage, 'chase')
  assert.equal(g.broken[1], -1)
})
for (const hz of [30, 60, 120])
  test('全程含长按辅助、回头、门缝、逃生、剧情死亡 ' + hz + ' Hz', () => {
    const g = game(0, true),
      go = (t) => run(g, t, 1 / hz)
    startRush(g, go)
    go(7)
    g.key('KeyE', true)
    go(7)
    g.key('KeyE', false)
    assert.equal(g.stage, 'explore')
    solve(g, go)
    g.yaw = 0
    tap(g, 'KeyQ')
    go(0.5)
    g.key('KeyW', true)
    go(17)
    g.key('KeyW', false)
    assert.equal(g.action, '侧身挤过')
    tap(g)
    go(4.3)
    g.key('KeyE', true)
    go(2.52)
    g.key('KeyE', false)
    go(9.44)
    assert.equal(g.stage, 'chase')
    g.key('ShiftLeft', true)
    g.key('KeyW', true)
    go(8.3)
    assert.equal(g.action, '拉开隔离门')
    assert.ok(g.broken.every((t) => t >= 0))
    assert.ok(g.thrown.filter((t) => t > 0).length >= 3)
    g.key('KeyE', true)
    go(5)
    g.key('KeyE', false)
    assert.equal(g.stage, 'open')
    go(12)
    assert.equal(g.stage, 'end')
    assert.equal(g.data.deaths, 0)
    assert.equal(g.data.done, true)
  })
test('序列化验证拒绝损坏存档', () => {
  assert.ok(valid(fresh()))
  assert.equal(valid({ ...fresh(), seconds: -3 }), false)
  assert.equal(valid({ cp: 2 }), false)
})

test('牢房扑栏需要朝向和距离，同一局不重复', () => {
  const g = game(1)
  g.z = 4.7
  g.yaw = Math.PI / 2
  run(g, 0.5)
  assert.deepEqual(g.data.scares, [])
  g.z = 18.7
  g.yaw = -Math.PI / 2
  run(g, 0.45)
  assert.deepEqual(g.data.scares, [])
  g.yaw = Math.PI / 2
  const cues = []
  g.sound = (name) => cues.push(name)
  run(g, 1)
  const stamp = g.jolts[4]
  assert.deepEqual(g.data.scares, [4])
  assert.equal(cues.filter((c) => c === 'slam').length, 1)
  run(g, 6)
  assert.equal(g.jolts[4], stamp)
  assert.equal(g.data.deaths, 0)
})

test('背对或离开 B 门不能隔空触发，跳跃和侧墙有界', () => {
  const g = game(2)
  g.yaw = 0
  tap(g)
  assert.equal(g.stage, 'explore')
  g.z = 27
  g.yaw = Math.PI
  tap(g)
  g.key('KeyA', true)
  tap(g, 'Space')
  run(g, 0.27)
  assert.ok(g.y > 0.6 && g.y < 0.9)
  run(g, 2)
  assert.ok(g.x <= 1.18)
  assert.equal(g.y, 0)
  assert.equal(g.stage, 'explore')
})

test('记录不会重复计数，第一次收起后触发环境应答', () => {
  const g = game(1)
  g.z = 7.49
  g.yaw = Math.PI * 0.75
  const responses = []
  g.sound = (s) => responses.push(s)
  for (let i = 0; i < 2; i++) {
    tap(g)
    assert.equal(g.note, 0)
    tap(g)
    run(g, 2)
  }
  assert.deepEqual(g.data.records, [0])
  assert.equal(responses.filter((s) => s === 'bolt').length, 1)
})
