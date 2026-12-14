import { TITLE, CHAPTER, clamp } from '../game/config'
export const zh = {
  title: TITLE,
  chapter: CHAPTER,
  en: 'AFTER AWAKENING',
  start: '开始游戏',
  continue: '继续游戏',
  pause: '已暂停',
  resume: '返回游戏',
  settings: '游戏设置',
  credits: '制作人员',
  creator: '制作者　张大帅',
  main: '返回主菜单',
  back: '返回',
  reset: '恢复默认',
  again: '重新开始',
  finished: '第一章结束',
  cancel: '取消',
  content: '含恐怖、血腥及闪烁画面。可在设置中降低强度。',
  headphones: '建议佩戴耳机',
  fullscreen: '全屏',
  exitfull: '退出全屏',
  read: '收起',
  chapterName: '第一章　' + CHAPTER,
  qte: '连续按',
  hold: '按住',
  fail: '正在恢复检查点',
  note: '留观记录',
  locked: '点击画面恢复鼠标控制',
  lost: '图形设备中断，正在尝试恢复…',
  offline: '存档不可用，本次进度仅在当前页面保留',
  restart: '从头开始？',
  confirm: '将覆盖第一章的检查点。其他章节的存档保留。',
  end: '门后，再次传来心跳。',
  fallback: '请使用支持 WebGL 2 的桌面浏览器，开启硬件加速后重试。',
}
const wear =
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="scar" x="-14%" width="130%" y="-24%" height="152%"><feTurbulence type="fractalNoise" baseFrequency=".49 .19" numOctaves="3" seed="3" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="3.4" xChannelSelector="R" yChannelSelector="G" result="chalk"/><feColorMatrix in="grain" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 3 2 2 0 -2.2" result="grainMask"/><feComposite in="chalk" operator="in" in2="grainMask"/></filter></svg>'

export function titleMark(english = false) {
  const letters = [...zh.title].map((c) => '<b>' + c + '</b>').join('')
  return `${wear}<div class="brand">
    <h1 aria-label="${zh.title}">${letters}</h1>
    ${english ? '<span lang="en">' + zh.en + '</span>' : ''}
  </div>`
}

export function chapterTitle(ordinal: string, name: string) {
  return `<div class="chapter-title"><small>${ordinal}</small>${name}</div>`
}

export function fadeTitle(hud: HTMLElement, time: number, end: number) {
  const title = hud.querySelector<HTMLElement>('.chapter-title')
  if (title) title.style.opacity = String(clamp((time - 0.66) * 2) * clamp((end - time) * 1.8))
}
