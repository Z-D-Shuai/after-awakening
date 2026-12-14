import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Body } from './body'
import { Kit, V, PI, solid, basic, label, paint, type Palette } from '../world/craft'
import { clinic } from '../world/equipment'
import { bedY, bedZ, contacts, connectors, tuning } from '../game/wardPlan'
import { smooth } from '../game/config'
import type { Hospital } from '../game/hospital'
import { Lead } from './clinicalLead'

// The original asset includes a loose loop of tubing and a long strap. Keep
// the moulded cup only. The new outlet and flexible line move with the grip.
function respirator(group: T.Group, source: T.Object3D) {
  const mesh = source.getObjectByProperty('isMesh', true) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  const geom = mesh.geometry.clone(),
    pos = geom.attributes.position,
    index = geom.index!
  const faces: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    if (tri.every((j) => Math.abs(pos.getX(j)) < 0.36 && pos.getY(j) > -0.108 && pos.getZ(j) > 0.018))
      faces.push(...tri)
  }
  geom.setIndex(faces)
  const shell = mesh.material.clone()
  shell.transparent = true
  shell.depthWrite = false
  shell.opacity = 0.68
  shell.roughness = 0.19
  shell.metalness = 0.06
  shell.side = T.DoubleSide
  shell.color.setRGB(0.12, 0.44, 0.4)
  const cup = new T.Mesh(geom, shell)
  cup.scale.set(0.153, 0.145, 0.15)
  cup.rotation.set(-PI / 2, PI, 0, 'YXZ')
  cup.position.set(0, -0.024, -0.061)
  group.add(cup)
  return shell
}

// The first person model ends at the neck. Fold the isolation gown back
// over the cut edge in the supine pose; leave the wrists and all leads clear.
function gown(m: Palette) {
  const fabric = solid(0x364a4b, 0.96, 0)
  fabric.map = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#e2e4d8'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#adc4ba'
    for (let i = 0; i < w; i += 4) {
      c.fillRect(i, 0, 1, h)
      c.fillRect(0, i, w, 1)
    }
    c.fillStyle = '#829f97'
    for (let j = 0; j < 11; j++)
      for (let i = 0; i < 9; i++) {
        const x = 16 + 56 * i + 22 * (j % 2),
          y = 15 + 47 * j
        c.fillRect(x, y - 3, 2, 8)
        c.fillRect(x - 3, y, 8, 2)
      }
  })
  fabric.bumpMap = fabric.map
  fabric.bumpScale = 0.00032
  const cloth = new T.PlaneGeometry(0.56, 0.66, 76, 72),
    p = cloth.attributes.position
  const k = new Kit()
  function section(x: number, z: number) {
    const q = Math.abs(x),
      u = Math.max(0, Math.min(1, (z - 17.31) / 0.66))
    const top = 1.172 + 0.07 * smooth(u / 0.49) - 0.036 * smooth((u - 0.62) / 0.4)
    const fold =
      0.009 * Math.sin(79 * x + 8 * u + Math.sin(z * 33)) +
      0.005 * Math.sin(133 * x + 5 * u) +
      0.003 * Math.sin(x * 220 - z * 35)
    return top - 0.212 * smooth((q - 0.105) / 0.167) - 0.035 * (1 - smooth(u / 0.13)) + fold
  }
  for (let i = 0; i < p.count; i++) {
    const z = 17.64 - p.getY(i),
      x = p.getX(i) * (0.777 + 0.216 * smooth((z - 17.345) / 0.189))
    p.setXYZ(i, x, section(x, z), z)
  }
  cloth.computeVertexNormals()
  k.add(cloth, fabric, 0, 0, 0)
  for (const s of [-1, 1]) {
    const edge = Array.from({ length: 30 }, (_, j) => {
      const x = s * (0.002 + j * 0.005),
        z = 17.514 + j * 0.011
      return [x, section(x, z) + 0.003, z]
    })
    k.pipe(fabric, 0.006, edge, 36)
    k.pipe(
      solid(0x748883, 0.8),
      0.0011,
      edge.map(([x, y, z]) => [x, y + 0.0064, z]),
      36,
    )
  }
  return k
}
export class Bedside {
  node = new T.Group()
  parts: T.Group[] = []
  leads: Lead[] = []
  lights: T.MeshBasicMaterial[] = []
  indicators: T.Sprite[] = []
  collar: T.Group
  cup: T.MeshStandardMaterial
  buckle: T.Group
  constructor(scene: T.Scene, m: Palette, props: T.Object3D[]) {
    scene.add(this.node)
    this.collar = gown(m).done(this.node)
    const web = solid(0x4e3c2e, 0.93, 0.01),
      linen = solid(0xb1b191, 0.9, 0),
      steel = solid(0x98a59c, 0.3, 0.53)
    web.bumpMap = linen.bumpMap = m.old.roughnessMap
    web.bumpScale = 0.015
    linen.bumpScale = 0.032
    const rubber = solid(0x253436, 0.7, 0.03),
      mint = solid(0x47736d, 0.32, 0.04),
      plastic = solid(0xd9d4b8, 0.36, 0.03)
    const pad = new Kit()
    pad.add(new T.SphereGeometry(1, 40, 24).scale(0.427, 0.088, 0.229), linen, 0, 0.988, 17.822)
    for (const s of [-1, 1]) {
      pad.pipe(
        m.tray,
        0.016,
        [
          [0.536 * s, 0.91, 16.77],
          [0.536 * s, 1.16, 16.81],
          [0.536 * s, 1.21, 16.91],
          [0.536 * s, 1.21, 17.62],
          [0.536 * s, 1.16, 17.75],
          [0.536 * s, 0.91, 17.8],
        ],
        32,
      )
      for (let j = 0; j < 5; j++) pad.rod(m.bar, 0.536 * s, 1.051, 16.96 + 0.144 * j, 0.008, 0.307)
    }
    pad.done(this.node)
    const latch = new Kit()
    for (const s of [-1, 1]) {
      for (const z of [-0.033, 0.033]) latch.rod(steel, s * 0.008, 0.022, z, 0.005, 0.109, 'x')
      latch.rod(steel, s * 0.05, 0.022, 0, 0.005, 0.065, 'z')
    }
    latch.add(new RoundedBoxGeometry(0.076, 0.018, 0.055, 3, 0.006), rubber, 0, 0.019, 0)
    latch.add(new RoundedBoxGeometry(0.049, 0.008, 0.034, 3, 0.004), m.rust, 0, 0.031, 0)
    latch.flat(label('017', '', '#664632', '#eee4c5', 200, 86), 0, 0, 0.042, 0.025, 0, 0.036)
    this.buckle = latch.done(this.node)
    contacts.forEach((p, i) => {
      const k = new Kit(),
        side = p.x < 0 ? -1 : 1,
        light = basic(0xc89050)
      this.lights.push(light)
      if (i === 5) {
        const rubberSeal = solid(0x71998a, 0.27, 0.05)
        const edge = new T.TorusGeometry(0.049, 0.0038, 10, 48).scale(1, 1.15, 1)
        const a = edge.attributes.position
        for (let n = 0; n < a.count; n++) a.setX(n, a.getX(n) * (1 + a.getY(n) * 3.9))
        edge.computeVertexNormals()
        k.add(edge, rubberSeal, 0, 0.005, 0.001, -PI / 2)
        for (const s of [-1, 1]) {
          k.add(new RoundedBoxGeometry(0.023, 0.006, 0.021, 2, 0.002), mint, 0.049 * s, 0.01, -0.006)
          k.rod(steel, 0.041 * s, 0.017, -0.014, 0.008, 0.004, 'y', 24)
          for (let j = 0; j < 5; j++)
            k.rod(
              rubber,
              0.041 * s + 0.004 * Math.cos(j * 1.256),
              0.019,
              -0.014 + 0.004 * Math.sin(j * 1.256),
              0.0014,
              0.002,
            )
        }
        k.rod(mint, 0, 0.044, -0.044, 0.016, 0.038, 'y', 32)
        for (const y of [0.032, 0.039, 0.061]) k.rod(plastic, 0, y, -0.044, 0.017, 0.003, 'y', 32)
        k.rod(mint, 0, 0.06, -0.06, 0.014, 0.036, 'z', 28)
        k.rod(light, 0, 0.076, -0.057, 0.005, 0.002)
      } else if (i === 6) {
        const strap = new T.PlaneGeometry(1, 0.083, 64, 2)
        const a = strap.attributes.position
        for (let j = 0; j < a.count; j++) {
          const x = a.getX(j)
          a.setXYZ(
            j,
            x,
            0.011 -
              0.083 * smooth((Math.abs(x) - 0.077) / 0.155) +
              0.013 * smooth((Math.abs(x) - 0.22) / 0.09) -
              0.114 * smooth((Math.abs(x) - 0.34) / 0.145),
            -a.getY(j),
          )
        }
        strap.computeVertexNormals()
        k.add(strap, web, 0.024, 0, 0)
        for (const s of [-1, 1]) {
          const seam = Array.from({ length: 65 }, (_, j) => [
            a.getX(j) + 0.024,
            a.getY(j) + 0.0008,
            s * 0.035,
          ])
          k.pipe(linen, 0.00075, seam, 64)
          k.rod(m.bar, s * 0.48 + 0.024, -0.183, 0, 0.012, 0.1, 'z')
        }
        k.rod(light, 0.046, 0.029, 0, 0.003, 0.005)
      } else if (i === 2 || i === 3) {
        const patch = new RoundedBoxGeometry(0.069, 0.005, 0.062, 4, 0.002)
        k.add(patch, linen, 0, 0.001, 0, 0, i === 2 ? 0.32 : -0.45)
        k.rod(plastic, 0, 0.006, 0, 0.024, 0.008, 'y', 36)
        k.rod(steel, 0, 0.012, 0, 0.016, 0.006, 'y', 32)
        k.rod(i === 2 ? mint : rubber, 0, 0.019, 0, 0.012, 0.012, 'y', 28)
        k.add(new RoundedBoxGeometry(0.026, 0.01, 0.014, 2, 0.003), rubber, side * 0.014, 0.019, 0)
        k.rod(light, 0, 0.026, 0, 0.003, 0.001)
      } else if (i === 4) {
        for (const y of [-0.013, 0.01])
          k.add(new RoundedBoxGeometry(0.027, 0.015, 0.054, 4, 0.006), plastic, 0, y, 0)
        k.rod(mint, 0, 0, 0.013, 0.008, 0.029, 'x', 20)
        k.rod(light, 0, 0.018, -0.011, 0.003, 0.001)
      } else {
        const w = i === 7 ? 0.084 : 0.058
        if (i === 7) k.rod(m.bar, 0, -0.105, 0, 0.017, 0.19)
        else {
          const cuff = new T.CylinderGeometry(0.059, 0.059, 0.074, 32, 1, true)
          k.add(cuff, web, 0, -0.056, 0, PI / 2)
        }
        k.add(new RoundedBoxGeometry(w, 0.016, 0.064, 4, 0.005), i === 7 ? m.rust : linen, 0, 0, 0)
        k.add(new RoundedBoxGeometry(w * 0.74, 0.022, 0.043, 4, 0.005), i === 7 ? steel : mint, 0, 0.015, 0)
        k.add(new RoundedBoxGeometry(w * 0.46, 0.005, 0.029, 2, 0.002), rubber, 0, 0.027, 0)
        k.flat(
          label(['L', 'R', '', '', '', '', '', '17'][i], '', '', '#efebc1', 128, 96),
          0,
          0.005,
          0.019,
          0.014,
          0,
          0.03,
        )
        for (const s of [-1, 1]) k.rod(steel, s * w * 0.411, 0.009, 0, 0.003, 0.007)
        k.box(light, 0, 0.03, -0.008, 0.016, 0.003, 0.005)
      }
      const piece = k.done(this.node)
      this.parts.push(piece)
      const marker = new T.Sprite(
        new T.SpriteMaterial({
          map: m.halo,
          depthWrite: false,
          blending: T.AdditiveBlending,
          color: 0xff9b41,
        }),
      )
      const indicator = connectors[i].light
      marker.position.set(indicator.x - p.x, indicator.y - p.y, indicator.z - p.z)
      piece.add(marker)
      this.indicators.push(marker)
      if (i < 6) {
        const dest = V(
          (i === 5 ? 0.791 : 1.172) * side,
          i === 5 ? 1.38 : 1.53 + 0.025 * (i % 3),
          i === 5 ? 17.28 : 16.88,
        )
        const lead = new Lead(
          i === 5,
          side,
          [0x495f55, 0x582c27, 0xcebea2, 0x363932, 0x63675f, 0x85a899][i],
          dest,
        )
        this.leads.push(lead)
        this.node.add(lead.mesh)
      }
    })
    this.cup = respirator(this.parts[5], props[clinic.mask])
  }
  update(b: Body, g: Hospital, onBed: boolean) {
    const { active, age: t } = g,
      mask = g.data.removed,
      f = g.pull / tuning.pull
    this.collar.visible = onBed
    const breath = 0.004 * Math.sin(t * 2.76) * (g.settings.noFlash ? 0.38 : 1)
    this.collar.position.y = breath
    const move = smooth(f / 0.39) * (1 - smooth((f - 0.68) / 0.32))
    const pull = smooth((f - 0.39) / 0.25)
    const anchor = contacts[active]
    if (onBed) {
      b.node.position.set(0, bedY + breath, bedZ)
      b.node.rotation.set(-PI / 2, PI, 0, 'YXZ')
      b.pose(t, { curl: 0.08 })
      for (const [i, s] of [-1, 1].entries()) {
        const rest = V(s * 0.292, 0.98, 0.116)
        let grip = 0
        if (anchor && i === (active === 7 || anchor.x < 0 ? 0 : 1)) {
          const target = V(
            -anchor.x + s * (active === 5 ? 0.138 : 0.055),
            anchor.z - bedZ + (active === 5 ? 0.013 : 0.108),
            anchor.y - bedY + 0.055 + pull * (active === 5 ? 0.041 : 0.097),
          )
          rest.lerp(target, move)
          grip = move
        }
        b.hand(
          i,
          rest,
          V(-s * (active === 5 ? 0.72 : 0.12), -1, -0.12 - 0.39 * grip),
          V(-s, 0.06, 0.42),
          0.084 + grip * 0.48,
        )
      }
    }
    const belt = contacts[6]
    this.buckle.position.set(belt.x, belt.y + 0.034 + breath + (active === 6 ? 0.045 * pull : 0), belt.z)
    this.buckle.visible = !(mask & 64)
    this.cup.opacity = 0.49 + breath * 25
    this.parts.forEach((piece, i) => {
      const p = contacts[i],
        s = p.x < 0 ? -1 : 1
      const lifted = i === active ? pull : 0,
        fall = mask & (1 << i) ? 1 : i === active ? smooth((f - 0.61) / 0.39) : 0
      const landing = V(
        (0.404 + 0.012 * (i % 3)) * s,
        0.954 + (i === 5 ? 0.048 : 0.01),
        16.63 + (i % 3) * 0.37 + (s > 0 ? 0.14 : 0),
      )
      piece.position.set(
        p.x + lifted * 0.022 * s,
        p.y + breath + lifted * (i === 5 ? 0.041 : 0.105),
        p.z - lifted * (i === 5 ? 0.04 : 0.003),
      )
      piece.position.lerp(landing, fall)
      piece.rotation.set(
        fall * 0.21,
        fall * s * (0.45 + i * 0.24),
        s * (lifted * 0.34 * (1 - fall) + 0.32 * fall),
      )
      piece.visible = i < 6 || fall < 1
      if (i < 6) {
        const end = V(0, i === 5 ? 0.06 : 0.022, i === 5 ? -0.079 : 0)
          .applyQuaternion(piece.quaternion)
          .add(piece.position)
        this.leads[i].bend(end, fall)
      }
      const j = g.current === i
      const mark = this.indicators[i]
      mark.visible = onBed && fall === 0
      mark.scale.setScalar(j ? 0.061 : 0.029)
      mark.material.opacity = j ? 0.8 : g.settings.noFlash ? 0.38 : 0.42 + 0.18 * Math.sin(t * 3 + i)
      this.lights[i].color.setRGB(j ? 3.8 : 1.65, j ? 1.19 : 0.34, j ? 0.32 : 0.06)
    })
  }
}
