import { checkIn } from './check-in.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { wardSave, pillow, contacts, freshWard } from '../src/game/wardPlan.ts'
import { observeMix, readMix } from './mix-meter.mjs'
const url = process.env.GAME_URL || 'http://127.0.0.1:5188/',
  channel = process.env.CHANNEL || 'chrome'
const dir = 'output/playwright/hospital/' + channel + '/'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel })
const width = Number(process.env.WIDTH || 1440),
  height = Math.round(width * 0.5625)
const p = await browser.newPage({ viewport: { width, height } })
const report = { url, channel, version: browser.version(), width, height, checks: [], errors: [] }
const k = p.keyboard,
  wait = (ms) => p.waitForTimeout(ms),
  el = (t) => p.getByText(t, { exact: true })
const shot = (name) => p.screenshot({ path: dir + name + '.jpg', quality: 93, timeout: 10000 })
const stage = async (name, timeout = 13000) => {
  await p.waitForFunction((n) => document.querySelector('#hud')?.dataset.stage === n, name, { timeout })
  report.checks.push(name)
  console.log(name)
}
const save = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), wardSave)
p.on('pageerror', (e) => {
  report.errors.push(e.message)
  console.log(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    report.errors.push(m.text())
    console.log(m.text())
  }
})
await p.addInitScript(observeMix)
await p.addInitScript(() => {
  window.durations = {}
  let last = performance.now()
  function frame(t) {
    const stage = document.querySelector('#hud')?.dataset.stage
    if (stage && document.querySelector('#panel:empty') && t > last)
      (window.durations[stage] ??= []).push(t - last)
    last = t
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})
const write = async (data) => {
  if (await p.locator('#panel:empty').count()) {
    await k.press('Escape')
    await el('返回游戏').waitFor()
  }
  await p.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [wardSave, data])
  await p.reload()
  await p.locator('[data-mode="desktop"]').click()
  await p.locator('[data-do="chapters"]').click()
  await p.locator('[data-do="ward"]').click({ timeout: 30000 })
}
const readStage = () => p.locator('#hud').getAttribute('data-stage')
try {
  await p.goto(url)
  await checkIn(p)
  await el('开始游戏').waitFor({ timeout: 35000 })
  report.gpu = await p.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  if (!process.env.END_ONLY) {
    await shot('00-menu')
    await p.locator('[data-do="chapters"]').click()
    await p.locator('[data-do="ward"]').click()
    await stage('infusion', 30000)
    report.locked = await p.evaluate(() => !!document.pointerLockElement)
    await p.locator('.connection').waitFor({ timeout: 12500 })
    await wait(390)
    assert.ok((await p.locator('#prompt').innerText()).includes('解除呼吸面罩'))
    await shot('10-wake')
    const original = await save()
    const stored = await p.evaluate(() => localStorage.getItem('after-awakening:prison:v1'))
    assert.equal(stored, null)
    let yaw = 0,
      pitch = -0.515
    for (const i of [5, 2, 0, 1, 4, 3, 6, 7]) {
      const a = contacts[i]
      const u = Math.atan2(pillow.x - a.x, pillow.z - a.z)
      const v = Math.atan2(a.y - pillow.y, Math.hypot(pillow.x - a.x, pillow.z - a.z))
      // The first grip can be taken from the opening view without hunting for a hidden center.
      const dx = i === 5 ? 0 : Math.round((yaw - u) / 0.00225),
        dy = i === 5 ? 0 : Math.round((pitch - v) / 0.00225)
      await p.evaluate(
        ([dx, dy]) =>
          document.dispatchEvent(
            new MouseEvent('mousemove', { movementX: dx, movementY: dy, bubbles: true }),
          ),
        [dx, dy],
      )
      yaw -= dx * 0.00225
      pitch -= dy * 0.00225
      await p.getByText('解除' + a.name, { exact: false }).waitFor({ timeout: 3600 })
      await k.press('e')
      if (i === 5) {
        await wait(410)
        await shot('10-mask')
      }
      if (i === 0) {
        await wait(410)
        await shot('11-pull')
      }
      await p.waitForFunction(
        ([key, i]) => JSON.parse(localStorage.getItem(key)).removed & (1 << i),
        [wardSave, i],
        { timeout: 4000 },
      )
    }
    await stage('rise')
    await wait(2180)
    await shot('12-blood')
    await stage('ward')
    assert.equal((await save()).cp, 1)
    await wait(690)
    await shot('13-overview')
    await k.press('Escape')
    await el('返回游戏').waitFor({ timeout: 4200 })
    await el('返回游戏').click()
    await stage('ward')
    await k.press('Tab')
    await p.evaluate(() =>
      document.dispatchEvent(new MouseEvent('mousemove', { movementX: 411, movementY: 385 })),
    )
    await k.down('w')
    await p.locator('#prompt').filter({ hasText: '跳回高处' }).waitFor({ timeout: 12000 })
    await k.up('w')
    await wait(311)
    await shot('14-ripples')
    await stage('death', 13000)
    await wait(520)
    await shot('17-drowner')
    await stage('ward')
    assert.equal((await save()).deaths, 1)
    assert.equal((await save()).code, original.code)
    report.firstPart = await p.evaluate(readMix)
    report.firstFrames = await p.evaluate(() => window.durations)
    await p.reload()
    await p.locator('[data-mode="desktop"]').click()
    await el('继续游戏').click()
    await stage('ward', 22000)
    assert.equal((await save()).removed, 255)
  }
  const data = { ...freshWard(2065), cp: 2, home: 'dock', removed: 255, records: [2, 1, 4, 3, 6, 5] }
  await write(data)
  await stage('ward', 22000)
  await wait(580)
  await shot('19-door')
  await k.press('e')
  await stage('keypad')
  for (const n of data.code.slice(0, 3)) await k.press(n)
  await wait(840)
  await shot('19-keypad')
  await k.press('e')
  await stage('ward')
  assert.equal((await save()).prefix, data.code.slice(0, 3))
  await wait(5200)
  await k.press('e')
  await stage('keypad')
  await k.press('Backspace')
  for (const n of data.code.slice(2)) await k.press(n)
  await k.press('Enter')
  await stage('cross')
  assert.equal((await save()).cp, 3)
  await wait(3400)
  await shot('20-return')
  await stage('jam')
  await wait(425)
  await shot('20-jam')
  for (let i = 0; i < 80; i++) {
    if (await p.locator('#prompt').filter({ hasText: '拿起消防斧' }).count()) break
    await k.press('e')
    await wait(232)
  }
  await shot('21-discover')
  assert.equal(await readStage(), 'jam')
  await p.getByText('拿起消防斧', { exact: false }).waitFor({ timeout: 2350 })
  await k.press('f')
  await stage('rescue')
  await wait(1210)
  await shot('21-lift')
  await wait(894)
  await shot('21-action')
  await wait(1320)
  await shot('21-seal')
  await stage('watch', 25000)
  await shot('22-mirror')
  report.mirror = await p.evaluate(() => JSON.parse(localStorage.getItem('after-awakening:mirror:v1')))
  assert.equal(report.mirror.cp, 1)
  assert.equal(report.mirror.deaths, 0)
  report.final = await save()
  assert.ok(report.final.done)
  assert.equal(report.final.deaths, 0)
  report.mix = await p.evaluate(readMix)
  const frames = Object.assign({}, report.firstFrames, await p.evaluate(() => window.durations))
  delete report.firstFrames
  report.performance = Object.fromEntries(
    Object.entries(frames).map(([stage, arr]) => {
      arr.sort((a, b) => a - b)
      return [
        stage,
        {
          frames: arr.length,
          meanFps: +((1000 * arr.length) / arr.reduce((a, b) => a + b, 0)).toFixed(1),
          p95ms: +arr[Math.floor(arr.length * 0.95)].toFixed(2),
        },
      ]
    }),
  )
  await k.press('Escape')
  await el('返回主菜单').click()
  await p.locator('[data-do="chapters"]').click()
  await p.locator('[data-do="ward"]').click()
  await stage('infusion')
  assert.notEqual((await save()).code, data.code)
  assert.equal((await save()).removed, 0)
  for (const mix of [report.firstPart, report.mix].filter(Boolean)) {
    assert.equal(mix.decoded, 43)
    assert.deepEqual(mix.errors, [])
    assert.deepEqual(mix.nonLocal, [])
    for (const level of Object.values(mix.stages)) assert.equal(level.clips, 0)
  }
  assert.deepEqual(report.errors, [])
  console.log('passed', report.performance)
} catch (e) {
  await shot('failure').catch(() => {})
  console.log(await p.locator('body').innerText(), await save())
  throw e
} finally {
  await writeFile(dir + 'report.json', JSON.stringify(report, null, 2))
  await browser.close()
}
