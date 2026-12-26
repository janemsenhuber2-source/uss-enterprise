import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Rocks, shards and marks are merged geometries. Each part carries its color, how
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
const lit = { glow: 1 }
const box = (w, h, d) => new T.BoxGeometry(w, h, d)
const ring = (r, thick, sides = 40) => new T.TorusGeometry(r, thick, 8, sides)
export function seeded(n) {
  return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646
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

// What is only a mark on the glass: an unscanned echo is a glint until science
// knows what it is.
export const createShapes = () => ({
  echo: part(new T.OctahedronGeometry(0.5), '#9fdcff', () => {}, lit),
  marker: part(ring(2.2, 0.1), '#7dffd0', () => {}, lit),
})
