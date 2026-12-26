// Renders every mission cue offline and compares it with the original
// interface sounds, so none is lost under the ambience or clips.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
const server = await createServer({
  server: { port: 5182, host: '127.0.0.1', hmr: false },
  logLevel: 'error',
})
await server.listen()
const page = await browser.newPage()
await page.goto(server.resolvedUrls.local[0] + 'THREE-LICENSE.txt')
const levels = await page.evaluate(async () => {
  function loudness(buffer) {
    const d = buffer.getChannelData(0),
      n = Math.round(buffer.sampleRate * 0.1)
    let peak = 0,
      sum = 0,
      best = 0
    for (let i = 0; i < d.length; i++) {
      peak = Math.max(peak, Math.abs(d[i]))
      sum += d[i] * d[i]
      if (i % n === n - 1) {
        best = Math.max(best, sum / n)
        sum = 0
      }
    }
    return { peak, level: 10 * Math.log10(best + 1e-12) }
  }
  // Skip the slow fade-in of the master gain.
  AudioParam.prototype.setTargetAtTime = function (value, at) {
    return this.setValueAtTime(value, at)
  }
  let offline
  window.AudioContext = function () {
    offline = new OfflineAudioContext(2, 44100 * 3.4, 44100)
    Object.defineProperty(offline, 'state', { value: 'running' })
    offline.resume = offline.suspend = async () => {}
    return offline
  }
  const { cueNames } = await import('/src/sound.js')
  const result = {}
  for (const kind of cueNames) {
    const sound = await import('/src/sound.js?cue=' + kind)
    await sound.setAmbience(true)
    sound.missionSound(kind)
    result[kind] = loudness(await offline.startRendering())
  }
  for (const file of ['bridge', 'confirm', 'select', 'route', 'scan']) {
    const data = await (await fetch('/sound/v03/' + file + '.wav')).arrayBuffer()
    result['original ' + file] = loudness(await new OfflineAudioContext(1, 1, 44100).decodeAudioData(data))
  }
  return result
})
await browser.close()
await server.close()
for (const [name, { peak, level }] of Object.entries(levels))
  console.log(name.padEnd(17) + level.toFixed(1).padStart(6) + ' dB, peak ' + peak.toFixed(2))
for (const [name, { peak, level }] of Object.entries(levels)) {
  if (name.startsWith('original')) continue
  assert(peak < 0.8, name + ' is close to clipping')
  assert(level > -38, name + ' is too quiet')
}
console.log('Mission cues are audible and do not clip')
