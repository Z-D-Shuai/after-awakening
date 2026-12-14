import type { Preflight } from './ui/preflight'
import { Sighting } from './world/sighting'
import { Hospital } from './game/hospital'
import { Mirror } from './game/mirror'
import { freshMirror, validMirror, mirrorName, mirrorSave } from './game/mirrorPlan'
import { freshWard, validWard, wardName, wardSave } from './game/wardPlan'
import { hitCell } from './ui/relay'
import { DefaultLoadingManager } from 'three'
import { touch, initialSettings, prefs } from './ui/device'
import { TouchControls } from './ui/touch'
import { View } from './world/view'
import { Mixer } from './audio/sound'
import { Prison, valid } from './game/prison'
import { read, store, saves, clamp, type Result } from './game/config'
import { Menu } from './ui/menu'
import { zh } from './ui/text'

const canvas = document.querySelector('canvas')!
const shade = document.getElementById('shade')!
const loading = document.getElementById('loading')!
function error(msg: string) {
  loading.id = 'error'
  loading.hidden = false
  loading.innerText = msg
  const retry = document.createElement('button')
  retry.textContent = '重新载入'
  retry.onclick = () => location.reload()
  loading.append(retry)
}
export async function start(check?: Preflight) {
  if (
    !window.WebGL2RenderingContext ||
    !canvas.getContext('webgl2', { antialias: !touch, powerPreference: 'high-performance', alpha: false })
  ) {
    check?.stop()
    error(zh.fallback)
    return
  }
  const g = new Prison(initialSettings()),
    menu = new Menu(g),
    audio = new Mixer()
  const view = new View(canvas, g)
  const hospital = new Hospital(g.settings)
  const mirror = new Mirror(g.settings)
  const chapterKey = 'after-awakening:last:v1'
  const active = () => menu.mirror ?? menu.ward ?? g
  function saveCurrent() {
    if (menu.mirror) mirror.save(mirror.data)
    else if (menu.ward) hospital.save(hospital.data)
    else g.save(g.data)
  }
  const wardData = read(wardSave)
  if (validWard(wardData)) menu.wardData = wardData
  const mirrorData = read(mirrorSave)
  if (validMirror(mirrorData)) menu.mirrorData = mirrorData
  menu.lastChapter = read(chapterKey) ?? 1
  const saved = read(saves)
  if (valid(saved)) menu.data = saved
  let last = 0,
    clock = 0,
    dead = false,
    wasLocked = false
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  if (reduced && !read(prefs))
    Object.assign(g.settings, { noFlash: true, shake: 0.12 })
  const controls = touch ? new TouchControls(menu, canvas, pause) : undefined
  function pause() {
    if (!menu.active) return
    controls?.clear()
    menu.active = false
    active().held.clear()
    audio.pause()
    if (document.pointerLockElement) document.exitPointerLock()
    menu.open('pause', true)
    saveCurrent()
  }
  function capture() {
    if (touch) return
    try {
      canvas.requestPointerLock()?.catch(() => {
        menu.locked = false
      })
    } catch {
      menu.locked = false
    }
  }
  let dx = 0,
    dy = 0
  canvas.addEventListener('click', (e) => {
    if (menu.active && menu.mirror?.stage === 'inscribe') {
      menu.mirrorHUD.click(mirror, e, menu.locked)
      return
    }
    if (menu.active && menu.ward?.stage === 'keypad') {
      menu.wardHUD.click(hospital, e, menu.locked)
      return
    }
    if (menu.active && active() === g && g.panel) {
      if (!document.pointerLockElement) {
        const r = document.getElementById('circuit')?.getBoundingClientRect()
        if (!r) return
        const i = hitCell((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
        if (i === -1) return
        g.cell = i
      }
      g.key('Enter', true)
      g.key('Enter', false)
      return
    }
    if (menu.active && !document.pointerLockElement) capture()
  })
  document.addEventListener('pointerlockchange', () => {
    menu.locked = document.pointerLockElement === canvas
    if (menu.locked && !menu.active) {
      document.exitPointerLock()
      return
    }
    if (!menu.locked && wasLocked) pause()
    wasLocked = menu.locked
  })
  document.addEventListener('mousemove', (e) => {
    if (menu.active && menu.mirror?.stage === 'inscribe') {
      if (menu.locked) menu.mirrorHUD.pointer(mirror, e.movementX, e.movementY, true)
      else menu.mirrorHUD.pointer(mirror, e.clientX, e.clientY, false)
      return
    }
    if (menu.active && menu.ward?.stage === 'keypad') {
      if (menu.locked) menu.wardHUD.pointer(e.movementX, e.movementY, true)
      else menu.wardHUD.pointer(e.clientX, e.clientY, false)
      return
    }
    if (!menu.active || !menu.locked || Math.abs(e.movementX) > 1300 || Math.abs(e.movementY) > 1000) return
    if (active() === g && g.panel) {
      dx += e.movementX
      dy += e.movementY
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 64) {
        const key =
          Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? 'ArrowRight'
              : 'ArrowLeft'
            : dy > 0
              ? 'ArrowDown'
              : 'ArrowUp'
        g.key(key, true)
        g.key(key, false)
        dx = dy = 0
      }
      return
    }
    dx = dy = 0
    const rate = g.settings.sensitivity * 0.00225
    active().turn(e.movementX * rate, e.movementY * rate)
  })
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || dead || preparing) return
    if (!menu.active) {
      if (!e.repeat) menu.navigate(e)
      return
    }
    if (e.code === 'Escape') {
      if (menu.mirror?.stage === 'inscribe') {
        mirror.key(e.code, true)
        return
      }
      if (active() === g && (g.panel || g.note >= 0)) {
        g.key(e.code, true)
        return
      }
      pause()
      return
    }
    if (menu.ward && ['Tab', 'Backspace', 'Enter'].includes(e.code)) e.preventDefault()
    if (menu.mirror && ['Tab', 'Backspace', 'Enter'].includes(e.code)) e.preventDefault()
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
    if (!e.repeat) active().key(e.code, true)
  })
  document.addEventListener('keyup', (e) => {
    if (menu.active) active().key(e.code, false)
  })
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  window.addEventListener('pagehide', () => {
    if (menu.active) saveCurrent()
  })
  window.addEventListener('resize', () => view.resize())
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    dead = true
    pause()
    check?.stop()
    error(zh.lost)
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const reset = () => {
    controls?.clear()
    active().held.clear()
    audio.clear()
    menu.active = false
    menu.locked = false
    wasLocked = false
    if (document.pointerLockElement) document.exitPointerLock()
  }
  function stopWithError(e: unknown) {
    if (dead) return
    dead = true
    console.error('关卡运行中断', active().stage, e)
    pause()
    error('游戏画面中断。请重新载入后从最近的检查点继续。')
  }
  function present() {
    shade.style.opacity = String(
      menu.mirror
        ? mirror.stage === 'inscribe'
          ? 0.67
          : mirror.fade
        : menu.ward
          ? hospital.fade
          : g.panel
            ? 0.72
            : g.note >= 0
              ? 0.52
              : g.fade,
    )
    menu.updateHUD()
    controls?.update()
    if (menu.mirror) {
      mirror.aspect = view.eye.aspect
      view.drawMirror(mirror)
    } else if (menu.ward) view.drawWard(hospital)
    else view.draw(false, clock)
  }
  let ready = false
  let preparing = false
  menu.play = async (resume, load) => {
    if (menu.active || preparing || dead) return
    try {
      if (!ready) {
        preparing = true
        loading.hidden = false
        menu.panel.inert = true
        audio.start()
        await scene
        preparing = false
        menu.panel.inert = false
        if (dead) return
        loading.hidden = true
      }
      if (!resume) {
        menu.mirror = undefined
        menu.ward = undefined
        canvas.setAttribute('aria-label', zh.chapter)
        g.reset(load && menu.data ? menu.data : undefined)
        g.save(g.data)
      }
      menu.active = true
      capture()
      audio.start()
      menu.locked = document.pointerLockElement === canvas
      menu.stack = []
      menu.draw()
      // Switch cameras in the click event, even if the menu animation was suspended.
      present()
      last = performance.now()
      if (document.hidden) pause()
    } catch (e) {
      stopWithError(e)
    }
  }
  const result = ({ seconds, deaths }: Result) => ({ seconds, deaths })
  function switchToWard(load: boolean, fromPrison = false) {
    const existing = menu.wardData
    let next = load && existing && !existing.done ? existing : freshWard()
    if (next !== existing && next.code === existing?.code) next = freshWard((next.seed + 1) >>> 0)
    menu.mirror = undefined
    if (fromPrison) next = { ...next, previous: result(g.data) }
    else if (!load && menu.ward) next.previous = menu.ward.data.previous
    menu.ward = hospital
    canvas.setAttribute('aria-label', wardName)
    hospital.reset(next)
    saveCurrent()
  }
  menu.startWard = (load) => {
    if (dead || menu.active) return
    switchToWard(load)
    menu.play(true, false)
  }
  function switchToMirror(load: boolean, fromHospital = false) {
    const existing = menu.mirrorData
    let next = load && existing && !existing.done ? existing : freshMirror()
    while (next !== existing && next.truth === existing?.truth)
      next = freshMirror((next.seed + 0x9e3779b9) >>> 0)
    if (fromHospital) {
      const prev = hospital.data.previous
      next = { ...next, prior: [...(prev ? [prev] : []), result(hospital.data)] }
    } else if (!load && menu.mirror && !menu.mirror.data.done) next.prior = menu.mirror.data.prior
    menu.ward = undefined
    menu.mirror = mirror
    canvas.setAttribute('aria-label', mirrorName)
    mirror.reset(next)
    saveCurrent()
  }
  menu.startMirror = (load) => {
    if (dead || menu.active) return
    switchToMirror(load)
    menu.play(true, false)
  }
  audio.onUnavailable = () => {
    const notice = document.createElement('div')
    notice.className = 'audioNotice'
    notice.setAttribute('role', 'status')
    notice.textContent = '声音暂不可用，已切换为无声模式'
    document.body.append(notice)
    setTimeout(() => notice.remove(), 4100)
  }
  menu.tick = () => {
    if (menu.active || menu.attract) audio.play('tick', undefined, undefined, 0.14)
  }
  menu.changed = () => view.resize()
  menu.leave = () => {
    reset()
    menu.mirror = undefined
    menu.ward = undefined
    g.reset()
    shade.style.opacity = '0'
  }
  hospital.sound = audio.play
  hospital.resetAudio = audio.clear
  hospital.save = (data) => {
    menu.wardData = structuredClone(data)
    menu.lastChapter = 2
    menu.warn = !store(wardSave, data) || !store(chapterKey, 2)
  }
  g.save = (data) => {
    menu.lastChapter = 1
    store(chapterKey, 1)
    menu.data = structuredClone(data)
    menu.warn = !store(saves, data)
  }
  g.sound = audio.play
  mirror.sound = audio.play
  mirror.resetAudio = audio.clear
  mirror.save = (data) => {
    menu.lastChapter = 3
    menu.mirrorData = structuredClone(data)
    menu.warn = !store(mirrorSave, data) || !store(chapterKey, 3)
  }
  g.resetAudio = audio.clear
  if (!check) {
    menu.open('home', true)
    loading.hidden = true
  }
  const previous = DefaultLoadingManager.onProgress
  DefaultLoadingManager.onProgress = (_, done, total) => {
    if (check) check.progress(done, total)
    else if (!dead) loading.textContent = '正在准备场景　' + done + ' / ' + total
  }
  const scene = view
    .load(check ? (model) => check.setVisitor(new Sighting(view.render, model, reduced)) : undefined)
    .then(() => {
      ready = true
      document.body.dataset.ready = 'true'
    })
    .finally(() => {
      DefaultLoadingManager.onProgress = previous
    })
  audio.preload()
  if (check) {
    await scene
    if (dead) return
    view.draw(true, 0)
    await check.loaded()
    if (dead) return
    menu.open('home', true)
  }
  function advance(now: number) {
    const delta = clamp((now - last) * 0.001, 0, 0.1)
    last = now
    if (menu.light) menu.light.draw(now)
    if (menu.active) {
      mirror.aspect = view.eye.aspect
      clock += delta
      let pending = delta
      while (pending > 0) {
        const dt = Math.min(pending, 1 / 120)
        active().tick(dt)
        pending -= dt
      }
      if (active() === g && g.stage === 'end') {
        switchToWard(true, true)
        present()
        last = performance.now()
      } else if (menu.ward?.stage === 'end') {
        switchToMirror(true, true)
        present()
        last = performance.now()
      } else if (active().stage === 'end') {
        shade.style.opacity = '1'
        menu.updateHUD()
        reset()
        audio.pause()
        menu.open('end', true)
      } else {
        present()
        audio.update(active())
      }
    }
  }
  let lastAnimation = performance.now()
  // A 90/120 Hz phone should not render extra full scenes between 60 Hz deadlines.
  let nextDraw = 0
  function frame(now: number) {
    if (dead) return
    try {
      lastAnimation = performance.now()
      if (now >= last && (!touch || !menu.active || now + 0.8 >= nextDraw)) {
        if (touch && menu.active) {
          const interval = 1000 / 60
          nextDraw = (now - nextDraw >= interval ? now : nextDraw) + interval
        } else nextDraw = 0
        advance(now)
      }
      requestAnimationFrame(frame)
    } catch (e) {
      stopWithError(e)
    }
  }
  // Some window/overlay transitions can stop delivering animation callbacks.
  // Advance only foreground play until callbacks resume, never start a second RAF chain.
  function checkFrames() {
    if (dead) return
    const now = performance.now()
    if (menu.active && !document.hidden && now - lastAnimation > 500) {
      try {
        advance(now)
      } catch (e) {
        stopWithError(e)
        return
      }
      setTimeout(checkFrames, 32)
    } else setTimeout(checkFrames, 250)
  }
  checkFrames()
  requestAnimationFrame(frame)
  await scene
}
