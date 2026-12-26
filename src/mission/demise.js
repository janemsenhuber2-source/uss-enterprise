import * as T from 'three'
import { skins } from './fleet.js'
import { noise, light } from './phaser.js'

// The two big opponents do not vanish in one flash. Fires run over the hull,
// the ship loses its hold, and only then it breaks up behind a flat ring of
// light. The rules know nothing of this: for them it is gone at once.
const ends = {
  veil: { span: 1.9, wide: 4.6, high: 0.7, sink: 0.05, roll: 0.5, size: 17, ring: 32, tint: [0.62, 0.32, 1] },
  foundry: { span: 2.8, wide: 7.5, high: 3.4, sink: 0.035, roll: 0.16, size: 27, ring: 48, tint: [1, 0.5, 0.16] },
}

export function createDemise({ keep, onGlass, clip, wrecks, fleet, locate, burst, scatter }) {
  const dying = [],
    waves = []
  const disc = new T.PlaneGeometry(2, 2, 40, 40).rotateX(-Math.PI / 2)
  const rings = Array.from({ length: 2 }, () => {
    const material = new T.ShaderMaterial({
      uniforms: {
        at: { value: new T.Vector3() },
        size: { value: 1 },
        age: { value: 0 },
        seed: { value: 0 },
        tint: { value: new T.Color() },
      },
      vertexShader: `
        uniform vec3 at; uniform float size;
        varying vec2 q;
        ${onGlass}
        void main(){
          q=position.xz;
          // Tilted toward the window, or it would be only a line.
          gl_Position=glass(at+vec3(q.x,-q.y*.3+q.x*.1,q.y*.62)*size);
        }`,
      fragmentShader: `
        uniform float age, seed; uniform vec3 tint;
        varying vec2 q, pane;
        ${noise}
        void main(){
          ${clip}
          float d=length(q);
          vec2 way=q/max(d,.001);
          float r=.96*(1.-exp(-2.4*age))/.91, n=soft(way*5.+seed)*.6+soft(way*13.-seed)*.4;
          // A hard front, and a torn veil of light that follows it.
          float front=exp(-abs(d-r)*70.)*step(d,r+.02);
          float wake=pow(smoothstep(r-.3,r,d),2.)*step(d,r)*smoothstep(.25,.8,n);
          float fade=pow(1.-age,1.7)*smoothstep(0.,.06,age);
          vec3 c=tint*(wake*.4+front*.75)+vec3(1.,.95,.9)*front*.45*(1.-age);
          gl_FragColor=vec4(c*fade*smoothstep(1.,.93,d),1.);
        }`,
      ...light,
    })
    material.userData.animatedPanel = true
    return keep(new T.Mesh(disc, material), 5)
  })
  const spot = ({ wide, high }) => [(Math.random() * 2 - 1) * wide, (Math.random() * 2 - 1) * high, 2 + Math.random() * 2]
  let burning = 0
  return {
    get busy() {
      return dying.length + waves.length > 0
    },
    // `last` is the mesh that showed the ship until now.
    begin(contact, last) {
      const plan = ends[contact.kind],
        mesh = wrecks.find((m) => !m.visible)
      if (!plan || !mesh) return false
      const skin = skins[contact.kind]
      fleet.dress(mesh, skin)
      if (last) mesh.rotation.copy(last.rotation)
      mesh.material.uniforms.age.value = 0
      mesh.visible = true
      dying.push({ mesh, at: { ...contact }, plan, t: 0, next: 0, home: mesh.rotation.clone() })
      return true
    },
    // `cue` plays a sound at a contact.
    update(state, dt, t, sky, hidden, reduced, cue) {
      for (let i = dying.length - 1; i >= 0; i--) {
        const d = dying[i],
          { mesh, at, plan } = d,
          u = mesh.material.uniforms
        d.t += dt / plan.span
        if (hidden || d.t >= 1) {
          mesh.visible = false
          dying.splice(i, 1)
          if (hidden) continue
          burst(at, plan.size, 2.6)
          scatter(at, mesh.rotation)
          cue('ruin', at)
          const ring = rings.find((m) => !m.visible) || rings[0]
          ring.visible = true
          ring.material.uniforms.size.value = plan.ring * (reduced ? 0.6 : 1)
          ring.material.uniforms.tint.value.setRGB(...plan.tint)
          ring.material.uniforms.seed.value = Math.random() * 30
          waves.push({ ring, at, t: 0 })
          continue
        }
        at.h -= plan.sink * d.t * dt * 6
        locate(at, state.yaw, sky, mesh.position)
        const ease = d.t * d.t
        mesh.rotation.set(d.home.x + 0.3 * plan.roll * ease, d.home.y, d.home.z + plan.roll * ease)
        if (!reduced) mesh.position.x += Math.sin(t * 31) * 0.12 * ease
        u.harm.value = 0.6 + 0.4 * d.t
        u.clock.value = reduced ? 0 : t
        // The lights and the cloak fail, slowly enough not to flash.
        u.pulse.value = 0.25 + 0.75 * (1 - d.t) * (reduced ? 1 : 0.6 + 0.4 * Math.sin(t * 9))
        u.fade.value = at.kind === 'veil' && !reduced ? Math.max(0, 0.42 * Math.sin(d.t * 9.4)) : 0
        if (d.t < d.next) continue
        burst({ ...at, off: spot(plan) }, plan.size * (0.16 + 0.16 * Math.random()), 0.9)
        cue('blast', at)
        d.next = d.t + (0.24 - 0.12 * d.t) / (plan.span / 1.9)
      }
      // The core of the story's Foundry burns faster as its time runs out.
      const core = state.stage === 'escape' && !hidden && state.contacts.find((c) => c.kind === 'core')
      burning = core ? burning - dt : 1
      if (core && burning <= 0) {
        burst({ ...core, off: spot(ends.foundry) }, 7 + 7 * Math.random(), 1.3)
        burning = 0.35 + 0.7 * Math.min(1, state.left / 42)
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i],
          u = w.ring.material.uniforms
        w.t += dt / 2.4
        if (hidden || w.t >= 1) {
          w.ring.visible = false
          waves.splice(i, 1)
          continue
        }
        u.age.value = w.t
        locate(w.at, state.yaw, sky, u.at.value)
      }
    },
  }
}
