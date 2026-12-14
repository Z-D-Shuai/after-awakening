import { mobile } from '../game/profile'
import { clamp, random } from '../game/config'

// Coordinates in the original painting. The light and reflections stay
// registered with the objects even where narrow windows crop the painting.
const width = 1672,
  height = 941
const candles = mobile ? [[1437, 235]] : [
  [1592, 515], [1531, 577], [1644, 586], [1465, 719], [1423, 760],
]
// Bed rail, infusion bag and the red light in the corridor painting.
const clues = mobile ? [
  [234, 430, 118, 166],
  [362, 259, 58, 102],
  [1437, 235, 100, 125],
] : [
  [615, 277, 101, 166], [887, 615, 139, 208], [1544, 332, 111, 194],
]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export class Lamplight {
  private ctx: CanvasRenderingContext2D | null
  private last = 0
  private x = 1000
  private y = 412
  private targetX = this.x
  private targetY = this.y
  private chapter = 0
  private dust: number[][]
  constructor(
    private canvas: HTMLCanvasElement,
    private steady: boolean,
  ) {
    // Half-resolution soft light pass only. The underlying art stays sharp.
    canvas.width = width / 2
    canvas.height = Math.ceil(height / 2)
    this.ctx = canvas.getContext('2d')
    this.ctx?.scale(0.5, 0.5)
    const seed = random(17)
    this.dust = Array.from({ length: 106 }, () => [seed(), seed(), seed()])
    this.draw(performance.now())
  }

  aim(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect()
    const u = ((x - r.left) * width) / r.width
    const v = ((y - r.top) * height) / r.height
    const weight = clamp((u - 450) / 210)
    if (!reduced.matches) {
      this.targetX = 1000 + (u - 1000) * weight
      this.targetY = 412 + (v - 412) * weight
    }
    return clues.findIndex(([cx, cy, rx, ry]) => Math.hypot((u - cx) / rx, (v - cy) / ry) < 1) + 1
  }

  preview(chapter: number) {
    this.chapter = chapter
    ;[this.targetX, this.targetY] = clues[chapter - 1]
    if (reduced.matches || this.last === 0) {
      this.x = this.targetX
      this.y = this.targetY
    }
    this.last = 0
    this.draw(performance.now())
  }

  draw(now: number) {
    const c = this.ctx
    if (!c || (this.last && (reduced.matches || now - this.last < (this.steady ? 80 : 40)))) return
    const dt = this.last ? now - this.last : 33
    this.last = now
    const t = reduced.matches ? 0 : now / 1000
    const w = 1 - Math.exp(-dt / 118)
    this.x += (this.targetX - this.x) * w
    this.y += (this.targetY - this.y) * w

    c.clearRect(0, 0, width, height)
    const pool = (x: number, y: number, r: number, center: string, inner: string, outer: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, center)
      g.addColorStop(0.48, inner)
      g.addColorStop(1, outer)
      c.fillStyle = g
    }
    pool(
      this.x,
      this.y,
      this.chapter ? 435 : 615,
      '#02060900',
      '#01040728',
      this.chapter ? '#010506e8' : '#01040572',
    )
    c.fillRect(0, 0, width, height)
    c.globalCompositeOperation = 'lighter'
    const light = (x: number, y: number, r: number, color: string, alpha: number) => {
      c.globalAlpha = alpha
      pool(x, y, r, color + 'ff', color + '40', color + '00')
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    light(this.x, this.y, 340, '#ffeed4', 0.062)
    light(915, 65, 282, '#87cedd', this.chapter ? 0.045 : 0.13)
    for (const [x, y] of candles) {
      const intensity = this.steady ? 1 : 1 + 0.17 * Math.sin(t * 7 + x) + 0.09 * Math.sin(t * 13 + y)
      const power = intensity * (this.chapter && this.chapter !== 3 ? 0.1 : 1)
      // Carve light out of the shadow first so the candle wicks remain visible.
      c.globalCompositeOperation = 'destination-out'
      light(x, y, 95, '#ffffff', Math.min(1, power))
      c.globalCompositeOperation = 'lighter'
      light(x, y, 88, '#ff8023', power * 0.16)
      light(x, y, 22, '#ffca71', power * 0.14)
      c.save()
      c.translate(x, 899)
      c.scale(0.16, 1)
      light(0, 0, 70, '#ff852b', power * 0.09)
      c.restore()
    }
    c.fillStyle = '#f6e9c6'
    for (const [a, b, s] of this.dust) {
      const x = 415 + 1200 * a + Math.sin(t * 0.32 + 60 * b) * 28
      const y = ((b + t * (0.006 + 0.012 * s)) % 1) * height
      const strength = clamp(1 - Math.hypot(x - this.x, y - this.y) / 465)
      c.globalAlpha = (0.06 + strength * 0.54) * (0.57 + 0.42 * Math.sin(t * 1.3 + 42 * a))
      c.beginPath()
      c.arc(x, y, 0.8 + s * 1.3, 0, Math.PI * 2)
      c.fill()
    }
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
  }
}
