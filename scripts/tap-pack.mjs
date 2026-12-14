// TapTap CLI expects one top-level game folder in the ZIP.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const root = 'output/tap-h5/'
const assets = root + 'assets/'
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const inventory = JSON.parse(fs.readFileSync('docs/ASSET_MANIFEST.json')).inventory
const tool =
  process.env.FFMPEG_PATH ||
  execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], {
    encoding: 'utf8',
  }).trim()
const run = (cmd, args) => execFileSync(cmd, args, { windowsHide: true, stdio: 'inherit' })
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const page = await browser.newPage()
// Use Chromium's native encoders to build smaller mip sources for the GPU.
async function jpeg(input, limit) {
  const str = await page.evaluate(
    async ({ data, limit }) => {
      const img = new Image()
      img.src = 'data:image/' + (data.startsWith('iVBOR') ? 'png' : 'jpeg') + ';base64,' + data
      await img.decode()
      const factor = Math.min(1, limit / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * factor)
      c.height = Math.round(img.height * factor)
      const ctx = c.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, c.width, c.height)
      return c.toDataURL('image/jpeg', 0.84).split(',')[1]
    },
    { data: input.toString('base64'), limit },
  )
  return Buffer.from(str, 'base64')
}
function pad(buf, fill = 0) {
  return Buffer.concat([buf, Buffer.alloc((4 - (buf.length % 4)) % 4, fill)])
}
function u32(...ints) {
  const buf = Buffer.alloc(ints.length * 4)
  ints.forEach((x, i) => buf.writeUInt32LE(x, i * 4))
  return buf
}
async function glb(input, id) {
  assert.equal(input.toString('ascii', 0, 4), 'glTF')
  assert.equal(input.readUInt32LE(4), 2)
  const end = 20 + input.readUInt32LE(12)
  const doc = JSON.parse(input.subarray(20, end))
  assert.equal(doc.buffers.length, 1)
  assert.equal(input.toString('ascii', end + 4, end + 7), 'BIN')
  const bin = input.subarray(end + 8)
  const images = new Map(doc.images.map((image) => [image.bufferView, image]))
  const shadow = ['Host', 'Orderly', 'Veil', 'Warden'].includes(id)
  // These four figures use the procedural silhouette material. Strip their
  // original surface images from the shipped GLBs, including unused bytes.
  if (shadow) {
    assert.ok(!doc.extensionsUsed && !doc.accessors.some((a) => a.sparse))
    doc.materials = doc.materials.map(({ name }) => ({ name }))
    delete doc.textures
    delete doc.samplers
    delete doc.images
  }
  const views = [],
    remap = new Map(),
    chunks = []
  let offset = 0
  for (const [i, view] of doc.bufferViews.entries()) {
    assert.equal(view.buffer, 0)
    const start = view.byteOffset || 0
    let data = bin.subarray(start, start + view.byteLength)
    assert.equal(data.length, view.byteLength)
    if (images.has(i)) {
      if (shadow) continue
      data = await jpeg(data, id === 'Patient' ? 768 : 512)
      images.get(i).mimeType = 'image/jpeg'
    }
    remap.set(i, views.length)
    views.push({ ...view, byteOffset: offset, byteLength: data.length })
    const chunk = pad(data)
    chunks.push(chunk)
    offset += chunk.length
  }
  for (const a of doc.accessors) {
    assert.ok(remap.has(a.bufferView))
    a.bufferView = remap.get(a.bufferView)
  }
  doc.bufferViews = views
  doc.buffers[0].byteLength = offset
  const json = pad(Buffer.from(JSON.stringify(doc)), 32)
  return Buffer.concat([
    u32(0x46546c67, 2, 28 + json.length + offset, json.length, 0x4e4f534a),
    json,
    u32(offset, 0x004e4942),
    ...chunks,
  ])
}
let before = 0
const manifest = []
try {
  for (const name of fs.readdirSync(assets)) {
    const file = assets + name,
      { ext, name: id } = path.parse(name)
    if (['.js', '.css'].includes(ext)) continue
    const input = fs.readFileSync(file)
    before += input.length
    if (id === 'portrait' || id.startsWith('ambush')) {
      fs.unlinkSync(file)
      continue
    }
    const record = inventory.find((r) => r.file === 'public/assets/' + name)
    assert.equal(record?.sha256, digest(input), name + ' source hash')
    let packaged = name
    if (ext === '.glb') fs.writeFileSync(file, await glb(input, id))
    else if (ext === '.jpg' && id !== 'corridor')
      fs.writeFileSync(file, await jpeg(input, id.endsWith('c') ? 768 : 512))
    else if (ext === '.ogg' || ext === '.wav') {
      packaged = id + '.mp3'
      run(tool, [
        '-loglevel',
        'error',
        '-nostdin',
        '-n',
        '-i',
        file,
        '-map_metadata',
        '-1',
        '-ac',
        '1',
        '-ar',
        '32000',
        '-b:a',
        '80k',
        assets + packaged,
      ])
      fs.unlinkSync(file)
    }
    const out = fs.readFileSync(assets + packaged)
    manifest.push({ source: record.file, packaged, bytes: out.length, sha256: digest(out) })
  }
} finally {
  await browser.close()
}
const credits = fs
  .readFileSync('public/credits.txt', 'utf8')
  .replace('血水医院', '积水医院')
  .replace('三章群像与入场走廊插画', '走廊插画')
  .replace(
    '模型基础　',
    'H5 版本压缩材质，移除追逐角色原贴图。下列 WAV、OGG 均转为同名 MP3。\n模型基础　',
  )
fs.writeFileSync(root + 'credits.txt', credits)
const version = JSON.parse(fs.readFileSync('package.json')).version
const zip = 'output/AfterAwakening-TapTap-H5-' + version + '.zip'
run('python', [
  '-c',
  `
import sys, zipfile, pathlib
folder=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for f in sorted(folder.rglob('*')):
        if f.is_file():
            z.write(f,f.relative_to(folder.parent).as_posix())
with zipfile.ZipFile(sys.argv[2]) as z:
    prefix=folder.name+'/'
    assert z.testzip() is None and prefix+'index.html' in z.namelist()
    for entry in z.namelist():
        assert entry.startswith(prefix)
        name=entry[len(prefix):]
        assert name in ('credits.txt','index.html') or name.startswith('assets/')
        assert not any(k in name for k in ('ambush','portrait','..'))
        assert z.read(entry)==(folder/name).read_bytes()
`,
  root,
  zip,
])
const result = {
  version,
  zip,
  before,
  after: manifest.reduce((n, a) => n + a.bytes, 0),
  zipBytes: fs.statSync(zip).size,
  sha256: digest(fs.readFileSync(zip)),
}
fs.mkdirSync('artifacts/tap', { recursive: true })
fs.writeFileSync('artifacts/tap/package.json', JSON.stringify({ ...result, manifest }, null, 2))
console.log(result)
