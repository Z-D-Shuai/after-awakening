import { checkIn } from './check-in.mjs'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { mirrorSave, spawn } from '../src/game/mirrorPlan.ts'
import { prefs } from '../src/game/config.ts'
import { observeMix, readMix } from './mix-meter.mjs'
const channel = process.env.CHANNEL || 'chrome',
  url = process.env.GAME_URL || 'http://127.0.0.1:5188/'
const width = Number(process.env.WIDTH || 1600),
  height = (width * 9) / 16
const out = 'output/playwright/mirror/' + channel + '/'
await mkdir(out, { recursive: true })
const b = await chromium.launch({ channel })
const p = await b.newPage({ viewport: { width, height } })
const k = p.keyboard,
  report = { channel, width, height, url, version: b.version(), errors: [], steps: [], audio: [] }
p.on('pageerror', (e) => {
  report.errors.push(e.message)
  console.log(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') report.errors.push(m.text())
})
const save = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), mirrorSave)
const stage = async (name) => {
  const actual = await p.locator('#hud').getAttribute('data-stage')
  assert.equal(actual, name)
  report.steps.push(name)
  console.log(name)
}
const run = async (ms) => {
  while (ms > 0) {
    const n = Math.min(89, ms)
    await p.clock.fastForward(n)
    ms -= n
  }
}
const press = async (key, ms = 132) => {
  await k.press(key)
  await run(ms)
}
const move = async (key, ms) => {
  await k.down(key)
  await run(ms)
  await k.up(key)
  await run(830)
}
const click = async (key) => {
  await p.locator('[data-do=' + key + ']').click({ timeout: 24000 })
  await run(135)
}
const motion = ([movementX, movementY]) =>
  document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX, movementY }))
const look = async (dx, dy = 0) => {
  await p.evaluate(motion, [Math.round(dx / 0.00225), Math.round(dy / 0.00225)])
  await run(77)
}
const shot = async (id) => {
  console.log(id)
  await p.screenshot({ path: out + id + '.jpg', quality: 94 })
}
async function mouseChoose(index) {
  const box = await p.locator('[data-mark="' + index + '"]').boundingBox()
  const tip = await p.locator('#tip').boundingBox()
  await p.evaluate(motion, [
    Math.round(box.x + box.width / 2 - tip.x - tip.width / 2),
    Math.round(box.y + box.height / 2 - tip.y - tip.height / 2),
  ])
  await run(90)
  await p.mouse.down()
  await p.mouse.up()
  await run(123)
}
try {
  await p.addInitScript(observeMix)
  if (channel === 'msedge')
    await p.addInitScript(
      (key) => localStorage.setItem(key, JSON.stringify({ quality: 0, noFlash: true, shake: 0 })),
      prefs,
    )
  await p.clock.install({ time: new Date('2026-12-14T01:00:00Z') })
  await p.goto(url)
  await checkIn(p)
  await p.locator('[data-do=chapters]').waitFor({ timeout: 30000 })
  await p.clock.pauseAt(new Date('2026-12-14T01:01:00Z'))
  report.gpu = await p.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  await shot('00-menu')
  await click('chapters')
  await click('mirror')
  await stage('stir')
  await run(2210)
  await shot('22-wake')
  await run(1230)
  await stage('watch')
  report.initial = await save()
  const answer = report.initial.truth
  assert.ok(await p.evaluate(() => !!document.pointerLockElement))
  await look(spawn.yaw)
  await run(602)
  await shot('22-room')
  await move('w', 3110)
  await move('a', 2750)
  await look(-Math.PI / 2)
  await run(890)
  await shot('23-reflection')
  assert.equal((await save()).lights, 1)
  // Get caught before any inscription. Opening the panel would set focus
  // and hide an invalid mirror access during the capture animation.
  await stage('watch')
  await look(Math.PI / 2)
  await move('d', 5500)
  await look(Math.PI / 2)
  await run(900)
  await shot('26-silver')
  assert.equal((await save()).lights, 3)
  await look(-Math.PI / 2)
  await move('a', 2750)
  await move('w', 4180)
  await move('d', 775)
  await look(0.42, 0.1)
  await run(730)
  await shot('27-shadow')
  await press('q', 446)
  await stage('startle')
  await shot('29-turn')
  await run(1690)
  await stage('flight')
  await shot('29-flight')
  await run(2190)
  await stage('death')
  await shot('29-caught')
  assert.equal(await p.locator('#error').count(), 0)
  await run(2490)
  await stage('watch')
  assert.equal(await p.locator('#error').count(), 0)
  report.retry = await save()
  assert.equal(report.retry.deaths, 1)
  assert.equal(report.retry.truth, answer)
  await look(spawn.yaw)
  assert.equal(report.retry.lights, 3)
  await move('w', 6875)
  await look(0.32, 0.04)
  await run(612)
  assert.equal((await save()).cp, 2)
  await shot('25-shadows')
  await look(-0.01, -0.01)
  await run(654)
  await shot('28-both')
  await press('e')
  await stage('inscribe')
  await press('1')
  await press('q')
  await stage('watch')
  await press('e')
  await stage('inscribe')
  await mouseChoose(report.initial.silver)
  assert.equal(
    await p.locator('[aria-pressed=true]').getAttribute('data-mark'),
    String(report.initial.silver),
  )
  await shot('30-choice')
  await mouseChoose('confirm')
  await stage('reject')
  await run(1330)
  await shot('30-reject')
  await run(3690)
  await stage('watch')
  report.wrong = await save()
  assert.equal(report.wrong.deaths, 2)
  assert.equal(report.wrong.cp, 2)
  assert.equal(report.wrong.truth, answer)
  report.audio.push(await p.evaluate(readMix))
  await press('Escape')
  await p.getByText('返回游戏', { exact: true }).waitFor()
  // Let the normal asynchronous texture batches run while the new page boots.
  await p.clock.resume()
  await p.reload()
  await p.locator('[data-mode="desktop"]').click()
  await p.locator('[data-do=load]').waitFor({ timeout: 32000 })
  await p.clock.pauseAt(new Date(await p.evaluate(() => Date.now() + 1200)))
  await click('load')
  await stage('watch')
  await run(1325)
  await shot('24-clinger')
  await press('q', 423)
  await stage('startle')
  await run(1000)
  await stage('watch')
  assert.equal((await save()).deaths, 2)
  await press('q')
  await run(890)
  await press('e')
  await stage('inscribe')
  await press(String(answer + 1))
  await press('Enter')
  await stage('release')
  await run(1416)
  await shot('31-release')
  await run(3570)
  await shot('31-alone')
  await run(3100)
  await stage('end')
  assert.equal(await p.locator('.finale .creator').textContent(), '制作者　张大帅')
  await shot('31-end')
  report.final = await save()
  assert.ok(report.final.done)
  assert.equal(report.final.deaths, 2)
  await click('credits')
  assert.ok(await p.locator('.sheet').getByText('制作者　张大帅', { exact: true }).isVisible())
  assert.ok(await p.locator('a[href="./credits.txt"]').count())
  await click('back')
  await click('home')
  await click('chapters')
  await click('mirror')
  await stage('stir')
  assert.notEqual((await save()).truth, answer)
  assert.equal((await save()).deaths, 0)
  await run(3400)
  await press('Escape')
  await click('mirrorRestart')
  const current = await save()
  await click('mirrorNew')
  assert.notEqual((await save()).truth, current.truth)
  report.audio.push(await p.evaluate(readMix))
  for (const a of report.audio) {
    assert.deepEqual(a.errors, [])
    assert.deepEqual(a.nonLocal, [])
    for (const v of Object.values(a.stages)) assert.equal(v.clips, 0)
  }
  assert.deepEqual(report.errors, [])
  console.log('passed')
} catch (e) {
  await shot('failure').catch(() => {})
  console.log(await p.locator('body').innerText(), await save(), report.errors)
  throw e
} finally {
  await writeFile(out + 'report.json', JSON.stringify(report, null, 2))
  await b.close()
}
