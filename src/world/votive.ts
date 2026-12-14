import * as T from 'three'
import { Kit, PI, paint, label, solid, type Palette } from './craft'
import { lamp, glassH, glassY, panes, piers, pierX, ringCenter } from '../game/mirrorPlan'
import { random } from '../game/config'

const gilt = solid(0xb88a4c, 0.46, 0.51)
const soot = solid(0x261e1a, 0.75, 0.24)
const wax = solid(0xe6c69d, 0.75, 0.02)

function letters(text: string, size = 1) {
  return new T.MeshBasicMaterial({
    map: paint(1024, 168, (ctx, w, h) => {
      const rng = random(11875)
      ctx.font = 'bold ' + size * 104 + 'px STXingkai,KaiTi,serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#e1c194'
      ctx.translate(w / 2, h * 0.75)
      ctx.rotate(-0.022)
      ctx.fillText(text, 0, 0, w * 0.94)
      ctx.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 8000; i++) {
        ctx.globalAlpha = rng()
        ctx.fillRect(rng() * w - w / 2, rng() * h - h * 0.75, 1 + rng() * 4, rng() * 10)
      }
    }),
    transparent: true,
    opacity: 0.81,
    depthWrite: false,
  })
}
function patina(seed: number) {
  return new T.MeshBasicMaterial({
    map: paint(512, 860, (ctx, w, h) => {
      const r = random(seed + 105)
      for (let j = 0; j < 12000; j++) {
        const x = r() * w,
          y = r() * h,
          edge = Math.min(x, w - x, y, h - y)
        ctx.fillStyle = r() < 0.46 ? '#99865f' : '#241913'
        ctx.globalAlpha = r() * (edge < 17 ? 0.73 : edge < 40 ? 0.3 : 0.093)
        ctx.fillRect(x, y, r() * 4 + 1, r() * (edge < 40 ? 16 : 4))
      }
      for (let i = 0; i < 97; i++) {
        ctx.fillStyle = '#ada187'
        ctx.globalAlpha = r() * 0.16
        ctx.fillRect(w * r(), i % 2 ? 0 : h * r(), 1 + r() * 1.5, r() * 270)
      }
      function split(x: number, y: number, dir: number, n: number) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        for (let j = 0; j < n; j++) {
          x += Math.sin(dir) * 14 + r() * 9 - 4.5
          y += Math.cos(dir) * 15 + r() * 11 - 5.5
          ctx.lineTo(x, y)
        }
        ctx.globalAlpha = 0.53
        ctx.strokeStyle = '#ced4bf'
        ctx.stroke()
        if (n > 3) {
          split(x, y, dir - 0.34, n - 2)
          split(x, y, dir + 1.3, n - 3)
        }
      }
      split(0, h * 0.2, 0.78, 6)
      split(w, h * 0.82, -1.83, seed === 1 ? 10 : 6)
    }),
    transparent: true,
    depthWrite: false,
  })
}

export class Votives {
  flames: T.Mesh[] = []
  lines = [0, 1].map(() => new T.MeshBasicMaterial({ color: 0x63452e }))
  sideLights: T.PointLight[] = []
  glows: T.Sprite[] = []
  lights: T.PointLight[] = []
  flame = new T.MeshBasicMaterial({ color: new T.Color(4, 2.3, 0.8) })
  ember = new T.SphereGeometry(1, 9, 8)
  constructor(scene: T.Scene, m: Palette) {
    const k = new Kit(),
      rng = random(8463)
    const flamePos = this.ember.attributes.position
    for (let i = 0; i < flamePos.count; i++) {
      const y = flamePos.getY(i)
      flamePos.setXYZ(i, flamePos.getX(i) * (1 - y * 0.59), y, flamePos.getZ(i) * (1 - y * 0.59))
    }
    const wick = (x: number, y: number, z: number, h: number, r = 0.044) => {
      k.rod(soot, x, y + 0.013, z, r * 1.58, 0.026)
      k.rod(wax, x, y + h / 2, z, r, h)
      k.rod(soot, x, y + h, z, 0.005, 0.042)
      for (let j = 0; j < 5; j++) {
        const a = rng() * PI * 2,
          len = rng() * h * 0.66
        k.rod(wax, x + r * Math.cos(a), y + h - len / 2, z + r * Math.sin(a), r * 0.12, len, 'y', 5)
      }
      const fire = new T.Mesh(this.ember, this.flame)
      fire.position.set(x, y + h + 0.051, z)
      scene.add(fire)
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map: m.halo,
          color: 0xff9b39,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      glow.position.copy(fire.position)
      glow.scale.setScalar(0.54)
      scene.add(glow)
      this.flames.push(fire)
      this.glows.push(glow)
    }
    const cluster = (x: number, y: number, z: number, acrossX: boolean, num: number, brightness: number) => {
      for (let i = 0; i < num; i++) {
        const a = (i - (num - 1) * 0.5) * 0.125,
          d = (rng() - 0.5) * 0.135
        wick(x + (acrossX ? a : d), y, z + (acrossX ? d : a), 0.104 + rng() * 0.252, 0.031 + rng() * 0.023)
      }
      const light = new T.PointLight(0xff9d53, brightness, 4.5, 1.87)
      light.position.set(x, y + 0.49, z)
      light.userData.energy = brightness
      this.lights.push(light)
      scene.add(light)
    }
    // Suspended ring of tapers. Its optical centre is shared with the shadow calculation.
    const { x, y, z } = lamp
    for (const r of [0.38, 0.45]) k.ring(gilt, x, y - 0.37, z, r, 0.024, 0, PI / 2)
    for (let i = 0; i < 11; i++) {
      const a = (2 * PI * i) / 11,
        u = x + 0.405 * Math.cos(a),
        v = z + 0.405 * Math.sin(a)
      if (i % 4 === 0) {
        k.pipe(m.iron, 0.012, [
          [u, y - 0.38, v],
          [x, 4.2, z],
          [x, 5, z],
        ])
        for (let j = 0; j < 13; j++) {
          const f = j / 13
          k.ring(
            m.steel,
            u + (x - u) * f,
            y - 0.37 + (4.57 - y) * f,
            v + (z - v) * f,
            0.044,
            0.007,
            (j % 2) * PI * 0.5,
          )
        }
      }
      k.rod(gilt, u, y - 0.36, v, 0.083, 0.046)
      wick(u, y - 0.33, v, 0.207 + rng() * 0.133)
    }
    // The columns frame the two side aisles. Keep the crossing clear between them.
    for (const [i, s] of [-1, 1].entries()) {
      const side = this.lines[i]
      for (const z of piers) {
        const x = pierX * s
        k.rod(m.block, x, 2.05, z, 0.363, 4.1, 'y', 16)
        for (let j = 0; j < 12; j++) {
          const a = (j * PI) / 6
          k.rod(m.old, x + 0.356 * Math.sin(a), 1.94, z + 0.356 * Math.cos(a), 0.033, 3.17, 'y', 7)
        }
        for (const h of [0.13, 0.34, 3.43, 3.72, 3.92]) {
          k.box(m.bar, x, h, z, 0.957, 0.183, 0.957)
          k.rod(gilt, x, h + 0.105, z, 0.461, 0.042, 'y', 16)
        }
        for (const dir of [-1, 1]) {
          const arch = [
            [x, 3.5, z],
            [x + dir * 0.69, 4.22, z],
            [x + dir * 1.94, 4.66, z],
            [x + dir * 3.42, 4.83, z],
            [x + dir * (s === dir ? 4.32 : pierX), 4.91, z],
          ] as [number, number, number][]
          k.pipe(m.block, 0.21, arch)
          k.pipe(
            gilt,
            0.026,
            arch.map(([a, b, c]) => [a, b - 0.21, c] as [number, number, number]),
          )
        }
        for (const offset of [-0.52, 0.52]) {
          k.box(m.iron, x, 2.19, z + offset, 0.31, 0.09, 0.26)
          wick(x, 2.24, z + offset, 0.28)
        }
        k.box(m.bar, s * 8.89, 2.46, z, 0.28, 4.92, 0.6)
      }
      for (const h of [0.145, 0.32, 3.78, 3.94]) k.box(m.bar, 8.93 * s, h, 10.5, 0.16, 0.086, 21)
      for (const z of [0.09, 20.91]) {
        k.box(m.bar, s * 4.5, 0.11, z, 9, 0.22, 0.16)
        k.box(m.iron, s * 4.5, 4.35, z, 9, 0.21, 0.14)
      }
      for (let n = 0; n < 36; n++) {
        const z = rng() * 20 + 0.5
        k.flat(m.grime, s * (2 + rng() * 6), z, 0.7 + rng(), 0.7 + rng(), rng() * 4)
        k.sign(m.grime, 8.99 * s, 0.7 + rng() * 3, z, 1.4, 2 + rng(), (-s * PI) / 2)
      }
      for (const z of [8.83, 14.17]) {
        k.box(m.old, 8.64 * s, 0.45, z, 0.51, 0.9, 0.86)
        k.box(gilt, 8.64 * s, 0.92, z, 0.55, 0.065, 0.91)
        for (let j = -2; j <= 2; j++) wick(8.64 * s, 0.96, z + j * 0.141, 0.084 + rng() * 0.32)
      }
      const light = new T.PointLight(i ? 0xfbb068 : 0x8bd5ef, 15, 8, 1.68)
      this.sideLights.push(light)
      light.position.set(7.3 * s, 3.21, 11.5)
      scene.add(light)
      k.sign(
        letters(i ? '让光照出第二道影子' : '额头的白印会骗你'),
        s * 8.979,
        2.31,
        15.09,
        2.5,
        0.45,
        (-s * PI) / 2,
      )
      // The inlaid filaments run from each looking glass to one half of the brass circle.
      for (const z of [11.18, 11.82]) k.box(gilt, s * 4.2, 0.008, z, 8.4, 0.009, 0.039)
      k.box(side, 4.68 * s, 0.011, 11.5, 7.46, 0.01, 0.043)
      k.box(side, 0.96 * s, 0.012, 7.46, 0.034, 0.012, 8.12)
      k.add(new T.TorusGeometry(1.17, 0.022, 6, 64, PI), side, 0, 0.02, ringCenter.z, PI / 2, 0, (-s * PI) / 2)
      for (let j = 0; j < 6; j++) {
        const x = s * (1.82 + j)
        k.box(side, x, 0.016, 11.5, 0.193, 0.013, 0.193, 0, PI / 4)
      }
      const z = 20.86
      k.box(m.door, s * 1.21, 1.95, z, 2.39, 3.9, 0.2)
      for (const dx of [0.09, 2.43]) k.box(m.iron, s * dx, 2, 20.68, 0.12, 4, 0.19)
      for (const h of [0.53, 2.33, 3.76]) k.box(m.rust, s * 1.21, h, 20.63, 2.41, 0.126, 0.12, s * 0.07)
      k.box(m.old, s * 2.95, 0.38, 20.58, 0.92, 0.76, 0.48)
      cluster(s * 2.95, 0.76, 20.58, true, 5, 4)
    }
    k.sign(letters('醒来的有几个人？'), 0, 1.8, 20.52, 3.22, 0.57, PI)
    k.sign(letters('Ⅱ　←　照见自己　→　Ⅲ'), 0, 3.48, 11.63, 4.22, 0.65)
    k.box(soot, 0, 3.51, 11.5, 4.68, 0.84, 0.21)
    for (const s of [-1, 1]) {
      k.rod(gilt, s * 1.94, 4.43, 11.5, 0.023, 1.14)
      k.box(gilt, 0, 3.51 + s * 0.4, 11.611, 4.66, 0.022, 0.025)
      k.box(m.old, s < 0 ? -2.52 : 6.02, 0.38, 0.41, 0.91, 0.76, 0.46)
      cluster(s < 0 ? -2.52 : 6.02, 0.76, 0.41, true, 6, 3.12)
    }
    // Every frame shares a common double lip, but the three crowns are different.
    for (const [id, p] of panes.entries()) {
      const f = new Kit(),
        w = p.half,
        h = glassH * 0.5
      for (const s of [-1, 1]) {
        for (const [a, b, d] of [
          [0.005, 0.017, 0.058],
          [0.076, 0.024, 0.056],
          [0.114, 0.009, 0.026],
        ]) {
          f.box(gilt, (w + a) * s, glassY, d, b, glassH + 0.21, 0.023)
          f.box(gilt, 0, glassY + (h + a) * s, d, 2 * w + 2 * a, b, 0.023)
        }
        for (let i = 0; i <= 21; i++) {
          if (id === 1 && s > 0 && i > 8 && i < 14) continue
          f.box(gilt, (w + 0.041) * s, 0.29 + i * 0.159, 0.061, 0.034, 0.034, 0.026, 0.785)
        }
        f.pipe(gilt, 0.016, [
          [s * (w + 0.108), 3.37, 0.025],
          [s * (w + 0.18), 3.6, 0.064],
          [s * (w + 0.084), 3.85, 0.036],
          [s * 0.47, 3.86, 0.09],
          [s * 0.21, 4.08, 0.062],
          [0, 4.18, 0.073],
        ])
        for (let j = 0; j < 7; j++) {
          const r = 0.021 + j * 0.006
          f.ring(gilt, s * (0.32 + j * 0.061), 3.928 - j * 0.026, 0.061, r, 0.008)
        }
        f.box(m.bar, s * (w + 0.035), 0.17, -0.051, 0.23, 0.34, 0.25)
      }
      for (const r of [0.159, 0.198]) f.ring(gilt, 0, 3.951, 0.076, r, 0.012)
      for (let i = 0; i <= 12; i++) {
        const a = (i * PI) / 12
        f.box(
          gilt,
          0.238 * Math.cos(a),
          3.951 + 0.238 * Math.sin(a),
          0.064,
          i % 2 ? 0.067 : 0.129,
          0.012,
          0.013,
          a,
        )
      }
      f.sign(label(['I', 'II', 'III'][id], '', '', '#ead196', 256, 256), 0, 3.948, 0.1, 0.247, 0.247)
      f.sign(patina(id), 0, glassY, 0.006, w * 2, glassH)
      const frame = f.done(scene)
      frame.position.set(p.x, 0, p.z)
      frame.rotation.y = p.yaw
    }
    k.sign(letters('镜子会说谎'), -3.76, 2.26, 0.014, 2.67, 0.52)
    k.sign(letters('别回头'), -3.53, 1.71, 0.016, 1.75, 0.39)
    k.sign(letters('镜与影，须一同看见'), 3.86, 3.13, 0.012, 3.51, 0.56)
    for (const s of [-1, 1]) {
      k.box(soot, s * 1.57, 0.002, 10.45, 0.08, 0.004, 20.9)
      k.box(gilt, s * 1.57, 0.005, 10.45, 0.014, 0.004, 20.9)
      for (let i = 1; i < 21; i++) k.box(gilt, s * 1.57, 0.005, i, 0.134, 0.006, 0.134, 0, 0.785)
    }
    for (const r of [1.12, 1.18, 1.34])
      k.add(new T.TorusGeometry(r, 0.009, 5, 88), gilt, 0, 0.005, ringCenter.z, PI / 2)
    for (let i = 0; i < 48; i++) {
      const a = (i * PI) / 24
      k.box(
        gilt,
        Math.sin(a) * 1.26,
        0.006,
        ringCenter.z + Math.cos(a) * 1.26,
        0.014,
        0.008,
        i % 4 ? 0.052 : 0.14,
        0,
        a,
      )
    }
    for (let i = 0; i < 53; i++) {
      k.flat(m.grime, rng() * 8 - 4, rng() * 10, 0.27 + rng() * 1.8, rng() * 2, rng() * 6)
    }
    for (let i = 0; i < 5; i++) {
      k.flat(m.grime, i % 2 ? 0.11 : -0.14, 2.06 + i * 0.49, 0.164, 0.32, (i % 2 ? 1 : -1) * 0.13, 0.009)
    }
    k.done(scene).traverse((o) => (o.castShadow = false))
  }
  update(t: number, level: number, steady: boolean, lights: number) {
    this.lines.forEach((mat, i) => {
      const active = (lights & (i + 1)) !== 0
      mat.color.set(active ? 0xffc961 : 0x806040).multiplyScalar(active ? 2.1 : 1)
      this.sideLights[i].intensity = (active ? 26 : 15) * level
    })
    const sway = steady ? 0 : 0.06 * Math.sin(t * 8) + 0.045 * Math.sin(t * 17.76)
    this.flame.color.setRGB(4 * level, 2.3 * level, 0.81 * level)
    this.lights.forEach((l, i) => (l.intensity = l.userData.energy * level * (1 + sway * Math.sin(i + 1))))
    this.flames.forEach((f, i) => {
      f.scale.set(0.015, (0.048 + 0.007 * Math.sin(6 * t + i)) * (1 + sway), 0.015)
      f.rotation.z = 0.13 * Math.sin(i + t * 4.42)
      this.glows[i].material.opacity = (0.44 + sway) * level
    })
  }
}
