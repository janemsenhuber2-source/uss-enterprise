// Larger text for everybody who wants it. The whole interface grows, so all
// panels keep their proportions. To the panels that is the same as a smaller
// screen, so they never grow past the smallest one that has a layout.
export const sizes = { normal: 1, large: 1.15, huge: 1.3 }
export function fit(wanted, width, height, touch = false) {
  // Without a touch screen the buttons also carry the names of their keys.
  const least = touch ? [[320, 568], [667, 375]] : [[375, 667], [720, 480]]
  const room = Math.max(...least.map(([w, h]) => Math.min(width / w, height / h)))
  return Math.max(1, Math.min(wanted, room))
}
// The breakpoints of the page have to grow along. This finds them all once.
function breakpoints(rules, found = []) {
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule && /\d+px/.test(rule.media.mediaText)) found.push({ media: rule.media, text: rule.media.mediaText })
    if (rule.cssRules) breakpoints(rule.cssRules, found)
  }
  return found
}

export function createTextSize(el, say, changed) {
  const group = el('div', { id: 'textSize', class: 'steps', role: 'group', 'aria-label': say('Text size') }, el('span', { text: say('Text size') }))
  const opening = document.getElementById('opening')
  let size = 'normal',
    zoom = 1,
    queries = null
  function apply() {
    // The title follows the width of the window by itself.
    const next = opening.hidden ? fit(sizes[size], innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches) : 1
    if (next === zoom) return
    zoom = next
    queries ||= [...document.styleSheets].flatMap((sheet) => breakpoints(sheet.cssRules))
    for (const { media, text } of queries) media.mediaText = text.replace(/([\d.]+)px/g, (_, px) => (px * zoom).toFixed(2) + 'px')
    document.documentElement.style.setProperty('--zoom', zoom.toFixed(4))
    changed(zoom)
  }
  const steps = Object.entries({ normal: 'Normal', large: 'Large', huge: 'Very large' }).map(([id, label]) => {
    const b = el('button', { type: 'button', text: say(label), onclick: () => choose(id) })
    group.append(b)
    return { id, b }
  })
  function choose(id, keep = true) {
    size = Object.hasOwn(sizes, id) ? id : 'normal'
    for (const s of steps) s.b.setAttribute('aria-pressed', String(s.id === size))
    apply()
    if (!keep) return
    try {
      localStorage.setItem('first-light.text', size)
    } catch {
      // Without storage the choice lasts for this visit.
    }
  }
  let kept = null
  try {
    kept = localStorage.getItem('first-light.text')
  } catch {
    // Start with the normal size.
  }
  choose(kept, false)
  addEventListener('resize', apply)
  new MutationObserver(apply).observe(opening, { attributes: true, attributeFilter: ['hidden'] })
  return group
}
