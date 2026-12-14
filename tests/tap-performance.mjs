import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'

import assert from 'node:assert/strict'
const url = process.env.GAME_URL || 'http://127.0.0.1:5196/'
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const p = await b.newPage({
  viewport: { width: 812, height: 375 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 3,
})
const report = {
  url,
  browser: b.version(),
  device: 'Desktop Chrome, touch emulation, 812x375 @3',
  samples: [],
  errors: [],
}
p.on('pageerror', (e) => report.errors.push(e.message))
try {
  await p.addInitScript(() => {
    window.starts = {}
    window.draws = []
    const gl = WebGL2RenderingContext.prototype,
      clear = gl.clear,
      bind = gl.bindFramebuffer
    let main = true
    gl.bindFramebuffer = function (target, buffer) {
      if (target !== this.READ_FRAMEBUFFER) main = !buffer
      return bind.apply(this, arguments)
    }
    gl.clear = function (flags) {
      if (main && flags & this.COLOR_BUFFER_BIT) window.draws.push(performance.now())
      return clear.apply(this, arguments)
    }
    new MutationObserver(() => {
      if (document.querySelector('#panel.home')) window.starts.home ??= performance.now()
      if (document.body?.dataset.ready) window.starts.ready ??= performance.now()
    }).observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-ready'],
    })
  })
  await p.goto(url)
  await p.locator('body[data-ready="true"] #panel.home').waitFor({ timeout: 45000 })
  report.startup = await p.evaluate(() => window.starts)
  for (const [action, stage] of [
    ['new', 'search'],
    ['ward', 'infusion'],
    ['mirror', 'watch'],
  ]) {
    await p.tap('[data-do=chapters]')
    await p.tap('[data-do=' + action + ']')
    await p.waitForSelector('[data-stage=' + stage + ']', { state: 'attached' })
    await p.waitForTimeout(action === 'ward' ? 3900 : 500)
    const sample = await p.evaluate(async () => {
      const canvas = document.querySelector('#screen'),
        gl = canvas.getContext('webgl2')
      const gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
      window.draws = []
      const t = () => new Promise((resolve) => requestAnimationFrame(resolve))
      let start = await t(),
        prev = start
      const times = []
      while (prev - start < 3500) {
        const now = await t()
        // Count real scene clears separately from display refreshes.
        prev = now
      }
      for (let i = 1; i < window.draws.length; i++) times.push(window.draws[i] - window.draws[i - 1])
      times.sort((a, b) => a - b)
      return {
        stage: document.querySelector('#hud').dataset.stage,
        gpu,
        width: canvas.width,
        height: canvas.height,
        ms: Math.round(prev - start),
        frames: window.draws.length,
        fps: Math.round((10000 * window.draws.length) / (prev - start)) / 10,
        p95ms: Math.round(times[Math.floor(times.length * 0.95)] * 10) / 10,
      }
    })
    assert.equal(sample.stage, stage)
    report.samples.push(sample)
    console.log(sample)
    await p.tap('#halt')
    await p.tap('[data-do=home]')
  }
  assert.deepEqual(report.errors, [])
} finally {
  await b.close()
  await writeFile('artifacts/tap/performance.json', JSON.stringify(report, null, 2))
}
