import { random, validResult, type Result } from './config.ts'
export const mirrorName = '镜中异影',
  mirrorSave = 'after-awakening:mirror:v1'
export const lamp = { x: -3.25, y: 2.57, z: 6.2 }
export const panes = [
  { x: 0, z: 0.22, yaw: 0, half: 1.72 },
  { x: -8.78, z: 11.5, yaw: Math.PI / 2, half: 1.94 },
  { x: 8.78, z: 11.5, yaw: -Math.PI / 2, half: 1.94 },
]
export const glassY = 1.96,
  glassH = 3.36
export const ringCenter = { x: 0, z: 2.54, yaw: -0.32, pitch: -0.12 }
export const piers = [2.25, 6.85, 15.95, 19.95]
export const pierX = 4.65
export function clearGallery(x: number, z: number) {
  // Prevent crossing a column base while sliding along its edge.
  return !piers.some((v) => Math.abs(z - v) < 0.74 && Math.abs(Math.abs(x) - pierX) < 0.74)
}
export const shoulder = { right: 0.32, back: 0.46 }
export const spawn = { x: 0, z: 18.9, yaw: 0, pitch: -0.08 }
// Symmetric strokes keep the carving legible both in silver and on stone.
export const glyphs = [
  ['双角', 'M12 14L25 48H75L88 14 M50 48V90 M34 76H66'],
  ['孤眼', 'M5 50 Q50 -5 95 50 Q50 105 5 50Z M50 35V65'],
  ['枯枝', 'M50 6V92 M17 16L50 43 83 16 M15 47L50 74 85 47'],
  ['残月', 'M17 15A40 40 0 1 0 83 15Q50 77 17 15Z M50 10V23'],
  ['倒塔', 'M10 24H90L50 89Z M36 8H64 M31 45H69'],
  ['连环', 'M50 50C-17 -27 -17 127 50 50C117 -27 117 127 50 50Z'],
  ['封门', 'M18 88V37L50 10 82 37V88 M50 35V88 M6 58H94'],
  ['日轮', 'M50 26A24 24 0 1 0 50.01 26 M50 4V16 M50 84V96 M4 50H16 M84 50H96 M50 48V52'],
  ['山脊', 'M6 78L28 39 50 78 72 39 94 78Z M50 9V33'],
] as const
export function marks(seed: number) {
  const ids = glyphs.map((_, i) => i),
    rng = random(seed)
  const draw = () => ids.splice(Math.floor(rng() * ids.length), 1)[0]
  return { truth: draw(), silver: draw(), shade: draw() }
}
export function freshMirror(seed = Math.floor(Math.random() * 2 ** 32)) {
  return {
    version: 1,
    seed,
    ...marks(seed),
    cp: 0,
    lights: 0,
    seconds: 0,
    deaths: 0,
    done: false,
    prior: [] as Result[],
  }
}
export type MirrorSave = ReturnType<typeof freshMirror>
export function validMirror(d: any): d is MirrorSave {
  if (d?.version !== 1 || !Number.isInteger(d.seed) || d.seed < 0 || d.seed >= 2 ** 32) return false
  const m = marks(d.seed)
  return (
    m.truth === d.truth &&
    m.silver === d.silver &&
    m.shade === d.shade &&
    (d.lights === undefined || [0, 1, 2, 3].includes(d.lights)) &&
    validResult(d) &&
    [0, 1, 2].includes(d.cp) &&
    typeof d.done === 'boolean' &&
    (!d.done || d.cp === 2) &&
    Array.isArray(d.prior) &&
    d.prior.length <= 2 &&
    d.prior.every(validResult)
  )
}

export const scrutiny = { hold: 0.4, turn: 2.06, window: 1.08, reach: 3.4 }
export type Eye = {
  x: number
  z: number
  y: number
  height: number
  yaw: number
  pitch: number
  aspect: number
  settings: { fov: number }
}
export type Point = { x: number; y: number; z: number }
type Pane = (typeof panes)[number]
// Local depth is positive on the silvered side of every mirror.
function local(p: Point | Eye, pane: Pane) {
  const dx = p.x - pane.x,
    dz = p.z - pane.z,
    c = Math.cos(pane.yaw),
    s = Math.sin(pane.yaw)
  return { u: dx * c - dz * s, d: dx * s + dz * c }
}
export function pickPane(g: Eye) {
  return panes.findIndex((p) => {
    const { u, d } = local(g, p),
      delta = g.yaw - p.yaw
    const length = d / Math.cos(delta)
    return (
      length > 0 &&
      length / Math.cos(g.pitch) <= scrutiny.reach &&
      Math.abs(u - length * Math.sin(delta)) <= p.half &&
      Math.abs(g.y + g.height + length * Math.tan(g.pitch) - glassY) <= glassH / 2
    )
  })
}
export function projectShadow(p: Point) {
  const f = lamp.z / (lamp.z - p.z)
  return { x: lamp.x + (p.x - lamp.x) * f, y: lamp.y + (p.y - lamp.y) * f, z: 0 }
}
export function mirrorFov(g: Eye) {
  // A narrow screen must still frame both puzzle clues in the same view.
  return Math.max(g.settings.fov, 360 / Math.PI * Math.atan(0.96 / g.aspect))
}
// Project both heads through the mirror and onto the plaster.
export function survey(g: Eye) {
  const c = Math.cos(g.yaw),
    s = Math.sin(g.yaw),
    a = Math.cos(g.pitch),
    b = Math.sin(g.pitch)
  const eye = g.y + g.height,
    h = Math.tan((mirrorFov(g) * Math.PI) / 360)
  function inside(p: Point, r: number) {
    const dx = p.x - g.x,
      dz = p.z - g.z,
      dy = p.y - eye
    const forward = -dx * s - dz * c,
      halfV = (forward * a + dy * b) * h
    return Math.abs(dx * c - dz * s) + r < halfV * g.aspect && Math.abs(dy * a - forward * b) + r < halfV
  }
  const body = (right: number, back: number, up: number) => ({
    x: g.x + c * right + s * back,
    z: g.z + c * back - s * right,
    y: g.y + up,
  })
  const patient = body(0, 0.13, 1.64),
    clinger = body(shoulder.right - 0.03, shoulder.back - 0.16, 1.97)
  const pane = panes.findIndex((p) => {
    const { u, d } = local(g, p)
    if (d < 0.05 || d > 4.25 || Math.abs(u) > p.half - 0.07 || Math.cos(g.yaw - p.yaw) < 0.77) return false
    return [patient, clinger].every((point) => {
      const at = local(point, p),
        t = d / (at.d + d)
      const hitU = u + (at.u - u) * t,
        hitY = eye + (point.y - eye) * t
      const hit = { x: p.x + Math.cos(p.yaw) * hitU, z: p.z - Math.sin(p.yaw) * hitU, y: hitY }
      return (
        Math.abs(hitU) < p.half - 0.061 &&
        hitY < glassY + glassH / 2 - 0.075 &&
        inside(hit, 0.105) &&
        inside({ ...hit, y: hitY - 0.22 }, 0.04)
      )
    })
  })
  const [first, second] = [patient, clinger].map(projectShadow)
  const both =
    g.z < lamp.z - 0.8 &&
    [first, second].every((p) => p.x > 1.92 && p.x < 5.67 && p.y > 0.65 && p.y < 2.7 && inside(p, 0.14)) &&
    Math.hypot(first.x - second.x, first.y - second.y) > 0.39
  return { mode: (pane < 0 ? 0 : 1) + (both ? 2 : 0), pane, shadow: second }
}
