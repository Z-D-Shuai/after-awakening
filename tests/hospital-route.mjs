import { checkIn } from './check-in.mjs'
// Deterministic browser movement, no scene inspection or game-object mutation.
// FULL starts from the title with empty storage. Other runs provide only the landing checkpoint.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import {
  wardSave,
  platforms,
  wardRows,
  contacts,
  pillow,
  landing,
  freshWard,
  puzzle,
} from '../src/game/wardPlan.ts'
import { mirrorSave, spawn } from '../src/game/mirrorPlan.ts'
const channel = process.env.CHANNEL || 'chrome',
  url = process.env.GAME_URL || 'http://127.0.0.1:5188/'
const campaign = process.env.CAMPAIGN === '1'
const full = campaign || process.env.FULL === '1'
const dir = 'output/playwright/hospital/' + (full ? 'full/' : '') + channel + '/'
await mkdir(dir, { recursive: true })
const b = await chromium.launch({ channel })
const p = await b.newPage({
  viewport: { width: 1280, height: 720 },
  storageState: campaign
    ? 'output/playwright/hospital/transition/' + channel + '/checkpoint.json'
    : undefined,
})
const k = p.keyboard,
  errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text())
})
const seed = 2065,
  cp = { ...freshWard(seed), cp: 1, removed: 255 }
const info = { seed, channel, url, fromTitle: full, route: [], errors }
const save = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), wardSave)
const stage = () => p.locator('#hud').getAttribute('data-stage')
const shot = (id) => p.screenshot({ path: dir + id + '.jpg', quality: 94 })
const run = async (ms) => {
  // The production loop clamps long frames to 100 ms.
  const n = Math.ceil(ms / 90)
  for (let i = 1; i <= n; i++)
    await p.clock.fastForward(Math.round((i * ms) / n) - Math.round(((i - 1) * ms) / n))
}
let yaw = 0,
  pitch = -0.39,
  from = landing
async function look(u, v) {
  const d = Math.atan2(Math.sin(yaw - u), Math.cos(yaw - u))
  const x = Math.round(d / 0.00225),
    y = Math.round((pitch - v) / 0.00225)
  await p.evaluate(
    ([x, y]) => {
      for (let j = 0; j < 2; j++)
        document.dispatchEvent(
          new MouseEvent('mousemove', {
            bubbles: true,
            movementX: j ? Math.ceil(x / 2) : Math.floor(x / 2),
            movementY: j ? Math.ceil(y / 2) : Math.floor(y / 2),
          }),
        )
    },
    [x, y],
  )
  yaw -= x * 0.00225
  pitch -= y * 0.00225
}
async function travel(x, z, launch, trap = false, wade = 0) {
  const len = Math.hypot(from.x - x, from.z - z)
  const pre = Math.round(((launch || 0) * 1000) / 3)
  await look(Math.atan2(from.x - x, from.z - z), -0.34)
  await k.down('w')
  if (pre) {
    await run(pre)
    await k.press('Space')
  }
  if (wade) {
    const elapsed = wade === 3 ? 1260 : 1580
    const approach = wade === 3 ? 330 : 700
    await run(approach)
    assert.match(await p.locator('#prompt').innerText(), /按住 W 涉水/)
    if (wade === 1) await shot('bank')
    await run(elapsed - approach)
    assert.match(await p.locator('#prompt').innerText(), /岸灯/)
    await shot('water-' + wade)
    await run(Math.round((len * 1000) / 3) + [0, 223, 314, 325][wade] - elapsed)
  } else await run(Math.round((len * 1000) / 3) - pre)
  await k.up('w')
  await run(450)
  info.route.push({ x, z, jump: !!pre, wade })
  from = { x, z }
  if (!trap) assert.equal(await stage(), 'ward')
}
async function wake() {
  assert.equal(await stage(), 'infusion')
  assert.equal((await save()).removed, 0)
  info.seed = (await save()).seed
  await run(3560)
  pitch = -0.515
  await look(1.02, 0.1)
  await run(120)
  await shot('13-monitor')
  await look(0, 0.89)
  await run(120)
  await shot('13-lamp')
  const order = [6, 5, 2, 3, 1, 4, 0, 7]
  for (const i of order) {
    const c = contacts[i]
    await look(
      Math.atan2(pillow.x - c.x, pillow.z - c.z),
      Math.atan2(c.y - pillow.y, Math.hypot(c.x - pillow.x, c.z - pillow.z)),
    )
    await run(60)
    assert.ok((await p.locator('#prompt').innerText()).includes(c.name))
    await k.press('e')
    await run(940)
    assert.ok((await save()).removed & (1 << i))
  }
  info.disconnected = order
  assert.equal(await stage(), 'rise')
  await run(1840)
  await shot('12-water')
  await run(1660)
  assert.equal((await save()).cp, 1)
  yaw = 0
  pitch = -0.21
  // Step off to the right, look down at the source of the sound, then jump back.
  await look(0, -1.25)
  await k.down('d')
  await run(770)
  await k.up('d')
  await run(542)
  assert.match(await p.locator('#prompt').innerText(), /跳回高处/)
  await shot('14-wake')
  await k.down('a')
  await k.press('Space')
  await run(785)
  await k.up('a')
  await run(5300)
  assert.match(await p.locator('#prompt').innerText(), /跳过积水/)
  assert.equal((await save()).deaths, 0)
  info.wadedAndReturned = true
}
async function clickCode(text) {
  const box = await p.locator('.digitKeys').boundingBox()
  let x = box.width / 2,
    y = box.height * 0.36
  for (const ch of text + '✓') {
    const slot = '123456789-0✓'.indexOf(ch)
    const dx = Math.round((((slot % 3) + 0.5) * box.width) / 3 - x)
    const dy = Math.round(((Math.floor(slot / 3) + 0.5) * box.height) / 4 - y)
    await p.evaluate(
      ([movementX, movementY]) =>
        document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY, bubbles: true })),
      [dx, dy],
    )
    x += dx
    y += dy
    assert.equal(await p.locator('.digitKeys .lit').innerText(), ch === '✓' ? '确认' : ch)
    await p.mouse.down()
    await p.mouse.up()
    await run(100)
  }
  assert.equal(await stage(), 'cross')
  info.mouseEntry = text
}
try {
  await p.clock.install({ time: new Date('2026-01-01T01:00:00Z') })
  if (!full)
    await p.addInitScript(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [wardSave, cp])
  await p.goto(url)
  await checkIn(p)
  if (!campaign) await p.locator('[data-do="chapters"]').click()
  const start = p.locator(campaign ? '[data-do="load"]' : '[data-do="ward"]')
  await start.waitFor({ timeout: 35000 })
  await p.clock.pauseAt(new Date('2026-01-01T01:01:00Z'))
  await start.click()
  await run(330)
  assert.ok(await p.evaluate(() => !!document.pointerLockElement))
  if (full) await wake()
  assert.equal(await stage(), 'ward')
  await travel(0, 10, 0.68)
  await look(0, -0.16)
  await run(155)
  await shot('15-station')
  const trap = puzzle(info.seed).traps[0] + 1
  for (let i = 0; i < 6; i++) {
    const n = i + 1
    if (i === 2) await travel(0, 0, 0, false, 1)
    if (i === 4) {
      await travel(0, -10, 0, false, 2)
      await travel(-5.6, -10)
      await look(0, -0.14)
      await run(182)
      await shot('17-transfer')
      await travel(-5.6, -19, 0, false, 3)
      await travel(0, -19)
      await travel(0, -26)
    }
    if (n === trap && process.env.TRAP) {
      const target = platforms.find((p) => p.id === 'corpse' + n)
      await travel(Math.sign(target.x) * 5.98, target.z)
      await shot('16-lure')
      await travel(target.x, target.z, 0.05, true)
      await run(468)
      await shot('16-trap')
      assert.equal(await stage(), 'death')
      await run(3100)
      assert.equal((await save()).deaths, 1)
      break
    }
    const bed = platforms.find((p) => p.id === 'bed' + n)
    await travel(bed.x, bed.z, 6.59)
    await look(-Math.sign(from.x) * 0.544, -0.539)
    await run(156)
    await shot('18-bed' + n)
    await k.press('e')
    await run(108)
    const data = await save()
    console.log(n, await p.locator('#hud').innerText(), data.records)
    assert.ok(data.records.includes(n))
    if (n === 1) {
      await k.down('Tab')
      await run(94)
      await shot('18-notes')
      const list = await p.locator('.slip strong').allTextContents()
      assert.deepEqual(list, [data.code[0], '—', '—', '—', '—', '—'])
      await k.up('Tab')
    }
    await travel(0, wardRows[Math.floor(i / 2)], 0.82)
  }
  if (!process.env.TRAP) {
    await travel(0, platforms.find((p) => p.id === 'dock').z, 4.52)
    info.jumps = info.route.filter((p) => p.jump).length
    assert.equal(info.jumps, 14)
    assert.equal(info.route.filter((p) => p.wade).length, 3)
    assert.equal((await save()).cp, 2)
    assert.equal((await save()).deaths, 0)
    await look(0, -0.39)
    await run(131)
    await k.press('e')
    await run(810)
    assert.equal(await stage(), 'keypad')
    if (full) {
      const digits = (await p.locator('.slip strong').allTextContents()).join('')
      assert.match(digits, /^\d{6}$/)
      await run(7020)
      await shot('19-warning')
      await clickCode(digits)
    } else {
      for (const n of cp.code) await k.press(n)
      await k.press('Enter')
    }
    await run(4350)
    assert.equal(await stage(), 'jam')
    for (let j = 0; j < 30; j++) {
      await k.press('e')
      await run(228)
    }
    assert.equal(await stage(), 'jam')
    await k.press('f')
    await run(8250)
    assert.equal(await stage(), 'stir')
    assert.ok((await save()).done)
    assert.equal((await save()).deaths, 0)
    if (campaign) {
      await run(3340)
      assert.equal(await stage(), 'watch')
      await shot('22-shift')
      yaw = spawn.yaw
      pitch = spawn.pitch
      await look(0, -0.08)
      await run(133)
      await shot('23-gallery')
      const walk = async (key, ms) => {
        await k.down(key)
        await run(ms)
        await k.up(key)
        await run(550)
      }
      await walk('w', 3110)
      await walk('a', 2750)
      await look(Math.PI / 2, -0.06)
      await run(960)
      await look(0, -0.06)
      await walk('d', 5500)
      await look(-Math.PI / 2, -0.06)
      await run(960)
      await look(0, -0.06)
      await walk('a', 2750)
      await walk('w', 6875 - 3110)
      await look(-0.32, -0.12)
      await run(820)
      const mirror = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), mirrorSave)
      const m = await mirror()
      assert.equal(m.cp, 2)
      assert.equal(m.prior.length, 2)
      await shot('28-both')
      await k.press('e')
      await run(108)
      await k.press(String(m.truth + 1))
      await k.press('Enter')
      await run(8080)
      assert.equal(await stage(), 'end')
      info.mirror = await mirror()
      assert.ok(info.mirror.done)
      assert.equal(info.mirror.deaths, 0)
      assert.equal(await p.locator('.finale h2').innerText(), '全篇通关')
      assert.equal(await p.locator('.stats strong').last().innerText(), '0')
      await shot('31-complete')
      await p.locator('[data-do=start]').click()
      await run(270)
      assert.equal(await stage(), 'wake')
    }
  }
  assert.deepEqual(errors, [])
  console.log('passed', info.route.length)
} catch (e) {
  await shot('route-fail')
  console.log(info, await save())
  throw e
} finally {
  info.save = await save()
  await writeFile(dir + (process.env.TRAP ? 'trap' : 'route') + '.json', JSON.stringify(info, null, 2))
  await b.close()
}
