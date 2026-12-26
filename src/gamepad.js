import { padLabels } from './language.js'

// A gamepad works through the same shortcuts as the keyboard, so every rule
// about who may do what stays in one place. Only walking and looking are read
// as analog sticks. Buttons follow the standard layout:
// 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 7 RT, 9 menu, 10 left stick, 12–15 the cross.
const common = { 1: 'KeyE', 2: 'KeyX', 3: 'KeyQ', 4: 'BracketLeft', 5: 'BracketRight' }
const maps = {
  walk: { ...common, 0: 'KeyE', 10: 'ShiftLeft', 12: 'KeyT', 14: 'KeyB', 15: 'KeyC' },
  captain: { ...common, 0: 'KeyJ', 12: 'KeyT', 14: 'KeyB', 15: 'KeyC' },
  helm: { ...common, 0: 'Space', 7: 'Space', 12: 'KeyW', 13: 'KeyS', 15: 'KeyC' },
  tactical: { ...common, 0: 'Space', 7: 'Space', 15: 'KeyC' },
  science: { ...common, 0: 'Space', 7: 'Space', 14: 'KeyA', 15: 'KeyD' },
  comms: { ...common, 14: 'KeyA', 15: 'KeyD' },
  engineering: { ...common, 0: 'Space', 7: 'Space', 12: 'BracketLeft', 13: 'BracketRight', 14: 'KeyA', 15: 'KeyD' },
}
const curve = (v) => (Math.abs(v) < 0.17 ? 0 : (Math.sign(v) * (Math.abs(v) - 0.17)) / 0.83)

// Which keys the pad holds down in this place. Exported for the tests.
export function keysFor(place, pressed, stick, confirm) {
  const map = maps[place] || maps.walk
  const keys = new Set()
  for (const i of pressed) {
    const code = i === 0 && confirm ? 'Enter' : map[i]
    if (code) keys.add(code)
  }
  if (place === 'helm' || place === 'science' || place === 'engineering') {
    if (stick.x < -0.35) keys.add('KeyA')
    if (stick.x > 0.35) keys.add('KeyD')
  }
  if (place === 'helm') {
    if (stick.y < -0.6) keys.add('KeyW')
    if (stick.y > 0.6) keys.add('KeyS')
  }
  return keys
}

export function createGamepad(nav, stations, reduced) {
  const get = (id) => document.getElementById(id)
  const view = get('view'),
    menu = get('pauseMenu')
  const down = new Set()
  let before = new Set(),
    stale = new Set(),
    last = 'walk',
    shaken = 0,
    active = false
  const send = (type, code) =>
    view.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }))
  function hold(keys) {
    for (const code of [...down])
      if (!keys.has(code)) {
        down.delete(code)
        send('keyup', code)
      }
    for (const code of keys)
      if (!down.has(code)) {
        down.add(code)
        send('keydown', code)
      }
  }
  function use(on) {
    if (active === on) return
    active = on
    padLabels(on)
  }
  for (const name of ['keydown', 'pointerdown'])
    window.addEventListener(name, (e) => e.isTrusted && use(false), true)
  // The cross moves the focus through a menu, and sideways it moves a slider.
  function browse(root, tapped) {
    const items = [...root.querySelectorAll('button,summary,input')].filter((o) => o.offsetParent && !o.disabled)
    const at = items.indexOf(document.activeElement)
    const slider = document.activeElement?.type === 'range' && root.contains(document.activeElement) ? document.activeElement : null
    const slide = Number(tapped(15)) - Number(tapped(14))
    if (slider && slide) {
      slider[slide > 0 ? 'stepUp' : 'stepDown'](2)
      for (const type of ['input', 'change']) slider.dispatchEvent(new Event(type, { bubbles: true }))
      return
    }
    const step = Number(tapped(13) || tapped(15)) - Number(tapped(12) || tapped(14))
    if (step) items[at < 0 ? 0 : (at + step + items.length) % items.length]?.focus()
    if (tapped(0)) (items[at] || items[0])?.click()
  }
  return {
    tick(dt) {
      const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.mapping === 'standard')
      if (!pad || !document.hasFocus()) {
        if (down.size) hold(new Set())
        nav.drive(0, 0)
        return
      }
      const pressed = new Set(pad.buttons.flatMap((b, i) => (b.pressed || b.value > 0.5 ? [i] : [])))
      const tapped = (i) => pressed.has(i) && !before.has(i)
      const [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => curve(pad.axes[i] || 0))
      if (pressed.size || lx || ly || rx || ry) use(true)
      const title = !get('opening').hidden && get('experience').inert && !menu.open
      const finale = get('finale')
      if (finale?.open) {
        hold(new Set())
        nav.drive(0, 0)
        if (tapped(1)) get('finaleClose').click()
        else browse(finale, tapped)
      } else if (title || menu.open) {
        hold(new Set())
        nav.drive(0, 0)
        if (menu.open && tapped(1)) menu.dispatchEvent(new Event('cancel', { cancelable: true }))
        else if (menu.open && tapped(9)) get('resumeGame').click()
        else if (!title) browse(menu, tapped)
        else if (get('transport').hidden) browse(get('titleCard'), tapped)
        else if (tapped(0) || tapped(9)) get('skipFilm').click()
      } else if (tapped(9)) {
        hold(new Set())
        nav.drive(0, 0)
        get('pauseGame').click()
      } else {
        const place = stations.place || (nav.seated ? 'seat' : 'walk')
        // A button held through a change of seat must be let go first.
        if (place !== last) stale = new Set([...pressed].filter((i) => before.has(i)))
        last = place
        for (const i of stale) if (!pressed.has(i)) stale.delete(i)
        const fresh = [...pressed].filter((i) => !stale.has(i))
        hold(keysFor(place, fresh, { x: lx, y: ly }, !get('missionAction').hidden))
        nav.drive(place === 'walk' ? lx : 0, place === 'walk' ? ly : 0, rx * Math.abs(rx) * dt * 2.6, ry * Math.abs(ry) * dt * 1.8)
      }
      before = pressed
      const { jolt } = stations
      if (jolt.count !== shaken) {
        shaken = jolt.count
        if (active && !reduced)
          pad.vibrationActuator?.playEffect?.('dual-rumble', {
            duration: 220,
            strongMagnitude: Math.min(1, jolt.force),
            weakMagnitude: Math.min(1, jolt.force * 0.6),
          })?.catch?.(() => {})
      }
    },
  }
}
