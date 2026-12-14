import { compactAssets, mobile } from '../game/profile'
import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random } from '../game/config.ts'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const basic = (color: number) => new T.MeshBasicMaterial({ color })
export const solid = (color: number, roughness = 0.63, metalness = 0.16) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
type Brush = (c: CanvasRenderingContext2D, w: number, h: number) => void
export function paint(w: number, h: number, fn: Brush) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  fn(c, w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
const decal = (map: T.Texture, unlit = false) => {
  const opts = {
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  }
  return unlit ? new T.MeshBasicMaterial(opts) : new T.MeshStandardMaterial({ ...opts, roughness: 0.49 })
}
export function label(text: string, sub = '', bg = '#222b29', fg = '#e5dfc3', w = 768, h = 256) {
  const rng = random(w + text.length * 127)
  return decal(
    paint(w, h, (c, w, h) => {
      if (bg) {
        c.fillStyle = bg
        c.fillRect(0, 0, w, h)
        c.strokeStyle = fg
        c.lineWidth = 4
        c.strokeRect(10, 10, w - 20, h - 20)
      }
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = fg
      c.font = 'bold ' + Math.floor(h * (sub ? 0.55 : 0.73)) + 'px SimHei,Arial,sans-serif'
      c.fillText(text, w / 2, h * (sub ? 0.39 : 0.54), w * 0.86)
      if (sub) {
        c.font = 'bold ' + h * 0.168 + 'px Microsoft YaHei'
        c.fillText(sub, w / 2, h * 0.795, w * 0.88)
      }
      c.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < (w * h) / 31; i++) {
        c.globalAlpha = rng() * 0.84
        c.fillRect(rng() * w, rng() * h, 1 + rng() * 6, 1 + rng() * 3)
      }
      for (let i = 0; i < 50; i++) {
        c.globalAlpha = rng() * 0.51
        c.fillRect(rng() * w, rng() * h, rng() * 54, rng() * 2)
      }
    }),
  )
}
function stain(n: number) {
  const rand = random(54331 + n)
  return decal(
    paint(512, 512, (c, w, h) => {
      c.fillStyle = n === 2 ? '#1e2018' : '#440e09'
      const splat = (x: number, y: number, r: number, k = 1) => {
        c.beginPath()
        for (let i = 0; i <= 64; i++) {
          const a = (2 * Math.PI * i) / 64,
            l = r * (0.81 + 0.11 * Math.sin(a * 6) + rand() * 0.22)
          c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * k)
        }
        c.fill()
      }
      if (n === 0) {
        for (let i = 0; i < 138; i++) {
          c.fillStyle = i % 3 ? '#360a06' : '#621306'
          c.globalAlpha = 0.12 + rand() * 0.56
          splat(249 + rand() * 157 - 78, 240 + rand() * 105 - 52, rand() ** 2 * 56 + 2, 0.8 + rand() * 0.76)
        }
        for (let i = 0; i < 94; i++) {
          c.globalAlpha = 0.11 + rand() * 0.34
          splat(133 + rand() * 221, 182 + rand() * 173, 1 + rand() * 2.6, 3 + rand() * 26)
        }
      }
      if (n === 1) {
        for (let i = 0; i < 33; i++) {
          const x = 150 + rand() * 190,
            y = 188 + rand() * 53
          c.globalAlpha = 0.22 + rand() * 0.57
          splat(x, y, rand() * 32)
          c.fillRect(x, y, rand() * 3, rand() * 230)
        }
      }
      if (n === 3) {
        for (let j = 0; j < 5; j++) {
          const x = 167 + j * 39
          c.globalAlpha = 0.63
          splat(x, 164 + (j - 2) ** 2 * 9, 17, 2.7)
          for (let k = 0; k < 12; k++) {
            c.globalAlpha = 0.17 * rand()
            c.fillRect(x + rand() * 34 - 17, 152 + (j - 2) ** 2 * 10, rand() * 9, rand() * 270)
          }
        }
        for (let j = 0; j < 84; j++) {
          c.globalAlpha = rand() * 0.66
          splat(198 + rand() * 111, 222 + rand() * 101, rand() * 20)
        }
      }
      for (let i = 0; i < (n === 2 ? 3800 : 1180); i++) {
        const a = rand() * 6.28,
          r = 235 * Math.pow(rand(), 0.8)
        c.globalAlpha = rand() * 0.75
        splat(
          256 + Math.cos(a) * r,
          256 + Math.sin(a) * r,
          rand() ** 5 * (n === 2 ? 17 : 6) + 0.4,
          n === 2 ? 1.42 : 1,
        )
      }
    }),
  )
}
export async function materials() {
  const loader = new T.TextureLoader()
  const pbr = async (
    id: string,
    span: number,
    tint: number,
    rough: number,
    metal: number,
    strength = 0.68,
  ) => {
    const [map, normalMap, roughnessMap] = await Promise.all(
      ['c', 'n', 'r'].map(async (l) => {
        const t = await loader.loadAsync(compactAssets + id + l + '.jpg')
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = 4
        if (l === 'c') t.colorSpace = T.SRGBColorSpace
        return t
      }),
    )
    const m = new T.MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap,
      color: tint,
      roughness: rough,
      metalness: metal,
      normalScale: new T.Vector2(strength, strength),
    })
    m.userData.span = span
    return m
  }
  const [floor, wall, bar, door, block, rust, tile, old] = await Promise.all([
    pbr('floor', 3.45, 0x938978, 0.62, 0.14, 0.43),
    pbr('wall', 2.8, 0x999991, 1, 0),
    pbr('bar', 0.86, 0x868783, 1, 0.39),
    pbr('door', 2.3, 0x9eab9c, 0.79, 0.36),
    pbr('block', 2.62, 0x9a9993, 0.99, 0.03),
    pbr('rust', 1.66, 0x898478, 0.94, 0.46),
    pbr('tile', 2.22, 0xa8b6ac, 0.72, 0.12),
    pbr('old', 2.4, 0x736c59, 1, 0),
  ])
  // Standing water is confined to the failing pipes. Break up highlights
  // using the two PBR roughness maps, without mirroring off-screen actors.
  floor.onBeforeCompile = (shader) => {
    shader.uniforms.patches = { value: old.roughnessMap }
    shader.vertexShader =
      'varying vec3 floorPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloorPoint=position;')
    shader.fragmentShader =
      'varying vec3 floorPoint;uniform sampler2D patches;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        float distanceZ=min(min(abs(floorPoint.z-5.1),abs(floorPoint.z-19.1)),abs(floorPoint.z-33.8));
        float wetZone=1.-smoothstep(.42,2.27,distanceZ);
        float mask=texture2D(patches,vMapUv*1.84).r;
        float small=texture2D(roughnessMap,vMapUv*3.5).r;
        float sheet=wetZone*smoothstep(.58,.81,mask*.64+small*.36);
        diffuseColor.rgb*=mix(1.,.53,sheet);
        roughnessFactor=mix(clamp(.16+roughnessFactor,.43,.93),.117,sheet);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      vec3 flatSurface=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,flatSurface,.72*sheet));
    `,
        )
  }
  const radial = (a: string, b: string, d: string) =>
    paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, a)
      g.addColorStop(0.4, b)
      g.addColorStop(1, d)
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
  const shadow = decal(radial('#000000de', '#00000091', '#00000000'), true)
  const halo = radial('#fffffffa', '#ffffff32', '#ffffff00')
  const hazard = decal(
    paint(1024, 96, (c, w, h) => {
      const rng = random(7)
      c.fillStyle = '#181914'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#c9933d'
      for (let i = -120; i < 1100; i += 142) {
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i + 68, 0)
        c.lineTo(i + 68 - 64, h)
        c.lineTo(i - 64, h)
        c.fill()
      }
      c.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 9000; i++) {
        c.globalAlpha = rng()
        c.fillRect(rng() * w, rng() * h, 1 + rng() * 11, 1 + rng() * 2)
      }
    }),
  )
  return {
    floor,
    wall,
    bar,
    door,
    block,
    rust,
    tile,
    old,
    hazard,
    halo,
    shadow,
    blood: mobile ? Array.from({ length: 3 }, () => new T.MeshBasicMaterial({ visible: false })) : [stain(0), stain(1), stain(3)],
    grime: stain(2),
    black: solid(0x171a19, 0.88),
    steel: solid(0x716e60, 0.42, 0.7),
    iron: solid(0x423c31, 0.74, 0.57),
    white: solid(0xb1ad8b),
    glass: solid(0x455852, 0.2, 0.45),
    bulb: basic(0xffedb6),
    fluor: basic(0xc8fcfb),
    red: basic(0xff4825),
    ink: solid(0x302820),
    tray: solid(0x85958f, 0.28, 0.42),
  }
}
export type Palette = Awaited<ReturnType<typeof materials>>
type M = T.Material
// All dimensions in metres. Static surfaces share a draw call per material per bay.
export class Kit {
  parts = new Map<M, T.BufferGeometry[]>()
  add(g: T.BufferGeometry, m: M, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    if (!m.visible) return
    if (!this.parts.has(m)) this.parts.set(m, [])
    if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')))
    g.translate(x, y, z)
    this.parts.get(m)!.push(g.index ? g : mergeVertices(g, 1e-6))
  }
  box(m: M, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
    const g = new T.BoxGeometry(w, h, d),
      uv = g.attributes.uv,
      span = m.userData.span
    if (span)
      for (let i = 0; i < uv.count; i++) {
        const k = Math.floor(i / 8)
        uv.setXY(
          i,
          (uv.getX(i) * (k === 0 ? d : w)) / span + (x + z) * 0.41,
          (uv.getY(i) * (k === 1 ? d : h)) / span + y * 0.23,
        )
      }
    this.add(g, m, x, y, z, rx, ry, rz)
  }
  rod(m: M, x: number, y: number, z: number, r: number, l: number, axis = 'y', n = 10, open = false) {
    const g = new T.CylinderGeometry(r, r, l, n, 1, open),
      uv = g.attributes.uv,
      span = m.userData.span
    if (span)
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (uv.getX(i) * 6.28 * r) / span + x * 0.27, (uv.getY(i) * l) / span + z * 0.52)
    this.add(g, m, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0)
  }
  pipe(m: M, r: number, path: number[][], n = 16) {
    const curve = new T.CatmullRomCurve3(path.map(([x, y, z]) => V(x, y, z)))
    this.add(new T.TubeGeometry(curve, n, r, 7, false), m, 0, 0, 0)
  }
  ring(m: M, x: number, y: number, z: number, r: number, t: number, ry = 0, rx = 0) {
    this.add(new T.TorusGeometry(r, t, 5, 16), m, x, y, z, rx, ry, 0)
  }
  sign(m: M, x: number, y: number, z: number, w: number, h: number, ry = 0, rx = 0, rz = 0) {
    this.add(new T.PlaneGeometry(w, h), m, x, y, z, rx, ry, rz)
  }
  flat(m: M, x: number, z: number, w: number, d: number, r = 0, y = 0.008) {
    this.sign(m, x, y, z, w, d, r, -Math.PI / 2)
  }
  done(parent: T.Object3D) {
    const group = new T.Group()
    for (const [m, geos] of this.parts) {
      const combined = geos.length === 1 ? geos[0] : mergeGeometries(geos)
      const mesh = new T.Mesh(combined, m)
      mesh.receiveShadow = true
      mesh.castShadow = !m.transparent && !(m instanceof T.MeshBasicMaterial)
      group.add(mesh)
    }
    this.parts.clear()
    parent.add(group)
    return group
  }
}
export const PI = Math.PI
