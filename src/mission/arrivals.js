import * as T from 'three'
import { noise, light } from './phaser.js'

// Ships do not just appear. Each one drops out of its jump far away with a
// flash, streaks in and brakes to the place where the rules already have it.
const span = 1.7,
  gap = 0.28,
  kinds = new Set(['drone', 'ally', 'caller'])

export function createArrivals({ keep, onGlass, clip }) {
  const known = new Map()
  const ribbon = new T.PlaneGeometry(1, 2, 40, 1).translate(0.5, 0, 0),
    card = new T.PlaneGeometry(2, 2, 6, 6)
  const add = (geometry, uniforms, vertexShader, fragmentShader) => {
    const material = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...light })
    material.userData.animatedPanel = true
    return keep(new T.Mesh(geometry, material), 5)
  }
  const pool = Array.from({ length: 5 }, (_, i) => {
    const u = {
      from: { value: new T.Vector3() },
      to: { value: new T.Vector3() },
      age: { value: 0 },
      seed: { value: i * 3.9 },
      warm: { value: 1 },
    }
    const tail = { value: new T.Vector3() }
    const streak = add(
      ribbon,
      { ...u, from: tail },
      `
      uniform vec3 from,to;
      varying float along, across;
      ${onGlass}
      void main(){
        vec3 p=mix(from,to,position.x);
        vec3 side=normalize(cross(to-from,p-cameraPosition));
        along=position.x; across=position.y;
        // As wide on the glass at both ends, or the far one would vanish.
        gl_Position=glass(p+side*across*length(p-cameraPosition)*.011*(.35+.65*position.x));
      }`,
      `
      uniform float age, seed, warm;
      varying float along, across; varying vec2 pane;
      ${noise}
      void main(){
        ${clip}
        float d=abs(across), n=soft(vec2(along*16.+seed,across*3.));
        float fade=pow(along,1.6)*smoothstep(1.,.45,age)*smoothstep(0.,.08,age);
        vec3 tint=mix(vec3(.35,.75,1.),vec3(1.,.5,.2),warm);
        vec3 c=vec3(1.,.97,.93)*exp(-d*d*60.)*1.1+tint*exp(-d*4.5)*(.5+.7*n);
        gl_FragColor=vec4(c*fade*smoothstep(1.,.7,d),1.);
      }`,
    )
    const flash = add(
      card,
      u,
      `
      uniform vec3 from;
      varying vec2 q;
      ${onGlass}
      void main(){
        vec3 f=normalize(from-cameraPosition), r=normalize(cross(f,vec3(0.,1.,0.)));
        q=position.xy;
        gl_Position=glass(from+(r*q.x+cross(r,f)*q.y)*length(from-cameraPosition)*.075);
      }`,
      `
      uniform float age, warm;
      varying vec2 q, pane;
      void main(){
        ${clip}
        float d=length(q), t=min(1.,age/.6);
        vec3 tint=mix(vec3(.35,.75,1.),vec3(1.,.55,.25),warm);
        float glow=smoothstep(0.,.12,t)*pow(1.-t,1.6);
        vec3 c=vec3(1.,.96,.9)*exp(-d*d*120.)*1.3+tint*exp(-d*9.);
        // A flat flare, like the lens of the window would make.
        c+=tint*exp(-abs(q.y)*42.)*exp(-abs(q.x)*3.2)*.9;
        c+=tint*exp(-pow((d-.7*sqrt(t))*26.,2.))*.16;
        gl_FragColor=vec4(c*glow*smoothstep(1.,.7,d),1.);
      }`,
    )
    return { u, tail, streak, flash }
  })
  return {
    // How hard a ship brakes, from 1 to 0. Below 0 it is not here yet.
    braking(id) {
      const a = known.get(id)
      return !a || a.t >= 1 ? 0 : a.t < 0 ? -1 : 1 - a.t
    },
    // Moves a place on its way in. `out` holds the place the rules know.
    shift(id, out) {
      const a = known.get(id)
      if (!a || a.t >= 1) return out
      const left = Math.pow(1 - Math.max(0, a.t), 4)
      return out.set(out.x + (out.x * 4 + a.side) * left, out.y + a.rise * left, out.z * (1 + 4 * left))
    },
    // Calls `arrived` in the moment a ship drops out of its jump.
    begin(contacts, dt, hidden, reduced, arrived) {
      for (const id of known.keys()) if (!contacts.some((c) => c.id === id)) known.delete(id)
      if (hidden) return
      // Drones that a Foundry sends out leave through its hatch instead.
      const born = contacts.some((c) => c.kind === 'foundry')
      let queue = 0
      for (const c of contacts) {
        if (!kinds.has(c.kind)) continue
        const a = known.get(c.id)
        if (a) {
          if (a.t <= 0 && a.t + dt / span > 0) arrived(c)
          a.t += dt / span
        } else {
          const sign = c.id % 2 ? 1 : -1
          known.set(c.id, { t: reduced || born ? 1 : (-gap * queue++) / span, side: sign * (90 + (c.id % 3) * 45), rise: 60 + (c.id % 4) * 30, warm: Number(c.kind === 'drone') })
        }
      }
    },
    // `locate` writes where a contact is seen now.
    draw(contacts, locate, hidden) {
      let n = 0
      for (const c of hidden ? [] : contacts) {
        const a = known.get(c.id)
        if (!a || a.t < 0 || a.t >= 1 || n >= pool.length) continue
        const { u, tail, streak, flash } = pool[n++]
        streak.visible = flash.visible = true
        u.age.value = a.t
        u.warm.value = a.warm
        locate(c, u.to.value)
        // The end of the streak follows the ship at a distance.
        const now = a.t
        a.t = Math.max(0, now - 0.32)
        locate(c, tail.value)
        a.t = 0
        locate(c, u.from.value)
        a.t = now
      }
      for (; n < pool.length; n++) pool[n].streak.visible = pool[n].flash.visible = false
    },
  }
}
