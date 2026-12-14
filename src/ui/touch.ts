import type { Menu } from './menu'
import { clamp } from '../game/config'
import './touch.css'

export class TouchControls {
  private root = document.createElement('aside')
  private stick: HTMLElement
  private pad?: { id: number; x: number; y: number; radius: number }
  private look?: { id: number; x: number; y: number }
  private pressed = new Map<number, { code: string; el: HTMLElement }>()
  private last = ''
  private get game() {
    return this.menu.mirror ?? this.menu.ward ?? this.menu.g
  }
  private get modal() {
    return (
      this.menu.mirror?.stage === 'inscribe' ||
      this.menu.ward?.stage === 'keypad' ||
      this.menu.g.panel ||
      this.menu.g.note >= 0
    )
  }
  constructor(
    private menu: Menu,
    screen: HTMLCanvasElement,
    pause: () => void,
  ) {
    const root = this.root
    root.id = 'touchpad'
    root.hidden = true
    root.setAttribute('aria-label', '触控操作')
    root.innerHTML = `
      <div class="tools">
        <button aria-label="暂停" id="halt"><svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="3.5"><path d="M6 3v14M14 3v14"/></svg></button>
        <button data-code="Tab">记录</button><button data-code="KeyH">线索</button>
      </div>
      <div id="stick" aria-label="移动摇杆"><i></i></div>
      <button data-code="KeyQ">转身</button><button data-code="Space">跳跃</button>
      <button id="use"></button>`
    document.body.append(root)
    this.stick = root.querySelector('#stick')!
    root.querySelector<HTMLButtonElement>('#halt')!.onclick = pause
    root.addEventListener('pointerdown', (e) => {
      if (!menu.active) return
      const target = e.target as HTMLElement
      if (this.stick.contains(target)) {
        if (this.pad) return
        const r = this.stick.getBoundingClientRect()
        this.pad = {
          id: e.pointerId,
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
          radius: r.width * 0.36,
        }
        this.stick.setPointerCapture(e.pointerId)
        this.move(e)
        return
      }
      const el = target.closest('button')
      const code = el?.dataset.code
      if (!el || !code || Array.from(this.pressed.values()).some((v) => v.el === el)) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      this.pressed.set(e.pointerId, { code, el })
      el.classList.add('held')
      this.game.key(code, true)
    })
    screen.addEventListener('pointerdown', (e) => {
      if (!menu.active || this.modal || this.look) return
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }
      screen.setPointerCapture(e.pointerId)
    })
    window.addEventListener('pointermove', (e) => this.move(e))
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      window.addEventListener(name, (e) => this.release(e.pointerId))
    window.addEventListener('resize', () => this.releaseAll())
    document.addEventListener('contextmenu', (e) => {
      if (menu.active) e.preventDefault()
    })
  }
  private move(e: PointerEvent) {
    const { pad, look, game } = this
    if (pad?.id === e.pointerId) {
      const x = e.clientX - pad.x,
        y = e.clientY - pad.y
      const distance = Math.hypot(x, y),
        magnitude = distance / pad.radius
      const scale = clamp((magnitude - 0.13) / 0.59) / Math.max(1, distance)
      game.stick.forward = -y * scale
      game.stick.right = x * scale
      game.stick.run = magnitude >= 0.92
      const d = 1 / Math.max(1, magnitude)
      this.stick.style.setProperty('--offset', 'translate(' + x * d + 'px,' + y * d + 'px)')
      this.stick.classList.toggle('running', game.stick.run)
    } else if (look?.id === e.pointerId && !this.modal) {
      const scale = (game.settings.sensitivity * 2.65) / clamp(Math.min(innerHeight, innerWidth), 300, 600)
      game.turn((e.clientX - look.x) * scale, (e.clientY - look.y) * scale * 0.82)
      look.x = e.clientX
      look.y = e.clientY
    }
  }
  private release(id: number) {
    if (this.look?.id === id) this.look = undefined
    if (this.pad?.id === id) {
      this.pad = undefined
      this.game.stick.forward = this.game.stick.right = 0
      this.game.stick.run = false
      this.stick.style.removeProperty('--offset')
      this.stick.classList.remove('running')
    }
    const press = this.pressed.get(id)
    if (press) {
      this.game.key(press.code, false)
      this.pressed.delete(id)
      press.el.classList.remove('held')
    }
  }
  private releaseAll() {
    if (this.pad) this.release(this.pad.id)
    this.look = undefined
    for (const id of this.pressed.keys()) this.release(id)
  }
  clear() {
    this.releaseAll()
    this.root.hidden = true
    this.last = ''
  }
  update() {
    const { g, ward, mirror } = this.menu
    const free = this.game.free && !this.modal
    const gate = ward?.stage === 'keypad'
    const active = ward ?? g
    const qte = !mirror && !!active.mode
    let title = ''
    let code = 'KeyE'
    if (g.panel) {
      title = '退出'
      code = 'KeyQ'
    } else if (g.note >= 0) title = g.note === 0 && !g.data.keyStage ? '取钥匙' : '收起'
    else if (gate) title = '撤回'
    else if (mirror) title = mirror.reach >= 0 ? '刻印' : ''
    else if (qte) title = g.settings.assist ? '按住' : '连点'
    else if (ward?.canReach) {
      title = '取用'
      code = 'KeyF'
    } else if (active.action) title = '互动'
    const key = [this.game.stage, free, title, code].join('/')
    if (this.last === key) return
    this.last = key
    const root = this.root
    root.hidden = false
    if (!free && this.pad) this.release(this.pad.id)
    if (this.modal) this.look = undefined
    this.stick.hidden = !free
    for (const [button, visible] of [
      ['Space', free],
      ['KeyQ', free],
      ['Tab', free && !!ward],
      ['KeyH', free && !!mirror],
    ] as const)
      root.querySelector<HTMLElement>('[data-code="' + button + '"]:not(#use)')!.hidden = !visible
    const use = root.querySelector<HTMLButtonElement>('#use')!
    use.hidden = !title
    use.dataset.code = code
    use.textContent = title
    use.classList.toggle('urgent', qte)
    root.classList.toggle('reading', this.modal)
  }
}
