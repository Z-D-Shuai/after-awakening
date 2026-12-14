import { random } from '../game/config'
import { current } from '../game/pace'

const pitch = 166,
  size = 768,
  left = 218,
  top = 230
let back: HTMLCanvasElement | undefined
const circles = (
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string | CanvasGradient,
) => {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function face() {
  const plate = document.createElement('canvas')
  plate.width = plate.height = size
  const c = plate.getContext('2d')!,
    rand = random(1952)
  const fill = c.createLinearGradient(0, 0, 480, 810)
  fill.addColorStop(0, '#657069')
  fill.addColorStop(0.34, '#414c49')
  fill.addColorStop(0.86, '#28322f')
  fill.addColorStop(1, '#111715')
  c.fillStyle = fill
  c.fillRect(0, 0, size, size)
  c.strokeStyle = '#141912'
  c.lineWidth = 14
  c.strokeRect(6, 6, 756, 756)
  c.strokeStyle = '#c9c2a1'
  c.lineWidth = 2
  c.strokeRect(30, 30, 708, 708)
  c.fillStyle = '#151c1b'
  c.fillRect(88, 50, 592, 69)
  c.fillStyle = '#e8dbb4'
  c.font = 'bold 38px SimHei, sans-serif'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillText('转 运 闸    B    /    备 用 供 电', 384, 84)
  c.font = 'bold 21px Microsoft YaHei'
  c.fillText('电源', 81, 330)
  c.fillText('B  闸', 687, 330)
  c.font = 'bold 17px Consolas'
  c.fillStyle = '#cac5a7'
  c.fillText('ISOLATION   •   006      /      TYPE  B - 17', 384, 686)
  for (const x of [55, 713])
    for (const y of [54, 712]) {
      circles(c, x, y, 16, '#1b1b15')
      circles(c, x - 1, y - 1, 12, '#897b5c')
      c.save()
      c.translate(x, y)
      c.rotate(rand() * 3)
      c.fillStyle = '#312d24'
      c.fillRect(-10, -2, 20, 4)
      c.restore()
    }
  const grain = c.getImageData(0, 0, size, size)
  for (let i = 0; i < grain.data.length; i += 4) {
    const d = (rand() - 0.5) * 24
    for (let j = 0; j < 3; j++) grain.data[i + j] += d
  }
  c.putImageData(grain, 0, 0)
  for (let i = 0; i < 3700; i++) {
    const x = rand() * size,
      y = rand() * size
    c.fillStyle = rand() > 0.64 ? 'rgba(194,156,100,.19)' : 'rgba(9,7,3,.22)'
    c.fillRect(x, y, rand() * 4, 0.4 + rand() * 2)
    if (x < 26 || x > 742 || y < 26 || y > 742) circles(c, x, y, rand() * 9, 'rgba(113,57,25,.40)')
  }
  return plate
}
export function drawBoard(canvas: HTMLCanvasElement, tiles: number[], cell: number, powered: boolean) {
  if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size
  const c = canvas.getContext('2d')!
  c.drawImage((back ??= face()), 0, 0)
  const active = current(tiles)
  c.lineCap = 'round'
  function wire(x: number, y: number, u: number, v: number, on: boolean) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.strokeStyle = '#141510'
    c.lineWidth = 23
    c.stroke()
    c.strokeStyle = on ? '#ffd278' : '#b3af9a'
    c.lineWidth = 12
    c.shadowColor = '#ffab37'
    c.shadowBlur = on ? 15 : 0
    c.stroke()
    c.shadowBlur = 0
  }
  for (const [x, end, on] of [
    [81, 135, true],
    [687, 633, powered],
  ] as const) {
    wire(x, 396, end, 396, on)
    circles(c, x, 396, 29, '#15110c')
    circles(c, x, 396, 23, '#77634a')
    c.shadowBlur = on ? 25 : 0
    c.shadowColor = x === 81 ? '#ffb03c' : '#80ffc2'
    circles(c, x, 396, 18, on ? (x === 81 ? '#ffd576' : '#9bf9bf') : '#392b20')
    c.shadowBlur = 0
    circles(c, x - 5, 389, 6, '#ffffff5c')
  }
  for (const [i, m] of tiles.entries()) {
    const x = left + (i % 3) * pitch,
      y = top + Math.floor(i / 3) * pitch
    const live = active.has(i)
    circles(c, x + 1, y + 5, 68, '#111510')
    circles(c, x, y, 66, '#81755a')
    circles(c, x, y, 62, '#1b1c15')
    const rim = c.createRadialGradient(x - 18, y - 35, 6, x, y, 63)
    rim.addColorStop(0, '#737469')
    rim.addColorStop(0.85, '#3c413d')
    rim.addColorStop(1, '#252822')
    circles(c, x, y, 57, rim)
    for (const [dir, [dx, dy]] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ].entries()) {
      if (m & (1 << dir)) wire(x, y, x + dx * (pitch / 2 - 1), y + dy * (pitch / 2 - 1), live)
    }
    circles(c, x, y, 13, '#32271b')
    circles(c, x, y, 9, live ? '#ffdc89' : '#ad9977')
    if (i === cell && !powered) {
      c.strokeStyle = '#fff3c5'
      c.lineWidth = 5
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          c.beginPath()
          c.moveTo(x + a * 52, y + b * 72)
          c.lineTo(x + a * 72, y + b * 72)
          c.lineTo(x + a * 72, y + b * 52)
          c.stroke()
        }
    }
  }
}
export function hitCell(x: number, y: number) {
  const u = (x * size - left) / pitch,
    v = (y * size - top) / pitch
  if (u < -0.48 || u > 2.48 || v < -0.48 || v > 2.48) return -1
  return Math.round(v) * 3 + Math.round(u)
}
