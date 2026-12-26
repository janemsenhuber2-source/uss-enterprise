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
  pod: ['Escape pod', 'Is somebody there? I have air for one more minute.', 'Hello? This pod was built for a shorter trip.', 'I can see your lights. Please be real.'],
  cache: ['Science', 'Nobody seals a container that well for nothing.', 'A container, all alone out here. I would like a closer look.', 'No name, no number. Somebody wanted it forgotten.'],
  hail: ['Communications', 'Captain, somebody is calling us.', 'We have a call. The line is clear.', 'Somebody is out there, and they want to talk.'],
  visitor: ['Communications', 'A ship is calling us. Science can scan it, if you want to be sure.', 'We have a visitor. They look friendly, but that proves little.'],
  mines: ['Science', 'Old mines, and they are still awake. They stand close together.', 'Another minefield. Somebody never cleaned up after themselves.'],
  liner: ['Juniper', 'Two hundred passengers and one candle. Could you lend us a spark?', 'It is us again. The new reactor turned out to be the old one.'],
  storm: ['Science', 'We cannot go around it. So we go through it.', 'Plasma ahead, from one edge of the screen to the other.', 'This will be bright. Shields first, please.'],
}
// How the crew greets a drone with a trade.
const trades = {
  guardian: ['Tactical', 'One of them shields the others. Take out the guardian first.', 'There is a guardian again. You know what to do.'],
  gunner: ['Tactical', 'That one carries a cannon. Keep us moving when it fires.', 'Gunner in the group. Please do not sit still.'],
  dart: ['Tactical', 'A fast one. It is quick, but its hull is thin.', 'Another fast one. One good hit and it is gone.'],
}
// Fights without a trade among the opponents.
const sights = {
  veil: ['Science', 'The stars are bending again. That is a Veil.', 'Something just blinked out there. It is a Veil.'],
  foundry: ['Tactical', 'Another Foundry. They must have built more than one.', 'I hoped we had seen the last of these.'],
  drone: ['Tactical', 'Drones ahead. They have seen us too.', 'The usual company. Shields would be nice.', 'I count them twice, just to be sure.'],
}
// Said when nothing has happened on patrol for a while.
const idle = [
  ['Helm', 'If nobody needs me, I am just looking out of the window.'],
  ['Science', 'I named a small comet after our galley. Do not tell anybody.'],
  ['Engineering', 'The reactor is humming in tune today. I like it when it does that.'],
  ['Communications', 'Halden Post is playing music on the open channel. It is not bad.'],
  ['Tactical', 'It is quiet. I cleaned the console twice.'],
  ['Science', 'From here, the light of Sol is older than some of our crew.'],
  ['Helm', 'She turns a little better to the left. I never told the yard.'],
  ['Engineering', 'The Marigold sent oranges. They are in the cooling locker, please ask first.'],
]
const moments = {
  battered: ['Engineering', 'Everything is still attached. More or less.', 'That will take me all night to fix.'],
  assisted: ['Science', 'I mapped its furnace from here. Every hit counts double now.'],
  marked: ['Science', 'I took a closer look at one of them. Hits on it count double now.', 'Another weak point for you. It is marked in your list.'],
  spoiled: ['Tactical', 'Its cannon has to aim all over again.', 'Good timing. That shot is gone.'],
  broken: ['Tactical', 'That spoiled its shot.', 'It did not like that at all.'],
  stolen: ['Marigold', 'Hey! That is our cargo!'],
  recovered: ['Marigold', 'You got it back! We could kiss you.'],
  away: ['Marigold', 'It is gone. Better a container than one of us.'],
  tripped: ['Engineering', 'The line tripped. Shorter bursts, please.'],
  slipped: ['Science', 'The pattern slipped. Everybody is safe, we try again.'],
  tide: ['Helm', 'That thing is pulling at us. I need a steady hand.'],
  slag: ['Tactical', 'Now it is throwing its slag at us!', 'More slag, straight at us!'],
  grabbed: ['Engineering', 'Its crane has us. Give me everything on the engines!'],
  damaged: ['Engineering', 'Burnt relays down here. We are on it, but a steady hand would help.', 'That one hit the relays. Give us half a minute, or come and help.'],
  repaired: ['Engineering', 'Good as new. Well, good as yesterday.', 'Everything is back. Please stop letting them shoot at it.'],
  torn: ['Helm', 'We are free. That will leave a mark.'],
  vanish: ['Science', 'I lost it. Give me a moment with the scanner.', 'Gone again. It cannot have gone far.', 'There is nothing on the scope. That worries me more.'],
}
// How a call or a rescue ends. These lines are the outcome, so they do not
// wait for a gap.
const outcomes = {
  rescued: ['Escape pod', 'Thank you! Now show me your engine room. I have ideas.', 'Solid ground! Well, almost. Who do I thank first?', 'You came. Let me repay you, I am good with tools.'],
  swept: ['Tactical', 'All clear. Science wants the detonators. I want a coffee.', 'That was the last one. My ears are still ringing.'],
  grazed: ['Engineering', 'That rattled every plate I own.', 'We got through. The cups did not.'],
  outrun: ['Helm', 'They lost us. I am not going back to check.'],
  revived: ['Juniper', 'Lights! Listen to them cheer. Our chief engineer is coming over with a gift.', 'Warm air at last. The whole lounge is waving at you.'],
  evacuated: ['Juniper', 'A tender is taking everybody off. Thank you for trying.'],
  dealt: ['Trader Osprey', 'A pleasure. Mind the coupling, it is older than I am.', 'A fair trade. I may even polish these plates.'],
  topped: ['Trader Osprey', 'And to you. Here, take some charge for the road.'],
  hidden: ['Ore hauler Tern', 'Engines off, lights off. We will try it. Thank you.'],
  grateful: ['Communications', 'They made it. They are sending us their best engineer.', 'The Tern is safe. The galley sends regards, and a pie.'],
  docked: ['Supply ship', 'Seventeen plates, please sign here. Safe flight, Enterprise.'],
  vouched: ['Supply ship', 'The word is lighthouse. We only had time for half the load.'],
  bluffed: ['Communications', 'They hung up. That was no supply ship.'],
  baited: ['Convoy Heron', 'It turned after you. Thank you, and good luck.'],
  detoured: ['Convoy Heron', 'The long way round, then. Take these plates, we packed too many.'],
  convoyed: ['Convoy Heron', 'We are through, all four of us. Our best fitter has something for you.'],
  pledged: ['Hospital ship Avocet', 'We never forget a patient, and we never forget a friend.'],
  guided: ['Hospital ship Avocet', 'Sol, at last. Here is a charge we can spare.'],
  healed: ['Hospital ship Avocet', 'You looked after us. Hold still, this will only take a moment.'],
  enlisted: ['Lone drone', 'New work accepted. This unit is glad. Is glad the right word?'],
  gifted: ['Lone drone', 'These plates are clean. This unit will look for a quiet place.'],
  parted: ['Lone drone', 'Work complete. This unit would like to see the stars now.'],
  mapped: ['Halden Post', 'Sending it now. You will see them before they see you.'],
  mended: ['Halden Post', 'It is small, but it welds like a big one.'],
  sector: ['Sol', 'Six systems, and not one distress call tonight. Well done, Enterprise. Sleep a little.', 'All six again. People here have started to leave their lights on for you.', 'The lanes are quiet, Enterprise. That is your doing.'],
  salvaged: ['Engineering', 'Those two had good parts. I can use them.'],
}
const ambush = ['Tactical', 'It was bait!', 'I knew it. Here they come!'],
  weak = ['Engineering', 'The hull cannot take much more. Keep us moving.', 'We are down to the last plates. No more hits, please.', 'I am holding this wall up with my shoulder. Hurry!'],
  gone = ['Tactical', 'One down.', 'Good hit. Next one.', 'That one will not be back.', 'Clean shot.']
// Every pair of speaker and line. An entry may hold several lines, which are
// used in turn.
export const lines = [...Object.values(story).flatMap(Object.values), ...Object.values(patrol), ...Object.values(trades), ...Object.values(sights), ...idle, ...Object.values(moments), ...Object.values(outcomes), ambush, weak, gone].flatMap(([who, ...said]) => said.map((line) => [who, line]))

const shown = 5.5,
  rest = 25,
  lull = 40
export function createRadio() {
  let clock = 0,
    until = 0,
    current = null,
    next = null,
    warned = false,
    since = 0,
    talks = 0
  const last = new Map(),
    turns = new Map()
  // Small talk waits for a gap and is dropped if there is none.
  function chat(line) {
    if (current || next || clock - (last.get(line) ?? -rest) < rest) return
    next = { line, at: clock + 0.6 }
  }
  function utter(entry) {
    const [who, ...said] = entry
    const turn = turns.get(entry) ?? 0
    turns.set(entry, turn + 1)
    return [who, said[turn % said.length]]
  }
  // The first trade in the group that has not been explained yet.
  function greet({ contacts }) {
    const found = Object.keys(trades).filter((role) => contacts.some((c) => c.role === role))
    if (!found.length) return sights[Object.keys(sights).find((kind) => contacts.some((c) => c.kind === kind))]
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
        since = 0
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
    // Returns true when a new line begins. On a quiet patrol somebody starts
    // to talk after a while.
    tick(dt, quiet = false) {
      clock += dt
      if (current && clock >= until) current = null
      // Nobody repeats a story. Once all are told, the bridge stays quiet.
      if (quiet && talks < idle.length && (since += dt) > lull + talks * 20) {
        since = 0
        chat(idle[talks++])
      }
      if (!next || clock < next.at) return false
      current = utter(next.line)
      last.set(next.line, clock)
      next = null
      until = clock + shown
      return true
    },
    reset() {
      current = next = null
      warned = false
      since = talks = 0
      last.clear()
      turns.clear()
    },
  }
}
