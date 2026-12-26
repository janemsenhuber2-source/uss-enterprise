import './stations.css'
import * as T from 'three'
import { german, keyName, relabel, t as say } from '../language.js'
import { createAlarm } from '../alarm.js'
import { battleSound, missionSound, sampleVolume, setVolume } from '../sound.js'
import { feeding, arc, blastRange, createEncounter, groups, drills, evasion, levels, objective, phaserRange, quirks, reading, refits, relays, sectorSize } from './encounter.js'
import { calls, favors } from './calls.js'
import { advise } from './guide.js'
import { adviceTexts } from './advice.js'
import { createOutside } from './outside.js'
import { createFinale } from './finale.js'
import { createDamage } from './damage.js'
import { createJolt } from './jolt.js'
import { createRadio } from './radio.js'
import { createScreens } from './screens.js'
import { createTextSize } from './textsize.js'

const systems = { engines: 'Engines', shields: 'Shields', weapons: 'Weapons' }
const seats = [
  [/^Helm$/, 'helm'],
  [/^Tactical$/, 'tactical'],
  [/^Engineering/, 'engineering'],
  [/^Communications/, 'comms'],
  [/^(Science|Sensor array|Signal analysis)/, 'science'],
]
const places = {
  captain: 'Captain’s chair',
  science: 'Science',
  tactical: 'Tactical, front right',
  helm: 'Helm, front left',
  engineering: 'Engineering',
  comms: 'Communications',
}
// The seat that the mission card takes you to.
const chairs = {
  captain: 'Captain’s chair',
  science: 'Science 01',
  tactical: 'Tactical',
  helm: 'Helm',
  engineering: 'Engineering 01',
  comms: 'Communications 01',
}
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') node.textContent = v
    else if (k.startsWith('on')) node[k] = v
    else node.setAttribute(k, v)
  }
  node.append(...children)
  return node
}
const key = (label) => el('kbd', { 'data-key': label, text: keyName(label) })

export function createStations(scene, room, ui, warp, reduced) {
  const game = createEncounter()
  const { state } = game
  const outside = createOutside(scene)
  const radio = createRadio()
  const jolt = createJolt()
  const damage = createDamage(scene, reduced)
  let curtain = 0,
    flashed = 9,
    holding = false
  const light = createAlarm(room)
  const screens = createScreens()
  const experience = document.getElementById('experience'),
    view = document.getElementById('view'),
    screen = document.getElementById('interface')
  let nav,
    station = null,
    warpYaw = 0,
    started = false,
    drawn = null,
    glow = 0
  const held = new Set()
  const sky = new T.Vector3()
  const playing = () => !experience.inert && !document.hidden

  // Mission card and ship condition
  const title = el('strong'),
    text = el('span', { id: 'brief' }),
    // Read aloud, the seconds would drown out everything else.
    countdown = el('span', { 'aria-hidden': 'true' }),
    place = el('button', { type: 'button', id: 'goStation', onclick: () => go() }, el('span'), key('Q')),
    again = el('button', { type: 'button', id: 'missionAction', onclick: () => proceed() }, el('span'), key('Enter')),
    quit = el('button', { type: 'button', id: 'endPractice', onclick: () => leave() }, el('span'), key('U'))
  const bars = el('div', { id: 'condition' })
  const meters = {}
  for (const [id, label] of [['hull', 'Hull'], ['shield', 'Shields']]) {
    const fill = el('i'),
      value = el('b')
    meters[id] = { fill, value, row: el('div', { class: id }, el('span', { text: say(label) }), el('span', { class: 'meter' }, fill), value) }
    bars.append(meters[id].row)
  }
  // Only there while a system is damaged.
  {
    const fill = el('i'),
      value = el('b')
    meters.harm = { fill, value, row: el('div', { class: 'harm' }, el('span'), el('span', { class: 'meter' }, fill), value) }
    meters.harm.row.hidden = true
    bars.append(meters.harm.row)
  }
  // From the chair the captain can leave a job to the crew.
  const orderKeys = { attack: 'T', scan: 'B', approach: 'C' },
    names = { attack: 'Attack', scan: 'Scan', approach: 'Approach' },
    buttons = {}
  const orders = el('div', { id: 'orders', role: 'group', 'aria-label': say('Orders') })
  for (const id of Object.keys(names)) {
    buttons[id] = press(names[id], orderKeys[id], () => order(id))
    orders.append(buttons[id])
  }
  const yard = el('div', { id: 'refits', role: 'group', 'aria-label': say('Choose a refit') }, el('p', { text: say('Choose a refit') }))
  const refitKeys = { phasers: 'T', plating: 'B', crew: 'C' }
  const refitButtons = Object.entries(refits).map(([id, { title, text }]) => {
    const level = el('span', { class: 'level' }, el('i'), el('i'), el('i'))
    const b = el('button', { type: 'button', onclick: () => { game.install(id); focusView() } },
      el('span', {}, el('b', { text: say(title) }), el('small', { text: say(text) })), level, key(refitKeys[id]))
    yard.append(b)
    return { id, b, level }
  })
  const cover = press('Shields', 'X', () => game.shields())
  orders.append(cover)
  const heading = el('div', { role: 'status', 'aria-live': 'polite' }, title, el('p', {}, text, countdown))
  const speaker = el('b'),
    speech = el('span'),
    caption = el('p', { id: 'radio', role: 'status', 'aria-live': 'polite' }, speaker, speech)
  const card = el('section', { id: 'mission', 'aria-label': 'Mission' }, heading, bars, orders, yard, place, again, quit, caption)
  screen.append(card)
  const alert = el('div', { id: 'alert', 'aria-hidden': 'true' })
  view.after(alert)

  // Station console
  const scope = el('canvas', { width: 260, height: 260, 'aria-hidden': 'true' })
  const pen = scope.getContext('2d')
  const name = el('strong'),
    readout = el('p', { id: 'readout' }),
    list = el('div', { id: 'contacts', role: 'group', 'aria-label': 'Contacts' }),
    tools = el('div', { id: 'tools' })
  const panel = el('section', { id: 'console', hidden: '', 'aria-label': 'Station console' },
    scope, el('div', { id: 'work' }, el('header', {}, name), readout, list, tools))
  screen.append(panel)

  const focusView = () => view.focus({ preventScroll: true })
  function press(label, keyName, act) {
    return el('button', { type: 'button', onclick: () => { act(); focusView() } }, el('span', { text: say(label) }), key(keyName))
  }
  // Works with a mouse, a finger and a keyboard focused on the button.
  function hold(label, keyName, code) {
    const b = el('button', { type: 'button', class: 'hold' }, el('span', { text: say(label) }), key(keyName))
    const up = () => { held.delete(code); input() }
    b.onpointerdown = (e) => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      held.add(code)
      input()
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = up
    b.oncontextmenu = (e) => e.preventDefault()
    return b
  }
  const swap = () => press(station === 'helm' ? 'To Tactical' : 'To Helm', 'C', change)
  const fire = press('Fire phasers', 'Space', () => shoot()),
    shields = press('Raise shields', 'X', () => game.shields()),
    scan = hold('Hold to scan', 'Space', 'Space'),
    down = hold('Tune down', 'A', 'KeyA'),
    up = hold('Tune up', 'D', 'KeyD')
  const send = hold('Hold to send power', 'Space', 'Space')
  // The line to the freighter: heat to watch, and the reactor to fill.
  const gauge = (label) => {
    const fill = el('i')
    return { fill, row: el('div', {}, el('span', { text: say(label) }), el('div', { class: 'meter' }, fill)) }
  }
  const mend = press('Replace relay', 'Space', () => game.mend())
  const lamps = () => el('span', { class: 'relays', role: 'img', 'aria-label': say('Relays') }, ...Array.from({ length: relays.count }, () => el('i')))
  // On small screens the relays sit on the button instead of beside their system.
  const nearby = lamps()
  nearby.setAttribute('aria-hidden', 'true')
  mend.append(nearby)
  mend.id = 'mend'
  const heat = gauge('Heat'),
    reactor = gauge('Reactor'),
    feed = el('div', { id: 'feed' }, heat.row, reactor.row)
  const beam = press('Energize', 'Space', () => game.energize())
  beam.id = 'energize'
  const speed = el('output')
  const evade = press('Evade', 'Space', () => game.dodge())
  evade.id = 'evade'
  const tuner = el('div', { id: 'tuner' }, el('i', { class: 'carrier' }), el('i', { class: 'needle' })),
    signal = el('div', { id: 'signal' }, el('i'))
  const grid = el('div', { id: 'power', role: 'group', 'aria-label': 'Reactor power' })
  const effects = { engines: 'Speed and turning', shields: 'Protection and recovery', weapons: 'Phaser charging' }
  let circuit = 'shields'
  const rows = Object.entries(effects).map(([id, effect]) => {
    const change = (step) => () => { circuit = id; game.setPower(id, step); focusView() }
    const less = el('button', { type: 'button', text: '−', 'aria-label': 'Less power to ' + id, onclick: change(-1) }),
      more = el('button', { type: 'button', text: '+', 'aria-label': 'More power to ' + id, onclick: change(1) }),
      cells = el('span', { class: 'cells', role: 'img' }, ...Array.from({ length: 4 }, () => el('i')))
    const row = el('div', {}, el('span', {}, el('b', { text: say(id[0].toUpperCase() + id.slice(1)) }), el('small', { text: say(effect) })), less, cells, more)
    // While the system is damaged, its relays take the place of the note.
    const strip = lamps()
    row.firstChild.append(strip)
    grid.append(row)
    return { id, row, strip, cells, less, more }
  })
  // Two answers to a call, each with what it brings.
  const replies = ['A', 'D'].map((k, i) => {
    const label = el('b'),
      effect = el('small'),
      b = el('button', { type: 'button', class: 'reply', onclick: () => { game.answer(i); focusView() } }, el('span', {}, label, effect), key(k))
    return { b, label, effect }
  })
  function build() {
    tools.replaceChildren()
    panel.dataset.station = station || ''
    held.clear()
    if (station === 'helm')
      tools.append(hold('Left', 'A', 'KeyA'), hold('Right', 'D', 'KeyD'), press('Slower', 'S', () => game.throttle(-0.25)),
        speed, press('Faster', 'W', () => game.throttle(0.25)), evade, swap())
    if (station === 'tactical') tools.append(fire, shields, swap())
    if (station === 'engineering') tools.append(grid, feed, send, mend, shields)
    if (station === 'comms') tools.append(...replies.map((r) => r.b))
    if (station === 'science') tools.append(tuner, signal, down, up, beam, scan, press('Shields', 'X', () => game.shields()))
    name.textContent = say({ helm: 'Helm', tactical: 'Tactical', science: 'Science', engineering: 'Engineering', comms: 'Communications' }[station] || '')
    // Controls that were put away missed any change of key names.
    relabel()
    drawn = null
  }
  function order(id) {
    game.order(id)
    ui.notice((state.orders[id] ? 'Order given' : 'Order withdrawn') + ' · ' + names[id])
  }
  function command(seat) {
    station = seat ? seats.find(([test]) => test.test(seat.name))?.[1] || null : null
    build()
    input()
  }
  const at = () => station || (warp.active ? 'captain' : null)
  // Where the next job is. Whoever is already there is sent to the repairs.
  const calling = () => {
    const { station: wanted } = objective(state)
    return state.damage && at() === wanted ? 'engineering' : wanted
  }
  function go() {
    const wanted = calling()
    if (wanted) nav.sit(chairs[wanted])
    focusView()
  }
  function proceed() {
    if (state.replay && state.stage === 'complete') return replay(state.mission)
    if (state.drill || state.stage === 'lost') game.retry()
    else if (state.stage === 'complete') game.next()
    focusView()
  }
  function change() {
    if (station === 'helm' || station === 'tactical') nav.sit(station === 'helm' ? 'Tactical' : 'Helm')
  }
  function shoot() {
    if (!game.fire()) ui.notice(game.solution())
  }
  function input() {
    const axis = Number(held.has('KeyD') || held.has('ArrowRight')) - Number(held.has('KeyA') || held.has('ArrowLeft'))
    state.turn = station === 'helm' ? axis : 0
    state.tuneInput = station === 'science' ? axis : 0
    state.scanning = station === 'science' && held.has('Space')
    state.sending = station === 'engineering' && held.has('Space')
  }
  const tunes = () => state.stage === 'restore' || state.stage === 'trace'
  const holds = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight']
  function begin() {
    holding = false
    shots = dodges = 0
    damage.reset()
    document.getElementById('resumeGame').click()
  }
  function replay(mission) {
    if (warp.running) return
    if (state.drill) leave()
    if (!game.replay(mission)) return
    begin()
    warp.place(0)
    nav.sit(chairs.captain)
    refresh()
    focusView()
  }
  function practice(kind) {
    if (warp.running) return
    if (state.replay) leave()
    if (!game.practice(kind)) return
    begin()
    nav.sit(chairs.tactical)
    refresh()
    focusView()
  }
  // Back from practice or a replay to where the story waits.
  function leave() {
    if (warp.running || !game.dismiss()) return
    if (warp.frame.system !== game.system) warp.place(game.system)
    damage.reset()
    refresh()
    focusView()
  }
  function shortcut(e) {
    if (!playing() || warp.running) return false
    const k = e.code
    if (k === 'KeyU' && !quit.hidden) {
      if (!e.repeat) leave()
      return true
    }
    if (k === 'Enter' && !again.hidden && !e.target.closest?.('button,summary,a')) {
      if (!e.repeat) proceed()
      return true
    }
    // The mouse may be locked to the view, so the card also answers to a key.
    if (k === 'KeyQ' && !place.hidden) {
      if (!e.repeat) go()
      return true
    }
    if (k === 'KeyK' && !bubble.hidden) {
      if (!e.repeat) teach(false)
      return true
    }
    if (!station && !yard.hidden) {
      const [id] = Object.entries(refitKeys).find(([, o]) => 'Key' + o === k) || []
      if (id) {
        if (!e.repeat) game.install(id)
        return true
      }
    }
    if (!station && !orders.hidden) {
      const [id] = Object.entries(orderKeys).find(([, o]) => 'Key' + o === k) || []
      const act = id ? () => order(id) : k === 'KeyX' ? () => game.shields() : null
      if (!act) return false
      if (!e.repeat) act()
      return true
    }
    if (!station) return false
    const once = (act) => {
      if (!e.repeat) act()
      return true
    }
    if ((station === 'helm' || (station === 'science' && tunes())) && holds.includes(k)) {
      held.add(k)
      input()
      return true
    }
    if (station === 'comms') return k === 'KeyA' || k === 'KeyD' ? once(() => game.answer(k === 'KeyA' ? 0 : 1)) : false
    if (station === 'helm') {
      if (k === 'KeyW' || k === 'ArrowUp') return once(() => game.throttle(0.25))
      if (k === 'KeyS' || k === 'ArrowDown') return once(() => game.throttle(-0.25))
    }
    if (station === 'engineering') {
      if (k === 'Space' && feeding(state.stage)) {
        held.add(k)
        input()
        return true
      }
      if (k === 'Space' && state.damage) return once(() => game.mend())
      const ids = rows.map((r) => r.id)
      if (k === 'BracketRight' || k === 'BracketLeft')
        return once(() => (circuit = ids[(ids.indexOf(circuit) + (k === 'BracketRight' ? 1 : 2)) % 3]))
      if (k === 'KeyA' || k === 'KeyD') return once(() => game.setPower(circuit, k === 'KeyD' ? 1 : -1))
      if (k === 'KeyX') return once(() => game.shields())
      return false
    }
    if (k === 'KeyC' && station !== 'science') return once(change)
    if (station === 'helm') return k === 'Space' && !evade.hidden ? once(() => game.dodge()) : false
    if (k === 'BracketRight') return once(() => game.select(1, station === 'tactical'))
    if (k === 'BracketLeft') return once(() => game.select(-1, station === 'tactical'))
    if (k === 'KeyX') return once(() => game.shields())
    if (k !== 'Space') return false
    if (station === 'tactical') return once(shoot)
    if (state.stage === 'beam') return once(() => game.energize())
    held.add(k)
    input()
    return true
  }
  window.addEventListener('keyup', (e) => {
    if (held.delete(e.code)) input()
  })
  window.addEventListener('blur', () => {
    held.clear()
    input()
  })

  const km = (n) => (german ? n.toFixed(1).replace('.', ',') : n.toFixed(1)) + ' km'
  // Red alert rules in a fight and between mines.
  const alarmed = () => state.stage === 'combat' || state.stage === 'mines'
  // Where space is short the marked button already tells who is meant.
  const compact = matchMedia('(max-width: 700px), (max-height: 500px)')
  function describe(c) {
    if (!c) return say(state.stage === 'depart' || state.stage === 'patrol' ? 'No contacts in range.' : 'No contact selected.')
    if (c.hidden) return say(station === 'science' ? 'The Veil is out of sight. Scan its trail to expose it.' : 'The Veil is out of sight.') + (c.scan ? ' ' + Math.round(c.scan * 100) + '%' : '')
    const side = game.angle(c)
    const brief = compact.matches && station === 'tactical'
    const where = (brief ? '' : say(c.name) + ' ' + say('at') + ' ') + km(game.range(c)) + ', ' + Math.abs(Math.round((side * 180) / Math.PI)) + '° ' + say(side < 0 ? 'left' : 'right')
    if (station === 'tactical' && game.guarded(c)) return where + '. ' + say(brief ? 'Covered: half effect.' : 'Covered by the guardian, hits count half.')
    if (station === 'tactical' && c.scan < 1 && ['drone', 'veil', 'foundry'].includes(c.kind)) return where + '. ' + say(brief ? 'Not scanned: half effect.' : 'Not scanned, hits count half.')
    if (station !== 'science') return where
    if (c.scan < 1) return where + '. ' + (c.scan ? say('Scan') + ' ' + Math.round(c.scan * 100) + '%' : say('Not scanned'))
    return where + '. ' + say({
      buoy: state.stage === 'return' ? 'Transmitting.' : 'Power is on, antenna drifted off its carrier.',
      wreck: 'Hull plating cut with a salvage torch. No life signs.',
      freighter: 'Reactor cold, crew of six safe on board.',
      veil: 'Weak point found. Phasers hit it twice as hard.',
      cache: state.stage === 'cache' ? 'Sealed from outside. The scan will tell.' : 'Empty.',
      mine: 'A contact fuse and a small thruster. One hit is enough.',
      liner: 'Two hundred passengers, all alive. The reactor is cold.',
      pod: 'One person on board, awake.',
      front: 'Charged plasma, wider than any detour.',
      post: state.stage === 'return' ? 'Orbit is stable.' : 'Orbit is sinking. Something drained its engines.',
      marker: 'The gravity is weak enough here.',
      foundry: 'Furnace mapped. Phasers hit it twice as hard.',
      slag: 'Molten metal in a thin crust. One hit bursts it.',
      core: 'The core is running away. It cannot be stopped.',
      ally: 'Its cutters are switched off. It is telling the truth.',
      caller: c.fake ? 'Cutting arms under fresh paint. This is no supply ship.' : 'Cargo as declared. No weapons.',
      drone: 'Weak point found. Two phaser hits will do.',
      dart: 'Fast, with a thin hull. One phaser hit will do.',
      guardian: 'Its shield halves every hit on the others.',
      gunner: 'Its cannon hits hard. Hit it while it aims, and the shot is lost.',
    }[c.role || c.kind])
  }
  // Something is about to hit that a maneuver would avoid.
  const threatened = () => state.shots.some((s) => s.t > 0.15) || state.contacts.some((c) => c.lance > 0.35 || (c.kind === 'slag' && game.range(c) < 1.7))
  function towLine(mark) {
    const off = Math.round((game.angle(mark) * 180) / Math.PI)
    const missing = state.power.engines < 3 ? 'Engine power is too low. Go to Engineering.'
      : Math.abs(off) > 11 ? (off > 0 ? 'Turn right' : 'Turn left')
        : state.throttle < 1 ? 'Give full thrust' : 'The line holds.'
    return say('Towed') + ' ' + Math.round(state.signal * 100) + '%. ' + say(missing) + (Math.abs(off) > 11 && state.power.engines >= 3 ? ' ' + Math.abs(off) + '°' : '')
  }
  function flight(core) {
    const off = game.angle(core)
    const left = off > 0,
      advice = Math.abs(off) < 1.6 ? (left ? 'Turn left' : 'Turn right')
        : state.throttle < 1 ? 'Give full thrust'
          : Math.abs(off) < 2.4 ? (left ? 'Keep turning left' : 'Keep turning right') : 'Keep going.'
    return say('Distance') + ' ' + km(game.range(core)) + ' ' + say('of') + ' ' + blastRange + ' km. ' + say(advice)
  }
  // Rewriting the same text would lay the page out again on every frame.
  const write = (node, line) => {
    if (node.textContent !== line) node.textContent = line
  }
  function refresh() {
    const goal = objective(state)
    const here = at()
    const fighting = alarmed() && !warp.running
    card.hidden = !started
    card.classList.toggle('timed', state.left > 0 && state.stage !== 'mines')
    write(title, say(goal.title))
    write(countdown, state.left && state.stage !== 'mines' ? ' ' + say('Time left:') + ' ' + Math.ceil(state.left) + ' s' : '')
    // On patrol the card tells what waits at the plotted system.
    const ahead = state.stage === 'patrol' && !warp.running ? warp.destination : null
    const local = state.patrolling && !state.drill && state.stage === 'combat' ? quirks[warp.frame.system] : null
    write(text, state.secured.includes(ahead) && ahead !== warp.frame.system ? say('This system is secure. Nobody is waiting there.')
      : quirks[ahead] && ahead !== warp.frame.system ? say(quirks[ahead].text)
      : local && goal.title === 'Clear the system' ? say(local.text)
      : state.stage === 'complete'
      ? say(goal.text) + ' ' + say('Time') + ' ' + clock(state.time)
      : state.stage === 'patrol' && state.cleared && state.hull > 50 && state.secured.length < sectorSize ? say('Systems secured:') + ' ' + state.secured.length + ' ' + say('of') + ' ' + sectorSize + '. ' + say('Set a course to the next one.')
        : state.stage === 'lost' && state.advice ? say(state.missed ? 'They got away.' : 'The hull gave way.') + ' ' + say(adviceTexts[state.advice])
        : say(goal.text))
    card.classList.toggle('fallen', state.stage === 'lost')
    const wanted = calling()
    place.hidden = !wanted || here === wanted || warp.running
    if (!place.hidden) write(place.firstChild, say('Go to') + ' ' + say(places[wanted]))
    if (state.secured !== marked.list || state.secured.length !== marked.count) mark()
    yard.hidden = state.stage !== 'patrol' || !state.owed || warp.running || !!station
    if (!yard.hidden)
      for (const { id, b, level } of refitButtons) {
        b.disabled = state.refit[id] >= 3
        level.setAttribute('aria-label', state.refit[id] + ' / 3')
        for (const [i, dot] of [...level.children].entries()) dot.classList.toggle('on', i < state.refit[id])
      }
    orders.hidden = !warp.active || warp.running || !state.contacts.length || !again.hidden
    if (!orders.hidden) {
      for (const [id, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', String(state.orders[id]))
      cover.setAttribute('aria-pressed', String(state.shieldsUp))
    }
    again.hidden = warp.running || !['lost', 'complete', 'drilled'].includes(state.stage)
    quit.hidden = warp.running || !(state.drill || state.replay)
    write(quit.firstChild, say(state.drill ? 'End practice' : 'Back to your story'))
    write(again.firstChild, say(state.stage === 'drilled' ? 'Practice again' : state.stage === 'complete' && state.replay ? 'Fly it again' : state.stage === 'lost' ? (state.missed ? 'Repair the ship' : 'Try again') : state.mission < 4 ? 'Next mission' : 'Start patrol'))
    bars.hidden = !state.contacts.length && state.hull === 100 && state.stage !== 'lost'
    for (const id of ['hull', 'shield']) {
      const n = Math.max(0, Math.ceil(state[id]))
      meters[id].fill.style.transform = 'scaleX(' + n / 100 + ')'
      write(meters[id].value, id === 'shield' && !state.shieldsUp ? say('Down') : n + '%')
      meters[id].row.classList.toggle('low', n <= 35)
    }
    meters.shield.row.classList.toggle('down', !state.shieldsUp)
    const { damage: broken } = state
    meters.harm.row.hidden = !broken
    if (broken) {
      write(meters.harm.row.firstChild, say(systems[broken.id]))
      meters.harm.fill.style.transform = 'scaleX(' + broken.row.filter(Boolean).length / relays.count + ')'
      write(meters.harm.value, broken.row.filter(Boolean).length + '/' + relays.count)
    }
    alert.classList.toggle('on', fighting)
    panel.hidden = !station || warp.running
    screen.classList.toggle('stationed', !panel.hidden)
    if (panel.hidden) return
    const c = game.target()
    const hold = state.contacts.find((o) => o.grab)
    const towing = station === 'helm' && state.stage === 'tow'
    const beaming = station === 'science' && state.stage === 'beam'
    const tuning = beaming || (station === 'science' && tunes())
    const sending = station === 'engineering' && feeding(state.stage)
    const call = station === 'comms' && state.stage === 'hail' ? calls[state.call] : null
    write(readout, station === 'comms'
      ? call ? say(call.from) + ': ' + (german ? '„' + say(call.line) + '“' : '“' + call.line + '”') : say(favors[state.favor] || 'All channels are quiet.')
      : beaming
      ? state.shieldsUp ? say('The transporter cannot reach through the shields. Lower them.')
        : state.jam ? say('Pattern lost. Realigning.') : say('On board:') + ' ' + Math.round(state.signal * 11) + ' ' + say('of') + ' 11'
      : tuning
      ? state.shieldsUp ? say('Shields block the signal. Lower them first.') : say(state.stage === 'trace' ? 'Signal traced:' : 'Signal restored:') + ' ' + Math.round(state.signal * 100) + '%'
      : towing ? towLine(c)
      : station === 'helm' && state.stage === 'combat' && !state.evade && threatened() ? say('Incoming fire! Evade now.')
      : station === 'helm' && state.stage === 'escape' ? flight(c)
      : sending ? say(state.jam ? 'The line tripped. It is cooling down.' : state.heat > 0.7 ? 'Almost too hot. Let go.' : 'Reactor:') + (state.jam || state.heat > 0.7 ? '' : ' ' + Math.round(state.signal * 100) + '%')
      : station === 'engineering' && hold ? say(state.power.engines < 4 ? 'The crane holds us. Engines to 4.' : 'Tearing loose:') + (state.power.engines < 4 ? '' : ' ' + Math.round(hold.strain * 100) + '%')
      : station === 'engineering' && state.damage ? say('Press when the light is on a burnt relay.')
      : station === 'engineering' ? say('Six units of reactor power. Two is normal.') : describe(c))
    list.hidden = station === 'helm' || station === 'engineering' || station === 'comms' || tuning
    const shown = station === 'tactical' ? state.contacts.filter((o) => ['drone', 'veil', 'foundry', 'slag', 'mine'].includes(o.kind)) : state.contacts
    const names = shown.map((o) => o.id + o.name + (o.id === state.selected) + (o.scan >= 1)).join()
    if (names !== drawn) {
      drawn = names
      list.replaceChildren(...shown.map((o) => {
        const b = el('button', { type: 'button', 'aria-pressed': String(o.id === state.selected), class: o.role || o.kind })
        // The letter stands on its own, so that small screens can put it on top.
        const [, name, letter] = say(o.name).match(/^(.*?)( [A-Z])?$/)
        const tag = (letter || '') + (o.scan >= 1 ? ' ✓' : '')
        b.append(el('span', { class: 'name', text: name }), el('span', { class: 'tag', text: tag }))
        b.classList.toggle('tagged', !!letter)
        b.onclick = () => { game.choose(o.id); focusView() }
        b.prepend(el('i', { 'aria-hidden': 'true' }))
        return b
      }))
    }
    // A small arrow shows where each contact is. A bar fills before it attacks.
    if (!list.hidden)
      for (const [i, b] of [...list.children].entries()) {
        const near = game.aiming(shown[i])
        b.style.setProperty('--way', game.angle(shown[i]).toFixed(2) + 'rad')
        b.style.setProperty('--aim', near.toFixed(2))
        b.classList.toggle('aiming', near > 0)
      }
    if (station === 'tactical') {
      const answer = game.solution()
      write(fire.firstChild, say(answer === 'Ready' ? 'Fire phasers' : answer))
      fire.classList.toggle('ready', answer === 'Ready')
      fire.style.setProperty('--charge', state.charge)
    }
    write(shields.firstChild, say(state.shieldsUp ? 'Lower shields' : 'Raise shields'))
    shields.setAttribute('aria-pressed', String(state.shieldsUp))
    if (station === 'engineering') {
      grid.hidden = shields.hidden = sending
      feed.hidden = send.hidden = !sending
      // Repairs need the hand that would work the shields. X still does.
      const { damage: harm } = state
      mend.hidden = sending || !harm
      if (harm) shields.hidden = true
      mend.classList.toggle('ready', !!harm && !harm.stall && !harm.row[harm.at])
      mend.disabled = harm?.stall > 0
      if (sending) {
        heat.fill.style.transform = 'scaleX(' + state.heat + ')'
        reactor.fill.style.transform = 'scaleX(' + state.signal + ')'
        heat.row.classList.toggle('hot', state.heat > 0.7 || state.jam > 0)
        send.disabled = state.jam > 0
        write(send.firstChild, say(state.jam ? 'Cooling down' : 'Hold to send power'))
      }
      for (const r of rows) {
        const n = state.power[r.id],
          out = harm?.id === r.id
        r.row.classList.toggle('harmed', out)
        if (out)
          for (const strip of [r.strip, nearby])
            for (const [i, relay] of [...strip.children].entries()) {
              relay.className = harm.row[i] ? '' : 'burnt'
              if (i === harm.at) relay.classList.add('lit')
            }
        r.row.classList.toggle('chosen', r.id === circuit)
        r.cells.setAttribute('aria-label', n + ' of 4')
        for (const [i, cell] of [...r.cells.children].entries()) cell.classList.toggle('on', i < n)
        r.less.disabled = n === 0
        r.more.disabled = n === 4
      }
    } else shields.hidden = false
    if (station === 'comms')
      for (const [i, { b, label, effect }] of replies.entries()) {
        b.hidden = !call
        if (!call) continue
        write(label, say(call.answers[i].label))
        write(effect, say(call.answers[i].effect))
        b.disabled = !game.affordable(i)
      }
    if (station === 'helm') {
      write(speed, Math.round(state.throttle * 100) + '%')
      evade.hidden = state.stage !== 'combat'
      evade.classList.toggle('ready', game.agile())
      evade.style.setProperty('--charge', state.evade ? state.evade / evasion.span : 1 - state.rest / evasion.rest)
      panel.classList.toggle('threat', !evade.hidden && !state.evade && threatened())
    }
    if (station === 'science') {
      const probing = !tuning && !!c && c.scan < 1
      tuner.hidden = !tuning && !probing
      signal.hidden = !tuning
      for (const b of tools.querySelectorAll('button')) {
        const tune = b === down || b === up
        b.hidden = b === scan ? tuning : b === beam ? !beaming : tune ? !tuning || beaming : !tuning
      }
      write(tools.lastChild.firstChild, say(state.shieldsUp ? 'Lower shields' : 'Raise shields'))
      write(scan.firstChild, say(state.scanning && probing ? 'Let go in the field' : 'Hold to scan'))
      scan.disabled = !c || c.scan >= 1
      scan.style.setProperty('--charge', c?.scan || 0)
      const { half } = groups[state.group]
      tuner.firstChild.style.left = (beaming ? state.lock : probing ? state.field : state.carrier) * 100 + '%'
      tuner.firstChild.style.width = beaming ? half * 200 + '%' : probing ? reading(c).half * 200 + '%' : ''
      tuner.lastChild.style.left = (beaming ? state.pattern : probing ? state.sweep : state.tune) * 100 + '%'
      tuner.classList.toggle('locked', probing ? state.scanning && Math.abs(state.sweep - state.field) <= state.width : beaming && (state.beaming > 0 || Math.abs(state.pattern - state.lock) <= half))
      tuner.classList.toggle('lost', beaming && state.jam > 0)
      if (beaming) {
        beam.disabled = state.shieldsUp || state.jam > 0 || state.beaming > 0
        write(beam.firstChild, say(state.beaming ? 'Energizing' : state.jam ? 'Realigning' : 'Energize'))
        beam.style.setProperty('--charge', state.beaming ? 1 - state.beaming / 1.8 : 0)
      }
      signal.firstChild.style.transform = 'scaleX(' + state.signal + ')'
    }
    drawScope()
  }
  // Secure systems wear a check mark in the course selector.
  const marked = { list: null, count: -1 }
  function mark() {
    Object.assign(marked, { list: state.secured, count: state.secured.length })
    for (const b of document.querySelectorAll('#destinations .system')) {
      const safe = state.secured.includes(Number(b.dataset.system)),
        small = b.querySelector('small')
      small.dataset.body ??= small.textContent
      small.textContent = safe ? say('Secure') : small.dataset.body
      b.classList.toggle('secure', safe)
    }
  }
  // The caption hangs below the card, or beside it where a panel needs that
  // space. On a screen with room for neither it stays away.
  function speak() {
    const line = started && !warp.running ? radio.line : null
    caption.classList.toggle('on', !!line)
    if (!line) return
    if (speech.dataset.line !== line[1]) {
      speech.dataset.line = line[1]
      speaker.textContent = say(line[0])
      speech.textContent = say(line[1])
    }
    const others = [bubble, panel, document.getElementById('course'), document.getElementById('tray'), document.getElementById('pauseGame')]
    const fits = () => {
      const box = caption.getBoundingClientRect()
      return box.left >= 8 && box.bottom <= innerHeight - 8 && !others.some((other) => {
        const o = other.getBoundingClientRect()
        return o.width && box.bottom > o.top - 6 && box.top < o.bottom && box.right > o.left && box.left < o.right
      })
    }
    caption.classList.remove('beside')
    if (fits()) return
    caption.classList.add('beside')
    caption.classList.toggle('on', fits())
  }
  // The introduction points at one control at a time with a short bubble.
  const hint = el('span'),
    skip = el('button', { type: 'button', onclick: () => { teach(false); focusView() } }, el('span', { text: say('Skip introduction') }), key('K')),
    bubble = el('div', { id: 'guide', hidden: '' }, el('p', { role: 'status', 'aria-live': 'polite' }, hint), skip)
  screen.append(bubble)
  let guiding = true,
    shots = 0,
    pointed = null,
    dodges = 0,
    placed = 0,
    zoom = 1
  const spots = {
    place: () => place,
    asterion: () => document.querySelector('#course [data-system="1"]'),
    sol: () => document.querySelector('#course [data-system="0"]'),
    engage: () => document.getElementById('engage'),
    buoy: () => list.querySelector('.buoy'),
    scan: () => scan,
    shields: () => (station === 'science' ? tools.lastChild : shields),
    fire: () => fire,
    left: () => tools.children[0],
    right: () => tools.children[1],
    faster: () => tools.children[4],
    tuner: () => tuner,
    swap: () => tools.lastChild,
    evade: () => evade,
  }
  function point(control) {
    if (control === pointed) return
    pointed?.classList.remove('guided')
    control?.classList.add('guided')
    pointed = control
    placed = 0
  }
  function guide(dt) {
    const covered = document.querySelector('#interface .sheet:not([hidden])')
    const buoy = state.contacts.find((c) => c.kind === 'buoy')
    const step = guiding && started && !covered && advise(state, {
      here: at(), destination: warp.destination, solution: game.solution(), off: buoy ? game.angle(buoy) : 0, shots, dodges, threat: threatened(), running: warp.running,
    })
    const control = step ? spots[step.at]() : null
    const visible = control?.getClientRects().length ? control : null
    point(visible)
    if (!visible) {
      bubble.hidden = true
      return
    }
    write(hint, say(step.text))
    // Panels rarely move, so the bubble looks for its place five times a second.
    placed -= dt
    if (placed > 0) return
    placed = 0.2
    bubble.hidden = false
    const spot = control.getBoundingClientRect(),
      home = control.closest('#mission,#console,#course').getBoundingClientRect(),
      own = bubble.getBoundingClientRect(),
      below = card.contains(control)
    const middle = spot.left + spot.width / 2,
      x = Math.max(8, Math.min(innerWidth - own.width - 8, middle - own.width / 2)),
      y = below ? home.bottom + 11 : home.top - own.height - 11
    const free = y >= 8 && y + own.height <= innerHeight - 8 && ![card, panel, document.getElementById('course'), document.getElementById('pauseGame')].some((other) => {
      const o = other.getBoundingClientRect()
      return o.width && y + own.height > o.top && y < o.bottom && x + own.width > o.left && x < o.right
    })
    // Without room for words the glowing control has to do.
    bubble.classList.toggle('silent', !free)
    bubble.classList.toggle('below', below)
    // Boxes are measured on the screen, but set in the pixels of the interface.
    bubble.style.left = x / zoom + 'px'
    bubble.style.top = y / zoom + 'px'
    bubble.style.setProperty('--tip', Math.max(16, Math.min(own.width - 16, middle - x)) / zoom + 'px')
  }
  const lesson = el('button', { type: 'button', id: 'introduction', onclick: () => teach(!guiding) }, el('span', { text: say('Introduction in the first mission') }), el('b'))
  function teach(on, keep = true) {
    guiding = on
    shots = dodges = 0
    lesson.setAttribute('aria-pressed', String(on))
    lesson.lastChild.textContent = say(on ? 'On' : 'Off')
    if (!keep) return
    try {
      localStorage.setItem('first-light.guide', on ? 'on' : 'off')
    } catch {
      // Without storage the choice lasts for this visit.
    }
  }
  function drawScope() {
    const r = 118
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, 260, 260)
    pen.translate(130, 130)
    pen.lineWidth = 2
    pen.fillStyle = '#0a2233'
    pen.strokeStyle = '#4d8199'
    pen.beginPath()
    pen.arc(0, 0, r, 0, 7)
    pen.fill()
    pen.stroke()
    pen.fillStyle = station === 'tactical' ? '#58c8f03d' : '#58c8f01c'
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.arc(0, 0, (r * phaserRange) / 14, -Math.PI / 2 - arc, -Math.PI / 2 + arc)
    pen.fill()
    pen.strokeStyle = '#2f5a70'
    for (const n of [1.5, 5, 10]) {
      pen.beginPath()
      pen.arc(0, 0, (r * n) / 14, 0, 7)
      pen.stroke()
    }
    pen.fillStyle = '#e4f7ff'
    pen.beginPath()
    pen.moveTo(0, -9)
    pen.lineTo(6, 7)
    pen.lineTo(-6, 7)
    pen.fill()
    // Shots on their way in run toward the ship.
    pen.fillStyle = '#fff'
    for (const shot of state.shots) {
      const a = game.angle(shot.from),
        d = Math.min(r - 6, (game.range(shot.from) * r) / 14) * (1 - Math.min(1, shot.t))
      pen.beginPath()
      pen.arc(Math.sin(a) * d, -Math.cos(a) * d, 4, 0, 7)
      pen.fill()
    }
    for (const c of state.contacts) {
      const a = game.angle(c),
        d = Math.min(r - 6, (game.range(c) * r) / 14)
      const x = Math.sin(a) * d,
        y = -Math.cos(a) * d
      pen.fillStyle = c.role === 'guardian' ? '#7fdcff' : { drone: '#ff9a4d', buoy: '#7dffd0', wreck: '#a9b4bd', freighter: '#f0d27a', echo: '#9fdcff', veil: '#cf9bff', post: '#ffd98a', marker: '#7dffd0', pod: '#ffdf94', cache: '#c5d49b', foundry: '#ff7043', slag: '#ffd24a', mine: '#ff8a70', liner: '#f0d27a', caller: '#f0d27a', ally: '#7dffd0', core: '#ff7043', front: '#54f0b0' }[c.kind]
      // Out of sight, the scope only shows the area it was last seen in.
      pen.globalAlpha = c.hidden ? 0.35 : 1
      pen.beginPath()
      // Every kind has its own shape, so no color is needed to tell them apart.
      if (c.hidden) pen.arc(x, y, 20, 0, 7)
      else if (c.kind === 'foundry' || c.kind === 'core') pen.rect(x - 9, y - 9, 18, 18)
      else if (c.role === 'guardian' || c.kind === 'veil') {
        pen.moveTo(x, y - 10)
        pen.lineTo(x + 9, y)
        pen.lineTo(x, y + 10)
        pen.lineTo(x - 9, y)
      } else if (c.kind === 'drone') {
        pen.moveTo(x, y - 9)
        pen.lineTo(x + 8, y + 7)
        pen.lineTo(x - 8, y + 7)
      } else if (c.kind === 'buoy' || c.kind === 'echo' || c.kind === 'mine') pen.arc(x, y, 7, 0, 7)
      else pen.rect(x - 5, y - 5, 10, 10)
      pen.fill()
      pen.globalAlpha = 1
      // A thick ring closes around an opponent that is about to attack.
      const near = game.aiming(c)
      if (near) {
        pen.strokeStyle = '#ffcf5c'
        pen.lineWidth = 4
        pen.beginPath()
        pen.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + near * Math.PI * 2)
        pen.stroke()
        pen.lineWidth = 2
      }
      if (c.id !== state.selected) continue
      pen.strokeStyle = '#fff'
      pen.beginPath()
      pen.arc(x, y, 14, 0, 7)
      pen.stroke()
    }
  }
  // How badly each event damages the bridge itself.
  const wounds = { mined: 0.4, hull: 0.7, battered: 1 }
  const messages = {
    alert: () => 'Red alert · ' + (state.contacts.some((c) => c.kind === 'veil') ? 'Unknown ship' : state.contacts.some((c) => c.kind === 'foundry') ? 'The Foundry' : 'Drones closing in'),
    vanish: () => 'The Veil is out of sight',
    exposed: () => 'Trail found · It is visible again',
    lance: () => 'Lance charging · Hit it now',
    broken: () => 'Lance broken off',
    spoiled: () => 'Its shot is spoiled',
    scanned: (e) => 'Scan complete · ' + e.contact.name,
    assisted: (e) => 'Scan complete · ' + e.contact.name,
    marked: (e) => 'Scan complete · ' + e.contact.name,
    clean: () => 'Clear reading',
    evaded: () => 'Evaded',
    echo: () => 'False echo · Only ice',
    clear: () => (state.mission === 3 && !state.patrolling ? 'The Veil is beaten' : 'All opponents beaten'),
    refit: (e) => 'Refit installed · ' + refits[e.id].title,
    rescued: () => 'Pod on board · The engineer brings a refit',
    chain: (e) => 'Chain reaction · ' + e.count + ' ' + say('mines'),
    mined: () => 'Mine hit the ship',
    dismissed: () => 'Back to your story',
    swept: () => (state.drill ? 'Minefield cleared' : 'Minefield cleared · A refit is waiting'),
    grazed: () => 'Minefield passed',
    outrun: () => 'Minefield left behind',
    revived: () => 'The Juniper has power · A refit is waiting',
    evacuated: () => 'Another ship takes the passengers',
    toolate: () => 'Another ship picked up the pod',
    parts: () => 'Spare parts · Hull repaired',
    weathered: () => 'Plasma front passed · Shields charged',
    battered: (e) => (e.blast ? 'Caught in the blast' : 'Plasma front passed · Hull damaged'),
    beamed: (e) => 'Transport complete · ' + e.over + ' ' + say('of') + ' 11',
    slipped: () => 'Pattern lost · Try again',
    tide: () => 'Tide · Hold the heading',
    stolen: () => 'Container taken · Stop the thief',
    recovered: () => 'Container recovered',
    away: () => 'The thief got away',
    tripped: () => 'Line tripped · Let it cool',
    restarted: () => 'The Marigold has power',
    pulse: () => 'Pulse · Opponents stunned',
    hatch: () => 'Hatch open · Fire into it',
    deflected: () => 'Shot weakened · Take out the guardian',
    sector: () => 'The sector is secure · A refit is waiting',
    dealt: () => 'Deal · Choose your refit',
    topped: () => 'Shields charged',
    docked: () => 'Docked · Hull repaired',
    vouched: () => 'Code word correct · Hull repaired',
    bluffed: () => 'No answer · They ran',
    betrayed: () => 'It is a trap · Shields down',
    mended: () => 'Repair drone at work · Hull repaired',
    mapped: () => 'Readings received',
    baited: () => 'The convoy is safe · One more drone next time',
    detoured: () => 'The convoy changes course · Hull repaired',
    convoyed: () => 'The convoy is safe · A refit is waiting',
    pledged: () => 'The Avocet will remember this',
    guided: () => 'Shields charged',
    healed: () => 'The Avocet repairs the hull · 60%',
    enlisted: () => 'The lone drone flies with you',
    gifted: () => 'Spare plates on board · Hull repaired',
    parted: () => 'The lone drone says goodbye',
    coded: () => 'Recall code saved',
    recalled: () => 'Recall code sent · One drone turns away',
    grateful: () => 'All opponents beaten · A refit is waiting',
    salvaged: () => 'All opponents beaten · A refit is waiting',
    slag: () => 'Slag bomb · Shoot it down',
    splash: (e) => (e.dodged ? 'Slag bomb dodged' : 'Slag on the hull'),
    grabbed: () => 'Caught by the crane · Engines to 4',
    torn: () => 'Loose again',
    damaged: (e) => systems[e.id] + ' damaged · Repair in Engineering',
    repaired: (e) => systems[e.id] + ' repaired',
    collapse: () => (state.patrolling ? 'The Foundry is beaten' : 'Core failing · Get clear'),
    escaped: () => 'Clear of the blast · The Foundry is gone',
    raised: () => 'Shields up',
    lowered: () => 'Shields down',
  }
  // The story survives a reload. Every step of a mission is saved.
  const slot = 'first-light.story'
  function save() {
    try {
      localStorage.setItem(slot, JSON.stringify(game.progress()))
    } catch {
      // Without storage the story lasts for this visit.
    }
  }
  // Best results outlast the story, so starting over leaves something to beat.
  const book = 'first-light.records'
  let records = { times: {}, streak: 0, rounds: 0 }
  try {
    const kept = JSON.parse(localStorage.getItem(book))
    if (kept) records = { times: { ...kept.times }, streak: Number(kept.streak) || 0, rounds: Number(kept.rounds) || 0 }
  } catch {
    // An unreadable logbook starts empty.
  }
  const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
  const entries = [['The buoy at Asterion', 1], ['The Marigold', 2], ['Halden Post', 3], ['The Foundry', 4]].map(([label, mission]) => {
    const value = el('span'),
      again = el('button', { type: 'button', class: 'replay', 'aria-label': say('Fly again') + ': ' + say(label), title: say('Fly again'), onclick: () => replay(mission) })
    return { mission, value, label, again, cell: el('dd', {}, value, again) }
  })
  const longest = el('dd'),
    sectors = el('dd')
  const finale = createFinale(el, () => game.next())
  const tell = (fresh) => finale.open(state.tale, state.cleared, clock, fresh)
  const retell = el('button', { type: 'button', id: 'retell', onclick: () => tell(false) }, el('span', { text: say('Read the ending again') }))
  document.getElementById('pauseNightWatch').before(
    el('details', { id: 'logbook', class: 'fold' }, el('summary', { text: say('Logbook') }),
      retell,
      el('dl', {}, ...entries.flatMap(({ label, cell }) => [el('dt', { text: say(label) }), cell]), el('dt', { text: say('Systems cleared in a row') }), longest, el('dt', { text: say('Sectors secured') }), sectors)),
  )
  const choice = el('div', { class: 'choice' })
  const gym = el('details', { id: 'practice', class: 'fold' }, el('summary', { text: say('Practice fights') }), choice, el('p', { text: say('Your mission waits. Nothing counts here.') }))
  const bouts = Object.entries(drills).map(([kind, { title }]) => {
    const b = el('button', { type: 'button', text: say(title), onclick: () => practice(kind) })
    choice.append(b)
    return { kind, b }
  })
  document.getElementById('logbook').after(gym)
  const stop = el('button', { type: 'button', class: 'stop', onclick: () => { document.getElementById('resumeGame').click(); leave() } })
  gym.before(stop)
  // New opponents join the list as the ship meets them.
  new MutationObserver(offer).observe(document.getElementById('pauseMenu'), { attributes: true, attributeFilter: ['open'] })
  function offer() {
    const open = game.drills()
    stop.hidden = quit.hidden
    stop.textContent = quit.firstChild.textContent
    for (const { mission, again } of entries) {
      again.hidden = !records.times[mission]
      again.disabled = warp.running || !started
    }
    for (const { kind, b } of bouts) {
      b.hidden = !open.includes(kind)
      b.disabled = warp.running || !started
    }
  }
  offer()
  const scale = el('div', { id: 'level', class: 'steps', role: 'group', 'aria-label': say('Difficulty') }, el('span', { text: say('Difficulty') }))
  const steps = Object.keys(levels).map((id) => {
    const b = el('button', { type: 'button', text: say(id[0].toUpperCase() + id.slice(1)), onclick: () => grade(id) })
    scale.append(b)
    return { id, b }
  })
  const mixer = el('div', { id: 'mixer', role: 'group', 'aria-label': say('Volume') })
  for (const [kind, label] of [['all', 'Overall volume'], ['missions', 'Stations and fights']]) {
    const key = 'first-light.volume.' + kind
    const value = el('b'),
      slider = el('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': say(label) })
    const adjust = (percent) => {
      slider.value = percent
      value.textContent = slider.value + ' %'
      slider.setAttribute('aria-valuetext', value.textContent)
      slider.style.setProperty('--level', value.textContent.replace(' ', ''))
      setVolume(kind, slider.value / 100)
    }
    slider.addEventListener('input', () => {
      adjust(slider.value)
      try {
        localStorage.setItem(key, slider.value)
      } catch {
        // Without storage the volume lasts for this visit.
      }
    })
    slider.addEventListener('change', sampleVolume)
    let kept = null
    try {
      kept = localStorage.getItem(key)
    } catch {
      // Start at full volume.
    }
    adjust(/^\d+$/.test(kept) ? kept : 100)
    mixer.append(el('label', {}, el('span', { text: say(label) }), value, slider))
  }
  const size = createTextSize(el, say, (now) => {
    zoom = now
    placed = 0
  })
  document.getElementById('newStory').before(
    el('details', { id: 'settings', class: 'fold' }, el('summary', { text: say('Settings') }),
      el('div', {}, scale, lesson, mixer, size, document.getElementById('pauseNightWatch'), document.getElementById('language'))),
  )
  try {
    teach(localStorage.getItem('first-light.guide') !== 'off', false)
  } catch {
    teach(true, false)
  }
  function grade(id) {
    state.level = Object.hasOwn(levels, id) ? id : 'normal'
    for (const s of steps) s.b.setAttribute('aria-pressed', String(s.id === state.level))
    try {
      localStorage.setItem('first-light.level', state.level)
    } catch {
      // Without storage the choice lasts for this visit.
    }
  }
  let wanted = null
  try {
    wanted = localStorage.getItem('first-light.level')
  } catch {
    // Start on normal.
  }
  grade(wanted)
  function chronicle() {
    retell.hidden = !!state.drill || state.replay || !(state.patrolling || (state.mission === 4 && state.stage === 'complete'))
    for (const { mission, value } of entries) value.textContent = records.times[mission] ? clock(records.times[mission]) : '–'
    longest.textContent = records.streak || '–'
    sectors.textContent = records.rounds || '–'
  }
  function enter(change) {
    Object.assign(records, change)
    chronicle()
    try {
      localStorage.setItem(book, JSON.stringify(records))
    } catch {
      // Without storage the logbook lasts for this visit.
    }
  }
  chronicle()
  function finish() {
    const { mission, time } = state,
      best = records.times[mission]
    if (best && best <= time) return
    enter({ times: { ...records.times, [mission]: time } })
    if (best) ui.notice('New best time · ' + clock(time))
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(slot))
      if (!saved) return
      const at = game.resume(saved)
      if (!at) return
      warp.place(at)
      // Nothing moves out there until the player has taken a seat.
      holding = true
    } catch {
      // An unreadable save starts the story from the beginning.
    }
  }
  // The time since the last step counts too.
  window.addEventListener('pagehide', () => {
    if (started) save()
  })
  // Starting over erases the story, so it takes a second press.
  const over = document.getElementById('newStory')
  const ask = (sure) => {
    over.classList.toggle('sure', sure)
    over.lastChild.textContent = ' ' + say(sure ? 'Erase the story and start over?' : 'Start missions over')
  }
  over.onblur = () => ask(false)
  over.onclick = () => {
    if (!over.classList.contains('sure')) {
      over.focus()
      return ask(true)
    }
    ask(false)
    try {
      localStorage.removeItem(slot)
    } catch {
      // Nothing was saved.
    }
    document.getElementById('mainMenu').click()
  }
  // After these the other ship flies off, or something small comes aboard.
  // Engineering faces aft, so there it leaves time to turn around.
  const leaving = new Set(['restarted', 'revived', 'dealt', 'topped', 'docked', 'vouched', 'bluffed', 'baited', 'detoured', 'pledged', 'guided', 'gifted', 'parted'])
  const boarding = new Set(['rescued', 'parts'])
  // How hard each event shakes the bridge.
  const blows = { mined: 0.6, shield: 0.35, hull: 0.8, struck: 0.5, collapse: 0.45, battered: 1, weathered: 0.5, escaped: 0.9, splash: 0.7, grabbed: 0.5, torn: 0.35, tripped: 0.25, tide: 0.4 }
  function react(e) {
    if (e.type === 'refit') save()
    if (e.type === 'stage' && e.stage === 'hail') missionSound('hail')
    if (e.type === 'stage' && e.stage === 'mines') missionSound('alert')
    if (e.type === 'stage') {
      save()
      chronicle()
    }
    // The ship fires from its middle. Everything else is heard where it is.
    const placed = e.contact && (e.type !== 'phaser' || e.destroyed) && e.type !== 'scanned'
    missionSound(e.type === 'phaser' && e.destroyed ? 'destroyed' : e.type, placed ? Math.sin(game.angle(e.contact)) : 0)
    if (messages[e.type]) ui.notice(messages[e.type](e))
    if (e.type === 'phaser') shots++
    if (e.type === 'evade') dodges++
    if (e.type === 'phaser') outside.phaser(e.contact, e.destroyed)
    if (e.type === 'helped') outside.help(e.from, e.contact)
    if (e.type === 'struck') outside.lance(e.contact, e.dodged)
    if (e.type === 'collapse' || e.type === 'chain') outside.collapse(e.contacts)
    if (leaving.has(e.type) && e.contact) outside.depart(e.contact, state.yaw, station === 'engineering' ? 3.5 : 0)
    if (boarding.has(e.type) && e.contact) outside.fetch(e.contact)
    if (e.type === 'escaped') outside.farewell(e.contact)
    if (e.type === 'escaped') for (let i = 0; i < 4; i++) outside.ripple()
    if (blows[e.type] && !e.dodged) jolt.hit(blows[e.type])
    if (e.type === 'pulse') outside.pulse()
    if (e.type === 'weathered') outside.ripple()
    if (e.type === 'deflected') outside.deflect(e.contact)
    if (e.type === 'shield') outside.guard(e.from, state.shield / 100, Math.min(1.3, 0.55 + e.blow / 30))
    if (wounds[e.type]) damage.hit(wounds[e.type], station)
    // The red flash keeps a distance too, however many shots arrive at once.
    if ((e.type === 'hull' || e.type === 'battered') && flashed > 0.5) {
      flashed = 0
      alert.classList.remove('hit')
      void alert.offsetWidth
      alert.classList.add('hit')
    }
    if (e.type === 'sector') {
      save()
      missionSound('success')
      enter({ rounds: records.rounds + 1 })
    }
    if (e.type === 'held' && e.streak > records.streak) enter({ streak: e.streak })
    if (e.type === 'stage' && e.stage === 'complete') {
      missionSound('success')
      if (state.mission === 1) teach(false)
      finish()
      if (state.mission === 4 && !state.replay) curtain = 3.5
    }
  }
  build()
  return {
    bind(n) {
      nav = n
    },
    command,
    shortcut,
    game,
    jolt,
    // Where the player gives orders from, or null on foot.
    get place() {
      return at()
    },
    // The heading set at the helm turns the stars. Warp takes it back to zero.
    get yaw() {
      return warp.running ? warpYaw * Math.max(0, 1 - (warp.frame.t || 0) / 6) ** 2 : state.yaw
    },
    tick(dt, t, drift, entered) {
      if (entered) started = true
      const wasRunning = refresh.running
      refresh.running = warp.running
      if (warp.running && !wasRunning) {
        warpYaw = state.yaw
        state.yaw = 0
      }
      if (station || warp.active || warp.running) holding = false
      game.update(started && !holding ? dt : 0, { system: warp.frame.system, running: warp.running, station })
      for (const e of game.drain()) {
        react(e)
        radio.hear(e, state)
      }
      if (started && !warp.running && radio.tick(dt, state.patrolling && state.stage === 'patrol')) missionSound('radio')
      sky.copy(drift)
      jolt.tick(dt)
      jolt.bank = reduced || warp.running ? 0 : game.lean() * 0.075
      flashed += dt
      // The last page waits until the arrival has settled.
      if (curtain && !warp.running && (curtain = Math.max(0, curtain - dt)) === 0 && state.stage === 'complete') {
        nav.unlock()
        missionSound('finale')
        tell(true)
      }
      if (warp.running) damage.reset()
      else if (damage.tick(started ? dt : 0, state.hull, alarmed() || state.stage === 'escape', station)) missionSound('spark')
      // The lamps take a second to turn, then breathe slowly.
      const red = started && !warp.running && alarmed()
      const { hull, contacts } = state
      battleSound(red ? { danger: Math.min(1, (100 - hull) / 70), hidden: contacts.some((c) => c.hidden), low: hull <= 35 } : null)
      glow = red ? Math.min(1, glow + dt) : Math.max(0, glow - dt * 0.7)
      // Scanning in peace changes the screens only for whoever sits at them.
      const peaceful = ['survey', 'search', 'observe', 'cache'].includes(state.stage) && station === 'science'
      screens.update(game, red || (started && !warp.running && (peaceful || ['escape', 'transfer', 'liner', 'beam', 'hail'].includes(state.stage))), dt, outside.pictured)
      light(glow * (reduced ? 0.85 : 0.84 + 0.16 * Math.sin(t * 2.6)))
      const moving = outside.update(game, dt, t, sky, warp.running, reduced, warp.frame.system, (kind, c) => missionSound(kind, Math.sin(game.angle(c))))
      refresh()
      guide(dt)
      speak()
      return moving || jolt.active || damage.active || glow > 0 || Math.abs(state.yawRate) > 0.0005
    },
    reset() {
      started = holding = false
      curtain = 0
      finale.close()
      battleSound(null)
      screens.reset()
      shots = dodges = 0
      held.clear()
      game.reset()
      radio.reset()
      jolt.reset()
      damage.reset()
      light((glow = 0))
      load()
      command(null)
      refresh()
    },
  }
}
