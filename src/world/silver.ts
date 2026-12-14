import { mobile } from '../game/profile'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { reflectionLayer } from '../actors/clinger'
import { lamp, panes, glassY, glassH } from '../game/mirrorPlan'
import { Kit, type Palette } from './craft'
import { Votives } from './votive'
import { Afterimage } from './afterimage'
import { smooth } from '../game/config'
import type { Mirror } from '../game/mirror'

const silverLayer = 2
export class Silver {
  scene = new T.Scene()
  beam = new T.SpotLight(0xffc281, 126, 14, 0.87, 0.48, 2)
  panes: Reflector[] = []
  fill = new T.PointLight(0xffd6b2, 3.6, 5.2, 1.7)
  votives: Votives
  sky = new T.HemisphereLight(0xc1ddec, 0xa17d69, 0.53)
  moon = new T.PointLight(0x9dcbea, 10, 8, 1.8)
  distort = { value: 0 }
  stamp = { value: 0 }
  afterimage: Afterimage
  constructor(m: Palette, props: T.Object3D[]) {
    const scene = this.scene,
      k = new Kit()
    scene.background = new T.Color(0x090d0d)
    scene.fog = new T.FogExp2(0x182122, 0.054)
    k.box(m.floor, 0, -0.1, 10.5, 18, 0.2, 21)
    k.box(m.wall, 0, 2.5, -0.1, 18, 5, 0.2)
    k.box(m.block, 0, 2.5, 21.1, 18, 5, 0.2)
    k.box(m.old, 0, 5.1, 10.5, 18, 0.2, 21)
    for (const s of [-1, 1]) k.box(m.block, 9.1 * s, 2.5, 10.5, 0.2, 5, 21)
    k.done(scene)
    for (const { x, z, yaw, half } of panes) {
      const glass = new Reflector(new T.PlaneGeometry(half * 2, glassH), { color: 0x878888, multisample: 0 })
      glass.position.set(x, glassY, z)
      glass.rotation.y = yaw
      glass.layers.set(silverLayer)
      const mat = glass.material as T.ShaderMaterial
      mat.uniforms.aberration = this.distort
      mat.uniforms.stamp = this.stamp
      mat.fragmentShader =
        'uniform float aberration,stamp;\n' +
        mat.fragmentShader.replace(
          'vec4 base = texture2DProj( tDiffuse, vUv );',
          `
         vec2 uv=vUv.xy/vUv.w;
         vec2 offset=uv-.5;
         uv += normalize(offset+vec2(.00001)) * .024*aberration*sin(length(offset)*63.-stamp*8.);
         vec4 base=texture2D(tDiffuse,uv);
         base.r=mix(base.r,texture2D(tDiffuse,uv+vec2(aberration*.018,0.)).r,aberration);
         base.rgb*=vec3(1.31,1.53,1.56);
       `,
        )
      scene.add(glass)
      this.panes.push(glass)
      k.box(m.iron, 0, glassY, -0.09, half * 2 + 0.16, glassH + 0.16, 0.16)
      for (const s of [-1, 1]) {
        k.box(m.rust, s * (half + 0.047), glassY, 0, 0.094, glassH + 0.22, 0.119)
        k.box(m.rust, 0, glassY + s * (glassH / 2 + 0.047), 0, 2 * half, 0.094, 0.119)
      }
      const frame = k.done(scene)
      frame.rotation.y = yaw
      frame.position.set(x, 0, z)
    }
    const l = this.beam
    l.position.copy(lamp)
    l.target.position.set(2.28, 1.39, 0)
    l.castShadow = true
    l.shadow.camera.layers.enable(reflectionLayer)
    const resolution = mobile ? 768 : 1536
    l.shadow.mapSize.set(resolution, resolution)
    l.shadow.bias = -0.00019
    l.shadow.normalBias = 0.007
    l.shadow.radius = 1.6
    this.moon.position.set(1.21, 3.36, 14.45)
    scene.add(l, l.target, this.sky, this.moon, this.fill)
    this.votives = new Votives(scene, m)
    this.afterimage = new Afterimage(scene, m, props)
  }
  light(g: Mirror) {
    const t = g.time,
      release = g.stage === 'release' ? smooth((t - 0.4) / 3.3) : 0
    const shock =
      g.stage === 'reject'
        ? smooth(t / 0.63)
        : g.stage === 'release'
          ? Math.sin(Math.PI * smooth(t / 3.8))
          : 0
    this.afterimage.update(g.age, release, g.settings.noFlash)
    this.stamp.value = g.age
    this.distort.value = shock * (g.settings.noFlash ? 0.3 : 1)
    this.sky.intensity = 0.56 + 0.41 * release
    this.moon.intensity = 10 + release * 17
    this.beam.color.set(0xffd09a).lerp(new T.Color(0x99cafa), release)
    this.beam.intensity =
      (g.data.lights === 3 ? 198 - 76 * release : 7) *
      (1 + (g.settings.noFlash ? 0 : 0.032 * Math.sin(g.age * 7.17)))
    this.votives.update(g.age, 1 - release * 0.929, g.settings.noFlash, g.data.lights)
    const p = panes[0]
    this.fill.color.set(0xffdec7).lerp(new T.Color(0xaff3ff), release)
    this.fill.position.set(
      p.x + 0.34 * Math.sin(p.yaw) - 0.49 * Math.cos(p.yaw),
      2.22,
      p.z + 0.34 * Math.cos(p.yaw) + 0.49 * Math.sin(p.yaw),
    )
    this.fill.intensity = 6.3 + release * 2
  }
  configure(camera: T.PerspectiveCamera, q: number, hdr: boolean) {
    camera.layers.enable(silverLayer)
    for (const pane of this.panes) {
      const target = pane.getRenderTarget(),
        cam = pane.getReflectionCamera(camera)
      // The reflected view sees the head and CLINGER, never other live mirrors.
      cam.layers.set(0)
      cam.layers.enable(reflectionLayer)
      if (!hdr) target.texture.type = T.UnsignedByteType
      const h = [Math.min(600, Math.round(690 / camera.aspect)), 960, 1200][q]
      target.setSize(Math.min(2304, Math.round(h * camera.aspect)), h)
    }
  }
}
