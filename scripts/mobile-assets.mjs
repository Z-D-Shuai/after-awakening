import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const files = JSON.parse(readFileSync('docs/MOBILE_ASSETS.json', 'utf8'))
mkdirSync('dist/mobile', { recursive: true })
for (const { packaged, sha256 } of files) {
  assert.match(packaged, /^[\w-]+\.(glb|jpg|mp3)$/)
  const path = 'mobile/' + packaged
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), sha256, path)
  copyFileSync(path, 'dist/' + path)
}
console.log('Mobile assets verified:', files.length)
