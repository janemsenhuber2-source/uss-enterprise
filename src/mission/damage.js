import * as T from 'three'
import { alarm, sag } from '../alarm.js'

// What a hit does to the bridge itself: sparks from a torn conduit, smoke
// that thickens as the hull gives way, and lamps that sink for a moment.
// The light falls and returns once per hit and never twice within a second,
// so it stays far below the rate that can harm photosensitive players.
const spots = [
  // Where it breaks, and which way sparks and smoke leave.
  { at: [-2.42, 3.2, -3.7], way: [0.15, -0.55, 0.5] },
  { at: [2.42, 3.2, -3.7], way: [-0.15, -0.55, 0.5] },
  { at: [-3.06, 2.4, -5.88], way: [0.2, 0.1, 0.9] },
  { at: [3.06, 2.4, -5.88], way: [-0.2, 0.1, 0.9] },
  { at: [-1.62, 1.13, -1.9], way: [-0.45, 0.85, -0.2] },
  { at: [1.62, 1.13, -1.9], way: [0.45, 0.85, -0.2] },
  // In view from the front seats, also on the narrow screen of a phone. They
  // only throw sparks, because smoke there would hide the opponents.
  { at: [-1.25, 2.76, -6.12], way: [-0.1, -0.1, 0.9], station: 'helm', clear: true },
  { at: [-1.2, 1.12, -1.95], way: [-0.1, 1.1, -0.2], station: 'helm', clear: true },
  { at: [1.25, 2.76, -6.12], way: [0.1, -0.1, 0.9], station: 'tactical', clear: true },
  { at: [1.2, 1.12, -1.95], way: [0.1, 1.1, -0.2], station: 'tactical', clear: true },
  { at: [6.05, 1.95, -3.42], way: [-0.8, 0.2, 0.3], station: 'science' },
  { at: [5.8, 1.95, 3.9], way: [-0.7, 0.2, -0.4], station: 'engineering' },
]
const sparks = 46,
  puffs = 9

// Each quad carries its corner and four random numbers.
function quads(count, random) {
  const corner = [],
    luck = [],
    index = []
  for (let i = 0; i < count; i++) {
    const four = [random(), random(), random(), random()]
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.push(x, y, i / count)
      luck.push(...four)
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((n) => n + i * 4))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(corner, 3))
  g.setAttribute('luck', new T.Float32BufferAttribute(luck, 4))
  g.setIndex(index)
  return g
}

export function createDamage(scene, reduced, random = Math.random) {
  const root = new T.Group()
  root.name = 'Bridge damage'
  scene.add(root)
  const showers = quads(sparks, random),
    clouds = quads(puffs, random)
  function part(geometry, order, options) {
    const m = new T.ShaderMaterial({
      ...options,
      uniforms: { way: { value: new T.Vector3() }, age: { value: 0 }, power: { value: 0 }, alarm },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: T.DoubleSide,
    })
    // The software renderer draws these over its cached picture of the room.
    m.userData.animatedPanel = true
    const mesh = new T.Mesh(geometry, m)
    mesh.frustumCulled = mesh.visible = false
    mesh.renderOrder = order
    root.add(mesh)
    return mesh
  }
  const shower = () => part(showers, 21, {
    vertexShader: `
      attribute vec4 luck; uniform vec3 way; uniform float age, power;
      varying vec2 q; varying float heat, halo;
      vec3 path(vec3 v,float t){
        float slow=(1.-exp(-1.8*t))/1.8;
        return v*slow+vec3(0.,-2.6*t*t,0.);
      }
      void main(){
        q=position.xy; halo=step(position.z,.001);
        vec3 origin=modelMatrix[3].xyz;
        if(halo>.5){
          // The first quad is the soft glow of the arc itself.
          heat=(1.-exp(-age*14.))*exp(-age*3.4)*power;
          vec4 v=viewMatrix*vec4(origin,1.);
          v.xy+=q*.6;
          gl_Position=projectionMatrix*v;
          return;
        }
        float t=age-luck.w*.38;
        float life=.45+.85*luck.z;
        heat=t<0.||t>life?0.:(1.-t/life)*power;
        t=max(t,0.);
        float turn=luck.x*6.283, lift=luck.y*2.-1.;
        vec3 v=way*(1.+2.*luck.z)+vec3(cos(turn)*sqrt(1.-lift*lift),lift,sin(turn)*sqrt(1.-lift*lift))*(.5+1.1*luck.w);
        vec3 a=origin+path(v,t), b=origin+path(v,max(0.,t-.055));
        vec3 side=normalize(cross(a-b+vec3(0.,.0001,0.),a-cameraPosition));
        gl_Position=projectionMatrix*viewMatrix*vec4(mix(b,a,q.y*.5+.5)+side*q.x*(.0016+.0017*distance(a,cameraPosition))*step(.001,heat),1.);
      }`,
    fragmentShader: `
      varying vec2 q; varying float heat, halo;
      void main(){
        vec3 c;
        if(halo>.5) c=vec3(1.,.62,.3)*exp(-dot(q,q)*5.)*(1.-smoothstep(.7,1.,length(q)))*heat*.55;
        else c=mix(vec3(1.2,.36,.06),vec3(1.4,1.1,.7),heat)*heat*(1.-q.x*q.x)*(.35+.65*(q.y*.5+.5));
        gl_FragColor=vec4(c,1.);
      }`,
    blending: T.AdditiveBlending,
  })
  const cloud = () => part(clouds, 20, {
    vertexShader: `
      attribute vec4 luck; uniform vec3 way; uniform float age;
      varying vec2 q; varying float thick, seed, t;
      void main(){
        q=position.xy; seed=luck.x*9.;
        t=fract(position.z+age*.11);
        vec3 drift=way*.55*(1.-exp(-2.2*t))+vec3((luck.y-.5)*.3,way.y<0.?-.05:.62*t,(luck.z-.5)*.3)*(.4+t);
        vec4 v=modelViewMatrix*vec4(drift,1.);
        float turn=luck.w*6.283+t*(luck.y-.5)*2.;
        v.xy+=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q*(.09+.4*t);
        thick=smoothstep(0.,.14,t)*pow(1.-t,1.5)*smoothstep(.25,.9,-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec2 q; varying float thick, seed, t; uniform float power, alarm;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1))+seed)*43758.5); }
      float soft(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float n=soft(q*2.1+t)*.6+soft(q*5.3-t)*.4;
        float body=smoothstep(1.,.15,length(q)+(n-.5)*.8);
        vec3 c=mix(vec3(.3,.32,.36),vec3(.3,.15,.14),alarm)*(.55+.9*n);
        gl_FragColor=vec4(c,body*thick*power*.8);
        #include <colorspace_fragment>
      }`,
  })
  const showersLive = Array.from({ length: 3 }, shower),
    cloudsLive = Array.from({ length: 3 }, cloud)
  const place = (mesh, spot) => {
    mesh.position.set(...spot.at)
    mesh.material.uniforms.way.value.set(...spot.way)
    mesh.userData.spot = spot
    mesh.visible = true
  }
  // Seconds for the light to sink and to return.
  const [fall, back] = reduced ? [0.5, 1.6] : [0.16, 1.1]
  let rest = 9,
    dip = 9,
    depth = 0,
    hiss = 3
  const pick = (station) => {
    const near = spots.filter((s) => s.station === station)
    const from = near.length ? near : spots.slice(0, 6)
    return from[Math.floor(random() * from.length)]
  }
  function burst(spot, power) {
    if (reduced) return
    const mesh = showersLive.find((m) => !m.visible)
    if (!mesh) return
    place(mesh, spot)
    mesh.material.uniforms.age.value = 0
    mesh.material.uniforms.power.value = power
  }
  // Smoke stays a while after a hit. A place that already smokes goes on.
  function smoke(spot, seconds) {
    const mesh = cloudsLive.find((m) => m.visible && m.userData.spot === spot) || cloudsLive.find((m) => !m.visible)
    if (!mesh) return
    if (!mesh.visible) {
      place(mesh, spot)
      mesh.material.uniforms.power.value = 0
      mesh.userData.left = 0
    }
    mesh.userData.left = Math.max(mesh.userData.left, seconds)
  }
  const damage = {
    get active() {
      return sag.value > 0 || [...showersLive, ...cloudsLive].some((m) => m.visible)
    },
    hit(strength, station) {
      if (rest < 0.4) return
      rest = 0
      const spot = pick(station)
      burst(spot, 0.6 + 0.4 * strength)
      smoke(spot.clear ? spots[spot.at[0] < 0 ? 4 : 5] : spot, 5 + 6 * strength)
      if (dip < fall + back) return
      dip = 0
      depth = strength * (reduced ? 0.3 : 1)
    },
    // Returns true when a loose cable spits sparks on its own.
    tick(dt, hull, fighting, station) {
      rest += dt
      dip += dt
      sag.value = dip < fall ? depth * (dip / fall) : depth * Math.max(0, 1 - (dip - fall) / back) ** 2
      for (const m of showersLive) {
        if (!m.visible) continue
        const { age } = m.material.uniforms
        m.visible = (age.value += dt) < 1.7
      }
      for (const m of cloudsLive) {
        if (!m.visible) continue
        const { age, power } = m.material.uniforms
        m.userData.left -= dt
        age.value += dt * (reduced ? 0.25 : 1)
        power.value += ((m.userData.left > 0 ? 1 : 0) - power.value) * (1 - Math.exp(-dt * (m.userData.left > 0 ? 1.4 : 0.5)))
        m.visible = m.userData.left > 0 || power.value > 0.02
      }
      if (!fighting || hull > 45 || hull <= 0) return false
      smoke(spots[4], 1)
      if (hull > 25) return false
      smoke(spots[1], 1)
      if ((hiss -= dt) > 0) return false
      hiss = 4 + 5 * random()
      burst(pick(station), 0.55)
      return !reduced
    },
    reset() {
      for (const m of [...showersLive, ...cloudsLive]) m.visible = false
      dip = rest = 9
      depth = sag.value = 0
    },
  }
  return damage
}
