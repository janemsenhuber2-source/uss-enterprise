import * as T from 'three'
import { t as say, german } from '../language.js'
import { live } from '../panels.js'
import { calls } from './calls.js'
import { arc, blastRange, feeding, groups, phaserRange } from './encounter.js'

// During a fight the consoles drop their routine pages and show the real
// state of the ship. One map serves every wide console screen, one sheet with
// two pages every square one. Outside a fight neither is drawn nor sampled.
const ink = '#03101c',
  ice = '#a5d9ff',
  white = '#eeffff',
  cyan = '#6bd5ff',
  dim = '#3b6d86',
  orange = '#ff9a4d',
  red = '#ff6248'
const tones = { drone: orange, veil: '#cf9bff', foundry: '#ff7043', slag: '#ffd24a', mine: '#ff8a70', liner: '#f0d27a', core: '#ff7043', buoy: '#7dffd0', freighter: '#f0d27a', post: '#ffd98a', caller: '#f0d27a', ally: '#7dffd0', echo: '#9fdcff', cache: '#c9d3da' }
const armed = ['drone', 'veil', 'foundry', 'slag', 'mine']
const tone = (o) => (o.role === 'guardian' ? '#7fdcff' : tones[o.kind])
const tau = Math.PI * 2

function sheet(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return { c: canvas.getContext('2d', { alpha: false }), map }
}
export function createScreens() {
  let wide = null,
    square = null,
    shown = false,
    age = 1
  const km = (n) => (german ? n.toFixed(1).replace('.', ',') : n.toFixed(1)) + ' km'
  function text(c, line, x, y, size, color = white, align = 'left', room) {
    c.font = '600 ' + size + 'px Arial, sans-serif'
    c.fillStyle = color
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(line, x, y, room)
  }
  function box(c, x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function ring(c, x, y, r, color, width = 2, from = 0, to = tau) {
    c.beginPath()
    c.arc(x, y, r, from, to)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function gauge(c, x, y, w, h, n, value, color) {
    const step = w / n
    for (let i = 0; i < n; i++) box(c, x + i * step, y, step - 3, h, i / n < value ? color : '#17374a')
  }
  function ground(c, x, y, w, h, title, calm = false) {
    const g = c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, calm ? '#0c2a3d' : '#2a0d12')
    g.addColorStop(0.3, '#0b1624')
    g.addColorStop(1, ink)
    box(c, x, y, w, h, g)
    box(c, x, y, w, 44, calm ? '#1c5b85' : '#8f2018')
    box(c, x, y + 44, w, 3, calm ? cyan : red)
    text(c, title, x + 22, y + 23, 25)
  }
  const mark = (c, x, y, r, kind, color) => {
    c.fillStyle = color
    c.beginPath()
    if (kind === 'veil') {
      c.moveTo(x, y - r * 1.25)
      c.lineTo(x + r * 1.1, y)
      c.lineTo(x, y + r * 1.25)
      c.lineTo(x - r * 1.1, y)
    } else if (kind === 'drone') {
      c.moveTo(x, y - r * 1.25)
      c.lineTo(x + r, y + r)
      c.lineTo(x - r, y + r)
    } else if (kind === 'foundry' || kind === 'core') c.rect(x - r, y - r, r * 2, r * 2)
    else c.arc(x, y, r * 0.8, 0, tau)
    c.fill()
  }
  const calm = ({ stage }) => feeding(stage) || ['beam', 'hail', 'survey', 'search', 'observe', 'cache'].includes(stage)
  // The center and radius match the sweep that already runs on these screens.
  function chart({ state, range, angle, aiming }) {
    const { c } = wide,
      X = 424,
      Y = 237,
      R = 168,
      far = state.stage === 'escape' ? blastRange : 14
    ground(c, 0, 0, 1024, 512, say({ escape: 'Outrun the blast', transfer: 'Marigold', liner: 'Juniper', mines: 'Minefield', beam: 'Halden Post', hail: 'Incoming call', survey: 'Science', search: 'Science', observe: 'Science', cache: 'Science' }[state.stage] || 'Red alert').toUpperCase(), calm(state))
    c.save()
    c.translate(X, Y)
    for (const f of [0.25, 0.5, 0.75, 1]) ring(c, 0, 0, R * f, f === 1 ? ice : dim, f === 1 ? 3 : 1.5)
    for (let i = 0; i < 48; i++) {
      c.rotate(tau / 48)
      box(c, -1, -R - (i % 4 ? 9 : 16), 2, i % 4 ? 7 : 14, ice)
    }
    c.fillStyle = '#58c8f038'
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, (R * phaserRange) / far, -tau / 4 - arc, -tau / 4 + arc)
    c.fill()
    const spot = (o) => {
      const a = angle(o),
        d = Math.min(R - 8, (range(o) * R) / far)
      return [Math.sin(a) * d, -Math.cos(a) * d]
    }
    for (const shot of state.shots) {
      const [x, y] = spot(shot.from)
      const left = 1 - Math.min(1, shot.t)
      ring(c, x * left, y * left, 5, '#ffd9a0', 4)
    }
    for (const o of state.contacts) {
      const [x, y] = spot(o)
      if (o.grab) {
        c.strokeStyle = red
        c.lineWidth = 6 - 4 * o.strain
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(x, y)
        c.stroke()
      }
      if (o.hidden) {
        ring(c, x, y, 26, '#cf9bff66', 3)
        continue
      }
      mark(c, x, y, 9, o.role === 'guardian' ? 'veil' : o.kind, tone(o) || '#a9b4bd')
      const near = aiming(o)
      if (near) ring(c, x, y, 27, '#ffcf5c', 5, -tau / 4, -tau / 4 + near * tau)
      if (o.id === state.selected) ring(c, x, y, 20, white, 3)
    }
    mark(c, 0, 0, 9, 'drone', white)
    c.restore()
    // The ship on the left, everybody else on the right.
    const hull = Math.max(0, state.hull) / 100,
      shield = state.shield / 100
    for (const [y, label, value, on, color] of [
      [96, 'Hull', hull, true, hull <= 0.35 ? red : white],
      [216, 'Shields', shield, state.shieldsUp, cyan],
      [336, 'Phasers', state.charge, true, orange],
    ]) {
      text(c, say(label), 24, y, 22, ice)
      text(c, on ? Math.ceil(value * 100) + '%' : say('Down'), 24, y + 38, 44, color, 'left', 170)
      gauge(c, 24, y + 68, 176, 12, 12, on ? value : 0, color)
    }
    const others = state.contacts.filter((o) => tones[o.kind]).sort((a, b) => (state.stage === 'mines' ? range(a) - range(b) : 0)).slice(0, 5)
    others.forEach((o, i) => {
      const y = 92 + i * 80,
        chosen = o.id === state.selected
      box(c, 652, y - 26, 348, 70, chosen ? '#1c4b6a' : '#0d2435')
      box(c, 652, y - 26, 6, 70, tone(o))
      text(c, say(o.name), 672, y - 5, 23, white, 'left', 190)
      text(c, o.hidden ? '– –' : km(range(o)), 988, y - 5, 22, ice, 'right')
      if (armed.includes(o.kind)) gauge(c, 672, y + 19, 316, 11, 20, o.hp / o.full, tone(o))
      else if (o.kind === 'echo') gauge(c, 672, y + 19, 316, 11, 20, o.scan, cyan)
    })
  }
  function ship({ state }) {
    const { c } = square
    ground(c, 0, 0, 696, 480, say('Ship').toUpperCase(), calm(state))
    const X = 212,
      Y = 262
    // The shield is a ring of cells around the hull. They go out one by one.
    for (let i = 0; i < 24; i++) {
      const lit = state.shieldsUp && i / 24 < state.shield / 100
      ring(c, X, Y, 168, lit ? cyan : '#17374a', 20, -tau / 4 + (i * tau) / 24 + 0.03, -tau / 4 + ((i + 1) * tau) / 24 - 0.03)
    }
    const hull = Math.max(0, Math.ceil(state.hull)),
      color = hull <= 35 ? red : white
    ring(c, X, Y, 132, dim, 2)
    text(c, say('Hull'), X, Y - 58, 30, ice, 'center')
    text(c, hull + '%', X, Y + 6, 84, color, 'center', 230)
    gauge(c, X - 81, Y + 62, 162, 14, 10, hull / 100, color)
    ;['engines', 'shields', 'weapons'].forEach((id, i) => {
      const y = 112 + i * 116
      const row = state.damage?.id === id && state.damage.row
      if (row) box(c, 422, y - 24, 256, 108, '#5a1d14')
      text(c, say(id[0].toUpperCase() + id.slice(1)), 436, y, 28, row ? '#ffc0a4' : ice, 'left', row ? 118 : 232)
      for (let n = 0; n < 4; n++) box(c, 436 + n * 58, y + 26, 50, 46, n < state.power[id] ? (row ? orange : cyan) : '#17374a')
      // Burnt relays are hollow here as well.
      if (row)
        for (const [n, good] of row.entries()) {
          box(c, 562 + n * 18, y - 9, 14, 18, good ? cyan : red)
          if (!good) box(c, 565 + n * 18, y - 6, 8, 12, '#5a1d14')
        }
    })
  }
  // The power line to another ship: how hot it is and how far the reactor got.
  function line({ state }) {
    const { c } = square
    c.save()
    c.translate(0, 480)
    ground(c, 0, 0, 696, 480, say('Power line').toUpperCase(), true)
    const hot = state.heat > 0.7 || state.jam > 0
    ;[['Reactor', state.signal, cyan], ['Heat', state.heat, hot ? red : '#ffc46b']].forEach(([label, value, color], i) => {
      const y = 104 + i * 162
      text(c, say(label), 40, y, 38, ice)
      text(c, Math.round(value * 100) + '%', 656, y, 58, color, 'right')
      gauge(c, 40, y + 42, 616, 44, 28, value, color)
    })
    text(c, say(state.jam ? 'Cooling down' : hot ? 'Let go' : state.flow > 0.05 ? 'Power is flowing' : 'Ready').toUpperCase(), 348, 428, 40, hot ? red : '#7dffd0', 'center', 616)
    c.restore()
  }
  // The transporter: who is over, and the pattern crossing its lock.
  function transporter({ state }) {
    const { c } = square,
      over = Math.round(state.signal * 11),
      { half } = groups[state.group],
      hit = state.beaming > 0 || Math.abs(state.pattern - state.lock) <= half
    c.save()
    c.translate(0, 480)
    ground(c, 0, 0, 696, 480, say('Transporter').toUpperCase(), true)
    for (let i = 0; i < 11; i++) {
      const x = 68 + i * 56
      c.fillStyle = i < over ? '#7dffd0' : i < over + groups[state.group].size && state.beaming ? '#ffe2a0' : '#17374a'
      c.beginPath()
      c.arc(x, 106, 13, 0, tau)
      c.fill()
      box(c, x - 17, 126, 34, 50, c.fillStyle)
    }
    box(c, 40, 226, 616, 92, '#0d2435')
    box(c, 40 + 616 * (state.lock - half), 226, 1232 * half, 92, hit ? '#3f9c83' : '#1f5a52')
    box(c, 36 + 616 * state.pattern, 218, 8, 108, state.jam ? red : white)
    text(c, over + ' / 11', 40, 400, 64, white)
    text(c, say(state.beaming ? 'Energizing' : state.shieldsUp ? 'Shields up' : state.jam ? 'Realigning' : 'Ready').toUpperCase(), 656, 400, 36, state.jam || state.shieldsUp ? red : '#7dffd0', 'right', 400)
    c.restore()
  }
  // Who is calling, and their voice as a moving line.
  let voice = 0
  function caller({ state }) {
    const { c } = square
    voice += 0.125
    c.save()
    c.translate(0, 480)
    ground(c, 0, 0, 696, 480, say('Incoming call').toUpperCase(), true)
    if (shown) box(c, 0, 47, 696, 305, '#000')
    text(c, say(calls[state.call].from), shown ? 24 : 348, shown ? 84 : 118, shown ? 42 : 62, white, shown ? 'left' : 'center', 616)
    box(c, 40, shown ? 358 : 178, 616, shown ? 56 : 178, '#0d2435')
    for (let i = 0; i < 56; i++) {
      const swell = Math.abs(Math.sin(i * 0.55 + voice * 5.3) * Math.sin(i * 0.17 - voice * 2.1)) * Math.sin((Math.PI * (i + 0.5)) / 56)
      const h = shown ? 4 + 44 * swell : 6 + 150 * swell
      box(c, 45 + i * 11, (shown ? 386 : 267) - h / 2, 7, h, swell > 0.6 ? '#7dffd0' : cyan)
    }
    text(c, say('Waiting for an answer').toUpperCase(), 348, shown ? 446 : 420, 36, '#7dffd0', 'center', 616)
    c.restore()
  }
  function aim(game) {
    const { c } = square,
      { state } = game,
      o = game.target()
    c.save()
    c.translate(0, 480)
    ground(c, 0, 0, 696, 480, say(state.stage === 'escape' ? 'Distance' : 'Target').toUpperCase(), calm(state))
    const color = (o && tone(o)) || ice
    if (state.stage === 'escape' && o) {
      text(c, Math.ceil(state.left) + ' s', 348, 178, 150, state.left < 12 ? red : white, 'center')
      text(c, km(game.range(o)) + ' / ' + blastRange + ' km', 348, 308, 48, ice, 'center')
      gauge(c, 60, 372, 576, 30, 26, game.range(o) / blastRange, cyan)
    } else if (o && shown) {
      // Black lets the picture of the scope through, see src/mission/scope.js.
      box(c, 0, 47, 696, 305, '#000')
      for (const [x, y, w, h] of [[14, 60, 40, 4], [14, 60, 4, 40], [642, 60, 40, 4], [678, 60, 4, 40], [14, 336, 40, 4], [14, 300, 4, 40], [642, 336, 40, 4], [678, 300, 4, 40]]) box(c, x, y, w, h, color)
      const side = Math.round((game.angle(o) * 180) / Math.PI)
      text(c, say(o.name), 34, 88, 36, white, 'left', 400)
      text(c, o.hidden ? say('Out of sight') : km(game.range(o)), 662, 88, 34, ice, 'right', 250)
      if (!o.hidden) text(c, Math.abs(side) + '° ' + say(side < 0 ? 'left' : 'right'), 662, 318, 28, ice, 'right', 250)
      if (o.scan >= 1 && armed.includes(o.kind)) text(c, say('Weak point marked'), 34, 318, 26, '#7dffd0', 'left', 380)
      if (calm(state)) {
        gauge(c, 40, 372, 616, 24, 28, o.scan, cyan)
        text(c, Math.floor(o.scan * 100) + ' %', 348, 436, 40, state.scanning ? '#7dffd0' : ice, 'center', 616)
      } else {
        if (armed.includes(o.kind)) gauge(c, 40, 372, 616, 24, 28, o.hp / o.full, color)
        const answer = game.solution()
        text(c, say(answer).toUpperCase(), 348, 436, 40, answer === 'Ready' ? '#7dffd0' : orange, 'center', 616)
      }
    } else if (o) {
      ring(c, 170, 226, 108, dim, 2)
      for (let i = 0; i < 4; i++) ring(c, 170, 226, 122, color, 9, i * (tau / 4) + 0.35, i * (tau / 4) + tau / 4 - 0.35)
      if (o.hidden) text(c, '?', 170, 232, 130, color, 'center')
      else mark(c, 170, 230, 50, o.role === 'guardian' ? 'veil' : o.kind, color)
      const side = Math.round((game.angle(o) * 180) / Math.PI)
      text(c, say(o.name), 326, 122, 46, white, 'left', 350)
      text(c, o.hidden ? say('Out of sight') : km(game.range(o)), 326, 196, 42, ice, 'left', 350)
      if (!o.hidden) text(c, Math.abs(side) + '° ' + say(side < 0 ? 'left' : 'right'), 326, 256, 34, ice, 'left', 350)
      if (o.scan >= 1) text(c, say('Weak point marked'), 326, 312, 27, '#7dffd0', 'left', 350)
      if (armed.includes(o.kind)) gauge(c, 40, 372, 616, 24, 28, o.hp / o.full, color)
      const answer = game.solution()
      text(c, say(answer).toUpperCase(), 348, 436, 40, answer === 'Ready' ? '#7dffd0' : orange, 'center', 616)
    } else text(c, say('No target'), 348, 250, 54, ice, 'center')
    c.restore()
  }
  return {
    // `picture` tells whether a close picture of the target is there.
    update(game, on, dt, picture) {
      shown = picture
      // A lamp hides one of the screens at Communications, so a call moves over.
      live.shot.value.w = Number(game.state.stage === 'hail')
      const { value } = live.amount
      if (!on && !value) return
      live.amount.value = Math.min(1, Math.max(0, value + (on ? dt / 0.7 : -dt / 1.1)))
      if (!on) return
      if (!wide) {
        wide = sheet(1024, 512)
        square = sheet(696, 960)
        live.wide.value = wide.map
        live.square.value = square.map
      }
      // Eight pictures a second look alive and cost little to upload.
      age += dt
      if (value && age < 0.125) return
      age = 0
      chart(game)
      ship(game)
      if (feeding(game.state.stage)) line(game)
      else if (game.state.stage === 'beam') transporter(game)
      else if (game.state.stage === 'hail') caller(game)
      else aim(game)
      wide.map.needsUpdate = square.map.needsUpdate = true
    },
    reset() {
      live.amount.value = 0
    },
  }
}
