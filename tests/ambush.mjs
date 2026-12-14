// Exercise the real keyboard check without starting a chapter or altering saves.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const url = process.env.GAME_URL || 'http://127.0.0.1:5188/'
const channel = process.env.CHANNEL || 'chrome'
const dir = 'output/playwright/ambush-cast/' + channel + '/'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel })
const report = { channel, version: browser.version(), runs: [], errors: [] }
const ids = ['orderly', 'warden', 'veil', 'clinger']
const corners = ['0% 0%', '100% 0%', '0% 100%', '100% 100%']
try {
  for (const mode of ['normal', 'missing', 'reduced']) {
    const reduced = mode === 'reduced'
    const p = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    p.on('pageerror', (e) => report.errors.push(e.message))
    const requests = []
    // Keep Three.js pending. Test the image fallback separately from reduced motion.
    let release
    const held = new Promise((resolve) => (release = resolve))
    await p.route('**/assets/main-*.js', async (route) => {
      await held
      await route.abort().catch(() => {})
    })
    await p.route('**/assets/ambush*.jpg', (route) => {
      requests.push(route.request().url().split('/').at(-1))
      return mode === 'missing'
        ? route.fulfill({ contentType: 'image/jpeg', body: Buffer.alloc(0) })
        : route.continue()
    })
    await p.addInitScript((muted) => {
      if (muted) localStorage.setItem('after-awakening:settings:v1', '{"master":0}')
      window.played = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        this.addEventListener(
          'playing',
          () => window.played.push({ ms: Math.round(this.duration * 1000), volume: this.volume }),
          { once: true },
        )
        return play.call(this)
      }
    }, reduced)
    await p.goto(url, { waitUntil: 'domcontentloaded' })
    await p.locator('[data-mode="desktop"]').click()
    const layer = p.locator('.ambush')
    await p.locator('[data-phase=keys]').waitFor()
    const key = p.keyboard
    await key.press('w')
    const sequence = []
    const rounds = mode === 'normal' ? 2 : 1
    for (let i = 0; i < rounds * 4; i++) {
      if (mode === 'normal') {
        await layer.locator('img').evaluate((el) => el.decode())
        if (i === 0) assert.equal(requests.length, 1)
      }
      await key.press('d')
      const view = await layer.evaluate((el) => {
        const motion = el.getAnimations({ subtree: true })
        const sheet = el.querySelector('img')
        const bg = getComputedStyle(el.firstElementChild)
        return {
          id: el.dataset.monster,
          corner: bg.backgroundPosition,
          size: bg.backgroundSize,
          animated: !!sheet && !sheet.hidden,
          motions: motion.length,
          src: sheet?.src.split('/').at(-1),
        }
      })
      const index = ids.indexOf(view.id)
      assert.ok(index >= 0)
      assert.notEqual(sequence.at(-1), view.id)
      assert.equal(view.corner, corners[index])
      assert.equal(view.size, '200% 200%')
      assert.equal(view.animated, mode === 'normal')
      assert.equal(view.motions, mode === 'normal' ? 2 : 1)
      if (!reduced) assert.equal(view.src, index === 0 ? 'ambush.jpg' : 'ambush-' + view.id + '.jpg')
      sequence.push(view.id)
      if (i < 4 && mode !== 'reduced') {
        await layer.evaluate((el) => {
          for (const anim of el.getAnimations({ subtree: true })) {
            anim.pause()
            anim.currentTime = 255
          }
        })
        await p.screenshot({ path: dir + mode + '-' + view.id + '.jpg', quality: 91 })
        await layer.evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.play()))
      }
      await key.press('x')
      await layer.waitFor({ state: 'hidden', timeout: 4000 })
      assert.equal(await p.locator('[data-key][aria-current]').getAttribute('data-key'), 'KeyA')
      assert.equal(await p.locator('.tested-ok').count(), 1)
    }
    for (let i = 0; i < sequence.length; i += 4) assert.equal(new Set(sequence.slice(i, i + 4)).size, 4)
    const sounds = await p.evaluate(() => window.played)
    assert.deepEqual(
      sounds.map((s) => s.ms),
      reduced ? [] : sequence.map((id) => [540, 600, 570, 630][ids.indexOf(id)]),
    )
    assert.ok(sounds.every((s) => s.volume > 0 && s.volume < 0.35))
    assert.equal(requests.length, reduced ? 0 : 4)
    assert.equal(new Set(requests).size, requests.length)
    for (const k of ['a', 's', 'd', 'e', 'q', 'f', 'h', 'Shift', 'Space', 'Tab', 'Escape', 'Enter'])
      await key.press(k)
    await p.locator('[data-phase=look]').waitFor()
    assert.equal(await layer.count(), 0)
    report.runs.push({ mode, sequence, requests, sounds })
    console.log(mode, sequence.join(' > '))
    await p.close()
    release()
  }
  assert.deepEqual(report.errors, [])
  report.pass = true
} finally {
  await browser.close()
  await writeFile(dir + 'report.json', JSON.stringify(report, null, 2))
}
