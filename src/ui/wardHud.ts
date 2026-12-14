import './ward.css'
import { touch, guidance } from './device'
import { beds, pad, wardName, tuning } from '../game/wardPlan'
import { clamp } from '../game/config'
import type { Hospital } from '../game/hospital'
import { chapterTitle, fadeTitle, zh } from './text'

const keyCodes = [
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
  'Digit9',
  'Backspace',
  'Digit0',
  'Enter',
]
const keys = keyCodes
  .map(
    (code, i) =>
      '<b data-key="' +
      code +
      '">' +
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '删除', '0', '确认'][i] +
      '</b>',
  )
  .join('')
function record(g: Hospital) {
  return (
    '<section class="record slip"><h3>夜班交接单</h3><div>留观病区 B　／　门禁复核</div>' +
    beds
      .map(
        (p) =>
          '<p><span>' +
          pad(p.bed) +
          ' 床</span><strong>' +
          (g.data.records.includes(p.bed) ? g.data.code[p.bed - 1] : '—') +
          '</strong></p>',
      )
      .join('') +
    '<div>依床号从小到大输入</div></section>'
  )
}
export class WardHud {
  signature = ''
  px = 0
  py = 0
  current = ''
  constructor(public el: HTMLElement) {}
  pointer(x: number, y: number, relative: boolean) {
    const pad = this.el.querySelector('.digitKeys')
    if (!pad) return
    const rect = pad.getBoundingClientRect()
    this.px = clamp(relative ? this.px + x : x - rect.left, 0, rect.width - 1)
    this.py = clamp(relative ? this.py + y : y - rect.top, 0, rect.height - 1)
    this.current =
      keyCodes[Math.floor((this.py * 4) / rect.height) * 3 + Math.floor((this.px * 3) / rect.width)]
    for (const b of pad.children) b.classList.toggle('lit', b.getAttribute('data-key') === this.current)
  }
  click(g: Hospital, e: MouseEvent, locked: boolean) {
    if (!locked) {
      const r = this.el.querySelector('.digitKeys')?.getBoundingClientRect()
      if (!r || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return
      this.pointer(e.clientX, e.clientY, false)
    }
    if (!this.current) return
    g.key(this.current, true)
    g.key(this.current, false)
  }
  draw(g: Hospital, locked: boolean, warn: boolean) {
    const el = this.el
    if (el.dataset.stage !== g.stage) el.dataset.stage = g.stage
    const st = g.stage,
      medical = st === 'infusion',
      gate = st === 'keypad',
      opening = medical && g.time < 3.36
    const msg =
      st === 'death' && g.time > 1.49
        ? (g.cause === 'body' ? '被困在水中' : g.cause === 'jam' ? '门被撞开了' : '水下的东西听见了你') +
          '　·　' +
          zh.fail
        : guidance(g.hint)
    const signature = [
      st,
      g.action,
      msg,
      g.promptKey,
      g.mode,
      g.settings.assist,
      g.showNotes,
      g.remaining,
      g.data.records.join(''),
      g.data.prefix,
      g.wrong > 0,
      opening,
      g.active,
      locked,
      warn,
    ].join('/')
    if (signature !== this.signature) {
      const fresh = !el.querySelector('.digitKeys')
      this.signature = signature
      let html = ''
      if (opening) html = chapterTitle('第二章', wardName)
      if ((medical && !opening && g.active < 0) || g.free || st === 'jam')
        html += '<span id="reticle"></span>'
      if (medical && !opening) html += '<div class="connection">还有 ' + g.remaining + ' 处连接</div>'
      if (g.showNotes) html += record(g)
      if (gate) {
        html +=
          '<section class="pinPanel"><div class="pinHead">B　／　隔离门</div><output>' +
          g.data.prefix.padEnd(6, '·') +
          '</output>' +
          '<div class="digitKeys">' +
          keys +
          '</div><span>' +
          (g.wrong > 0 ? '校验失败，请重新输入' : touch ? '按床号顺序输入' : '数字键输入　回车确认') +
          '</span>' +
          '<div class="meter urgent"><i></i></div><small><b class="seconds"></b>　' + (touch ? '撤回可保留输入' : '<kbd>E</kbd>撤回并保留输入') + '</small></section>'
      } else if (g.action || msg) {
        html +=
          '<div id="prompt">' +
          (g.action
            ? (g.mode ? (g.settings.assist ? zh.hold : zh.qte) : '') +
              '<kbd>' +
              g.promptKey +
              '</kbd>' +
              g.action
            : '') +
          (g.mode ? '<div class="meter"><i></i></div>' : '') +
          (msg ? '<div class="wardHint">' + msg + '</div>' : '') +
          '</div>'
      }
      if (warn || (!locked && !gate && (g.free || (medical && !opening))))
        html += '<div class="wardNotice">' + (warn ? zh.offline : zh.locked) + '</div>'
      el.innerHTML = html
      if (gate) {
        const rect = el.querySelector('.digitKeys')!.getBoundingClientRect()
        if (fresh) {
          this.px = rect.width * 0.5
          this.py = rect.height * 0.36
        }
        this.pointer(0, 0, true)
      }
    }
    if (gate) {
      const seconds = Math.max(0, Math.ceil(tuning.entryTime - g.time))
      const clock = el.querySelector<HTMLElement>('.seconds')!
      const text = seconds <= 3 ? '它来了　' + seconds + ' 秒' : seconds + ' 秒'
      if (clock.textContent !== text) clock.textContent = text
      clock.style.color = seconds <= 3 ? '#ff9076' : '#e9d6a4'
    }
    const meter = el.querySelector<HTMLElement>('.meter i')
    if (meter) meter.style.transform = 'scaleX(' + (gate ? 1 - g.danger : g.q) + ')'
    if (opening) fadeTitle(el, g.time, 3.2)
  }
}
