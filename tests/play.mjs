import { checkIn } from './check-in.mjs'
// Production smoke run. All movement, QTE and transitions use the page's normal inputs.
import { route } from './route.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { observeMix, readMix } from './mix-meter.mjs'
const channel = process.env.CHANNEL || 'chrome'
const url = process.env.GAME_URL || 'http://127.0.0.1:5188/'
const dir = 'output/playwright/hospital/transition/' + channel + '/'
await fs.mkdir(dir, { recursive: true })
const width = Number(process.env.WIDTH || 1440),
  height = Math.floor((width * 9) / 16)
const b = await chromium.launch({ channel })
const page = await b.newPage({ viewport: { width, height } })
const errors = []
await page.addInitScript(observeMix)
const report = { url, channel, version: b.version(), width, height, errors, tests: [] }
const k = page.keyboard,
  el = (t) => page.getByText(t, { exact: true }),
  wait = (n) => page.waitForTimeout(n)
const shot = async (id) => page.screenshot({ path: dir + id + '.jpg', quality: 93, timeout: 6000 })
const observe = (msg) => {
  report.tests.push(msg)
  console.log(msg)
}
const stage = async (name, timeout = 13000) => {
  await page.waitForFunction((name) => document.getElementById('hud').dataset.stage === name, name, {
    timeout,
  })
  observe(name)
}
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text())
  }
})
const storage = () => page.evaluate(() => JSON.parse(localStorage.getItem('after-awakening:prison:v1')))
const control = async (n, t = 235) => {
  for (let i = 0; i < n; i++) {
    await k.press('e')
    await wait(t)
  }
}
await page.addInitScript(() => {
  window.framesByState = {}
  window.counts = {}
  let last = performance.now()
  function measure(now) {
    const s = document.getElementById('hud')?.dataset.stage
    if (s && now > last && now - last < 1000 && document.querySelector('#panel:empty')) {
      ;(window.framesByState[s] ??= []).push(now - last)
    }
    last = now
    requestAnimationFrame(measure)
  }
  requestAnimationFrame(measure)
  const orig = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    const s = document.getElementById('hud')?.dataset.stage || 'init'
    window.counts[s] = (window.counts[s] || 0) + 1
    return orig.apply(this, args)
  }
})
try {
  await page.goto(url)
  await checkIn(page)
  await el('开始游戏').waitFor({ timeout: 22000 })
  await wait(620)
  await shot('00-menu')
  report.gpu = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  await el('游戏设置').click()
  await page.getByText('减少闪烁').click()
  await el('返回').click()
  await el('开始游戏').click()
  await stage('wake')
  report.lock = await page.evaluate(() => !!document.pointerLockElement)
  await wait(4330)
  await shot('01-wake')
  await stage('search')
  const path = route(page, shot)
  await path.search()
  await stage('rush')
  await wait(2470)
  await shot('02-back')
  await wait(1820)
  await shot('02-turn')
  await wait(1630)
  await shot('02-run')
  await stage('door')
  await shot('02-swarm')
  await control(6)
  await shot('03-push')
  await k.press('Escape')
  await el('已暂停').waitFor({ timeout: 2800 })
  const meter = page.locator('.meter i')
  await wait(350)
  await el('返回游戏').click()
  await stage('door')
  await meter.waitFor({ timeout: 1500 })
  await control(13, 234)
  await stage('lock')
  await stage('explore')
  assert.equal((await storage()).cp, 1)
  await k.press('q')
  await wait(670)
  await shot('04-cells')
  await wait(1650)
  await shot('04-lifting')
  await path.walk(7440)
  await path.look(698)
  await wait(200)
  await shot('05-lunge')
  report.openingMix = await page.evaluate(readMix)
  await page.reload()
  await page.locator('[data-mode="desktop"]').click()
  await el('继续游戏').click()
  await stage('explore')
  await k.press('q')
  await wait(570)
  await path.relay()
  await k.down('w')
  await page.getByText('侧身挤过').waitFor({ timeout: 32000 })
  await k.up('w')
  await shot('06-before')
  await k.press('e')
  await stage('slip')
  await wait(2360)
  await shot('06-slip')
  await stage('grip')
  await shot('07-grip')
  for (let i = 0; i < 12; i++) {
    await k.press('e')
    if ((await page.locator('#hud').getAttribute('data-stage')) === 'kick') break
    await wait(215)
  }
  await stage('kick')
  await wait(275)
  await shot('07-release')
  await stage('reveal')
  await wait(1190)
  await shot('08-silhouette')
  await wait(2580)
  await shot('08-brute')
  await stage('chase')
  await k.down('Shift')
  await k.down('w')
  await wait(2600)
  await shot('09-chase')
  await page.getByText('拉开隔离门').waitFor({ timeout: 15000 })
  await k.press('e')
  await k.up('w')
  await k.up('Shift')
  await stage('pry')
  await control(7)
  await shot('10-pry')
  await control(11, 209)
  await stage('open')
  await wait(1000)
  await shot('10-opening')
  await stage('trap')
  await wait(1400)
  await shot('10-swarm')
  await wait(2510)
  await shot('11-trap')
  await stage('infusion', 26000)
  await page.locator('.connection').waitFor({ timeout: 12000 })
  await shot('12-hospital')
  report.hospital = await page.evaluate(() => JSON.parse(localStorage.getItem('after-awakening:hospital:v1')))
  assert.equal(report.hospital.cp, 0)
  assert.equal(report.hospital.deaths, 0)
  report.save = await storage()
  assert.equal(report.save.deaths, 0)
  assert.ok(report.save.done)
  assert.deepEqual(report.hospital.previous, { seconds: report.save.seconds, deaths: report.save.deaths })
  if (process.env.CAMPAIGN === '1') await page.context().storageState({ path: dir + 'checkpoint.json' })
  report.performance = await page.evaluate(() => {
    const result = {}
    for (const [s, a] of Object.entries(window.framesByState)) {
      a.sort((x, y) => x - y)
      result[s] = {
        count: a.length,
        meanFPS: Math.round((a.length * 1e5) / a.reduce((p, c) => p + c, 0)) / 100,
        p95ms: +a[Math.floor(0.95 * a.length)].toFixed(2),
      }
    }
    return result
  })
  report.sound = await page.evaluate(() => window.counts)
  report.mix = await page.evaluate(readMix)
  for (const m of [report.openingMix, report.mix]) {
    assert.equal(m.decoded, 43)
    assert.deepEqual(m.errors, [])
    assert.deepEqual(m.nonLocal, [])
    for (const v of Object.values(m.stages)) assert.equal(v.clips, 0)
  }
  assert.ok(report.openingMix.stages.rush.peak > 0.01)
  assert.ok(report.mix.stages.pry.peak > 0.01)
  const opening = report.openingMix.samples
  for (const cue of ['hinge.ogg', 'hitTurn.wav', 'hostRush.mp3', 'hitCrash.wav'])
    assert.equal(opening.rush[cue], 1, cue)
  assert.ok((opening.explore['hitBars.wav'] ?? report.mix.samples.explore['hitBars.wav']) > 0)
  for (const cue of ['hitPull.wav', 'strain.mp3', 'pryMetal.ogg'])
    assert.equal(report.mix.samples.pry[cue], 1, cue)
  assert.ok(report.mix.stages.chase.peak > 0.01)
  assert.ok(report.openingMix.stages.door.rmsDb > report.openingMix.stages.lock.rmsDb)
  assert.ok(report.sound.chase > 10)
  await k.press('Escape')
  await el('返回主菜单').click()
  assert.ok(await page.getByText('继续游戏').isEnabled())
  assert.deepEqual(errors, [])
  observe('监牢进入医院，剧情死亡不计数，已返回标题')
  console.log(JSON.stringify(report))
} catch (e) {
  await shot('failure').catch(() => {})
  console.log(await page.locator('body').innerText(), await storage())
  throw e
} finally {
  await fs.writeFile(dir + 'report.json', JSON.stringify(report, null, 2))
  await b.close()
}
