import { checkIn } from './check-in.mjs'
// Isolated first visit. Only browser capabilities are simulated, never a game state or save.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const url = process.env.GAME_URL || 'http://127.0.0.1:5188/'
const channel = process.env.CHANNEL || 'msedge'
const out = 'output/playwright/pace-startup/' + channel + '/'
const scenarios = process.argv.slice(2)
if (!scenarios.length) scenarios.push('direct', 'spatial', 'no-audio', 'slow-decode', 'frames')
await fs.mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel })
const results = []
try {
  for (const mode of scenarios) {
    const p = await browser.newPage({ viewport: { width: 1836, height: 1080 } })
    const k = p.keyboard,
      errors = [],
      warnings = []
    const btn = (name) => p.getByRole('button', { name, exact: true })
    const stage = (id, timeout = 13000) =>
      p.waitForFunction((id) => document.querySelector('#hud')?.dataset.stage === id, id, {
        polling: 65,
        timeout,
      })
    const shot = (id) => p.screenshot({ path: out + mode + '-' + id + '.jpg', quality: 90 })
    const record = { mode, errors, warnings, ok: false }
    results.push(record)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
      if (msg.type() === 'warning') warnings.push(msg.text().split('\n')[0])
    })
    try {
      await p.addInitScript((test) => {
        window.soundCount = 0
        const play = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          window.soundCount++
          return play.apply(this, args)
        }
        if (test === 'spatial')
          Object.defineProperty(AudioListener.prototype, 'positionX', {
            get() {
              return undefined
            },
          })
        if (test === 'no-audio') Object.defineProperty(window, 'AudioContext', { value: undefined })
        if (test === 'slow-decode') {
          AudioContext.prototype.decodeAudioData = () => new Promise(() => {})
          Element.prototype.requestPointerLock = () => Promise.reject(new Error('lock unavailable'))
        }
        if (test === 'frames') {
          const raf = window.requestAnimationFrame.bind(window)
          const delayed = []
          window.requestAnimationFrame = (fn) =>
            raf((t) => {
              if (document.querySelector('#hud')?.dataset.stage === 'wake') delayed.push(fn)
              else fn(t)
            })
          window.flushFrames = () => {
            window.requestAnimationFrame = raf
            for (const fn of delayed) raf(fn)
            return delayed.length
          }
        }
      }, mode)
      await p.goto(url)
      await checkIn(p)
      await btn('开始游戏').waitFor({ timeout: 18000 })
      assert.equal(await btn('继续游戏').isEnabled(), false)
      if (mode === 'full') await btn('全屏').click()
      const t = Date.now()
      await btn('开始游戏').click()
      await stage('wake', 2500)
      record.initialMs = Date.now() - t
      assert.equal(await p.locator('#panel').innerHTML(), '')
      if (mode === 'no-audio') await p.getByText('声音暂不可用', { exact: false }).waitFor({ timeout: 1300 })
      await p.waitForFunction(() => document.getElementById('shade').style.opacity === '0', null, {
        polling: 80,
        timeout: 8000,
      })
      record.clearedMs = Date.now() - t
      await shot('wake')
      await stage('search')
      record.searchMs = Date.now() - t
      if (mode === 'frames') assert.ok((await p.evaluate(() => window.flushFrames())) > 0)
      assert.match(await p.locator('#hud').innerText(), /WASD|声音暂不可用/)
      assert.equal(await p.locator('#error').count(), 0)
      await k.down('w')
      await p.getByText('试拉 A 门').waitFor({ timeout: 2800 })
      await k.up('w')
      await k.press('e')
      await p.getByText('锁死了。', { exact: false }).waitFor({ timeout: 1700 })
      await stage('search')
      record.lock = await p.evaluate(() => !!document.pointerLockElement)
      record.audio = await p.evaluate(() => window.soundCount)
      if (mode === 'spatial') assert.ok(warnings.some((w) => w.includes('空间音频不可用')))
      if (mode === 'slow-decode') assert.ok(!record.lock)
      if (mode !== 'no-audio') assert.ok(record.audio > 0)
      await shot('search')
      await k.press('Escape')
      await btn('返回游戏').waitFor({ timeout: 1400 })
      await btn('返回游戏').click()
      await p.locator('#panel:empty').waitFor({ state: 'attached', timeout: 1800 })
      assert.deepEqual(errors, [])
      record.ok = true
      console.log(JSON.stringify(record))
    } catch (e) {
      console.log(record, await p.locator('body').innerText())
      await shot('failure').catch(() => {})
      throw e
    } finally {
      await p.close()
    }
  }
} finally {
  await fs.writeFile(
    out + 'report.json',
    JSON.stringify({ channel, version: browser.version(), url, results }, null, 2),
  )
  await browser.close()
}
