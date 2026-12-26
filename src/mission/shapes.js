import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Every ship outside is one merged geometry. Each part carries its color, how
// it glows (0 matte, 1 steady, 2 with the pulse of the scene), the size of its
// hull plates and how many of them have lit windows.
function part(geometry, color, place = () => {}, { glow = 0, plate = 0.5, windows = 0 } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  place(g)
  const c = new T.Color(color)
  const n = g.attributes.position.count
  const tint = new Float32Array(n * 4),
    hull = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    tint.set([c.r, c.g, c.b, glow], i * 4)
    hull.set([plate, windows], i * 2)
  }
  g.setAttribute('tint', new T.BufferAttribute(tint, 4))
  g.setAttribute('hull', new T.BufferAttribute(hull, 2))
  g.deleteAttribute('uv')
  return g
}
const lit = { glow: 1 },
  beacon = { glow: 2 }
const box = (w, h, d) => new T.BoxGeometry(w, h, d)
const tube = (top, bottom, length, sides = 28, open = false) => new T.CylinderGeometry(top, bottom, length, sides, 1, open)
const ball = (r) => new T.SphereGeometry(r, 18, 12)
const ring = (r, thick, sides = 40) => new T.TorusGeometry(r, thick, 8, sides)
const at = (x, y, z) => (g) => g.translate(x, y, z)
const ahead = Math.PI / 2
// Turned profiles, from [radius, height] pairs, standing along y.
const turned = (points, sides = 30) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), sides)
function seeded(n) {
  return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646
}
// A pipe that bends through the given points.
const pipe = (r, ...points) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), 14, r, 7)
// Hatches, tanks and housings bolted around a drum that lies along z.
function clad(list, seed, count, radius, from, to, colors, size = 0.3) {
  const random = seeded(seed)
  for (let i = 0; i < count; i++) {
    const turn = random() * Math.PI * 2,
      z = from + (to - from) * random(),
      w = size * (0.5 + random()),
      l = size * (0.6 + 1.5 * random()),
      h = size * (0.25 + 0.45 * random())
    const shape = random() < 0.3 ? tube(w * 0.4, w * 0.4, l, 10).rotateX(ahead) : box(w, h, l)
    list.push(part(shape, colors[i % colors.length], (g) => g.translate(0, radius + h * 0.3, z).rotateZ(turn), { plate: 0.2 }))
  }
}

// A lopsided salvage craft: a cargo drum, a cutting arm and one offset engine.
function drone(rust = '#7a3d24', bone = '#a39880', eye = '#ffa531') {
  const dark = '#26262b',
    list = []
  list.push(
    part(turned([[0.01, -1.55], [0.8, -1.5], [1.12, -1.1], [1.15, 0.9], [0.98, 1.18], [0.72, 1.24], [0.68, 1.05]]), rust, (g) => g.rotateX(ahead), { plate: 0.42 }),
    part(ring(1.17, 0.09), bone, at(0, 0, 0.42), { plate: 0.25 }),
    part(ring(1.17, 0.09), bone, at(0, 0, -0.75), { plate: 0.25 }),
    // The eye sits deep in its socket behind three guard bars.
    part(tube(0.72, 0.66, 0.36, 24, true), dark, (g) => g.rotateX(ahead).translate(0, 0, 1.08)),
    part(ball(0.52), eye, at(0, 0, 0.92), lit),
    part(tube(0.42, 0.42, 1.7), bone, (g) => g.rotateX(ahead).translate(-0.5, 1.1, -0.2), { plate: 0.3 }),
  )
  for (const turn of [0.2, 2.3, 4.4])
    list.push(part(box(0.09, 0.8, 0.1), dark, (g) => g.translate(0, 0.42, 1.34).rotateZ(turn)))
  // The arm: shoulder, two beams, a piston, and a pair of cutting jaws.
  list.push(
    part(ball(0.4), dark, at(1.15, 0.45, 0)),
    part(box(1.5, 0.3, 0.34), bone, (g) => g.rotateZ(0.5).translate(1.85, 0.85, 0), { plate: 0.24 }),
    part(tube(0.24, 0.24, 0.5, 16), dark, (g) => g.rotateX(ahead).translate(2.5, 1.2, 0)),
    part(box(0.26, 0.26, 1.7), bone, (g) => g.rotateX(0.18).translate(2.5, 1.05, 0.85), { plate: 0.24 }),
    part(tube(0.07, 0.07, 1.4, 8), '#c8ccd0', (g) => g.rotateZ(-1.0).translate(1.85, 1.2, 0.14)),
    part(new T.ConeGeometry(0.17, 1.1, 4), '#c8ccd0', (g) => g.rotateX(ahead - 0.14).translate(2.34, 0.92, 2.1)),
    part(new T.ConeGeometry(0.17, 0.9, 4), '#c8ccd0', (g) => g.rotateX(ahead + 0.2).translate(2.68, 0.82, 2)),
    part(ball(0.09), '#ff5a2a', at(2.5, 1.2, 1.72), lit),
  )
  // The engine hangs on an outrigger, balanced by nothing at all.
  list.push(
    part(box(1.5, 0.22, 0.42), dark, (g) => g.rotateZ(-0.36).translate(-1.6, 0.45, -0.3)),
    part(pipe(0.06, [-0.9, 0.7, 0.2], [-1.5, 1, 0.1], [-2.2, 1.1, -0.2]), '#b06a3a'),
    part(turned([[0.36, -1], [0.62, -0.8], [0.64, 0.25], [0.5, 0.7], [0.42, 0.72], [0.4, 0.5]], 24), rust, (g) => g.rotateX(ahead).translate(-2.45, 0.85, -0.4), { plate: 0.3 }),
    part(tube(0.4, 0.4, 0.06, 24), '#ff6d28', (g) => g.rotateX(ahead).translate(-2.45, 0.85, 0.16), lit),
    part(box(0.12, 1.5, 0.9), bone, (g) => g.rotateZ(0.2).translate(0.25, -1.7, -0.4), { plate: 0.3 }),
    part(box(0.5, 0.12, 1.1), rust, (g) => g.rotateZ(0.2).translate(0.4, -2.42, -0.4), { plate: 0.3 }),
  )
  clad(list, 11, 15, 1.12, -1, 0.75, [dark, bone, rust], 0.3)
  return list
}
// Three drones with a trade, bolted together from the same scrap.
// The dart is all engine: a thin wedge between two long burners.
function dart() {
  const rust = '#7a3d24',
    bone = '#a39880',
    dark = '#26262b',
    list = [
      part(new T.ConeGeometry(0.62, 3.6, 4), rust, (g) => g.rotateY(Math.PI / 4).scale(1.25, 1, 0.55).rotateX(ahead).translate(0, 0, 0.6), { plate: 0.34 }),
      part(box(0.9, 0.42, 1.2), dark, at(0, 0.06, -1.1), { plate: 0.24 }),
      part(ball(0.2), '#ffa531', at(0, 0.24, 1.1), lit),
      part(box(0.08, 0.9, 1), bone, (g) => g.rotateX(-0.35).translate(0, 0.62, -1.2), { plate: 0.26 }),
    ]
  for (const x of [-1, 1]) list.push(
    part(turned([[0.02, 1.5], [0.2, 1.36], [0.3, 0.9], [0.3, -0.9], [0.4, -1.2], [0.3, -1.2], [0.24, -0.9]], 20), bone, (g) => g.rotateX(ahead).translate(x * 1.15, -0.08, -0.5), { plate: 0.3 }),
    part(tube(0.25, 0.25, 0.05, 18), '#ffb25a', (g) => g.rotateX(ahead).translate(x * 1.15, -0.08, -1.5), lit),
    part(ball(0.13), '#ff6d28', at(x * 1.15, -0.08, 1.02), lit),
    part(box(1.2, 0.09, 0.8), rust, (g) => g.rotateZ(x * 0.16).translate(x * 0.62, -0.06, -0.5), { plate: 0.24 }),
    part(box(1.5, 0.06, 0.5), dark, (g) => g.rotateY(x * 0.5).rotateZ(x * -0.3).translate(x * 1.95, -0.3, -0.9), { plate: 0.2 }),
  )
  clad(list, 19, 7, 0.42, -1.5, -0.7, [dark, bone], 0.22)
  return list
}
// The guardian carries a ring of emitters, held off its hull by four spokes.
function guardian() {
  const rust = '#7a3d24',
    bone = '#a39880',
    steel = '#4d5a66',
    list = [
      part(turned([[0.02, -1], [0.7, -0.86], [0.96, -0.3], [0.96, 0.3], [0.7, 0.8], [0.3, 0.95]], 26), rust, (g) => g.rotateX(ahead), { plate: 0.36 }),
      part(ball(0.36), '#8fe6ff', at(0, 0, 0.86), lit),
      part(ring(0.5, 0.09, 28), bone, at(0, 0, 0.88), { plate: 0.2 }),
      part(ring(2.15, 0.17, 64), steel, () => {}, { plate: 0.3 }),
      part(ring(2.15, 0.05, 64), '#6fdcff', at(0, 0, 0.2), lit),
    ]
  for (let i = 0; i < 4; i++) list.push(part(box(0.2, 1.4, 0.26), bone, (g) => g.translate(0, 1.5, 0).rotateZ(i * ahead + 0.5), { plate: 0.22 }))
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4
    list.push(
      part(box(0.52, 0.5, 0.62), i % 3 ? steel : rust, (g) => g.translate(0, 2.2, 0).rotateZ(turn), { plate: 0.18 }),
      part(new T.ConeGeometry(0.12, 0.5, 8), '#aef0ff', (g) => g.rotateX(ahead).translate(0, 2.2, 0.55).rotateZ(turn), lit),
    )
  }
  clad(list, 23, 12, 0.92, -0.7, 0.4, [steel, bone, rust], 0.26)
  return list
}
// The gunner is a barrel with just enough ship around it to aim.
function gunner() {
  const rust = '#7a3d24',
    bone = '#a39880',
    dark = '#26262b',
    list = [
      part(turned([[0.34, 2.9], [0.46, 2.88], [0.46, 2.5], [0.36, 2.44], [0.36, 0.6], [0.56, 0.4], [0.6, -1.6], [0.3, -1.8]], 26), dark, (g) => g.rotateX(ahead), { plate: 0.34 }),
      part(tube(0.29, 0.29, 0.05, 20), '#ff5a2a', (g) => g.rotateX(ahead).translate(0, 0, 2.72), lit),
      part(box(2.3, 1, 1.7), rust, at(0, -0.62, -0.7), { plate: 0.38 }),
      part(box(1.1, 0.5, 1), bone, at(0.2, 0.72, -0.8), { plate: 0.24 }),
      part(box(0.7, 0.13, 0.05), '#ffa531', at(0.2, 0.78, -0.28), lit),
      part(pipe(0.08, [-1, -0.2, -0.2], [-1.1, 0.5, 0.5], [-0.4, 0.5, 1.3]), '#b06a3a'),
      part(pipe(0.08, [1, -0.2, -0.2], [1.1, 0.4, 0.6], [0.4, 0.45, 1.5]), '#b06a3a'),
    ]
  for (const z of [0.9, 1.4, 1.9]) list.push(part(ring(0.4, 0.07, 26), bone, at(0, 0, z)))
  for (const x of [-1, 1]) list.push(
    part(turned([[0.02, 0.8], [0.42, 0.7], [0.5, 0.2], [0.5, -0.6], [0.38, -0.9]], 20), bone, (g) => g.rotateX(ahead).translate(x * 1.6, -0.65, -0.8), { plate: 0.3 }),
    part(box(0.12, 0.9, 1.2), dark, (g) => g.rotateZ(x * 0.35).translate(x * 1.9, -1.35, -0.8), { plate: 0.24 }),
  )
  clad(list, 29, 10, 0.6, -1.5, 0.2, [rust, bone, dark], 0.26)
  return list
}
// The buoy hangs a lantern in an open ring, with three long sail panels.
function buoy() {
  const pale = '#c9ced2',
    grey = '#737f8a'
  const list = [
    part(new T.OctahedronGeometry(0.78), pale, () => {}, { plate: 0.3 }),
    part(ring(0.62, 0.07), grey, (g) => g.rotateX(ahead)),
    part(ring(2, 0.11, 72), grey, () => {}, { plate: 0.3 }),
    part(ring(2, 0.045, 72), pale, at(0, 0, 0.17)),
    part(ring(2, 0.045, 72), pale, at(0, 0, -0.17)),
    part(tube(0.06, 0.06, 4.4, 10), pale),
    part(ball(0.2), '#7dffd0', at(0, 2.32, 0), beacon),
    part(ball(0.2), '#7dffd0', at(0, -2.32, 0), beacon),
    part(tube(0.24, 0.3, 0.24, 16), grey, at(0, 2.08, 0)),
    part(tube(0.3, 0.24, 0.24, 16), grey, at(0, -2.08, 0)),
    // The dish that lost its aim.
    part(turned([[0.02, 0], [0.3, 0.05], [0.55, 0.2], [0.68, 0.4]]), pale, (g) => g.rotateX(1.2).translate(0.2, 0.1, 0.75), { plate: 0.25 }),
    part(tube(0.02, 0.02, 0.6, 6), grey, (g) => g.rotateX(1.2).translate(0.2, 0, 1.0)),
  ]
  for (let i = 0; i < 3; i++) {
    const turn = (i * Math.PI * 2) / 3 + 0.5
    const swing = (x, y, z) => (g) => g.translate(x, y, z).rotateZ(turn)
    list.push(part(box(0.12, 1.5, 0.12), pale, swing(0, 1.4, 0)), part(tube(0.1, 0.1, 1, 12), grey, (g) => g.rotateZ(ahead).translate(0, 2.2, 0).rotateZ(turn)))
    for (let j = 0; j < 4; j++) list.push(part(box(0.96, 0.62, 0.05), '#1d4a78', swing(0, 2.62 + j * 0.68, 0), { plate: 0.16 }))
    for (const x of [-0.5, 0.5]) list.push(part(box(0.04, 2.8, 0.08), pale, swing(x, 3.6, 0)))
  }
  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * Math.PI * 2
    list.push(part(box(0.3, 0.2, 0.44), i % 3 ? grey : pale, (g) => g.translate(0, 2.02, 0).rotateZ(turn), { plate: 0.2 }))
  }
  return list
}
// A stubby freighter: a cab in front of mismatched cargo drums on one keel.
function freighter() {
  const keel = '#4c5159',
    grey = '#6d757d',
    list = []
  list.push(
    part(box(0.5, 0.36, 7.4), keel, () => {}, { plate: 0.3 }),
    part(box(1.9, 1.15, 1.5), '#b59a50', at(0, 0.4, 4), { plate: 0.34 }),
    part(box(1.5, 0.42, 1.15), '#d0c7ae', at(0, 1.15, 3.85), { plate: 0.3 }),
    part(box(1.94, 0.12, 1.54), keel, at(0, 0.02, 4)),
    part(box(0.95, 0.5, 0.5), grey, at(0, 0.1, 4.95), { plate: 0.22 }),
    part(tube(0.03, 0.03, 0.9, 6), grey, at(-0.5, 1.7, 3.6)),
    part(tube(0.03, 0.03, 0.6, 6), grey, at(0.4, 1.6, 3.5)),
    part(ball(0.12), '#ff5140', at(-0.5, 2.15, 3.6), beacon),
    part(box(2.5, 0.8, 1), keel, at(0, 0, -3.8), { plate: 0.28 }),
    part(box(1.4, 0.5, 0.8), grey, at(0, 0.6, -3.8), { plate: 0.22 }),
  )
  for (let i = -2; i < 3; i++) list.push(part(box(0.3, 0.26, 0.06), '#ffe2a0', at(i * 0.34, 0.62, 4.77), lit))
  for (const x of [-0.85, 0.85]) {
    list.push(part(turned([[0.3, 0.5], [0.42, 0.3], [0.36, 0], [0.5, -0.5], [0.44, -0.5], [0.3, -0.1]], 22), grey, (g) => g.rotateX(ahead).translate(x, 0, -4.5), { plate: 0.2 }))
    list.push(part(box(0.1, 0.1, 7), grey, at(x * 0.4, -0.24, -0.1)))
    list.push(part(pipe(0.05, [x, 0.3, 3.2], [x * 2.05, 0.2, 1.4], [x * 2.05, 0.2, -1.6], [x, 0.2, -3.3]), '#a8743c'))
  }
  const paint = ['#2f6661', '#94502c', '#747a80', '#35706a', '#b09a55', '#8f4c2b']
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 1 : -1,
      y = i % 3 ? 0.35 : 0.15,
      z = 2.1 - 2 * Math.floor(i / 2)
    list.push(part(turned([[0.02, -0.9], [0.5, -0.88], [0.74, -0.76], [0.78, -0.6], [0.78, 0.6], [0.74, 0.76], [0.5, 0.88], [0.02, 0.9]]), paint[i], (g) => g.rotateX(ahead).translate(x, y, z), { plate: 0.36 }))
    for (const dz of [-0.45, 0.45]) list.push(part(ring(0.79, 0.045, 30), keel, at(x, y, z + dz)))
    list.push(part(box(0.24, 0.12, 0.5), grey, at(x, y + 0.82, z), { plate: 0.15 }))
  }
  return list
}
// The Veil is one thin crescent around a lit slit, with uneven trailing quills.
function veil() {
  const skin = '#352c50',
    list = []
  const crescent = (s, depth, z, color, options) => {
    const o = new T.Shape()
    o.moveTo(-5.2 * s, -1.6 * s)
    o.quadraticCurveTo(-3.4 * s, 2.3 * s, 0.4 * s, 2.5 * s)
    o.quadraticCurveTo(3.9 * s, 2.1 * s, 4.4 * s, -0.7 * s)
    o.quadraticCurveTo(2.4 * s, 0.9, 0.2 * s, 0.9)
    o.quadraticCurveTo(-2.7 * s, 0.8, -5.2 * s, -1.6 * s)
    return part(new T.ExtrudeGeometry(o, { depth, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.2, bevelSegments: 4, curveSegments: 26 }), color, (g) => g.translate(0, -1, z).rotateX(0.35), options)
  }
  list.push(
    crescent(1, 0.2, 0, skin, { plate: 0.55 }),
    crescent(0.82, 0.24, 0.24, '#463a69', { plate: 0.34 }),
    // The slit follows the hull and ends in a bright lens.
    part(pipe(0.05, [-2.6, 0.62, 0.93], [-1.2, 1.12, 1.08], [0.3, 1.24, 1.12], [1.9, 1.02, 1.04], [2.9, 0.5, 0.9]), '#c184ff', () => {}, lit),
    part(tube(0.52, 0.62, 0.5), '#221b38', (g) => g.rotateX(ahead).translate(0.2, 0.5, 0.75), { plate: 0.2 }),
    part(ring(0.5, 0.06), '#8d7bb8', at(0.2, 0.5, 1)),
    part(ball(0.34), '#d8b4ff', at(0.2, 0.5, 0.9), lit),
  )
  for (const [x, y, length, lean] of [[-4.1, -1, 1.7, 0.62], [-3.4, -0.5, 2.9, 0.48], [-2.2, -0.15, 3.9, 0.24], [-1.1, 0, 2.1, 0.1], [1.4, 0, 3.3, -0.12], [2.4, -0.15, 2.3, -0.28], [3.4, -0.5, 1.6, -0.46]]) {
    list.push(part(new T.ConeGeometry(0.12, length, 9), '#6a5f8c', (g) => g.rotateX(Math.PI).translate(0, -length / 2, 0).rotateZ(lean).translate(x, y, 0.1), { plate: 0.3 }))
    list.push(part(ball(0.19), skin, at(x, y, 0.1)))
  }
  return list
}
// Halden Post: labs strung along a mast, no two of the same size.
function post() {
  const pale = '#b9bfc3',
    slate = '#5b717e',
    dark = '#4a525a'
  const list = [
    part(tube(0.13, 0.13, 8.6, 14), dark, () => {}, { plate: 0.25 }),
    part(turned([[0.2, 1], [1.1, 1.12], [1.42, 1.3], [1.5, 1.5], [1.5, 1.82], [1.36, 2], [0.7, 2.14], [0.2, 2.16]], 44), pale, () => {}, { plate: 0.26, windows: 0.5 }),
    part(turned([[0.3, -0.62], [0.88, -0.55], [0.92, 0.5], [0.72, 0.78], [0.3, 0.8]], 34), slate, () => {}, { plate: 0.26, windows: 0.3 }),
    part(turned([[0.4, -1.5], [1.9, -1.46], [2, -1.36], [2, -1.22], [1.86, -1.14], [0.4, -1.08]], 56), '#84443a', () => {}, { plate: 0.32, windows: 0.24 }),
    part(turned([[0.12, -2.7], [0.34, -2.62], [0.6, -2.3], [1.04, -1.62], [0.9, -1.5]], 34), pale, () => {}, { plate: 0.28, windows: 0.2 }),
    part(ball(0.13), '#7dffd0', at(0, 4.36, 0), beacon),
    part(ball(0.1), '#ff5140', at(0, -4.34, 0), beacon),
    part(turned([[0.02, 0], [0.34, 0.05], [0.62, 0.2], [0.78, 0.42]]), '#c9ced2', (g) => g.rotateX(1.15).translate(0.35, 3.1, 0.35), { plate: 0.25 }),
    part(tube(0.02, 0.02, 0.55, 6), dark, (g) => g.rotateX(1.15).translate(0.35, 3, 0.62)),
    part(tube(0.42, 0.42, 1.1, 24), slate, (g) => g.rotateZ(ahead).translate(1.35, 0.15, 0.2), { plate: 0.2, windows: 0.4 }),
    part(ring(0.44, 0.05), pale, (g) => g.rotateY(ahead).translate(1.9, 0.15, 0.2)),
  ]
  for (const side of [-1, 1]) {
    list.push(part(box(1.5, 0.08, 0.08), dark, at(side * 1.6, 2.75, 0)))
    for (let i = 0; i < 4; i++)
      list.push(part(box(0.56, 0.04, 1.3), '#22406e', (g) => g.rotateX(0.55).translate(side * (1.15 + i * 0.62), 2.75, 0), { plate: 0.15 }))
  }
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 2
    list.push(part(box(0.16, 0.24, 0.4), i % 3 ? pale : dark, (g) => g.translate(0, -1.05, 1.2).rotateY(turn), { plate: 0.14 }))
  }
  return list
}
// A pod with a stubby nose, one window and a folded drag sail.
function pod() {
  const shell = '#cfc4ae',
    red = '#a3401f',
    dark = '#3b3a3c'
  const list = [
    part(turned([[0.02, -1.02], [0.7, -0.98], [0.96, -0.78], [0.97, -0.5], [0.8, 0.2], [0.56, 0.8], [0.3, 1.1], [0.02, 1.2]], 36), shell, () => {}, { plate: 0.28 }),
    part(turned([[0.99, -0.82], [1.01, -0.76], [1.0, -0.56], [0.97, -0.5]], 36), red, () => {}, { plate: 0.24 }),
    part(turned([[0.5, -1.32], [0.4, -1.1], [0.3, -0.95]], 24), dark, () => {}, { plate: 0.2 }),
    part(ring(0.3, 0.06, 28), dark, (g) => g.rotateX(-0.32).translate(0, 0.22, 0.79)),
    part(new T.CircleGeometry(0.28, 24), '#ffd98a', (g) => g.rotateX(-0.32).translate(0, 0.22, 0.8), lit),
    part(ball(0.1), '#ff5140', at(0, 1.27, 0), beacon),
    part(box(0.3, 0.12, 0.2), dark, (g) => g.rotateZ(0.35).translate(0.95, -0.55, 0)),
  ]
  for (let i = 0; i < 4; i++) list.push(part(box(0.44, 0.035, 0.66), red, (g) => g.rotateX(i % 2 ? 0.22 : -0.22).translate(1.2 + i * 0.4, 0, 0).rotateZ(0.35).translate(0, -0.95, 0), { plate: 0.2 }))
  for (const turn of [0.9, 2.5, 4.4]) list.push(part(tube(0.09, 0.13, 0.3, 12), dark, (g) => g.translate(0, -0.95, 0.72).rotateY(turn)))
  return list
}
// A strapped container with one corner torn open.
function cache() {
  const shell = '#55664c',
    strap = '#a3946a',
    dark = '#232624'
  const list = [
    part(box(2.3, 1.42, 1.42), shell, () => {}, { plate: 0.34 }),
    part(box(0.66, 0.6, 0.6), dark, (g) => g.rotateZ(0.5).translate(1.06, 0.62, 0.5), { plate: 0.16 }),
    part(box(0.4, 0.05, 0.5), shell, (g) => g.rotateZ(0.9).translate(1.4, 1, 0.45), { plate: 0.2 }),
    part(box(0.3, 0.1, 0.05), '#ffc93f', at(-0.15, 0.3, 0.76), lit),
    part(box(0.5, 0.34, 0.08), dark, at(-0.15, 0.24, 0.72), { plate: 0.14 }),
  ]
  for (const x of [-0.7, 0.35]) list.push(part(box(0.13, 1.5, 1.5), strap, at(x, 0, 0), { plate: 0.2 }), part(box(0.24, 0.2, 0.12), dark, at(x, 0.1, 0.76)))
  for (const x of [-1.12, 1.12]) for (const y of [-0.68, 0.68]) for (const z of [-0.68, 0.68]) if (x < 0 || y < 0 || z < 0) list.push(part(box(0.2, 0.2, 0.2), strap, at(x, y, z), { plate: 0.1 }))
  return list
}
// The Foundry: a smelter drum with a split hatch, one tall flue, a crane and
// a tail of ore bins. The furnace behind the hatch lights up when it opens.
function foundry() {
  const iron = '#3b3a3e',
    rust = '#70391f',
    bone = '#978b70',
    list = []
  list.push(
    part(turned([[2.05, 1.5], [2.3, 1.62], [2.34, 1.3], [2.42, 0.4], [2.62, 0.2], [2.7, -1.2], [2.4, -1.7], [1.2, -1.95]], 44), iron, (g) => g.rotateX(ahead), { plate: 0.42, windows: 0.08 }),
    part(ring(2.12, 0.24, 48), bone, at(0, 0, 1.62), { plate: 0.26 }),
    part(tube(2.02, 1.7, 1.5, 40, true), '#5a2a16', (g) => g.rotateX(ahead).translate(0, 0, 0.9), { plate: 0.3 }),
    part(new T.CircleGeometry(2, 36), '#ff7a28', at(0, 0, 0.2), { glow: 2, windows: 2 }),
    // The flue leans a little and is tied down with bands.
    part(turned([[0.78, 0], [0.62, 0.5], [0.52, 3.7], [0.6, 3.8], [0.6, 4.05], [0.46, 4.05], [0.44, 3.6]], 26), rust, (g) => g.rotateZ(-0.14).translate(-1.7, 1.7, -0.5), { plate: 0.36 }),
    part(tube(0.44, 0.44, 0.05, 22), '#ff7a28', (g) => g.translate(0, 3.96, 0).rotateZ(-0.14).translate(-1.7, 1.7, -0.5), beacon),
    part(box(1.1, 0.16, 0.1), '#ffd98a', at(0.4, 2.02, 1.9), lit),
    part(box(1.3, 0.34, 0.2), iron, at(0.4, 2.02, 1.78), { plate: 0.16 }),
    part(box(5.2, 0.34, 0.4), iron, (g) => g.rotateZ(-0.08).translate(-4.4, -0.7, -0.6), { plate: 0.3 }),
    part(box(5.2, 0.12, 0.12), bone, (g) => g.rotateZ(-0.08).translate(-4.4, -0.36, -0.35)),
    part(pipe(0.12, [-1.4, 1.9, 0.8], [-2.6, 1.7, 0.7], [-3, 0.3, 0.2], [-2.4, -0.7, 0]), '#8a5a34'),
    part(pipe(0.09, [1, 2.2, 0.5], [2, 2.3, 0.4], [2.7, 1.4, 0.1], [2.6, 0.2, -0.2]), '#8a5a34'),
  )
  for (const y of [1.2, 2.5]) list.push(part(ring(0.62 - y * 0.03, 0.07, 26), bone, (g) => g.rotateX(ahead).translate(0, y, 0).rotateZ(-0.14).translate(-1.7, 1.7, -0.5)))
  // Two hatch leaves, each with ribs, folded back against the ring.
  for (const side of [-1, 1]) {
    list.push(part(box(0.56, 3.3, 0.22), rust, (g) => g.rotateZ(side * 0.3).translate(side * 1.6, 0, 2.05), { plate: 0.34 }))
    for (let i = -2; i < 3; i++) list.push(part(box(0.62, 0.1, 0.12), bone, (g) => g.translate(0, i * 0.62, 0.14).rotateZ(side * 0.3).translate(side * 1.6, 0, 2.05)))
  }
  // A lattice crane carries a grab.
  const crane = (g) => g.rotateZ(0.22).translate(4.1, 1.55, 0.3)
  for (const y of [-0.2, 0.2]) list.push(part(box(4.4, 0.08, 0.1), bone, (g) => crane(g.translate(0, y, 0))))
  for (let i = 0; i < 9; i++) list.push(part(box(0.07, 0.6, 0.07), bone, (g) => crane(g.rotateZ(i % 2 ? 0.75 : -0.75).translate(-1.95 + i * 0.48, 0, 0))))
  list.push(
    part(tube(0.03, 0.03, 1.5, 6), iron, at(6.1, 1.2, 0.3)),
    part(box(0.7, 0.3, 0.6), rust, at(6.1, 0.4, 0.3), { plate: 0.2 }),
    part(box(0.12, 0.6, 0.5), iron, (g) => g.rotateZ(0.35).translate(5.82, 0.05, 0.3)),
    part(box(0.12, 0.6, 0.5), iron, (g) => g.rotateZ(-0.35).translate(6.38, 0.05, 0.3)),
    part(ball(0.1), '#ff5a2a', at(6.2, 2.15, 0.3), lit),
  )
  for (const [x, y, s, paint] of [[-3.4, -1.65, 1.5, rust], [-5.1, -1.42, 1.2, bone], [-6.5, -1.15, 1, rust], [-4.4, 0.35, 0.9, iron]]) {
    list.push(part(box(s, s, s * 1.2), paint, (g) => g.rotateY(0.2).translate(x, y, -0.6), { plate: 0.32 }))
    for (const dy of [-0.3, 0.3]) list.push(part(box(s * 1.05, 0.1, s * 1.26), iron, (g) => g.rotateY(0.2).translate(x, y + dy * s, -0.6)))
  }
  clad(list, 5, 34, 2.55, -1.3, 0.3, [iron, bone, rust], 0.5)
  return list
}
// A mine: a riveted ball with contact horns around a red eye.
function mine() {
  const iron = '#4b4640',
    rust = '#7a4a2c',
    list = [
      part(ball(0.92), iron, () => {}, { plate: 0.34 }),
      part(ring(0.94, 0.07, 40), rust, (g) => g.rotateX(ahead), { plate: 0.2 }),
      part(ring(0.42, 0.07, 28), rust, at(0, 0, 0.86)),
      part(ball(0.32), '#ff4a34', at(0, 0, 0.78), beacon),
      part(ball(0.2), '#ff4a34', at(0, 0, -0.84), beacon),
    ]
  const spots = new T.IcosahedronGeometry(1, 0).attributes.position
  const seen = new Set()
  for (let i = 0; i < spots.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(spots, i)
    const key = v.toArray().map((n) => n.toFixed(2)).join()
    if (seen.has(key)) continue
    seen.add(key)
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v)
    list.push(part(turned([[0.2, 0.8], [0.17, 0.98], [0.09, 1.04], [0.07, 1.42], [0.12, 1.46], [0.1, 1.56], [0.01, 1.6]], 14), seen.size % 3 ? iron : rust, (g) => g.applyQuaternion(turn), { plate: 0.16 }))
  }
  return list
}
// The Juniper: a slim passenger liner with three decks of cabins, a glass
// lounge over the bow and two engines on short booms.
function liner() {
  const cream = '#c9c3b4',
    green = '#2f5d50',
    dark = '#3d434b',
    list = []
  const hull = turned([[0.02, 5.6], [0.34, 5.4], [0.72, 4.7], [0.95, 3.6], [1.02, 2], [1.02, -2.6], [0.86, -3.7], [0.55, -4.3], [0.3, -4.4]], 44)
  list.push(
    part(hull, '#33455c', (g) => g.rotateX(ahead).scale(1, 0.86, 1), { plate: 0.4 }),
    part(box(1.5, 0.34, 5.4), cream, at(0, 0.92, -0.5), { plate: 0.32 }),
    part(box(1.12, 0.3, 3.7), green, at(0, 1.22, -0.8), { plate: 0.3 }),
    part(box(0.7, 0.5, 1), dark, at(0, 1.5, -1.6), { plate: 0.2 }),
    part(ball(0.62), '#7fb6c9', (g) => g.scale(1, 0.6, 1.7).translate(0, 0.68, 3), { plate: 0.16 }),
    part(tube(0.03, 0.03, 1.1, 6), dark, at(0, 2.2, -1.6)),
    part(ball(0.09), '#ff5140', at(0, 2.78, -1.6), lit),
    part(box(0.14, 1.3, 1.1), green, (g) => g.rotateX(-0.3).translate(0, 1.4, -3.6), { plate: 0.24 }),
  )
  for (const x of [-1, 1]) {
    // One long cabin light per window, so that whole decks wake together.
    for (let i = 0; i < 15; i++) {
      const z = -2.9 + i * 0.4
      list.push(part(box(0.12, 0.16, 0.24), '#ffdf9e', at(x * 1.02, 0.08, z), beacon))
      if (i > 1 && i < 14) list.push(part(box(0.08, 0.15, 0.24), '#ffdf9e', at(x * 0.76, 0.94, z - 0.2), beacon))
    }
    list.push(
      part(box(0.1, 0.1, 5.2), cream, at(x * 1.0, -0.2, -0.3), { plate: 0.2 }),
      part(box(1.1, 0.16, 0.7), dark, at(x * 1.35, -0.35, -3), { plate: 0.2 }),
      part(turned([[0.02, 1.2], [0.28, 1.05], [0.4, 0.6], [0.42, -0.7], [0.32, -1.1], [0.36, -1.24], [0.2, -1.1]], 26), cream, (g) => g.rotateX(ahead).translate(x * 1.95, -0.35, -3), { plate: 0.24 }),
      part(ring(0.43, 0.05, 28), green, at(x * 1.95, -0.35, -2.5)),
      part(new T.CircleGeometry(0.27, 24), '#9fd8ff', (g) => g.rotateY(Math.PI).translate(x * 1.95, -0.35, -4.16), beacon),
    )
  }
  for (let i = 0; i < 5; i++) list.push(part(box(0.5 - i * 0.05, 0.06, 0.05), '#ffdf9e', at(0, 0.98 - i * 0.02, 2.3 + i * 0.42), beacon))
  return list
}
// A lump of slag: glowing metal that breaks through a crust of cooled plates.
function slag() {
  const list = [part(new T.IcosahedronGeometry(0.84, 2), '#ff7a24', () => {}, { glow: 1.4 })]
  const spots = new T.IcosahedronGeometry(0.78, 1).attributes.position
  const seen = new Set()
  for (let i = 0; i < spots.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(spots, i)
    const key = v.toArray().map((n) => n.toFixed(2)).join()
    if (seen.has(key)) continue
    seen.add(key)
    const r = 0.2 + 0.13 * Math.abs(Math.sin(seen.size * 2.7))
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), v.clone().normalize())
    list.push(part(new T.DodecahedronGeometry(r, 0), seen.size % 3 ? '#2b2624' : '#4a3328', (g) => g.scale(1, 1, 0.5).applyQuaternion(turn).translate(v.x, v.y, v.z), { plate: 0.2 }))
  }
  return list
}
function wreck() {
  const plate = '#4b545d',
    list = [
      part(box(2.2, 0.12, 1.4), plate, (g) => g.rotateX(0.5), { plate: 0.3 }),
      part(box(1.3, 0.1, 1), '#343a41', (g) => g.rotateX(0.62).translate(0.2, 0.14, 0.05), { plate: 0.2 }),
      part(new T.IcosahedronGeometry(0.55, 1), '#3c3836', (g) => g.scale(1.2, 0.8, 1).translate(-1.7, 0.7, -0.4), { plate: 0.3 }),
      part(new T.TetrahedronGeometry(0.5, 1), '#5d4a3a', at(0.2, -1.3, 0.8), { plate: 0.2 }),
      part(pipe(0.07, [0.6, 0.1, 0.3], [1.2, 0.6, 0.4], [1.3, 1.3, 0.1], [2, 1.7, 0.3]), '#8a5a34'),
    ]
  for (const x of [-0.12, 0.12]) list.push(part(box(0.08, 2.6, 0.1), '#6b747c', (g) => g.translate(x, 0, 0).rotateZ(0.7).translate(1.4, 0.4, 0.3)))
  for (let i = 0; i < 6; i++) list.push(part(box(0.3, 0.06, 0.08), '#6b747c', (g) => g.rotateZ(i % 2 ? 0.6 : -0.6).translate(0, -1.1 + i * 0.44, 0).rotateZ(0.7).translate(1.4, 0.4, 0.3)))
  return list
}

// What is left of a ship: torn plates, struts and lumps. Every piece knows
// its middle and the way it flies, so the shader can move it alone.
export function createShards(colors, seed, count = 64) {
  const random = seeded(seed),
    list = []
  for (let i = 0; i < count; i++) {
    const s = 0.07 + 0.34 * random() ** 2.4
    const kind = i % 4
    const shape = kind === 0 ? new T.TetrahedronGeometry(s, 1) : kind === 1 ? box(s * 0.3, s * 3, s * 0.3) : box(s * 1.8, s * (1 + random()), s * 0.18)
    // Pull the corners about so no two plates look cut to size.
    const p = shape.attributes.position
    const skew = 0.5 * random() - 0.25
    for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) + skew * p.getY(j))
    shape.computeVertexNormals()
    const way = new T.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize()
    const middle = way.clone().multiplyScalar(0.9 * random())
    const g = part(shape, colors[i % colors.length], (o) => o.rotateX(random() * 6).rotateY(random() * 6).translate(...middle), { plate: 0.22 })
    const n = g.attributes.position.count
    const speed = 1.5 + 5.5 * random() ** 1.6
    const fling = new Float32Array(n * 4),
      center = new Float32Array(n * 3)
    for (let j = 0; j < n; j++) {
      fling.set([way.x * speed, way.y * speed, way.z * speed, (i % 2 ? 1 : -1) * (3 + (i % 5) * 1.6)], j * 4)
      center.set(middle.toArray(), j * 3)
    }
    g.setAttribute('fling', new T.BufferAttribute(fling, 4))
    g.setAttribute('center', new T.BufferAttribute(center, 3))
    list.push(g)
  }
  return mergeGeometries(list)
}

// Rocks in a wide, thin ring. The ship floats in its middle.
export function createField(count = 70) {
  const random = seeded(507),
    list = []
  for (let i = 0; i < count; i++) {
    const size = 0.16 + 1.1 * random() ** 3
    const rock = new T.IcosahedronGeometry(size, 1)
    const p = rock.attributes.position
    // Corners that share a place must move together, or the rock would gape.
    for (let j = 0; j < p.count; j++) {
      const v = new T.Vector3().fromBufferAttribute(p, j)
      const bump = Math.sin(v.x / size * 5.1 + i) * Math.sin(v.y / size * 4.3 + i * 2) * Math.sin(v.z / size * 4.7 + i * 3)
      v.multiplyScalar(1 + 0.45 * bump)
      p.setXYZ(j, v.x * 1.25, v.y * 0.8, v.z)
    }
    rock.computeVertexNormals()
    const bearing = ((i + random()) / count) * Math.PI * 2,
      far = 26 + 62 * random()
    const spot = [Math.sin(bearing) * far, far * (0.14 * Math.sin(bearing + 1.2) + 0.16 * (random() - 0.35)), -Math.cos(bearing) * far]
    const g = part(rock, ['#8a7a66', '#6f6558', '#a08d74'][i % 3], (o) => o.rotateX(random() * 6).rotateZ(random() * 6).translate(...spot), { plate: 9 })
    const center = new Float32Array(g.attributes.position.count * 3)
    for (let j = 0; j < center.length; j += 3) center.set(spot, j)
    g.setAttribute('center', new T.BufferAttribute(center, 3))
    list.push(g)
  }
  return mergeGeometries(list)
}

// An engine that points aft, with a glowing throat.
function engine(list, x, y, z, size, color, glow = '#9fd8ff') {
  list.push(
    part(turned([[0.02, 1.1], [0.3, 0.95], [0.42, 0.5], [0.44, -0.6], [0.34, -0.95], [0.38, -1.1], [0.22, -0.95]], 24), color, (g) => g.rotateX(ahead).scale(size, size, size).translate(x, y, z), { plate: 0.22 }),
    part(new T.CircleGeometry(0.28 * size, 20), glow, (g) => g.rotateY(Math.PI).translate(x, y, z - 0.98 * size), lit),
  )
}
// The Osprey: a round belly full of goods, a tall fan to catch starlight and
// lanterns that say the shop is open.
function trader() {
  const plum = '#6b3a52',
    brass = '#b98f45',
    cream = '#cdbf9f',
    dark = '#36323a',
    list = []
  list.push(
    part(turned([[0.02, 3.1], [0.4, 2.95], [0.86, 2.3], [1.24, 1.2], [1.36, 0], [1.26, -1.3], [0.9, -2.3], [0.5, -2.7], [0.02, -2.75]], 40), plum, (g) => g.rotateX(ahead).scale(1, 0.84, 1), { plate: 0.4 }),
    part(box(1.1, 0.5, 1.5), cream, at(0, 1.12, 1.1), { plate: 0.26 }),
    part(box(1.3, 0.1, 1.7), brass, at(0, 1.42, 1.05), { plate: 0.2 }),
    part(tube(0.06, 0.09, 2.5, 10), brass, at(0, 2.2, -0.9)),
    part(box(0.36, 0.3, 0.5), dark, at(0, 1.15, -0.9), { plate: 0.16 }),
    part(ball(0.12), '#ff5140', at(0, 3.5, -0.9), beacon),
  )
  for (const z of [1.5, 0, -1.5]) list.push(part(ring(z ? 1.25 : 1.38, 0.06), brass, (g) => g.scale(1, 0.84, 1).translate(0, 0, z), { plate: 0.2 }))
  for (let i = -1; i < 2; i++) list.push(part(box(0.24, 0.2, 0.05), '#ffe2a0', at(i * 0.34, 1.16, 1.87), lit))
  // The fan: seven narrow blades around the top of the mast.
  for (let i = -3; i < 4; i++)
    list.push(
      part(box(0.3, 2.1, 0.03), i % 2 ? '#27466e' : '#2f5688', (g) => g.translate(0, 1.45, 0).rotateZ(i * 0.27).translate(0, 1.9, -0.9), { plate: 0.13 }),
      part(box(0.035, 2.3, 0.07), brass, (g) => g.translate(0, 1.3, 0).rotateZ(i * 0.27 + 0.135).translate(0, 1.9, -0.92)),
    )
  // Bales and crates hang along both sides, no two alike.
  const goods = ['#8f5a2b', '#3d6b5c', '#a8893f', '#7a4a3a', '#54627a', '#96683a']
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 1 : -1,
      z = 1.05 - Math.floor(i / 2) * 1.05
    list.push(part(i % 3 ? box(0.62, 0.66, 0.8) : tube(0.36, 0.36, 0.86, 18).rotateX(ahead), goods[i], (g) => g.rotateZ(x * 0.12).translate(x * 1.52, -0.3, z), { plate: 0.24 }))
    list.push(part(box(0.05, 0.9, 0.06), dark, at(x * 1.4, 0.05, z)))
    list.push(part(ball(0.1), '#ffc766', at(x * 1.42, 0.52, z - 0.5), lit))
  }
  for (const x of [-0.8, 0.8]) engine(list, x, -0.15, -2.5, 0.95, brass, '#ffb36b')
  clad(list, 71, 12, 1.12, -1.9, 0.6, [dark, plum, brass], 0.2)
  return list
}
// The Linnet: a tug with a docking collar and a flat bed of hull plates.
function tender(blue = '#2d5c86', white = '#ccd2d6') {
  const dark = '#3a4048',
    orange = '#c9722e',
    list = []
  list.push(
    part(box(1.9, 1.3, 1.8), white, at(0, 0.3, 2.5), { plate: 0.36 }),
    part(box(2.04, 0.3, 1.94), blue, at(0, 0.02, 2.5), { plate: 0.3 }),
    part(box(1.3, 0.55, 1), white, at(0, 1.2, 2.35), { plate: 0.26 }),
    part(tube(0.6, 0.68, 0.5, 30), dark, (g) => g.rotateX(ahead).translate(0, 0.1, 3.6), { plate: 0.2 }),
    part(ring(0.62, 0.09), orange, at(0, 0.1, 3.86), { plate: 0.16 }),
    part(new T.CircleGeometry(0.42, 26), '#8fd6ff', at(0, 0.1, 3.95), beacon),
    part(box(2.3, 0.26, 4), dark, at(0, -0.3, -0.4), { plate: 0.3 }),
    part(box(2.1, 0.9, 1.1), white, at(0, 0.1, -2.8), { plate: 0.3 }),
    part(box(2.24, 0.24, 1.24), blue, at(0, 0.1, -2.8), { plate: 0.3 }),
    part(tube(0.03, 0.03, 0.9, 6), dark, at(0.45, 1.85, 2.1)),
    part(ball(0.1), '#ff5140', at(0.45, 2.32, 2.1), beacon),
  )
  for (let i = -1; i < 2; i++) list.push(part(box(0.32, 0.24, 0.05), '#ffe2a0', at(i * 0.4, 1.24, 2.87), lit))
  for (const x of [-1, 1]) {
    engine(list, x * 0.7, 0.05, -3.3, 1, dark)
    // Posts keep the load in place.
    for (const z of [1.2, -0.4, -2]) list.push(part(box(0.1, 1.1, 0.12), orange, at(x * 1.12, 0.3, z)))
    for (let i = 0; i < 6; i++) list.push(part(box(0.05, 0.08, 0.2), '#ffcf7a', at(x * 1.16, -0.3, 1.2 - i * 0.62), lit))
  }
  return list
}
function supply() {
  const list = tender()
  for (let i = 0; i < 7; i++) list.push(part(box(1.85 - (i % 3) * 0.1, 0.09, 2.7 - (i % 2) * 0.2), i % 2 ? '#8e979e' : '#a5adb2', at(((i % 3) - 1) * 0.05, -0.08 + i * 0.13, -0.4), { plate: 0.5 }))
  for (const z of [0.4, -1.2]) list.push(part(box(2.05, 0.06, 0.12), '#c9722e', at(0, 0.8, z)))
  return list
}
// The false one wears the same paint, badly. A tarpaulin hides the bed, and
// folded cutters and an amber eye look out from under it.
function impostor() {
  const rust = '#7a3d24',
    bone = '#a39880',
    dark = '#26262b',
    list = tender('#33556f', '#b3b3a8')
  list.push(
    part(tube(1.05, 1.05, 2.9, 7), '#5a5648', (g) => g.rotateX(ahead).scale(1, 0.75, 1).translate(0, 0.28, -0.45), { plate: 0.7 }),
    part(ball(0.2), '#ffa531', at(0.62, 0.35, 1.06), lit),
    part(box(0.9, 0.5, 0.12), rust, at(-0.45, 0.45, 3.44), { plate: 0.2 }),
    part(box(0.14, 0.7, 0.9), rust, at(0.98, 0.45, 2.3), { plate: 0.2 }),
    part(box(0.14, 0.5, 0.7), rust, at(-0.98, 0.6, 2.7), { plate: 0.2 }),
    part(box(0.8, 0.12, 0.6), rust, at(0.1, 1.5, 2.4), { plate: 0.2 }),
  )
  for (const x of [-1, 1])
    list.push(
      part(ball(0.26), dark, at(x * 1.2, 0.2, -1.4)),
      part(box(0.2, 0.22, 2.2), bone, (g) => g.rotateX(0.1).translate(x * 1.32, 0.2, -0.3), { plate: 0.2 }),
      part(new T.ConeGeometry(0.13, 1, 4), '#c8ccd0', (g) => g.rotateX(ahead - 0.12).translate(x * 1.26, 0.18, 1.2)),
      part(new T.ConeGeometry(0.13, 0.9, 4), '#c8ccd0', (g) => g.rotateX(ahead + 0.16).translate(x * 1.44, 0.06, 1.15)),
    )
  clad(list, 83, 9, 0.95, -1.8, 0.7, [rust, dark, bone], 0.24)
  return list
}
// The Avocet: a white hull inside a ring of wards, every window lit.
function hospital() {
  const white = '#d5d8d6',
    green = '#3f8f78',
    dark = '#4a525a',
    list = []
  list.push(
    part(turned([[0.02, 4.4], [0.36, 4.2], [0.66, 3.5], [0.8, 2.5], [0.8, -2.4], [0.66, -3.2], [0.4, -3.6], [0.02, -3.65]], 40), white, (g) => g.rotateX(ahead), { plate: 0.36 }),
    part(turned([[0.76, 0.32], [0.89, 0.27], [0.89, -0.27], [0.76, -0.32]], 40), green, (g) => g.rotateX(ahead).translate(0, 0, 2.2), { plate: 0.3 }),
    part(turned([[0.76, 0.18], [0.89, 0.14], [0.89, -0.14], [0.76, -0.18]], 40), green, (g) => g.rotateX(ahead).translate(0, 0, -1.9), { plate: 0.3 }),
    part(turned([[2.05, 0.42], [2.5, 0.42], [2.58, 0.32], [2.58, -0.32], [2.5, -0.42], [2.05, -0.42], [2.05, 0.42]], 64), white, (g) => g.rotateX(ahead).translate(0, 0, 0.2), { plate: 0.34 }),
    part(turned([[2.54, 0.13], [2.66, 0.1], [2.66, -0.1], [2.54, -0.13]], 64), green, (g) => g.rotateX(ahead).translate(0, 0, 0.2)),
    part(ball(0.42), '#7fb6c9', (g) => g.scale(1, 0.75, 1.5).translate(0, 0.62, 3), { plate: 0.14 }),
    part(tube(0.03, 0.03, 0.9, 6), dark, at(0, 1.2, -2.6)),
    part(ball(0.12), '#8fffd8', at(0, 1.7, -2.6), beacon),
  )
  for (let i = 0; i < 4; i++) {
    list.push(part(tube(0.17, 0.17, 1.4, 14), dark, (g) => g.translate(0, 1.4, 0.2).rotateZ((i * Math.PI) / 2 + Math.PI / 4), { plate: 0.18 }))
    list.push(part(ball(0.13), '#8fffd8', (g) => g.translate(0, 2.62, 0.2).rotateZ((i * Math.PI) / 2 + Math.PI / 4), beacon))
  }
  for (let i = 0; i < 40; i++) list.push(part(box(0.2, 0.14, 0.05), '#ffe9bd', (g) => g.translate(0, 2.3, 0.68).rotateZ((i * Math.PI) / 20 + 0.08), lit))
  for (const x of [-1, 1]) {
    for (let i = 0; i < 12; i++) if (i < 4 || i > 6) list.push(part(box(0.05, 0.12, 0.2), '#ffe9bd', at(x * 0.86, 0.12, 2.9 - i * 0.44), lit))
    list.push(part(box(0.9, 0.14, 0.7), dark, at(x * 0.9, -0.1, -2.7), { plate: 0.2 }))
    engine(list, x * 1.4, -0.1, -2.8, 0.95, white)
  }
  return list
}
// Convoy Heron: four small ships that keep close together.
function convoy() {
  const list = []
  const place = (parts, x, y, z, size) => {
    for (const g of parts) list.push(g.scale(size, size, size).translate(x, y, z))
  }
  const boat = (hull, trim, long) => {
    const parts = [
      part(turned([[0.02, 1.9], [0.3, 1.7], [0.62, 0.9], [0.7, 0], [0.66, -1.2], [0.4, -1.6], [0.02, -1.62]], 26), hull, (g) => g.rotateX(ahead).scale(1, 0.8, long), { plate: 0.34 }),
      part(box(0.6, 0.36, 0.8), trim, at(0, 0.62, 0.35 * long), { plate: 0.24 }),
      part(box(0.4, 0.14, 0.05), '#ffe2a0', at(0, 0.66, 0.35 * long + 0.42), lit),
      part(box(2.1, 0.09, 0.7), trim, at(0, -0.05, -0.8 * long), { plate: 0.24 }),
      part(ball(0.1), '#ff5140', at(-1.05, 0, -0.8 * long), beacon),
      part(ball(0.1), '#7dffb0', at(1.05, 0, -0.8 * long), beacon),
    ]
    for (const x of [-0.42, 0.42]) engine(parts, x, -0.1, -1.55 * long, 0.62, trim)
    for (let i = 0; i < 4; i++) for (const x of [-1, 1]) parts.push(part(box(0.05, 0.1, 0.14), '#ffe2a0', at(x * 0.72, 0.1, 0.5 - i * 0.36), lit))
    return parts
  }
  // The largest one leads, with tanks on its back.
  const lead = boat('#5b6f86', '#c2a04e', 1.5)
  for (const z of [-0.5, -1.5]) lead.push(part(tube(0.4, 0.4, 0.9, 20), '#a9552f', (g) => g.rotateX(ahead).translate(0, 0.72, z), { plate: 0.24 }))
  place(lead, 0, 0.5, 2.1, 1.05)
  place(boat('#4f7a5e', '#c9c3b4', 1), -2.6, -0.7, 0.2, 0.95)
  place(boat('#8d5a3a', '#b9b2a0', 1.1), 2.5, -0.2, -0.7, 0.9)
  place(boat('#7a7f86', '#3f6f8f', 0.95), 0.1, 1.4, -3, 0.85)
  return list
}

export function createShapes() {
  // The one that changed sides has washed off its rust.
  const ally = () => drone('#2f6f6c', '#d6d2c2', '#7dffd0')
  const shapes = Object.fromEntries(Object.entries({ drone, ally, trader, supply, impostor, hospital, convoy, buoy, freighter, veil, post, pod, cache, foundry, slag, mine, liner, dart, guardian, gunner, wreck }).map(([kind, build]) => [kind, mergeGeometries(build())]))
  shapes.core = shapes.foundry
  shapes.caller = shapes.freighter
  // An unscanned echo is only a glint until science knows what it is.
  shapes.echo = part(new T.OctahedronGeometry(0.5), '#9fdcff', () => {}, lit)
  shapes.marker = part(ring(2.2, 0.1), '#7dffd0', () => {}, lit)
  return shapes
}
