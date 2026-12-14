import { titleMark, zh } from './text'
import { wardName } from '../game/wardPlan'
import { mirrorName } from '../game/mirrorPlan'
import type { Menu } from './menu'
import './cover.css'

const names = [zh.chapter, wardName, mirrorName]
const lines = ['铁门那头，撞击声越来越近。', '水面一动，它就知道你在哪。', '镜子里，有人贴着你的背。']
const frame =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9V4h6M15 4h6v5M3 15v5h6M15 20h6v-5"/></svg>'
const scene = '<div class="portrait" aria-hidden="true"><canvas class="lamplight"></canvas></div>'

export function cover(menu: Menu, full: string) {
  const current = menu.continueMirror ? 2 : menu.continueWard ? 1 : menu.data && !menu.data.done ? 0 : -1
  const start = `<button data-do="start" ${current < 0 ? 'data-primary' : ''}>${zh.start}</button>`
  const resume = `<button data-do="load" aria-label="${zh.continue}" ${current < 0 ? 'disabled' : 'data-primary'}>
    <span>${zh.continue}</span>${current >= 0 ? '<small>' + names[current] + '</small>' : ''}</button>`
  return `${scene}
    <section class="homeSection">
      ${titleMark(true)}
      <nav aria-label="主菜单">
        ${current < 0 ? start + resume : resume + start}
        <button data-do="chapters">选择章节</button>
        <button data-do="settings">${zh.settings}</button>
        <button data-do="credits">${zh.credits}</button>
      </nav>
    </section>
    <div class="whispers" aria-hidden="true">${names.map((name) => '<p>' + name + '</p>').join('')}</div>
    ${import.meta.env.MODE === 'tap' ? '' : '<button class="switch-mode" data-do="mode">切换体验方式</button>'}
    <button class="full" aria-label="${full}" title="${full}" data-do="full">${frame}<span>${full}</span></button>`
}

export function chapters(menu: Menu) {
  const saves = [menu.data, menu.wardData, menu.mirrorData]
  const actions = [menu.data && !menu.data.done ? 'firstLoad' : 'new', 'ward', 'mirror']
  const list = names
    .map((name, i) => {
      const saved = saves[i]
      const status = saved ? (saved.done ? '已通关' : '继续') : ''
      const ordinal = '第' + '一二三'[i] + '章'
      return `<button data-do="${actions[i]}" data-chapter="${i + 1}" aria-label="${ordinal}　${name}" aria-describedby="line${i} whisper${i}">
      <small>${ordinal}</small>${name}
      <span id="line${i}" class="chapter-line">${status}</span>
    </button>`
    })
    .join('')
  return `${scene}<section class="chapter-list">
    <h2>选择章节</h2><nav aria-label="选择章节">${list}<button data-do="back">${zh.back}</button></nav>
    <div class="whispers">${lines.map((line, i) => '<p id="whisper' + i + '">' + line + '</p>').join('')}</div>
  </section>`
}
