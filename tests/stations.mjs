// Drives the consoles through the real page, keys and buttons.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const server = await createServer({
  server: { port: 5179, host: '127.0.0.1', hmr: false },
  logLevel: 'error',
})
await server.listen()
const errors = []
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } })
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 600)))
await page.goto(server.resolvedUrls.local[0] + '?test')
await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 90000 })
await page.evaluate(async () => {
  const { Vector3 } = await import('/node_modules/three/build/three.module.js')
  const still = new Vector3()
  let t = 20
  window.step = (seconds) => {
    for (let i = 0; i < seconds * 30; i++) {
      t += 1 / 30
      window.tour.stations.tick(1 / 30, t, still, true)
      window.tour.nav.tick(1 / 30)
    }
  }
  window.sit = (name) => {
    window.tour.nav.sit(name)
    window.step(0.1)
  }
  window.tour.nav.choose(0)
  window.step(0.1)
})
const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.tour.stations.game.state)))
const step = (s) => page.evaluate((n) => window.step(n), s)
const sit = (name) => page.evaluate((n) => window.sit(n), name)
const shown = (id) => page.locator(id).isVisible()

assert((await page.locator('#mission').innerText()).includes('Find the silent buoy'))
assert(!(await shown('#console')))
await step(0.5)
assert((await shown('#guide')) && (await page.locator('.guided').getAttribute('id')) === 'goStation', 'New players are guided')
await page.locator('#goStation').click()
assert(await shown('#course'), 'The card leads to the captain’s chair')
await page.evaluate(() => {
  window.tour.warp.frame.system = 1
  window.step(0.1)
})
// The introduction can be left at any time and stays away.
await sit('Science 01')
await step(0.5)
assert(await shown('#guide'))
await page.keyboard.press('k')
await step(0.5)
assert(!(await shown('#guide')) && !(await page.locator('.guided').count()))
assert.equal(await page.evaluate(() => localStorage.getItem('first-light.guide')), 'off')
await sit('Captain’s chair')
// Orders from the chair reach the crew.
await page.keyboard.press('b')
await step(2)
let s = await state()
assert(s.orders.scan && s.contacts[0].scan > 0.1, 'The crew scans')
await page.keyboard.press('b')
assert(!(await state()).orders.scan)
// In peace the screens change only for whoever scans at Science, and show a
// close picture of the contact.
const closeUp = () => page.evaluate(async () => {
  const { live } = await import('/src/panels.js')
  return [live.amount.value > 0, live.shot.value.x, live.shot.value.y]
})
assert.deepEqual((await closeUp()).slice(0, 2), [false, 0])
await sit('Science 01')
await step(1)
const early = await closeUp()
assert(early[0] && early[1] === 1 && early[2] < 1, 'Science sees what it scans')
await page.keyboard.down('Space')
await step(5)
await page.keyboard.up('Space')
s = await state()
assert(s.stage === 'combat' && !s.scanning)
await sit('Tactical')
await page.keyboard.press('x')
await step(7)
await page.keyboard.press('Space')
s = await state()
assert(s.shieldsUp && s.charge < 1, 'Phasers fired')
const pages = () => page.evaluate(async () => {
  const { live } = await import('/src/panels.js')
  return [live.amount.value, live.wide.value?.image.width, live.square.value?.image.height]
})
assert.deepEqual(await pages(), [1, 1024, 960], 'The bridge screens follow the fight')
await page.evaluate(() => window.tour.render(30))
assert.equal(await page.locator('#contacts button').count(), 3)
// In a flat window the targets share one row and leave most of the view free.
const before = page.viewportSize()
await page.setViewportSize({ width: 720, height: 480 })
await step(0.05)
const flat = await page.evaluate(() => {
  const rows = new Set([...document.querySelectorAll('#contacts button')].map((b) => b.offsetTop))
  return [rows.size, document.getElementById('console').offsetHeight < 160]
})
assert.deepEqual(flat, [1, true])
await page.setViewportSize(before)
await step(0.05)
// The list shows where everybody is and who is about to attack.
await page.evaluate(() => {
  const { state } = window.tour.stations.game
  const foes = state.contacts.filter((c) => c.kind === 'drone')
  for (const [i, c] of foes.entries()) Object.assign(c, { x: i - 1, y: 5, cool: i ? 9 : 0.5 })
  window.step(0.1)
})
assert.equal(await page.locator('#contacts .aiming').count(), 1)
assert(await page.evaluate(() => {
  const b = document.querySelector('#contacts .aiming')
  return +b.style.getPropertyValue('--aim') > 0.5 && b.style.getPropertyValue('--way').endsWith('rad')
}))
await page.keyboard.press('c')
assert.equal(await page.evaluate(() => window.tour.nav.seated.name), 'Helm')
await page.keyboard.press('w')
await page.keyboard.down('d')
await step(1)
await page.keyboard.up('d')
s = await state()
assert(s.throttle === 0.25 && s.yawRate > 0.1 && s.turn === 0)
await sit('Engineering 01')
await page.locator('#power button[aria-label="More power to weapons"]').click()
assert.equal((await state()).power.weapons, 3)
await page.keyboard.press('e')
await step(0.1)
assert(!(await shown('#console')), 'Standing up closes the console')
// A cleared system on patrol earns a refit, by key or by button.
for (const [width, height] of [[1000, 640], [390, 780], [740, 360]]) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => {
    const { game } = window.tour.stations
    game.reset()
    window.tour.warp.frame.system = 0
    window.step(0.1)
    game.resume({ mission: 4, patrolling: true, wave: 1, cleared: 2, owed: 2 })
    window.sit('Captain’s chair')
  })
  assert(await shown('#refits'))
  const clear = await page.evaluate(
    () => document.getElementById('mission').getBoundingClientRect().bottom <= document.getElementById('course').getBoundingClientRect().top,
  )
  assert(clear, 'Refits cover the course panel at ' + width + '×' + height)
  if (process.env.SHOTS) {
    await page.evaluate(() => window.tour.render(30))
    await page.screenshot({ path: process.env.SHOTS + '/refit' + width + '.png' })
  }
  await page.keyboard.press('b')
  await page.locator('#refits button').first().click()
  await step(0.1)
  s = await state()
  assert(s.refit.plating === 1 && s.refit.phasers === 1 && !s.owed)
  assert(!(await shown('#refits')))
}
// A damaged system is repaired in Engineering, by key or by button.
for (const [width, height] of [[1000, 640], [390, 780], [740, 360], [320, 568], [568, 320]]) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => {
    const { game } = window.tour.stations
    game.reset()
    window.tour.warp.frame.system = 0
    window.step(0.1)
    game.resume({ mission: 4, patrolling: true, wave: 3 })
    window.tour.warp.frame.system = 1
    window.sit('Tactical')
    window.step(0.1)
    game.state.damage = { id: 'weapons', row: [true, false, true, true, true, false], at: 0, time: 0, stall: 0, crew: 0 }
    window.step(0.05)
  })
  assert(await shown('#condition .harm'))
  await page.locator('#goStation').click()
  await step(0.05)
  assert.equal(await page.locator('#console').getAttribute('data-station'), 'engineering')
  assert((await shown('#mend')) && !(await page.locator('#tools > button:last-child').isVisible()))
  const fits = await page.evaluate(() => {
    const box = (o) => document.querySelector(o).getBoundingClientRect(),
      [card, desk, strip, less] = ['#mission', '#console', '.harmed .relays', '.harmed button'].map(box),
      [lamps, mend, name] = ['#mend .relays', '#mend', '.harmed b'].map(box)
    // Either beside the name of the system or on the button, never both.
    const placed = strip.width
      ? !lamps.width && strip.right <= less.left && strip.top >= name.bottom - 2 && strip.bottom <= desk.bottom
      : lamps.width && lamps.left >= mend.left + 4 && lamps.right <= mend.right - 4
    return (card.bottom <= desk.top || card.left >= desk.right) && placed
  })
  assert(fits, 'Repairs fit ' + width + '×' + height)
  for (let i = 0; i < 80 && (await state()).damage; i++) {
    const on = await page.evaluate(() => { const d = window.tour.stations.game.state.damage; return !d.stall && !d.row[d.at] })
    if (on && width === 1000) await page.keyboard.press('Space')
    else if (on) await page.locator('#mend').click()
    await step(0.05)
  }
  assert(!(await state()).damage && !(await shown('#mend')) && !(await shown('#condition .harm')))
}
// A call offers two answers, in every layout, by key or by button.
for (const [width, height] of [[1000, 640], [390, 780], [740, 360]]) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => {
    const { game } = window.tour.stations
    game.reset()
    window.tour.warp.frame.system = 0
    window.step(0.1)
    game.resume({ mission: 4, patrolling: true, wave: 1 })
    window.sit('Captain’s chair')
    while (game.state.call !== 'probe') game.surprise('hail')
    window.step(0.1)
  })
  await page.locator('#goStation').click()
  await step(0.2)
  assert((await page.locator('#readout').innerText()).startsWith('Halden Post: “Our new telescope'))
  assert.equal(await page.locator('.reply').count(), 2)
  const apart = await page.evaluate(() => {
    const box = (id) => document.getElementById(id).getBoundingClientRect()
    return box('mission').bottom <= box('console').top || box('mission').left >= box('console').right
  })
  assert(apart, 'The call covers the mission card at ' + width + '×' + height)
  if (width === 1000) await page.keyboard.press('a')
  else await page.locator('.reply').first().click()
  await step(0.1)
  s = await state()
  assert(s.favor === 'map' && s.stage === 'patrol' && !(await shown('.reply >> nth=0')))
  assert.equal(await page.locator('#readout').innerText(), 'The next opponents are already scanned.')
}
await page.setViewportSize({ width: 1000, height: 640 })
// A locked mouse is free at a console, and locked again after standing up.
{
  const lock = (on) => page.waitForFunction((on) => !!document.pointerLockElement === on, on, { timeout: 15000 })
  await sit('Captain’s chair')
  await page.keyboard.press('e')
  await page.evaluate(() => window.tour.nav.requestLook())
  await lock(true)
  await sit('Tactical')
  await lock(false)
  await sit('Helm')
  // A browser that refuses to lock again so soon is asked once more.
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.requestPointerLock = function () {
      delete HTMLCanvasElement.prototype.requestPointerLock
      return Promise.reject(new Error('Too soon'))
    }
  })
  await page.keyboard.press('e')
  await page.waitForTimeout(100)
  assert(!(await page.evaluate(() => !!document.pointerLockElement)))
  await page.keyboard.press('w')
  await lock(true)
  await sit('Captain’s chair')
  await lock(false)
  // Straight from the chair the lock is still on its way when it is not wanted.
  await sit('Science 01')
  await page.waitForTimeout(400)
  assert(!(await page.evaluate(() => !!document.pointerLockElement)))
  await page.keyboard.press('e')
  await lock(true)
  await page.evaluate(() => window.tour.nav.unlock())
  await lock(false)
}
// Power flows to the freighter while Space is held, and stops with it.
await page.evaluate(() => {
  const { game } = window.tour.stations
  game.reset()
  game.resume({ mission: 2 })
  game.state.checkpoint = 'transfer'
  window.tour.warp.frame.system = 2
  window.step(0.1)
  window.sit('Engineering 01')
})
assert((await shown('#feed')) && !(await shown('#power')))
await page.keyboard.down(' ')
await step(2)
await page.keyboard.up(' ')
s = await state()
assert(s.signal > 0.1 && s.heat > 0.4 && !s.sending, 'Power flows')
await step(2)
assert((await state()).heat < 0.05, 'The line cools')
await page.evaluate(() => window.tour.stations.game.state.signal = 0.999)
await page.keyboard.down(' ')
await step(0.5)
await page.keyboard.up(' ')
assert.equal((await state()).stage, 'return')
assert((await shown('#power')) && !(await shown('#feed')))
// The transporter answers to one press, and only with the shields down.
await page.evaluate(() => {
  const { game } = window.tour.stations
  game.reset()
  game.resume({ mission: 3 })
  Object.assign(game.state, { checkpoint: 'beam', shieldsUp: true })
  window.tour.warp.frame.system = 4
  window.step(0.1)
  window.sit('Science 01')
})
assert((await shown('#energize')) && !(await page.locator('#tools .hold').filter({ visible: true }).count()))
assert(await page.locator('#energize').isDisabled(), 'Shields stop the transporter')
await page.keyboard.press('x')
const aimed = (hit) => page.evaluate((hit) => {
  const { state } = window.tour.stations.game
  state.jam = 0
  for (let i = 0; i < 400 && Math.abs(state.pattern - state.lock) < 0.05 !== hit; i++) window.step(0.05)
}, hit)
await aimed(true)
await page.keyboard.press(' ')
await step(2)
s = await state()
assert(s.group === 1 && s.signal > 0.2, 'The first group is over')
await page.evaluate(() => (window.tour.stations.game.state.lock = 0.95))
await page.evaluate(() => { const { state } = window.tour.stations.game; for (let i = 0; i < 400 && state.pattern > 0.3; i++) window.step(0.05) })
await page.keyboard.press(' ')
await step(0.1)
assert((await state()).jam > 0 && (await page.locator('#energize').isDisabled()), 'A miss costs time')
// The Foundry shows when it can be hit, and the helm how far the blast reaches.
await page.evaluate(() => {
  const { game } = window.tour.stations
  game.reset()
  game.resume({ mission: 4 })
  window.tour.warp.frame.system = 3
  window.step(0.1)
  Object.assign(game.state, { signal: 0.999, tune: game.state.carrier })
  window.sit('Science 01')
  window.step(0.3)
  window.sit('Tactical')
})
assert((await page.locator('#tools').innerText()).includes('Hatch closed'))
const alarm = () => page.evaluate(async () => (await import('/src/alarm.js')).alarm.value)
await step(8)
assert((await alarm()) > 0.6, 'A fight turns the lights red')
assert(!(await page.locator('#tools').innerText()).includes('Hatch closed'))
// Hurt, it throws slag. Close to its end the crane takes hold of the ship.
const wound = (hp) => page.evaluate((hp) => {
  const { game } = window.tour.stations
  const foundry = game.state.contacts.find((c) => c.kind === 'foundry')
  Object.assign(foundry, { open: true, phase: 5, hp })
  game.choose(foundry.id)
  game.state.charge = 1
  game.fire()
  window.step(0.1)
}, hp)
await wound(111)
assert(await shown('#contacts .slag'), 'The slag bomb can be picked as a target')
await wound(56)
assert.equal(await page.locator('#mission strong').innerText(), 'Tear loose')
await sit('Engineering 01')
assert.equal(await page.locator('#readout').innerText(), 'The crane holds us. Engines to 4.')
await page.evaluate(() => {
  const { game } = window.tour.stations
  while (game.state.power.engines < 4) game.setPower('engines', 1)
})
await step(2)
assert.match(await page.locator('#readout').innerText(), /^Tearing loose: \d+%$/)
await step(2.5)
assert((await state()).stage !== 'combat' || !(await state()).contacts.some((c) => c.grab), 'Full engine power breaks the hold')
assert.deepEqual((await state()).power, { engines: 2, shields: 2, weapons: 2 }, 'Then the reactor goes back to its old setting')
await sit('Tactical')
await page.evaluate(() => {
  const { game } = window.tour.stations
  const foundry = game.state.contacts.find((c) => c.kind === 'foundry')
  Object.assign(foundry, { open: true, phase: 5, hp: 1 })
  game.choose(foundry.id)
  game.state.charge = 1
  game.fire()
})
await sit('Helm')
assert.match(await page.locator('#readout').innerText(), /^Distance 8\.0 km of 26 km\. Turn (left|right)$/)
await step(2)
assert.equal(await page.locator('#radio.on b').innerText(), 'Engineering', 'The crew comments on the new scene')
// Hits show on the bridge. However many land, the light sinks at most once a
// second and never jumps, and with reduced motion it barely moves.
const dips = (reduced) => page.evaluate(async (reduced) => {
  const { createDamage } = await import('/src/mission/damage.js')
  const { sag } = await import('/src/alarm.js')
  const root = new window.tour.scene.constructor()
  const damage = createDamage(root, reduced)
  let last = 0, rising = false, count = 0, jump = 0, deepest = 0, shown = 0
  for (let i = 0; i < 500; i++) {
    if (i % 5 === 0) damage.hit(1, 'helm')
    damage.tick(0.02, 20, true, 'helm')
    if (sag.value > last && !rising) count++
    rising = sag.value > last
    jump = Math.max(jump, Math.abs(sag.value - last))
    deepest = Math.max(deepest, sag.value)
    last = sag.value
    shown = Math.max(shown, root.children[0].children.filter((m) => m.visible).length)
  }
  damage.reset()
  return { count, jump, deepest, shown, left: sag.value + Number(damage.active) }
}, reduced)
{
  const full = await dips(false), calm = await dips(true)
  assert(full.count >= 5 && full.count <= 10 && full.jump < 0.15 && full.deepest > 0.9, JSON.stringify(full))
  assert(calm.count <= 10 && calm.jump < 0.02 && calm.deepest <= 0.3 && calm.shown < full.shown, JSON.stringify(calm))
  assert(!full.left && !calm.left, 'Repairs clear everything')
}
// The difficulty is a choice that lasts beyond the story.
await page.evaluate(() => document.querySelector('#level button:last-child').click())
assert.equal((await state()).level, 'hard')
assert.equal(await page.evaluate(() => localStorage.getItem('first-light.level')), 'hard')
await page.evaluate(() => {
  window.tour.stations.game.reset()
  window.tour.stations.game.resume({ mission: 4 })
  document.querySelectorAll('#level button')[1].click()
})
assert.equal((await state()).level, 'normal')
assert.equal(await alarm(), 0, 'The lights are white again after the fight')
// The story ends on its last page, which names the original and can be reread.
await page.evaluate(() => {
  const { game } = window.tour.stations
  game.reset()
  game.resume({ mission: 4, checkpoint: 'return', there: true, time: 999, cleared: 21, tale: { times: { 1: 60, 2: 70, 3: 80 }, cargo: 3, defeats: 1 } })
  window.tour.warp.frame.system = 3
  window.step(0.1)
  window.tour.warp.frame.system = 0
  window.step(1)
})
assert(!(await shown('#finale')), 'The arrival comes first')
await step(3)
assert(await shown('#finale'))
assert.deepEqual(await page.locator('#finale dd').allTextContents(), ['17', '3 / 3', '21', '20:09', '1'])
assert.equal(await page.locator('#finale a').first().getAttribute('href'), 'https://github.com/gameified-films/uss-enterprise')
for (const [width, height] of [[320, 568], [375, 667], [667, 375], [1000, 640]]) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => Promise.all(document.getElementById('finale').getAnimations().map((o) => o.finished)))
  assert(await page.evaluate(() => {
    const o = document.getElementById('finale'), box = o.getBoundingClientRect()
    return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight && o.scrollWidth <= o.clientWidth && document.querySelector('#finale footer').getBoundingClientRect().bottom <= box.bottom
  }), 'The last page fits ' + width + '×' + height)
}
await page.keyboard.press('Escape')
assert(!(await shown('#finale')) && !(await shown('#pauseMenu')), 'Escape closes only the last page')
assert(await shown('#missionAction'))
await page.evaluate(() => window.tour.stations.game.next())
await step(0.1)
await page.locator('#pauseGame').click()
await page.locator('#logbook summary').click()
await page.locator('#retell').click()
assert((await shown('#finale')) && !(await shown('#finalePatrol')))
await page.locator('#finaleClose').click()
assert(await shown('#pauseMenu'), 'The game stays paused')
// Both volumes answer to the keyboard and are kept for the next visit.
await page.keyboard.press('Escape')
await page.locator('#settings summary').click()
await page.locator('#mixer input').first().focus()
for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft')
assert.deepEqual(await page.locator('#mixer b').allTextContents(), ['80 %', '100 %'])
assert.equal(await page.evaluate(() => localStorage.getItem('first-light.volume.all')), '80')
await page.keyboard.press('Escape')
await page.locator('#resumeGame').click()
// The logbook keeps the best time and ignores a slower one.
const finish = (time) => page.evaluate((time) => {
  const { state } = window.tour.stations.game
  window.tour.warp.frame.system = 3
  window.step(0.1)
  Object.assign(state, { stage: 'return', time })
  window.tour.warp.frame.system = 0
  window.step(0.1)
  window.tour.stations.game.reset()
  window.tour.stations.game.resume({ mission: 4 })
  return JSON.parse(localStorage.getItem('first-light.records')).times[4]
}, time)
assert(Math.abs((await finish(200)) - 200) < 1)
assert(Math.abs((await finish(300)) - 200) < 1)
assert(Math.abs((await finish(150)) - 150) < 1)
assert.equal(await page.locator('#logbook dd').nth(3).textContent(), '2:30')
await page.evaluate(() => localStorage.removeItem('first-light.story'))
// The main menu starts the story again.
await page.evaluate(() => {
  window.tour.nav.restart()
  window.step(0.1)
})
s = await state()
assert(s.stage === 'depart' || s.stage === 'survey')
for (const [width, height] of [[390, 780], [740, 360], [560, 420], [860, 560], [1000, 640], [1280, 720]]) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => {
    window.tour.warp.frame.system = 1
    window.sit('Captain’s chair')
  })
  assert(
    await page.evaluate(() => {
      const box = document.getElementById('course').getBoundingClientRect()
      return document.getElementById('mission').getBoundingClientRect().bottom <= box.top || document.getElementById('course').hidden
    }),
    'Orders cover the course panel at ' + width + '×' + height,
  )
  for (const name of ['Helm', 'Tactical', 'Science 01', 'Engineering 01']) {
    await sit(name)
    const fits = await page.evaluate(() => {
      const box = document.getElementById('console').getBoundingClientRect()
      const card = document.getElementById('mission').getBoundingClientRect()
      const clear = card.bottom <= box.top || card.left >= box.right || card.right <= box.left
      for (const row of document.querySelectorAll('#power > div'))
        if (row.offsetParent && row.firstChild.firstChild.getBoundingClientRect().right > row.children[1].getBoundingClientRect().left) return ['label covered']
      for (const b of document.querySelectorAll('#tools > button:not(.reply)')) {
        const label = document.createRange()
        label.selectNodeContents(b.firstChild)
        if (b.offsetParent && (label.getClientRects().length > 1 || b.scrollWidth > b.clientWidth + 1)) return [b.innerText + ' does not fit']
      }
      return [box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight, clear]
    })
    assert.deepEqual(fits, [true, true], name + ' console at ' + width + '×' + height)
  }
}
assert.deepEqual(errors, [])
await page.evaluate(() => {
  window.tour.stations.game.state.stage = 'approach'
  window.tour.stations.game.state.contacts = []
  window.step(2)
})
assert.equal((await pages())[0], 0, 'After the fight the usual pages return')
// Space looks different in every patrol fight, and as before outside of one.
{
  const seen = await page.evaluate(() => {
    const { stations, warp, scene, camera } = window.tour, { game } = stations, still = new camera.position.constructor()
    const pane = scene.getObjectByName('Contacts').children.find((o) => o.material.uniforms.since)
    const wait = (n) => { for (let i = 0; i < n; i++) stations.tick(0.05, 30, still, true) }
    const out = []
    for (const system of [1, 2, 3, 4, 5, 6]) {
      game.reset()
      warp.frame.system = 0
      wait(1)
      game.resume({ mission: 4, patrolling: true })
      warp.frame.system = system
      wait(60)
      const during = pane.visible && pane.material.uniforms.kind.value
      game.state.stage = 'patrol'
      game.state.contacts = []
      wait(60)
      out.push([during, pane.visible])
    }
    game.reset()
    game.resume({ mission: 1 })
    warp.frame.system = 1
    game.state.stage = 'combat'
    wait(20)
    out.push(pane.visible)
    game.reset()
    warp.frame.system = 0
    wait(1)
    return out
  })
  assert.deepEqual(seen, [[1, false], [2, false], [3, false], [4, false], [5, false], [6, false], false])
}
// On phones no panel covers another, and every control fits a thumb.
{
  const phone = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, locale: 'de-DE' })
  const p = await phone.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(server.resolvedUrls.local[0] + '?test')
  await p.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 90000 })
  // The largest text must fit as well, on tablets and in windows, too.
  for (const [width, height, size = 0] of [[320, 568], [375, 667], [393, 852], [667, 375], [852, 393], [375, 667, 2], [430, 932, 2], [852, 393, 2], [820, 1180, 2], [1280, 720, 1], [1280, 720, 2]]) {
    await p.setViewportSize({ width, height })
    await p.evaluate((size) => document.querySelectorAll('#textSize button')[size].click(), size)
    if (size) assert(await p.evaluate(() => Number(document.documentElement.style.getPropertyValue('--zoom')) > 1), 'The text grows at ' + width + 'x' + height)
    const faults = await p.evaluate(() => {
      const { stations, nav, warp } = window.tour
      const still = new window.tour.camera.position.constructor()
      const { state } = stations.game
      const box = (o) => {
        const r = o?.getBoundingClientRect()
        return r?.width && getComputedStyle(o).visibility !== 'hidden' ? r : null
      }
      const faults = []
      for (const [seat, checkpoint, mission = 1] of [['Captain’s chair', 'combat'], ['Tactical', 'combat'], ['Helm', 'approach'], ['Helm', 'combat'], ['Science 01', 'restore'], ['Science 01', 'combat'], ['Science 01', 'search', 2], ['Engineering 01', 'approach'], ['Engineering 01', 'transfer', 2], ['Science 01', 'beam', 3]]) {
        state.mission = mission
        for (const system of [0, mission === 3 ? 4 : mission]) {
          state.checkpoint = checkpoint
          warp.frame.system = system
          stations.tick(0.05, 30, still, true)
        }
        nav.sit(seat)
        stations.tick(0.05, 30, still, true)
        document.getElementById('notice').textContent = 'Kapsel an Bord · Ein Umbau kommt dazu'
        const boxes = ['notice', 'mission', 'console', 'course', 'tray', 'pauseGame', 'seat'].map((id) => [id, box(document.getElementById(id))]).filter(([, r]) => r)
        boxes.forEach(([a, r], i) => {
          if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) faults.push(seat + ': ' + a + ' leaves the screen')
          for (const [b, o] of boxes.slice(i + 1))
            if (Math.min(r.right, o.right) - Math.max(r.left, o.left) > 1 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 1) faults.push(seat + ': ' + a + ' covers ' + b)
        })
        for (const b of document.querySelectorAll('#tools > button')) if (box(b) && box(b).height < 44) faults.push(seat + ': ' + b.innerText + ' is too small')
      }
      state.mission = 1
      return faults
    })
    assert.deepEqual(faults, [], width + 'x' + height)
  }
  await p.evaluate(() => document.querySelector('#textSize button').click())
  // At home the card names the next destination, however small the screen.
  for (const [width, height] of [[320, 568], [568, 320], [720, 480]]) {
    await p.setViewportSize({ width, height })
    const lines = await p.evaluate(() => {
      const { stations, nav, warp, camera } = window.tour, still = new camera.position.constructor()
      warp.frame.system = 0
      return [1, 2, 3, 4].map((mission) => {
        stations.game.reset()
        stations.game.resume({ mission })
        nav.sit('Captain’s chair')
        stations.tick(0.3, 30, still, true)
        const card = document.getElementById('mission').getBoundingClientRect()
        return document.getElementById('brief').getClientRects().length > 0 && card.bottom < document.getElementById('course').getBoundingClientRect().top
      })
    })
    assert.deepEqual(lines, [true, true, true, true], 'The destination is readable at ' + width + 'x' + height)
    const advice = await p.evaluate(() => {
      const { stations, nav, warp, camera } = window.tour, { game } = stations, still = new camera.position.constructor()
      return ['Captain’s chair', 'Tactical', 'Engineering 01'].map((seat) => {
        game.reset()
        warp.frame.system = 0
        stations.tick(0.05, 30, still, true)
        game.resume({ mission: 1, checkpoint: 'combat', there: true })
        warp.frame.system = 1
        stations.tick(0.05, 30, still, true)
        nav.sit(seat)
        Object.assign(game.state, { stage: 'lost', hull: 0, contacts: [], selected: null, advice: 'fire' })
        stations.tick(0.3, 30, still, true)
        const r = document.getElementById('mission').getBoundingClientRect()
        const clear = ['console', 'course', 'tray', 'seat', 'pauseGame'].every((id) => {
          const o = document.getElementById(id).getBoundingClientRect()
          return !o.width || Math.min(r.right, o.right) - Math.max(r.left, o.left) <= 1 || Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) <= 1
        })
        return clear && document.getElementById('brief').getClientRects().length > 0 && document.getElementById('brief').textContent.includes('Phaser')
      })
    })
    assert.deepEqual(advice, [true, true, true], 'Advice after a defeat is readable at ' + width + 'x' + height)
  }
  // A practice fight starts from the pause menu and gives the story back.
  const drill = () => p.evaluate(() => {
    const { stations, camera } = window.tour
    for (let i = 0; i < 4; i++) stations.tick(0.05, 30, new camera.position.constructor(), true)
    const { state } = stations.game
    return [state.drill, state.stage, state.mission]
  })
  await p.evaluate(() => {
    const { stations, warp } = window.tour
    stations.game.reset()
    warp.frame.system = 0
    document.getElementById('experience').inert = false
  })
  assert.deepEqual(await drill(), [null, 'depart', 1])
  await p.evaluate(() => document.getElementById('pauseGame').click())
  await p.locator('#practice summary').click()
  assert.equal(await p.locator('#practice .choice button:visible').count(), 1, 'Opponents nobody has met stay out of the list')
  await p.locator('#practice .choice button:visible').click()
  assert.deepEqual(await drill(), ['drones', 'combat', 1])
  assert(!(await p.locator('#pauseMenu').isVisible()) && (await p.locator('#console').isVisible()))
  await p.evaluate(() => document.getElementById('pauseGame').click())
  await p.locator('#pauseMenu .stop').click()
  assert.deepEqual(await drill(), [null, 'depart', 1])
  await p.evaluate(() => document.getElementById('pauseGame').click())
  await p.locator('#logbook summary').click()
  assert.equal(await p.locator('.replay:visible').count(), 0, 'Only finished missions can be flown again')
  assert(!(await p.locator('#resumeGame').isVisible()), 'An open page fills the menu')
  await p.keyboard.press('Escape')
  assert(await p.locator('#practice').isVisible(), 'Escape goes back one step')
  // One press on the button that erases the story only asks.
  await p.locator('#newStory').click()
  assert(await p.locator('#newStory.sure').isVisible() && await p.locator('#pauseMenu').isVisible())
  await p.locator('#practice summary').focus()
  assert.equal(await p.locator('.sure').count(), 0)
  await p.locator('#resumeGame').click()
  // From patrol at another system, a replay starts at Sol and leads back.
  await p.evaluate(() => {
    const { stations, warp } = window.tour
    stations.game.reset()
    stations.game.resume({ mission: 4, patrolling: true, wave: 2 })
    // Finishing the first mission is what enters its time.
    stations.game.replay(1)
    Object.assign(stations.game.state, { stage: 'return', time: 200 })
  })
  await p.evaluate(() => {
    const { stations, warp, camera } = window.tour, still = new camera.position.constructor()
    warp.place(1)
    stations.game.state.contacts = []
    stations.tick(0.05, 30, still, true)
    stations.game.state.stage = 'return'
    warp.place(0)
    stations.tick(0.05, 30, still, true)
    stations.game.dismiss()
    warp.place(3)
    stations.tick(0.05, 30, still, true)
  })
  await p.evaluate(() => document.getElementById('pauseGame').click())
  await p.locator('#logbook summary').click()
  assert.equal(await p.locator('.replay:visible').count(), 1)
  await p.locator('.replay:visible').click()
  assert.deepEqual(await drill(), [null, 'depart', 1])
  assert.equal(await p.evaluate(() => window.tour.warp.frame.system), 0)
  for (const [width, height, size = 0] of [[1000, 660], [1280, 720], [1280, 720, 2], [375, 667], [852, 393]]) {
    await p.setViewportSize({ width, height })
    await p.evaluate((size) => document.querySelectorAll('#textSize button')[size].click(), size)
    for (const stage of ['depart', 'combat', 'complete']) {
      const clear = await p.evaluate((stage) => {
        const { stations, camera } = window.tour, { state } = stations.game
        state.stage = stage
        state.contacts = stage === 'combat' ? [{ id: 900, kind: 'drone', name: 'Drone A', x: 0, y: 9, h: 0.5, hp: 60, full: 60, scan: 0, slot: 0, cool: 9 }] : []
        stations.tick(0.3, 30, new camera.position.constructor(), true)
        const r = document.getElementById('mission').getBoundingClientRect()
        return ['course', 'tray', 'seat', 'pauseGame'].filter((id) => {
          const o = document.getElementById(id).getBoundingClientRect()
          return o.width && Math.min(r.right, o.right) - Math.max(r.left, o.left) > 1 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 1
        })
      }, stage)
      assert.deepEqual(clear, [], 'Replay card, ' + stage + ' at ' + width + 'x' + height)
    }
  }
  await p.evaluate(() => document.querySelector('#textSize button').click())
  assert(await p.locator('#endPractice').isVisible())
  await p.keyboard.press('u')
  assert.deepEqual((await drill()).slice(0, 1), [null])
  assert.deepEqual(await p.evaluate(() => [window.tour.warp.frame.system, window.tour.stations.game.state.patrolling]), [3, true])
  await phone.close()
}
// A reload in the middle of a mission brings the player back to the same step,
// and the fight waits until somebody has taken a seat.
{
  const visit = await browser.newPage({ viewport: { width: 700, height: 440 } })
  visit.on('pageerror', (e) => errors.push(e.message))
  const open = async (act) => {
    await visit.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 90000 })
    return visit.evaluate(act)
  }
  await visit.goto(server.resolvedUrls.local[0] + '?test')
  await open(() => {
    const { stations, warp, camera } = window.tour, { game } = stations, still = new camera.position.constructor()
    game.reset()
    game.resume({ mission: 2 })
    stations.tick(0.05, 30, still, true)
    game.state.checkpoint = 'combat'
    game.state.power = { engines: 1, shields: 4, weapons: 1 }
    warp.frame.system = 2
    stations.tick(0.05, 30, still, true)
  })
  await visit.reload()
  const back = await open(() => {
    const { stations, nav, warp, camera } = window.tour, { state } = stations.game, still = new camera.position.constructor()
    const wait = (n) => { for (let i = 0; i < n; i++) stations.tick(0.05, 30, still, true) }
    const where = () => JSON.stringify(state.contacts.map((c) => [c.x, c.y]))
    wait(1)
    const before = where()
    wait(200)
    const out = { stage: state.stage, system: warp.frame.system, name: document.getElementById('location').textContent, power: state.power.shields, up: state.shieldsUp, hull: state.hull, still: before === where() }
    nav.sit('Tactical')
    wait(20)
    return { ...out, moves: before !== where() }
  })
  assert.deepEqual(back, { stage: 'combat', system: 2, name: 'Neris', power: 4, up: true, hull: 100, still: true, moves: true })
  await visit.close()
  assert.deepEqual(errors, [])
}
await browser.close()
await server.close()
console.log('Consoles answer to keys and buttons and fit small screens')
