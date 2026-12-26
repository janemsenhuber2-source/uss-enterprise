// Calls that may come in on patrol. Every one asks for a decision at
// Communications, and both answers are worth something. What an answer does
// is decided in encounter.js, by the name in `then`.
export const calls = {
  trader: {
    from: 'Trader Osprey',
    line: 'I have a tuned coupling that would suit your ship. I take spare hull plates for it.',
    answers: [
      { label: 'Trade', effect: 'Hull −20%, one refit', then: 'deal', costs: 20 },
      { label: 'Wish her a safe trip', effect: 'She tops up your shields', then: 'charge' },
    ],
  },
  distress: {
    from: 'Ore hauler Tern',
    line: 'Three drones are on us and we cannot outrun them. Is anybody close?',
    answers: [
      { label: 'We are coming', effect: 'Fight for them, earn a refit', then: 'rescue' },
      { label: 'Tell them how to hide', effect: 'No fight, no reward', then: 'hide' },
    ],
  },
  // The same offer comes from a friend or from a trap. The wording gives it
  // away, and so does a scan.
  supply: {
    from: 'Supply ship',
    line: 'Supply tender Linnet for Enterprise. Sol sent us with your spare plates, order seventeen.',
    answers: [
      { label: 'Lower shields and dock', effect: 'Hull +35%, if they are honest', then: 'dock' },
      { label: 'Ask for the code word', effect: 'Safe, hull +15% at best', then: 'doubt' },
    ],
  },
  trap: {
    from: 'Supply ship',
    line: 'Hello, big ship. We have parts for you, very good parts. Shields down please, quickly.',
    answers: [
      { label: 'Lower shields and dock', effect: 'Hull +35%, if they are honest', then: 'dock' },
      { label: 'Ask for the code word', effect: 'Safe, hull +15% at best', then: 'doubt' },
    ],
  },
  probe: {
    from: 'Halden Post',
    line: 'Our new telescope is watching your route. We can send readings or a repair drone, not both.',
    answers: [
      { label: 'Send the readings', effect: 'The next opponents arrive scanned', then: 'map' },
      { label: 'Send the repair drone', effect: 'Hull +25%', then: 'mend' },
    ],
  },
  signal: {
    from: 'Wrecked drone',
    line: 'It repeats one short code, over and over. Science says it calls the others home.',
    answers: [
      { label: 'Keep the code', effect: 'One drone less in the next group', then: 'code' },
      { label: 'Answer the call', effect: 'Two drones come, earn a refit', then: 'lure' },
    ],
  },
}
// Help that waits for the next fight.
export const favors = {
  map: 'The next opponents are already scanned.',
  code: 'The recall code will turn one drone away.',
}
