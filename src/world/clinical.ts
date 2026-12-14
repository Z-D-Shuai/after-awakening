import * as T from 'three'
import { Kit, basic, paint, PI, solid, type Palette } from './craft'
import { random } from '../game/config'

// The trace has a physical source in the scene. Only redraw when visible.
// One canvas per active display, no dynamic texture allocations in the loop.
export class Trace {
  mat = basic(0xffffff)
  private stamp = -1
  private ctx: CanvasRenderingContext2D
  constructor(public bed: string) {
    const map = (this.mat.map = paint(512, 316, () => {}))
    this.ctx = map.image.getContext('2d')!
    map.generateMipmaps = false
    map.minFilter = T.LinearFilter
    this.mat.toneMapped = false
    this.draw(0, 0, 0)
  }
  draw(t: number, mask: number, last: number, echo = false) {
    const stamp = Math.floor(t * 14) * 512 + mask + Number(echo) * 256
    if (stamp === this.stamp) return
    this.stamp = stamp
    const c = this.ctx
    c.fillStyle = '#041216'
    c.fillRect(0, 0, 512, 316)
    c.fillStyle = '#0d282b'
    for (let x = 12; x < 370; x += 16) c.fillRect(x, 38, 1, 264)
    for (let y = 38; y < 312; y += 16) c.fillRect(12, y, 355, 1)
    c.fillStyle = '#bfd5cf'
    c.font = 'bold 20px monospace'
    c.fillText('OBS / ' + this.bed, 16, 26)
    c.fillStyle = mask ? '#ffc872' : '#87ead9'
    c.fillText(mask ? 'LEAD OFF' : 'MONITOR', 188, 26)
    c.fillText('03:47', 414, 26)
    for (let i = 0; i < 3; i++) {
      const y = 86 + i * 89
      const active = echo ? i !== 1 : !(mask & [15, 16, 32][i])
      const dye = active ? ['#7ef692', '#66d5f7', '#fac272'][i] : '#967650'
      c.fillStyle = c.strokeStyle = dye
      c.font = 'bold 17px monospace'
      c.fillText(echo && i === 2 ? 'ECG II' : ['ECG I', 'SpO2', 'RESP'][i], 381, y - 25)
      c.font = 'bold 49px monospace'
      c.fillText(active ? String([52 + Math.round(Math.sin(t)), 93, echo ? 78 : 16][i]) : '--', 381, y + 21)
      c.beginPath()
      for (let x = 15; x < 365; x++) {
        const z = ((t - last + (365 - x) / 76) * (echo && i === 2 ? 1.5 : 1)) % 1.15
        const bell = (v: number, w: number) => Math.exp(-((z - v) ** 2) / w)
        const pulse =
          bell(0.038, 0.00044) * 33 -
          bell(0.104, 0.00045) * 10 +
          bell(0.25, 0.008) * 7 +
          bell(0.992, 0.002) * 3
        const value = active
          ? i === 0 || echo
            ? pulse
            : i === 1
              ? bell(0.28, 0.019) * 29 + bell(0.54, 0.009) * 7 - 10
              : Math.sin(t * 1.66 - x * 0.029) * 14
          : 0
        c.lineTo(x, y - value)
      }
      c.lineWidth = 2.6
      c.stroke()
    }
    this.mat.map!.needsUpdate = true
  }
}

export function curtain(
  parent: T.Object3D,
  m: Palette,
  width: number,
  height: number,
  dye: number,
  seed: number,
) {
  const rng = random(seed)
  const mat = solid(dye, 0.94, 0.015)
  mat.side = T.DoubleSide
  mat.bumpMap = m.old.roughnessMap
  mat.bumpScale = 0.027
  mat.map = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#c8c5b5'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 512; i++) {
      c.fillStyle = 'rgba(25,30,26,' + 0.086 * rng() + ')'
      c.fillRect(i, 0, 1, h)
      c.fillRect(0, i, w, 1)
    }
    for (const y of [8, 13, 64, 74, 465, 470, 498, 505]) {
      c.fillStyle = '#586562'
      c.fillRect(0, y, w, y === 64 ? 9 : 2)
    }
    for (let i = 0; i < 64; i++) {
      const x = rng() * w,
        y = 470 + rng() * 60,
        len = 10 + 100 * rng()
      const g = c.createLinearGradient(x, y - len, x, y)
      g.addColorStop(0, 'rgba(70,45,20,0)')
      g.addColorStop(1, 'rgba(70,45,20,.27)')
      c.fillStyle = g
      c.fillRect(x, y - len, 2 + rng() * 10, len)
    }
  })
  const k = new Kit(),
    geo = new T.PlaneGeometry(width, height, 128, 26),
    p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i) - height * 0.5,
      u = x / width + 0.5,
      a = u * PI * 22
    const wave =
      Math.sin(a + 0.54 * Math.sin(14 * u) + 0.28 * y) * 0.069 +
      0.018 * Math.sin(2 * a + y) +
      0.023 * Math.cos(x * 11)
    p.setXYZ(i, x + 0.014 * y * Math.sin(5 * u), y + 0.012 * Math.cos(a) + 0.022 * Math.sin(u * 15), wave)
  }
  geo.computeVertexNormals()
  k.add(geo, mat, 0, 0, 0)
  for (let j = 0; j < 11; j++) {
    const x = width * ((j + 0.25) / 11 - 0.5)
    k.ring(m.steel, x, 0.109, 0, 0.038, 0.005, PI / 2)
    k.rod(m.tray, x, 0.043, 0.023, 0.005, 0.16)
  }
  return k.done(parent)
}
