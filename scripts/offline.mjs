import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const read = (path) => readFileSync(resolve('dist', path), 'utf8')
let html = read('index.html')
const script = /<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/
const css = /<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/
let js = read(html.match(script)[1])
const style = read(html.match(css)[1])
// The recordings stay as they are in the repository. The single file carries
// them as FLAC, which is lossless and less than half the size.
function flac(path) {
  const packed = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-compression_level', '12', '-f', 'flac', '-'], { maxBuffer: 1 << 28 })
  if (packed.status === 0 && packed.stdout.length) return packed.stdout
  console.warn('Without ffmpeg, ' + path + ' stays uncompressed')
  return null
}
for (const folder of ['space', 'optics', 'sound/v03', 'ships']) {
  for (const file of readdirSync('dist/' + folder)) {
    if (!/\.(jpg|webp|wav|bin)$/.test(file)) continue
    const path = './' + folder + '/' + file
    const sound = file.endsWith('wav') && flac('dist/' + path)
    const mime = file.endsWith('bin') ? 'application/octet-stream' : sound ? 'audio/flac' : file.endsWith('wav') ? 'audio/wav' : file.endsWith('webp') ? 'image/webp' : 'image/jpeg'
    const encoded = (sound || readFileSync('dist/' + path)).toString('base64')
    if (!js.includes(path)) throw new Error('Missing asset reference ' + path)
    js = js.replaceAll(path, 'data:' + mime + ';base64,' + encoded)
  }
}
for (const file of ['bridge.webp', 'departure.webp']) {
  const poster = readFileSync('dist/' + file, 'base64')
  const src = 'src="./' + file + '"'
  if (!html.includes(src)) throw new Error('Missing ' + file)
  html = html.replace(src, () => 'src="data:image/webp;base64,' + poster + '"')
}
const cue = readFileSync('dist/arrival.m4a', 'base64')
if (!js.includes('./arrival.m4a')) throw new Error('Missing arrival cue')
js = js.replace('./arrival.m4a', () => 'data:audio/mp4;base64,' + cue)
const video = readFileSync('dist/opening.mp4', 'base64')
if (!js.includes('./opening.mp4')) throw new Error('Missing opening source')
js = js.replace('./opening.mp4', () => 'data:video/mp4;base64,' + video)
const legal = ['node_modules/three/LICENSE', 'public/space/CREDITS.txt', 'public/sound/CREDITS.txt']
  .map((p) => readFileSync(p, 'utf8'))
  .join('\n')
html = html
  .replace(script, () => '<script type="module">\n' + js.replaceAll('</script', '<\\/script') + '\n</script>')
  .replace(css, () => '<style>' + style + '</style>')
  .replace('</body>', () => '\n<!--\n' + legal + '\n-->\n</body>')
mkdirSync('deliverables', { recursive: true })
writeFileSync('deliverables/Enterprise-Bridge.html', html)
console.log('Offline walkthrough built, ' + (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + ' MiB')
