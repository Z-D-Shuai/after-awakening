// Run against the local production build from 启动游戏.bat. Hold the game
// script, then a required model, to prove the checks can run independently.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url = process.env.GAME_URL || 'http://127.0.0.1:5188/'
const channel = process.env.CHANNEL || 'chrome'
const dir = 'output/playwright/immersive/' + channel + '/'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel })
const viewport = channel === 'chrome' ? { width: 1600, height: 900 } : { width: 1280, height: 720 }
const p = await browser.newPage({ viewport })
const errors = [],
  requests = []
const report = { url, channel, version: browser.version(), viewport, errors, steps: [] }
const step = (name) => {
  report.steps.push(name)
  console.log(name)
}
const shot = (name) => p.screenshot({ path: dir + name + '.jpg', quality: 92 })
const button = (name) => p.getByRole('button', { name, exact: true })
const checked = p.locator('#preflight .tested-ok')
const stage = (id) => p.locator('#hud[data-stage="' + id + '"]').waitFor({ state: 'attached' })
const home = () => p.locator('#panel.home').waitFor()
const held = () => {
  let release, pending
  const go = new Promise((r) => (release = r))
  const started = new Promise((r) => (pending = r))
  return {
    release,
    started,
    handler: async (route) => {
      pending()
      await go
      await route.continue()
    },
  }
}
const engine = held(),
  atlas = held(),
  patient = held()
const checkErrors = (page) => {
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
}
checkErrors(p)
const k = p.keyboard
const move = (x, y) => p.mouse.move(viewport.width * x, viewport.height * y, { steps: 8 })
try {
  await p.addInitScript(() => {
    window.snarls = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (this.src.startsWith('data:audio/'))
        this.addEventListener('playing', () => window.snarls.push(this.volume), { once: true })
      return play.call(this)
    }
  })
  await p.route('**/assets/main-*.js', engine.handler, { times: 1 })
  await p.route('**/assets/ambush*.jpg', atlas.handler, { times: 1 })
  await p.route('**/Patient.glb', patient.handler, { times: 1 })
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  await p.locator('[data-mode="desktop"]').click()
  await p.locator('[data-phase=keys]').waitFor()
  await engine.started
  assert.equal(await p.locator('#panel:empty').count(), 1)
  assert.ok(await p.locator('#preflight .forward').isDisabled())
  assert.equal(await p.locator('.key-prompt kbd').innerText(), 'W')
  const target = p.locator('[data-key][aria-current]')
  const ambush = p.locator('.ambush')
  const waitOut = () => ambush.waitFor({ state: 'hidden', timeout: 2500 })
  const captureScare = async (name) => {
    await ambush.evaluate((el) => {
      for (const a of el.getAnimations({ subtree: true })) {
        a.pause()
        a.currentTime = 220
      }
    })
    await shot(name)
    await ambush.evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.play()))
  }
  await atlas.started
  await p.locator('#preflight > img').evaluate((img) => img.decode())
  assert.equal(await target.getAttribute('data-key'), 'KeyW')
  await shot('01-start')
  await k.press('d')
  assert.ok(await ambush.isVisible())
  assert.ok(await ambush.locator('img').isHidden())
  assert.ok(
    await ambush
      .locator('div')
      .evaluate((el) => getComputedStyle(el).backgroundImage.includes('data:image/jpeg')),
  )
  await captureScare('01-cold')
  await waitOut()
  assert.equal(await checked.count(), 0)
  assert.equal(await target.getAttribute('data-key'), 'KeyW')
  atlas.release()
  await ambush.locator('img').evaluate((img) => img.decode())
  step('主程序与扑脸动画都未下载时，按错首键仍出现怪物近景')
  await k.down('w')
  await k.down('w')
  await k.up('w')
  await k.press('Control+KeyX')
  assert.ok(await ambush.isHidden())
  assert.equal(await target.getAttribute('data-key'), 'KeyA')
  await k.down('w')
  await k.press('s')
  await k.press('a')
  assert.ok(await ambush.locator('img').isVisible())
  await captureScare('01-ambush')
  await waitOut()
  await k.down('w')
  await k.up('w')
  assert.ok(await ambush.isHidden())
  assert.equal(await checked.count(), 1)
  assert.equal(await target.getAttribute('data-key'), 'KeyA')
  await shot('01-retry')
  await k.press('a')
  await k.press('x')
  assert.ok(await ambush.isVisible())
  await waitOut()
  assert.equal(await checked.count(), 2)
  assert.equal(await target.getAttribute('data-key'), 'KeyS')
  const snarls = await p.evaluate(() => window.snarls)
  assert.equal(snarls.length, 3)
  assert.ok(snarls.every((v) => v > 0 && v < 0.35))
  for (const key of ['s', 'd']) await k.press(key)
  assert.equal(await checked.count(), 4)
  assert.equal(await target.getAttribute('data-key'), 'KeyE')
  assert.equal(await p.locator('.key-prompt kbd').innerText(), 'E')
  assert.ok(!requests.some((r) => r.endsWith('.glb')))
  await shot('01-keys')
  step('抢按、重复敲击和按下其他字母时怪物扑脸并低吼，保留进度。长按、组合键与演出期间连按不叠加')
  engine.release()
  await patient.started
  for (const key of ['e', 'q', 'f', 'h', 'ShiftRight', 'Space', 'Tab', 'Escape']) await k.press(key)
  assert.equal(await checked.count(), 12)
  assert.equal(await target.count(), 0)
  assert.ok(await button('下一步').isEnabled())
  await shot('01-confirm')
  await k.press('Enter')
  assert.equal(await ambush.count(), 0)
  step('12 键按序通过，回车继续并清理扑脸动画')
  await move(0.5, 0.5)
  assert.equal(await checked.count(), 0)
  await p.waitForFunction(() => document.querySelector('progress')?.value > 0)
  await shot('02-torch')
  for (const [x, y] of [
    [0.25, 0.5],
    [0.75, 0.5],
    [0.5, 0.26],
    [0.5, 0.74],
  ]) {
    await move(x, y)
    if ((await p.locator('.encounter').count()) && !report.encounter) {
      report.encounter = [x, y]
      await p.waitForTimeout(170)
      await shot('02-encounter')
    }
  }
  assert.equal(await checked.count(), 4)
  await p.locator('.encounter').waitFor()
  if (!report.encounter) await shot('02-encounter')
  await shot('02-pass')
  assert.ok(await p.evaluate(() => !document.pointerLockElement && !localStorage.length))
  assert.ok(requests.some((r) => r.endsWith('.ogg')) && requests.some((r) => r.endsWith('wallc.jpg')))
  step('四向光束、随机模型与贴图音频并行加载，无存档和鼠标锁定')
  await button('下一步').click()
  await shot('03-screen')
  if (channel === 'msedge') {
    await p.evaluate(() => {
      Element.prototype.requestFullscreen = () => Promise.reject(new Error('denied'))
    })
    await button('开启全屏').click()
    await p.getByText(/浏览器未允许全屏/).waitFor()
    await shot('03-denied')
    await button('保持窗口模式').click()
    step('模拟拒绝全屏后仍可在窗口中继续')
  } else {
    await button('开启全屏').click()
    await p.waitForFunction(() => !!document.fullscreenElement)
    step('点击进入全屏')
  }
  await p.getByText('建议佩戴耳机').waitFor()
  await shot('04-phones')
  await button('进入主页').click()
  await p.locator('[data-phase=wait]').waitFor()
  assert.equal(await p.locator('#panel.home').count(), 0)
  await shot('05-wait')
  patient.release()
  await home()
  await p.waitForTimeout(400)
  await shot('06-home')
  assert.equal(await p.locator('[data-chapter]').count(), 0)
  assert.equal(await p.locator('#panel [data-primary]').getAttribute('data-do'), 'start')
  assert.ok(await button('继续游戏').isDisabled())
  const models = requests.filter((u) => u.endsWith('.glb'))
  report.models = models.length
  assert.equal(new Set(models).size, models.length)
  step('耳机提示、提前完成后的等待与自动进入，模型未重复下载')
  if (channel === 'chrome') {
    await button('退出全屏').click()
    await button('全屏').waitFor()
    assert.equal(await p.evaluate(() => document.activeElement.dataset.do), 'full')
    await k.press('ArrowDown')
  }
  const focused = () => p.evaluate(() => document.activeElement.dataset.do)
  assert.equal(await focused(), 'start')
  await k.press('Tab')
  assert.equal(await focused(), 'chapters')
  assert.ok(
    await p.evaluate(
      () =>
        document.activeElement.matches(':focus-visible') &&
        getComputedStyle(document.activeElement, '::before').backgroundImage.includes('svg'),
    ),
  )
  await k.press('ArrowDown')
  assert.equal(await focused(), 'settings')
  await k.press('Enter')
  await shot('settings')
  assert.equal(await p.locator('input[type=range]').count(), 8)
  assert.equal(await p.locator('input[type=checkbox]').count(), 3)
  const volume = p.locator('#master')
  await volume.focus()
  const before = Number(await volume.inputValue())
  await k.press('ArrowLeft')
  assert.ok(Number(await volume.inputValue()) < before)
  await button('操作说明').click()
  await shot('controls')
  await k.press('Escape')
  assert.equal(await focused(), 'controls')
  assert.ok(Number(await volume.inputValue()) < before)
  await button('恢复默认').click()
  assert.equal(Number(await volume.inputValue()), before)
  await k.press('Escape')
  assert.equal(await focused(), 'settings')
  await button('制作人员').click()
  await shot('credits')
  await button('返回').click()
  assert.equal(await focused(), 'credits')
  await k.press('ArrowUp')
  await k.press('ArrowUp')
  assert.equal(await focused(), 'chapters')
  await k.press('Enter')
  assert.equal(await p.locator('[data-chapter]').count(), 3)
  assert.equal(await focused(), 'new')
  // Sample the translucent layer, not the source painting. The light must
  // actually arrive at each object after switching chapters.
  const shadow = (x) =>
    p
      .locator('.lamplight')
      .evaluate((canvas, x) => canvas.getContext('2d').getImageData(x, 156, 1, 1).data[3], x)
  await p.waitForTimeout(760)
  assert.ok((await shadow(308)) < (await shadow(766)))
  await shot('chapters')
  await k.press('ArrowDown')
  assert.equal(await focused(), 'ward')
  await p.waitForTimeout(760)
  await shot('water')
  await k.press('ArrowDown')
  assert.equal(await focused(), 'mirror')
  await p.waitForTimeout(760)
  assert.ok((await shadow(308)) > (await shadow(766)))
  await shot('glass')
  await k.press('Escape')
  assert.equal(await focused(), 'chapters')
  const painting = await p.locator('.lamplight').boundingBox()
  for (const [u, v, chapter, action] of [
    [0.37, 0.39, 1, 'new'],
    [0.53, 0.65, 2, 'ward'],
    [0.92, 0.35, 3, 'mirror'],
  ]) {
    const x = painting.x + painting.width * u
    const y = painting.y + painting.height * v
    await p.mouse.move(x, y)
    await p.locator(`.home[data-clue="${chapter}"]`).waitFor()
    if (chapter === 3) {
      await p.waitForTimeout(480)
      await shot('inspect')
    }
    await p.mouse.click(x, y)
    assert.equal(await focused(), action)
    await k.press('Escape')
    assert.equal(await focused(), 'chapters')
  }
  step('按键焦点、音量调整与重置、操作说明、署名、选章照明、画中三处入口与返回焦点')
  const pauseAndGoHome = async (chapter) => {
    await k.press('Escape')
    if (chapter) {
      await p.locator('#panel.pause').waitFor()
      assert.equal(await focused(), 'resume')
      assert.ok((await p.locator('.paused h2').textContent()).includes(chapter.split('　')[1]))
      await shot('pause-' + chapter.slice(0, 3))
      await button('操作说明').click()
      await k.press('Escape')
      assert.equal(await focused(), 'controls')
    }
    await button('返回主菜单').click()
    await home()
    assert.equal(await p.locator('#preflight').count(), 0)
  }
  for (const [chapter, id] of [
    ['第一章　感染监牢', 'wake'],
    ['第二章　血水医院', 'infusion'],
    ['第三章　镜中异影', 'stir'],
  ]) {
    await button('选择章节').click()
    await button(chapter).click()
    await stage(id)
    await p.waitForFunction(() => !!document.pointerLockElement)
    await p.waitForTimeout(1880)
    await shot(id)
    await pauseAndGoHome(chapter)
    assert.equal(await focused(), 'load')
    assert.ok(await button('继续游戏').isEnabled())
    step(chapter + ' 直达、锁定鼠标与返回')
  }
  await shot('saved')
  await button('开始游戏').click()
  await shot('confirm')
  await button('取消').click()
  assert.equal(await focused(), 'start')
  await p.reload()
  await p.locator('[data-mode="desktop"]').click()
  await home()
  await button('继续游戏').click()
  await stage('stir')
  await pauseAndGoHome()
  step('同一标签页刷新免复检并继续上次章节')
  if (channel === 'chrome') {
    const lint = process.env.GAME_UI_RULES
    if (lint) {
      await p.addScriptTag({ path: lint })
      report.lint = await p.evaluate(() => window.uiLint(document.querySelector('#panel')))
      assert.ok(
        report.lint.every((r) => r.ok),
        JSON.stringify(report.lint),
      )
    }
    for (const [width, height] of [
      [1024, 768],
      [1280, 540],
      [2560, 1080],
      [1920, 1080],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height })
      await shot('home-' + width)
      assert.ok(
        await p.evaluate(() =>
          [...document.querySelectorAll('nav button, .full, .brand')].every((el) => {
            const r = el.getBoundingClientRect()
            return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
          }),
        ),
      )
      assert.ok(await p.evaluate(() => document.querySelector('#panel').scrollWidth <= innerWidth))
    }
    step('补充窗口尺寸与窄屏布局')
  }
  assert.deepEqual(
    requests.filter((u) => !u.startsWith(url)),
    [],
  )
  assert.deepEqual(errors, [])
  report.pass = true
} catch (e) {
  await shot('failed').catch(() => {})
  console.log(
    errors,
    await p
      .locator('body')
      .innerText()
      .catch(() => null),
  )
  throw e
} finally {
  engine.release()
  atlas.release()
  patient.release()
  await browser.close()
  await writeFile(dir + 'report.json', JSON.stringify(report, null, 2))
}
