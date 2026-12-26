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
  // Fights: the calm start, a failing hull, a hidden opponent, and the worst
  // moment, when a volley, a hit and two explosions fall together.
  const fights = {
    'fight calm': [{ danger: 0, hidden: false, low: false }, []],
    'fight low': [{ danger: 1, hidden: false, low: true }, []],
    'fight hidden': [{ danger: 0.4, hidden: true, low: false }, []],
    'fight arrivals': [{ danger: 0, hidden: false, low: false }, ['alert', 'arrive', 'arrive', 'arrive', 'arrive']],
    'fight worst': [{ danger: 1, hidden: false, low: true }, ['hull', 'struck', 'destroyed', 'destroyed', 'phaser', 'bolt', 'collapse']],
  }
  const beds = {}
  for (const [name, [mood, cues]] of Object.entries(fights)) {
    const sound = await import('/src/sound.js?fight=' + encodeURI(name))
    await sound.setAmbience(true)
    sound.battleSound(mood, 3)
    for (const cue of cues) sound.missionSound(cue, 0.5)
    beds[name] = loudness(await offline.startRendering())
  }
  const { cueNames } = await import('/src/sound.js')
  const result = {}
  for (const kind of cueNames) {
    const sound = await import('/src/sound.js?cue=' + kind)
    await sound.setAmbience(true)
    sound.missionSound(kind)
    result[kind] = loudness(await offline.startRendering())
  }
  // Both volumes act on a cue, half way down by 12 dB, and zero is silent.
  for (const [name, kind, volume] of [['volume missions', 'missions', 0.5], ['volume all', 'all', 0.5], ['volume off', 'all', 0]]) {
    const sound = await import('/src/sound.js?set=' + encodeURI(name))
    sound.setVolume(kind, volume)
    await sound.setAmbience(true)
    sound.missionSound('scanned')
    result[name] = loudness(await offline.startRendering())
  }
  for (const file of ['bridge', 'confirm', 'select', 'route', 'scan']) {
    const data = await (await fetch('/sound/v03/' + file + '.wav')).arrayBuffer()
    result['original ' + file] = loudness(await new OfflineAudioContext(1, 1, 44100).decodeAudioData(data))
  }
  return Object.assign(result, beds)
})
await browser.close()
await server.close()
for (const [name, { peak, level }] of Object.entries(levels))
  console.log(name.padEnd(17) + level.toFixed(1).padStart(6) + ' dB, peak ' + peak.toFixed(2))
for (const [name, { peak, level }] of Object.entries(levels)) {
  if (name.startsWith('original') || name.startsWith('volume')) continue
  if (name.startsWith('fight')) {
    assert(peak < 0.85, name + ' is close to clipping')
    // Present, but below the cues that tell the player something.
    if (!['fight worst', 'fight arrivals'].includes(name)) assert(level > -36 && level < levels.alert.level + 2, name + ' is out of balance')
    continue
  }
  assert(peak < 0.8, name + ' is close to clipping')
  assert(level > -38, name + ' is too quiet')
}
// The ambience adds a little to the cue, so the steps are not exact.
for (const name of ['volume missions', 'volume all']) assert(Math.abs(levels.scanned.level - levels[name].level - 12) < 2.5, name + ' is off')
assert.equal(levels['volume off'].peak, 0, 'Zero is silent')
console.log('Mission cues are audible and do not clip')
