// Rules for the stations, the contacts outside and the first mission.
// This module knows nothing about the DOM or Three.js, so tests can play it
// from start to finish. Distances are in kilometers, angles in radians.
import { counsel, tally } from './advice.js'
import { calls, favors } from './calls.js'

export const HOME = 0,
  SITE = 1
export const arc = 0.42,
  phaserRange = 10,
  holdRange = 1.5,
  blastRange = 26,
  thiefRange = 13
const maxTurn = 0.34,
  maxSpeed = 0.9,
  recharge = 2.4

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const polar = (bearing, range) => ({ x: Math.sin(bearing) * range, y: Math.cos(bearing) * range })

export const missions = {
  1: { site: SITE, first: 'survey', waves: [3], steps: ['survey', 'combat', 'approach', 'restore', 'return'] },
  2: { site: 2, first: 'search', waves: [2, 2], steps: ['search', 'approach', 'power', 'combat', 'transfer', 'return'] },
  3: { site: 4, first: 'observe', waves: [1], steps: ['observe', 'combat', 'approach', 'beam', 'tow', 'return'] },
  4: { site: 3, first: 'trace', waves: [1], steps: ['trace', 'combat', 'escape', 'return'] },
}
const goals = {
  survey: { station: 'science', title: 'Scan the buoy', text: 'Select Kestrel 9 and hold the scan until the reading is complete.' },
  restore: { station: 'science', title: 'Restore the signal', text: 'Lower the shields. Keep the tuner on the drifting carrier signal.' },
  search: { station: 'science', title: 'Find the Marigold', text: 'The ice throws false echoes. Scan the contacts. If the marked field trembles, it is only ice.' },
  power: { station: 'engineering', title: 'Cover the Marigold', text: 'Raise the shields and set their power to 4 to stretch them around the freighter.' },
  transfer: { station: 'engineering', title: 'Start their reactor', text: 'Send power across in bursts. Let go before the line overheats.' },
  observe: { station: 'science', title: 'Scan Halden Post', text: 'Something is feeding on the station. Hold the scan to find out what.' },
  beam: { station: 'science', title: 'Beam the crew aboard', text: 'Lower the shields. Energize while the white line crosses the marked field.' },
  tow: { station: 'helm', title: 'Tow the station clear', text: 'Turn to the marker and give full thrust. The black hole tugs at you, so keep correcting.' },
  trace: { station: 'science', title: 'Trace the signal', text: 'Lower the shields. Keep the tuner on the signal that steers the drones.' },
  escape: { station: 'helm', title: 'Outrun the blast', text: 'The Foundry’s core is failing. Turn away and give full thrust. Engine power helps.' },
  pod: { station: 'helm', title: 'Rescue the escape pod', text: 'Close to 1.5 km before its air runs out. The engineer on board can refit the ship.' },
  cache: { station: 'science', title: 'Check the container', text: 'It drifted out of the wreckage. Scan it for spare parts, but keep the shields in mind.' },
  storm: { station: 'engineering', title: 'Brace for the plasma front', text: 'Raise the shields and give them power 3 or more. The front will charge them.' },
  mines: { station: 'tactical', title: 'Clear the minefield', text: 'Shoot them before they reach the ship. The closer they are, the more neighbors each blast takes along.' },
  liner: { station: 'engineering', title: 'Power up the liner', text: 'The Juniper has no power for its air. Send some across in bursts, and let go before the line overheats.' },
  hail: { station: 'comms', title: 'Incoming call', text: 'Somebody is calling the ship. Hear them out at Communications and decide.' },
  patrol: { station: 'captain', title: 'Patrol', text: 'Secure all six systems beyond Sol. Set a course to one of them and clear it of drones.' },
  report: { station: 'captain', title: 'Report to Sol', text: 'All six systems are secure. Set a course to Sol and bring the news home.' },
  missed: { station: null, title: 'Ship disabled', text: 'They got away. The system stays secure, and the ship can be repaired.' },
  lost: { station: null, title: 'Ship disabled', text: 'The hull gave way. Take another run at it.' },
  1: {
    depart: { station: 'captain', title: 'Find the silent buoy', text: 'Survey buoy Kestrel 9 stopped transmitting. Set a course to Asterion.' },
    combat: { station: 'tactical', title: 'Defend the ship', text: 'Scavenger drones are attacking. Raise shields, pick a target and fire.' },
    approach: { station: 'helm', title: 'Approach the buoy', text: 'Turn toward Kestrel 9 and close to 1.5 km. The ship brakes by itself.' },
    return: { station: 'captain', title: 'Bring the data home', text: 'Kestrel 9 is transmitting again. Set a course to Sol.' },
    complete: { station: null, title: 'Mission complete', text: 'The survey data reached Sol. A distress call is waiting.' },
  },
  2: {
    depart: { station: 'captain', title: 'Answer the distress call', text: 'The freighter Marigold lost power near an ice moon. Set a course to Neris.' },
    combat: { station: 'tactical', title: 'Protect the Marigold', text: 'Drones want the cargo. Hold them off until it is safe to restart the freighter.' },
    approach: { station: 'helm', title: 'Reach the freighter', text: 'Turn toward the Marigold and close to 1.5 km. The ship brakes by itself.' },
    return: { station: 'captain', title: 'See them home', text: 'The Marigold has power and is under way. Set a course to Sol.' },
    complete: { station: null, title: 'Mission complete', text: 'The Marigold docked safely. A research station needs help next.' },
  },
  3: {
    depart: { station: 'captain', title: 'Reach Halden Post', text: 'A research station is sinking toward the black hole. Set a course to Umbra.' },
    combat: { station: 'tactical', title: 'Drive off the Veil', text: 'It hides between attacks. A scan pulls it back into view. Hit it while its lance charges.' },
    approach: { station: 'helm', title: 'Reach the station', text: 'Turn toward Halden Post and close to 1.5 km. The crew has little air left.' },
    return: { station: 'captain', title: 'Report to Sol', text: 'Halden Post holds a safe orbit again. Set a course to Sol.' },
    complete: { station: null, title: 'Mission complete', text: 'All eleven researchers are safe. They know where the drones come from.' },
  },
  4: {
    depart: { station: 'captain', title: 'Find the source', text: 'Halden Post tracked the drones to one system. Set a course to Vesper.' },
    combat: { station: 'tactical', title: 'Stop the Foundry', text: 'It builds the drones. Its armor only opens to launch something. Scan it, then fire into the open hatch.' },
    return: { station: 'captain', title: 'Bring the crew home', text: 'The Foundry is gone. Set a course to Sol.' },
    complete: { station: null, title: 'Mission complete', text: 'No new drones will follow. Some are still out there. Ready for a patrol?' },
  },
}
const sweep = { station: 'tactical', title: 'Clear the system', text: 'Drones ahead. Raise shields, pick a target and fire.' }
const trail = { station: 'science', title: 'Find its trail', text: 'The Veil is hiding. Select it and hold the scan to pull it back into view.' }
const survey = { station: 'science', title: 'Scan the Foundry', text: 'Its hatch is shut. Use the time: once it is scanned, every hit counts double.' }
const begun = { ...survey, text: 'Finish the scan. After that every hit counts double.' }
const caught = { station: 'engineering', title: 'Tear loose', text: 'Its crane holds the ship and drains the phasers. Set the engines to power 4 until it lets go.' }
const theft = { station: 'tactical', title: 'Stop the thief', text: 'It is getting away with a container. Shoot it down before it is out of reach.' }
const short = { station: null, title: 'Mission complete', text: 'The Marigold docked safely, one container short. A research station needs help next.' }
const dock = { station: 'captain', title: 'Patrol', text: 'The hull is weak. Set a course to Sol for repairs or risk another system.' }
const drill = { station: 'tactical', title: 'Practice fight', text: 'Raise shields, pick a target and fire. Nothing counts here.' }
const drilled = { station: null, title: 'Practice won', text: 'Go again, or return to where you left off.' }
const replayed = { station: null, title: 'Mission complete', text: 'Your own story waits where you left it.' }
export const objective = ({ stage, drill: kind, replay, mission, patrolling, power, contacts, hull, cargo, secured, missed }) => {
  if (stage === 'drilled') return drilled
  if (stage === 'complete' && replay) return replayed
  if (stage === 'lost' && patrolling && missed) return goals.missed
  if (stage === 'patrol' && secured.length === sectorSize) return goals.report
  if (stage === 'patrol' && hull <= 50) return dock
  if (stage === 'combat' && contacts.some((c) => c.hidden)) return trail
  if (stage === 'combat' && contacts.some((c) => c.loot)) return theft
  if (stage === 'combat' && contacts.some((c) => c.grab)) return caught
  // Nobody is called away from a scan that has begun, unless shots landed.
  const foundry = stage === 'combat' && contacts.find((c) => c.kind === 'foundry' && c.scan < 1 && c.hp === c.full)
  if (foundry && !foundry.open) return survey
  if (foundry && foundry.scan > 0) return begun
  if (stage === 'complete' && mission === 2 && cargo < 3) return short
  if (patrolling && stage === 'combat') return contacts.some((c) => c.kind === 'foundry') ? goals[4].combat : kind ? drill : sweep
  if (stage === 'tow' && power.engines < 3) return { ...goals.tow, station: 'engineering' }
  return goals[stage] || goals[mission][stage]
}

// One refit after every cleared system on patrol. Each can be taken three times.
export const refits = {
  phasers: { title: 'Phasers', text: 'Hit 15% harder' },
  plating: { title: 'Shields', text: 'Take 12% less damage' },
  crew: { title: 'Crew', text: 'Work 25% faster' },
}
// Eleven researchers come over in four groups. The lock gets smaller each time.
export const groups = [
  { size: 3, half: 0.15 },
  { size: 3, half: 0.13 },
  { size: 3, half: 0.115 },
  { size: 2, half: 0.1 },
]
// While a scan runs, a line sweeps across the band. Letting go inside the
// marked field brings a clear reading. Everything out there answers in its own
// way: seconds for one pass, half the width of the field, and how the field
// drifts or trembles.
export const readings = {
  still: { pass: 1.5, half: 0.13 },
  echo: { pass: 1.5, half: 0.13, shake: 0.05 },
  drone: { pass: 1.15, half: 0.11 },
  dart: { pass: 0.8, half: 0.11 },
  guardian: { pass: 1.4, half: 0.08 },
  gunner: { pass: 1.6, half: 0.1 },
  veil: { pass: 1.2, half: 0.1, drift: 0.16 },
  foundry: { pass: 1.7, half: 0.1, drift: 0.1 },
}
// The real freighter answers calmly. Only ice makes the field tremble.
export const reading = (c) => (c.kind === 'echo' && c.real ? readings.still : readings[c.role] || readings[c.kind] || readings.still)
// An evasive maneuver: how long it lasts, and the rest the thrusters need.
export const evasion = { span: 1.5, rest: 8 }
export const clearGain = 0.4
// How hard a hit lands, and how long opponents wait between two attacks.
export const levels = { relaxed: 0.6, normal: 1, hard: 1.3 }
const waits = { relaxed: 1, normal: 1, hard: 0.65 }
const growth = { relaxed: 0.3, normal: 0.5, hard: 1 }
// By the second round the ship has its refits. From then on every round brings
// opponents that are a little sturdier and quicker, up to the sixth.
export const veteran = (rounds) => Math.min(5, rounds)
// On patrol every system bends the rules of a fight in its own way, by its
// number in src/course.js. Factors that are not named stay at 1.
export const quirks = {
  1: { text: 'Ring dust scatters their fire. More shots miss you.', cover: 0.2 },
  2: { text: 'Ice fog slows every scan, but they also find you later.', scan: 0.55, lull: 4 },
  3: { text: 'Two suns charge the phasers faster. Shields recover at half speed.', charge: 1.35, mend: 0.5 },
  4: { text: 'Gravity slows your turns, but damaged ships break up sooner.', turn: 0.75, damage: 1.35 },
  5: { text: 'Nothing disturbs you here. Shields recover sooner and faster.', mend: 2, calm: 3.5 },
  6: { text: 'Each pulse of the star drains your shields and stuns opponents.', pulse: 11 },
}
// Drones on patrol specialize. The numbers replace those of a plain drone.
export const roles = {
  dart: { name: 'Dart', hp: 30, blow: 8, pace: 0.6, speed: 1.9, swing: 0.55 },
  guardian: { name: 'Guardian', hp: 50, blow: 0, pace: 1, speed: 0.8, swing: 0.2, back: 1.5 },
  gunner: { name: 'Gunner', hp: 60, blow: 32, pace: 1.9, aim: 2.4, speed: 0.7, swing: 0.2, back: 0.8 },
}
const plain = { name: 'Drone', hp: 60, blow: 14, pace: 1, speed: 0.95, swing: 0.3 }
// They turn up one at a time first. Later all three fly together.
const rosters = { 1: ['dart'], 3: ['guardian'], 4: ['gunner', 'dart'] }
const roster = (wave) => (wave > 5 ? Object.keys(roles) : rosters[wave] || [])
// A round of the patrol is over when every system beyond Sol is secure.
export const sectorSize = Object.keys(quirks).length
// What may turn up once a system is clear.
export const surprises = ['pod', 'cache', 'storm', 'hail']
// These wait until the first round is brought home.
export const lateSurprises = ['mines', 'liner']
// Practice against one kind of opponent. Each opens once the ship has met it.
export const drills = {
  drones: { title: 'Two drones', open: () => true },
  dart: { title: 'Darts', open: (s) => s.patrolling },
  guardian: { title: 'Guardian and drone', open: (s) => s.patrolling },
  gunner: { title: 'Gunner', open: (s) => s.patrolling },
  veil: { title: 'Veil', open: (s) => s.patrolling || s.mission > 3 },
  foundry: { title: 'Foundry', open: (s) => s.patrolling },
  mines: { title: 'Minefield', open: (s) => s.rounds > 0 },
}
// Stages in which Engineering sends power to another ship.
export const feeding = (stage) => stage === 'transfer' || stage === 'liner'
export const chainRange = 1.05
// Damage in Engineering: some of six relays burn out. A light runs along them,
// and whoever presses while it is on a burnt one replaces it. The crew does the
// same work alone, only slower.
export const relays = { count: 6, burnt: 3, pass: 0.36, stall: 0.6, crew: 7 }
const blank = () => ({ times: {}, cargo: null, defeats: 0 })
// The ship as it leaves the dock for the first time.
const fresh = () => ({
  drill: null, replay: false, mission: 1, checkpoint: 'survey', patrolling: false, missed: false, advice: null, ambush: false,
  assault: 0, owed: 0, met: null, heard: null, favor: null, secured: [], rounds: 0, wave: 0, streak: 0, defeats: 0, cleared: 0, time: 0,
  refit: { phasers: 0, plating: 0, crew: 0 }, orders: { attack: false, scan: false, approach: false }, power: { engines: 2, shields: 2, weapons: 2 },
  damage: null, hull: 100, shield: 100, shieldsUp: false, charge: 1, tune: 0.5, tuneInput: 0, sending: false, cargo: 3, tale: blank(),
})
export function createEncounter(random = Math.random) {
  let events = [],
    clock = 0,
    serial = 0,
    lastHit = 99,
    aim = 0,
    beat = 0,
    // Seconds until the friendly drone cuts again.
    beside = 0,
    leaks = 0,
    // The contact under the scanner, how long the key is down, and the middle
    // of the field before it moves.
    probe = null,
    since = 0,
    base = 0.6,
    fight = tally(),
    system = HOME,
    // The real story and its system, set aside for practice or a replay.
    paused = null,
    berth = HOME
  const state = {
    stage: 'depart',
    level: 'normal',
    // Where the mission picks up again after a retreat or a defeat.
    mission: 1,
    checkpoint: 'survey',
    patrolling: false,
    // Six units of reactor power, up to four for each system. Two is normal.
    power: { engines: 2, shields: 2, weapons: 2 },
    assault: 0,
    refit: { phasers: 0, plating: 0, crew: 0 },
    // Cleared systems that still owe the ship a refit.
    owed: 0,
    // Seconds left in a surprise on patrol, and the last one met.
    left: 0,
    met: null,
    // A fight that is not the system's own. It may promise a
    // reward, named by the event that hands it over.
    ambush: false,
    reward: null,
    // The call that waits for an answer, the last one heard, and the help
    // that an answer brought for the next fight.
    call: null,
    heard: null,
    favor: null,
    // Standing orders. The crew carries them out while a seat is empty.
    orders: { attack: false, scan: false, approach: false },
    wave: 0,
    // Systems that are safe in this round, and the rounds brought home.
    secured: [],
    rounds: 0,
    // The last fight was an extra one, in a system that is already secure.
    missed: false,
    // What would have helped in the last lost fight, by its name.
    advice: null,
    // Systems cleared since the ship was last disabled.
    streak: 0,
    // Lost attempts at the current mission.
    defeats: 0,
    cleared: 0,
    // The practice fight that is on, by its name in drills.
    drill: null,
    // A finished mission is being flown again.
    replay: false,
    time: 0,
    yaw: 0,
    yawRate: 0,
    speed: 0,
    throttle: 0,
    turn: 0,
    hull: 100,
    shield: 100,
    shieldsUp: false,
    charge: 1,
    scanning: false,
    tune: 0.5,
    tuneInput: 0,
    carrier: 0.5,
    // The scan: where the line is, where its field sits, and how wide it is.
    // Seconds left of the maneuver and of the pause after it, and its side.
    evade: 0,
    rest: 0,
    side: 1,
    sweep: 0,
    field: 0.5,
    width: 0,
    signal: 0,
    // The power line to the freighter: how much flows, how hot it is, and how
    // many seconds it stays shut after it tripped.
    sending: false,
    flow: 0,
    heat: 0,
    jam: 0,
    // The transporter: where its pattern is, where the lock sits, how many
    // groups are over, and how long the running transport still takes.
    pattern: 0.5,
    lock: 0.5,
    group: 0,
    beaming: 0,
    // What the whole story came to, for the last page.
    tale: blank(),
    // Containers still on the freighter.
    cargo: 3,
    // The system that a hit has damaged, with its relays, the one the light is
    // on, the seconds it stands still after a slip, and the crew's progress.
    damage: null,
    contacts: [],
    shots: [],
    selected: null,
  }
  const emit = (type, data = {}) => events.push({ type, ...data })
  const quirk = (name, normal = 1) => (state.patrolling && !state.drill && quirks[system]?.[name]) || normal
  const find = (id) => state.contacts.find((c) => c.id === id)
  const target = () => find(state.selected)
  const range = (c) => Math.hypot(c.x, c.y)
  const angle = (c) => wrap(Math.atan2(c.x, c.y) - state.yaw)
  const boost = (id) => (0.5 + state.power[id] * 0.25) * (state.damage?.id === id ? 0.65 : 1)
  const goal = () => state.contacts.find((c) => ['buoy', 'freighter', 'post', 'pod', 'foundry', 'liner'].includes(c.kind))
  const hostile = (c) => c.kind === 'drone' || c.kind === 'veil' || c.kind === 'foundry' || c.kind === 'slag' || c.kind === 'mine'
  const drones = () => state.contacts.filter(hostile)

  const seasoned = () => (state.patrolling && !state.drill ? veteran(state.rounds) * growth[state.level] : 0)
  const haste = () => waits[state.level] * (1 - 0.06 * seasoned())
  function stage(next) {
    if (state.stage === next) return
    state.damage = null
    if (next === 'combat' || next === 'mines') fight = tally()
    state.stage = next
    emit('stage', { stage: next })
  }
  function add(kind, name, bearing, distance, h, extra = {}) {
    const contact = { id: ++serial, kind, name, ...polar(bearing, distance), h, scan: 0, hp: 60, ...extra }
    if (['drone', 'veil', 'foundry'].includes(kind)) contact.hp *= 1 + 0.12 * seasoned()
    contact.full = contact.hp
    state.contacts.push(contact)
    return contact
  }
  // Readings from friends mark every weak point before the fight begins.
  function brief() {
    if (state.favor !== 'map') return
    for (const d of drones()) d.scan = 1
    state.favor = null
  }
  function attack(count, special = []) {
    if (state.favor === 'code' && count > 1) {
      count--
      special = special.slice(-count)
      state.favor = null
      emit('recalled')
    }
    // The one that followed the convoy. Whoever beats it has earned something.
    if (state.favor === 'decoy' && state.patrolling && !state.ambush) {
      count = Math.min(5, count + 1)
      state.favor = null
      state.reward = 'convoyed'
    }
    for (let i = 0; i < count; i++) {
      const spread = count > 1 ? (i / (count - 1) - 0.5) * 1.3 : 0.2
      // The plain ones come first, so the specialists are never all in front.
      const role = special[i - (count - special.length)] ?? null
      const { name, hp } = roles[role] || plain
      add('drone', name + ' ' + 'ABCDE'[i], state.yaw + spread, 11 + i, 0.35 + 0.22 * (i % 3), {
        role,
        hp,
        slot: spread * 0.75,
        cool: 4 + i * 1.7 + random() + quirk('lull', 0),
      })
    }
    state.selected = drones()[0].id
    brief()
    stage('combat')
    emit('alert')
  }
  // One of the second group only wants the cargo. It never fires and is
  // lightly built, so going after it is worth the time.
  function steal() {
    add('drone', 'Cargo thief', state.yaw - 0.5, 12, 0.5, { hp: 30, thief: true, loot: false, grip: 0 })
  }
  function rob(d, dt) {
    const prey = goal()
    const wide = Math.atan2(d.x, d.y)
    if (d.loot) {
      // The way out leads around the ship and across its bow.
      const bow = wrap(state.yaw + 0.4 * Math.sin(clock * 0.3) - wide)
      Object.assign(d, polar(wide + clamp(bow, -0.4, 0.4) * dt, range(d) + 0.3 * dt))
      if (range(d) < thiefRange) return
      state.contacts = state.contacts.filter((o) => o !== d)
      if (state.selected === d.id) state.selected = null
      emit('away')
      return regroup()
    }
    const dx = prey.x - d.x,
      dy = prey.y - d.y,
      gap = Math.hypot(dx, dy) || 1
    if (gap > 0.75) {
      const step = Math.min(gap - 0.7, 0.85 * dt)
      d.x += (dx / gap) * step
      d.y += (dy / gap) * step
      d.h += (prey.h + 0.35 - d.h) * Math.min(1, dt)
      return
    }
    d.grip += dt / 6
    if (d.grip < 1) return
    d.loot = true
    state.cargo--
    // The others keep close to it at first and hold their fire.
    for (const o of drones()) if (!o.thief) o.cool += 7
    emit('stolen', { contact: { ...d } })
  }
  // A drone that changed sides stays close and joins every fight until one is won.
  function join() {
    if (state.favor !== 'ally') return
    add('ally', 'Lone drone', state.yaw + 0.6, 5, 0.7)
    beside = 3
  }
  function assistant(dt) {
    const friend = state.stage === 'combat' && state.contacts.find((c) => c.kind === 'ally')
    if (!friend) return
    Object.assign(friend, polar(state.yaw + 0.55 * Math.sin(clock * 0.23 + 1.2), 4.4 + 0.6 * Math.sin(clock * 0.31)))
    if ((beside -= dt) > 0) return
    // It only cuts what it can reach, and leaves the last hit to the ship.
    const prey = drones().filter((d) => d.kind !== 'slag' && !d.hidden && d.open !== false && d.hp > 12)
    const c = prey.find((d) => d.id === state.selected) || prey[0]
    if (!c) return
    beside = 4
    c.hp = Math.max(6, c.hp - 10 * (guarded(c) ? 0.5 : 1))
    emit('helped', { contact: { ...c }, from: { ...friend } })
  }
  // A Veil fights in turns: in the open for a while, then out of sight.
  function stalk() {
    const veil = add('veil', 'Veil', state.yaw + 0.5, 9, 0.6, {
      hp: 200, slot: 0, hidden: false, phase: 11, lance: 0, wait: 4, fade: 0,
    })
    state.selected = veil.id
    brief()
    stage('combat')
    emit('alert')
  }
  // The Foundry never fires. It launches drones, and only then can it be hurt.
  function brew() {
    const foundry = add('foundry', 'Foundry', state.yaw + 0.25, 8, 0.55, { hp: 165, open: false, phase: 6, act: 0, grab: false, strain: 0 })
    state.selected = foundry.id
    brief()
    stage('combat')
    emit('alert')
  }
  // In the story it changes its ways as the damage grows: first it throws
  // slag as well, then its crane takes hold of the ship.
  function provoke(f) {
    if (state.patrolling && !state.drill) return
    if (f.act === 0 && f.hp <= 110) {
      f.act = 1
      cast(f)
    } else if (f.act === 1 && f.hp <= 55) {
      f.act = 2
      f.grab = true
      f.before = { ...state.power }
      emit('grabbed', { contact: { ...f } })
    }
  }
  function cast(f) {
    if (state.contacts.some((c) => c.kind === 'slag')) return
    const slag = add('slag', 'Slag bomb', 0, 1, f.h, { hp: 15, drift: random() < 0.5 ? -0.035 : 0.035 })
    slag.x = f.x
    slag.y = f.y
    emit('slag', { contact: { ...slag } })
  }
  // It swings out to one side, so that it does not hide in front of the hull.
  function plunge(d, dt) {
    const left = range(d) - 0.8 * dt
    Object.assign(d, polar(Math.atan2(d.x, d.y) + d.drift * dt, Math.max(0.1, left)))
    d.h += (0.22 - d.h) * Math.min(1, dt / 3)
    if (left > 0.8) return
    state.contacts = state.contacts.filter((o) => o !== d)
    if (state.selected === d.id) state.selected = drones()[0]?.id ?? null
    const dodged = state.evade > 0 || random() < 0.6 * Math.min(1.2, state.speed / maxSpeed)
    emit('splash', { contact: { ...d }, dodged })
    if (dodged) return
    // It burns through the shields and always reaches the hull.
    fight.slag++
    state.hull -= 14 * levels[state.level] * mercy()
    hurt(26)
  }
  const held = () => state.contacts.some((c) => c.grab)
  function pull(f, dt) {
    // Even without help the crane tires in the end.
    f.strain += dt / (state.power.engines >= 4 ? 3.5 : 24)
    if (f.strain < 1) return
    f.grab = false
    // The reactor goes back to how it was set before.
    state.power = f.before
    emit('torn', { contact: { ...f } })
  }
  function produce(f, dt) {
    if (f.grab) pull(f, dt)
    f.phase -= dt
    if (f.phase > 0) return
    f.open = !f.open
    f.phase = f.open ? 8 : 7
    if (!f.open) return
    emit('hatch')
    // Every second launch is slag, and then no drone follows.
    if (f.act && (f.throws = !f.throws)) return cast(f)
    // Fresh from the furnace, a drone is only half as sturdy.
    const crowd = drones().filter((d) => d.kind === 'drone')
    if (crowd.length > 1) return
    const slot = [-0.35, 0.4].find((s) => !crowd.some((d) => d.slot === s))
    const letter = [...'ABCDE'].find((l) => !crowd.some((d) => d.name === 'Drone ' + l))
    const drone = add('drone', 'Drone ' + letter, 0, 1, f.h, { hp: 30, slot, cool: 6 + 2 * random() })
    drone.x = f.x
    drone.y = f.y
  }
  function overload(foundry) {
    // Everything the Foundry controlled goes dark with it.
    state.contacts = []
    state.shots = []
    const core = add('core', 'Foundry', 0, 1, 0.55, { scan: 1 })
    Object.assign(core, foundry ? { x: foundry.x, y: foundry.y, h: foundry.h } : polar(state.yaw + 0.2, 7))
    state.selected = core.id
    // Enough for a pilot who follows the readout word by word.
    state.left = state.level === 'hard' ? 42 : 48 + 4 * Math.min(3, state.defeats)
    state.checkpoint = 'escape'
    stage('escape')
  }
  function populate(at) {
    state.contacts = []
    state.shots = []
    state.selected = null
    state.scanning = false
    state.evade = state.rest = 0
    state.signal = state.left = state.flow = state.heat = state.jam = state.beaming = 0
    state.ambush = false
    state.reward = null
    state.call = null
    beat = 0
    state.speed = state.throttle = state.turn = state.yawRate = state.yaw = 0
    if (state.patrolling) {
      if (at === HOME) return stage('patrol')
      if (state.secured.includes(at)) return stage('patrol')
      // Every third system hides a Veil, and every second one of those a Foundry.
      if (state.wave % 6 === 5) brew()
      else if (state.wave % 3 === 2) stalk()
      else attack(Math.min(5, 2 + Math.floor(state.wave / 3)), roster(state.wave))
      return join()
    }
    const plan = missions[state.mission]
    if (at !== plan.site) return
    state.assault = 0
    if (state.mission === 2) return neris(plan)
    if (state.mission === 3) return umbra()
    if (state.mission === 4) {
      if (state.checkpoint === 'combat') return brew()
      if (state.checkpoint === 'escape') return overload()
      return stage(state.checkpoint)
    }
    const buoy = add('buoy', 'Kestrel 9', 0.5, 9, 0.5)
    add('wreck', 'Drifting debris', -0.42, 7, 0.7)
    if (state.checkpoint !== 'survey') buoy.scan = 1
    if (state.checkpoint === 'combat') attack(plan.waves[0])
    else {
      state.selected = buoy.id
      stage(state.checkpoint)
    }
  }
  const earn = () => {
    if (Object.values(state.refit).some((n) => n < 3)) state.owed++
  }
  function surprise(kind) {
    state.met = kind
    state.left = 0
    if (kind === 'hail') {
      ring()
    } else if (kind === 'storm') {
      // The ship can turn, but there is no way around the front.
      state.left = 26
      state.selected = add('front', 'Plasma front', state.yaw + 0.12, 13, 0.55, { scan: 1 }).id
    } else if (kind === 'pod') {
      state.left = 70
      const side = random() < 0.5 ? -1 : 1
      state.selected = add('pod', 'Escape pod', state.yaw + side * (0.7 + 0.5 * random()), 10, 0.5, { scan: 1 }).id
    } else if (kind === 'mines') {
      lay()
    } else if (kind === 'liner') {
      state.left = 42
      state.signal = state.heat = state.flow = state.jam = 0
      state.selected = add('liner', 'Juniper', state.yaw - 0.2, holdRange, 0.2, { scan: 1 }).id
    } else state.selected = add('cache', 'Sealed container', state.yaw + 0.3 - 0.6 * random(), 5, 0.6).id
    stage(kind)
  }
  // Three groups of mines that home in on the ship. Fast ships outrun them.
  function lay() {
    leaks = 0
    state.left = 40
    const side = random() < 0.5 ? -1 : 1
    const field = [[-0.7, 7.4], [-0.52, 8.3], [-0.34, 7.5], [0.0, 10.4], [0.17, 9.4], [0.36, 10.2], [0.55, 9.3], [0.72, 10.1]]
    field.forEach(([bearing, distance], i) =>
      add('mine', 'Mine ' + 'ABCDEFGH'[i], state.yaw + side * bearing, distance, 0.35 + 0.16 * ((i * 2) % 3), { hp: 15 }))
    state.selected = nearest()
  }
  const nearest = () => drones().sort((a, b) => range(a) - range(b))[0]?.id ?? null
  function home(d, dt) {
    const left = range(d) - 0.5 * dt
    Object.assign(d, polar(Math.atan2(d.x, d.y), Math.max(0.1, left)))
    if (left > 0.8) return
    state.contacts = state.contacts.filter((o) => o !== d)
    leaks++
    // Mines hurt, but they never finish the ship.
    if (state.shieldsUp && state.shield >= 20) state.shield -= 20
    else state.hull = Math.max(Math.min(state.hull, 10), state.hull - 9)
    lastHit = 0
    emit('mined', { contact: { ...d } })
    regroup()
  }
  // A mine takes everything close by with it, and that goes on from mine to mine.
  function chain(first) {
    const gone = [first]
    for (const m of gone)
      for (const o of state.contacts)
        if (o.kind === 'mine' && !gone.includes(o) && Math.hypot(o.x - m.x, o.y - m.y) < chainRange) gone.push(o)
    state.contacts = state.contacts.filter((o) => !gone.includes(o))
    if (gone.length > 1) emit('chain', { contacts: gone.slice(1).map((o) => ({ ...o })), count: gone.length })
  }
  function ring() {
    const full = Object.values(state.refit).every((n) => n >= 3)
    // Nobody offers a refit that the ship has no room for.
    const open = Object.keys(calls).filter((id) => id !== state.heard && !(id === 'trap' && state.heard === 'supply') && !(id === 'supply' && state.heard === 'trap')
      && !(full && ['trader', 'distress', 'convoy'].includes(id)))
    // A promise that still waits is not replaced by the next one.
    const free = open.filter((id) => !state.favor || !calls[id].answers.some((a) => favors[a.then]))
    const choices = free.length ? free : open
    state.call = state.heard = choices[Math.floor(random() * choices.length)]
    if (state.call === 'distress' || state.call === 'probe') return
    const wreck = state.call === 'signal'
    const kind = { signal: 'wreck', deserter: 'ally' }[state.call] || 'caller'
    state.selected = add(kind, calls[state.call].from, state.yaw + 0.25, wreck ? 5 : 4, 0.55, { fake: state.call === 'trap', look: kind === 'caller' ? (state.call === 'trap' ? 'impostor' : state.call) : undefined }).id
  }
  const affordable = (i) => state.hull > (calls[state.call]?.answers[i]?.costs ?? 0) + 5
  function answer(i) {
    const choice = calls[state.call]?.answers[i]
    if (state.stage !== 'hail' || !choice || !affordable(i)) return false
    const trap = state.call === 'trap'
    const contact = state.contacts.find((c) => c.kind === 'caller' || c.kind === 'ally')
    state.call = null
    state.contacts = []
    state.selected = null
    const mend = (n) => (state.hull = Math.min(100, state.hull + n))
    const close = (outcome) => {
      emit(outcome, contact ? { contact } : {})
      stage('patrol')
      return true
    }
    const fight = (count, special, reward = null) => {
      state.ambush = true
      state.reward = reward
      // Whoever accepts a fight has time to get ready for it.
      if (reward) state.shield = 100
      attack(count, special)
      join()
      return true
    }
    state.hull -= choice.costs ?? 0
    switch (choice.then) {
      case 'deal':
        earn()
        return close('dealt')
      case 'charge':
        state.shield = 100
        return close('topped')
      case 'rescue':
        return fight(3, ['guardian'], 'grateful')
      case 'hide':
        return close('hidden')
      case 'lure':
        return fight(2, ['gunner'], 'salvaged')
      case 'dock':
        if (!trap) {
          mend(35)
          return close('docked')
        }
        state.shieldsUp = false
        state.shield = 40
        emit('betrayed')
        return fight(2, ['dart'])
      case 'doubt':
        if (trap) return close('bluffed')
        mend(15)
        return close('vouched')
      case 'mend':
        mend(25)
        return close('mended')
      case 'detour':
        mend(10)
        return close('detoured')
      case 'guide':
        state.shield = 100
        return close('guided')
      case 'plates':
        mend(20)
        return close('gifted')
      default:
        state.favor = choice.then
        return close({ map: 'mapped', code: 'coded', decoy: 'baited', healer: 'pledged', ally: 'enlisted' }[choice.then])
    }
  }
  function settle(kind, outcome) {
    const contact = goal() || state.contacts.find((c) => c.kind === kind)
    state.contacts = state.contacts.filter((c) => c.kind !== kind)
    state.selected = state.contacts[0]?.id ?? null
    state.left = state.throttle = 0
    state.orders.approach = false
    emit(outcome, contact ? { contact: { ...contact } } : {})
    stage(state.drill ? 'drilled' : 'patrol')
  }
  function wait(dt) {
    if (!state.left) return
    state.left = Math.max(0, state.left - dt)
    if (state.stage === 'storm') {
      const front = state.contacts.find((c) => c.kind === 'front')
      Object.assign(front, polar(Math.atan2(front.x, front.y), 1 + state.left * 0.46))
    }
    if (state.left) return
    if (state.stage === 'escape') {
      state.hull = 0
      emit('battered', { blast: true })
      return lose()
    }
    if (state.stage === 'pod') return settle('pod', 'toolate')
    if (state.stage === 'liner') return settle('liner', 'evacuated')
    if (state.stage === 'mines') return settle('mine', 'outrun')
    if (state.shieldsUp && state.power.shields >= 3) {
      state.shield = 100
      earn()
      return settle('front', 'weathered')
    }
    // A rough ride, but never the end of the ship.
    state.hull = Math.max(Math.min(state.hull, 10), state.hull - 30)
    state.shield = 0
    settle('front', 'battered')
  }
  function umbra() {
    const post = add('post', 'Halden Post', 0.45, 8, 0.45)
    state.selected = post.id
    if (state.checkpoint !== 'observe') post.scan = 1
    if (state.checkpoint === 'combat') stalk()
    else if (state.checkpoint === 'tow') tow(post)
    else if (state.checkpoint === 'beam') {
      Object.assign(post, polar(0.3, holdRange))
      evacuate()
    }
    else stage(state.checkpoint)
  }
  function evacuate() {
    state.group = 0
    state.jam = state.beaming = state.signal = 0
    state.lock = 0.35 + 0.3 * random()
    state.checkpoint = 'beam'
    stage('beam')
  }
  const inside = () => Math.abs(state.pattern - state.lock) <= groups[state.group].half
  function energize() {
    if (state.stage !== 'beam' || state.jam || state.beaming) return false
    if (state.shieldsUp) return false
    if (!inside()) {
      state.jam = 1.6
      emit('slipped')
      return false
    }
    state.beaming = 1.8
    emit('energized')
    return true
  }
  function transport(dt) {
    state.jam = Math.max(0, state.jam - dt)
    // Shields that go up in the middle cut the transport off.
    if (state.beaming && state.shieldsUp) {
      state.beaming = 0
      state.jam = 1.6
      return emit('slipped')
    }
    if (!state.beaming) {
      state.pattern = 0.5 + 0.45 * Math.sin(clock * 1.35)
      return
    }
    state.beaming = Math.max(0, state.beaming - dt)
    if (state.beaming) return
    state.group++
    const over = groups.slice(0, state.group).reduce((n, g) => n + g.size, 0)
    state.signal = over / 11
    emit('beamed', { over })
    if (state.group < groups.length) {
      state.lock = 0.25 + 0.5 * random()
      return
    }
    state.group = 0
    tow(state.contacts.find((c) => c.kind === 'post'))
  }
  function tow(post) {
    // The station trails on its line. Only the heading and thrust matter now.
    Object.assign(post, polar(wrap(state.yaw + Math.PI), 1.2))
    state.selected = add('marker', 'Safe orbit', state.yaw + 1.5, 12, 0.6, { scan: 1 }).id
    state.signal = beat = 0
    state.checkpoint = 'tow'
    stage('tow')
  }
  function neris(plan) {
    if (state.checkpoint === 'search') {
      state.cargo = 3
      const real = Math.floor(random() * 4)
      for (let i = 0; i < 4; i++)
        add('echo', 'Echo ' + (i + 1), [-0.55, -0.15, 0.25, 0.6][i], 8 + ((i * 5) % 4), 0.3 + 0.15 * i, { real: i === real })
      state.selected = state.contacts[0].id
      return stage('search')
    }
    if (state.checkpoint !== 'transfer' && state.checkpoint !== 'return') state.cargo = 3
    // The freighter is on its way home already.
    if (state.checkpoint === 'return') return stage('return')
    const near = state.checkpoint !== 'approach'
    state.selected = add('freighter', 'Marigold', near ? 0.3 : 0.6, near ? holdRange : 8, 0.35, { scan: 1 }).id
    if (state.checkpoint === 'combat') attack(plan.waves[0])
    else stage(state.checkpoint)
  }
  function arrive(at) {
    if (at === HOME) {
      state.hull = state.shield = 100
      if (state.secured.length === sectorSize) {
        state.secured = []
        state.rounds++
        earn()
        emit('sector', { rounds: state.rounds })
      }
      if (state.stage === 'return') {
        const { tale, mission } = state
        tale.times[mission] = state.time
        tale.defeats += state.defeats
        if (mission === 2) tale.cargo = state.cargo
        populate(at)
        return stage('complete')
      }
    }
    // A disabled ship is towed clear and repaired before it flies on.
    if (state.stage === 'lost') {
      state.hull = state.shield = 100
      state.charge = 1
    }
    if (state.stage === 'complete' || state.stage === 'return') {
      state.contacts = []
      state.selected = null
      return
    }
    populate(at)
    if (!state.patrolling && at !== missions[state.mission].site) stage('depart')
  }
  // The first mission teaches the fight, and every lost attempt at a mission
  // softens the next one. On patrol nothing is given away.
  const mercy = () => (state.patrolling ? 1 : (state.mission === 1 ? 0.8 : 1) * 0.85 ** Math.min(3, state.defeats))
  function hurt(blow = 14, from = null) {
    lastHit = 0
    const before = state.hull
    blow *= levels[state.level] * mercy()
    const force = blow * (1 - 0.12 * state.refit.plating) * (1.3 - 0.15 * state.power.shields)
    if (state.shieldsUp && state.shield > 0) {
      const spill = Math.max(0, force - state.shield)
      state.shield = Math.max(0, state.shield - force)
      state.hull -= spill * 0.8
      emit('shield', { from, blow })
    } else {
      state.hull -= blow * 0.85
      emit('hull')
    }
    // The hospital ship keeps its word once, even if this hit was the last.
    if (state.hull < 25 && state.favor === 'healer') {
      state.hull = 60
      state.favor = null
      emit('healed')
    }
    if (state.hull <= 0) return lose()
    if (state.hull < before || state.shield < 60) harm()
  }
  // A hit on the hull or through weak shields knocks out a system.
  function harm() {
    if (state.stage !== 'combat' || state.damage || held() || fight.time < fight.spared) return
    // The first mission is for learning, and in the last the crane is enough.
    if (!state.drill && !state.patrolling && (state.mission === 1 || state.mission === 4)) return
    const ids = Object.keys(state.power).filter((id) => id !== fight.harmed)
    const id = (fight.harmed = ids[Math.floor(random() * ids.length)])
    const row = Array(relays.count).fill(true)
    for (let left = relays.burnt; left; ) {
      const i = Math.floor(random() * relays.count)
      if (row[i]) left--
      row[i] = false
    }
    state.damage = { id, row, at: 0, time: 0, stall: 0, crew: 0 }
    emit('damaged', { id })
  }
  function replace(i) {
    const { id, row } = state.damage
    row[i] = true
    if (!row.every(Boolean)) return emit('fused')
    state.damage = null
    fight.spared = fight.time + 35
    emit('repaired', { id })
  }
  function repair(dt, station) {
    const d = state.damage
    if (!d) return
    fight.harm += dt
    d.stall = Math.max(0, d.stall - dt)
    if (station === 'engineering') {
      if (!d.stall) d.time += dt
      d.at = Math.floor(d.time / relays.pass) % relays.count
      return
    }
    d.crew += (dt * (1 + 0.25 * state.refit.crew) * (state.level === 'relaxed' ? 1.5 : 1)) / relays.crew
    if (d.crew < 1) return
    d.crew = 0
    replace(d.row.indexOf(false))
  }
  function lose() {
    state.advice = counsel(fight, state, state.advice)
    const crane = state.contacts.find((c) => c.grab)
    if (crane) state.power = crane.before
    state.hull = state.left = state.streak = 0
    state.defeats++
    state.missed = !state.drill && state.secured.includes(system)
    state.contacts = []
    state.shots = []
    state.selected = null
    state.speed = state.throttle = state.turn = 0
    stage('lost')
  }
  function hunt(d, dt) {
    d.fade = clamp(d.fade + (d.hidden ? dt : -dt) / 1.2, 0, 1)
    d.phase -= dt
    if (d.phase <= 0) {
      d.hidden = !d.hidden
      d.phase = d.hidden ? 8 : 11
      d.lance = 0
      d.wait = 2.5
      d.scan = 0
      emit(d.hidden ? 'vanish' : 'reveal')
    }
    if (d.hidden || range(d) > 8) return
    if (d.wait > 0) {
      d.wait -= dt
      if (d.wait <= 0) emit('lance')
      return
    }
    d.lance += dt / 2
    if (d.lance < 1) return
    d.lance = 0
    d.wait = 4 * haste()
    const dodged = state.evade > 0 || random() < 0.5 * Math.min(1.2, state.speed / maxSpeed)
    emit('struck', { contact: { ...d }, dodged })
    if (dodged) emit(state.evade ? 'evaded' : 'miss')
    else {
      fight.lances++
      hurt(30, d)
    }
  }
  function flyDrones(dt) {
    for (const d of drones()) {
      const i = d.id
      if (d.kind === 'veil') {
        hunt(d, dt)
        if (state.stage === 'lost') return
      }
      if (d.kind === 'foundry') {
        produce(d, dt)
        continue
      }
      if (d.kind === 'slag') {
        plunge(d, dt)
        if (state.stage === 'lost') return
        continue
      }
      if (d.kind === 'mine') {
        home(d, dt)
        if (state.stage !== 'mines') return
        continue
      }
      if (d.thief) {
        rob(d, dt)
        if (state.stage !== 'combat') return
        continue
      }
      const way = roles[d.role] || plain
      const goal = polar(
        state.yaw + d.slot + way.swing * Math.sin(clock * 0.37 * (way.speed > 1 ? 2 : 1) + i * 2.1),
        4.9 + (way.back || 0) + 1.4 * Math.sin(clock * 0.29 + i * 1.3),
      )
      const dx = goal.x - d.x,
        dy = goal.y - d.y,
        gap = Math.hypot(dx, dy) || 1
      // Whoever falls behind catches up. Otherwise a fast ship and a slow drone
      // would circle each other forever.
      const step = Math.min(gap, Math.max(way.speed, range(d) > 7 || gap > 2.5 ? 2.1 : 0) * dt)
      d.x += (dx / gap) * step
      d.y += (dy / gap) * step
      d.h += (0.5 + 0.28 * Math.sin(clock * 0.6 + i) - d.h) * Math.min(1, dt)
      if (d.kind === 'veil' || !way.blow || range(d) > 8) continue
      d.cool -= dt
      if (d.cool > 0) continue
      // More than three get in each other's way and fire less often.
      d.cool = (3.9 + 2.2 * random()) * haste() * way.pace * Math.max(1, drones().length / 3)
      state.shots.push({ from: { x: d.x, y: d.y, h: d.h }, t: 0, span: range(d) / 4.2, blow: way.blow })
      emit('bolt', { contact: { ...d } })
    }
  }
  function pulse(dt) {
    const every = quirk('pulse', 0)
    if (!every || state.stage !== 'combat' || (beat += dt) < every) return
    beat = 0
    if (state.shieldsUp) state.shield = Math.max(0, state.shield - 12)
    for (const d of drones()) {
      if (d.kind === 'drone') d.cool += 2.5
      else if (d.kind === 'veil') {
        d.lance = 0
        d.wait = Math.max(d.wait, 2.5)
      }
    }
    emit('pulse')
  }
  const agile = () => state.stage === 'combat' && !state.evade && !state.rest && !held() && state.power.engines > 0
  // The bow swings out and back, so the target ends up where it was.
  function dodge() {
    if (!agile()) return false
    fight.dodges++
    state.evade = evasion.span
    state.side = state.turn ? Math.sign(state.turn) : -state.side
    emit('evade')
    return true
  }
  const swing = () => Math.sin((Math.PI * state.evade) / evasion.span) ** 2
  function weave(dt) {
    if (state.evade) {
      const from = swing()
      state.evade = Math.max(0, state.evade - dt)
      state.yaw = wrap(state.yaw + state.side * 0.2 * (swing() - from))
      if (!state.evade) state.rest = evasion.rest
    } else if (state.rest) {
      state.rest = Math.max(0, state.rest - dt * boost('engines'))
      if (!state.rest && state.stage === 'combat') emit('nimble')
    }
  }
  function flyShots(dt) {
    for (const shot of state.shots) {
      shot.t += dt / shot.span
      if (shot.t < 1 || state.stage === 'lost') continue
      shot.done = true
      // A moving ship is harder to hit, which gives the helm a job in a fight.
      if (state.evade) emit('evaded')
      else if (random() > quirk('cover', 0) + 0.15 + 0.45 * Math.min(1.2, state.speed / maxSpeed)) hurt(shot.blow, shot.from)
      else emit('miss')
    }
    state.shots = state.shots.filter((s) => !s.done)
  }
  // Moves the line of the scanner. True when the key was let go in the field.
  function focus(dt, c) {
    if (c?.id !== probe) {
      probe = c?.id ?? null
      since = state.sweep = 0
      base = 0.6
    }
    if (!c) return false
    const { pass, half, drift = 0, shake = 0 } = reading(c)
    state.width = half
    state.field = base + drift * Math.sin(clock * 1.7) + shake * Math.sin(clock * 23) * Math.sin(clock * 7)
    if (state.scanning) {
      since += dt
      // There and back again, for as long as the key is held.
      const way = (since / pass) % 2
      state.sweep = way > 1 ? 2 - way : way
      return false
    }
    const hit = since > 0 && Math.abs(state.sweep - state.field) <= half
    // The next field sits somewhere else, but never right at the start.
    if (hit) base = 0.42 + 0.36 * ((clock * 3.7) % 1)
    since = state.sweep = 0
    return hit
  }
  function scan(dt, station) {
    // Crew at the scanner look at the buoy first, not at the debris.
    if (station !== 'science' && state.orders.scan && (state.stage === 'survey' || state.stage === 'observe')) state.selected = goal()?.id ?? null
    const c = target()
    if (state.stage === 'restore' || state.stage === 'trace') {
      state.carrier = 0.5 + 0.3 * Math.sin(clock * 0.55) + 0.1 * Math.sin(clock * 1.27)
      if (station !== 'science') return
      state.tune = clamp(state.tune + state.tuneInput * dt * 0.42, 0, 1)
      const locked = !state.shieldsUp && Math.abs(state.tune - state.carrier) < 0.1
      state.signal = clamp(state.signal + (locked ? dt / 7 : -dt / 24), 0, 1)
      if (state.signal < 1) return
      if (state.stage === 'trace') {
        state.checkpoint = 'combat'
        return brew()
      }
      state.checkpoint = 'return'
      stage('return')
      return
    }
    if (feeding(state.stage)) return feed(dt, station)
    if (state.stage === 'beam') return transport(dt)
    const manned = station === 'science'
    const clear = focus(dt, manned && c && c.scan < 1 ? c : null)
    if (!clear && (!(manned ? state.scanning : state.orders.scan) || !c || c.scan >= 1)) return
    if (clear) emit('clean')
    c.scan = Math.min(1, c.scan + (clear ? clearGain : ((manned ? dt : dt * 0.5 * (1 + 0.25 * state.refit.crew)) / (hostile(c) ? 2.2 : c.kind === 'echo' ? 3 : 4.5))) * (state.shieldsUp ? 0.6 : 1) * quirk('scan'))
    if (c.scan < 1) return
    if (c.kind === 'veil') {
      // Scanning in the open marks the weak point, scanning the trail exposes it.
      if (c.hidden) {
        c.hidden = false
        c.phase = 14
        c.wait = 3.5
        c.scan = 0
        emit('exposed')
        return
      }
    }
    if (c.kind === 'cache') {
      if (random() < 0.35) {
        state.contacts = state.contacts.filter((o) => o !== c)
        state.ambush = true
        return attack(2)
      }
      state.hull = Math.min(100, state.hull + 35)
      return settle('cache', 'parts')
    }
    if (c.kind === 'post' && state.stage === 'observe') {
      emit('scanned', { contact: c })
      state.checkpoint = 'combat'
      return stalk()
    }
    if (c.kind === 'echo' && !c.real) {
      state.contacts = state.contacts.filter((o) => o !== c)
      state.selected = state.contacts[0]?.id ?? null
      return emit('echo')
    }
    if (c.kind === 'echo') {
      c.kind = 'freighter'
      c.name = 'Marigold'
      state.contacts = [c]
      state.checkpoint = 'approach'
      stage('approach')
    }
    emit('scanned', { contact: c })
    if (c.kind === 'buoy' && state.stage === 'survey') {
      state.checkpoint = 'combat'
      attack(missions[1].waves[0])
    }
  }
  // Power flows better the longer it runs, and heats the line faster too.
  function feed(dt, station) {
    state.jam = Math.max(0, state.jam - dt)
    const on = station === 'engineering' && state.sending && !state.jam
    state.flow += ((on ? 1 : 0) - state.flow) * (1 - Math.exp((on ? -1.3 : -5) * dt))
    state.heat = clamp(state.heat + (on ? 0.1 + 0.32 * state.flow : -0.34) * dt, 0, 1)
    if (on) state.signal = Math.min(1, state.signal + (state.flow * dt) / 8)
    if (state.heat >= 1) {
      state.jam = 3.5
      state.flow = 0
      state.signal = Math.max(0, state.signal - 0.15)
      return emit('tripped')
    }
    if (state.signal < 1) return
    state.flow = 0
    if (state.stage === 'liner') {
      earn()
      return settle('liner', 'revived')
    }
    state.checkpoint = 'return'
    emit('restarted', { contact: { ...goal() } })
    state.contacts = []
    state.selected = null
    stage('return')
  }
  function steer(dt, station) {
    let turn = station === 'helm' ? state.turn : 0
    // Without a pilot the crew slowly brings the selected target to the bow.
    if (station !== 'helm' && (state.stage === 'combat' || state.stage === 'mines') && target())
      turn = clamp(angle(target()) * 2.4, -0.55, 0.55)
    if (station !== 'helm' && state.orders.approach && (state.stage === 'approach' || state.stage === 'pod') && goal()) {
      turn = clamp(angle(goal()) * 2.4, -0.55, 0.55)
      state.throttle = Math.abs(angle(goal())) < 0.35 ? 0.5 : 0
    }
    state.yawRate += (turn * maxTurn * boost('engines') * quirk('turn') - state.yawRate) * (1 - Math.exp(-3 * dt))
    state.yaw = wrap(state.yaw + state.yawRate * dt)
    let wanted = state.throttle * maxSpeed * boost('engines')
    if (held()) wanted = 0
    const buoy = goal()
    if (buoy) {
      const ahead = Math.cos(angle(buoy))
      if (ahead > 0 && range(buoy) < holdRange + state.speed * 0.9) wanted = 0
    }
    state.speed += (wanted - state.speed) * (1 - Math.exp(-1.6 * dt))
    if (state.speed < 0.004 && !wanted) state.speed = 0
    const go = polar(state.yaw, state.speed * dt)
    if (state.stage === 'tow') {
      const mark = state.contacts.find((c) => c.kind === 'marker')
      const post = goal()
      Object.assign(post, polar(wrap(state.yaw + Math.PI), 1.2))
      const pulling = state.power.engines >= 3 && state.throttle === 1 && Math.abs(angle(mark)) < 0.2
      state.signal = clamp(state.signal + (pulling ? dt / 14 : -dt / 40), 0, 1)
      // Every few seconds a tide throws the bow off its heading.
      if (state.signal > 0 && (beat += dt) > 5.5) {
        beat = 0
        state.yawRate += random() < 0.5 ? -0.85 : 0.85
        emit('tide')
      }
      if (state.signal < 1) return
      state.throttle = 0
      state.selected = post.id
      state.contacts = [post]
      state.checkpoint = 'return'
      return stage('return')
    }
    for (const c of state.contacts) {
      c.x -= go.x
      c.y -= go.y
    }
    if (state.stage === 'escape' && range(state.contacts[0]) >= blastRange) {
      emit('escaped', { contact: { ...state.contacts[0] } })
      state.contacts = []
      state.selected = null
      state.left = state.throttle = 0
      state.checkpoint = 'return'
      return stage('return')
    }
    if (state.stage === 'pod' && buoy && range(buoy) <= holdRange + 0.1) {
      earn()
      return settle('pod', 'rescued')
    }
    if (state.stage === 'approach' && buoy && range(buoy) <= holdRange + 0.1) {
      state.throttle = 0
      state.orders.approach = false
      if (state.mission === 3) {
        state.selected = buoy.id
        return evacuate()
      }
      state.checkpoint = state.mission === 2 ? 'power' : 'restore'
      state.selected = buoy.id
      stage(state.checkpoint)
    }
  }
  // The story waits as it is, down to the last contact. Practice borrows the
  // ship with its refits, but nothing that happens there counts.
  function keep() {
    if (paused) return
    paused = structuredClone(state)
    berth = system
  }
  function practice(kind) {
    if (state.replay || !Object.hasOwn(drills, kind) || !drills[kind].open(paused || state)) return false
    keep()
    Object.assign(state, {
      drill: kind, patrolling: true, missed: false, ambush: false, advice: null, favor: null, reward: null, call: null,
      contacts: [], shots: [], selected: null, scanning: false, sending: false, orders: { attack: false, scan: false, approach: false },
      power: { engines: 2, shields: 2, weapons: 2 }, hull: 100, shield: 100, shieldsUp: true, charge: 1,
      evade: 0, rest: 0, left: 0, signal: 0, heat: 0, flow: 0, jam: 0, beaming: 0, yaw: 0, yawRate: 0, speed: 0, throttle: 0, turn: 0,
    })
    // Leave the old scene first, so that a second try starts a new fight.
    state.stage = 'drilled'
    if (kind === 'veil') stalk()
    else if (kind === 'foundry') brew()
    else if (kind === 'mines') {
      lay()
      stage('mines')
    } else attack(kind === 'gunner' ? 1 : 2, { drones: [], dart: ['dart', 'dart'] }[kind] || [kind])
    return true
  }
  // Fly a mission again from Sol, for a better time. Everybody starts with the
  // plain ship, so that times can be compared.
  function replay(mission) {
    if (state.drill || !missions[mission]) return false
    keep()
    Object.assign(state, fresh(), { mission, checkpoint: missions[mission].first, replay: true })
    system = HOME
    populate(HOME)
    state.stage = 'complete'
    stage('depart')
    return true
  }
  function dismiss() {
    if (!paused) return false
    system = berth
    // The difficulty may have been changed in the meantime.
    Object.assign(state, paused, { level: state.level })
    paused = null
    fight = tally()
    events = []
    emit('dismissed')
    return true
  }
  function update(dt, ship) {
    if (ship.running) {
      if (state.drill && dismiss()) state.yaw = 0
      state.scanning = false
      state.shots = []
      state.turn = state.throttle = state.speed = state.yawRate = 0
      return
    }
    if (ship.system !== system) {
      system = ship.system
      arrive(system)
    }
    if (state.stage === 'lost') return
    // Fixed steps keep a slow frame from skipping over a hit or the brake.
    for (let left = Math.min(dt, 0.25); left > 1e-6; left -= 0.05) {
      const h = Math.min(left, 0.05)
      clock += h
      lastHit += h
      if (state.stage !== 'complete' && state.stage !== 'patrol') state.time += h
      watch(h)
      steer(h, ship.station)
      weave(h)
      wait(h)
      scan(h, ship.station)
      crewFire(h, ship.station)
      repair(h, ship.station)
      flyDrones(h)
      assistant(h)
      flyShots(h)
      pulse(h)
      if (state.stage === 'lost') return
      if (state.charge < 1) {
        state.charge = Math.min(1, state.charge + (h / recharge) * boost('weapons') * (state.shieldsUp ? 0.8 : 1) * quirk('charge') * (held() ? 0.6 : 1))
        if (state.charge === 1) emit('charged')
      }
      if (lastHit > quirk('calm', 5)) state.shield = Math.min(100, state.shield + 4 * boost('shields') * quirk('mend') * h)
      if (state.stage === 'power' && state.power.shields >= 4 && state.shieldsUp) {
        state.checkpoint = 'combat'
        attack(missions[2].waves[0])
      }
    }
  }
  // Whoever fights on without a scan gets help from Science after a while. On
  // patrol one opponent follows another, the guardian first.
  function assist() {
    if (state.drill || state.level === 'hard') return
    if (!state.patrolling && state.mission !== 4) return
    if (fight.time < (fight.help || (state.patrolling ? 16 : Math.max(15, 45 - 15 * state.defeats)))) return
    const unknown = drones().filter((d) => d.scan < 1 && (state.patrolling || d.kind === 'foundry') && d.kind !== 'slag' && !d.hidden)
    const c = unknown.find((d) => d.kind === 'foundry') || unknown.find((d) => d.role === 'guardian') || unknown.find((d) => d.id === state.selected) || unknown[0]
    if (!c) return
    fight.help = fight.time + 10
    c.scan = 1
    emit(c.kind === 'foundry' ? 'assisted' : 'marked', { contact: c })
  }
  function watch(dt) {
    fight.time += dt
    assist()
    fight.way += state.speed * dt
    if (!state.shieldsUp) fight.bare += dt
    if (!state.scanning && solution() === 'Ready') fight.ready += dt
    if (held() && state.power.engines < 4) fight.gripped += dt
  }
  function crewFire(dt, station) {
    if (station === 'tactical' || !state.orders.attack || (state.stage !== 'combat' && state.stage !== 'mines')) return
    if (state.stage === 'mines') state.selected = nearest()
    // They leave the Foundry alone until its hatch opens.
    const pick = target()
    let urgent = drones().find((d) => d.loot || d.kind === 'slag') || drones().find((d) => d.role === 'guardian')
    // At the scanner the player picks the target, and the crew goes along.
    if (station === 'science' && pick && hostile(pick)) urgent = pick
    if (urgent) state.selected = urgent.id
    else if (!pick || !hostile(pick) || pick.open === false || drones().some((d) => d.open && d !== pick))
      state.selected = (drones().find((d) => d.open) || drones().find((d) => d.kind !== 'foundry') || drones()[0])?.id ?? null
    // They take a moment longer over each shot than a player would.
    aim = solution() === 'Ready' ? aim + dt : 0
    if (aim < 1.4 / (1 + 0.25 * state.refit.crew)) return
    aim = 0
    fire()
  }
  // How close an opponent is to its next attack, from 0 to 1. The gunner takes
  // longer to aim, and a hit in that time makes it start again.
  function aiming(c) {
    if (state.stage !== 'combat' && state.stage !== 'mines') return 0
    if (c.kind === 'veil') return c.hidden ? 0 : c.lance
    if (c.kind === 'slag' || c.kind === 'mine') return clamp((3.2 - range(c)) / 2.4, 0, 1)
    const way = roles[c.role] || plain
    if (c.kind !== 'drone' || c.thief || !way.blow || range(c) > 8) return 0
    return clamp(1 - c.cool / (way.aim || 1.3), 0, 1)
  }
  // While a guardian flies, its shield covers all the others.
  const guarded = (c) => c.kind === 'drone' && c.role !== 'guardian' && state.contacts.some((o) => o.role === 'guardian')
  function solution() {
    const c = target()
    if (!c || !hostile(c)) return 'No target'
    if (c.hidden) return 'Out of sight'
    if (range(c) > phaserRange) return 'Out of range'
    if (Math.abs(angle(c)) > arc) return angle(c) > 0 ? 'Turn right' : 'Turn left'
    if (c.open === false) return 'Hatch closed'
    return state.charge < 1 ? 'Charging' : 'Ready'
  }
  function fire() {
    if (solution() !== 'Ready') return false
    const c = target()
    state.charge = 0
    // A scanned drone gives up its weak point and falls in two hits.
    const cover = guarded(c)
    fight.shots++
    if (c.scan < 1) fight.blind++
    if (cover) fight.softened++
    c.hp -= (c.scan >= 1 ? 30 : 15) * (cover ? 0.5 : 1) * (1 + 0.15 * state.refit.phasers) * quirk('damage')
    const destroyed = c.hp <= 0
    if (c.lance > 0) {
      c.lance = 0
      c.wait = 1
      emit('broken')
    } else if (c.role === 'gunner' && aiming(c) > 0) {
      c.cool = 3.5
      if (c.hp > 0) emit('spoiled')
    }
    emit('phaser', { contact: { ...c }, destroyed })
    if (!destroyed) {
      if (cover) emit('deflected', { contact: { ...c } })
      if (c.kind === 'foundry') provoke(c)
      return true
    }
    state.contacts = state.contacts.filter((o) => o !== c)
    if (c.kind === 'mine') chain(c)
    else if (c.kind !== 'slag') state.cleared++
    // The splinters drive the drones off for a while.
    else for (const d of drones()) if (d.kind === 'drone') d.cool = Math.max(d.cool, 0) + 3
    if (c.loot) {
      state.cargo++
      emit('recovered')
    }
    if (c.kind === 'foundry') {
      emit('collapse', { contacts: drones().map((d) => ({ ...d })) })
      if (!state.patrolling) {
        overload(c)
        return true
      }
      state.contacts = []
    }
    regroup()
    return true
  }
  // After an opponent is gone: the next one, the next group, or the next task.
  function regroup() {
    const left = drones()
    if (!left.some((d) => d.id === state.selected)) state.selected = left[0]?.id ?? null
    if (left.length) return
    if (state.stage === 'mines') {
      if (!leaks) earn()
      return settle('mine', leaks ? 'grazed' : 'swept')
    }
    const next = state.patrolling ? 0 : missions[state.mission].waves[++state.assault]
    if (next) {
      // The lull before the second group is long enough to recover a little.
      state.shield = Math.min(100, state.shield + 50)
      attack(next)
      if (state.mission === 2) steal()
      return
    }
    // Shots still on their way miss. A won fight stays won.
    state.shots = []
    emit('clear')
    if (state.favor === 'ally' && state.patrolling) {
      const contact = state.contacts.find((c) => c.kind === 'ally')
      state.contacts = state.contacts.filter((c) => c !== contact)
      state.favor = null
      emit('parted', contact ? { contact: { ...contact } } : {})
    }
    if (state.drill) {
      stage('drilled')
    } else if (state.patrolling) {
      const again = state.ambush
      state.ambush = false
      if (state.reward) {
        earn()
        emit(state.reward)
        state.reward = null
      }
      if (!again) {
        state.wave++
        state.streak++
        if (system !== HOME && !state.secured.includes(system)) state.secured.push(system)
        emit('held', { streak: state.streak })
        earn()
        if (random() < 0.7) {
          const next = [...surprises, ...(state.rounds ? lateSurprises : [])].filter((kind) => kind !== state.met)
          surprise(next[Math.floor(random() * next.length)])
          return
        }
      }
      stage('patrol')
    } else {
      state.checkpoint = state.mission === 2 ? 'transfer' : 'approach'
      state.selected = goal()?.id ?? null
      state.signal = 0
      stage(state.checkpoint)
    }
  }
  return {
    state,
    range,
    angle,
    target,
    solution,
    aiming,
    guarded,
    answer,
    affordable,
    fire,
    energize,
    dodge,
    agile,
    // How far the ship leans, from -1 to 1.
    lean: () => state.side * swing(),
    update,
    drain() {
      const out = events
      events = []
      return out
    },
    select(step, armed) {
      const list = armed ? drones() : state.contacts
      if (!list.length) return
      const i = list.findIndex((c) => c.id === state.selected)
      state.selected = list[(i + step + list.length) % list.length].id
    },
    choose(id) {
      if (find(id)) state.selected = id
    },
    shields() {
      state.shieldsUp = !state.shieldsUp
      emit(state.shieldsUp ? 'raised' : 'lowered')
    },
    order(id) {
      state.orders[id] = !state.orders[id]
      if (id === 'approach' && !state.orders.approach) state.throttle = 0
      emit('order', { id, on: state.orders[id] })
    },
    throttle(step) {
      state.throttle = clamp(Math.round((state.throttle + step) * 4) / 4, 0, 1)
    },
    practice,
    replay,
    dismiss,
    get system() {
      return system
    },
    retry() {
      if (state.drill) return practice(state.drill)
      if (state.stage !== 'lost') return
      state.hull = state.shield = 100
      state.charge = 1
      state.shieldsUp = true
      populate(system)
    },
    surprise,
    install(id) {
      if (!state.owed || !(state.refit[id] < 3)) return false
      state.refit[id]++
      state.owed--
      if (Object.values(state.refit).every((n) => n >= 3)) state.owed = 0
      emit('refit', { id })
      return true
    },
    // Replace the relay under the light. A slip costs a moment.
    mend() {
      const d = state.damage
      if (!d || d.stall) return false
      if (!d.row[d.at]) {
        replace(d.at)
        return true
      }
      d.stall = relays.stall
      emit('sparked')
      return false
    },
    // Move a unit of power, borrowing from the best supplied other system.
    setPower(id, step) {
      const { power } = state
      const want = power[id] + step
      if (want < 0 || want > 4) return false
      if (step > 0 && power.engines + power.shields + power.weapons >= 6) {
        const others = Object.keys(power).filter((k) => k !== id)
        power[others.sort((a, b) => power[b] - power[a])[0]]--
      }
      power[id] = want
      emit('power')
      return true
    },
    next() {
      if (state.stage !== 'complete' || state.replay) return
      state.time = state.defeats = 0
      // Every mission starts with an even reactor and no standing orders.
      state.power = { engines: 2, shields: 2, weapons: 2 }
      state.orders = { attack: false, scan: false, approach: false }
      if (state.mission < 4) {
        state.mission++
        state.checkpoint = missions[state.mission].first
        return stage('depart')
      }
      state.patrolling = true
      state.cleared = 0
      stage('patrol')
    },
    // Everything a later visit needs to go on from the last step.
    progress() {
      const story = paused || state
      const { secured, rounds, favor, wave, streak, cleared, refit, owed, tale, power, cargo, hull, time, defeats } = story
      const ship = { secured: [...secured], rounds, favor, wave, streak, cleared, refit, owed, tale }
      // A finished mission is over, even if the next one was never opened.
      if (story.stage === 'complete') return { ...ship, mission: Math.min(4, story.mission + 1), patrolling: story.mission === 4 }
      if (story.patrolling) return { ...ship, mission: story.mission, patrolling: true }
      return { ...ship, mission: story.mission, patrolling: false, checkpoint: story.checkpoint, there: story.stage !== 'depart', power: { ...power }, cargo, hull, time, defeats }
    },
    // Pick the story up where progress() left it. Returns the system the ship
    // waits in. Saves from before there were steps begin their mission at Sol.
    resume({ secured, rounds, favor, mission, patrolling, wave = 0, streak = 0, cleared = 0, refit, owed = 0, tale, checkpoint, there, power, cargo, hull, time, defeats }) {
      const whole = (n, most) => clamp(Math.floor(Number(n)) || 0, 0, most)
      const told = Object.entries(tale?.times || {}).filter(([id, s]) => missions[id] && s > 0)
      state.tale = { times: Object.fromEntries(told), cargo: Number.isInteger(tale?.cargo) ? whole(tale.cargo, 3) : null, defeats: whole(tale?.defeats, 999) }
      // Refits and progress on patrol stay with the ship.
      state.secured = [...new Set(Array.isArray(secured) ? secured : [])].filter((id) => Object.hasOwn(quirks, id))
      state.rounds = whole(rounds, 999)
      Object.assign(state, { favor: favors[favor] ? favor : null, wave, streak, cleared, owed, refit: { ...state.refit, ...refit } })
      // A patrol saved before a later mission existed plays that one first.
      if (patrolling && mission < 4) mission++
      else if (patrolling) {
        Object.assign(state, { mission: 4, patrolling: true })
        stage('patrol')
      }
      if (!state.patrolling && missions[mission]) {
        state.mission = mission
        state.checkpoint = missions[mission].first
      }
      events = []
      const plan = missions[mission]
      if (state.patrolling || !plan?.steps.includes(checkpoint)) return HOME
      state.checkpoint = checkpoint
      state.time = Math.max(0, Number(time) || 0)
      state.defeats = whole(defeats, 99)
      state.cargo = cargo === undefined ? 3 : whole(cargo, 3)
      const units = Object.fromEntries(Object.keys(state.power).map((id) => [id, whole(power?.[id], 4)]))
      if (units.engines + units.shields + units.weapons === 6) state.power = units
      // Damage stays, except that every fight starts with a sound ship.
      if (there && checkpoint !== 'combat') state.hull = whole(hull, 100) || 100
      // Nobody should walk into a fight with the shields down.
      state.shieldsUp = checkpoint === 'combat'
      return there ? plan.site : HOME
    },
    // Practice fights the ship can already choose from.
    drills: () => Object.keys(drills).filter((kind) => drills[kind].open(paused || state)),
    reset() {
      paused = null
      Object.assign(state, fresh())
      system = HOME
      populate(HOME)
      state.stage = 'depart'
      events = []
    },
  }
}
