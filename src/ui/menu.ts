import { touch, deviceDefaults, guidance, prefs } from './device'
import { cover, chapters } from './cover'
import { Lamplight } from './lamplight'
import { wardName, type WardSave } from '../game/wardPlan'
import type { Hospital } from '../game/hospital'
import { WardHud } from './wardHud'
import { MirrorHud } from './mirrorHud'
import { mirrorName, type MirrorSave } from '../game/mirrorPlan'
import type { Mirror } from '../game/mirror'
import { drawBoard } from './relay'
import { settingsSheet, controlSheet } from './options'
import { chapterTitle, fadeTitle, zh as l } from './text'
import { defaults, files, store } from '../game/config'
import type { Prison, Save } from '../game/prison'
const button = (name: string, id: string, disabled = false) =>
  '<button data-do="' + id + '" ' + (disabled ? 'disabled' : '') + '>' + name + '</button>'
type Screen =
  | 'home'
  | 'chapters'
  | 'settings'
  | 'controls'
  | 'credits'
  | 'pause'
  | 'end'
  | 'confirm'
  | 'wardConfirm'
  | 'mirrorConfirm'
export const formatTime = (s: number) =>
  Math.floor(s / 60)
    .toString()
    .padStart(2, '0') +
  '∶' +
  Math.floor(s % 60)
    .toString()
    .padStart(2, '0')
export class Menu {
  panel = document.querySelector<HTMLElement>('#panel')!
  hud = document.querySelector<HTMLElement>('#hud')!
  stack: Screen[] = []
  private returnTo: string[] = []
  light?: Lamplight
  lastPrompt = ''
  data: Save | null = null
  wardData: WardSave | null = null
  ward?: Hospital
  wardHUD = new WardHud(this.hud)
  lastChapter = 1
  mirrorData: MirrorSave | null = null
  mirror?: Mirror
  mirrorHUD = new MirrorHud(this.hud)
  startMirror: (load: boolean) => void = () => {}
  get continueMirror() {
    return (
      !!this.mirrorData &&
      !this.mirrorData.done &&
      (this.lastChapter === 3 || ((!this.data || this.data.done) && (!this.wardData || this.wardData.done)))
    )
  }
  get continueWard() {
    return (!this.data || this.data.done || this.lastChapter === 2) && !!this.wardData && !this.wardData.done
  }
  startWard: (load: boolean) => void = () => {}
  active = false
  locked = false
  warn = false
  play: (resume: boolean, load: boolean) => void = () => {}
  leave: () => void = () => {}
  changed: () => void = () => {}
  tick: () => void = () => {}
  constructor(public g: Prison) {
    document.addEventListener('fullscreenchange', () => {
      const b = this.panel.querySelector<HTMLButtonElement>('[data-do="full"]')
      if (!b) return
      const label = document.fullscreenElement ? l.exitfull : l.fullscreen
      if (b.classList.contains('full')) {
        b.title = label
        b.setAttribute('aria-label', label)
        b.querySelector('span')!.textContent = label
      } else b.textContent = label
    })
    this.panel.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button')
      if (e.target === this.panel && this.current === 'home') {
        const clue = this.light?.aim(e.clientX, e.clientY)
        if (!clue) return
        this.tick()
        this.panel.querySelector<HTMLButtonElement>('[data-do="chapters"]')?.focus()
        this.open('chapters')
        this.panel.querySelector<HTMLButtonElement>(`[data-chapter="${clue}"]`)?.focus()
        return
      }
      if (!b?.dataset.do || b.disabled) return
      this.tick()
      switch (b.dataset.do) {
        case 'mode':
          location.reload()
          break
        case 'start':
          if (this.data && !this.data.done && this.data.seconds > 1) this.open('confirm')
          else this.play(false, false)
          break
        case 'new':
          this.play(false, false)
          break
        case 'chapters':
          this.open('chapters')
          break
        case 'ward':
          this.startWard(true)
          break
        case 'mirror':
          this.startMirror(true)
          break
        case 'mirrorRestart':
          this.open('mirrorConfirm')
          break
        case 'mirrorNew':
          this.startMirror(false)
          break
        case 'firstLoad':
          this.play(false, true)
          break
        case 'wardRestart':
          this.open('wardConfirm')
          break
        case 'wardNew':
          this.startWard(false)
          break
        case 'load':
          if (this.continueMirror) this.startMirror(true)
          else if (this.continueWard) this.startWard(true)
          else this.play(false, true)
          break
        case 'resume':
          this.play(true, false)
          break
        case 'home':
          this.leave()
          this.open('home', true)
          break
        case 'controls':
          this.open('controls')
          break
        case 'settings':
          this.open('settings')
          break
        case 'credits':
          this.open('credits')
          break
        case 'reset':
          Object.assign(this.g.settings, deviceDefaults())
          this.draw('reset')
          break
        case 'back':
          this.back()
          break
        case 'full':
          void this.full()
          break
      }
    })
    this.panel.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement
      if (!(el.name in defaults)) return
      Object.assign(g.settings, { [el.name]: el.type === 'checkbox' ? el.checked : Number(el.value) })
      this.options()
    })
    // A layout change (e.g. returning from credits) can send pointerover
    // to a stationary cursor. Only deliberate motion changes menu focus.
    this.panel.addEventListener('pointermove', (e) => {
      if (!e.movementX && !e.movementY) return
      if (this.current === 'home' && this.light) {
        const hit = this.light.aim(e.clientX, e.clientY)
        const clue = e.target === this.panel && hit ? String(hit) : ''
        if (this.panel.dataset.clue !== clue) this.panel.dataset.clue = clue
      }
      const b = (e.target as HTMLElement).closest('nav button:not(:disabled)') as HTMLButtonElement
      if (b && document.activeElement !== b) {
        b.focus({ preventScroll: true })
        this.tick()
      }
    })
    this.panel.addEventListener('pointerleave', () => delete this.panel.dataset.clue)
    this.panel.addEventListener('focusin', (e) => {
      for (const node of this.panel.querySelectorAll('nav button'))
        node.classList.toggle('selected', node === e.target)
      if (this.current === 'chapters') {
        const chapter = (e.target as HTMLElement).dataset.chapter
        if (chapter) this.light?.preview(Number(chapter))
      }
    })
  }
  async full() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      const b = this.panel.querySelector<HTMLButtonElement>('[data-do="full"]')
      if (b) (b.querySelector('span') || b).textContent = touch ? '当前环境不支持全屏' : '请按 F11 切换全屏'
    }
  }
  options() {
    const s = this.g.settings
    store(prefs, s)
    for (const output of this.panel.querySelectorAll('output')) {
      const name = output.htmlFor.value as keyof typeof s
      const n = Number(s[name])
      const slider = this.panel.querySelector<HTMLInputElement>('#' + name)!
      slider.style.setProperty(
        '--filled',
        (100 * (n - Number(slider.min))) / (Number(slider.max) - Number(slider.min)) + '%',
      )
      output.value =
        name === 'fov' ? n + '°' : name === 'sensitivity' ? n.toFixed(2) : Math.round(n * 100) + '%'
    }
    this.changed()
  }
  get current() {
    return this.stack.at(-1)
  }
  get attract() {
    return this.stack[0] === 'home'
  }
  open(screen: Screen, clear = false) {
    if (clear) {
      this.stack = []
      this.returnTo = []
    } else this.returnTo.push((document.activeElement as HTMLElement)?.dataset.do || '')
    this.stack.push(screen)
    this.draw()
  }
  back() {
    if (this.stack.length > 1) {
      this.stack.pop()
      this.draw(this.returnTo.pop())
    } else if (this.current === 'pause') this.play(true, false)
  }
  navigate(e: KeyboardEvent) {
    if (this.panel.dataset.clue) delete this.panel.dataset.clue
    if (e.code === 'Escape') {
      e.preventDefault()
      this.back()
      return
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    const buttons = Array.from(this.panel.querySelectorAll<HTMLButtonElement>('button:enabled'))
    if (!buttons.length) return
    e.preventDefault()
    const prev = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1
    buttons[prev < 0 ? 0 : (prev + next + buttons.length) % buttons.length].focus()
  }
  draw(restore?: string) {
    this.light = undefined
    delete this.panel.dataset.clue
    this.mirrorHUD.last = ''
    this.wardHUD.signature = ''
    this.hud.innerHTML = ''
    this.lastPrompt = ''
    this.panel.className = this.current || ''
    this.panel.classList.toggle(
      'over-cover',
      this.attract && this.current !== 'home' && this.current !== 'chapters',
    )
    const s = this.g.settings
    const full = document.fullscreenElement ? l.exitfull : l.fullscreen
    let html = ''
    switch (this.current) {
      case 'home':
        html = cover(this, full)
        break
      case 'chapters':
        html = chapters(this)
        break
      case 'pause': {
        const active = this.mirror || this.ward || this.g
        const name = this.mirror ? mirrorName : this.ward ? wardName : l.chapter
        const ordinal = this.mirror ? '第三章' : this.ward ? '第二章' : '第一章'
        html = `<section class="paused">
          <h2><small>${ordinal}</small>${name}</h2>
          <p><span>${l.pause}</span>　<time>${formatTime(active.data.seconds)}</time></p>
          <nav aria-label="暂停菜单">
            ${button(l.resume, 'resume')}
            ${button(l.settings, 'settings')}
            ${button('操作说明', 'controls')}
            ${this.ward ? button('重玩第二章', 'wardRestart') : ''}
            ${this.mirror ? button('重玩第三章', 'mirrorRestart') : ''}
            ${button(l.main, 'home')}
          </nav>
        </section>`
        break
      }
      case 'mirrorConfirm':
        html =
          '<section><h2>重玩第三章？</h2><p>本章将从头开始，印记会改变。前两章存档保留。</p><div class="actions">' +
          button(l.cancel, 'back') +
          button(l.again, 'mirrorNew') +
          '</div></section>'
        break
      case 'wardConfirm':
        html =
          '<section><h2>重玩第二章？</h2><p>新的床号密码和陷阱将替换本章进度。第一章的存档会保留。</p><div class="actions">' +
          button(l.cancel, 'back') +
          button(l.again, 'wardNew') +
          '</div></section>'
        break
      case 'confirm':
        html =
          '<section><h2>' +
          l.restart +
          '</h2><p>' +
          l.confirm +
          '</p><div class="actions">' +
          button(l.cancel, 'back') +
          (this.continueWard || this.continueMirror ? button('继续第一章', 'firstLoad') : '') +
          button(l.again, 'new') +
          '</div></section>'
        break
      case 'settings':
        html = settingsSheet(s, full)
        break
      case 'controls':
        html = controlSheet()
        break
      case 'credits':
        html =
          '<section class="sheet"><h2>' +
          l.credits +
          '</h2><p>' + l.creator + '</p><p>《' +
          l.title +
          '》　' +
          l.chapterName +
          '　／　第二章　' +
          wardName +
          '　／　第三章　' +
          mirrorName +
          '</p>' +
          '<p>人体与骨骼基础　MakeHuman Community　CC0<br>环境材质　Poly Haven　CC0<br>角色与医院道具　Mint　CC0</p>' +
          '<p>声音　Horror Sound Library · Little Robot Sound Factory<br>www.littlerobotsoundfactory.com　CC BY 3.0<br>Monster Sound Effects Pack · Ogrebane　CC0<br>Horror Hit Soundpack 1 · psychhead_　CC0</p>' +
          '<p>渲染　Three.js　MIT<br><a href="./credits.txt" target="_blank" rel="noopener">完整素材来源与许可</a></p><div class="actions">' +
          button(l.back, 'back') +
          '</div></section>'
        break
      case 'end':
        if (this.mirror) {
          const save = this.mirror.data
          const run = [...save.prior, save],
            names = [l.chapter, wardName, mirrorName].slice(-run.length)
          const elapsed = run.reduce((n, d) => n + d.seconds, 0),
            deaths = run.reduce((n, d) => n + d.deaths, 0)
          html =
            '<section class="finale"><h2>' +
            (run.length === 3 ? '全篇通关' : '终章结束') +
            '<small>' + l.creator + '</small>' +
            '</h2><p class="epilogue">你屏住了呼吸。镜子里的人没有。</p><div class="stats"><span>本次用时<strong>' +
            formatTime(elapsed) +
            '</strong></span><span>失败次数<strong>' +
            deaths +
            '</strong></span></div><p class="tally">' +
            run
              .map((d, i) => names[i] + '　' + formatTime(d.seconds) + '　失败 ' + d.deaths + ' 次')
              .join('<br>') +
            '</p><nav>' +
            button(l.main, 'home') +
            button('重新开始游戏', 'start') +
            button('重玩第三章', 'mirrorNew') +
            button('制作人员与素材署名', 'credits') +
            '</nav></section>'
          break
        }
        if (this.ward) {
          const save = this.ward.data
          html =
            '<section><h2>第二章结束</h2><p>门合上了。黑暗里，另一个呼吸跟上了你的节奏。</p><div class="stats"><span>本章用时<strong>' +
            formatTime(save.seconds) +
            '</strong></span><span>失败次数<strong>' +
            save.deaths +
            '</strong></span><span>床号记录<strong>' +
            save.records.length +
            ' / 6</strong></span></div><nav>' +
            button(l.main, 'home') +
            button('重玩第二章', 'wardNew') +
            button(l.credits, 'credits') +
            '</nav></section>'
          break
        }
        html =
          '<section><h2>' +
          l.finished +
          '</h2><p>' +
          l.end +
          '</p><div class="stats"><span>用时<strong>' +
          formatTime(this.g.data.seconds) +
          '</strong></span><span>失败次数<strong>' +
          this.g.data.deaths +
          '</strong></span><span>记录<strong>' +
          this.g.data.records.length +
          ' / 5</strong></span></div><nav>' +
          button(l.main, 'home') +
          button(l.again, 'new') +
          button(l.credits, 'credits') +
          '</nav></section>'
    }
    this.panel.innerHTML = html
    const canvas = this.panel.querySelector<HTMLCanvasElement>('.lamplight')
    if (canvas) this.light = new Lamplight(canvas, s.noFlash)
    if (this.current === 'settings') this.options()
    const previous = restore && this.panel.querySelector<HTMLElement>(`button[data-do="${restore}"]:enabled`)
    const first = this.panel.querySelector<HTMLElement>('button:enabled, input, select')
    if (this.current !== 'home' && this.current !== 'settings') first?.setAttribute('data-primary', '')
    this.panel.scrollTop = 0
    if (previous) previous.focus()
    else first?.focus({ preventScroll: true })
  }
  updateHUD() {
    if (this.mirror) {
      this.mirrorHUD.draw(this.mirror, this.locked, this.warn)
      return
    }
    if (this.ward) {
      this.wardHUD.draw(this.ward, this.locked || touch, this.warn)
      return
    }
    const g = this.g
    if (this.hud.dataset.stage !== g.stage) this.hud.dataset.stage = g.stage
    if (g.stage === 'wake') {
      if (this.lastPrompt !== 'wake') {
        this.lastPrompt = 'wake'
        this.hud.innerHTML = chapterTitle('第一章', l.chapter)
      }
      fadeTitle(this.hud, g.time, 4.35)
      return
    }
    if (g.panel) {
      const signature = 'panel:' + g.data.tiles?.join('.') + '/' + g.cell
      if (this.lastPrompt !== signature) {
        if (!this.lastPrompt.startsWith('panel:'))
          this.hud.innerHTML =
            '<section id="relay"><h2></h2><canvas id="circuit" aria-label="转运闸配电盘"></canvas><p>' + (touch ? '轻点瓷钮旋转' : '<kbd>WASD</kbd>选择<kbd>E</kbd>旋转<kbd>Q</kbd>退出') + '</p></section>'
        this.hud.querySelector('h2')!.innerText = g.powered
          ? 'B 闸已通电'
          : '转动瓷钮，将左侧电源接到右侧 B 闸'
        drawBoard(this.hud.querySelector('canvas')!, g.data.tiles!, g.cell, g.powered)
        this.lastPrompt = signature
      }
      return
    }
    const msg =
      g.note >= 0
        ? 'record' + g.note
        : g.stage === 'death' && g.time > 1.63
          ? l.fail
          : g.action || (this.warn ? l.offline : g.hint || (!touch && !this.locked && g.free ? l.locked : ''))
    const state = [msg, g.free, g.settings.assist].join('/')
    if (state !== this.lastPrompt) {
      this.lastPrompt = state
      let content = ''
      if (g.note >= 0) {
        const [name, time, ...paras] = files[g.note]
        content =
          '<article class="record entry"><h2>' +
          name +
          '</h2><b>' +
          time +
          '</b>' +
          paras.map((t) => '<p>' + t + '</p>').join('') +
          '<b><kbd>E</kbd>' +
          (g.stage === 'search' && g.note === 0 && !g.data.keyStage ? '取下应急钥匙' : l.read) +
          '</b></article>'
      } else {
        if (g.free) content = '<span id="reticle"></span>'
        if (g.action)
          content +=
            '<div id="prompt">' +
            (g.mode || g.action === '拉开隔离门' ? (g.settings.assist ? l.hold : l.qte) : '') +
            '<kbd>E</kbd>' +
            g.action +
            (g.mode || g.action === '拉开隔离门' ? '<div class="meter"><i></i></div>' : '') +
            '</div>'
        else if (msg) content += '<div id="prompt"><small>' + guidance(msg) + '</small></div>'
      }
      this.hud.innerHTML = content
    }
    const meter = this.hud.querySelector('i')
    if (meter) {
      meter.style.transform = 'scaleX(' + g.q + ')'
      meter.parentElement!.classList.toggle('urgent', !!g.mode && g.mode.limit - g.time < 2.1)
    }
  }
}
