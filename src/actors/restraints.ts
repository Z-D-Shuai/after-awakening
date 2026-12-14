import * as T from 'three'
import { Kit, label, paint, solid, type Palette, V } from '../world/craft'
import { random } from '../game/config'

export function hospitalClothing(b: Record<string, T.Bone>, m: Palette) {
  // The folded cuff covers the junction between the skin and scrub sleeve.
  const fabric = solid(0x435152, 0.82, 0.01)
  fabric.bumpMap = m.old.roughnessMap
  fabric.bumpScale = 0.009
  const seam = solid(0x263232, 0.91, 0.015)
  const sole = solid(0x1e1917, 0.87, 0.025)
  const shoe = solid(0x372b24, 0.58, 0.05)
  shoe.bumpMap = m.old.roughnessMap
  shoe.bumpScale = 0.016
  for (const suffix of ['L', 'R']) {
    const end = b['wrist' + suffix].position
    const len = end.length()
    const k = new Kit()
    const path = [
      [-0.13, 0.026],
      [-0.09, 0.043],
      [0, 0.055],
      [0.12, 0.061],
      [0.21, 0.058],
      [0.37, 0.055],
      [0.48, 0.051],
      [0.56, 0.055],
      [0.62, 0.049],
      [0.69, 0.053],
      [0.71, 0.054],
      [0.74, 0.046],
      [0.75, 0.032],
      [0.754, 0.023],
    ]
    const sleeve = new T.LatheGeometry(
      path.map(([at, r]) => new T.Vector2(r, len * at)),
      28,
    )
    const p = sleeve.attributes.position
    for (let i = 0; i < p.count; i++) {
      const fold = 1 + 0.043 * Math.sin(p.getY(i) * 130 + p.getZ(i) * 68) + 0.023 * Math.sin(p.getX(i) * 181)
      p.setXYZ(i, p.getX(i) * fold, p.getY(i), p.getZ(i) * fold)
    }
    sleeve.computeVertexNormals()
    k.add(sleeve, fabric, 0, 0, 0)
    for (const h of [0.61, 0.69])
      k.add(new T.TorusGeometry(0.052, 0.0017, 6, 32), seam, 0, h * len, 0, Math.PI / 2)
    const cuff = k.done(b['lowerarm01' + suffix])
    cuff.quaternion.setFromUnitVectors(V(0, 1, 0), end.clone().normalize())
    const boot = new Kit()
    for (const [dy, rx, ry, rz, cz, mat] of [
      [-0.031, 0.057, 0.045, 0.144, 0.066, shoe],
      [-0.044, 0.054, 0.034, 0.081, 0.149, shoe],
      [-0.065, 0.059, 0.014, 0.156, 0.074, sole],
      [0.009, 0.049, 0.057, 0.067, 0.009, shoe],
    ] as const) {
      const shape = new T.SphereGeometry(1, 22, 11)
      shape.scale(rx, ry, rz)
      boot.add(shape, mat, 0, dy, cz)
    }
    for (let j = 0; j < 3; j++)
      boot.box(seam, 0, 0.023 - 0.007 * j, 0.056 + 0.016 * j, 0.077, 0.006, 0.007, 0.04 * (j - 1))
    boot.done(b['foot' + suffix])
  }
}

export function wristTag(lower: T.Bone, wrist: T.Bone, m: Palette) {
  const canvas = paint(768, 128, (c, w, h) => {
    c.fillStyle = '#b8ab89'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#671e15'
    c.fillRect(0, 0, w, 15)
    c.fillRect(0, 121, w, 7)
    const rng = random(130)
    for (let i = 0; i < 3; i++) {
      const x = i * 256
      c.fillStyle = '#241c12'
      c.font = 'bold 38px monospace'
      c.fillText('A  /  0614', x + 10, 57)
      for (let j = 0; j < 38; j++) c.fillRect(x + 12 + j * 6, 65, 1 + Math.floor(rng() * 4), 45)
    }
    for (let i = 0; i < 4600; i++) {
      c.globalAlpha = rng() * 0.37
      c.fillStyle = i % 2 ? '#462419' : '#eee6d2'
      c.fillRect(rng() * w, rng() * h, 1 + rng() * 6, rng() * 2)
    }
  })
  const k = new Kit()
  const band = new T.MeshStandardMaterial({ map: canvas, roughness: 0.56 })
  k.rod(band, 0, 0, 0, 0.034, 0.031, 'y', 36, true)
  for (const i of [-1, 1]) k.rod(m.ink, 0, 0.0155 * i, 0, 0.0341, 0.0012, 'y', 32, true)
  k.rod(m.steel, 0.031, 0, 0, 0.005, 0.006, 'x', 14)
  const ring = k.done(lower)
  ring.position.copy(wrist.position).multiplyScalar(0.87)
  ring.quaternion.setFromUnitVectors(V(0, 1, 0), wrist.position.clone().normalize())
}

export function restraints(b: Record<string, T.Bone>, m: Palette) {
  // Leather yoke, cracked half-mask, compressed tissue and torn restraints.
  const k = new Kit(),
    face = new Kit()
  const leather = solid(0x412a1d, 0.85, 0.045)
  leather.bumpMap = m.wall.roughnessMap
  leather.bumpScale = 0.016
  const arc = (y: number, rx: number, rz: number, cz: number, dy: number) => {
    const loop = new T.CylinderGeometry(1, 1, 0.066, 40, 1, true)
    loop.scale(rx, 1, rz)
    k.add(loop, leather, 0, y, cz, 0, 0, dy)
    for (const h of [-0.033, 0.033]) {
      const edge = new T.TorusGeometry(1, 0.019, 5, 40)
      edge.rotateX(Math.PI * 0.5)
      edge.scale(rx, 0.23, rz)
      k.add(edge, m.ink, 0, y + h, cz, 0, 0, dy)
    }
  }
  arc(0.126, 0.368, 0.234, 0.034, 0.113)
  arc(-0.102, 0.241, 0.191, -0.024, -0.146)
  for (const s of [-1, 1]) {
    const x = 0.196 * s
    for (const dx of [-0.024, 0, 0.024]) {
      k.pipe(dx === 0 ? m.ink : leather, 0.017, [
        [0.123 * s + dx, -0.112, 0.123],
        [x + dx, 0.142, 0.252],
        [x * 1.18 + dx, 0.307, 0.224],
        [x * 1.25 + dx, s > 0 ? 0.521 : 0.405, 0.116],
        [x * 1.28 + dx, 0.396, -0.107],
        [0.14 * s + dx, 0.11, -0.211],
        [0.114 * s + dx, -0.13, -0.183],
      ])
    }
    for (let i = 0; i < 3; i++) k.rod(m.steel, x, 0.107 + i * 0.026, 0.274, 0.007, 0.018, 'z', 10)
  }
  k.box(m.bar, -0.022, 0.116, 0.278, 0.164, 0.087, 0.017, 0.11)
  k.sign(label('017', '', '#311f17', '#d4b881', 296, 130), -0.022, 0.116, 0.289, 0.147, 0.068, 0, 0, 0.11)
  k.ring(m.bar, 0.231, 0.26, 0.245, 0.046, 0.011)
  for (let i = 0; i < 6; i++)
    k.ring(m.rust, 0.25 + i * 0.018, 0.25 - 0.053 * i, 0.25, 0.034, 0.007, (i % 2) * 1.11)
  // A cut hose hangs down one side of the face. The other eye remains readable.
  face.pipe(m.rust, 0.012, [
    [0.114, 0.009, -0.074],
    [0.127, 0.063, 0.032],
    [0.091, 0.05, 0.135],
    [0.059, 0.028, 0.165],
    [0.038, -0.044, 0.189],
  ])
  face.pipe(m.ink, 0.014, [
    [0.09, 0.018, 0.123],
    [0.163, -0.066, 0.144],
    [0.14, -0.205, 0.074],
    [0.081, -0.263, 0.071],
  ])
  face.rod(m.steel, 0.084, -0.264, 0.069, 0.023, 0.037, 'y')
  for (let i = 0; i < 5; i++) {
    face.box(m.steel, 0.039 + i * 0.009, 0.084 - i * 0.022, 0.159 - i * 0.008, 0.038, 0.005, 0.009, -0.42)
  }
  const rng = random(47),
    bruise = solid(0x531a11, 0.42, 0.025),
    pus = solid(0x956342, 0.34, 0)
  for (let i = 0; i < 42; i++) {
    const x = rng(),
      r = 0.004 + 0.022 * rng() ** 2,
      geo = new T.IcosahedronGeometry(r, 1)
    geo.scale(1, 1.17, 0.51)
    const t = x * Math.PI * 1.28
    if (i < 11)
      face.add(geo, i % 4 ? bruise : pus, 0.058 + 0.026 * Math.cos(t), 0.047 * Math.sin(t), 0.128 + r * 0.2)
    else
      k.add(
        geo,
        i % 4 ? bruise : pus,
        0.249 + 0.061 * Math.cos(t),
        0.338 + 0.073 * Math.sin(t),
        0.225 + rng() * 0.027,
      )
  }
  k.done(b.spine02)
  face.done(b.head)
}
