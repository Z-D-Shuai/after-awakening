import { mobile } from './profile.ts'
import { random, validResult, type Result } from './config.ts'

export const wardSave = 'after-awakening:hospital:v1'
export const wardName = mobile ? '积水医院' : '血水医院'
export const water = 0.4
export const portal = -35
export const wardDepth = 19 - portal,
  wardCenter = 19 - wardDepth / 2
export const panel = { x: 0, y: 1.51, z: portal + 0.29 }
export const tuning = {
  gravity: 17,
  jump: 5.78,
  walk: 3,
  run: 4.9,
  wade: 2.46,
  window: 1.55,
  entryTime: 10,
  attack: 0.29,
  search: 2.65,
  retreat: 2.4,
  jam: 4.3,
  giveUp: 6.5,
  pull: 0.87,
}
export type Kind = 'start' | 'bed' | 'floor' | 'chest' | 'bench' | 'desk' | 'trolley' | 'body' | 'dock'
export type Platform = {
  id: string
  x: number
  z: number
  w: number
  d: number
  h: number
  kind: Kind
  bed: number
}
export const chartOffset = 0.674
export const platforms: Platform[] = []
function place(id: string, kind: Kind, x: number, z: number, w: number, d: number, h: number, bed = 0) {
  const p = { id, kind, x, z, w, d, h, bed }
  platforms.push(p)
  return p
}
export const startBed = place('start', 'start', 0, 17, 1.19, 2.34, 0.91)
place('triage', 'floor', 0, 17.35, 3.77, 3.26, 0.84)
export const landing = place('landing', 'bench', 0, 14.85, 2.6, 1.7, 0.84)
export const beds: Platform[] = []
export const bodies: Platform[] = []
// Bed number, chart, checkpoint and equipment share one anchor. The third
// coordinate puts the floating body on the other side of the landing route.
const bays = [
  [-8.04, 11.02, 8.45],
  [8.74, 8.87, 11.81],
  [-8.67, -1.56, 1.43],
  [7.76, 1.24, -1.73],
  [-7.83, -24.46, -27.94],
  [8.76, -27.62, -24.19],
]
export const wardRows = [10, 0, -26]
for (const [row, z] of wardRows.entries()) place('junction' + row, 'floor', 0, z, 13, 5.6, 0.84)
for (const [i, [x, z, bodyZ]] of bays.entries()) {
  const id = i + 1
  beds.push(place('bed' + id, 'bed', x, z, 1.54, 2.44, 0.88, id))
  bodies.push(place('corpse' + id, 'body', Math.sign(x) * 7.18, bodyZ, 0.86, 1.86, 0.55))
}
export const monitorX = (x: number) => x + Math.sign(x) * 1.05
// Wet lanes have marked banks at both ends. Leave a clear line past the
// creature's shoulder when it surfaces near the opposite bank.
export const crossings = [
  { x: 0, z: 5, width: 2.55, length: 4.4, flank: -0.85 },
  { x: 0, z: -5.6, width: 3, length: 5.6, flank: 1.12 },
  { x: -5.6, z: -14.5, width: 2.9, length: 5.8, flank: -0.96 },
]
export type Crossing = (typeof crossings)[number]
export const farBank = (lane: Crossing, z: number) => ({
  x: lane.x + lane.flank,
  z: lane.z + (z > lane.z ? -1 : 1) * (lane.length / 2 - 0.5),
})
export const crossingAt = (x: number, z: number) =>
  crossings.find((c) => Math.abs(x - c.x) < c.width / 2 && Math.abs(z - c.z) < c.length / 2)
place('west', 'floor', -2.7, -10, 8.8, 3.2, 0.84)
place('east', 'floor', -2.7, -19, 8.8, 3.2, 0.84)
place('isolation', 'floor', 0, -21.9, 3.4, 2.6, 0.84)
place('exit', 'floor', 0, -29.85, 3.2, 2.1, 0.84)
export const dock = place('dock', 'dock', 0, portal + 2.48, 2.52, 1.59, 0.88)
export const solidBlocks: { x: number; z: number; w: number; d: number; h: number }[] = []
solidBlocks.push({ x: 3.7, z: -14.6, w: 14.65, d: 4.33, h: 1.97 })
for (const x of [-7.22, -3.98]) solidBlocks.push({ x, z: -14.5, w: 0.09, d: 5.86, h: 1.9 })
for (const s of [-1, 1]) {
  for (const z of [15, 5, -5, -15, -21, -31]) {
    solidBlocks.push(
      { x: s * 3.3, z, w: 0.66, d: 0.77, h: 5.2 },
      { x: s * 10.8, z, w: 0.72, d: 0.82, h: 5.2 },
    )
  }
  for (const z of wardRows)
    for (const dir of [-1, 1]) solidBlocks.push({ x: s * 3.72, z: z + dir * 2.7, w: 3.44, d: 0.08, h: 1.82 })
  for (const { x, z, bed } of beds) {
    if (Math.sign(x) !== s) continue
    solidBlocks.push({ x: s * 12.48, z, w: 0.88, d: 4.6, h: 2.42 })
    solidBlocks.push({ x: s * 10.54, z: z + 1.75, w: 2.67, d: 0.41, h: 2.57 })
    solidBlocks.push({ x: monitorX(x), z: z - 0.89, w: 0.45, d: 0.42, h: 2.35 })
    solidBlocks.push({ x: x + s * chartOffset, z: z - 1.15, w: 0.856, d: 0.096, h: 2.69 })
    if (bed !== 2 && bed !== 4)
      solidBlocks.push({
        x: s * 11.19,
        z: z - (bed === 1 || bed === 5 ? 1.47 : 0.62),
        w: 1.37,
        d: 1.36,
        h: 1.96,
      })
  }
  for (const z of [13.18, -3.46, -22.82])
    solidBlocks.push({ x: s * 6.41, z, w: 0.142, d: z === -3.46 ? 1.27 : 1.69, h: 3.57 })
  for (const z of [-5, 5]) solidBlocks.push({ x: s * 4.98, z, w: 3.06, d: 0.38, h: 5.2 })
  for (const z of [13.6, -29.54])
    solidBlocks.push({ x: 10.74 * s, z, w: z > 0 ? 3.25 : 1.3, d: 0.99, h: z > 0 ? 1.31 : 1.94 })
  solidBlocks.push({ x: s * 2.51, z: 4.78, w: 1.37, d: 0.77, h: 1.49 })
  solidBlocks.push({ x: s * 1.57, z: 5, w: 0.57, d: 0.88, h: 2.12 })
  solidBlocks.push({ x: s * 3.52, z: -4.12, w: 0.76, d: 0.98, h: 1.18 })
  solidBlocks.push({ x: s * 2.14, z: 17, w: 0.47, d: 3.3, h: 2.78 })
  solidBlocks.push({ x: s * 1.32, z: 17, w: 1.05, d: 1.48, h: 2.13 })
}
export const devices = [
  ['左臂导线', -0.294, 1.077, 0.149, 'latch'],
  ['右臂套环', 0.308, 1.073, 0.153, 'rattle'],
  ['胸前贴片', -0.091, 1.316, 0.156, 'paper'],
  ['腹部电极', 0.142, 1.134, 0.168, 'tick'],
  ['指尖夹', -0.289, 0.84, 0.08, 'tick'],
  ['呼吸面罩', 0.018, 1.525, 0.214, 'exhale'],
  ['腰间束带', 0.024, 0.94, 0.155, 'scrape'],
  ['床边锁扣', 0.487, 0.823, 0.147, 'bolt'],
] as const
// Device coordinates are in the supine patient's frame, converted to world
// space here and shared by the IK targets, geometry and picking.
export const bedZ = 16.14,
  bedY = 1.06
export const contacts = devices.map(([name, x, y, z, sound]) => ({
  name,
  x,
  y: bedY + z,
  z: bedZ + y,
  sound,
}))
// Aiming at the raised fitting must work as well as aiming at its base.
// In particular, the mask outlet is close enough to span a large view angle.
export const connectors = contacts.map((p, i) => {
  const light = {
    x: p.x + (i === 6 ? 0.024 : 0),
    y: p.y + [0.034, 0.034, 0.029, 0.029, 0.022, 0.082, 0.072, 0.035][i],
    z: p.z + (i === 5 ? -0.057 : 0),
  }
  const middle = { x: (p.x + light.x) / 2, y: (p.y + light.y) / 2, z: (p.z + light.z) / 2 }
  return { light, middle }
})
export const pillow = { x: 0, y: 1.471, z: 17.847 }
export const pad = (n: number) => String(n).padStart(2, '0')
export function puzzle(seed: number) {
  const rng = random(seed)
  const code = Array.from({ length: 6 }, () => Math.floor(rng() * 10)).join('')
  const traps = [0, 2, 4].map((n) => n + (rng() < 0.5 ? 1 : 0))
  return { code, traps }
}
export function freshWard(seed = Math.floor(Math.random() * 2 ** 32)) {
  return {
    version: 1,
    previous: undefined as Result | undefined,
    seed,
    code: puzzle(seed).code,
    cp: 0,
    removed: 0,
    records: [] as number[],
    home: 'landing',
    prefix: '',
    seconds: 0,
    deaths: 0,
    done: false,
  }
}
export type WardSave = ReturnType<typeof freshWard>
export function validWard(s: any): s is WardSave {
  return (
    s?.version === 1 &&
    (s.previous === undefined || validResult(s.previous)) &&
    Number.isInteger(s.seed) &&
    s.seed >= 0 &&
    s.seed < 2 ** 32 &&
    s.code === puzzle(s.seed).code &&
    [0, 1, 2, 3].includes(s.cp) &&
    Number.isInteger(s.removed) &&
    s.removed >= 0 &&
    s.removed <= 255 &&
    (!s.cp || s.removed === 255) &&
    Array.isArray(s.records) &&
    s.records.every((n: number) => Number.isInteger(n) && n > 0 && n <= 6) &&
    new Set(s.records).size === s.records.length &&
    (s.cp < 2 || s.records.length === 6) &&
    (s.home === 'landing' ||
      (s.home === 'dock' && s.cp >= 2) ||
      beds.some((p) => p.id === s.home && s.records.includes(p.bed))) &&
    (s.cp !== 0 || s.records.length === 0) &&
    (s.cp === 2 || s.prefix === '') &&
    typeof s.prefix === 'string' &&
    /^\d{0,6}$/.test(s.prefix) &&
    Number.isFinite(s.seconds) &&
    s.seconds >= 0 &&
    Number.isSafeInteger(s.deaths) &&
    s.deaths >= 0 &&
    typeof s.done === 'boolean' &&
    (!s.done || s.cp === 3)
  )
}
