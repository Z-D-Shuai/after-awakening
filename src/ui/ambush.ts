import { loadSettings } from '../game/config'
import snarl from './ambush.wav?inline'
import impact from './ambush-warden.wav?inline'
import splash from './ambush-veil.wav?inline'
import scrape from './ambush-clinger.wav?inline'

// Each corner of the inline still sheet corresponds to an animation in
// scripts/render-ambush.mjs. A cold visit gets the same monster and sound.
const cast = [
  { id: 'orderly', file: 'ambush.jpg', corner: 'left top', audio: snarl, duration: 600 },
  { id: 'warden', file: 'ambush-warden.jpg', corner: 'right top', audio: impact, duration: 660 },
  { id: 'veil', file: 'ambush-veil.jpg', corner: 'left bottom', audio: splash, duration: 630 },
  { id: 'clinger', file: 'ambush-clinger.jpg', corner: 'right bottom', audio: scrape, duration: 690 },
]
type Monster = (typeof cast)[number]

// Four rows of four perspective renders. Advance only by whole frames.
const poses = Array.from({ length: 17 }, (_, index) => {
  const i = Math.min(index, 15)
  return {
    transform: `translate(${-25 * (i % 4)}%, ${-25 * Math.floor(i / 4)}%)`,
    easing: 'steps(1, end)',
  }
})

class Encounter {
  strip?: HTMLImageElement
  sound?: HTMLAudioElement
  decoded = false

  constructor(
    readonly monster: Monster,
    still: boolean,
    volume: number,
  ) {
    if (!still) {
      this.strip = new Image()
      this.strip.hidden = true
      this.strip.src = './assets/' + monster.file
      void this.strip.decode().then(
        () => (this.decoded = true),
        () => {}, // Keep the matching close-up if this strip is unavailable.
      )
    }
    if (volume > 0) {
      this.sound = new Audio(monster.audio)
      this.sound.volume = volume
    }
  }
}

export class Ambush {
  private layer = document.createElement('div')
  private frame = document.createElement('div')
  private still: boolean
  private volume: number
  private remaining: Monster[] = []
  private cache = new Map<Monster, Encounter>()
  private current: Encounter

  constructor(parent: HTMLElement) {
    const { noFlash, shake, master, effects } = loadSettings()
    this.still = noFlash || !shake || matchMedia('(prefers-reduced-motion: reduce)').matches
    this.volume = master * effects * (this.still ? 0.14 : 0.34)
    this.layer.className = 'ambush'
    this.layer.hidden = true
    this.layer.setAttribute('aria-hidden', 'true')
    this.layer.append(this.frame)
    parent.append(this.layer)
    this.current = this.draw()
    this.mount()
  }

  // Draw without replacement, excluding the previous face on a new round.
  private draw(previous?: Monster) {
    if (!this.remaining.length) this.remaining = [...cast]
    const choices = this.remaining.filter((monster) => monster !== previous)
    const pick = choices[Math.floor(Math.random() * choices.length)]
    this.remaining.splice(this.remaining.indexOf(pick), 1)
    let encounter = this.cache.get(pick)
    if (!encounter) {
      encounter = new Encounter(pick, this.still, this.volume)
      this.cache.set(pick, encounter)
    }
    return encounter
  }

  private mount() {
    const { monster, strip } = this.current
    this.frame.style.backgroundPosition = monster.corner
    if (strip) this.frame.replaceChildren(strip)
  }

  get active() {
    return !this.layer.hidden
  }

  play() {
    if (this.active) return
    const { monster, strip, decoded, sound } = this.current
    this.layer.dataset.monster = monster.id
    this.layer.hidden = false
    if (strip) {
      strip.hidden = !decoded
      if (decoded) strip.animate(poses, monster.duration)
    }
    const peak = this.still ? 0.78 : 1
    const fade = this.layer.animate(
      [
        { opacity: 0 },
        { opacity: peak, offset: this.still ? 0.33 : 0.045 },
        { opacity: peak, offset: 0.71 },
        { opacity: 0 },
      ],
      monster.duration,
    )
    if (sound) {
      sound.currentTime = 0
      void sound.play().catch(() => {})
    }
    // Only prepare another animation once the player actually makes a mistake.
    const next = this.draw(monster)
    fade.onfinish = () => {
      this.layer.hidden = true
      sound?.pause()
      this.current = next
      this.mount()
    }
  }

  dispose() {
    this.current.sound?.pause()
    for (const motion of this.layer.getAnimations({ subtree: true })) motion.cancel()
    this.layer.remove()
    this.cache.clear()
  }
}
