// Browser-side monitor. The analyser is a silent parallel tap after the
// game's limiter; it never connects the microphone or changes speaker volume.
export function observeMix() {
  const connect = AudioNode.prototype.connect
  const levels = (window.mixLevels = {})
  const codecs = (window.decoded = {})
  const missing = (window.faults = [])
  // Track the actual buffer reaching start(), even for cues played in a single frame.
  const names = new WeakMap()
  const played = (window.sampleStarts = {})
  const bytes = new WeakMap()
  const arrayBuffer = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function (...args) {
    const raw = await arrayBuffer.apply(this, args)
    if (this.url) bytes.set(raw, new URL(this.url).pathname.split('/').at(-1))
    return raw
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    const name = names.get(this.buffer)
    const result = start.apply(this, args)
    if (name) {
      const stage = document.querySelector('#hud')?.dataset.stage ?? 'loading'
      const counts = (played[stage] ??= {})
      counts[name] = (counts[name] ?? 0) + 1
    }
    return result
  }
  const decode = AudioContext.prototype.decodeAudioData
  AudioContext.prototype.decodeAudioData = function (buffer, ...args) {
    const n = bytes.get(buffer) ?? buffer.byteLength
    const job = decode.call(this, buffer, ...args)
    job.then(
      (result) => {
        codecs[n] = result.duration
        names.set(result, n)
      },
      (err) => missing.push(err.message),
    )
    return job
  }
  AudioNode.prototype.connect = function (dst, ...args) {
    const result = connect.call(this, dst, ...args)
    if (dst === this.context.destination) {
      const meter = this.context.createAnalyser()
      meter.fftSize = 2048
      connect.call(this, meter)
      const pcm = new Float32Array(meter.fftSize)
      const read = () => {
        const stage = document.querySelector('#hud')?.dataset.stage
        if (stage && this.context.state === 'running' && document.querySelector('#panel:empty')) {
          meter.getFloatTimeDomainData(pcm)
          const stat = (levels[stage] ??= { peak: 0, sum: 0, windows: 0, clips: 0 })
          stat.windows++
          let power = 0
          for (const x of pcm) {
            power += x * x
            if (Math.abs(x) > stat.peak) stat.peak = Math.abs(x)
            if (Math.abs(x) >= 1) stat.clips++
          }
          stat.sum += power / pcm.length
        }
        requestAnimationFrame(read)
      }
      requestAnimationFrame(read)
    }
    return result
  }
}
export function readMix() {
  return {
    stages: Object.fromEntries(
      Object.entries(window.mixLevels).map(([k, v]) => [
        k,
        {
          windows: v.windows,
          peak: +v.peak.toFixed(4),
          rmsDb: +(10 * Math.log10(Math.max(1e-10, v.sum / v.windows))).toFixed(1),
          clips: v.clips,
        },
      ]),
    ),
    samples: window.sampleStarts,
    decoded: Object.keys(window.decoded).length,
    errors: window.faults,
    nonLocal: performance
      .getEntriesByType('resource')
      .filter((r) => r.name.startsWith('http') && !r.name.startsWith(location.origin + '/'))
      .map((r) => r.name),
  }
}
