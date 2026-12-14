import { titleMark, zh } from './text'
import { clamp } from '../game/config'
import { Ambush } from './ambush'
import './preflight.css'

const voices = ['17 号，听得见吗？', '铁门外面有人。', '轻一点。它在听。', '别出声，拿起手电。']
const directions = ['上', '左', '下', '右']
const move = { KeyW: '前进', KeyA: '左移', KeyS: '后退', KeyD: '右移' }
const actions = { KeyE: '交互', KeyQ: '回头', KeyF: '剧情交互', KeyH: '镜厅提示' }
const more = { Shift: '奔跑', Space: '跳跃', Tab: '床号记录', Escape: '暂停' }
const keys: Record<string, string> = { ...move, ...actions, ...more }
const order = Object.keys(keys)
const keyName = (code: string) => (code === 'Escape' ? 'Esc' : code.replace('Key', ''))
const next = (name: string, disabled = false) =>
  `<button type="button" class="forward" data-primary data-step="next" ${disabled ? 'disabled hidden' : ''}>${name}</button>`
const other = (name: string) => `<button type="button" class="other" data-step="skip">${name}</button>`
const flag = 'after-awakening:preflight:v2'
const completed = () => {
  try {
    return sessionStorage.getItem(flag) === 'done'
  } catch {
    return false
  }
}

// Keep this module independent of Three.js and all chapter code. Even a cold visit
// can register hardware input while the renderer is still being downloaded.
export interface Visitor {
  show(x: number, y: number, hall: HTMLImageElement): void
  move(x: number, y: number): void
  redraw(): void
  dispose(): void
}
export class Preflight {
  private root = document.getElementById('preflight')!
  private hall = this.root.querySelector('img')!
  private step = completed() ? 4 : 0
  private seen = new Set<string>()
  private abort = new AbortController()
  private ambush?: Ambush
  private visitor?: Visitor
  private revealAfter = 1 + Math.floor(Math.random() * 3)
  private showing = false
  private x = 0.5
  private y = 0.5
  private ready = false
  private finish!: () => void
  private finished = new Promise<void>((resolve) => {
    this.finish = resolve
  })
  private section: HTMLElement
  private status: HTMLElement
  private meter: HTMLProgressElement

  constructor() {
    this.root.insertAdjacentHTML(
      'beforeend',
      `
      <div class="beam"></div>
      <button class="switch-mode" type="button">切换体验方式</button>
      <section tabindex="-1" aria-live="polite"></section>
      <footer><span>${zh.content}</span><div role="status"><span>正在载入游戏</span><progress aria-label="场景资源加载"></progress></div></footer>`,
    )
    this.section = this.root.querySelector('section')!
    this.status = this.root.querySelector('[role="status"] span')!
    this.meter = this.root.querySelector('progress')!
    this.root.querySelector<HTMLButtonElement>('.switch-mode')!.onclick = () => location.reload()
    this.draw()
    if (this.step === 0) this.ambush = new Ambush(this.root)
    const options = { signal: this.abort.signal }
    window.addEventListener('keydown', this.key, options)
    window.addEventListener('mousemove', this.look, options)
    document.addEventListener(
      'fullscreenchange',
      () => {
        if (this.step === 2) this.draw()
      },
      options,
    )
    this.hall.addEventListener('load', () => this.reveal(), options)
    this.section.addEventListener(
      'click',
      (event) => {
        const button = (event.target as Element).closest('button')
        if (!button || button.disabled) return
        if (this.step === 2 && button.dataset.step === 'next' && !document.fullscreenElement) {
          void this.fullscreen()
        } else {
          this.advance()
        }
      },
      options,
    )
  }

  private async fullscreen() {
    const button = this.section.querySelector('button')!
    button.disabled = true
    try {
      await document.documentElement.requestFullscreen()
      if (this.step === 2) this.advance()
    } catch {
      if (this.step !== 2) return
      button.disabled = false
      this.section.querySelector('p')!.textContent = '浏览器未允许全屏。可按 F11，或继续使用窗口模式。'
    }
  }

  private draw() {
    this.root.dataset.phase = ['keys', 'look', 'screen', 'sound', 'wait'][this.step]
    const full = document.fullscreenElement
    const content = [
      `${titleMark()}<p class="voice"></p><p class="key-prompt" aria-atomic="true"></p>
        <div class="strokes" aria-label="按键进度">${order.map((code) => '<i data-key="' + code + '"></i>').join('')}</div>`,
      `<h2>看看四周</h2><p>移动鼠标，用手电照向上下左右。</p>
        <div class="sweep">${directions.map((d, i) => `<span data-aim="${d}" aria-label="${d}"><svg viewBox="0 0 36 36" style="transform:rotate(${-i * 90}deg)" aria-hidden="true"><path d="M6 22 18 10l12 12"/></svg></span>`).join('')}</div>`,
      `<h2>${full ? '已开启全屏' : '全屏显示'}</h2><p>${full ? '按 Esc 可退出全屏。' : '游戏中按 Esc 暂停，释放鼠标。'}</p>`,
      `<h2>${zh.headphones}</h2><p>请先调低音量。<br>留心脚步声，听听它从哪边来。</p>`,
      titleMark(),
    ]
    const total = this.step === 0 ? order.length : directions.length
    const controls =
      this.step < 2
        ? `<div class="tested"><span>0</span> / ${total}</div>${next('下一步', true)}${other('跳过此项')}`
        : this.step === 2
          ? full
            ? next('下一步')
            : next('开启全屏') + other('保持窗口模式')
          : this.step === 3
            ? next('进入主页')
            : ''
    this.section.innerHTML = content[this.step] + '<div class="check-actions">' + controls + '</div>'
    if (this.step === 0) this.prompt()
    this.section.focus({ preventScroll: true })
  }

  private advance() {
    if (this.step === 0) {
      this.ambush?.dispose()
      this.ambush = undefined
    }
    if (this.step === 1) {
      this.visitor?.dispose()
      this.visitor = undefined
      this.root.classList.remove('encounter')
    }
    this.seen.clear()
    this.step++
    if (this.step === 4 && this.ready) return this.close()
    this.draw()
  }

  private mark(code: string, attr: string, total: number) {
    if (this.seen.has(code)) return
    this.seen.add(code)
    this.section.querySelector(`[${attr}="${code}"]`)!.classList.add('tested-ok')
    this.section.querySelector('.tested span')!.textContent = String(this.seen.size)
    if (this.seen.size === total) {
      const next = this.section.querySelector<HTMLButtonElement>('.forward')!
      next.hidden = next.disabled = false
      this.section.querySelector<HTMLButtonElement>('.other')!.hidden = true
    }
  }

  private prompt(missed = false) {
    const code = order[this.seen.size]
    const hint = this.section.querySelector('.key-prompt')!
    this.section.querySelector('[data-key][aria-current]')?.removeAttribute('aria-current')
    const voice = this.section.querySelector('.voice')!
    voice.textContent = missed ? '它听见了。' : voices[Math.floor(this.seen.size / 4)]
    voice.classList.toggle('missed', missed)
    this.root.style.setProperty('--darkness', String(0.42 - this.seen.size * 0.021))
    if (!code) {
      hint.innerHTML = '按下 <kbd>Enter</kbd> 继续'
      return
    }
    this.section.querySelector(`[data-key="${code}"]`)!.setAttribute('aria-current', 'true')
    hint.innerHTML = `按下 <kbd>${keyName(code)}</kbd> ${keys[code]}`
  }

  private key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (this.step !== 0 || this.seen.size === order.length) {
      if (e.code !== 'Enter' || e.repeat || e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      this.section.querySelector<HTMLButtonElement>('.forward:enabled')?.click()
      return
    }
    if (e.target instanceof HTMLButtonElement && ['Enter', 'Space'].includes(e.code)) return
    const code = e.code === 'ShiftLeft' || e.code === 'ShiftRight' ? 'Shift' : e.code
    // Leave browser and system keys alone. A held key must never count as
    // another attempt, even when its auto-repeat outlasts the scare.
    if (
      !Object.hasOwn(keys, code) &&
      e.key.length !== 1 &&
      !/^(Key|Digit|Arrow|Numpad|Enter|Backspace|Delete)/.test(code)
    )
      return
    e.preventDefault()
    if (e.repeat || this.ambush?.active) return
    if (code !== order[this.seen.size]) {
      this.prompt(true)
      this.ambush?.play()
      return
    }
    this.mark(code, 'data-key', order.length)
    this.prompt()
  }

  private look = (e: MouseEvent) => {
    if (this.step !== 1) return
    this.x = clamp(e.clientX / innerWidth)
    this.y = clamp(e.clientY / innerHeight)
    const light = this.root.querySelector<HTMLElement>('.beam')!
    light.style.setProperty('--x', e.clientX + 'px')
    light.style.setProperty('--y', e.clientY + 'px')
    const dx = this.x - 0.5,
      dy = this.y - 0.5
    // Count distinct sweeps. Moving up from the previous Next button near
    // the bottom of the window must not accidentally count as a look down.
    if (Math.abs(dx) > 0.19 && Math.abs(dx) > Math.abs(dy) && dx * e.movementX > 0)
      this.mark(dx < 0 ? '左' : '右', 'data-aim', 4)
    else if (Math.abs(dy) > 0.19 && Math.abs(dy) >= Math.abs(dx) && dy * e.movementY > 0)
      this.mark(dy < 0 ? '上' : '下', 'data-aim', 4)
    this.reveal()
    if (this.showing) this.visitor!.move(this.x, this.y)
  }

  private reveal() {
    if (
      this.step !== 1 ||
      this.showing ||
      !this.visitor ||
      this.seen.size < this.revealAfter ||
      !this.hall.naturalWidth
    )
      return
    this.visitor.show(this.x, this.y, this.hall)
    this.root.classList.add('encounter')
    this.showing = true
  }

  setVisitor(visitor: Visitor) {
    if (this.step > 1 || this.abort.signal.aborted) return
    this.visitor = visitor
    this.reveal()
  }

  progress(done: number, total: number) {
    this.meter.max = total
    this.meter.value = done
    this.status.textContent = done < total ? `正在载入场景　${done} / ${total}` : '正在准备场景'
  }

  loaded() {
    if (this.showing && this.step === 1) this.visitor?.redraw()
    this.ready = true
    this.status.textContent = '场景已就绪'
    this.meter.hidden = true
    this.meter.value = this.meter.max
    if (this.step === 4) this.close()
    return this.finished
  }

  private close() {
    try {
      sessionStorage.setItem(flag, 'done')
    } catch {
      /* private browsing */
    }
    this.stop()
    this.finish()
  }

  stop() {
    this.abort.abort()
    this.ambush?.dispose()
    this.visitor?.dispose()
    this.visitor = undefined
    this.root.remove()
  }
}
