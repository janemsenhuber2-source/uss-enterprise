// A hit throws the bridge aside and it swings back, like a stiff spring.
// Only the picture moves. The player's position and aim stay where they are.
export function createJolt(random = Math.random) {
  let power = 0,
    age = 0,
    side = 1
  const jolt = {
    count: 0,
    force: 0,
    x: 0,
    y: 0,
    roll: 0,
    // The lean of an evasive maneuver, on top of any hit.
    bank: 0,
    get active() {
      return power > 0 || jolt.bank !== 0
    },
    hit(strength) {
      // A second hit during the first adds to it, up to a limit.
      power = Math.min(1, power * Math.exp(-age * 4.2) + strength)
      jolt.force = strength
      jolt.count++
      side = random() < 0.5 ? -1 : 1
      age = 0
    },
    tick(dt) {
      if (!power) return
      age += dt
      const left = power * Math.exp(-age * 4.2)
      if (left < 0.01) return void (power = age = jolt.x = jolt.y = jolt.roll = 0)
      jolt.x = side * 0.03 * left * Math.sin(age * 31)
      jolt.y = 0.022 * left * Math.sin(age * 43 + 0.6)
      jolt.roll = side * 0.011 * left * Math.sin(age * 23)
    },
    reset() {
      power = age = jolt.bank = jolt.x = jolt.y = jolt.roll = 0
    },
  }
  return jolt
}
