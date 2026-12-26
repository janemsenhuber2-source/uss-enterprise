import * as T from 'three'

// Red alert, from 0 to 1. One uniform reaches every finished surface.
export const alarm = { value: 0 }

// The white lamps are plain luminous materials. They turn deep red together,
// while screens and colored indicators keep their own light.
const red = new T.Color(0.6, 0.05, 0.035)
export function createAlarm(room) {
  const lamps = new Map()
  room.traverse((o) => {
    const m = o.material
    if (!m?.isMeshBasicMaterial || m.transparent || m.vertexColors) return
    const { r, g, b } = m.color
    if (m.name === 'Ceiling lamps' || (!m.map && Math.min(r, g, b) > 0.8)) lamps.set(m, m.color.clone())
  })
  return (value) => {
    if (value === alarm.value) return
    alarm.value = value
    for (const [m, white] of lamps) m.color.copy(white).lerp(red, value)
  }
}
