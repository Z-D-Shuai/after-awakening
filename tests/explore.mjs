import { checkIn } from './check-in.mjs'
// Check every optional record and a close, player-controlled view of the bars.
import { chromium } from 'playwright'
import { fresh } from '../src/game/prison.ts'
import { saves, files } from '../src/game/config.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const channel = 'chrome'
const out = 'output/playwright/pace-explore/'
await fs.mkdir(out, { recursive: true })
const b = await chromium.launch({ channel })
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
const k = p.keyboard
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const wait = (t) => p.waitForTimeout(t)
const shot = (name) => p.screenshot({ path: out + name + '.jpg', quality: 93 })
const state = () => p.evaluate((s) => JSON.parse(localStorage.getItem(s)), saves)
const button = (name) => p.getByRole('button', { name, exact: true })
const hold = async (key, ms) => {
  await k.down(key)
  await wait(ms)
  await k.up(key)
}
try {
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:5188/')
  await checkIn(p)
  await button('开始游戏').waitFor()
  await p.evaluate(([s, d]) => localStorage.setItem(s, JSON.stringify(d)), [saves, { ...fresh(), cp: 1 }])
  await p.reload()
  await p.locator('[data-mode="desktop"]').click()
  await button('继续游戏').click()
  await p.locator('#hud[data-stage="explore"]').waitFor()
  await wait(600)
  await hold('s', 1720)
  await wait(230)
  // Use a fixed mouse delta. Tiny timing differences holding a turn key cause drift over 35 m.
  assert.ok(await p.evaluate(() => !!document.pointerLockElement))
  await p.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: -698, movementY: 42 }))
  })
  await wait(390)
  await shot('bars')
  await wait(490)
  await shot('reach')
  await wait(3100)
  await shot('quiet')
  for (const [i, f] of files.entries()) {
    const key = i % 2 === 0 ? 'a' : 'd'
    await k.down(key)
    await p.waitForFunction(() => document.querySelector('#prompt')?.textContent.includes('翻看记录'), null, {
      timeout: 5500,
    })
    await k.up(key)
    await k.press('e')
    await p.locator('.record').waitFor({ timeout: 900 })
    const title = await p.locator('.record h2').innerText()
    assert.equal(title, f[0])
    console.log(i, title)
    await wait(300)
    await shot('note' + i)
    await k.press('e')
    await wait(400)
    if (i < 4) {
      await k.press('q')
      await wait(620)
    }
  }
  await k.press('Escape')
  await button('返回主菜单').click()
  const save = await state()
  assert.deepEqual(save.records, [0, 1, 2, 3, 4])
  assert.ok(save.scares.includes(4) && !save.scares.includes(0))
  assert.equal(save.deaths, 0)
  assert.deepEqual(errors, [])
  await fs.writeFile(
    out + 'report.json',
    JSON.stringify({ channel, version: b.version(), save, errors }, null, 2),
  )
  console.log(JSON.stringify(save))
} catch (e) {
  await shot('error')
  console.log(await state())
  throw e
} finally {
  await b.close()
}
