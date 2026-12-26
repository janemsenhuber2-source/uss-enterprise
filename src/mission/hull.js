import * as T from 'three'
import { scars, scarred } from '../scars.js'
import { noise } from './phaser.js'

// Turns the state of the hull into burns on the deck ahead of the window. The
// weaker the hull, the more there are, and repairs close them again.
const places = [[0.2, 41], [-0.27, 47], [0.03, 34], [0.4, 50], [-0.12, 55], [-0.42, 38]]
const level = (x, z) => -1.12 - 0.105 * Math.hypot(x, z) - 0.00085 * x * x

export function createHull({ keep, onGlass, clip }) {
  const spots = places.map(([a, r], i) => ({ x: Math.sin(a) * r, z: -Math.cos(a) * r, full: 3.5 + ((i * 7) % 4) * 0.45, size: 0, heat: 0 }))
  const card = new T.PlaneGeometry(2, 2, 6, 10).translate(0, 1, 0)
  const plumes = spots.map((spot, i) => {
    const material = new T.ShaderMaterial({
      uniforms: { at: { value: new T.Vector3(spot.x, level(spot.x, spot.z), spot.z) }, heat: { value: 0 }, time: { value: 0 }, seed: { value: i * 5.7 } },
      vertexShader: `
        uniform vec3 at;
        varying vec2 q;
        ${onGlass}
        void main(){
          vec3 f=normalize(vec3(at.x,0.,at.z)), r=vec3(-f.z,0.,f.x);
          q=vec2(position.x,position.y*.5);
          gl_Position=glass(at+r*(position.x*3.4+position.y*position.y*.7)+vec3(0.,position.y*4.2,0.));
        }`,
      fragmentShader: `
        uniform float heat, time, seed;
        varying vec2 q, pane;
        ${noise}
        void main(){
          ${clip}
          float y=q.y, n=soft(vec2(q.x*2.4+seed,y*3.4-time*1.1))*.6+soft(vec2(q.x*5.5-seed,y*8.-time*2.1))*.4;
          float wide=.16+.6*y;
          float body=smoothstep(wide,wide*.25,abs(q.x+(n-.5)*.35*y)+(n-.5)*.3);
          float a=body*smoothstep(1.,.25,y)*smoothstep(0.,.05,y)*(.35+.8*n)*min(1.,heat*2.4)*.85;
          float fire=body*exp(-y*13.)*heat*(.5+n);
          vec3 c=mix(vec3(.13,.12,.12),vec3(.05,.05,.06),y)*a;
          c+=vec3(1.,.34,.06)*fire*1.5+vec3(1.,.8,.45)*fire*fire*.8;
          gl_FragColor=vec4(c,a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      side: T.DoubleSide,
      toneMapped: false,
    })
    material.userData.animatedPanel = true
    return keep(new T.Mesh(card, material), 6)
  })
  let last = null,
    clock = 0
  return {
    update(dt, hull, hidden, reduced) {
      if (!reduced) clock = (clock + dt) % 600
      const wanted = Math.min(spots.length, Math.ceil((100 - Math.max(0, hull)) / 15))
      const struck = last !== null && hull < last - 2
      last = hull
      let moving = false
      spots.forEach((spot, i) => {
        const open = i < wanted
        if (open && !spot.size) spot.heat = struck ? 1 : 0
        // Another hit stirs up the newest burn.
        else if (struck && i === wanted - 1) spot.heat = 1
        const goal = open ? spot.full : 0
        if (spot.size !== goal) {
          const step = dt * (open ? 12 : 1.6)
          spot.size = goal > spot.size ? Math.min(goal, spot.size + step) : Math.max(goal, spot.size - step)
          moving = true
        }
        spot.heat = spot.heat > 0.01 ? spot.heat * Math.exp(-dt / 6) : 0
        // A ship close to its end keeps smoldering.
        if (open && hull < 30 && i >= wanted - 2) spot.heat = Math.max(spot.heat, 0.22)
        if (spot.heat) moving = true
        scars.value[i].set(spot.x, spot.z, spot.size, spot.heat)
        const plume = plumes[i]
        plume.visible = open && spot.heat > 0.02 && !hidden
        plume.material.uniforms.heat.value = spot.heat
        plume.material.uniforms.time.value = clock
      })
      scarred.value = spots.reduce((n, spot, i) => (spot.size ? i + 1 : n), 0)
      return moving
    },
  }
}
