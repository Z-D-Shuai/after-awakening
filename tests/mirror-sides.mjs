import { checkIn } from './check-in.mjs'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { mirrorSave, spawn, panes } from '../src/game/mirrorPlan.ts'
const out = 'output/playwright/mirror/sides/',
  url = process.env.GAME_URL || 'http://127.0.0.1:5188/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const report = { url, version: browser.version(), panes: [], errors: [] }
try {
  for (const id of [1, 2]) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    p.on('pageerror', (e) => report.errors.push(e.message))
    const run = async (ms) => {
      while (ms > 0) {
        const t = Math.min(87, ms)
        await p.clock.fastForward(t)
        ms -= t
      }
    }
    const stage = () => p.locator('#hud').getAttribute('data-stage')
    const save = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), mirrorSave)
    let yaw = spawn.yaw
    async function look(a) {
      const d = Math.round((yaw - a) / 0.00225)
      await p.evaluate(
        (movementX) => document.dispatchEvent(new MouseEvent('mousemove', { movementX, bubbles: true })),
        d,
      )
      yaw -= d * 0.00225
    }
    await p.clock.install({ time: new Date('2026-12-14T02:00:00Z') })
    await p.goto(url)
    await checkIn(p)
    await p.locator('[data-do=chapters]').click()
    await p.locator('[data-do=mirror]').waitFor()
    await p.clock.pauseAt(new Date('2026-12-14T02:01:00Z'))
    await p.locator('[data-do=mirror]').click()
    await run(3450)
    const pane = panes[id]
    for (const [key, len] of [
      ['w', spawn.z - pane.z],
      [id === 1 ? 'a' : 'd', Math.abs(pane.x) - 1.62],
    ]) {
      await p.keyboard.down(key)
      await run(Math.round((len * 1000) / 2.38))
      await p.keyboard.up(key)
      await run(490)
    }
    await look(pane.yaw)
    await run(896)
    await p.screenshot({ path: out + 'mirror-' + id + '.jpg', quality: 93 })
    const data = await save()
    assert.equal(data.cp, 1)
    await p.keyboard.press('e')
    await run(100)
    assert.equal(await stage(), 'inscribe')
    await p.keyboard.press(String(data.truth + 1))
    await p.keyboard.press('Enter')
    await run(4930)
    await p.screenshot({ path: out + 'release-' + id + '.jpg', quality: 93 })
    await run(3250)
    assert.equal(await stage(), 'end')
    report.panes.push(await save())
    assert.ok(report.panes.at(-1).done)
    console.log('passed', id)
    await p.close()
  }
  assert.deepEqual(report.errors, [])
} finally {
  await writeFile(out + 'report.json', JSON.stringify(report, null, 2))
  await browser.close()
}
