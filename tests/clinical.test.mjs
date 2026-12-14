import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { defaults } from '../src/game/config.ts'
import { Hospital } from '../src/game/hospital.ts'
import { beds, freshWard, contacts, connectors, solidBlocks, platforms } from '../src/game/wardPlan.ts'
import { equipment, clinic } from '../src/world/equipment.ts'

test('Clinical | all eight assets are local, self-contained and byte-identical to the credited source', () => {
  const { inventory } = JSON.parse(readFileSync('docs/ASSET_MANIFEST.json', 'utf8'))
  const ids = new Set(Object.values(clinic))
  assert.equal(ids.size, 8)
  for (const id of ids) {
    const path = 'public/assets/' + equipment[id] + '.glb'
    const item = inventory.find((a) => a.file === path)
    const data = readFileSync(path)
    assert.equal(item.origin.license, 'CC0')
    assert.equal(item.origin.sourceHash, item.sha256)
    assert.equal(createHash('sha256').update(data).digest('hex'), item.sha256)
    assert.equal(data.toString('ascii', 0, 4), 'glTF')
    assert.equal(data.readUInt32LE(8), data.length)
    const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    for (const r of [...doc.buffers, ...(doc.images ?? [])]) assert.equal(r.uri, undefined)
  }
})

test('Clinical | bed 04 answers once per visit, with sound near the bed and behind the player', () => {
  const g = new Hospital({ ...defaults, noFlash: true }),
    audio = []
  g.sound = (...event) => {
    if (['beep', 'exhale'].includes(event[0])) audio.push(event)
  }
  const run = (n) => {
    for (let i = 0; i < 120 * n; i++) g.tick(1 / 120)
  }
  const restore = (bed) => g.reset({ ...freshWard(400), cp: 1, removed: 255, home: bed.id })
  restore(beds[2])
  run(4)
  assert.equal(g.echoAt, -1)
  assert.deepEqual(audio, [])
  restore(beds[3])
  run(8)
  assert.deepEqual(
    audio.map((a) => a[0]),
    ['beep', 'beep', 'exhale', 'exhale'],
  )
  assert.ok(Math.hypot(audio[2][1] - beds[3].x, audio[2][2] - beds[3].z) < 0.1)
  assert.ok((audio[3][1] - g.x) * Math.sin(g.yaw) + (audio[3][2] - g.z) * Math.cos(g.yaw) > 0.8)
  assert.equal(g.data.deaths, 0)
  restore(beds[3])
  run(1)
  assert.equal(audio.length, 6)
})

test('Clinical | every last connector can be aimed at after reloading a partial save', () => {
  for (const [i, c] of contacts.entries()) {
    const g = new Hospital({ ...defaults })
    g.reset({ ...freshWard(171), removed: 255 ^ (1 << i) })
    g.yaw = Math.atan2(g.x - c.x, g.z - c.z)
    g.pitch = Math.atan2(c.y - g.eyes.y, Math.hypot(g.x - c.x, g.z - c.z))
    g.tick(1 / 60)
    assert.equal(g.current, i)
    assert.ok(g.action.endsWith(c.name))
  }
})

test('Clinical | E at the starting reticle grabs the mask, and every lit fitting has an unambiguous aim', () => {
  const g = new Hospital({ ...defaults })
  g.reset(freshWard(175))
  for (let f = 0; f < 240; f++) g.tick(1 / 60)
  assert.equal(g.action, '解除呼吸面罩')
  g.key('KeyE', true)
  assert.equal(g.active, 5)
  g.reset({ ...freshWard(154), removed: 0 })
  g.time = 4
  for (const [i, { light, middle }] of connectors.entries()) {
    for (const p of [contacts[i], middle, light]) {
      g.yaw = Math.atan2(g.x - p.x, g.z - p.z)
      g.pitch = Math.atan2(p.y - g.eyes.y, Math.hypot(g.x - p.x, g.z - p.z))
      g.tick(1 / 60)
      assert.equal(g.current, i, contacts[i].name)
    }
  }
})
test('Clinical | no partition, cart or machine blocks the center landing of a jump', () => {
  for (const p of platforms) {
    if (p.kind === 'body') continue
    for (const b of solidBlocks) {
      if (b.h < p.h) continue
      assert.ok(Math.abs(p.x - b.x) > b.w / 2 + 0.21 || Math.abs(p.z - b.z) > b.d / 2 + 0.21, p.id)
    }
  }
})
