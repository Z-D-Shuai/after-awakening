import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { clamp } from '../game/config'
import type { Visitor } from '../ui/preflight'

// Isolated skeleton, shared mesh and textures. Nothing is added to the campaign
// scene and no gameplay clock, audio context or pointer lock is started here.
export class Sighting implements Visitor {
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
  private lamp = new T.PointLight(0xffebc8, 2.2, 2.9)
  private actor!: T.Object3D
  private hall!: T.Texture<HTMLImageElement>
  private head!: T.Object3D
  private x = 0.5
  private y = 0.5
  private anchorX = 0.5
  private anchorY = 0.5
  private frame = 0
  private last = 0
  constructor(
    private render: T.WebGLRenderer,
    private source: T.Object3D,
    private still: boolean,
  ) {}

  show(x: number, y: number, image: HTMLImageElement) {
    this.hall = new T.Texture(image)
    this.hall.colorSpace = T.SRGBColorSpace
    this.hall.needsUpdate = true
    this.scene.background = this.hall
    const actor = (this.actor = clone(this.source))
    this.head = actor.getObjectByName('head')!
    actor.getObjectByName('spine02')!.rotation.x = 0.19
    actor.getObjectByName('jaw')!.rotation.x = 0.17
    this.head.rotation.set(-0.16, 0, -0.17)
    this.camera.position.set(0, 1.55, 3.5)
    this.anchorX = clamp(x, 0.07, 0.93)
    // Keep faces outside the heading and the buttons on vertical sweeps.
    this.anchorY = Math.abs(x - 0.5) < 0.16 ? clamp(y, 0.35, 0.66) : clamp(y, 0.14, 0.8)
    this.x = x
    this.y = y
    const rim = new T.DirectionalLight(0x9ee0ff, 2.5)
    rim.position.set(-1, 1, -1)
    this.scene.add(actor, rim, this.lamp, new T.HemisphereLight(0x879999, 0x371511, 0.56))
    this.redraw()
  }
  redraw() {
    cancelAnimationFrame(this.frame)
    this.last = 0
    this.paint(performance.now())
  }
  move(x: number, y: number) {
    this.x = x
    this.y = y
  }
  private paint = (now: number) => {
    this.frame = requestAnimationFrame(this.paint)
    if (now - this.last < 33 && this.last) return
    this.last = now
    const t = this.still ? 0 : now / 1000
    const aspect = innerWidth / innerHeight
    const imageRatio = this.hall.image.width / this.hall.image.height
    const w = Math.min(1, aspect / imageRatio),
      h = Math.min(1, imageRatio / aspect)
    this.hall.repeat.set(w, h)
    this.hall.offset.set((1 - w) / 2, (1 - h) / 2)
    const c = this.camera,
      height = 1.5
    c.left = (-aspect * height) / 2
    c.right = -c.left
    c.top = height / 2
    c.bottom = -c.top
    c.updateProjectionMatrix()
    const px = (u: number) => (u - 0.5) * height * aspect
    const py = (v: number) => (0.5 - v) * height
    this.actor.position.set(px(this.anchorX), py(this.anchorY) + 0.009 * Math.sin(2.6 * t) - 0.015, 0)
    this.head.rotation.y = clamp((this.x - this.anchorX) * 1.3, -0.46, 0.46)
    this.head.rotation.z = -0.17 + 0.05 * Math.sin(1.8 * t)
    this.lamp.position.set(px(this.x) - 0.22, 1.69 + py(this.y), 1.02)
    this.render.toneMappingExposure = 1.2
    this.render.render(this.scene, c)
  }
  dispose() {
    cancelAnimationFrame(this.frame)
    this.hall?.dispose()
    this.actor?.traverse((obj) => {
      if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose()
    })
    this.scene.clear()
  }
}
