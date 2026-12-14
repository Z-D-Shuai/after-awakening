import * as T from 'three'
import { reflectionLayer } from '../actors/clinger'
import { Kit, paint, PI, solid, type Palette } from './craft'
import { random } from '../game/config'
import { clinic } from './equipment'
import { furnish } from './infirmary'
import { Trace } from './clinical'

// The grille and its light share the same drawing. The projected light is
// restricted to the sides of the room, clear of the two puzzle shadows.
function lattice() {
  const rng = random(17)
  return paint(288, 512, (c, w, h) => {
    c.beginPath()
    c.moveTo(15, 499)
    c.lineTo(15, 165)
    c.bezierCurveTo(15, 108, 56, 54, 144, 9)
    c.bezierCurveTo(232, 54, 273, 108, 273, 165)
    c.lineTo(273, 499)
    c.closePath()
    c.clip()
    const gradient = c.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#afcfe5')
    gradient.addColorStop(0.53, '#60808c')
    gradient.addColorStop(1, '#1f333b')
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 580; i++) {
      c.fillStyle = 'rgba(11,21,24,' + rng() * 0.4 + ')'
      c.fillRect(rng() * w, rng() * h, rng() * 5, 10 + rng() * 131)
    }
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = c.strokeStyle = '#000'
    c.lineWidth = 7
    for (let y = 169; y < h; y += 87) c.fillRect(0, y, w, 9)
    for (const x of [83, 144, 205]) {
      c.fillRect(x - 5, 171, 10, h)
      c.beginPath()
      c.ellipse(x, 160, 30, 59, 0, 0, 2 * PI)
      c.stroke()
    }
    c.beginPath()
    c.arc(144, 82, 33, 0, 2 * PI)
    c.stroke()
    for (let i = -14; i < 11; i++) {
      c.lineWidth = 1.7
      c.beginPath()
      c.moveTo(i * 42, 0)
      c.lineTo(i * 42 + 410, 512)
      c.stroke()
      c.beginPath()
      c.moveTo(i * 42, 0)
      c.lineTo(i * 42 - 410, 512)
      c.stroke()
    }
  })
}

export class Afterimage {
  private memory = new T.Group()
  private trace = new Trace('017')
  private vapour: T.Points
  private light: T.MeshBasicMaterial
  private pieces: T.MeshStandardMaterial[] = []
  constructor(scene: T.Scene, m: Palette, props: T.Object3D[]) {
    const k = new Kit(),
      window = lattice()
    const panes = new T.MeshBasicMaterial({
      map: window,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
    const blue = new T.MeshBasicMaterial({
      map: window,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    this.light = blue
    const brass = solid(0x6f583a, 0.52, 0.48),
      wood = solid(0x281f1b, 0.87)
    wood.map = m.old.map
    for (const s of [-1, 1]) {
      const z = s > 0 ? 3.76 : 17.87,
        x = 8.965 * s
      const width = s > 0 ? 1.344 : 0.85
      k.sign(panes, x, 2.194, z, width, 2.22, (-s * PI) / 2)
      k.box(m.old, x, 1.068, z, 0.259, 0.128, width + 0.086)
      k.box(brass, x - 0.14 * s, 1.074, z, 0.037, 0.046, width + 0.14)
      k.flat(blue, 7.169 * s, z + 0.353, width * 1.38, 3.48, s * 1.32, 0.018)
      for (const d of [-1, 1]) {
        const y = 1.077,
          w = width * 0.469
        k.rod(m.iron, 8.921 * s, 1.829, z + d * w, 0.045, 1.524)
        k.pipe(brass, 0.042, [
          [8.921 * s, y + 1.49, z + d * w],
          [8.921 * s, y + 1.69, z + d * w * 0.932],
          [8.921 * s, y + 1.96, z + d * w * 0.61],
          [8.921 * s, y + 2.203, z],
        ])
      }
      // Wainscot runs below the writing and above the skirting.
      for (const n of [0, 21]) {
        if (n === 0 && s === 1) continue
        const dir = n === 0 ? 1 : -1
        for (let j = 0; j < 7; j++) {
          const a = s * (2.384 + j * 0.914)
          k.box(wood, a, 0.473, n + 0.063 * dir, 0.904, 0.844, 0.081)
          for (const d of [-1, 1]) {
            k.box(m.old, a + 0.417 * d, 0.498, n + 0.127 * dir, 0.051, 0.798, 0.066)
            k.box(m.old, a, 0.492 + 0.336 * d, n + 0.127 * dir, 0.791, 0.049, 0.057)
          }
        }
        k.box(m.old, s * 5.12, 0.925, n + 0.107 * dir, 6.41, 0.098, 0.15)
        k.box(brass, s * 5.12, 0.984, n + 0.132 * dir, 6.42, 0.019, 0.119)
      }
      // Wall hangings with deep folds, a worn gilt border and a ragged hem.
      const velvet = solid(0x642625, 0.95, 0)
      velvet.side = T.DoubleSide
      velvet.bumpMap = m.old.roughnessMap
      velvet.bumpScale = 0.033
      const weave = new T.PlaneGeometry(1.04, 3.33, 100, 47),
        attr = weave.attributes.position
      for (let j = 0; j < attr.count; j++) {
        const u = attr.getX(j),
          v = attr.getY(j),
          f = (v + 1.665) / 3.33
        const wave = Math.sin(43 * u + f * 2) + 0.32 * Math.sin(77 * u - 3 * f)
        attr.setXYZ(
          j,
          u * (0.66 + 0.24 * f + 0.14 * Math.cos(f * 6)) + 0.127 * s * Math.sin(4 * f),
          v - (1 - f) ** 5 * (0.063 * wave + 0.021 * Math.sin(184 * u)),
          wave * 0.085 + 0.043 * Math.cos(f * 7),
        )
      }
      weave.computeVertexNormals()
      k.add(weave, velvet, 7.12 * s, 1.796, 0.278)
      k.rod(brass, 7.12 * s, 3.49, 0.31, 0.026, 1.11, 'x')
      for (let i = 0; i < 9; i++) k.ring(brass, 7.12 * s + (i - 4) * 0.111, 3.466, 0.31, 0.051, 0.009, PI / 2)
      for (let j = 0; j < 3; j++)
        k.pipe(brass, 0.009, [
          [7.52 * s, 1.485, 0.12],
          [7.4 * s, 1.42 + j * 0.032, 0.41],
          [7.06 * s, 1.376 + j * 0.038, 0.434],
          [6.77 * s, 1.525 + j * 0.031, 0.356],
          [6.79 * s, 1.585, 0.195],
        ])
    }
    k.done(scene)
    const dust = new T.BufferGeometry(),
      positions = [],
      rng = random(317)
    for (let i = 0; i < 480; i++) {
      const s = i % 2 ? 1 : -1,
        u = rng()
      positions.push(
        s * (8.7 - 3.37 * u),
        0.72 + 2.18 * (1 - u) + rng() * 0.63,
        (s > 0 ? 3.76 : 17.87) + rng() * 1.6 - 0.73,
      )
    }
    dust.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    this.vapour = new T.Points(
      dust,
      new T.PointsMaterial({
        map: m.halo,
        transparent: true,
        opacity: 0.22,
        blending: T.AdditiveBlending,
        depthWrite: false,
        size: 0.024,
        color: 0xc3d9ef,
      }),
    )
    scene.add(this.vapour, this.memory)
    // A cold, empty bed exists only behind the player in silver. It casts
    // absolutely no shadow in the playable room or on either clue.
    const cart = this.memory,
      kit = new Kit()
    furnish(cart, props[clinic.gurney], 0, 0, 0, 1.067, 1.157, 2.14, 0.42, 0x92bdb9)
    furnish(cart, props[6], -0.67, 1.295, 0.59, 0.633, 0.49, 0.392, PI, 0x9bb4b4)
    kit.sign(this.trace.mat, -0.613, 1.533, 0.39, 0.405, 0.228, PI)
    kit.box(m.iron, -0.67, 1.267, 0.59, 0.691, 0.047, 0.426)
    kit.rod(m.steel, -0.67, 1.206, 0.59, 0.019, 2.38)
    kit.rod(m.steel, -0.67, 2.359, 0.59, 0.018, 0.51, 'x')
    kit.ring(m.steel, -0.82, 2.314, 0.59, 0.038, 0.006)
    furnish(cart, props[clinic.bag], -0.82, 1.813, 0.59, 0.171, 0.484, 0.078, PI, 0xbae2d8)
    kit.pipe(m.tray, 0.006, [
      [-0.82, 1.82, 0.59],
      [-1.123, 1.49, 0.343],
      [-0.926, 0.73, 0.33],
      [-0.282, 0.902, -0.154],
    ])
    kit.done(cart)
    cart.position.set(-1.418, 0, 5.74)
    cart.traverse((o) => {
      o.layers.set(reflectionLayer)
      if (o instanceof T.Mesh) {
        o.castShadow = false
        o.receiveShadow = false
        if (o.material instanceof T.MeshStandardMaterial) {
          const mat = (o.material = o.material.clone())
          mat.emissive.set(0x193334)
          mat.emissiveMap = mat.map
          this.pieces.push(mat)
        }
      }
    })
  }
  update(t: number, release: number, still: boolean) {
    this.vapour.position.y = still ? 0 : 0.098 * Math.sin(t * 0.39)
    this.vapour.position.x = still ? 0 : 0.129 * Math.sin(t * 0.68)
    this.light.opacity = 0.25 + 0.17 * release
    this.memory.visible = release < 0.998
    this.trace.draw(t, release > 0 ? 63 : 0, 0)
    this.trace.mat.color.setScalar(1 - release)
    this.memory.position.y = -release * 2.47
    for (const m of this.pieces)
      m.emissiveIntensity = (1 - release) * (still ? 1 : 1 + 0.14 * Math.sin(t * 2.6))
  }
}
