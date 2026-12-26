// Plays the first mission and a patrol without a browser.
import { fit } from '../src/mission/textsize.js'
import { adviceTexts, counsel, tally } from '../src/mission/advice.js'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { objective, createEncounter, drills, reading, relays, HOME, SITE, holdRange, missions, quirks } from '../src/mission/encounter.js'
import { calls, favors } from '../src/mission/calls.js'
import { advise, guideTexts } from '../src/mission/guide.js'
import { farewells, summary } from '../src/mission/finale.js'
import { existsSync, readFileSync } from 'fs'
import { files, skins } from '../src/mission/fleet.js'
import { gunzipSync } from 'zlib'
import { createJolt } from '../src/mission/jolt.js'
import { createRadio, lines } from '../src/mission/radio.js'

function seeded(n) {
  return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646
}
const step = 1 / 30
function run(game, ship, done, limit, act = () => {}) {
  for (let t = 0; t < limit; t += step) {
    act()
    game.update(step, ship)
    if (done()) return t
  }
  assert.fail('Stuck in ' + game.state.stage)
}
let wins = 0,
  hulls = 0,
  retries = 0,
  retries3 = 0,
  retries4 = 0,
  spare = 99,
  saved = [0, 0],
  tides = 0
const evacuations = [[], []]
const blows = []
const hunts = []
for (let seed = 1; seed <= 40; seed++) {
  const game = createEncounter(seeded(seed * 7919)),
    { state } = game
  const ship = { system: HOME, running: false, station: null }
  game.update(step, ship)
  assert.equal(state.stage, 'depart')
  ship.system = SITE
  ship.station = 'science'
  game.update(step, ship)
  assert.equal(state.stage, 'survey')
  state.scanning = true
  run(game, ship, () => state.stage === 'combat', 6)
  // A plain player raises shields and fires, without scanning or steering.
  ship.station = 'tactical'
  game.shields()
  run(game, ship, () => state.stage !== 'combat', 150, () => game.fire())
  if (state.stage === 'lost') {
    game.retry()
    assert.equal(state.stage, 'combat')
    assert(state.hull === 100 && state.contacts.filter((c) => c.kind === 'drone').length === 3)
    continue
  }
  wins++
  hulls += state.hull
  assert.equal(state.stage, 'approach')
  ship.station = 'helm'
  run(game, ship, () => state.stage === 'restore', 90, () => {
    const buoy = state.contacts.find((c) => c.kind === 'buoy')
    state.turn = Math.max(-1, Math.min(1, game.angle(buoy) * 4))
    if (state.throttle < 1) game.throttle(0.25)
  })
  assert(game.range(game.target()) > 0.8 && game.range(game.target()) <= holdRange + 0.1)
  ship.station = 'science'
  if (state.shieldsUp) {
    game.update(1, ship)
    assert.equal(state.signal, 0, 'Shields block the repair')
    game.shields()
  }
  run(game, ship, () => state.stage === 'return', 40, () => {
    state.tuneInput = Math.sign(state.carrier - state.tune)
  })
  ship.system = HOME
  ship.station = 'captain'
  game.update(step, ship)
  assert(state.stage === 'complete' && state.hull === 100)
  game.next()
  assert(state.stage === 'depart' && state.mission === 2)
  ship.system = 2
  ship.station = 'science'
  game.update(step, ship)
  assert(state.stage === 'search' && state.contacts.length === 4)
  run(game, ship, () => state.stage === 'approach', 40, () => (state.scanning = true))
  assert(state.contacts.length === 1 && state.contacts[0].kind === 'freighter')
  ship.station = 'helm'
  run(game, ship, () => state.stage === 'power', 90, () => {
    state.turn = Math.max(-1, Math.min(1, game.angle(state.contacts[0]) * 4))
    if (state.throttle < 1) game.throttle(0.25)
  })
  game.shields()
  game.setPower('shields', 1)
  game.setPower('shields', 1)
  assert(!game.setPower('shields', 1))
  assert.equal(state.power.engines + state.power.weapons + state.power.shields, 6)
  game.update(step, ship)
  assert.equal(state.stage, 'combat')
  ship.station = 'tactical'
  let tries = 0
  run(game, ship, () => state.stage === 'transfer', 900, () => {
    if (state.stage === 'lost') {
      tries++
      game.retry()
    }
    // Every second player goes after the thief, the others ignore it.
    const thief = state.contacts.find((c) => c.loot)
    if (seed % 2 && thief) game.choose(thief.id)
    game.fire()
  })
  retries += tries
  assert(state.cargo === 3 || state.cargo === 2)
  if (state.cargo === 3) saved[seed % 2]++
  // Short bursts start the reactor. A careless hand trips the line.
  ship.station = 'engineering'
  if (seed % 2) {
    state.sending = true
    run(game, ship, () => state.jam > 0, 8)
    assert(state.signal < 0.5 && game.drain().some((e) => e.type === 'tripped'))
  }
  const fed = run(game, ship, () => state.stage === 'return', 60, () => (state.sending = state.heat < (state.sending ? 0.85 : 0.2)))
  assert(fed > 12 && fed < 45, 'Reactor took ' + fed)
  ship.system = HOME
  ship.station = 'captain'
  game.update(step, ship)
  assert.equal(state.stage, 'complete')
  game.next()
  assert(state.stage === 'depart' && state.mission === 3)
  assert.deepEqual(state.power, { engines: 2, shields: 2, weapons: 2 }, 'The reactor starts even again')
  ship.system = 4
  game.update(step, ship)
  assert.equal(state.stage, 'observe')
  ship.station = 'science'
  run(game, ship, () => state.stage === 'combat', 8, () => (state.scanning = true))
  // Fire while it shows, then change seats and scan while it hides.
  let falls = 0,
    move = 0
  const took = run(game, ship, () => state.stage === 'approach', 900, () => {
    if (state.stage === 'lost') {
      falls++
      game.retry()
    }
    const veil = state.contacts.find((c) => c.kind === 'veil')
    const seat = veil?.hidden ? 'science' : 'tactical'
    if (seat !== ship.station && (move += step) > 2.5) {
      ship.station = seat
      move = 0
    }
    state.scanning = ship.station === 'science'
    if (ship.station === 'tactical') game.fire()
  })
  hunts.push(took)
  retries3 += falls
  ship.station = 'helm'
  const fly = (kind) => {
    state.turn = Math.max(-1, Math.min(1, game.angle(state.contacts.find((c) => c.kind === kind)) * 4))
    if (state.throttle < 1) game.throttle(0.25)
  }
  run(game, ship, () => state.stage === 'beam', 90, () => fly('post'))
  // The transporter needs the shields down and a moment of good timing.
  ship.station = 'science'
  assert(state.shieldsUp && !game.energize(), 'Nobody beams through shields')
  game.shields()
  const blind = seed % 2
  // A steady rhythm could miss the swinging pattern for ever.
  const whim = seeded(seed + 900)
  let slips = 0,
    urge = 1
  const beamed = run(game, ship, () => state.stage === 'tow', blind ? 300 : 120, () => {
    // Every second player presses at random and still gets there.
    if (blind ? (move += step) > urge : Math.abs(state.pattern - state.lock) < 0.06) {
      move = 0
      urge = 0.4 + 1.4 * whim()
      game.energize()
      slips += state.jam === 1.6
    }
  })
  evacuations[blind].push(beamed)
  assert(blind || !slips)
  ship.station = 'helm'
  while (state.power.engines > 2) game.setPower('engines', -1)
  for (let i = 0; i < 300; i++) {
    fly('marker')
    game.update(step, ship)
  }
  assert.equal(state.signal, 0, 'The line needs more engine power')
  while (state.power.engines < 3) game.setPower('engines', 1)
  game.drain()
  run(game, ship, () => state.stage === 'return', 60, () => fly('marker'))
  tides += game.drain().filter((e) => e.type === 'tide').length
  ship.system = HOME
  ship.station = 'captain'
  game.update(step, ship)
  assert.equal(state.stage, 'complete')
  game.next()
  assert(state.stage === 'depart' && state.mission === 4)
  ship.system = 3
  ship.station = 'science'
  if (state.shieldsUp) game.shields()
  game.update(step, ship)
  assert.equal(state.stage, 'trace')
  run(game, ship, () => state.stage === 'combat', 40, () => {
    state.tuneInput = Math.sign(state.carrier - state.tune)
  })
  assert.equal(objective(state).title, 'Scan the Foundry')
  // The hatch is the only way in. Drones are fair game while it is shut.
  const foundry = state.contacts[0]
  // An open hatch calls to Tactical, but not away from a scan that has begun.
  const goal = (change) => objective({ ...state, contacts: [{ ...foundry, ...change }] })
  assert(goal({ open: true }).station === 'tactical' && goal({ open: true, scan: 0.3 }).station === 'science')
  assert(goal({ open: true, scan: 0.3, hp: foundry.full - 1 }).station === 'tactical' && goal({ open: true, scan: 1 }).station === 'tactical')
  assert(foundry.kind === 'foundry' && !foundry.open && game.solution() === 'Hatch closed' && !game.fire())
  game.shields()
  ship.station = 'tactical'
  let beaten = 0
  blows.push(run(game, ship, () => state.stage === 'escape', 900, () => {
    if (state.stage === 'lost') {
      beaten++
      game.retry()
    }
    const foes = state.contacts
    // Odd runs ignore the crane and must still be able to win.
    if (seed % 2 === 0 && foes.some((c) => c.grab)) game.setPower('engines', 1)
    else if (foes[0]?.act === 2 && !foes[0].grab && state.power.weapons < 2) game.setPower('weapons', 1)
    game.choose((foes.find((c) => c.kind === 'slag') || foes.find((c) => c.open) || foes.find((c) => c.kind === 'drone') || foes[0])?.id)
    game.fire()
  }))
  retries4 += beaten
  assert(state.contacts.length === 1 && state.contacts[0].kind === 'core')
  if (seed % 4 === 0) {
    // Staying put is fatal, but only costs another try.
    run(game, ship, () => state.stage === 'lost', 61)
    game.retry()
    assert(state.stage === 'escape' && state.hull === 100)
  }
  // Every defeat buys a little time, except for those who want it hard.
  assert(Math.abs(state.left - 48 - 4 * Math.min(3, state.defeats)) < 0.1)
  // Even normal engine power is enough for a pilot who reacts.
  while (state.power.engines > 2) game.setPower('engines', -1)
  ship.station = 'helm'
  run(game, ship, () => state.stage === 'return', 43, () => {
    const off = game.angle(state.contacts[0])
    state.turn = Math.abs(off) < 2.4 ? -Math.sign(off) : 0
    if (state.throttle < 1) game.throttle(0.25)
    spare = Math.min(spare, state.left)
  })
  ship.system = HOME
  ship.station = 'captain'
  game.update(step, ship)
  assert.equal(state.stage, 'complete')
  // The last page knows the whole voyage, also after a reload.
  const told = createEncounter()
  told.resume(JSON.parse(JSON.stringify(game.progress())))
  assert.deepEqual(told.state.tale, state.tale)
  assert(Object.keys(state.tale.times).length === 4 && state.tale.cargo >= 2)
  assert.equal(summary(state.tale, state.cleared, String).length, 5)
  game.next()
  assert(state.stage === 'patrol' && state.patrolling)
  ship.system = 4
  game.update(step, ship)
  assert(state.stage === 'combat' && state.contacts.length === 2)
  // Retreat resets the fight instead of carrying it to the next system.
  ship.system = 5
  game.update(step, ship)
  assert(state.stage === 'combat' && state.contacts.length === 2)
  ship.system = HOME
  game.update(step, ship)
  assert(state.stage === 'patrol' && !state.contacts.length)
}
console.log('Mission won in ' + wins + ' of 40 plain runs, average hull ' + Math.round(hulls / wins))
assert(retries <= 12, 'The second fight should be fair too')
assert(saved[1] >= 18 && saved[0] <= 5, 'Containers saved: ' + saved)
console.log('Second mission needed ' + retries + ' retries')
const mean = (list) => list.reduce((a, b) => a + b) / list.length
assert(mean(evacuations[0]) < 25 && mean(evacuations[1]) < 60 && Math.max(...evacuations[1]) < 300, 'Everybody gets off the station')
assert(tides >= 40, 'The black hole pulls while the station is towed')
console.log('The crew was on board after', Math.round(mean(evacuations[0])), 's, by chance alone after', Math.round(mean(evacuations[1])), 's')
console.log('The Veil took ' + Math.round(hunts.reduce((a, b) => a + b) / hunts.length) + ' s on average, ' + retries3 + ' retries')
console.log('The Foundry took ' + Math.round(blows.reduce((a, b) => a + b) / blows.length) + ' s on average, ' + retries4 + ' retries, escape with ' + spare.toFixed(1) + ' s to spare')
assert(retries4 <= 20, 'The last fight should be fair too')
assert(retries3 <= 20, 'The third fight should be fair too')
assert(wins >= 30 && wins <= 40, 'The first fight should be fair')

// From the captain's chair the crew can fight and fly, but not as well.
let lone = 0
for (let seed = 1; seed <= 20; seed++) {
  const game = createEncounter(seeded(seed * 104729)),
    ship = { system: SITE, running: false, station: null },
    { state } = game
  game.update(step, ship)
  for (const id of ['attack', 'scan', 'approach']) game.order(id)
  game.shields()
  run(game, ship, () => state.stage === 'restore' || state.stage === 'lost', 240)
  if (state.stage === 'restore') lone++
}
console.log('Crew alone won ' + lone + ' of 20 fights')
assert(lone >= 10)

// Leaving mid-fight keeps the mission recoverable.
const game = createEncounter(seeded(3))
const ship = { system: SITE, running: false, station: 'science' }
game.update(step, ship)
game.state.scanning = true
run(game, ship, () => game.state.stage === 'combat', 6)
ship.system = 2
game.update(step, ship)
assert(game.state.stage === 'depart' && !game.state.contacts.length)
ship.system = SITE
game.update(step, ship)
assert.equal(game.state.stage, 'combat')
// An idle crew loses, and the ship is then left alone.
run(game, { ...ship, station: null }, () => game.state.stage === 'lost', 200)
game.reset()
assert(game.state.stage === 'depart' && game.state.hull === 100)
game.resume({ mission: 2 })
assert(game.state.stage === 'depart' && game.state.mission === 2)
game.resume({ mission: 2, patrolling: true })
assert(game.state.stage === 'depart' && game.state.mission === 3, 'Old saves reach the new mission')
game.resume({ mission: 4, patrolling: true, wave: 2 })
assert(game.state.stage === 'patrol' && game.state.wave === 2)
assert(!game.install('crew'), 'A refit has to be earned')
game.reset()
game.resume({ mission: 3, patrolling: true, wave: 4, refit: { crew: 2 } })
assert(game.state.stage === 'depart' && game.state.mission === 4 && game.state.refit.crew === 2, 'Refits survive the new mission')
game.reset()
game.resume({ mission: 4, patrolling: true, wave: 3, owed: 2, refit: { phasers: 2 } })
assert(game.install('phasers') && !game.install('phasers') && game.install('plating') && !game.install('plating'))
assert.deepEqual(game.state.refit, { phasers: 3, plating: 1, crew: 0 })
// A saved mission goes on at any of its steps, in place and with its reactor.
for (const [id, { site, steps }] of Object.entries(missions))
  for (const checkpoint of steps) {
    const first = createEncounter(seeded(9))
    first.resume({ mission: Number(id) })
    Object.assign(first.state, { checkpoint, stage: checkpoint, time: 81.5, hull: 62.4, defeats: 1, cargo: 2, power: { engines: 1, shields: 4, weapons: 1 } })
    const saved = JSON.parse(JSON.stringify(first.progress()))
    const later = createEncounter(seeded(9))
    assert.equal(later.resume(saved), site)
    later.update(0, { system: site, running: false, station: null })
    const { state } = later
    assert.equal(state.stage, checkpoint, 'Mission ' + id + ' resumes at ' + checkpoint)
    assert(state.time === 81.5 && state.defeats === 1 && state.hull === (checkpoint === 'combat' ? 100 : 62) && state.shieldsUp === (checkpoint === 'combat'))
    assert.deepEqual(state.power, { engines: 1, shields: 4, weapons: 1 })
    if (checkpoint === 'transfer') assert.equal(state.cargo, 2, 'A lost container stays lost')
    // After a retreat to Sol the ship waits there and keeps its step.
    first.state.stage = 'depart'
    assert.equal(createEncounter().resume(first.progress()), HOME)
    assert.equal(first.progress().checkpoint, checkpoint)
    // A finished mission opens the next one, and the last one the patrol.
    first.state.stage = 'complete'
    const next = createEncounter()
    assert.equal(next.resume(first.progress()), HOME)
    assert(Number(id) < 4 ? next.state.mission === Number(id) + 1 && next.state.stage === 'depart' && !next.state.time : next.state.patrolling)
  }
// Old saves know only part of the story, and every closing word is in German.
{
  const old = createEncounter()
  old.resume({ mission: 4, patrolling: true, cleared: 9 })
  assert.deepEqual(summary(old.state.tale, 9, String).map(([label]) => label), ['People rescued', 'Opponents beaten'])
  const source = await readFile(new URL('../src/language.js', import.meta.url), 'utf8')
  for (const tale of [{ cargo: 2, defeats: 0 }, { cargo: 3, defeats: 2 }])
    for (const [, line] of farewells(tale)) assert(source.includes("'" + line + "'"), 'No German for: ' + line)
}
// Old saves name no step, and a damaged one never breaks the reactor.
{
  const game = createEncounter()
  assert.equal(game.resume({ mission: 3, patrolling: false, wave: 0, streak: 0, cleared: 0, refit: {}, owed: 0 }), HOME)
  assert(game.state.mission === 3 && game.state.checkpoint === 'observe' && game.state.stage === 'depart')
  assert.equal(createEncounter().resume({ mission: 2, checkpoint: 'tow', there: true }), HOME)
  game.reset()
  game.resume({ mission: 2, checkpoint: 'power', there: true, power: { engines: 99, shields: 'x' }, cargo: -4, time: 'x' })
  assert.deepEqual(game.state.power, { engines: 2, shields: 2, weapons: 2 })
  assert(game.state.cargo === 0 && game.state.time === 0)
}
// Every surprise on patrol can go well or badly, and none can be fatal.
function meet(kind, ready, seed = 5) {
  const game = createEncounter(seeded(seed))
  const ship = { system: HOME, running: false, station: 'helm' }
  game.resume({ mission: 4, patrolling: true, wave: 1 })
  game.surprise(kind)
  game.state.hull = 50
  game.update(step, ship)
  run(game, ship, () => game.state.stage !== kind, 90, () => ready?.(game, ship))
  const events = game.drain()
  return { game, events, types: events.map((e) => e.type) }
}
const fly = (game) => {
  game.state.turn = Math.max(-1, Math.min(1, game.angle(game.target()) * 4))
  if (game.state.throttle < 1) game.throttle(0.25)
}
let met = meet('pod', fly)
assert(met.types.includes('rescued') && met.game.state.owed === 1)
met = meet('pod', (game, ship) => {
  ship.station = null
  game.state.orders.approach = true
})
assert(met.types.includes('rescued'), 'The crew reaches the pod in time')
met = meet('pod')
assert(met.types.includes('toolate') && !met.game.state.owed)
met = meet('storm', (game) => {
  game.state.shieldsUp = true
  game.setPower('shields', 1)
})
assert(met.types.includes('weathered') && met.game.state.hull === 50 && met.game.state.owed === 1)
met = meet('storm')
assert(met.types.includes('battered') && met.game.state.hull === 20 && met.game.state.shield < 5)
// Mines go off in chains. None may get through, or there is no refit.
const sweep = (game, ship) => {
  ship.station = 'tactical'
  const near = [...game.state.contacts].sort((a, b) => game.range(a) - game.range(b))[0]
  if (near) game.choose(near.id)
  game.fire()
}
met = meet('mines', sweep)
assert(met.types.includes('swept') && met.types.includes('chain') && met.game.state.hull === 50 && met.game.state.owed === 1)
met = meet('mines', (game) => {
  game.state.hull = Math.min(game.state.hull, 30)
})
assert(met.types.includes('grazed') && met.game.state.hull === 10 && !met.game.state.owed, 'Mines never finish the ship')
met = meet('mines', (game) => {
  game.state.turn = Math.max(-1, Math.min(1, -game.angle(game.state.contacts[0]) || 1))
  if (Math.abs(game.angle(game.state.contacts[0])) > 2.4) game.state.turn = 0
  if (game.state.throttle < 1) game.throttle(0.25)
})
assert(met.types.includes('outrun') && met.game.state.hull === 50 && !met.game.state.owed, 'A fast ship outruns the mines')
// The liner needs the same steady hand as the freighter, but against the clock.
met = meet('liner', (game, ship) => {
  ship.station = 'engineering'
  if (game.state.heat > 0.8) game.state.sending = false
  else if (game.state.heat < 0.15) game.state.sending = true
})
assert(met.types.includes('revived') && met.game.state.owed === 1 && !met.game.state.contacts.length)
assert(met.events.find((e) => e.type === 'revived').contact.kind === 'liner', 'The liner can be seen flying off')
met = meet('liner')
assert(met.types.includes('evacuated') && !met.game.state.owed)
const outcomes = new Set()
for (let seed = 1; seed < 30; seed++) {
  met = meet('cache', (game, ship) => {
    ship.station = 'science'
    game.state.scanning = true
  }, seed * 6007)
  outcomes.add(met.game.state.stage)
  if (met.game.state.stage === 'patrol') assert.equal(met.game.state.hull, 85)
}
assert.deepEqual([...outcomes].sort(), ['combat', 'patrol'])
// Refits have to keep a long patrol winnable from the tactical seat.
const long = createEncounter(seeded(77)),
  patrol = { system: HOME, running: false, station: 'tactical' }
long.resume({ mission: 4, patrolling: true })
long.shields()
let defeats = 0
for (let leg = 0; leg < 10; leg++) {
  if (leg === 6) {
    assert(objective(long.state).title === 'Report to Sol')
    patrol.system = HOME
    long.update(step, patrol)
    assert(long.state.rounds === 1 && !long.state.secured.length && long.drain().some((e) => e.type === 'sector'))
  }
  patrol.system = 1 + (leg % 6)
  long.update(step, patrol)
  run(long, patrol, () => long.state.stage === 'patrol', 1500, () => {
    if (long.state.stage === 'lost') {
      defeats++
      long.retry()
    }
    if (long.state.stage === 'pod') {
      patrol.station = 'helm'
      return fly(long)
    }
    if (long.state.stage === 'hail') return void (long.answer(leg % 2) || long.answer(1))
    if (long.state.stage === 'cache') {
      patrol.station = 'science'
      long.state.scanning = true
      return
    }
    const c = long.target()
    if (c?.hidden) patrol.station = 'science'
    else if (c) patrol.station = 'tactical'
    if (c?.kind === 'foundry' && !c.open) long.select(1, true)
    long.state.scanning = patrol.station === 'science'
    long.fire()
  })
  long.install(['plating', 'phasers', 'crew'][leg % 3])
}
assert(defeats ? long.state.streak < 10 : long.state.streak === 10, 'A defeat ends the run')
assert.deepEqual(long.state.secured, [1, 2, 3, 4])
{
  // Secure systems stay quiet, also after a reload.
  const later = createEncounter()
  later.resume(JSON.parse(JSON.stringify(long.progress())))
  assert(later.state.rounds === 1 && later.state.secured.length === 4)
  later.update(step, { system: 2, running: false, station: 'captain' })
  assert(later.state.stage === 'patrol' && !later.state.contacts.length)
  later.update(step, { system: 5, running: false, station: 'captain' })
  assert(later.state.stage === 'combat')
  later.reset()
  later.resume({ mission: 4, patrolling: true, secured: [1, 1, 9, 'x'], rounds: 'y' })
  assert(later.state.secured.length === 1 && later.state.rounds === 0)
}
{
  // An extra fight that is lost costs the reward, not the system.
  const game = createEncounter(seeded(4)),
    { state } = game,
    ship = { system: 1, running: false, station: 'comms' }
  game.resume({ mission: 4, patrolling: true, secured: [1] })
  game.update(step, ship)
  while (state.call !== 'distress') game.surprise('hail')
  state.shield = 5
  game.answer(0)
  assert(state.stage === 'combat' && state.shield === 100)
  state.hull = 1
  run(game, ship, () => state.stage === 'lost', 200)
  assert.equal(objective(state).text.slice(0, 13), 'They got away')
  game.retry()
  assert(state.stage === 'patrol' && state.hull === 100 && !state.owed && state.secured.length === 1)
}
console.log('Ten patrol legs, ' + defeats + ' defeats')
assert(defeats <= 10)
// A hit damages a system. Whoever presses on a burnt relay repairs it at once,
// a slip costs a moment, and the crew does it alone in the end.
{
  const damaged = (seed, station) => {
    const game = createEncounter(seeded(seed)),
      { state } = game,
      ship = { system: 1, running: false, station }
    game.resume({ mission: 4, patrolling: true, wave: 5 })
    while (!state.damage) {
      game.update(step, ship)
      state.hull = 100
    }
    return { game, state, ship }
  }
  const { game, state, ship } = damaged(3, 'engineering')
  const { id, row } = state.damage
  assert(row.filter((ok) => !ok).length === relays.burnt && game.drain().some((e) => e.type === 'damaged' && e.id === id))
  const until = (burnt) => {
    while (state.damage.stall || state.damage.row[state.damage.at] === burnt) game.update(step, ship), (state.hull = 100)
  }
  until(false)
  assert(!game.mend() && state.damage.stall > 0 && !game.mend())
  for (let left = relays.burnt; left; left--) {
    until(true)
    assert(game.mend())
  }
  assert(!state.damage && !game.mend() && game.drain().some((e) => e.type === 'repaired' && e.id === id))
  const alone = damaged(3, 'tactical')
  let time = 0
  while (alone.state.damage) {
    alone.game.update(step, alone.ship)
    alone.state.hull = 100
    time += step
  }
  assert(time > 15 && time < 22, 'The crew needs ' + time.toFixed(1) + ' s')
  const lost = damaged(4, 'tactical')
  lost.game.reset()
  assert(!lost.state.damage)
}
// Lines on the radio are translated, take turns and give way to a new scene.
const source = await readFile(new URL('../src/language.js', import.meta.url), 'utf8')
for (const [who, line] of lines) assert(source.includes("'" + line + "'") && (source.includes("'" + who + "'") || who === 'Marigold' || who === 'Halden Post'), 'No German for: ' + line)
const radio = createRadio(),
  scene = { mission: 1, stage: 'survey', patrolling: false, hull: 100, contacts: [] }
radio.hear({ type: 'stage', stage: 'survey' }, scene)
assert(!radio.tick(1) && radio.tick(0.5) && radio.line[0] === 'Science')
radio.hear({ type: 'broken' }, scene)
assert(!radio.tick(2) && radio.line[1].startsWith('Kestrel'), 'Small talk never interrupts')
radio.hear({ type: 'stage', stage: 'combat' }, scene)
assert(!radio.line && radio.tick(1.5) && radio.line[0] === 'Tactical')
scene.hull = 30
radio.hear({ type: 'hull' }, scene)
assert(radio.tick(1) && radio.line[0] === 'Engineering')
radio.hear({ type: 'hull' }, scene)
assert(!radio.tick(6) && !radio.line, 'The hull warning comes once a fight')
// How a call ends is always said, even though the scene changes with it.
radio.hear({ type: 'stage', stage: 'hail' }, { ...scene, patrolling: true })
radio.tick(2)
radio.hear({ type: 'mended' }, scene)
radio.hear({ type: 'stage', stage: 'patrol' }, { ...scene, patrolling: true })
assert(radio.tick(1) && radio.line[0] === 'Halden Post')
// The crew varies its lines, and tells a story when a patrol stays quiet.
{
  const crew = createRadio(),
    heard = new Set(),
    drones = { ...scene, hull: 100, patrolling: true, contacts: [{ kind: 'drone' }] }
  for (let i = 0; i < 3; i++) {
    crew.hear({ type: 'stage', stage: 'combat' }, drones)
    assert(crew.tick(1.5))
    heard.add(crew.line[1])
  }
  assert.equal(heard.size, 3)
  crew.hear({ type: 'stage', stage: 'patrol' }, drones)
  const stories = []
  for (let t = 0; t < 1200; t++) if (crew.tick(1, true)) stories.push(crew.line[1])
  assert(stories.length === 8 && new Set(stories).size === 8, 'No story is told twice')
  crew.hear({ type: 'stage', stage: 'return' }, { ...drones, patrolling: false })
  crew.tick(1.5)
  for (let t = 0; t < 99; t++) assert(!crew.tick(1))
}
// Local rules only apply on patrol.
function duel(mission, patrolling, at) {
  const game = createEncounter(seeded(21))
  game.resume({ mission, patrolling })
  const ship = { system: at, running: false, station: 'tactical' }
  game.update(step, ship)
  game.shields()
  for (let t = 0; t < 12; t += step) game.update(step, ship)
  return game.drain().filter((e) => e.type === 'pulse').length
}
assert(duel(4, true, 6) === 1 && duel(4, true, 5) === 0 && duel(1, false, 6) === 0)
for (const { text } of Object.values(quirks)) assert(source.includes("'" + text + "'"), 'No German for: ' + text)
// Drones with a trade: the guardian halves hits on the others while it flies.
{
  const game = createEncounter(seeded(9)),
    { state } = game
  game.resume({ mission: 4, patrolling: true, wave: 6 })
  const ship = { system: 5, running: false, station: 'tactical' }
  game.update(step, ship)
  assert.deepEqual(state.contacts.map((c) => c.role), [null, 'dart', 'guardian', 'gunner'])
  const [drone, dart, guardian] = state.contacts
  const hit = (c) => {
    const before = c.hp
    run(game, ship, () => {
      game.choose(c.id)
      return game.fire()
    }, 60)
    return before - c.hp
  }
  assert(hit(drone) === 7.5 && game.drain().some((e) => e.type === 'deflected'))
  guardian.scan = 1
  assert(hit(guardian) === 30 && hit(guardian) === 30 && !state.contacts.includes(guardian))
  assert.equal(hit(drone), 15)
  dart.scan = 1
  assert(hit(dart) === 30 && !state.contacts.includes(dart), 'One good hit stops a dart')
}
// Every call can be answered in two ways, and each keeps its promise.
{
  const seen = {}
  for (let seed = 1; seed < 400; seed++)
    for (const i of [0, 1]) {
      const game = createEncounter(seeded(seed * 7919)),
        { state } = game,
        ship = { system: HOME, running: false, station: 'comms' }
      game.resume({ mission: 4, patrolling: true, wave: 1 })
      game.surprise('hail')
      const id = state.call
      if (seen[id + i]) continue
      state.hull = 50
      const drained = () => game.drain().map((e) => e.type)
      assert(state.stage === 'hail' && objective(state).station === 'comms')
      game.update(step, ship)
      assert(game.answer(i) && !game.answer(i), 'One answer is enough')
      const events = drained()
      if (state.stage === 'combat') {
        const foes = state.contacts.length
        for (const c of state.contacts) Object.assign(c, { hp: 1, scan: 1 })
        ship.station = 'tactical'
        run(game, ship, () => state.stage !== 'combat', 90, () => game.fire())
        events.push(...drained(), foes)
      }
      assert(state.stage === 'patrol' && state.wave === 1, 'A call never counts as a cleared system')
      seen[id + i] = { hull: state.hull, owed: state.owed, favor: state.favor, events }
      const later = createEncounter()
      later.resume(JSON.parse(JSON.stringify(game.progress())))
      assert.equal(later.state.favor, state.favor, 'A promise survives a reload')
    }
  assert.equal(Object.keys(seen).length, 2 * Object.keys(calls).length)
  const got = (id, ...events) => events.every((e) => seen[id].events.includes(e))
  assert(seen.trader0.hull === 30 && seen.trader0.owed === 1 && !seen.trader1.owed)
  assert(got('distress0', 'grateful', 3) && seen.distress0.owed === 1 && !seen.distress1.owed)
  assert(got('signal0', 'coded') && got('signal1', 'salvaged', 2) && seen.signal1.owed === 1)
  assert(seen.supply0.hull === 85 && seen.supply1.hull === 65)
  assert(got('trap0', 'betrayed') && !seen.trap0.owed && got('trap1', 'bluffed') && seen.trap1.hull === 50)
  assert(seen.probe0.favor === 'map' && seen.probe1.hull === 75)
  assert(seen.convoy0.favor === 'decoy' && seen.convoy1.hull === 60)
  assert(seen.hospital0.favor === 'healer' && seen.hospital0.hull === 35 && got('hospital1', 'guided'))
  assert(seen.deserter0.favor === 'ally' && seen.deserter1.hull === 70)
  // The convoy's pursuer makes the next group larger, and pays with a refit.
  {
    const game = createEncounter(seeded(3)), { state } = game
    game.resume({ mission: 4, patrolling: true, wave: 3, favor: 'decoy' })
    const ship = { system: 1, running: false, station: 'tactical' }
    game.update(step, ship)
    assert(state.contacts.length === 4 && !state.favor)
    for (const c of state.contacts) Object.assign(c, { hp: 1, scan: 1 })
    run(game, ship, () => state.stage !== 'combat', 90, () => game.fire())
    assert(state.owed === 2 && game.drain().some((e) => e.type === 'convoyed'))
  }
  // The hospital ship saves the ship once, even from the last hit.
  {
    const game = createEncounter(seeded(3)), { state } = game
    game.resume({ mission: 4, patrolling: true, wave: 3, favor: 'healer' })
    const ship = { system: 1, running: false, station: 'captain' }
    game.update(step, ship)
    state.shieldsUp = false
    state.hull = 1
    run(game, ship, () => state.hull > 1 || state.stage === 'lost', 60)
    assert(state.hull === 60 && !state.favor && state.stage === 'combat')
    state.hull = 1
    run(game, ship, () => state.stage === 'lost', 60)
  }
  // The lone drone joins every kind of fight, weakens opponents, never takes
  // the last hit, survives a defeat and leaves after a victory.
  for (const wave of [3, 2, 5]) {
    const game = createEncounter(seeded(3)), { state } = game
    game.resume({ mission: 4, patrolling: true, wave, favor: 'ally' })
    const ship = { system: 1, running: false, station: 'captain' }
    const friend = () => state.contacts.filter((c) => c.kind === 'ally').length
    game.update(step, ship)
    assert.equal(friend(), 1)
    const helped = []
    run(game, ship, () => state.stage === 'lost', 400, () => helped.push(...game.drain().filter((e) => e.type === 'helped')))
    assert(helped.length > 3 && helped.every((e) => e.contact.hp >= 6 && e.contact.kind !== 'ally'), wave + ': ' + helped.length)
    assert(state.favor === 'ally' && !friend())
    game.retry()
    assert.equal(friend(), 1)
    ship.station = 'tactical'
    const beat = () => {
      for (const c of state.contacts) if (c.kind !== 'ally') Object.assign(c, { hp: 1, scan: 1, hidden: false, open: true })
      state.hull = 100
      game.select(1, true)
      state.turn = game.target() ? Math.max(-1, Math.min(1, game.angle(game.target()) * 4)) : 0
      game.fire()
    }
    run(game, ship, () => state.stage !== 'combat', 90, beat)
    assert(!friend() && state.favor === null && game.drain().some((e) => e.type === 'parted'))
  }
  // Every caller has a ship of its own to show in the window.
  {
    const looks = new Set()
    for (let seed = 1; seed < 60; seed++) {
      const game = createEncounter(seeded(seed * 7919))
      game.resume({ mission: 4, patrolling: true, wave: 1 })
      game.surprise('hail')
      for (const c of game.state.contacts) looks.add(c.look || c.kind)
    }
    assert(looks.size === 7 && [...looks].every((look) => skins[look]), [...looks].join())
  }
  // The files of every opponent are complete and hold what their header says.
  for (const [name, paths] of Object.entries(files)) {
    const [model, ...images] = paths.map((path) => new URL(`../public/${path}`, import.meta.url))
    assert(images.every((image) => existsSync(image)), name)
    const data = gunzipSync(readFileSync(model))
    const count = data.readUInt32LE(0), length = data.readUInt32LE(4)
    assert(data.length === 12 + count * 24 + length * (count > 65535 ? 4 : 2), name)
  }
  assert(Object.values(skins).every((skin) => files[skin.model]))
  // A promise that still waits is not replaced by another one.
  for (let seed = 1; seed < 60; seed++) {
    const game = createEncounter(seeded(seed * 7919))
    game.resume({ mission: 4, patrolling: true, wave: 1, favor: 'healer' })
    game.surprise('hail')
    assert(!calls[game.state.call].answers.some((a) => favors[a.then]), game.state.call)
  }
  // The favors work once, in the next fight.
  for (const [favor, check] of [['map', (c) => c.length === 3 && c.every((d) => d.scan === 1)], ['code', (c) => c.length === 2]]) {
    const game = createEncounter(seeded(3))
    game.resume({ mission: 4, patrolling: true, wave: 3, favor })
    game.update(step, { system: 1, running: false, station: 'captain' })
    assert(check(game.state.contacts) && !game.state.favor, favor)
  }
  const poor = createEncounter(() => 0)
  poor.resume({ mission: 4, patrolling: true, wave: 1, favor: 'nonsense' })
  poor.surprise('hail')
  poor.state.hull = 20
  assert(poor.state.favor === null && poor.state.call === 'trader' && !poor.answer(0) && poor.answer(1), 'Nobody trades away the last plates')
  for (const { from, line, answers } of Object.values(calls))
    for (const words of [from, line, ...answers.flatMap((a) => [a.label, a.effect])]) assert(words === 'Halden Post' || source.includes("'" + words + "'"), 'No German for: ' + words)
  for (const words of Object.values(favors)) assert(source.includes("'" + words + "'"))
}
// A disabled ship that warps elsewhere arrives repaired, not at its last breath.
{
  const game = createEncounter(seeded(5))
  game.resume({ mission: 4, patrolling: true })
  const ship = { system: 2, running: false, station: 'captain' }
  game.update(step, ship)
  for (let t = 0; t < 400 && game.state.stage !== 'lost'; t += step) game.update(step, ship)
  assert(game.state.stage === 'lost')
  ship.system = 5
  game.update(step, ship)
  assert(game.state.stage === 'combat' && game.state.hull === 100)
}
// After a defeat the advice fits the mistake, and it turns the fight around.
{
  const fight = (seed, habits) => {
    const game = createEncounter(seeded(seed)), { state } = game
    game.resume({ mission: 4, patrolling: true, wave: 7 })
    const ship = { system: 5, running: false, station: 'tactical' }
    let waited = 0
    game.update(step, ship)
    for (let t = 0; t < 400 && state.stage === 'combat'; t += step) {
      if (state.shieldsUp === !!habits.bare) game.shields()
      state.throttle = habits.blind ? 0 : 1
      const [first] = state.contacts
      const c = state.contacts.find((o) => o.role === 'guardian') || state.contacts.find((o) => o.id === state.selected) || first
      game.choose(c.id)
      state.scanning = !habits.blind && c.scan < 1
      ship.station = state.scanning ? 'science' : 'tactical'
      game.update(step, ship)
      if (!state.scanning && game.solution() === 'Ready' && (waited += step) > (habits.slow || 0.8)) {
        waited = 0
        game.fire()
      }
    }
    return state.stage === 'lost' ? state.advice : 'won'
  }
  for (const [habits, advice] of [[{ bare: true, blind: true }, 'shields'], [{ slow: 9, blind: true }, 'fire']]) {
    const seeds = [3, 8, 21, 34, 55]
    const heard = seeds.map((seed) => fight(seed, habits))
    assert(heard.filter((a) => a === advice).length >= 4, heard.join())
    assert(seeds.map((seed) => fight(seed, {})).filter((a) => a === 'won').length >= 4)
  }
  const calm = { stage: 'combat', level: 'normal', power: { shields: 2 } }
  const after = (change, state = {}, last) => counsel({ ...tally(), time: 60, way: 40, shots: 6, ...change }, { ...calm, ...state }, last)
  assert.equal(after({}, { stage: 'escape' }), 'blast')
  assert.equal(after({ gripped: 9 }), 'crane')
  assert.equal(after({ lances: 2 }), 'lance')
  assert.equal(after({ softened: 3 }), 'guardian')
  assert.equal(after({ slag: 2 }), 'slag')
  assert.equal(after({ blind: 5 }), 'scan')
  assert.equal(after({ way: 5 }), 'move')
  assert.equal(after({}, { power: { shields: 1 } }), 'power')
  assert.equal(after({}), 'dodge')
  assert.equal(after({ dodges: 1 }), 'level')
  assert.equal(after({ dodges: 1 }, { level: 'relaxed' }), null)
  assert.equal(after({ slag: 2, way: 5 }, {}, 'slag'), 'move', 'No advice comes twice in a row')
  assert.equal(after({ slag: 2, dodges: 1 }, { level: 'relaxed' }, 'slag'), 'slag', 'unless nothing else fits')
  for (const words of Object.values(adviceTexts)) assert(source.includes("'" + words + "'"), 'No German for: ' + words)
}
// Lost attempts soften the same mission, never a patrol.
{
  const blow = (patrolling, defeats) => {
    const game = createEncounter(seeded(5))
    game.resume({ mission: patrolling ? 4 : 2, patrolling })
    Object.assign(game.state, { checkpoint: 'combat', defeats })
    const ship = { system: 2, running: false, station: 'tactical' }
    for (let t = 0; t < 60 && game.state.hull === 100; t += step) game.update(step, ship)
    return 100 - game.state.hull
  }
  assert(blow(false, 2) < blow(false, 0) * 0.75 && blow(true, 2) === blow(true, 0) && blow(true, 0) > 0)
}
// A flight after the ending does not replay it.
{
  const game = createEncounter(seeded(5))
  Object.assign(game.state, { stage: 'complete', checkpoint: 'return' })
  game.update(step, { system: 1, running: false, station: null })
  assert(game.state.stage === 'complete' && !game.state.contacts.length)
}
// The pulse of the star interrupts a Veil, which has to line up its shot anew.
{
  const game = createEncounter(seeded(5))
  game.resume({ mission: 4, patrolling: true, wave: 2 })
  const ship = { system: 6, running: false, station: 'tactical' }
  let pulsed = false
  for (let t = 0; t < 200 && !pulsed && game.state.stage !== 'lost'; t += step) {
    const veil = game.state.contacts.find((c) => c.kind === 'veil')
    if (veil) Object.assign(veil, { hidden: false, phase: 9, lance: 0.5, wait: 0 })
    game.state.hull = 100
    game.update(step, ship)
    pulsed = game.drain().some((e) => e.type === 'pulse')
    if (pulsed) assert(veil.lance === 0 && veil.wait >= 2, 'A pulse stuns the Veil')
  }
  assert(pulsed)
}
// The introduction speaks German, stays in the first mission and leaves the
// player alone after two shots and one evasive maneuver.
for (const text of guideTexts) assert(source.includes("'" + text + "'"), 'No German for: ' + text)
{
  const { state } = createEncounter(seeded(5))
  const now = { here: null, destination: null, solution: 'Ready', off: 0, shots: 0, dodges: 0, threat: false, running: false }
  const asks = (change, view) => advise({ ...state, ...change }, { ...now, ...view })?.at
  assert(asks({}) === 'place' && asks({}, { here: 'captain' }) === 'asterion' && asks({}, { here: 'captain', destination: 1 }) === 'engage')
  assert(asks({ stage: 'combat' }, { here: 'tactical' }) === 'shields')
  assert(asks({ stage: 'combat', shieldsUp: true }, { here: 'tactical' }) === 'fire')
  const later = (view) => asks({ stage: 'combat', shieldsUp: true }, { shots: 2, ...view })
  assert(later({ here: 'tactical' }) === 'swap' && later({ here: 'helm' }) === 'evade' && later({ here: 'helm', dodges: 1 }) === 'swap')
  assert(!later({ here: 'tactical', dodges: 1 }) && !later({ here: 'helm', dodges: 2 }) && !later({ here: 'science' }))
  assert(later({ here: 'tactical', shots: 3 }) === 'swap' && !later({ here: 'tactical', shots: 4 }) && later({ here: 'helm', shots: 6 }) === 'evade')
  assert(asks({ stage: 'approach' }, { here: 'helm', off: -1 }) === 'left' && !asks({ stage: 'approach', throttle: 0.5 }, { here: 'helm' }))
  assert(!asks({ mission: 2 }) && !asks({ patrolling: true }) && !asks({}, { running: true }))
}
// A hit shakes the bridge briefly, within limits, and comes to rest.
const jolt = createJolt(seeded(9))
let far = 0
for (let i = 0; i < 5; i++) {
  jolt.hit(1)
  jolt.tick(step)
  far = Math.max(far, Math.abs(jolt.x), Math.abs(jolt.y))
}
assert(far > 0.005 && far < 0.031)
for (let t = 0; t < 2; t += step) jolt.tick(step)
assert(!jolt.active && !jolt.x && !jolt.roll)
console.log('Retreat, defeat, retry and reset hold')
// Larger text stops at the smallest screen that has a layout.
assert(fit(1.3, 1920, 950) === 1.3 && fit(1.3, 320, 568, true) === 1 && fit(1.3, 375, 667) === 1 && fit(1.3, 400, 900, true) === 1.25)
// Practice leaves the story exactly as it was, and opponents join one by one.
{
  const game = createEncounter(seeded(21))
  const { state } = game
  const ship = { system: 0, running: false, station: 'tactical' }
  assert.deepEqual(game.drills(), ['drones'])
  assert(!game.practice('veil') && !state.drill)
  game.update(step, ship)
  Object.assign(state, { hull: 63, time: 90, favor: 'map' })
  state.power = { engines: 4, shields: 1, weapons: 1 }
  const before = structuredClone(state),
    saved = game.progress()
  assert(game.practice('drones') && state.stage === 'combat' && state.hull === 100 && state.contacts.length === 2)
  assert.deepEqual(game.progress(), saved, 'Practice is never saved')
  while (state.stage === 'combat') {
    for (const c of state.contacts) Object.assign(c, { x: 0, y: 4, hp: 1 })
    state.yaw = 0
    state.charge = 1
    game.choose(state.contacts[0].id)
    assert(game.fire())
  }
  assert(state.stage === 'drilled' && objective(state).title === 'Practice won')
  // A lost practice can be repeated, too.
  game.retry()
  for (let t = 0; t < 600 && state.stage === 'combat'; t += step) {
    state.shieldsUp = false
    game.update(step, ship)
  }
  assert(state.stage === 'lost' && state.advice)
  assert.deepEqual(game.progress(), saved)
  game.retry()
  assert(state.stage === 'combat' && state.hull === 100)
  assert(game.dismiss() && !game.dismiss())
  assert.deepEqual(state, before, 'The story goes on where it was')
  // Warp ends practice as well.
  game.practice('drones')
  game.update(step, { ...ship, running: true })
  assert(!state.drill && !state.contacts.length && state.hull === 63)
  game.resume({ mission: 4, patrolling: true, rounds: 1 })
  assert.deepEqual(game.drills(), Object.keys(drills))
  for (const kind of game.drills()) {
    assert(game.practice(kind) && state.drill === kind && ['combat', 'mines'].includes(state.stage) && state.contacts.length, kind)
    if (kind !== 'mines') continue
    for (let t = 0; t < 60 && state.stage === 'mines'; t += step) game.update(step, ship)
    assert(state.stage === 'drilled')
  }
  game.dismiss()
  assert(state.owed === 0 && state.stage === 'patrol')
  for (const { title } of Object.values(drills)) assert(source.includes("'" + title + "'"), 'No German for: ' + title)
}
// A finished mission can be flown again with a plain ship. Only its time counts.
{
  const game = createEncounter(seeded(22))
  const { state } = game
  game.resume({ mission: 4, patrolling: true, secured: [1, 2], refit: { phasers: 3 }, wave: 4 })
  game.update(step, { system: 5, running: false, station: null })
  assert(state.stage === 'combat')
  const before = structuredClone(state),
    saved = game.progress()
  assert(game.replay(2) && !game.practice('drones') && game.system === HOME)
  assert(state.stage === 'depart' && state.mission === 2 && !state.patrolling && !state.refit.phasers && !state.contacts.length)
  assert.deepEqual(game.progress(), saved, 'A replay is never saved')
  // Warp belongs to a replay, unlike practice.
  game.update(step, { system: 0, running: true, station: null })
  assert(state.replay)
  game.update(step, { system: missions[2].site, running: false, station: null })
  assert(state.stage === 'search' && state.contacts.length)
  state.stage = 'return'
  game.update(step, { system: HOME, running: false, station: null })
  assert(state.stage === 'complete' && objective(state).text.includes('Your own story'))
  game.next()
  assert(state.stage === 'complete' && state.mission === 2, 'A replay does not lead on')
  assert(game.dismiss() && game.system === 5)
  assert.deepEqual(state, before)
  game.update(step, { system: 5, running: false, station: null })
  assert(state.stage === 'combat' && state.contacts.length === before.contacts.length, 'The fight goes on')
}
// Letting go of the scan in the marked field is faster, and missing it costs
// nothing. Only false echoes tremble.
{
  const measure = (kind, skill) => {
    const game = createEncounter(seeded(31))
    game.resume({ mission: 4, patrolling: true, rounds: 1 })
    game.practice(kind)
    const { state } = game,
      c = state.contacts.at(-1)
    game.choose(c.id)
    state.power.shields = 4
    let t = 0,
      up = 0
    for (; c.scan < 1 && t < 20; t += step) {
      c.cool = 99
      const inside = Math.abs(state.sweep - state.field) < state.width * 0.6
      if (state.scanning && skill === 'good' && inside) up = 0.2
      if (state.scanning && skill === 'poor' && state.sweep > 0.15 && !inside && Math.abs(state.sweep - state.field) > state.width) up = 0.2
      state.scanning = (up -= step) <= 0
      game.update(step, { system: 0, running: false, station: 'science' })
    }
    return t
  }
  const pace = {}
  for (const kind of ['drones', 'dart', 'guardian', 'gunner', 'veil', 'foundry']) {
    const [plain, good] = [measure(kind), measure(kind, 'good')]
    pace[kind] = plain.toFixed(1) + '/' + good.toFixed(1)
    assert(plain < 4.5 && good < plain * 0.85 && good > plain * 0.35, kind + ' ' + pace[kind])
  }
  console.log('Scans, held and with clear readings:', JSON.stringify(pace))
  assert(reading({ kind: 'echo' }).shake && !reading({ kind: 'echo', real: true }).shake)
}
// Everything that arrives during an evasive maneuver misses. It ends on the old
// heading and needs a pause.
{
  const game = createEncounter(seeded(41))
  const { state } = game
  const ship = { system: 0, running: false, station: 'helm' }
  assert(!game.dodge(), 'Only in a fight')
  game.resume({ mission: 4, patrolling: true })
  game.practice('gunner')
  const { yaw } = state
  assert(game.dodge() && !game.dodge())
  let lean = 0
  for (let t = 0; t < 1.4; t += step) {
    state.shots.push({ from: { x: 0, y: 5, h: 0.5 }, t: 0.99, span: 1, blow: 32 })
    game.update(step, ship)
    lean = Math.max(lean, Math.abs(game.lean()))
  }
  assert(state.shield === 100 && state.hull === 100 && lean > 0.9)
  while (state.evade) game.update(step, ship)
  assert(Math.abs(state.yaw - yaw) < 0.02 && !game.agile() && state.rest > 7)
  state.power = { engines: 0, shields: 3, weapons: 3 }
  state.rest = 0
  assert(!game.dodge(), 'It takes engine power')
  // Fights with the crew on the phasers, with and without a pilot who reacts.
  const fly = (kind, evades) => {
    let won = 0,
      hull = 0
    for (let i = 0; i < 40; i++) {
      const g = createEncounter(seeded(500 + i))
      g.resume({ mission: 4, patrolling: true, wave: kind })
      g.state.shieldsUp = true
      g.order('attack')
      for (let t = 0; t < 400 && (!t || g.state.stage === 'combat'); t += step) {
        if (evades && g.agile() && (g.state.shots.some((s) => s.t > 0.4) || g.state.contacts.some((c) => c.lance > 0.6))) g.dodge()
        g.update(step, { system: 5, running: false, station: 'captain' })
      }
      won += g.state.stage !== 'lost'
      hull += g.state.hull
    }
    return [won, Math.round(hull / 40)]
  }
  for (const kind of [6, 9, 12, 8]) {
    const [plain, agile] = [fly(kind), fly(kind, true)]
    console.log('Evading, wave', kind, plain.join('/'), 'to', agile.join('/'))
    assert(agile[0] >= plain[0] && agile[1] >= plain[1])
  }
}
// A slow opponent never drops behind a fast ship for good, on any patrol.
for (const role of ['gunner', 'guardian']) {
  const game = createEncounter(seeded(77))
  game.resume({ mission: 4, patrolling: true })
  game.practice(role)
  const { state } = game
  let ready = 0
  for (let t = 0; t < 120; t += step) {
    state.hull = 100
    state.throttle = 1
    game.choose(state.contacts[0].id)
    game.update(step, { system: 0, running: false, station: 'tactical' })
    if (t > 60) ready += game.solution() === 'Ready' ? step : 0
  }
  assert(ready > 15, role + ' stays in reach: ' + ready.toFixed(0) + ' of 60 s')
}
// Later rounds bring sturdier opponents, most of all on hard. Practice does not.
{
  const hp = (rounds, level, kind) => {
    const game = createEncounter(seeded(78))
    game.state.level = level
    game.resume({ mission: 4, patrolling: true, rounds })
    if (kind) game.practice(kind)
    else game.update(step, { system: 5, running: false, station: null })
    return game.state.contacts.at(0).hp
  }
  assert(hp(0, 'hard') === 60 && hp(3, 'hard') > hp(3, 'normal') && hp(3, 'normal') > hp(3, 'relaxed') && hp(3, 'relaxed') > 60)
  assert(hp(9, 'hard') === hp(5, 'hard') && hp(5, 'hard', 'drones') === 60)
}
// Every shot is announced, and a hit spoils the aim of a gunner.
{
  const game = createEncounter(seeded(79))
  const { state } = game
  const ship = { system: 0, running: false, station: 'tactical' }
  game.resume({ mission: 4, patrolling: true })
  game.practice('gunner')
  let notice = 0,
    bolts = 0
  for (let t = 0; t < 60; t += step) {
    state.hull = state.shield = 100
    const near = Math.max(...state.contacts.map(game.aiming))
    game.update(step, ship)
    for (const e of game.drain()) if (e.type === 'bolt') {
      bolts++
      assert(near > 0.9 && notice > 1, 'Announced for ' + notice.toFixed(1) + ' s')
    }
    notice = near > 0 ? notice + step : 0
  }
  assert(bolts > 4)
  const gunner = state.contacts.find((c) => c.role === 'gunner')
  Object.assign(gunner, { x: Math.sin(state.yaw) * 4, y: Math.cos(state.yaw) * 4, cool: 1, hp: 60, scan: 0 })
  Object.assign(state, { charge: 1, selected: gunner.id })
  assert(game.aiming(gunner) > 0 && game.fire() && gunner.cool > 3 && !game.aiming(gunner))
  assert(game.drain().some((e) => e.type === 'spoiled'))
}
// Science helps out when nobody scans the Foundry, but not on hard.
for (const level of ['normal', 'hard']) {
  const game = createEncounter(seeded(80))
  const { state } = game
  state.level = level
  game.resume({ mission: 4, checkpoint: 'combat', there: true })
  let at = 0
  for (let t = 0; t < 60; t += step) {
    state.hull = state.shield = 100
    game.update(step, { system: 3, running: false, station: 'tactical' })
    if (!at && game.drain().some((e) => e.type === 'assisted')) at = t
  }
  assert(level === 'hard' ? !at : at > 40 && at < 50, level + ' ' + at)
  assert(state.contacts.find((c) => c.kind === 'foundry').scan === (level === 'hard' ? 0 : 1))
}
// On patrol one opponent after the other is marked, the guardian first. The
// practice fights and the hard level leave the scans to the player.
{
  const marks = (level, drill) => {
    const game = createEncounter(seeded(81))
    const { state } = game
    state.level = level
    game.resume({ mission: 4, patrolling: true, wave: 6 })
    if (drill) game.practice('guardian')
    const found = []
    for (let t = 0; t < 40; t += step) {
      state.hull = state.shield = 100
      game.update(step, { system: drill ? 0 : 5, running: false, station: 'tactical' })
      for (const e of game.drain()) if (e.type === 'marked') found.push(e.contact.role || e.contact.kind)
    }
    return found
  }
  const found = marks('normal')
  assert(found.length === 3 && found[0] === 'guardian', String(found))
  assert(!marks('hard').length && !marks('normal', true).length)
}
// Shots still on their way when the last opponent falls hit nobody.
{
  const game = createEncounter(seeded(82))
  const { state } = game
  game.resume({ mission: 4, patrolling: true })
  game.update(step, { system: 1, running: false, station: 'tactical' })
  state.contacts = state.contacts.slice(0, 1)
  Object.assign(state.contacts[0], { x: 0, y: 4, hp: 10, cool: 9 })
  Object.assign(state, { yaw: 0, hull: 5, shieldsUp: false, charge: 1, selected: state.contacts[0].id })
  state.shots.push(...Array.from({ length: 8 }, () => ({ from: { x: 0, y: 4, h: 0.5 }, t: 0.5, span: 1, blow: 32 })))
  assert(game.fire())
  for (let t = 0; t < 2; t += step) game.update(step, { system: 1, running: false, station: 'captain' })
  assert(state.stage !== 'lost' && state.hull === 5, 'A won fight stays won')
}
// The crew at the phasers leaves the scanner alone.
{
  const game = createEncounter(seeded(83))
  const { state } = game
  game.resume({ mission: 4, checkpoint: 'combat', there: true })
  const ship = { system: 3, running: false, station: 'captain' }
  state.shieldsUp = true
  run(game, ship, () => state.contacts.some((c) => c.kind === 'drone'), 30)
  const foundry = state.contacts.find((c) => c.kind === 'foundry')
  foundry.open = false
  foundry.phase = 7
  game.order('attack')
  ship.station = 'science'
  game.choose(foundry.id)
  run(game, ship, () => foundry.scan >= 1, 6, () => (state.scanning = true))
  assert(foundry.scan >= 1, 'The Foundry can be scanned while the crew fights')
}
// Losing in the grip of the crane gives the reactor back as it was.
{
  const game = createEncounter(seeded(84))
  const { state } = game
  game.resume({ mission: 4, checkpoint: 'combat', there: true })
  const ship = { system: 3, running: false, station: 'engineering' }
  game.update(step, ship)
  Object.assign(state.contacts[0], { grab: true, before: { ...state.power }, act: 2 })
  game.setPower('engines', 1)
  game.setPower('engines', 1)
  Object.assign(state, { hull: 1, shieldsUp: false })
  state.shots.push(...Array.from({ length: 12 }, () => ({ from: { x: 0, y: 4, h: 0.5 }, t: 0.99, span: 1, blow: 32 })))
  game.update(step, ship)
  assert(state.stage === 'lost')
  assert.deepEqual(state.power, { engines: 2, shields: 2, weapons: 2 })
}
