import { mobile } from '../game/profile'
import { touch } from './device'
import { zh } from './text'
import type { Settings } from '../game/config'
import './options.css'

export function settingsSheet(s: Settings, full: string) {
  const slider = (key: keyof Settings, label: string, min = 0, max = 1, step = 0.01) =>
    `<label class="setrow">${label}<input name="${key}" id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}"><output for="${key}"></output></label>`
  const toggle = (key: keyof Settings, label: string) =>
    `<label class="toggle"><input type="checkbox" name="${key}" ${s[key] ? 'checked' : ''}>${label}</label>`
  const options = ['低', '中', '高']
    .map((level, i) => `<option value="${i}" ${s.quality === i ? 'selected' : ''}>${level}</option>`)
    .join('')
  return `<section class="sheet">
    <h2>${zh.settings}</h2>
    <div class="groups">
      <fieldset><legend>声音</legend>
        ${slider('master', '主音量')}
        ${slider('music', '音乐')}
        ${slider('effects', '音效')}
      </fieldset>
      <fieldset><legend>操作</legend>
        ${slider('sensitivity', touch ? '转向灵敏度' : '鼠标灵敏度', 0.2, 2.5, 0.05)}
        ${slider('shake', '镜头震动')}
        ${toggle('assist', touch ? '长按代替连点' : '长按 E 代替连按')}
      </fieldset>
      <fieldset><legend>画面</legend>
        ${slider('brightness', '亮度', 0.65, 1.65, 0.05)}
        ${slider('fov', '视野角度', 62, 92, 1)}
        ${slider('resolution', '渲染比例', 0.5, 1.2, 0.05)}
        <label class="setrow quality">画质<select name="quality">${options}</select></label>
      </fieldset>
      <fieldset><legend>辅助</legend>
        ${toggle('noFlash', '减少闪烁')}
        ${mobile ? '' : toggle('lowBlood', '降低血腥表现')}
        <button data-do="controls">操作说明</button>
      </fieldset>
    </div>
    <div class="actions">
      <button data-primary data-do="back">${zh.back}</button>
      <button data-do="full">${full}</button>
      <button data-do="reset">${zh.reset}</button>
    </div>
  </section>`
}

export function controlSheet() {
  const group = (title: string, items: string[][]) => `<fieldset><legend>${title}</legend>
    ${items.map(([key, description]) => `<div><kbd>${key}</kbd>${description}</div>`).join('')}
  </fieldset>`
  if (touch) return `<section class="sheet"><h2>触控操作</h2>
    <div class="groups">
      ${group('移动与观察', [['左摇杆','轻推行走，推到底奔跑'],['滑动画面','转动视角'],['转身','快速回头'],['跳跃','越过障碍或上岸']])}
      ${group('互动与解谜', [['互动','对准物品后轻点'],['抵门、挣脱','按提示长按或连点'],['面板','直接点选瓷钮、数字和印记'],['记录','按住查看床号'],['线索','切换镜厅提示']])}
    </div><div class="actions"><button data-do="back">返回</button></div></section>`
  return `<section class="sheet">
    <h2>操作说明</h2>
    <div class="groups">
      ${group('移动', [
        ['W A S D', '移动'],
        ['鼠标', '观察四周'],
        ['Shift', '按住奔跑'],
        ['空格', '跳跃'],
        ['Q', '回头'],
      ])}
      ${group('交互', [
        ['E', '交互、阅读或收起记录'],
        ['Tab', '查看床号记录'],
        ['F', '剧情交互'],
        ['H', '镜厅提示'],
        ['Esc', '暂停、返回'],
      ])}
      ${group('配电盘', [
        ['W A S D', '选择瓷钮'],
        ['E', '旋转'],
        ['Q', '退出'],
      ])}
      ${group('门禁与刻印', [
        ['鼠标 / 数字键', '选择'],
        ['退格', '删除门禁数字'],
        ['回车', '确认'],
        ['Q', '取消刻印'],
      ])}
    </div>
    <div class="actions"><button data-do="back">${zh.back}</button></div>
  </section>`
}
