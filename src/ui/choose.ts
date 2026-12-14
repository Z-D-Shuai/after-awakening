import { titleMark } from './text'
import './choose.css'

const keyboard = '<rect x="1.5" y="7" width="31" height="20" rx="2"/><path d="M6 12h1m4 0h1m4 0h1m4 0h1m4 0h1M6 17h1m4 0h1m4 0h1m4 0h1m4 0h1M10 22h14"/><rect x="37" y="6" width="12" height="22" rx="6"/><path d="M43 10v4"/>'
const phone = '<rect x="4" y="5" width="42" height="24" rx="4"/><path d="M41 14v6M12 17h6m-3-3v6"/><circle cx="29" cy="19" r="1.5"/><circle cx="34" cy="14" r="1.5"/>'
const icon = (shape: string) => `<svg aria-hidden="true" viewBox="0 0 50 34" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">${shape}</svg>`

export function choose() {
  const root = document.createElement('section')
  root.id = 'choose'
  root.setAttribute('aria-labelledby', 'choice-title')
  root.innerHTML = `<div>
    ${titleMark(true)}
    <h2 id="choice-title">选择体验方式</h2>
    <div class="modes">
      <button data-mode="desktop">${icon(keyboard)}<span>电脑版<small>键盘与鼠标</small></span></button>
      <button data-mode="mobile">${icon(phone)}<span>手机版<small>横屏触控</small></span></button>
    </div>
    <p>含追逐、突发惊吓与闪烁画面。建议先调低音量。</p>
  </div>`
  document.body.append(root)
  const buttons = [...root.querySelectorAll('button')]
  const preferred = matchMedia('(pointer: coarse)').matches ? 1 : 0
  buttons[preferred].focus({ preventScroll: true })
  root.onkeydown = (event) => {
    if (event.key.startsWith('Arrow')) {
      event.preventDefault()
      buttons[document.activeElement === buttons[0] ? 1 : 0].focus()
    }
  }
  return new Promise<'desktop' | 'mobile'>((resolve) => {
    for (const b of buttons) {
      b.onclick = () => {
        root.remove()
        resolve(b.dataset.mode === 'mobile' ? 'mobile' : 'desktop')
      }
    }
  })
}
