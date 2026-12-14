import { mobile } from '../game/profile'
import { mirrorFov } from '../game/mirrorPlan'
import { touch } from '../ui/device'
import * as T from 'three'
import { Interlock } from './interlock'
import { materials } from './craft'
import { castAssets } from '../actors/body'
import { Company } from '../actors/company'
import { Block } from './prison'
import { Ward, wardAssets } from './ward'
import { clamp, mix, smooth } from '../game/config'
import { HospitalView } from './hospitalView'
import type { Mirror } from '../game/mirror'
import { Silver } from './silver'
import { Pair } from '../actors/clinger'
import type { Hospital } from '../game/hospital'
import { Film } from './film'
import { Prison } from '../game/prison'
export class View {
  scene = new T.Scene()
  film = new Film()
  eye = new T.PerspectiveCamera(68, 1, 0.027, 66)
  render: T.WebGLRenderer
  block!: Block
  access!: Interlock
  ward!: Ward
  cast!: Company
  lastTime = 0
  constructor(
    canvas: HTMLCanvasElement,
    public g: Prison,
  ) {
    this.render = new T.WebGLRenderer({
      canvas,
      antialias: !touch,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.render.toneMapping = T.ACESFilmicToneMapping
    this.render.shadowMap.enabled = true
    this.render.shadowMap.type = T.PCFShadowMap
    this.eye.name = 'Eye'
    this.eye.rotation.order = 'YXZ'
    this.scene.add(this.eye)
    this.resize()
  }
  hospital?: HospitalView
  makeWard!: () => HospitalView
  gallery?: { silver: Silver; pair: Pair }
  makeGallery!: () => NonNullable<View['gallery']>
  async load(preview?: (model: T.Object3D) => void) {
    const [people, m, props] = await Promise.all([castAssets(preview), materials(), wardAssets()])
    // Upload hidden actors and props during loading, before their first close-up.
    const textures = new Set<T.Texture>()
    for (const model of [...(mobile ? [people[1]] : people), ...props])
      model.traverse((obj) => {
        if (!(obj instanceof T.Mesh)) return
        for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material])
          for (const map of Object.values(mat)) if (map instanceof T.Texture) textures.add(map)
      })
    // Give input and the menu a chance to paint between GPU upload batches.
    const yieldToInput = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
    let start = performance.now()
    for (const map of textures) {
      this.render.initTexture(map)
      if (performance.now() - start > 10) {
        await yieldToInput()
        start = performance.now()
      }
    }
    this.block = new Block(this.scene, m)
    await yieldToInput()
    this.access = new Interlock(this.scene, m)
    this.ward = new Ward(this.scene, m, props)
    await yieldToInput()
    this.cast = new Company(this.scene, m, people)
    this.makeWard = () => new HospitalView(m, people, props)
    this.makeGallery = () => {
      const silver = new Silver(m, props)
      return { silver, pair: new Pair(silver.scene, m, people) }
    }
  }
  resize() {
    const r = this.render,
      c = this.eye,
      s = this.g.settings
    if (!innerWidth || !innerHeight) return
    c.aspect = innerWidth / innerHeight
    const pixels = [480000, 720000, 1080000][s.quality]
    const ratio = touch
      ? Math.min(devicePixelRatio, 1.5, Math.sqrt(pixels / (innerWidth * innerHeight)))
      : Math.min(devicePixelRatio, 1.5) * (s.quality === 0 ? 0.75 : 1)
    const dpr = ratio * s.resolution
    const canvas = r.domElement
    if (
      r.getPixelRatio() !== dpr ||
      canvas.width !== Math.floor(innerWidth * dpr) ||
      canvas.height !== Math.floor(innerHeight * dpr)
    ) {
      r.setDrawingBufferSize(innerWidth, innerHeight, dpr)
    }
    this.film.resize(r.domElement.width, r.domElement.height, s.quality)
    c.updateProjectionMatrix()
  }
  draw(menu: boolean, clock: number) {
    const { g, eye: c, render: r } = this,
      s = g.settings
    if (menu) {
      c.position.set(-0.846, 1.36, 3.25)
      c.rotation.set(-0.026, -Math.PI + 0.112 + 0.014 * Math.sin(clock * 0.18), -0.033)
      c.fov = 58
    } else {
      const bend =
        g.stage === 'grip'
          ? 1
          : g.stage === 'slip'
            ? smooth((g.time - 3.72) / 0.44)
            : g.stage === 'kick'
              ? 1 - smooth(g.time / 0.78)
              : 0
      const jig = g.running * s.shake
      const a = g.shake,
        bob = Math.sin(g.stride) * 0.038 * jig
      c.position.set(
        g.x - 0.088 * bend + bob * Math.cos(g.yaw),
        g.height +
          g.y +
          0.032 * Math.cos(g.stride * 2) * jig +
          0.009 * Math.sin(g.age * 2.17) +
          a * 0.022 * Math.sin(clock * 36),
        g.z +
          0.076 * bend -
          bob * Math.sin(g.yaw) +
          (g.stage === 'open' ? 0.093 * smooth(g.time / 0.5) * (1 - smooth((g.time - 1.12) / 0.53)) : 0),
      )
      c.rotation.set(
        g.pitch + a * 0.026 * Math.sin(clock * 38),
        g.yaw + a * 0.014 * Math.sin(clock * 52),
        g.roll + 0.018 * Math.sin(g.stride) * jig + a * 0.034 * Math.sin(clock * 29),
      )
      const focus =
        g.stage === 'rush'
          ? smooth((g.time - 0.7) / 1.8) * (1 - smooth((g.time - 5.21) / 1.46))
          : g.stage === 'reveal'
            ? smooth((g.time - 0.22) / 2.72) * (1 - smooth((g.time - 5.21) / 1.29))
            : 0
      const lens = clamp(s.fov - (g.free ? 0 : 9) - 19 * focus + g.running * 2 + 8 * bend, 43, 96)
      c.fov = mix(c.fov, lens, 1 - Math.exp(-9 * clamp(clock - this.lastTime)))
    }
    this.lastTime = clock
    c.updateProjectionMatrix()
    r.toneMappingExposure = (menu ? 1.31 : 1.29) * s.brightness
    this.block.update(g, menu, clock, c.position.z)
    this.access.update(g, menu, c.position.z)
    this.ward.update(g, menu, clock, c.position.z)
    this.cast.update(g, menu, clock, c.position.z)
    this.finish(this.scene, g, menu, clock)
  }
  drawWard(g: Hospital) {
    const ward = (this.hospital ??= this.makeWard())
    this.render.toneMappingExposure = 1.25 * g.settings.brightness
    ward.update(g, this.eye)
    this.finish(ward.scene, g, false, g.age)
  }
  drawMirror(g: Mirror) {
    const { silver, pair } = (this.gallery ??= this.makeGallery())
    const c = this.eye,
      t = g.age,
      s = g.settings,
      walk = g.running * s.shake,
      shock = g.impact * s.shake
    this.render.toneMappingExposure = 1.29 * s.brightness
    c.position.set(
      g.x,
      g.height + g.y + 0.025 * walk * Math.sin(g.stride * 2) + 0.005 * Math.cos(t * 2.64),
      g.z,
    )
    c.rotation.set(
      g.pitch + 0.026 * shock * Math.sin(38 * t),
      g.yaw,
      0.016 * walk * Math.sin(g.stride) + 0.048 * shock * Math.sin(43 * t),
      'YXZ',
    )
    c.fov = mirrorFov(g) - (g.stage === 'release' ? 21 * smooth(g.time / 4.8) : 0)
    c.updateProjectionMatrix()
    c.updateMatrixWorld(true)
    silver.configure(c, s.quality, this.render.extensions.has('EXT_color_buffer_float'))
    silver.light(g)
    pair.update(g)
    this.finish(silver.scene, g, false, g.age)
    c.layers.set(0)
  }
  private finish(scene: T.Scene, g: Prison | Hospital | Mirror, menu: boolean, clock: number) {
    const { render: r, eye: c } = this,
      s = g.settings
    if (s.quality > 0 && r.extensions.has('EXT_color_buffer_float')) {
      try {
        this.film.draw(r, scene, c, g, menu, clock)
        return
      } catch (e) {
        if (r.getContext().isContextLost()) throw e
        console.warn('后处理不可用，本次使用低画质', e)
        r.setRenderTarget(null)
        s.quality = 0
        this.resize()
      }
    }
    r.render(scene, c)
  }
}
