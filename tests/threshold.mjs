// Development-only geometry inspection. The production page has no test API.
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const root = process.env.DEV_URL || 'http://127.0.0.1:5193/'
const out = 'output/playwright/threshold/'
await fs.mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1088, height: 612 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route(root + 'threshold.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><style>body{margin:0}canvas{display:block}</style><canvas></canvas>',
    }),
  )
  await page.goto(root + 'threshold.html')
  const report = await page.evaluate(async () => {
    const { View } = await import('/src/world/view.ts')
    const { Prison, fresh } = await import('/src/game/prison.ts')
    const { defaults, B } = await import('/src/game/config.ts')
    const { Vector3, Raycaster } = await import('/node_modules/three/build/three.module.js')
    const game = new Prison({ ...defaults, noFlash: true, fov: 92, brightness: 1.65 })
    const v = new View(document.querySelector('canvas'), game)
    await v.load()
    const ray = new Raycaster()
    const results = []
    const go = (seconds) => {
      for (let i = 0; i < Math.round(seconds * 120); i++) game.tick(1 / 120)
    }
    const check = (gate, at) => {
      v.draw(false, game.age)
      const blocker = [...v.block.doors[gate], ...v.block.screens[gate]]
      const distance = gate ? B : 0
      let paths = 0,
        misses = 0
      for (const x of [-1.16, -0.56, 0, 0.56, 1.16])
        for (const height of [0.45, 1.66, 2.39])
          for (const dz of [0.51, 0.99, 1.94])
            for (const tx of [-1.2, -0.47, 0, 0.47, 1.2])
              for (const y of [0.12, 1.5, 2.63]) {
                const eye = new Vector3(x, height, distance + (gate ? -dz : dz))
                const target = new Vector3(tx, y, distance + (gate ? 4.4 : -3.1))
                ray.set(eye, target.sub(eye).normalize())
                paths++
                if (!ray.intersectObjects(blocker, true).length) misses++
              }
      results.push({
        at,
        paths,
        misses,
        stage: game.stage,
        room: v.ward.chamber.visible,
        brute: v.cast.brute.node.visible,
        player: v.cast.avatar.node.visible,
        crowd: v.cast.mob.some((b) => b.node.visible),
        z: v.eye.position.z,
      })
    }
    game.reset()
    go(4)
    check(0, 'before impact')
    game.reset({ ...fresh(), cp: 2 })
    check(1, 'approach')
    game.key('KeyE', true)
    go(2.4)
    check(1, 'brace')
    go(2.07)
    check(1, 'grip')
    const grabs = []
    for (let i = 0; i < 16; i++) {
      go(0.12)
      v.cast.update(game, false, game.age, game.z)
      const p = v.cast.avatar.bones.lowerleg01L.localToWorld(new Vector3(0.082, -0.295, 0.045))
      const q = v.cast.bodies[4].arms[1].wrist.getWorldPosition(new Vector3())
      grabs.push(p.distanceTo(q))
    }
    go(3.63)
    check(1, 'failed')
    game.reset({ ...fresh(), cp: 3 })
    game.z = 0.65
    check(0, 'return')
    game.key('KeyE', true)
    go(1.52)
    check(0, 'pull')
    return { results, maxGripError: Math.max(...grabs), samples: grabs.length }
  })
  report.errors = errors
  console.log(JSON.stringify(report))
  await fs.writeFile(out + 'report.json', JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [])
  assert.ok(report.maxGripError < 0.055)
  assert.ok(report.results.every((r) => !r.misses && !r.room && !r.crowd))
  assert.ok(report.results.slice(0, 5).every((r) => !r.brute))
  assert.equal(report.results[0].player, false, 'The rising camera must clear the player model')
  assert.equal(report.results[3].player, true)
  assert.equal(report.results[4].stage, 'death')
} finally {
  await browser.close()
}
