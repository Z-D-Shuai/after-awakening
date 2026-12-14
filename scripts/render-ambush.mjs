// Offline. Run node --experimental-strip-types scripts/render-ambush.mjs --sample
// to inspect smaller proofs. Omit --sample to regenerate the local game assets.
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { glyphs } from '../src/game/mirrorPlan.ts'

const sample = process.argv.includes('--sample')
const out = sample ? 'output/playwright/ambush-cast' : 'src/ui'
const roster = [
  { model: 'Orderly', suffix: '' },
  { model: 'Warden', suffix: '-warden' },
  { model: 'Veil', suffix: '-veil' },
  { model: 'Host', suffix: '-clinger' },
]
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.route('**/*', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>',
      })
    if (/^\/[a-zA-Z0-9]+\.(glb|wav|ogg)$/.test(path))
      return route.fulfill({ body: await readFile('public/assets' + path) })
    if (!/^\/(build|examples\/jsm)\/[a-zA-Z0-9./_-]+\.js$/.test(path)) return route.abort()
    return route.fulfill({
      contentType: 'text/javascript',
      body: await readFile('node_modules/three' + path),
    })
  })
  await page.goto('http://127.0.0.1/')
  const images = await page.evaluate(
    async ({ sample, roster, rune }) => {
      const T = await import('three')
      const { GLTFLoader } = await import('/examples/jsm/loaders/GLTFLoader.js')
      const renderer = new T.WebGLRenderer({ antialias: true })
      const width = sample ? 260 : 680,
        height = width * 0.6
      renderer.setSize(width, height)
      renderer.toneMapping = T.ACESFilmicToneMapping
      const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height })
      const atlas = canvas(width * 4, height * 4)
      const ctx = atlas.getContext('2d')
      const stills = canvas(560, 336)
      const proof = canvas(1040, 624)
      const images = {}
      for (const [slot, { model, suffix }] of roster.entries()) {
        const actor = (await new GLTFLoader().loadAsync('/' + model + '.glb')).scene
        const scene = new T.Scene()
        scene.background = new T.Color(0x040808)
        const camera = new T.PerspectiveCamera(53, width / height, 0.01, 5)
        const key = new T.PointLight(0xe1ffe9, 0.24, 1.23)
        const rim = new T.DirectionalLight(0xbceaff, 4.8)
        rim.position.set(-1, 0.65, -1.5)
        const edge = new T.DirectionalLight(0xd12d1a, 3.8)
        edge.position.set(1, -0.25, -0.8)
        scene.add(actor, rim, key, edge, new T.HemisphereLight(0x738789, 0x1e1616, 0.28))
        const bone = (name) => actor.getObjectByName(name)
        const head = bone('head'),
          jaw = bone('jaw'),
          spine = bone('spine02')
        const focus = new T.Vector3()
        if (model === 'Warden') {
          key.color.setHex(0xffd4a5)
          edge.color.setHex(0xff4025)
          edge.intensity = 4.3
          edge.position.set(1, 0.01, -0.28)
          rim.position.set(-1, 1.5, -1)
        }
        if (model === 'Veil') {
          // The broad, slick silhouette of the hospital's submerged patient.
          actor.scale.set(1.27, 0.99, 1.12)
          actor.traverse((o) => {
            if (!o.isSkinnedMesh) return
            o.material.color.multiply(new T.Color(0x8fb7ad))
            o.material.roughness = 0.36
            o.material.metalness = 0.08
          })
          key.color.setHex(0xa3ffe9)
          edge.color.setHex(0x55c8ed)
          rim.color.setHex(0xd2fff8)
          for (const suffix of ['L', 'R']) bone('lowerarm01' + suffix).scale.y = 1.17
        }
        if (model === 'Host') {
          // Mirror chapter's clinger proportions and the original "lone eye" mark.
          actor.scale.set(0.77, 1.055, 0.89)
          head.scale.set(1.35, 1.18, 1.22)
          bone('neck01').position.y += 0.064
          for (const suffix of ['L', 'R']) {
            bone('lowerarm01' + suffix).position.multiplyScalar(1.25)
            bone('wrist' + suffix).position.multiplyScalar(1.31)
          }
          const symbol = canvas(256, 256),
            ink = symbol.getContext('2d')
          ink.scale(2.56, 2.56)
          ink.lineCap = 'round'
          ink.lineJoin = 'round'
          const path = new Path2D(rune)
          ink.strokeStyle = '#210f09'
          ink.lineWidth = 14
          ink.stroke(path)
          ink.strokeStyle = '#fff6cf'
          ink.lineWidth = 8
          ink.stroke(path)
          const mark = new T.Mesh(
            new T.PlaneGeometry(0.062, 0.062),
            new T.MeshBasicMaterial({ map: new T.CanvasTexture(symbol), transparent: true }),
          )
          mark.position.set(0, 0.141, 0.114)
          mark.rotation.x = -0.15
          head.add(mark)
          key.color.setHex(0xd3c6ff)
          edge.color.setHex(0x9879ea)
          rim.color.setHex(0xffc276)
        }
        for (let i = 0; i < 16; i++) {
          const bite = Math.sin((Math.PI * i) / 16)
          const aim = (x, y, z, lightX, lightY, lightZ, intensity) => {
            head.getWorldPosition(focus)
            camera.position.set(focus.x + x, focus.y + y, focus.z + z)
            key.position.set(focus.x + lightX, focus.y + lightY, focus.z + lightZ)
            key.intensity = intensity
          }
          if (model === 'Orderly') {
            const reach = [
              0, 0.33, 0.64, 0.86, 0.98, 1, 0.99, 0.96, 0.95, 0.955, 0.97, 0.99, 1, 0.97, 0.92, 0.85,
            ][i]
            spine.rotation.x = 0.03 + 0.11 * reach
            head.rotation.set(
              -spine.rotation.x + 0.07 - 0.19 * bite,
              -0.18 + 0.12 * reach + 0.095 * Math.cos(i * 0.54),
              -0.38 + 0.67 * reach - 0.26 * bite + 0.19 * Math.sin(i * 0.72),
            )
            jaw.rotation.x = 0.01 + 0.08 * bite
            aim(
              0.075 * (1 - reach) + 0.006 * Math.sin(i * 1.6),
              0.044 - 0.05 * (1 - reach) + 0.004 * Math.cos(i),
              1.14 - 0.83 * reach,
              -0.16,
              0.039,
              0.28,
              0.08 + 0.165 * reach,
            )
          } else if (model === 'Warden') {
            // Shoulder leads from the right, then the head slams across the lens.
            const rush = [
              0, 0.14, 0.36, 0.68, 0.94, 1, 0.975, 0.93, 0.91, 0.92, 0.96, 1, 0.97, 0.92, 0.84, 0.7,
            ][i]
            spine.rotation.x = 0.03 + 0.1 * rush
            head.rotation.set(
              -spine.rotation.x - 0.045 - 0.042 * bite,
              -0.34 * (1 - rush) + 0.14 * Math.sin(i * 0.61),
              -0.12 + 0.28 * Math.cos(i * 0.54),
            )
            jaw.rotation.x = 0.01 + 0.055 * bite
            bone('upperarm01L').rotation.x = -0.28 * rush
            aim(
              -0.57 * (1 - rush) + 0.062 * Math.sin(i * 0.66),
              0.032 - 0.14 * (1 - rush),
              1.075 - 0.635 * rush,
              -0.11,
              0.16,
              0.38,
              0.29 + 0.26 * rush,
            )
          } else if (model === 'Veil') {
            // Rise abruptly into the light, overshoot, then fall beneath it.
            const rise = [
              0, 0.24, 0.52, 0.86, 1.08, 1.14, 1.05, 0.99, 0.98, 1, 1.04, 1.03, 0.98, 0.88, 0.64, 0.25,
            ][i]
            const rush = [
              0, 0.14, 0.31, 0.58, 0.82, 0.94, 0.98, 1, 0.99, 0.95, 0.94, 0.96, 0.98, 0.94, 0.86, 0.73,
            ][i]
            spine.rotation.x = 0.32 - 0.17 * rise
            head.rotation.set(
              -spine.rotation.x - 0.45 + 0.42 * rise,
              0.12 * Math.cos(i * 0.57),
              0.33 - (0.63 * i) / 15,
            )
            jaw.rotation.x = 0.02 + 0.115 * bite
            aim(
              0.015 * Math.cos(i * 0.47),
              0.061 + 0.44 * (1 - rise),
              0.91 - 0.56 * rush,
              -0.095,
              -0.014,
              0.36,
              0.13 + 0.43 * rush,
            )
          } else {
            // The upside-down face drops from above and slowly rolls sideways.
            const drop = [0, 0.25, 0.51, 0.82, 1, 1.06, 1.03, 1, 0.98, 0.97, 0.99, 1, 1, 0.97, 0.75, 0.41][i]
            const rush = [
              0, 0.31, 0.61, 0.77, 0.86, 0.89, 0.91, 0.95, 1, 0.99, 0.97, 0.99, 1, 0.96, 0.85, 0.67,
            ][i]
            actor.rotation.z = Math.PI + 0.25
            spine.rotation.x = 0.14
            head.rotation.set(
              -0.18 + 0.08 * Math.sin(i * 0.6),
              0.06 * Math.cos(i * 0.56),
              0.19 - (0.82 * i) / 15,
            )
            jaw.rotation.x = 0.065 + 0.22 * bite
            aim(
              0.022 - 0.0027 * i,
              -0.086 - 0.48 * (1 - drop),
              0.92 - 0.548 * rush,
              0.13,
              -0.15,
              0.29,
              0.09 + 0.2 * rush,
            )
          }
          renderer.render(scene, camera)
          ctx.drawImage(renderer.domElement, (i % 4) * width, Math.floor(i / 4) * height)
          const proofIndex = [1, 3, 7, 12].indexOf(i)
          if (proofIndex >= 0)
            proof.getContext('2d').drawImage(renderer.domElement, proofIndex * 260, slot * 156, 260, 156)
          if (i === 9)
            stills
              .getContext('2d')
              .drawImage(renderer.domElement, (slot % 2) * 280, Math.floor(slot / 2) * 168, 280, 168)
        }
        images['ambush' + suffix] = atlas.toDataURL('image/jpeg', 0.79)
        actor.traverse((o) => {
          if (o.isSkinnedMesh) o.skeleton.dispose()
        })
      }
      images['ambush-still'] = stills.toDataURL('image/jpeg', 0.76)
      if (sample) images.proof = proof.toDataURL('image/jpeg', 0.91)
      renderer.dispose()
      return images
    },
    { sample, roster, rune: glyphs[1][1] },
  )
  for (const [name, data] of Object.entries(images)) {
    const bytes = Buffer.from(data.split(',')[1], 'base64')
    const folder = sample || name === 'ambush-still' ? out : 'public/assets'
    await writeFile(folder + '/' + name + '.jpg', bytes)
    console.log(name, bytes.length)
  }
  // Use the game's CC0 recordings. Bake mono cues so an immediate mistake
  // doesn't need a running game audio context or a second network request.
  const rate = 12000
  const tracks = await page.evaluate(async (rate) => {
    const mix = async (duration, layers) => {
      const ctx = new OfflineAudioContext(1, Math.round(rate * duration), rate)
      const fade = ctx.createGain()
      fade.gain.setValueAtTime(0, 0).linearRampToValueAtTime(1, 0.012)
      fade.gain.setValueAtTime(1, duration * 0.61).linearRampToValueAtTime(0, duration)
      fade.connect(ctx.destination)
      for (const [file, offset, speed, level, delay = 0, reverse = false] of layers) {
        const clip = await ctx.decodeAudioData(await (await fetch('/' + file)).arrayBuffer())
        const source = ctx.createBufferSource()
        if (reverse) {
          const first = Math.round(offset * rate)
          const end = first + Math.round(duration * rate * speed)
          for (let i = 0; i < clip.numberOfChannels; i++)
            clip.getChannelData(i).subarray(first, end).reverse()
        }
        source.buffer = clip
        source.playbackRate.value = speed
        const gain = ctx.createGain()
        gain.gain.value = level
        source.connect(gain).connect(fade)
        source.start(delay, offset)
      }
      const pcm = (await ctx.startRendering()).getChannelData(0)
      const rms = Math.sqrt(pcm.reduce((sum, v) => sum + v * v, 0) / pcm.length)
      const peak = pcm.reduce((p, v) => Math.max(p, Math.abs(v)), 0)
      if (rms < 0.001) throw Error('Empty cue')
      const scale = Math.min(0.15 / rms, 0.88 / peak)
      return Array.from(pcm, (v) => Math.round(128 + 127 * v * scale))
    }
    return [
      await mix(0.54, [['snarl.wav', 0.12, 1.15, 1]]),
      await mix(0.6, [
        ['growl.wav', 0.14, 0.78, 1],
        ['clang.ogg', 0, 0.72, 0.55, 0.1],
      ]),
      await mix(0.57, [
        ['wet1.ogg', 0, 0.82, 1],
        ['wet2.ogg', 0, 1.17, 0.72, 0.09],
        ['snarl.wav', 0.13, 1.68, 0.3, 0.07],
      ]),
      await mix(0.63, [
        ['hitTurn.wav', 0, 1.08, 0.67],
        ['scrape.ogg', 0, 1.28, 0.23],
        ['growl.wav', 0.06, 1.28, 0.62, 0, true],
      ]),
    ]
  }, rate)
  for (const [slot, samples] of tracks.entries()) {
    const wav = Buffer.alloc(44 + samples.length)
    wav.write('RIFF')
    wav.writeUInt32LE(wav.length - 8, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(rate, 24)
    wav.writeUInt32LE(rate, 28)
    wav.writeUInt16LE(1, 32)
    wav.writeUInt16LE(8, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(samples.length, 40)
    wav.set(samples, 44)
    await writeFile(out + '/ambush' + roster[slot].suffix + '.wav', wav)
  }
} finally {
  await browser.close()
}
