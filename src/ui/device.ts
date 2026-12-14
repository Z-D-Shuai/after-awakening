import { defaults, loadSettings, prefs as desktopPrefs } from '../game/config'

import { mobile } from '../game/profile'

export const touch = import.meta.env.MODE === 'tap'
  ? matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches)
  : mobile
export const prefs = mobile && import.meta.env.MODE !== 'tap' ? desktopPrefs + ':mobile' : desktopPrefs
if (touch) document.documentElement.classList.add('touch')
if (!document.fullscreenEnabled) document.documentElement.classList.add('no-full')

export function deviceDefaults() {
  return {
    ...defaults,
    lowBlood: mobile,
    ...(touch ? { quality: 0, assist: true, shake: 0.32, noFlash: true } : {}),
  }
}
export const initialSettings = () => loadSettings(prefs, deviceDefaults())

export function guidance(message: string) {
  if (!touch) return message
  return message
    .replace(/^(WASD|移动鼠标).+$/, '左摇杆移动，推到底奔跑　滑动画面转向')
    .replace('按住 Shift 奔跑', '摇杆推到底奔跑')
    .replace('按住 W', '向前推摇杆')
    .replace('按住 Tab 核对', '按住记录核对')
    .replace('空格跳', '跳')
}
