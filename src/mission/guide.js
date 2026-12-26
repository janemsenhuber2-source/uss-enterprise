// Decides what a new player should do next in the first mission. Like the
// rules it knows nothing about the page: `at` names a control, and
// src/mission/stations.js finds it and points to it.
const steps = {
  go: { at: 'place', text: 'This button always takes you to the right seat.' },
  onward: {
    science: { at: 'place', text: 'Next, Science is needed.' },
    helm: { at: 'place', text: 'Next, the Helm is needed.' },
  },
  battle: { at: 'place', text: 'Drones! Take the tactical station.' },
  plot: { at: 'asterion', text: 'Choose Asterion as your destination.' },
  home: { at: 'sol', text: 'The job is done. Choose Sol to fly home.' },
  engage: { at: 'engage', text: 'The course is set. Start the warp.' },
  buoy: { at: 'buoy', text: 'Select Kestrel 9 first.' },
  scan: { at: 'scan', text: 'Hold this to scan. Let go while the white line is in the marked field to finish sooner.' },
  shields: { at: 'shields', text: 'Raise the shields before the first hit.' },
  wait: { at: 'fire', text: 'The phasers are charging. The crew turns the ship to your target.' },
  fire: { at: 'fire', text: 'The target is in your sights. Fire!' },
  swap: { at: 'swap', text: 'From the Helm you can dodge their shots. Switch over.' },
  ready: { at: 'evade', text: 'Wait until the console warns you. Then dodge with this.' },
  evade: { at: 'evade', text: 'Now! For a moment everything misses the ship.' },
  back: { at: 'swap', text: 'Well flown! Go back to Tactical and fire.' },
  left: { at: 'left', text: 'Hold this until the buoy lies straight ahead.' },
  right: { at: 'right', text: 'Hold this until the buoy lies straight ahead.' },
  thrust: { at: 'faster', text: 'Give thrust. The ship brakes by itself.' },
  lower: { at: 'shields', text: 'The signal cannot pass the shields. Lower them.' },
  tune: { at: 'tuner', text: 'Hold lower or higher to keep the white line in the marked field.' },
}
export const guideTexts = Object.values(steps).flatMap((s) => (s.text ? s : Object.values(s))).map((s) => s.text)

// How many shots are explained before the player is left to fight alone.
const lessons = 2
// Whoever keeps firing has read the offer to dodge and does not want it. Then
// it stops covering the window.
const offers = 2
// here is the station or 'captain', off is the angle to the buoy.
export function advise({ stage, mission, patrolling, shieldsUp, throttle, contacts, selected }, { here, destination, solution, off, shots, dodges, threat, running }) {
  if (mission !== 1 || patrolling || running) return null
  const seat = { depart: 'captain', survey: 'science', combat: 'tactical', approach: 'helm', restore: 'science', return: 'captain' }[stage]
  if (!seat) return null
  // One maneuver is practiced, then the player is free to fight.
  if (stage === 'combat' && here === 'helm' && shots >= lessons && dodges < 2)
    return dodges ? steps.back : threat ? steps.evade : steps.ready
  if (here !== seat) {
    if (stage === 'combat') return shots < lessons ? steps.battle : null
    // The button is explained on the way to the chair. Later only the next
    // seat is news.
    return stage === 'return' ? null : steps.onward[seat] || steps.go
  }
  if (stage === 'depart') return destination === 1 ? steps.engage : steps.plot
  if (stage === 'return') return destination === 0 ? steps.engage : steps.home
  if (stage === 'survey') return contacts.find((c) => c.id === selected)?.kind === 'buoy' ? steps.scan : steps.buoy
  if (stage === 'combat') {
    if (!shieldsUp) return steps.shields
    if (shots >= lessons) return dodges || shots >= lessons + offers ? null : steps.swap
    return solution === 'Ready' ? steps.fire : steps.wait
  }
  if (stage === 'restore') return shieldsUp ? steps.lower : steps.tune
  if (Math.abs(off) > 0.14) return off < 0 ? steps.left : steps.right
  return throttle < 0.5 ? steps.thrust : null
}
