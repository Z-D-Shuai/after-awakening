import './ui/style.css'
import { Preflight } from './ui/preflight'

const loading = document.getElementById('loading')!
const check = new Preflight()
loading.hidden = true

// No dependency on the engine in the interactive entry bundle.
const game = import('./main')
const portrait = new Image()
portrait.src = './assets/portrait.jpg'
game
  .then(({ start }) => start(check))
  .catch((e) => {
    console.error(e)
    check.stop()
    loading.hidden = false
    loading.id = 'error'
    loading.innerHTML = '场景资源载入失败。请检查连接或从启动脚本进入。<button>重新载入</button>'
    loading.querySelector('button')!.onclick = () => location.reload()
  })
