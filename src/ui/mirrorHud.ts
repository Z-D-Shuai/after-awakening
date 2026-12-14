import { touch } from './device'
import { clamp } from '../game/config'
import { glyphs, mirrorName } from '../game/mirrorPlan'
import type { Mirror } from '../game/mirror'
import { chapterTitle, fadeTitle, zh } from './text'
import './mirror.css'

const grid = glyphs
  .map(
    ([name, path], i) =>
      `<button type="button" data-mark="${i}" aria-label="${name}"><small>${i + 1}</small><svg viewBox="0 0 100 100"><path d="${path}"/></svg></button>`,
  )
  .join('')
const panel = `<section id="seal"><header>留 观　／　017</header><h2>在镜上留下印记</h2>
<div class="marks">${grid}</div>
<p>${touch ? '轻点印记后确认' : '数字键选择，回车确认'}</p>
<footer><button data-mark="cancel">${touch ? '' : 'Q　'}收手</button><button data-mark="confirm" disabled>确认刻印</button></footer></section><span id="tip"></span>`

export class MirrorHud {
  last = ''
  hud: HTMLElement
  x = 0
  y = 0
  constructor(hud: HTMLElement) {
    this.hud = hud
  }
  pointer(g: Mirror, x: number, y: number, locked: boolean) {
    this.x = clamp(locked ? this.x + x : x, 0, innerWidth)
    this.y = clamp(locked ? this.y + y : y, 0, innerHeight)
    const tip = this.hud.querySelector<HTMLElement>('#tip')
    if (tip) {
      tip.style.transform = 'translate(' + this.x + 'px,' + this.y + 'px)'
      tip.hidden = !locked
    }
    const id = this.hit()
    if (id && Number.isInteger(+id)) g.cursor = +id
    for (const b of this.hud.querySelectorAll<HTMLElement>('#seal footer button'))
      b.classList.toggle('aim', b.dataset.mark === id)
  }
  hit() {
    for (const el of this.hud.querySelectorAll<HTMLElement>('#seal button')) {
      const r = el.getBoundingClientRect()
      if (this.x >= r.left && this.x <= r.right && this.y >= r.top && this.y <= r.bottom)
        return el.dataset.mark
    }
  }
  click(g: Mirror, e: MouseEvent, locked: boolean) {
    if (!locked) this.pointer(g, e.clientX, e.clientY, false)
    const id = this.hit()
    if (id === 'cancel') {
      g.key('KeyQ', true)
      g.key('KeyQ', false)
    } else if (id === 'confirm') g.confirm()
    else if (id) g.select(+id)
  }
  draw(g: Mirror, locked: boolean, warn: boolean) {
    const hud = this.hud
    if (hud.dataset.stage !== g.stage) hud.dataset.stage = g.stage
    if (g.stage === 'inscribe') {
      this.last = ''
      if (!hud.querySelector('#seal')) {
        hud.innerHTML = panel
        this.x = innerWidth * 0.5
        this.y = innerHeight * 0.5
        this.pointer(g, 0, 0, true)
        g.cursor = 0
      }
      hud.querySelector<HTMLElement>('#tip')!.hidden = !locked
      hud.querySelectorAll('.marks button').forEach((b, i) => {
        b.classList.toggle('aim', i === g.cursor)
        b.setAttribute('aria-pressed', String(i === g.selected))
      })
      hud.querySelector<HTMLButtonElement>('[data-mark=confirm]')!.disabled = g.selected < 0
      return
    }
    let html = ''
    if (g.stage === 'stir') {
      this.last = ''
      if (!hud.querySelector('.chapter-title')) hud.innerHTML = chapterTitle('第三章', mirrorName)
      fadeTitle(hud, g.time, 3)
      return
    }
    html = '<div id="prompt" class="mirrorCaption">第三章　' + mirrorName + '</div>'
    if (g.free) {
      html = '<span id="reticle"></span>'
      const { lights, cp } = g.data
      const dual = g.observed === 3 && g.symbol >= 0
      const lamp = lights === 1 ? '东廊 Ⅲ' : lights === 2 ? '西廊 Ⅱ' : '两侧回廊'
      const instruction =
        lights !== 3
          ? g.pane > 0 && !(lights & g.pane)
            ? '站稳，看清镜中人的额头'
            : lights === 0
              ? '沿铜线走进两侧回廊，照亮 Ⅱ、Ⅲ 号镜'
              : '一侧烛火已亮　慢慢转身，去' + lamp + ' 号镜'
          : dual
            ? '真印已显　记住镜中额头的金色印记'
            : cp === 2
              ? '已见真印　到任意镜前刻印'
              : g.z > 4
                ? '两侧烛火已亮　慢慢转身，沿中廊前往 Ⅰ 号镜前的铜环'
                : g.observed === 1
                  ? '镜中白印在变　稍向右看，把双影也留在眼前'
                  : g.observed === 2
                    ? '还少了镜中人　向左看'
                    : '站进铜环中央，同时看见镜中人与右墙双影'
      const action =
        g.reach >= 0 && (dual || cp === 2 || g.hint)
          ? '<kbd>E</kbd>' + (dual || cp === 2 ? '刻下真印' : '尝试刻印')
          : ''
      const show =
        g.hint || dual || g.pane > 0 || g.age - g.lampsChanged < 5 || g.age < 11 || g.z < 4 || g.age % 22 < 6
      const msg = warn
        ? zh.offline
        : !locked && !touch
          ? zh.locked
          : [show ? instruction : '', action || (!touch && !show ? '<kbd>H</kbd>查看线索' : '')]
              .filter(Boolean)
              .join('<br>')
      if (msg) html += '<div id="prompt">' + msg + '</div>'
    }
    if (g.stage === 'death' && g.time > 1.45) html = '<div id="prompt">' + zh.fail + '</div>'
    if (this.last !== html) hud.innerHTML = this.last = html
  }
}
