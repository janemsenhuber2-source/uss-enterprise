import * as T from 'three'

// Rocks that drift around the ship in a wide ring. scripts/ships/rocks.py
// makes four of them: each has six sides, and each side is a regular grid.
const kinds = 4,
  grid = 24
// Rocks that look small get by with every second or sixth line of the grid.
const steps = [1, 2, 6]

function lines(kind, step) {
  const list = [],
    row = grid + 1
  for (let side = 0; side < 6; side++) {
    const base = (kind * 6 + side) * row * row
    for (let y = 0; y < grid; y += step)
      for (let x = 0; x < grid; x += step) {
        const o = base + y * row + x,
          up = o + step * row
        list.push(o, o + step, up + step, o, up + step, up)
      }
  }
  return list
}

// Where every rock is, how large, and which way it lies. Boulders are rare and
// most of the ring is rubble that gathers in loose groups.
function scatter(random) {
  const list = []
  const add = (bearing, far, height, size) => list.push({ at: new T.Vector3(Math.sin(bearing) * far, height + far * 0.14 * Math.sin(bearing + 1.2), -Math.cos(bearing) * far), size, look: size / far })
  for (let i = 0; i < 64; i++) {
    const bearing = ((i + random()) / 64) * Math.PI * 2,
      far = 28 + 62 * random(),
      height = far * 0.16 * (random() - 0.35),
      size = 0.2 + 1.5 * random() ** 3
    add(bearing, far, height, size)
    for (let k = Math.floor(random() * 9); k > 0; k--) add(bearing + (random() - 0.5) * 0.24, Math.max(24, far + (random() - 0.5) * 14), height + (random() - 0.5) * 7, 0.05 + 0.2 * random() ** 2)
  }
  return list
}

export function createRocks(fleet, random) {
  const group = new T.Group(),
    model = fleet.models.rocks,
    skin = fleet.mesh().material,
    u = skin.uniforms,
    grown = { value: 0 }
  // Rock does not shine like a hull, and the flank of the ship is far away.
  u.metal.value = 0
  u.sheen.value = 0.25
  u.sun = { value: new T.Color() }
  u.grown = grown
  for (const key of ['paint', 'finish', 'relief', 'reach']) u[key] = model[key]
  skin.vertexShader = skin.vertexShader
    .replace('uniform float reach,', 'uniform float grown, clock, reach,')
    .replace(
      'vec4 q=modelMatrix*vec4(p,1.);',
      `// Each one tumbles slowly about an axis of its own.
    vec3 h=fract(sin(instanceMatrix[3].xyz*vec3(12.9,78.2,37.7))*437.58);
    mat3 spin=roll(normalize(h-.5),clock*(.03+.12*h.x*h.y));
    p=spin*p*grown; N=spin*N; A=spin*A;
    mat4 all=modelMatrix*instanceMatrix;
    vec4 q=all*vec4(p,1.);`,
    )
    .replace('n=mat3(modelMatrix)*N; along=mat3(modelMatrix)*A;', 'n=mat3(all)*N; along=mat3(all)*A;')
  const list = scatter(random).map((rock, i) => ({ ...rock, kind: i % kinds, step: rock.look > 0.018 ? 0 : rock.look > 0.006 ? 1 : 2 }))
  const place = new T.Object3D()
  const meshes = []
  for (let kind = 0; kind < kinds; kind++)
    for (const step of [0, 1, 2]) {
      const some = list.filter((r) => r.kind === kind && r.step === step)
      if (!some.length) continue
      const mesh = new T.InstancedMesh(new T.BufferGeometry(), skin, some.length)
      some.forEach(({ at, size }, i) => {
        place.position.copy(at)
        place.rotation.set(random() * 6.28, random() * 6.28, random() * 6.28)
        place.scale.setScalar(size)
        place.updateMatrix()
        mesh.setMatrixAt(i, place.matrix)
      })
      mesh.frustumCulled = false
      mesh.userData = { kind, step }
      meshes.push(mesh)
    }
  let ready = false
  // The model arrives some time after the start.
  function fill() {
    const { attributes } = model.geometry
    if (!attributes.place) return
    for (const mesh of meshes) {
      const { kind, step } = mesh.userData
      for (const key in attributes) mesh.geometry.setAttribute(key, attributes[key])
      mesh.geometry.setIndex(lines(kind, steps[step]))
    }
    group.add(...meshes)
    ready = true
  }
  return {
    group,
    update(color, size, t) {
      if (!ready) fill()
      u.sun.value.copy(color)
      u.clock.value = t
      grown.value = size
    },
  }
}
