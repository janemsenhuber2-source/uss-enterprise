// Looks back at a lost fight and names the one thing that would have helped
// most. The rules fill in the tally while the fight goes on.
export const tally = () => ({
  time: 0,
  // Seconds without shields, with a target in the sights that nobody shot or
  // scanned, and in the crane's grip.
  bare: 0,
  ready: 0,
  gripped: 0,
  // Distance flown, and hits by the lance of a Veil and by slag.
  way: 0,
  lances: 0,
  slag: 0,
  // Shots fired, how many without a scan, and how many a guardian softened.
  shots: 0,
  blind: 0,
  // Evasive maneuvers flown.
  dodges: 0,
  softened: 0,
  // Seconds with a damaged system, the last one hit, and until when the next
  // hit does no such damage.
  harm: 0,
  harmed: null,
  spared: 12,
})
// In the order in which they matter. The first that applies is told.
const lessons = {
  blast: {
    text: 'Next time turn away from the Foundry first, then give full thrust with the engines at power 4.',
    when: (_, { stage }) => stage === 'escape',
  },
  shields: {
    text: 'The shields were down for a long time. Raise them as soon as opponents appear.',
    when: (t) => t.bare > 0.3 * t.time,
  },
  crane: {
    text: 'The crane held on for too long. Set the engines to power 4 as soon as it grabs the ship.',
    when: (t) => t.gripped > 7,
  },
  lance: {
    text: 'The lance did the damage. Hit the Veil while it charges, and the attack breaks off.',
    when: (t) => t.lances >= 2,
  },
  fire: {
    text: 'The phasers often stood ready without a shot. Fire from Tactical, or order the crew to attack.',
    when: (t) => t.ready > 0.4 * t.time,
  },
  guardian: {
    text: 'The guardian halved many of your hits. Shoot it down first.',
    when: (t) => t.softened >= 2,
  },
  slag: {
    text: 'The slag did the damage. Shoot the bombs down on their way, or dodge them with thrust.',
    when: (t) => t.slag >= 2,
  },
  scan: {
    text: 'Scan your opponents first. After that every hit counts double.',
    when: (t) => t.shots > 1 && t.blind > 0.5 * t.shots,
  },
  repair: {
    text: 'A damaged system held you back. Repair it yourself in Engineering, that is much faster.',
    when: (t) => t.harm > 0.4 * t.time,
  },
  move: {
    text: 'Keep the ship moving. At full thrust far fewer shots hit it.',
    when: (t) => t.way < 0.3 * t.time,
  },
  power: {
    text: 'The shields had too little power. Give them at least 2 in Engineering.',
    when: (_, { power }) => power.shields < 2,
  },
  dodge: {
    text: 'Dodge from the Helm. When the console warns you, evade, and the shots miss.',
    when: (t) => !t.dodges,
  },
  level: {
    text: 'If the fights are too hard, choose a lower difficulty in the pause menu.',
    when: (_, { level }) => level !== 'relaxed',
  },
}
export const adviceTexts = Object.fromEntries(Object.entries(lessons).map(([id, { text }]) => [id, text]))
// The same advice is not given twice in a row while there is another.
export function counsel(fight, state, last = null) {
  const fits = Object.keys(lessons).filter((id) => lessons[id].when(fight, state))
  return fits.find((id) => id !== last) ?? fits[0] ?? null
}
