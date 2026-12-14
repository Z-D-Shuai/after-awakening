import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, loadSettings } from '../src/game/config.ts'
import { Prison, fresh } from '../src/game/prison.ts'
import { Mirror } from '../src/game/mirror.ts'
import { freshMirror, survey } from '../src/game/mirrorPlan.ts'
import { Hospital } from '../src/game/hospital.ts'
import { freshWard } from '../src/game/wardPlan.ts'

test('手机窄屏和横屏都能在铜环同时看见两处线索', () => {
  const g = new Mirror({ ...defaults })
  g.reset({ ...freshMirror(5), cp: 2, lights: 3 })
  for (const aspect of [320 / 740, 390 / 844, 4 / 3, 812 / 375]) {
    g.aspect = aspect
    assert.equal(survey(g).mode, 3)
  }
})
test('换章与检查点重置不会保留摇杆输入', () => {
  for (const [g, save] of [
    [new Prison({ ...defaults }), fresh()],
    [new Hospital({ ...defaults }), freshWard(2)],
    [new Mirror({ ...defaults }), freshMirror(3)],
  ]) {
    Object.assign(g.stick, { forward: 1, right: 0.2, run: true })
    g.reset(save)
    assert.deepEqual(g.stick, { forward: 0, right: 0, run: false })
  }
})
test('兼容旧设置，保留音量并始终弱化敏感画面', () => {
  globalThis.localStorage = { getItem: () => JSON.stringify({ master: 0.25, lowBlood: false }) }
  try {
    assert.equal(loadSettings().lowBlood, false)
    const s = loadSettings('mobile', { ...defaults, lowBlood: true })
    assert.equal(s.master, 0.25)
    assert.equal(s.lowBlood, true)
  } finally {
    delete globalThis.localStorage
  }
})
