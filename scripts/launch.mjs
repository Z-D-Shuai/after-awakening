import http from 'node:http'
import { spawn } from 'node:child_process'
import { createReadStream, appendFileSync, statSync, existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const tap = process.argv.includes('--tap')
const root = fileURLToPath(new URL(tap ? '../output/tap-h5/' : '../dist/', import.meta.url))
const logFile = fileURLToPath(new URL('../启动日志.log', import.meta.url))
const noOpen = process.argv.includes('--no-open')
const port = tap ? 5196 : 5188
const url = 'http://127.0.0.1:' + port + '/'
const log = (message) => {
  console.log(message)
  try {
    appendFileSync(logFile, '[' + new Date().toISOString() + '] ' + message + '\n')
  } catch {}
}
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
}
for (const name of [
  'index.html',
  ...(tap ? [] : ['mobile/Host.glb', 'mobile/hollow.mp3']),
  'assets/Host.glb',
  'assets/Patient.glb',
  'assets/Warden.glb',
  'assets/Orderly.glb',
  'assets/Veil.glb',
  tap ? 'assets/hollow.mp3' : 'assets/hollow.ogg',
  'assets/wheelchair_01.glb',
  'assets/iv-fluid-bag.glb',
  'assets/iv-infusion-pump.glb',
  'assets/oxygen-mask-with-tube.glb',
  'assets/metal-medicine-cabinet.glb',
  'assets/surgical-operating-light.glb',
  'assets/hospital-waiting-room-chairs.glb',
  'assets/hospital-gurney-stretcher.glb',
  'assets/hospital-bedside-cabinet.glb',
  'credits.txt',
]) {
  if (!existsSync(path.join(root, name))) {
    log('缺少运行资源 ' + name + '，请在项目目录执行 npm run ' + (tap ? 'package:tap' : 'build'))
    process.exit(1)
  }
}
function open() {
  log('在浏览器打开 ' + url)
  if (!noOpen)
    spawn('explorer.exe', [url], { stdio: 'ignore', windowsHide: true }).on('error', (err) =>
      log(err.message),
    )
}
const server = http.createServer((req, res) => {
  const fail = (code) => {
    res.writeHead(code)
    res.end()
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405)
  if (req.headers.host !== '127.0.0.1:' + port) return fail(403)
  const pathname = req.url.split('?')[0]
  if (pathname === '/__prison') {
    res.end('after-awakening-prison:1')
    return
  }
  const name = pathname === '/' ? 'index.html' : pathname.slice(1)
  if (!/^(?:(?:assets|mobile)\/)?[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(name)) return fail(404)
  const f = path.join(root, name),
    type = mime[path.extname(f)]
  const info = statSync(f, { throwIfNoEntry: false })
  if (!type || !info?.isFile()) return fail(404)
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(f)
    .on('error', (err) => {
      log(err.message)
      res.destroy()
    })
    .pipe(res)
})
server.on('error', async (err) => {
  if (err.code === 'EADDRINUSE') {
    try {
      const r = await fetch(url + '__prison', { redirect: 'error', signal: AbortSignal.timeout(1900) })
      if ((await r.text()) === 'after-awakening-prison:1') {
        const active = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(1900) })
        if (!active.ok || (await active.text()) !== readFileSync(path.join(root, 'index.html'), 'utf8')) {
          log(port + ' 端口正在运行其他版本。请先关闭旧版启动窗口，再重新启动。')
          process.exitCode = 1
          return
        }
        open()
        return
      }
    } catch {}
  }
  log('启动失败 ' + err.message + '。请检查本机 ' + port + ' 端口占用。')
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => {
  open()
  log('游戏运行中，请保留本窗口。结束试玩后可关闭窗口或按 Ctrl+C。')
})
