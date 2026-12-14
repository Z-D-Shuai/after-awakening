import { mobile, compactAssets } from '../game/profile'
import { portal } from '../game/wardPlan'
import { B, clamp, mix, random, smooth } from '../game/config'
import type { Hospital } from '../game/hospital'
import type { Mirror } from '../game/mirror'
import type { Prison } from '../game/prison'
const names =
  'air night drip drop crack exhale pant gasp machine gate deep scream host0 host1 host2 host3 hostRush strain growl snarl'.split(
    ' ',
  )
const buses = ['ambient', 'score', 'player', 'creature', 'metal', 'interface', 'scene'] as const
const ogg =
  'heel1 heel2 wet1 wet2 wet3 clang shut scrape whine creak hinge pryMetal seep fan draft hollow'.split(' ')
const wav = ['snarl', 'growl', 'clank', 'rattle', 'latch', 'hitTurn', 'hitCrash', 'hitBars', 'hitPull']
type Bus = (typeof buses)[number]
type Voice = {
  source: AudioBufferSourceNode
  volume: GainNode
  pan?: PannerNode
  category: Bus
  filter?: BiquadFilterNode
}
const noise = random(7891)
const TAU = Math.PI * 2
const s = (f: number, t: number) => Math.sin(TAU * f * t)
const tail = (t: number, k: number) => Math.exp(-t * k)
function effect(ctx: AudioContext, key: string) {
  const duration: Record<string, number> = {
    beep: 0.23,
    surge: 0.8,
    foot: 0.37,
    grate: 0.56,
    heavy: 1.18,
    stress: 0.2,
    slam: 1.44,
    bolt: 0.98,
    chain: 1.76,
    paper: 0.5,
    ring: 3.7,
    bass: 2.22,
    engine: 1.87,
    pulse: 4,
    tick: 0.15,
    wick: 0.68,
  }
  const d = duration[key] || 1
  const b = ctx.createBuffer(1, Math.floor(32000 * d), 32000),
    a = b.getChannelData(0)
  let low = 0,
    slow = 0,
    mem = 0,
    peak = 0.01
  for (let i = 0; i < a.length; i++) {
    const t = i / 32000,
      n = noise() * 2 - 1
    low += 0.29 * (n - low)
    slow += 0.052 * (low - slow)
    const hit = 2.16 * slow + 0.16 * low + 0.33 * s(89 + 92 * tail(t, 37), t)
    const ring = (x: number, base: number) =>
      x < 0
        ? 0
        : (s(base, x) * 0.43 +
            s(base * 1.69, x) * 0.26 +
            s(base * 2.17, x) * 0.19 +
            s(base * 3.29, x) * 0.14 +
            s(base * 6.14, x) * 0.041) *
          tail(x, 8)
    let v = 0
    if (key === 'wick')
      v =
        (n - low) *
        (0.015 +
          0.52 * tail(Math.abs(t - 0.17), 220) +
          0.27 * tail(Math.abs(t - 0.39), 90) +
          0.17 * tail(Math.abs(t - 0.436), 160)) *
        tail(t, 2)
    else if (key === 'beep') v = (s(817, t) + 0.21 * s(1634, t)) * Math.min(1, t * 107) * tail(t, 13)
    else if (key === 'surge') {
      const fizz = tail(t, 4) * (slow * 2.4 + low * 0.56 + 0.18 * n)
      v =
        fizz * (0.44 + 0.29 * Math.sin(t * 17) + 0.12 * Math.cos(t * 131)) +
        0.42 * slow * tail(Math.abs(t - 0.22), 9)
      for (let j = 0; j < 11; j++) {
        const u = t - ((j * j) % 13) * 0.042
        if (u > 0) v += 0.091 * s(175 + 34 * j + 305 * u, u) * tail(u, 29)
      }
    } else if (key === 'foot' || key === 'grate') {
      v =
        hit * 0.85 * tail(t, 33) +
        (0.39 * low + slow * 1.9) * tail(Math.abs(t - 0.082), 31) +
        0.076 * n * tail(t, 18)
      if (key === 'grate') v += 0.32 * ring(t, 319) + 0.21 * ring(t - 0.079, 593)
    } else if (key === 'heavy' || key === 'slam' || key === 'bolt' || key === 'stress') {
      v = hit * tail(t, 11) + 0.77 * s(53 + 30 * tail(t, 28), t) * tail(t, 7) + slow * 0.66 * tail(t, 4)
      if (key !== 'heavy') v += 0.91 * ring(t, 193) + 0.38 * ring(t, 421) + low * 0.57 * tail(t, 11)
      if (key === 'slam' || key === 'bolt')
        v += ring(t - 0.163, 307) + ring(t - 0.219, 99) + slow * 0.53 * tail(Math.abs(t - 0.18), 12)
    } else if (key === 'chain') {
      for (let j = 0; j < 12; j++) {
        const u = t - j * 0.092 - 0.077 * Math.sin(j * 5.48)
        if (u > 0) v += (0.41 * ring(u, 560 + j * 42) + 0.54 * (n - low) * tail(u, 80)) * tail(j, 0.14)
      }
    } else if (key === 'paper') v = (n - low) * 0.53 * tail(Math.abs(t - 0.21), 9) * (0.44 + 0.31 * s(7, t))
    else if (key === 'tick') v = (slow + ring(t, 545) * 0.29) * tail(t, 44)
    else if (key === 'ring') v = (s(1820, t) + 0.42 * s(1824, t)) * tail(t, 1.04) * Math.min(t * 5, 1)
    else if (key === 'bass') v = (s(42, t) + s(46, t) * 0.74 + slow * 1.16) * tail(t, 1.82)
    else if (key === 'pulse') {
      const u = t % 0.5
      v =
        (s(44, t) + 0.27 * s(88, t) + 0.14 * s(65, t)) * tail(u, 7) +
        0.56 * (slow + low * 0.23) * tail(Math.abs(u - 0.23), 28) +
        0.084 * s(110, t)
    } else if (key === 'engine') {
      const rate = 32 + 66 * smooth((t - 0.2) / 1.54)
      mem = (mem + rate / 32000) % 1
      v =
        (Math.tanh(2.75 * s(1, mem) + 0.39 * s(14, mem)) +
          0.31 * s(2, mem) +
          0.21 * s(5, mem) +
          0.42 * low +
          0.064 * n) *
        (0.7 + 0.29 * s(3, mem))
      v *= 0.35 + 0.65 * smooth(t / 1.4)
    }
    if (key !== 'pulse') v *= clamp((d - t) * 16) * clamp(t * 450)
    a[i] = v
    peak = Math.max(peak, Math.abs(v))
  }
  for (let i = 0; i < a.length; i++) a[i] *= 0.69 / peak
  return b
}
function route(key: string): Bus {
  if (['pant', 'strain', 'exhale', 'gasp', 'foot', 'grate'].includes(key) || /^(heel|wet)/.test(key))
    return 'player'
  if (['drip', 'drop', 'air', 'fan', 'seep', 'draft', 'hollow'].includes(key)) return 'ambient'
  if (['pulse', 'night', 'bass'].includes(key)) return 'score'
  if (key.startsWith('hit') || ['ring', 'scream', 'crack'].includes(key)) return 'scene'
  if (key === 'tick' || key === 'paper') return 'interface'
  if (
    key.startsWith('host') ||
    ['engine', 'deep', 'snarl', 'growl', 'heavy', 'machine'].includes(key)
  )
    return 'creature'
  return 'metal'
}
export class Mixer {
  ctx?: AudioContext
  raw = new Map<string, Promise<ArrayBuffer | undefined>>()
  buffers = new Map<string, AudioBuffer>()
  buses = {} as Record<Bus, GainNode>
  master!: GainNode
  echo!: ConvolverNode
  wet!: GainNode
  tone!: BiquadFilterNode
  private step = 0
  private push = 0
  voices = new Set<Voice>()
  loops = new Map<string, Voice>()
  private ready = false
  private disabled = false
  private spatial = true
  private useHrtf = !mobile
  onUnavailable = () => {}
  preload() {
    for (const key of new Set([...names, ...ogg, ...wav])) {
      const ext = wav.includes(key) ? '.wav' : ogg.includes(key) ? '.ogg' : '.mp3'
      const url = mobile && ext !== '.mp3' ? compactAssets + key + '.mp3' : './assets/' + key + ext
      this.raw.set(
        key,
        fetch(url)
          .then((r) => {
            if (!r.ok) throw Error(String(r.status))
            return r.arrayBuffer()
          })
          .catch((e) => {
            console.warn('跳过缺失的音效', key, e)
            return undefined
          }),
      )
    }
  }
  private disable = (reason: unknown) => {
    if (this.disabled) return
    this.disabled = true
    this.ready = false
    console.warn('声音设备不可用，本次继续无声运行', reason)
    this.onUnavailable()
    try {
      void this.ctx?.close().catch(() => {})
    } catch {
      // A browser can expose an incomplete Web Audio implementation.
    }
  }
  start() {
    if (this.disabled) return
    try {
      const first = !this.ctx
      const c = (this.ctx ??= new AudioContext())
      void c.resume().catch(this.disable)
      if (first) void this.prepare(c).catch(this.disable)
    } catch (e) {
      this.disable(e)
    }
  }
  private async prepare(c: AudioContext) {
    // Decode independently. A single slow or unsupported clip must never hold the game open.
    for (const [key, raw] of this.raw) {
      void raw
        .then(async (bytes) => {
          if (bytes && !this.disabled) this.buffers.set(key, await c.decodeAudioData(bytes))
        })
        .catch((e) => console.warn('跳过无法解码的音效', key, e))
    }
    this.raw.clear()
    this.master = c.createGain()
    const limit = c.createDynamicsCompressor()
    limit.threshold.value = -16
    limit.knee.value = 9
    limit.ratio.value = 8
    limit.attack.value = 0.004
    limit.release.value = 0.18
    const out = c.createGain()
    out.gain.value = 0.77
    this.tone = c.createBiquadFilter()
    this.tone.type = 'lowpass'
    this.tone.Q.value = -4
    this.tone.frequency.value = 17500
    this.master.connect(this.tone).connect(limit).connect(out).connect(c.destination)
    this.echo = c.createConvolver()
    const impulse = c.createBuffer(2, Math.floor(c.sampleRate * 1.72), c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const a = impulse.getChannelData(ch)
      for (let i = 0; i < a.length; i++)
        a[i] = i < c.sampleRate * 0.024 ? 0 : (noise() - 0.5) * tail(i / c.sampleRate, 3.62)
      // Short, non-coincident reflections from the two rows of cells.
      for (const arrival of [0.013, 0.021, 0.036, 0.064, 0.092, 0.113]) {
        a[Math.round(c.sampleRate * (arrival + ch * 0.0026))] += 1.36 * tail(arrival, 12)
      }
    }
    this.echo.buffer = impulse
    const wet = (this.wet = c.createGain())
    wet.gain.value = 0.18
    this.echo.connect(wet).connect(this.master)
    for (const k of buses) {
      const bus = (this.buses[k] = c.createGain())
      bus.connect(this.master)
      if (!['interface', 'score', 'ambient'].includes(k)) bus.connect(this.echo)
    }
    this.ready = true
    for (const key of 'wick ring tick beep surge foot grate heavy stress slam bolt chain paper bass engine pulse'.split(
      ' ',
    )) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      if (this.disabled) return
      this.buffers.set(key, effect(c, key))
    }
  }
  play = (key: string, x?: number, z?: number, gain = 0.78, rate = 1, loop = false) => {
    if (!this.ready || !this.ctx) return
    try {
      const clip = (name: string, level: number, pitch = 1) => {
        this.playClip(this.ctx!, name, x, z, gain * level, rate * pitch, loop)
      }
      // Weight, surface noise and metal resonance have independent envelopes.
      if (key === 'foot' || key === 'grate' || key === 'puddle') {
        const i = ++this.step
        const wet = key === 'puddle'
        const sample = wet ? 'wet' + (1 + (i % 3)) : 'heel' + (1 + (i % 2))
        const has = this.buffers.has(sample)
        clip('foot', has ? 0.23 : 0.94, 0.88)
        clip(sample, wet ? 1.43 : i % 2 ? 0.87 : 1.22, 0.81 + 0.035 * (i % 4))
        if (key === 'grate') clip('shut', 0.36, 0.73)
      } else if (key === 'stress') {
        const i = ++this.push
        clip('stress', 0.21, 0.72)
        if (i % 3 === 1) clip('latch', 0.63, 0.74)
        if (i % 3 === 0) clip('scrape', 0.25, 0.62)
      } else if (key === 'chain') {
        clip('chain', 0.15, 0.73)
        clip('rattle', 1.86, 0.87)
        clip('whine', 0.24, 0.57)
      } else if (key === 'slam' || key === 'bolt') {
        clip(key, 0.48, 0.94)
        clip(key === 'slam' ? 'clang' : 'clank', 0.57, key === 'slam' ? 0.71 : 0.82)
        clip(key === 'slam' ? 'creak' : 'latch', 0.72, 0.86)
      } else if (key === 'heavy') {
        clip(key, 0.78, 0.9)
        clip('heel1', 1.12, 0.6)
      } else if (key === 'engine') {
        clip('latch', 1.18, 0.61)
        clip('engine', 0.62, 0.79)
        clip('scrape', 0.39, 0.47)
      } else clip(key, 1)
    } catch (e) {
      this.disable(e)
    }
  }
  private playClip(
    c: AudioContext,
    key: string,
    x: number | undefined,
    z: number | undefined,
    gain: number,
    rate: number,
    loop: boolean,
  ) {
    const buf = this.buffers.get(key)
    if (!buf) return
    const volume = c.createGain(),
      source = c.createBufferSource(),
      bus = route(key)
    volume.gain.value = gain * (!mobile ? 1 : key === 'scream' || key === 'crack' ? 0.18 : key.startsWith('hit') ? 0.55 : 1)
    source.buffer = buf
    source.loop = loop
    source.playbackRate.value = rate
    source.connect(volume)
    const v: Voice = { source, volume, category: bus }
    if (this.spatial && x !== undefined && z !== undefined) {
      const pan = (v.pan = c.createPanner())
      pan.positionX.value = x
      pan.positionY.value = ['heavy', 'seep', 'drop', 'heel1'].includes(key)
        ? 0.16
        : key === 'fan'
          ? 2.59
          : 1.44
      pan.positionZ.value = z
      pan.refDistance = 2
      pan.rolloffFactor = 0.81
      pan.panningModel = this.useHrtf && ['deep', 'fan', 'drip', 'seep', 'snarl', 'growl', 'exhale'].includes(key)
        ? 'HRTF'
        : 'equalpower'
      const filter = (v.filter = c.createBiquadFilter())
      filter.type = 'lowpass'
      filter.Q.value = -3
      filter.frequency.value = z < 0 || Math.abs(x) > 2.1 ? 1350 : 12800
      volume.connect(filter).connect(pan).connect(this.buses[bus])
    } else volume.connect(this.buses[bus])
    this.voices.add(v)
    if (loop) this.loops.set(key, v)
    source.onended = () => {
      source.disconnect()
      volume.disconnect()
      v.filter?.disconnect()
      v.pan?.disconnect()
      this.voices.delete(v)
    }
    source.start()
  }
  clear = () => {
    if (this.ready) {
      try {
        for (const v of this.voices) v.source.stop()
      } catch (e) {
        this.disable(e)
      }
    }
    this.voices.clear()
    this.loops.clear()
    this.step = this.push = 0
  }
  pause() {
    if (this.disabled) return
    try {
      void this.ctx?.suspend().catch(this.disable)
    } catch (e) {
      this.disable(e)
    }
  }
  update(g: Prison | Hospital | Mirror) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return
    try {
      this.mixFrame(this.ctx, g)
    } catch (e) {
      this.disable(e)
    }
  }
  private mixFrame(c: AudioContext, g: Prison | Hospital | Mirror) {
    const now = c.currentTime,
      s = g.settings
    const set = (p: AudioParam, value: number) => p.setTargetAtTime(value, now, 0.064)
    if (this.spatial) {
      try {
        const l = c.listener
        l.positionX.value = g.x
        l.positionY.value = g.height + g.y
        l.positionZ.value = g.z
        l.forwardX.value = -Math.sin(g.yaw)
        l.forwardZ.value = -Math.cos(g.yaw)
      } catch (e) {
        this.spatial = false
        console.warn('空间音频不可用，切换为普通混音', e)
      }
    }
    if ('observed' in g) {
      const hush = g.stage === 'release' ? 1 - smooth(g.time / 3.98) : 1
      const fear = ['reject', 'flight', 'startle'].includes(g.stage)
      const levels = {
        hollow: 0.095 * hush,
        night: 0.046 * hush,
        air: 0.034,
        pulse: fear ? 0.25 : 0.014 * hush,
        pant: g.running * 0.17 + 0.024 * hush,
      }
      for (const [key, gain] of Object.entries(levels)) {
        if (!this.loops.has(key)) this.play(key, undefined, undefined, 0, key === 'pulse' ? 1 : 0.71, true)
        const v = this.loops.get(key)
        if (v) set(v.volume.gain, gain)
      }
      set(this.tone.frequency, g.stage === 'death' ? 574 : 14900)
      set(this.wet.gain, 0.34)
      for (const bus of buses) set(this.buses[bus].gain, bus === 'score' ? s.music : s.effects)
      set(this.master.gain, s.master * mix(1, 0.045, g.fade))
      return
    }
    if ('foe' in g) {
      const close = g.finish || g.stage === 'cross'
      const swell =
        g.stage === 'death' ? smooth(g.time / 1.24) : g.stage === 'rescue' ? smooth((g.time - 3.8) / 2.69) : 0
      const fear = Math.max(
        g.danger,
        close ? 0.87 : g.wet ? 0.54 : g.foe.mode === 'search' ? 0.44 : g.running * 0.31,
      )
      const loop = (key: string, gain: number, x?: number, z?: number, rate = 1) => {
        if (!this.loops.has(key) && gain > 0) this.play(key, x, z, 0, rate, true)
        const v = this.loops.get(key)
        if (!v) return
        set(v.volume.gain, gain)
        if (v.pan && x !== undefined && z !== undefined) {
          set(v.pan.positionX, x)
          set(v.pan.positionZ, z)
        }
      }
      loop('hollow', 0.09 + 0.071 * fear, undefined, undefined, 0.76)
      loop('air', 0.066)
      loop('night', 0.044 + 0.126 * fear)
      loop('pulse', 0.026 + 0.23 * fear)
      loop('seep', 0.34, 1.41, 14.83, 0.76)
      loop('drip', 0.35, -3.34, -4.46, 0.89)
      loop('fan', 0.32, 3.45, 4.94, 0.78)
      loop('deep', g.foe.mode === 'dormant' ? 0 : 0.38 + 0.23 * fear, g.foe.x, g.foe.z, 0.64)
      loop('machine', close ? 0.24 * (1 - swell) : 0, 0, portal + 0.23, 0.66)
      loop('pant', 0.035 + 0.21 * fear + 0.086 * g.running, undefined, undefined, 0.82)
      for (const v of this.voices) {
        if (v.pan && v.filter)
          set(v.filter.frequency, Math.abs(v.pan.positionX.value - g.x) > 6 ? 3200 : 11500)
      }
      set(this.tone.frequency, mix(17400, 316, swell))
      set(this.wet.gain, 0.26 + 0.23 * swell)
      for (const bus of buses) set(this.buses[bus].gain, bus === 'score' ? s.music : s.effects)
      set(this.master.gain, s.master * mix(1, 0.065, g.fade))
      return
    }
    const chase = ['chase', 'pry', 'open', 'trap'].includes(g.stage)
    const h = g.stage === 'explore' ? g.z / B : 0
    const locked = g.stage === 'lock'
    const tension = chase ? 1 : smooth((h - 0.17) / 0.78)
    const hush =
      g.stage === 'rush'
        ? 1 - 0.65 * smooth((g.time - 2.1) / 0.9) * (1 - smooth((g.time - 4.6) / 0.8))
        : g.stage === 'slip'
          ? 1 - 0.89 * smooth((g.time - 0.69) / 1.96)
          : 1
    const vol = (key: string, v: number, x?: number, z?: number, rate = 1) => {
      if (v > 0.0001 && !this.loops.has(key)) this.play(key, x, z, 0, rate, true)
      const voice = this.loops.get(key)
      if (voice) set(voice.volume.gain, v)
    }
    vol('air', 0.032 + 0.069 * tension)
    vol('night', chase ? 0.174 : 0.012 + 0.053 * tension)
    vol('hollow', 0.047 + 0.079 * tension, undefined, undefined, 0.91)
    vol('drip', 0.49, -1.05, 19.14)
    vol('seep', 0.35, 1.12, 33.74, 0.82)
    vol('fan', 0.43, -1.58, 12.26, 0.73)
    vol('draft', 0.14, 0.74, B + 0.85, 0.68)
    vol('pulse', chase ? 0.21 : 0)
    const pursuing = chase || (g.stage === 'reveal' && g.time > 3.64)
    vol('growl', pursuing ? 0.32 : 0, g.bx, g.brute, 0.78)
    const voice = this.loops.get('growl')
    if (voice?.pan) {
      set(voice.pan.positionX, g.bx)
      set(voice.pan.positionZ, g.brute)
    }
    // Occlusion follows the actual threshold crossing, not the interaction key.
    for (const { pan, filter } of this.voices) {
      if (!pan || !filter) continue
      const z = pan.positionZ.value,
        x = pan.positionX.value
      const sealed = (z > B && !g.roomVisible) || (z < 0 && g.gap < 0.06)
      const side = Math.abs(x) > 1.64
      const behind = Math.sin(g.yaw) * (x - g.x) + Math.cos(g.yaw) * (z - g.z) > 0
      const cutoff = sealed ? 640 : side ? 2540 : behind ? 5600 : 13000
      if (Math.abs(filter.frequency.value - cutoff) > 26) set(filter.frequency, cutoff)
    }
    const collapse =
      g.stage === 'trap' ? smooth((g.time - 5.26) / 1.55) : g.stage === 'death' ? smooth(g.time / 1.37) : 0
    set(this.tone.frequency, mix(17600, 490, collapse))
    set(this.wet.gain, (g.roomVisible && g.z > B ? 0.33 : 0.176) + 0.22 * collapse)
    for (const k of buses) {
      const duck =
        locked && (k === 'creature' || k === 'ambient' || k === 'score')
          ? 0.017
          : g.stage === 'explore' && g.z < 3 && k === 'creature'
            ? 0.14
            : k === 'ambient' || k === 'score' || k === 'creature'
              ? hush
              : 1
      set(this.buses[k].gain, duck * (k === 'score' ? s.music : s.effects))
    }
    set(this.master.gain, s.master * mix(1, 0.04, g.fade * (g.stage === 'wake' ? 0.07 : 1)))
  }
}
