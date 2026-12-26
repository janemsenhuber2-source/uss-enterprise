// What the crew and the ships outside say. The lines carry the story and
// never replace the mission card, so missing one costs nothing.
const story = {
  1: {
    survey: ['Science', 'Kestrel 9 has power, but it does not say a word.'],
    combat: ['Tactical', 'Three cutters. They came for the buoy, and now they want us.'],
    approach: ['Helm', 'The way is clear. That buoy looks small from here.'],
    restore: ['Science', 'The signal wanders. Follow it gently.'],
    return: ['Science', 'There it is. Nine months of readings, all intact.'],
  },
  2: {
    search: ['Marigold', 'Reactor is cold. Can anybody hear us?'],
    approach: ['Marigold', 'We see your lights. Please hurry, it is freezing in here.'],
    power: ['Marigold', 'All six of us are well. But something followed you in.'],
    combat: ['Engineering', 'The shields reach around both ships. It is a tight fit.'],
    transfer: ['Marigold', 'Quiet at last. Our reactor needs a push to start. Can you spare some power?'],
    return: ['Marigold', 'Reactor is up. We owe you a crate of oranges.'],
  },
  3: {
    observe: ['Halden Post', 'The engines quit an hour ago. Our screens show nothing at all.'],
    combat: ['Science', 'There is something out there. It bends the starlight.'],
    approach: ['Halden Post', 'Is it gone? Then quickly, please. We are still falling.'],
    beam: ['Halden Post', 'The air is almost gone. Get us out first, then save the station.'],
    tow: ['Engineering', 'The line is fast. Pull steadily and it will hold.'],
    return: ['Science', 'The orbit is stable. Eleven people are hugging in the transporter room.'],
  },
  4: {
    trace: ['Science', 'All the drones listen to one voice. Let us find out whose.'],
    combat: ['Tactical', 'That is not a ship. That is a factory.'],
    escape: ['Engineering', 'That core is going to blow. I would rather not be here.'],
    return: ['Helm', 'We are clear. Nobody look back. All right, look back.'],
  },
}
const patrol = {
  pod: ['Escape pod', 'Is somebody there? I have air for one more minute.'],
  cache: ['Science', 'Nobody seals a container that well for nothing.'],
  hail: ['Communications', 'Captain, somebody is calling us.'],
  visitor: ['Communications', 'A ship is calling us. Science can scan it, if you want to be sure.'],
  mines: ['Science', 'Old mines, and they are still awake. They stand close together.'],
  liner: ['Juniper', 'Two hundred passengers and one candle. Could you lend us a spark?'],
  storm: ['Science', 'We cannot go around it. So we go through it.'],
}
// How the crew greets a drone with a trade.
const trades = {
  guardian: ['Tactical', 'One of them shields the others. Take out the guardian first.'],
  gunner: ['Tactical', 'That one carries a cannon. Keep us moving when it fires.'],
  dart: ['Tactical', 'A fast one. It is quick, but its hull is thin.'],
}
const moments = {
  battered: ['Engineering', 'Everything is still attached. More or less.'],
  broken: ['Tactical', 'That spoiled its shot.'],
  stolen: ['Marigold', 'Hey! That is our cargo!'],
  recovered: ['Marigold', 'You got it back! We could kiss you.'],
  away: ['Marigold', 'It is gone. Better a container than one of us.'],
  tripped: ['Engineering', 'The line tripped. Shorter bursts, please.'],
  slipped: ['Science', 'The pattern slipped. Everybody is safe, we try again.'],
  tide: ['Helm', 'That thing is pulling at us. I need a steady hand.'],
  slag: ['Tactical', 'Now it is throwing its slag at us!'],
  grabbed: ['Engineering', 'Its crane has us. Give me everything on the engines!'],
  torn: ['Helm', 'We are free. That will leave a mark.'],
  vanish: ['Science', 'I lost it. Give me a moment with the scanner.'],
}
// How a call or a rescue ends. These lines are the outcome, so they do not
// wait for a gap.
const outcomes = {
  rescued: ['Escape pod', 'Thank you! Now show me your engine room. I have ideas.'],
  swept: ['Tactical', 'All clear. Science wants the detonators. I want a coffee.'],
  grazed: ['Engineering', 'That rattled every plate I own.'],
  outrun: ['Helm', 'They lost us. I am not going back to check.'],
  revived: ['Juniper', 'Lights! Listen to them cheer. Our chief engineer is coming over with a gift.'],
  evacuated: ['Juniper', 'A tender is taking everybody off. Thank you for trying.'],
  dealt: ['Trader Osprey', 'A pleasure. Mind the coupling, it is older than I am.'],
  topped: ['Trader Osprey', 'And to you. Here, take some charge for the road.'],
  hidden: ['Ore hauler Tern', 'Engines off, lights off. We will try it. Thank you.'],
  grateful: ['Communications', 'They made it. They are sending us their best engineer.'],
  docked: ['Supply ship', 'Seventeen plates, please sign here. Safe flight, Enterprise.'],
  vouched: ['Supply ship', 'The word is lighthouse. We only had time for half the load.'],
  bluffed: ['Communications', 'They hung up. That was no supply ship.'],
  mapped: ['Halden Post', 'Sending it now. You will see them before they see you.'],
  mended: ['Halden Post', 'It is small, but it welds like a big one.'],
  sector: ['Sol', 'Six systems, and not one distress call tonight. Well done, Enterprise. Sleep a little.'],
  salvaged: ['Engineering', 'Those two had good parts. I can use them.'],
}
const ambush = ['Tactical', 'It was bait!'],
  weak = ['Engineering', 'The hull cannot take much more. Keep us moving.'],
  gone = ['Tactical', 'One down.']
export const lines = [...Object.values(story).flatMap(Object.values), ...Object.values(patrol), ...Object.values(trades), ...Object.values(moments), ...Object.values(outcomes), ambush, weak, gone]

const shown = 5.5,
  rest = 25
export function createRadio() {
  let clock = 0,
    until = 0,
    current = null,
    next = null,
    warned = false
  const last = new Map()
  // Small talk waits for a gap and is dropped if there is none.
  function chat(line) {
    if (current || next || clock - (last.get(line) ?? -rest) < rest) return
    next = { line, at: clock + 0.6 }
  }
  // The first trade in the group that has not been explained yet.
  function greet({ contacts }) {
    const found = Object.keys(trades).filter((role) => contacts.some((c) => c.role === role))
    return trades[found.find((role) => !last.has(trades[role])) ?? found[0]]
  }
  return {
    get line() {
      return current
    },
    hear(e, state) {
      if (e.type === 'stage') {
        // A new scene makes everything said about the old one stale.
        // Only the outcome of a call was said for the quiet that follows.
        current = null
        if (e.stage !== 'patrol' || !Object.values(outcomes).includes(next?.line)) next = null
        if (e.stage === 'combat') warned = false
        const line = state.patrolling ? (e.stage === 'combat' ? (state.ambush && !state.reward ? ambush : greet(state)) : patrol[e.stage === 'hail' && state.contacts.some((c) => c.kind === 'caller') ? 'visitor' : e.stage]) : story[state.mission]?.[e.stage]
        if (line) next = { line, at: clock + 1.4 }
      } else if (outcomes[e.type]) {
        current = null
        next = { line: outcomes[e.type], at: clock + 0.6 }
      } else if (moments[e.type]) chat(moments[e.type])
      else if (e.type === 'phaser' && e.destroyed && e.contact.kind !== 'slag' && state.stage === 'combat' && state.contacts.some((c) => c.kind === 'drone')) chat(gone)
      if ((e.type === 'hull' || e.type === 'shield' || e.type === 'struck') && state.hull <= 40 && state.hull > 0 && !warned) {
        warned = true
        current = null
        next = { line: weak, at: clock + 0.6 }
      }
    },
    // Returns true when a new line begins.
    tick(dt) {
      clock += dt
      if (current && clock >= until) current = null
      if (!next || clock < next.at) return false
      current = next.line
      next = null
      last.set(current, clock)
      until = clock + shown
      return true
    },
    reset() {
      current = next = null
      warned = false
      last.clear()
    },
  }
}
