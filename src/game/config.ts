export const TITLE = '醒来之后'
export const CHAPTER = '感染监牢'
export const B = 39
// The scuffle takes place on the corridor side of the rail. Only the release
// moves the player through the flexible baffle and into the transfer bay.
export const threshold = { reach: B - 0.58, caught: B - 0.92, exit: B + 1.76, catchAt: 3.67 }
export const rows = [5.2, 12.25, 19.15, 26.4, 33.65]
export const width = 1.55
export const speed = { walk: 2.38, run: 5.05, pursuit: 4.3, acceleration: 14, gravity: 18, jump: 5.12 }
export const qte = {
  door: { taps: 15, limit: 9, assist: 4.6, min: 3.75 },
  grip: { taps: 8, limit: 5.6, assist: 2.35, min: 1.85 },
  pry: { taps: 16, limit: 7.2, assist: 4.85, min: 3.65 },
}
export const obstacles = [
  { x: -1.23, z: 8.67, w: 0.56, d: 1.1, h: 1.02 },
  { x: 1.18, z: 15.61, w: 0.68, d: 1.24, h: 0.91 },
  { x: -1.26, z: 22.76, w: 0.46, d: 0.9, h: 1.41 },
  { x: 1.23, z: 29.98, w: 0.58, d: 1.2, h: 1.03 },
  { x: -1.23, z: 36.71, w: 0.58, d: 0.94, h: 0.94 },
]
export const files = [
  [
    '夜班交接',
    '十二月十三日　02 时 10 分',
    'A 闸停电。备用钥匙就放在交接单上。拿去插进 A 闸右墙上的黄盒，压下手柄，再用手拉门。',
    '两道门互锁。A 闸彻底关紧，内栅才会升起来。',
  ],
  [
    '留观记录　04 床',
    '十二月十三日　02 时 34 分',
    '熄灯后，04 床开始模仿我的呼吸。我捂住了嘴，想听听他在做什么。',
    '他也停了。隔了好久，身后又响起一声。',
  ],
  [
    '隔离转运单',
    '十二月十三日　03 时 00 分',
    '移交对象　17 号。腕带保留。\n转运路线　收容走廊 → B 门 → 留观病区。',
    '转运闸断电时，打开这份记录正对面的配电盘。转动瓷钮，把左边的电流引到右边的 B 端。中间那一枚要竖过来。',
  ],
  [
    '维修班便签',
    '十二月十三日　03 时 17 分',
    'B 门的滑轨被什么东西撞弯了。现在的缝隙只够一个人侧身挤过去。',
    '备用电源在 005 和 006 号牢房尽头。顺着墙上的黄线找。回来的路上，尽量走中间。',
  ],
  [
    '未发送的告警',
    '十二月十三日　03 时 26 分',
    '他们给那个大块头加了第二条束带。没用。\n听见沉重的脚步声，马上往回跑。',
    '别停下看他。',
  ],
]
export const defaults = {
  master: 0.72,
  music: 0.54,
  effects: 0.88,
  sensitivity: 1,
  brightness: 1.05,
  fov: 78,
  quality: 1,
  resolution: 1,
  shake: 0.64,
  noFlash: false,
  lowBlood: false,
  assist: false,
}
export type Settings = typeof defaults
export type Result = { seconds: number; deaths: number }
export const validResult = (s: Result) =>
  Number.isFinite(s?.seconds) && s.seconds >= 0 && Number.isSafeInteger(s.deaths) && s.deaths >= 0
export const saves = 'after-awakening:prison:v1',
  prefs = 'after-awakening:settings:v1'
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t)
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const wrap = (n: number) => Math.atan2(Math.sin(n), Math.cos(n))
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
export function store(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function loadSettings(key = prefs, base = defaults) {
  const s = read(key),
    d = { ...base }
  for (const [k, v] of Object.entries(d)) {
    const x = s?.[k]
    if (typeof x === typeof v && (typeof x === 'boolean' || (Number.isFinite(x) && x >= 0 && x < 120)))
      Object.assign(d, { [k]: x })
  }
  d.fov = clamp(d.fov, 62, 92)
  d.resolution = clamp(d.resolution, 0.5, 1.2)
  d.quality = clamp(Math.round(d.quality), 0, 2)
  d.brightness = clamp(d.brightness, 0.65, 1.65)
  d.sensitivity = clamp(d.sensitivity, 0.15, 3)
  for (const key of ['master', 'effects', 'music', 'shake'] as const) d[key] = clamp(d[key])
  if (base.lowBlood) d.lowBlood = true
  return d
}
