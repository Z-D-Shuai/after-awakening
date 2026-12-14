import './ui/style.css'
import type { Preflight } from './ui/preflight'

const loading = document.getElementById('loading')!
let check: Preflight | undefined

async function enter() {
  const mode = import.meta.env.MODE === 'tap' ? 'tap' : await (await import('./ui/choose')).choose()
  document.documentElement.dataset.experience = mode
  if (import.meta.env.MODE !== 'tap' && mode === 'desktop') {
    const { Preflight } = await import('./ui/preflight')
    const hall = document.createElement('div')
    hall.id = 'preflight'
    hall.setAttribute('aria-label', '入场检查')
    hall.innerHTML = '<img src="./assets/corridor.jpg" alt="" />'
    document.body.append(hall)
    check = new Preflight()
    loading.hidden = true
    new Image().src = './assets/portrait.jpg'
  }
  await (await import('./main')).start(check)
}

enter().catch((e) => {
  console.error(e)
  check?.stop()
  loading.hidden = false
  loading.id = 'error'
  loading.innerHTML = '场景资源载入失败。请检查网络或设备图形支持后重试。<button>重新载入</button>'
  loading.querySelector('button')!.onclick = () => location.reload()
})
