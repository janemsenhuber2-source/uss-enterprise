import { t as say } from '../language.js'

// The last page of the story: what the voyage came to, a word from everyone
// who was saved, and who built the bridge. It opens once after the fourth
// mission and stays in the logbook.
const people = 17
export const source = 'https://github.com/gameified-films/uss-enterprise'
export const original = 'https://uss-enterprise.mensajay.chatgpt.site/'

// Older saves did not count everything, so what is unknown is left out.
export function summary({ times, cargo, defeats }, beaten, clock) {
  const all = [1, 2, 3, 4].map((id) => times[id])
  return [
    ['People rescued', String(people)],
    cargo !== null && ['Containers saved', cargo + ' / 3'],
    ['Opponents beaten', String(beaten)],
    all.every(Boolean) && ['Mission time', clock(all.reduce((a, b) => a + b))],
    all.every(Boolean) && ['Second attempts', String(defeats)],
  ].filter(Boolean)
}
export function farewells({ cargo, defeats }) {
  return [
    ['Marigold', cargo === 2 ? 'One container short, but all six of us are home. The oranges are on us.' : 'All six of us are home, and so is the cargo. The oranges are on us.'],
    ['Halden Post', 'Eleven people will sleep well tonight. We will name the new orbit after you.'],
    ['Engineering', defeats ? 'She took some hard knocks out there. She still flies, and so do we.' : 'Not once did the hull give way. Please do not tell the yard how surprised I am.'],
  ]
}
export function createFinale(el, onPatrol) {
  const experience = document.getElementById('experience'),
    view = document.getElementById('view')
  const facts = el('dl'),
    words = el('div', { class: 'words' })
  const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', text })
  const patrol = el('button', { type: 'button', id: 'finalePatrol', onclick: () => { close(); onPatrol() } }, el('span', { text: say('Start patrol') })),
    stay = el('button', { type: 'button', id: 'finaleClose', onclick: () => close() }, el('span', { text: say('Stay on the bridge') }))
  const dialog = el('dialog', { id: 'finale', 'aria-labelledby': 'finaleTitle' },
    el('div', { class: 'pauseRegistry' }, 'NCC–1701', el('i'), 'DECK 01'),
    el('h2', { id: 'finaleTitle', text: say('The lanes are open again') }),
    el('p', { class: 'lead', text: say('No new drones will leave Vesper. Freighters fly without an escort, and Halden Post is listening to the stars.') }),
    facts,
    words,
    el('p', { class: 'source', text: say('Stations and missions were added in this version. An unofficial fan project.') }),
    // The credit stays in view with the buttons.
    el('footer', {}, el('div', { class: 'choices' }, patrol, stay),
      el('p', { class: 'source' }, say('Based on') + ' ', link(source, 'USS Enterprise by gameified-films'), ' · ', link(original, say('Play the original')))))
  document.body.append(dialog)
  let paused = false
  function open(tale, beaten, clock, fresh) {
    if (dialog.open) return
    facts.replaceChildren(...summary(tale, beaten, clock).map(([label, value]) => el('div', {}, el('dt', { text: say(label) }), el('dd', { text: value }))))
    words.replaceChildren(...farewells(tale).map(([who, line]) => el('p', {}, el('b', { text: say(who) }), el('span', { text: say(line) }))))
    patrol.hidden = !fresh
    stay.firstChild.textContent = say(fresh ? 'Stay on the bridge' : 'Back')
    // From the logbook the game is paused already and has to stay so.
    paused = experience.inert
    experience.inert = true
    dialog.showModal()
    dialog.scrollTop = 0
    ;(fresh ? patrol : stay).focus({ preventScroll: true })
  }
  function close() {
    if (!dialog.open) return
    dialog.close()
    experience.inert = paused
    if (!paused) view.focus({ preventScroll: true })
  }
  dialog.oncancel = (event) => {
    event.preventDefault()
    close()
  }
  return { open, close, get shown() { return dialog.open } }
}
