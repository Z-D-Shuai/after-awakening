import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { wardSave, freshWard } from '../src/game/wardPlan.ts'
import { mirrorSave, freshMirror } from '../src/game/mirrorPlan.ts'
import { saves } from '../src/game/config.ts'
const standalone = process.argv.includes('--tap')

const dir = standalone ? 'output/playwright/tap/' : 'output/playwright/mobile/'
await mkdir(dir, { recursive: true })
const server = createServer(async (req, res) => {
  const name = req.url.slice('/preview/'.length) || 'index.html'
  if (req.url.startsWith('/preview/') && /^((assets|mobile)\/)?[\w-]+\.\w+$/.test(name)) {
    try {
      const data = await readFile((standalone ? 'output/tap-h5/' : 'dist/') + name)
      res.setHeader(
        'Content-Type',
        {
          js: 'text/javascript',
          css: 'text/css',
          jpg: 'image/jpeg',
          html: 'text/html',
          mp3: 'audio/mpeg',
          glb: 'model/gltf-binary',
        }[name.split('.').pop()] || 'text/plain',
      )
      res.end(data)
      return
    } catch {}
  }
  res.writeHead(404).end()
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port + '/preview/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const p = await browser.newPage({
  viewport: { width: 812, height: 375 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 3,
})
p.setDefaultTimeout(4800)
const cdp = await p.context().newCDPSession(p)
const errors = [],
  urls = new Set(),
  steps = []
const step = (s) => {
  steps.push(s)
  console.log(s)
}
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (e) => {
  if (e.type() === 'error' || e.text().includes('跳过')) errors.push(e.text().slice(0, 400))
})
p.on('request', (r) => {
  if (r.url().startsWith('http')) urls.add(r.url())
})
p.on('response', (r) => {
  if (!r.ok()) errors.push(r.url())
})
const shot = (id) => p.screenshot({ path: dir + id + '.jpg', quality: 94, scale: 'css' })
const stage = async (name) => assert.equal(await p.locator('#hud').getAttribute('data-stage'), name)
async function run(ms) {
  while (ms > 0) {
    const n = Math.min(ms, 90)
    await p.clock.fastForward(n)
    ms -= n
  }
}
const point = async (sel, id = 1) => {
  const b = await p.locator(sel).boundingBox()
  assert.ok(b, sel + ' missing')
  assert.ok(
    b.x >= -1 &&
      b.y >= -1 &&
      b.x + b.width <= p.viewportSize().width + 1 &&
      b.y + b.height <= p.viewportSize().height + 1,
    sel + JSON.stringify(b),
  )
  return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
const tap = async (sel) => {
  const { x, y } = await point(sel)
  await p.touchscreen.tap(x, y)
  await run(67)
}
const send = (type, ...touchPoints) =>
  cdp.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
const home = async () => {
  await tap('#halt')
  await tap('[data-do=home]')
}
const read = (key) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
const ward = { ...freshWard(2065), cp: 2, records: [1, 2, 3, 4, 5, 6], removed: 255, home: 'dock' }
const mirror = { ...freshMirror(114), cp: 2, lights: 3 }
const select = async (chapter) => {
  await tap('[data-do=chapters]')
  await tap('[data-do=' + chapter + ']')
}
const walk = async (ms, runFast = false) => {
  const stick = await point('#stick')
  await send('Start', stick)
  await send('Move', { ...stick, y: stick.y - (runFast ? 55 : 33) })
  await run(ms)
  await send('End')
  await run(260)
}
const look = async (x, y) => {
  const at = { x: 400, y: 140, id: 1 }
  await send('Start', at)
  await send('Move', { ...at, x: at.x + x, y: at.y + y })
  await send('End')
  await run(120)
}
const report = { browser: browser.version(), steps, errors }
try {
  await p.addInitScript(
    ([wk, w, mk, m]) => {
      if (!localStorage.getItem(wk)) {
        localStorage.setItem(wk, JSON.stringify(w))
        localStorage.setItem(mk, JSON.stringify(m))
      }
      window.decoded = 0
      const decode = AudioContext.prototype.decodeAudioData
      AudioContext.prototype.decodeAudioData = async function (...a) {
        const clip = await decode.apply(this, a)
        window.decoded++
        return clip
      }
    },
    [wardSave, ward, mirrorSave, mirror],
  )
  await p.clock.install({ time: new Date('2026-01-01T01:00:00Z') })
  await p.goto(url)
  if (!standalone) {
    await p.locator('[data-mode="mobile"]').tap()
  }
  await p.locator('body[data-ready="true"] #panel.home').waitFor({ timeout: 45000 })
  assert.equal(await p.locator('#preflight').count(), 0)
  if (!standalone) {
    assert.ok([...urls].some(u => u.endsWith('/mobile/Patient.glb')))
    assert.ok(![...urls].some(u => /assets\/.*\.(glb|wav|ogg)$|portrait\.jpg|preflight-/.test(u)))
  }
  await p.clock.pauseAt(new Date('2026-01-01T01:02:00Z'))
  await shot('home')
  await tap('[data-do=credits]')
  const creator = '制作者　张大帅'
  assert.equal(await p.locator('.sheet p').first().textContent(), creator)
  await p.tap('[data-do=back]')
  await run(120)
  await tap('[data-do=settings]')
  assert.equal(await p.locator('[name=quality]').inputValue(), '0')
  assert.ok(await p.locator('[name=assist]').isChecked())
  await p.tap('[data-do=reset]')
  await p.tap('[data-do=back]')
  await tap('[data-do=start]')
  await stage('wake')
  report.render = await p.locator('#screen').evaluate((c) => [c.width, c.height])
  assert.ok(report.render[0] * report.render[1] <= 480000)
  await run(5100)
  await stage('search')
  assert.ok(!(await p.evaluate(() => !!document.pointerLockElement)))
  await shot('walk')
  await tap('#halt')
  await shot('pause')
  await tap('[data-do=resume]')
  const stick = await point('#stick')
  const swipe = { id: 2, x: 380, y: 150 }
  await send('Start', stick, swipe)
  await send('Move', { ...stick, y: stick.y - 51 }, { ...swipe, x: 405 })
  await run(180)
  assert.ok(await p.locator('#stick.running').count())
  await send('Cancel')
  await run(190)
  assert.equal(await p.locator('#stick.running').count(), 0)
  await look(-25, 0)
  step('直接主页、触控默认设置、暂停恢复、双指移动转向与取消')
  await tap('[data-code=KeyQ]')
  await run(490)
  await walk(3340)
  await look(222, 44)
  await tap('#use')
  await shot('note')
  assert.ok(await p.locator('.record.entry').count())
  await tap('#use')
  assert.equal((await read(saves)).keyStage, 1)
  await look(222, -44)
  await walk(3350)
  await look(222, 33)
  await tap('#use')
  assert.equal((await read(saves)).keyStage, 2)
  await look(-222, -33)
  await tap('#use')
  await run(6340)
  await shot('closeup')
  await run(580)
  await stage('door')
  await send('Start', await point('#use'))
  await run(4830)
  await send('End')
  await stage('lock')
  await run(2450)
  await stage('explore')
  step('触摸阅读、取钥匙、开门、长按抵门及检查点')
  await tap('[data-code=KeyQ]')
  await run(3750)
  await walk(4320, true)
  await look(-222, 25)
  await tap('#use')
  await shot('circuit')
  const box = await p.locator('#circuit').boundingBox()
  assert.ok(box)
  for (const i of [3, 3, 0, 1, 4, 7, 8, 5, 5]) {
    await p.touchscreen.tap(
      box.x + (box.width * (218 + 166 * (i % 3))) / 768,
      box.y + (box.height * (230 + 166 * Math.floor(i / 3))) / 768,
    )
    await run(90)
  }
  await run(1220)
  assert.equal(await p.locator('#circuit').count(), 0)
  step('摇杆奔跑、配电盘直接点选通电')
  await home()
  await select('ward')
  await stage('ward')
  await send('Start', await point('[data-code=Tab]'))
  await run(120)
  assert.equal(await p.locator('.slip').count(), 1)
  await send('End')
  await run(100)
  await tap('#use')
  await run(800)
  await stage('keypad')
  await shot('keypad')
  await tap('#use')
  await run(600)
  await tap('#use')
  await run(700)
  for (const digit of ward.code) await tap('[data-key=Digit' + digit + ']')
  assert.equal((await read(wardSave)).prefix, ward.code)
  await tap('[data-key=Enter]')
  await stage('cross')
  await run(4400)
  await stage('jam')
  await send('Start', await point('#use'))
  await run(6010)
  await send('End')
  await run(100)
  assert.equal(await p.locator('#use').getAttribute('data-code'), 'KeyF')
  await tap('#use')
  await stage('rescue')
  await run(2100)
  await shot('rescue')
  step('第二章门禁检查点、记录、撤回、密码及剧情交互键切换')
  await home()
  await select('mirror')
  await run(870)
  await stage('watch')
  await shot('mirror')
  await tap('#use')
  await stage('inscribe')
  await shot('seal')
  await tap('[data-mark=cancel]')
  await stage('watch')
  await p.setViewportSize({ width: 390, height: 844 })
  await run(260)
  await shot('portrait')
  await tap('#use')
  await tap('[data-mark="' + mirror.truth + '"]')
  await tap('[data-mark=confirm]')
  await stage('release')
  await run(7900)
  assert.equal((await read(mirrorSave)).done, true)
  assert.equal((await read(mirrorSave)).deaths, 0)
  step('第三章镜前检查点、刻印取消、转竖屏与正确刻印结局')
  await p.setViewportSize({ width: 812, height: 375 })
  await run(320)
  assert.equal(await p.locator('.finale h2 small').textContent(), creator)
  await shot('ending-creator')
  await p.tap('.finale [data-do=credits]')
  await run(180)
  assert.equal(await p.locator('.sheet p').first().textContent(), creator)
  await shot('credits-creator')
  await p.tap('[data-do=back]')
  await run(120)
  assert.ok(await p.locator('.finale').isVisible())
  step('主页和终章署名一致，制作人员页可返回结局')
  report.decoded = await p.evaluate(() => window.decoded)
  assert.equal(report.decoded, 43)
  assert.ok([...urls].every((u) => u.startsWith(url)))
  assert.deepEqual(errors, [])
  step('子路径托管、43 段音频解码、无外部请求')
  report.pass = true
} catch (e) {
  await shot('failure').catch(() => {})
  console.log(errors, await p.locator('body').innerText())
  throw e
} finally {
  await browser.close()
  server.close()
  await writeFile(dir + 'touch.json', JSON.stringify(report, null, 2))
}
