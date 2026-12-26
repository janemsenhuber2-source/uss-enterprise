import {
  airBuffer,
  bridgeBed,
  interaction,
  scheduleDrive,
  abortDrive,
  duckAmbience,
  restoreAmbience,
} from './drive-audio.js'
import { threshold } from './layout.js'
// Preload the musical cue. The audio graph starts on a user gesture.
let ctx,
  master,
  output,
  cues,
  requested = false
// What the player chose in the pause menu, from 0 to 1. Everything passes
// `all`; the stations and fights also pass `missions`.
const volumes = { all: 1, missions: 1 }
// Hearing is far from linear, so the middle of a slider should sound like it.
const loud = (volume) => volume * volume
let sampleTimer
export function setVolume(kind, volume) {
  volumes[kind] = Math.max(0, Math.min(1, volume))
  if (arrival) arrival.volume = loud(volumes.all)
  const node = kind === 'all' ? output : cues
  node?.gain.setTargetAtTime(loud(volumes[kind]), ctx.currentTime, 0.02)
}
// The game is paused while its volume is set, so the ship is heard for a
// moment. A warp on hold stays silent, because its clock must not move.
export function sampleVolume() {
  if (!ctx || !requested || !gamePaused || flight || document.hidden) return
  clearTimeout(sampleTimer)
  ctx.resume().then(() => {
    if (!gamePaused) return
    voice('scanned', missionBus())
    clearTimeout(sampleTimer)
    sampleTimer = setTimeout(() => {
      if (gamePaused) ctx.suspend().catch(() => {})
    }, 900)
  }).catch(() => {})
}
let suspendTimer,
  gamePaused = false,
  resumeCue = false
export function pauseSound() {
  if (flight) flight.hold = flightTime()
  gamePaused = true
  if (flight) stopArrival()
  resumeCue = !!arrival && !arrival.paused && !arrival.ended
  arrival?.pause()
  if (ctx && (requested || flight)) ctx.suspend().catch(() => {})
}
export function resumeSound() {
  clearTimeout(sampleTimer)
  gamePaused = false
  if (flight) {
    flight.wallOrigin = performance.now() / 1000 - flight.hold
    flight.hold = null
  }
  if (requested) mix().catch(() => {})
  else if (flight && ctx) ctx.resume().catch(() => {})
  if (resumeCue && requested) arrival.play().catch(() => {})
  resumeCue = false
}
function gain(level, destination) {
  const out = ctx.createGain()
  out.gain.value = level
  out.connect(destination)
  return out
}

function filter(source, type, frequency, q) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  source.connect(node)
  return node
}

let room,
  nightWatch = false,
  stopAction,
  airflow,
  arrival,
  background,
  stopDrive,
  flight = null,
  fadeFrame
export function prepareArrival() {
  arrival = new Audio()
  arrival.id = 'arrivalCue'
  document.body.appendChild(arrival)
  arrival.preload = 'auto'
  arrival.src = './arrival.m4a'
  arrival.volume = loud(volumes.all)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !arrival.paused) stopArrival()
  })
}
export function playArrival() {
  if (!arrival) return
  cancelAnimationFrame(fadeFrame)
  arrival.volume = loud(volumes.all)
  arrival.currentTime = 0
  arrival.play().catch(() => {})
}
export function stopArrival() {
  cancelAnimationFrame(fadeFrame)
  arrival?.pause()
}

export function doorSound() {
  if (!ctx || !requested) return
  const now = ctx.currentTime
  const seal = ctx.createBufferSource()
  seal.buffer = airflow
  const filterNode = filter(seal, 'bandpass', 1750, 1.4)
  filterNode.frequency.exponentialRampToValueAtTime(290, now + 1.23)
  const env = gain(0, master)
  env.gain.setValueAtTime(0, now)
  env.gain.linearRampToValueAtTime(0.15, now + 0.22)
  env.gain.exponentialRampToValueAtTime(0.044, now + 0.96)
  env.gain.linearRampToValueAtTime(0, now + 1.25)
  filterNode.connect(env)
  seal.start(now, 0, 1.26)
  for (const [offset, start, end, amp, duration] of [
    [0, 358, 172, 0.048, 0.083],
    [0.051, 585, 420, 0.012, 0.11],
    [0.18, 118, 62, 0.046, 1.07],
    [1.12, 291, 171, 0.022, 0.12],
    [1.18, 96, 42, 0.064, 0.17],
  ]) {
    const at = now + offset,
      tone = ctx.createOscillator()
    const g = gain(0, master)
    tone.frequency.setValueAtTime(start, at)
    tone.frequency.exponentialRampToValueAtTime(end, at + duration)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(amp, at + 0.014)
    g.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    tone.connect(g)
    tone.start(at)
    tone.stop(at + duration)
  }
}

export function setNightWatch(enabled) {
  nightWatch = Boolean(enabled)
  room?.setNight(nightWatch)
}

let cabinTarget
export function audioPosition(camera, aperture = 1) {
  if (!requested || document.hidden || !room) return
  const target = camera.position.z > threshold ? 0.44 + 0.56 * aperture : 1
  if (target !== cabinTarget) {
    room.cabin.gain.setTargetAtTime(target, ctx.currentTime, 0.28)
    cabinTarget = target
  }
}

async function mix() {
  clearTimeout(suspendTimer)
  if (!ctx) return false
  if (gamePaused) return requested
  if (!requested || document.hidden) {
    // Mute quickly even in the milliseconds preceding a pressure front.
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.006)
    suspendTimer = setTimeout(() => {
      if ((!requested && !flight) || document.hidden) ctx.suspend().catch(() => {})
    }, 460)
    return false
  }
  await ctx.resume()
  if (gamePaused) return requested
  if (ctx.state !== 'running' || !requested || document.hidden) return false
  if (flight && !stopDrive && !flight.cancelled) startDrive()
  master.gain.setTargetAtTime(0.8, ctx.currentTime, flight ? 0.035 : 0.19)
  return true
}

export async function setAmbience(enabled) {
  requested = Boolean(enabled)
  if (!requested) {
    stopAction?.(gamePaused ? 0 : 0.016)
    stopAction = null
    gamePaused = resumeCue = false
    stopArrival()
  }
  try {
    if (requested && !ctx) {
      const Context = window.AudioContext || window.webkitAudioContext
      ctx = new Context()
      ctx.addEventListener('statechange', handleDeviceChange)
      output = gain(loud(volumes.all), ctx.destination)
      master = gain(0, output)
      cues = gain(loud(volumes.missions), master)
      background = gain(1, master)
      airflow = airBuffer(ctx)
      room = bridgeBed(ctx, background, nightWatch)
      document.addEventListener('visibilitychange', () => mix().catch(() => {}))
    }
    return await mix()
  } catch {
    requested = false
    return false
  }
}

// A device interruption (e.g. a phone call) can suspend Web Audio without
// hiding the page. Leave a paused game alone. Otherwise continue silently
// and seek on recovery so an old pressure wave cannot play over arrival.
function handleDeviceChange() {
  if (!flight || gamePaused || document.hidden) return
  if (ctx.state === 'running') {
    if (requested && !stopDrive && !flight.cancelled) startDrive()
  } else if (flight.audioOrigin !== null) {
    flight.wallOrigin = performance.now() / 1000 - flightTime()
    flight.audioOrigin = null
    stopDrive?.(0)
    stopDrive = null
    restoreAmbience(background.gain, ctx.currentTime)
  }
}

// Absolute transport, independent of frame count. A muted crossing can
// start on wall time and hand off to Web Audio at exactly the current offset.
export function flightTime() {
  if (!flight) return 0
  if (flight.hold !== null) return flight.hold
  if (flight.audioOrigin !== null) return ctx.currentTime - flight.audioOrigin
  return performance.now() / 1000 - flight.wallOrigin
}
let lastAction = -1, lastKind
export function playAction(kind) {
  if (!ctx || !requested || gamePaused || (flight && kind !== 'rise' && kind !== 'sit') || document.hidden) return
  if (kind === lastKind && ctx.currentTime - lastAction < 0.09) return
  lastAction = ctx.currentTime
  lastKind = kind
  stopAction?.(0.018)
  stopAction = interaction(ctx, background, airflow, kind)
}
// The lift cue belongs to exploration only. Fade it when plotting a course,
// and stop it on engage even on devices with read-only media volume.
export function fadeEntryCue() {
  if (arrival && !arrival.paused) {
    const start = arrival.currentTime
    const fade = () => {
      if (arrival.paused) return
      const x = Math.max(0, 1 - (arrival.currentTime - start) / 0.52)
      arrival.volume = Math.min(1, x * x) * loud(volumes.all)
      if (!x) stopArrival()
      else fadeFrame = requestAnimationFrame(fade)
    }
    fade()
  }
}
export function engageSound(extra = 0) {
  stopArrival()
  stopAction?.(0.018)
  stopAction = null
  flight = { extra, wallOrigin: performance.now() / 1000, audioOrigin: null, hold: null, cancelled: false }
  if (ctx && requested && ctx.state === 'running') startDrive(true)
}
function startDrive(initial = false) {
  const offset = initial ? 0 : flightTime()
  const now = ctx.currentTime
  flight.audioOrigin = now - offset
  duckAmbience(background.gain, now, offset, flight.extra)
  stopDrive = scheduleDrive(ctx, master, now, offset, flight.extra)
}
export function releaseSound() {
  flight.cancelled = true
  if (!ctx) return
  if (requested) stopDrive = abortDrive(ctx, master, stopDrive, flightTime())
  else {
    stopDrive?.(0)
    stopDrive = null
  }
  restoreAmbience(background.gain, ctx.currentTime)
}
export function endFlightSound() {
  stopArrival()
  stopDrive?.(ctx?.state === 'suspended' ? 0 : 0.045)
  stopDrive = null
  flight = null
  if (!ctx) return
  restoreAmbience(background.gain, ctx.currentTime)
  if (!requested) mix().catch(() => {})
}

// Short synthesized cues for the stations. Each voice is
// [wave, start Hz, end Hz, level, delay, seconds]; "air" is filtered noise.
const voices = {
  phaser: [['sawtooth', 920, 610, 0.05, 0, 0.42], ['sine', 1840, 1230, 0.05, 0, 0.42]],
  destroyed: [['sawtooth', 920, 610, 0.05, 0, 0.3], ['air', 900, 60, 0.4, 0.16, 1.1], ['sine', 92, 32, 0.24, 0.16, 0.9]],
  bolt: [['triangle', 420, 170, 0.045, 0, 0.24]],
  shield: [['sine', 310, 190, 0.14, 0, 0.5], ['air', 2400, 700, 0.09, 0, 0.35]],
  hull: [['air', 520, 70, 0.42, 0, 0.6], ['sine', 74, 38, 0.3, 0, 0.55]],
  miss: [['air', 1500, 380, 0.07, 0, 0.45]],
  alert: [0, 0.62, 1.24].map((at) => ['triangle', 392, 587, 0.09, at, 0.46]),
  blast: [['air', 760, 110, 0.17, 0, 0.4], ['sine', 96, 46, 0.12, 0, 0.35]],
  ruin: [['air', 900, 45, 0.4, 0, 2.3], ['sine', 90, 27, 0.26, 0, 1.9], ['sine', 640, 90, 0.05, 0.05, 1.1]],
  arrive: [['sine', 118, 40, 0.15, 0, 0.55], ['air', 340, 2700, 0.13, 0.05, 0.42], ['air', 2700, 240, 0.17, 0.42, 1.1], ['triangle', 520, 150, 0.03, 0.4, 0.8]],
  raised: [['sine', 180, 520, 0.09, 0, 0.45]],
  lowered: [['sine', 480, 170, 0.08, 0, 0.4]],
  evade: [['air', 380, 1500, 0.16, 0, 0.9], ['sine', 70, 118, 0.14, 0, 1.1]],
  evaded: [['air', 1500, 380, 0.07, 0, 0.45]],
  nimble: [['sine', 520, 700, 0.025, 0, 0.12]],
  clean: [['sine', 1175, 1319, 0.04, 0, 0.1]],
  charged: [['sine', 880, 990, 0.025, 0, 0.12]],
  scanned: [['sine', 660, 660, 0.06, 0, 0.11], ['sine', 990, 990, 0.06, 0.13, 0.2]],
  assisted: [['sine', 660, 660, 0.06, 0, 0.11], ['sine', 990, 990, 0.06, 0.13, 0.2]],
  marked: [['sine', 660, 660, 0.06, 0, 0.11], ['sine', 990, 990, 0.06, 0.13, 0.2]],
  echo: [['triangle', 330, 220, 0.06, 0, 0.3]],
  vanish: [['sine', 640, 90, 0.07, 0, 0.9], ['air', 3200, 500, 0.06, 0, 0.9]],
  reveal: [['sine', 90, 520, 0.07, 0, 0.7]],
  exposed: [['sine', 160, 780, 0.08, 0, 0.5], ['sine', 990, 990, 0.05, 0.4, 0.2]],
  lance: [['sawtooth', 70, 460, 0.045, 0, 2], ['sine', 140, 920, 0.05, 0, 2]],
  broken: [['triangle', 700, 120, 0.09, 0, 0.35]],
  spoiled: [['triangle', 700, 120, 0.09, 0, 0.35]],
  struck: [['sawtooth', 240, 60, 0.12, 0, 0.7], ['air', 1200, 90, 0.3, 0, 0.8]],
  rescued: [['sine', 440, 440, 0.08, 0, 0.16], ['sine', 587, 587, 0.08, 0.14, 0.16], ['sine', 880, 880, 0.08, 0.28, 0.5]],
  mined: [['air', 700, 50, 0.36, 0, 0.9], ['sine', 74, 34, 0.24, 0, 0.8]],
  chain: [['air', 620, 60, 0.26, 0.12, 0.8], ['air', 480, 50, 0.24, 0.3, 1], ['sine', 70, 30, 0.2, 0.14, 1.1]],
  swept: [['sine', 392, 392, 0.08, 0, 0.16], ['sine', 523, 523, 0.08, 0.14, 0.4]],
  grazed: [['triangle', 294, 247, 0.1, 0, 0.45]],
  outrun: [['triangle', 330, 392, 0.09, 0, 0.45]],
  revived: [['sine', 98, 196, 0.14, 0, 1.2], ['sine', 440, 440, 0.08, 0.2, 0.2], ['sine', 659, 659, 0.08, 0.4, 0.6]],
  evacuated: [['triangle', 330, 247, 0.1, 0, 0.5]],
  toolate: [['triangle', 330, 247, 0.1, 0, 0.5]],
  parts: [['triangle', 196, 196, 0.12, 0, 0.12], ['sine', 392, 523, 0.09, 0.14, 0.35]],
  weathered: [['air', 300, 2600, 0.3, 0, 1.5], ['sine', 130, 390, 0.12, 0, 1.4]],
  battered: [['air', 900, 60, 0.42, 0, 1.6], ['sine', 82, 34, 0.26, 0, 1.3]],
  hatch: [['triangle', 110, 165, 0.14, 0, 0.5], ['air', 420, 900, 0.12, 0, 0.6]],
  hail: [['sine', 784, 784, 0.07, 0, 0.13], ['sine', 1047, 1047, 0.07, 0.16, 0.13], ['sine', 784, 784, 0.07, 0.5, 0.13], ['sine', 1047, 1047, 0.07, 0.66, 0.2]],
  helped: [['sawtooth', 640, 1180, 0.1, 0, 0.2], ['air', 2600, 900, 0.2, 0.08, 0.35]],
  healed: [['sine', 392, 392, 0.1, 0, 0.5], ['sine', 523, 523, 0.1, 0.16, 0.5], ['sine', 659, 659, 0.12, 0.32, 0.9]],
  deflected: [['sine', 760, 420, 0.07, 0.05, 0.3], ['air', 3000, 1400, 0.08, 0.05, 0.2]],
  slag: [['air', 260, 1100, 0.2, 0, 0.7], ['triangle', 150, 96, 0.13, 0, 0.6]],
  splash: [['air', 1900, 160, 0.32, 0, 1.1], ['sine', 88, 40, 0.24, 0, 0.6]],
  grabbed: [['triangle', 82, 82, 0.2, 0, 0.35], ['sawtooth', 61, 92, 0.07, 0.2, 1.3], ['air', 700, 240, 0.16, 0, 0.5]],
  torn: [['sawtooth', 92, 240, 0.07, 0, 0.45], ['air', 500, 2300, 0.2, 0.1, 0.6]],
  collapse: [['air', 700, 50, 0.42, 0, 2.2], ['sine', 98, 30, 0.26, 0, 1.8], ['triangle', 494, 392, 0.09, 1.3, 0.5], ['triangle', 494, 392, 0.09, 2, 0.5]],
  escaped: [['air', 260, 45, 0.45, 0, 2.6], ['sine', 60, 28, 0.3, 0, 2.2]],
  pulse: [['sine', 58, 46, 0.24, 0, 0.8], ['sine', 1760, 880, 0.05, 0, 0.5]],
  radio: [['air', 2600, 1900, 0.13, 0, 0.12], ['sine', 1240, 1240, 0.045, 0.07, 0.09]],
  spark: [['air', 5200, 2400, 0.2, 0, 0.05], ['air', 4300, 1900, 0.16, 0.09, 0.04], ['air', 6000, 2600, 0.2, 0.2, 0.09]],
  refit: [['sine', 300, 300, 0.08, 0, 0.14], ['sine', 450, 450, 0.08, 0.12, 0.26]],
  order: [['sine', 520, 700, 0.05, 0, 0.12]],
  power: [['sine', 240, 330, 0.07, 0, 0.16]],
  clear: [['sine', 440, 440, 0.07, 0, 0.2], ['sine', 660, 660, 0.07, 0.18, 0.4]],
  stolen: [['triangle', 220, 330, 0.12, 0, 0.18], ['triangle', 220, 330, 0.12, 0.24, 0.3]],
  recovered: [['sine', 392, 523, 0.09, 0, 0.18], ['sine', 659, 659, 0.08, 0.18, 0.4]],
  away: [['triangle', 330, 196, 0.1, 0, 0.6]],
  tripped: [['air', 1800, 200, 0.26, 0, 0.35], ['triangle', 160, 70, 0.16, 0, 0.5]],
  restarted: [['sine', 55, 110, 0.2, 0, 1.6], ['triangle', 110, 220, 0.09, 0.2, 1.4], ['sine', 440, 660, 0.06, 0.9, 0.7]],
  energized: [['sine', 880, 1320, 0.05, 0, 1.7], ['sine', 1109, 1661, 0.04, 0.15, 1.5], ['sine', 1318, 1976, 0.035, 0.3, 1.4], ['air', 3200, 5200, 0.06, 0, 1.7]],
  beamed: [['sine', 659, 659, 0.07, 0, 0.16], ['sine', 988, 988, 0.07, 0.13, 0.35]],
  slipped: [['triangle', 392, 247, 0.1, 0, 0.35], ['air', 1500, 500, 0.12, 0, 0.3]],
  damaged: [['air', 3400, 900, 0.2, 0, 0.3], ['triangle', 247, 165, 0.11, 0.12, 0.3], ['triangle', 247, 165, 0.11, 0.5, 0.4]],
  fused: [['triangle', 196, 196, 0.12, 0, 0.07], ['sine', 784, 784, 0.08, 0.05, 0.13]],
  sparked: [['air', 5200, 2000, 0.2, 0, 0.12], ['triangle', 150, 110, 0.12, 0, 0.2]],
  repaired: [['triangle', 196, 196, 0.12, 0, 0.07], ['sine', 392, 523, 0.09, 0.08, 0.2], ['sine', 784, 784, 0.08, 0.26, 0.35]],
  tide: [['sine', 62, 38, 0.26, 0, 1.3], ['air', 240, 90, 0.2, 0, 1.2]],
  finale: [[0, 262], [0, 392], [0.5, 349], [0.5, 523], [1, 440], [1, 659], [1.6, 523], [1.6, 784], [1.6, 330]].map(([delay, hz]) => ['triangle', hz, hz, 0.06, delay, delay < 1.6 ? 0.9 : 2.6]),
  success: [['sine', 392, 392, 0.07, 0, 0.3], ['sine', 494, 494, 0.07, 0.2, 0.3], ['sine', 740, 740, 0.07, 0.4, 0.7]],
}
// Measured against the bridge ambience with tests/mission-audio.mjs.
const lift = {
  radio: 2.8, fused: 1.7, sparked: 1.9,
  refit: 1.8, phaser: 3, bolt: 2.4, shield: 1.4, miss: 3.5, alert: 2, raised: 1.8, lowered: 1.8, charged: 5.6, scanned: 2.6, assisted: 2.6, marked: 2.6, clean: 4.8, evade: 1.6, evaded: 3.5, nimble: 8.5, echo: 2.2,
  vanish: 1.9, reveal: 1.9, exposed: 1.9, lance: 2, broken: 2, spoiled: 2, struck: 1.5, order: 2.8, power: 2, clear: 2.2, success: 2,
}
// Cues and the sound of a fight share one limiter, so a volley, a hit and an
// explosion in the same moment stay clean. The gain behind it takes back what
// the browser adds to make up for the limiting.
let mission
function missionBus() {
  if (mission) return mission
  mission = ctx.createDynamicsCompressor()
  mission.threshold.value = -9
  mission.knee.value = 6
  mission.ratio.value = 12
  mission.attack.value = 0.002
  mission.release.value = 0.16
  mission.connect(gain(0.95, cues))
  return mission
}

// Under a fight lies a low, slowly beating hum and a pulse that quickens as
// the hull gives way. While an opponent hides, the pulse makes room for a
// lonely ping. Beats are booked a little ahead, so slow frames do not matter.
let battle
function battleBed() {
  const out = gain(0, missionBus())
  const dark = ctx.createBiquadFilter()
  dark.type = 'lowpass'
  dark.frequency.value = 190
  dark.connect(out)
  const wind = ctx.createBufferSource()
  wind.buffer = airflow
  wind.loop = true
  const band = filter(wind, 'bandpass', 240, 2.2)
  band.connect(gain(0.1, out))
  const sources = [wind]
  for (const [hz, level] of [[55, 0.17], [55.7, 0.17], [82.2, 0.09], [110.6, 0.05]]) {
    const tone = ctx.createOscillator()
    tone.type = 'sawtooth'
    tone.frequency.value = hz
    tone.connect(gain(level, dark))
    sources.push(tone)
  }
  for (const s of sources) s.start()
  return { out, dark, sources, beat: ctx.currentTime + 0.4, odd: false, mood: '' }
}
function knock(at, from, to, level, seconds, wave = 'sine') {
  const tone = ctx.createOscillator(),
    env = gain(0, missionBus())
  tone.type = wave
  tone.frequency.setValueAtTime(from, at)
  tone.frequency.exponentialRampToValueAtTime(to, at + seconds)
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(level, at + 0.012)
  env.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
  tone.connect(env)
  tone.start(at)
  tone.stop(at + seconds + 0.02)
}
// mood is null outside a fight, otherwise { danger: 0 to 1, hidden, low }.
export function battleSound(mood, ahead = 0.3) {
  if (!ctx || !requested || gamePaused || flight || document.hidden) mood = null
  if (!mood) {
    if (!battle) return
    const { out, sources } = battle
    battle = null
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.5)
    for (const s of sources) s.stop(ctx.currentTime + 3)
    return
  }
  battle ||= battleBed()
  const now = ctx.currentTime,
    { danger, hidden, low } = mood
  const key = danger.toFixed(1) + hidden
  if (key !== battle.mood) {
    battle.mood = key
    battle.out.gain.setTargetAtTime(hidden ? 0.15 : 0.12 + 0.08 * danger, now, 0.9)
    battle.dark.frequency.setTargetAtTime(hidden ? 120 : 170 + 240 * danger, now, 0.9)
  }
  // After a pause the missed beats are dropped, not played all at once.
  if (battle.beat < now) battle.beat = now + 0.05
  while (battle.beat < now + ahead) {
    const at = battle.beat
    battle.odd = !battle.odd
    if (hidden) {
      if (battle.odd) {
        knock(at, 1320, 1290, 0.05, 1.1)
        knock(at + 0.38, 1320, 1290, 0.017, 0.9)
      }
      battle.beat += 1.5
      continue
    }
    knock(at, 96, 41, battle.odd ? 0.12 + 0.03 * danger : 0.08, 0.3)
    if (low && battle.odd) for (const d of [0, 0.17]) knock(at + d, 740, 735, 0.04, 0.12, 'triangle')
    battle.beat += 0.86 - 0.3 * danger
  }
}

export const cueNames = Object.keys(voices)
// side runs from -1, far left, to 1, far right.
export function missionSound(kind, side = 0) {
  if (!ctx || !requested || gamePaused || flight || document.hidden || !voices[kind]) return
  let bus = missionBus()
  if (side && ctx.createStereoPanner) {
    const pan = ctx.createStereoPanner()
    pan.pan.value = Math.max(-0.85, Math.min(0.85, side))
    pan.connect(bus)
    bus = pan
  }
  voice(kind, bus)
}
function voice(kind, bus) {
  for (const [wave, from, to, level, delay, seconds] of voices[kind]) {
    const at = ctx.currentTime + delay,
      end = at + seconds
    const out = gain(0, bus)
    out.gain.setValueAtTime(0, at)
    out.gain.linearRampToValueAtTime(level * (lift[kind] || 1), at + 0.015)
    out.gain.exponentialRampToValueAtTime(0.0001, end)
    let source, pitch
    if (wave === 'air') {
      source = ctx.createBufferSource()
      source.buffer = airflow
      source.loop = true
      const band = filter(source, 'bandpass', from, 0.8)
      pitch = band.frequency
      band.connect(out)
    } else {
      source = ctx.createOscillator()
      source.type = wave
      pitch = source.frequency
      source.connect(out)
    }
    pitch.setValueAtTime(from, at)
    pitch.exponentialRampToValueAtTime(to, end)
    source.start(at)
    source.stop(end + 0.02)
  }
}
