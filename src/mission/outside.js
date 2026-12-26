import * as T from 'three'
import { span } from '../layout.js'
import { feeding, wrap } from './encounter.js'
import { createFleet, createView, skins } from './fleet.js'
import { createJet, fire } from './jets.js'
import { createBarrier } from './barrier.js'
import { createWards } from './wards.js'
import { createPhaser } from './phaser.js'
import { lens, lensAt } from '../bending.js'
import { createArrivals } from './arrivals.js'
import { createDemise } from './demise.js'
import { createHull } from './hull.js'
import { createSalvo } from './salvo.js'
import { createSmoke } from './smoke.js'
import { createIce, revealed } from './ice.js'
import { createScope } from './scope.js'
import { createShapes, createShards } from './shapes.js'
import { air, createWeather } from './weather.js'

// Contacts live in their own space beyond the bow, ten units per kilometer.
// The painted sky is a pane of glass, so every vertex is pulled along its
// line of sight onto that pane. The picture keeps its true perspective, and
// the consoles and the window frame still cover it.
const scale = 10
const onGlass = /* glsl */ `
  varying vec2 pane;
  vec4 glass(vec3 p){
    vec3 ray=p-cameraPosition;
    if(ray.z>-.5) { pane=vec2(9.); return vec4(0.,0.,2.,1.); }
    float lift=.03+.05/(1.+length(ray)*.05);
    float plane=${(-5.19 * span).toFixed(4)}+lift;
    float k=(plane-cameraPosition.z)/ray.z;
    float x=cameraPosition.x+ray.x*k;
    plane+=.49*pow(min(1.,abs(x)/${(3.94 * span).toFixed(4)}),2.);
    k=(plane-cameraPosition.z)/ray.z;
    vec3 q=cameraPosition+ray*k;
    pane=vec2(q.x/${(3.88 * span).toFixed(4)},(q.y-1.692)/1.29);
    return projectionMatrix*viewMatrix*vec4(q,1.);
  }
`
const clip = 'if(max(abs(pane.x),abs(pane.y))>1.) discard;'

export function createOutside(scene) {
  const root = new T.Group()
  root.name = 'Contacts'
  scene.add(root)
  const view = createView(root, onGlass, clip)
  const pulse = { value: 0 }
  const harm = { value: 0 }
  // With reduced motion explosions come without their white flash.
  const calm = { value: 0 }
  const scrap = createShards(['#7a3d24', '#a39880', '#2b2b30', '#8c5a38'], 71)
  const solid = new T.ShaderMaterial({
    uniforms: { pulse, harm, ...air },
    vertexShader: `
      attribute vec4 tint; attribute vec2 hull;
      varying vec4 paint; varying vec2 build; varying vec3 n, toEye, shape, face;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        paint=tint; build=hull; shape=position; face=normal;
        n=mat3(modelMatrix)*normal; toEye=cameraPosition-p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float pulse, harm; uniform vec3 sun; uniform vec4 haze;
      varying vec4 paint; varying vec2 build; varying vec3 n, toEye, shape, face;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      float soft(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      // Seams between plates, faded out before they get thinner than a pixel.
      float seam(vec2 f,vec2 w,float wide){
        vec2 d=min(f,1.-f);
        vec2 s=smoothstep(vec2(0.),wide+w*1.2,d);
        return min(s.x,s.y);
      }
      void main(){
        vec3 N=normalize(n), V=normalize(toEye);
        if(dot(N,V)<0.) N=-N;
        float ndv=max(0.,dot(N,V));
        vec3 c;
        if(paint.a>.5){
          float glow=paint.a>1.5?pulse:paint.a;
          c=paint.rgb*max(.02,.25+1.9*glow)*(.55+.6*ndv)+vec3(1.,.93,.82)*max(0.,glow)*pow(ndv,5.)*.55;
          if(build.y>0.){
            // A furnace: white at the heart, red and mottled toward its wall.
            float r=length(shape.xy)/build.y;
            float heat=(1.-.85*smoothstep(.05,1.,r))*(.65+.6*soft(shape.xy*2.3+pulse*3.))*max(.05,.1+glow);
            c=vec3(1.7,.42,.09)*heat+vec3(1.,.75,.4)*pow(heat,3.)*.5;
          }
        }else{
          // Flat plates in the coordinates of the ship, from its nearest side.
          vec3 a=abs(face);
          vec2 q=a.x>a.y&&a.x>a.z?shape.zy:a.y>a.z?shape.xz:shape.xy;
          vec2 u=q/build.x;
          vec2 w=fwidth(q/build.x);
          float near=1.-smoothstep(.22,.8,max(w.x,w.y));
          u=u*.62+.31;
          vec2 cell=floor(u);
          float id=hash(cell);
          float line=seam(fract(u),w,.018);
          if(id>.45) line=min(line,.5+.5*seam(fract(u*(id>.72?vec2(2.,1.):vec2(1.,3.))),w*3.,.03));
          float wear=soft(q*1.7+7.)*.6+soft(q*6.3)*.4;
          vec3 base=paint.rgb*mix(1.,(.88+.2*id)*(.66+.34*line),near);
          base*=.62+.62*wear;
          float gloss=mix(.35,.15+.7*hash(cell+17.),near)*(.4+.8*wear);
          // Hits burn patches into the hull, with embers along their edges.
          float burn=soft(shape.xy*1.9+shape.z*1.3+3.)*.65+soft(shape.yz*5.1+shape.x)*.35;
          float scar=harm>0.?smoothstep(.07,-.07,burn-harm*.56):0.;
          float ember=harm>0.?exp(-pow((burn-harm*.56)*48.,2.)):0.;
          base*=1.-.78*scar;
          gloss*=1.-.8*scar;
          vec3 L=normalize(vec3(-.62,.56,.55)), back=normalize(vec3(.66,.24,-.71));
          float key=max(0.,dot(N,L));
          vec3 H=normalize(L+V);
          float sheen=pow(max(0.,dot(N,H)),14.+70.*gloss)*gloss*(1.+2.*gloss);
          float edge=pow(1.-ndv,4.);
          vec3 sky=mix(vec3(.012,.02,.04),vec3(.05,.085,.15),N.y*.5+.5);
          c=base*(sky*1.7+vec3(1.62,1.5,1.34)*sun*key)+vec3(1.,.93,.82)*sun*sheen*step(.001,key)*.8;
          c+=(base*.7+.05)*vec3(.24,.44,.82)*max(0.,dot(N,back))*.9;
          c+=vec3(.12,.22,.36)*edge*.55;
          c+=vec3(1.4,.36,.07)*ember*smoothstep(.42,.8,soft(q*5.+pulse*.6));
          if(build.y>0.&&hash(floor(u*vec2(4.,2.))+31.)<build.y&&abs(face.y)<.75&&near>.05){
            vec2 f=abs(fract(u*vec2(4.,2.))-.5);
            float pane2=(1.-smoothstep(.2,.2+w.x*3.+.03,f.x))*(1.-smoothstep(.16,.16+w.y*2.+.03,f.y));
            c=mix(c,vec3(1.,.8,.48)*(.75+.7*hash(floor(u*vec2(4.,2.)))),pane2*near);
          }
        }
        c=mix(c,haze.rgb,haze.a*(1.-exp(-length(toEye)*.016)));
        gl_FragColor=vec4(c,1.);
      }`,
    side: T.DoubleSide,
    toneMapped: false,
  })
  solid.userData.animatedPanel = true
  // Wreckage shares the look of the hulls but every piece flies on its own.
  const rubble = solid.clone()
  rubble.vertexShader = solid.vertexShader
    .replace('attribute vec2 hull;', 'attribute vec2 hull; attribute vec4 fling; attribute vec3 center; uniform float age;')
    .replace('void main(){', `
      mat3 roll(vec3 a,float r){
        float c=cos(r), s=sin(r), k=1.-c;
        return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);
      }
      void main(){
        mat3 tumble=roll(normalize(fling.yzx+.01),fling.w*age);
        float left=1.-smoothstep(.7,1.,age);
        vec3 local=center+fling.xyz*(1.-exp(-1.4*age))+tumble*(position-center)*left;`)
    .replace('vec4(position,1.)', 'vec4(local,1.)')
    .replace('mat3(modelMatrix)*normal', 'mat3(modelMatrix)*(tumble*normal)')
  rubble.fragmentShader = solid.fragmentShader
    .replace('void main(){', 'uniform float age;\n      void main(){')
    .replace('gl_FragColor=', 'c+=vec3(1.5,.42,.09)*pow(1.-age,4.)*soft(shape.xy*4.+shape.z*3.);\n        gl_FragColor=')
  const debris = Array.from({ length: 4 }, () => {
    const m = rubble.clone()
    m.uniforms = { pulse, ...air, harm: { value: 0 }, age: { value: 0 } }
    m.userData.animatedPanel = true
    return sail(new T.Mesh(scrap, m))
  })
  // Ships, rocks and wreckage share one space with true depth.
  function sail(mesh) {
    mesh.frustumCulled = false
    mesh.visible = false
    view.scene.add(mesh)
    return mesh
  }
  function keep(mesh, order) {
    mesh.renderOrder = order
    mesh.frustumCulled = false
    mesh.visible = false
    root.add(mesh)
    return mesh
  }
  const shapes = createShapes()
  const fleet = createFleet()
  const weather = createWeather(root, onGlass, clip, fleet, sail)
  const size = { marker: 1.2 }
  const hulls = Array.from({ length: 8 }, () => sail(new T.Mesh(shapes.marker, solid)))
  const ships = Array.from({ length: 8 }, () => sail(fleet.mesh()))
  // Every ship carries the plumes of its own engines.
  const jets = new Map()
  function burn(mesh, skin, drive, dt, t) {
    let jet = jets.get(mesh)
    if (!jet) {
      jets.set(mesh, (jet = createJet()))
      mesh.add(jet.mesh)
    }
    jet.burn(skin.model, fire(skin), drive, dt, t)
  }
  // The two leaves of the Foundry's hatch turn on hinges beside the furnace.
  const hinge = [1.98, 0, 1.27, 1.75]
  let hatch = 0,
    patrolling = false
  const wrecks = Array.from({ length: 6 }, () => sail(fleet.mesh()))
  const sturdy = new Set(['drone', 'veil', 'foundry'])

  // Beams are ribbons between two points, turned toward the eye.
  const ribbon = new T.PlaneGeometry(1, 2, 32, 1).translate(0.5, 0, 0)
  function beam(color, width) {
    const m = new T.ShaderMaterial({
      uniforms: {
        from: { value: new T.Vector3() },
        to: { value: new T.Vector3() },
        color: { value: new T.Color(color) },
        width: { value: width },
        power: { value: 1 },
      },
      vertexShader: `
        uniform vec3 from,to; uniform float width;
        varying float across;
        ${onGlass}
        void main(){
          vec3 p=mix(from,to,position.x);
          vec3 side=normalize(cross(to-from,p-cameraPosition));
          across=position.y;
          gl_Position=glass(p+side*across*width);
        }`,
      fragmentShader: `
        uniform vec3 color; uniform float power;
        varying float across; varying vec2 pane;
        void main(){
          ${clip}
          float d=abs(across);
          vec3 c=color*exp(-d*3.4)*1.5+vec3(1.)*exp(-d*13.);
          gl_FragColor=vec4(c*power*(1.-d),1.);
        }`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      toneMapped: false,
    })
    m.userData.animatedPanel = true
    return keep(new T.Mesh(ribbon, m), 8)
  }
  const gun = createPhaser({ keep, onGlass, clip })
  const supply = beam('#7dffd0', 0.34)
  // Ships that fly off and finds that come aboard have left the rules already.
  const mover = sail(fleet.mesh())
  let trip = null
  const loot = sail(fleet.mesh())
  const cutter = beam('#7dffd0', 0.3)
  let cutterAge = 9,
    cut = null
  const salvo = createSalvo({ keep, onGlass, clip })
  const arrivals = createArrivals({ keep, onGlass, clip })
  const deck = createHull({ keep, onGlass, clip })
  const covers = Array.from({ length: 4 }, () => beam('#5fd4ff', 0.16))

  // 0 is an explosion, 1 the target bracket, 2 a ripple on the shields.
  const card = new T.PlaneGeometry(2, 2, 16, 16)
  function flare(mode) {
    const m = new T.ShaderMaterial({
      uniforms: { at: { value: new T.Vector3() }, size: { value: 1 }, age: { value: 0 }, mode: { value: mode }, seed: { value: 0 }, calm },
      vertexShader: `
        uniform vec3 at; uniform float size;
        varying vec2 q;
        ${onGlass}
        void main(){
          vec3 f=normalize(at-cameraPosition);
          vec3 r=normalize(cross(f,vec3(0.,1.,0.)));
          q=position.xy;
          gl_Position=glass(at+(r*q.x+cross(r,f)*q.y)*size);
        }`,
      fragmentShader: `
        uniform float age,mode,seed,calm;
        varying vec2 q, pane;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1))+seed)*43758.5); }
        float soft(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
        }
        void main(){
          ${clip}
          float d=length(q), a=atan(q.y,q.x);
          vec3 c;
          if(mode<.5){
            // A fireball that billows out, cools to red and tears into wisps.
            float r=.12+.46*sqrt(age);
            vec2 w=q/(.35+.65*sqrt(age));
            float n=soft(w*4.)*.5+soft(w*8.7+age*2.)*.3+soft(w*19.-age*3.)*.2;
            float body=smoothstep(r,r*.3,d+(n-.5)*(.5+1.1*age)*r);
            float heat=body*(.35+1.3*n)*pow(1.-age,1.35)*1.7;
            c=vec3(1.5,.3,.05)*heat+vec3(1.1,.75,.25)*heat*heat*.75+vec3(.5,.65,.8)*pow(heat,4.)*.18;
            c+=vec3(1.,.95,.85)*exp(-d*7.)*max(0.,1.-age*5.)*2.6*(1.-.85*calm);
            // One thin shock front, uneven like the hull that burst.
            float edge=1.05*(1.-exp(-2.6*age));
            c+=vec3(.55,.75,1.)*exp(-pow((d-edge)*34.,2.))*pow(1.-age,2.5)*(.25+.6*soft(vec2(a*2.2,1.)));
            // Sparks, one in each slice of the circle.
            for(int k=0;k<2;k++){
              float slices=19.+12.*float(k), s=(a/6.28318+.5)*slices, id=floor(s);
              float reach=(.35+.62*hash(vec2(id,7.+float(k))))*(1.-exp(-3.2*age));
              float across=abs(fract(s)-.5-.3*(hash(vec2(id,3.))-.5))*6.28318/slices*d;
              float tail=smoothstep(reach-.16*(1.-age),reach,d)*step(d,reach);
              c+=vec3(1.,.66,.28)*tail*exp(-across*170.)*(1.-age)*1.8;
            }
          }else if(mode<1.5){
            vec2 b=abs(q);
            float line=step(.9,max(b.x,b.y))*step(.56,min(b.x,b.y))*step(max(b.x,b.y),.985);
            // Ready to fire also shows as four arrows pointing at the target.
            float inward=max(b.x,b.y), across=min(b.x,b.y);
            line=max(line,age*step(.62,inward)*step(inward,.86)*step(across,(inward-.62)*.42));
            c=mix(vec3(.45,.9,1.),vec3(1.,.55,.3),age)*line*.95;
          }else if(mode>4.5){
            // A muzzle that heats up inside a ring that closes on it.
            float edge=.9-.62*age;
            c=vec3(1.,.72,.3)*exp(-pow((d-edge)*26.,2.))*.8*min(1.,age*4.);
            c+=vec3(1.,.5,.16)*exp(-d*(13.-5.*age))*1.5*age+vec3(1.,.9,.7)*exp(-d*26.)*age;
          }else if(mode>3.5){
            // Two folded curtains of plasma with threads running along them.
            float bend=.16*sin(q.x*4.+age*2.1)+.07*sin(q.x*9.-age*3.4);
            float thread=.55+.45*sin(q.x*31.+sin(q.y*13.+age)*2.6-age*5.);
            float a1=exp(-pow((q.y-bend)*4.6,2.)),a2=exp(-pow((q.y+.34+bend*.7)*6.5,2.));
            c=(vec3(.1,.95,.62)*a1*(.45+.55*thread)+vec3(.95,.3,.55)*a2*thread*.8)*smoothstep(1.,.35,abs(q.x))*.85;
          }else if(mode>2.5){
            float halo=exp(-d*(9.-5.*age));
            float spokes=pow(.5+.5*sin(a*5.+age*19.),6.)*exp(-d*4.);
            c=(vec3(.7,.4,1.)*(halo+.5*spokes)+vec3(1.)*exp(-d*(26.-14.*age)))*(.25+1.5*age);
          }else{
            float wave=exp(-pow((d-age)*7.,2.));
            float weave=.55+.45*sin(q.x*38.)*sin(q.y*38.+q.x*12.);
            c=vec3(.2,.7,1.)*(wave*weave+.4*exp(-d*7.)*(1.-age))*(1.-age)*1.3;
          }
          gl_FragColor=vec4(c*smoothstep(1.45,1.,d*(mode>3.5||(mode<1.5&&mode>.5)?.7:1.45)),1.);
        }`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
    m.userData.animatedPanel = true
    return keep(new T.Mesh(card, m), 7)
  }
  const bracket = flare(1)
  const charge = flare(3)
  const muzzles = Array.from({ length: 4 }, () => flare(5))
  const front = flare(4)
  const blasts = Array.from({ length: 9 }, () => flare(0))
  const ripples = Array.from({ length: 4 }, () => flare(2))
  const live = []
  let lanceFrom = null,
    lanceWide = 0
  // Who the phasers hit, and how far in front of it a shell stopped them.
  let aimed = null,
    stop = 0

  function locate(c, yaw, sky, out) {
    const a = wrap(Math.atan2(c.x, c.y) - yaw) - sky.x
    const r = Math.max(2.4, Math.hypot(c.x, c.y) * scale)
    return arrivals.shift(c.id, out.set(Math.sin(a) * r, 1.7 + c.h * scale * 0.55 - sky.y * r, -Math.cos(a) * r))
  }
  // An echo is the freighter or ice, but only the scan shows which.
  const skinOf = (c) => skins[c.kind === 'echo' ? (c.real ? 'freighter' : 'ice') : c.look || c.role || c.kind]
  const scope = createScope({ root, fleet, skinOf })
  const ice = createIce({ keep, sail, fleet, locate, onGlass, clip })
  const demise = createDemise({ keep, onGlass, clip, wrecks, fleet, locate, burst: (at, size, span) => burst(blasts, at, size, span), scatter })
  const shelter = createWards({ sail, locate })
  const barrier = createBarrier({ keep, onGlass, clip })
  // Remembered so that a hit between two frames lands where its shot came from.
  const eye = { yaw: 0, sky: { x: 0, y: 0 } }
  const smoke = createSmoke({ sail, locate })
  let pictured = false
  const point = new T.Vector3()
  function burst(pool, at, size, span) {
    const mesh = pool.find((m) => !m.visible) || pool[0]
    mesh.material.uniforms.size.value = size
    mesh.material.uniforms.seed.value = Math.random() * 9
    mesh.visible = true
    const old = live.findIndex((l) => l.mesh === mesh)
    if (old >= 0) live.splice(old, 1)
    live.push({ mesh, at, t: 0, span })
  }
  // Leaves the pieces of a ship behind, drifting where it broke up. A ship from
  // the fleet comes apart along its own plates.
  function scatter(contact, turned) {
    // The Foundry of the story loses plates but holds together as it burns.
    const skin = contact.kind === 'foundry' && !patrolling ? null : skins[contact.role || contact.kind],
      pool = skin ? wrecks : debris
    const mesh = pool.find((m) => !m.visible) || pool[0]
    const old = live.findIndex((l) => l.mesh === mesh)
    if (old >= 0) live.splice(old, 1)
    if (skin) {
      fleet.dress(mesh, skin)
      const u = mesh.material.uniforms
      u.harm.value = 0.75
      u.leaf.value.set(...hinge)
      u.open.value = skin.model === 'foundry' ? hatch : 0
      const last = ships.find((m) => m.userData.id === contact.id)
      if (turned || last) mesh.rotation.copy(turned || last.rotation)
    } else mesh.scale.setScalar(contact.kind === 'foundry' ? 2.7 : 1)
    mesh.visible = true
    live.push({ mesh, at: contact, t: 0, span: contact.kind === 'drone' ? 3.4 : 4.6 })
  }
  const home = new T.Vector3(0, -3.6, -25)
  function travel(state, dt, t, sky, reduced) {
    const { c } = trip
    trip.t += dt
    const skin = skins[c.look || c.kind],
      s = skin.size
    fleet.dress(mover, skin)
    burn(mover, skin, trip.aboard ? 0 : Math.min(1.3, 0.2 + 1.5 * trip.speed), dt, reduced ? 0 : t)
    if (trip.aboard) {
      const k = Math.min(1, trip.t / 2.4)
      locate(c, state.yaw, sky, mover.position).lerp(home, k * k * (3 - 2 * k))
      mover.scale.setScalar(s * (1 - 0.7 * k * k))
      mover.rotation.set(0.4 * k + 0.3, 0.5 + k, 0.9 * (1 - k))
      if (k === 1) trip = null
      return
    }
    // Both ways to see a heading: from the bow of this ship, and as a turn of
    // the model, whose own bow points toward the window at zero.
    const k = Math.min(1, Math.max(0, trip.t) / 4.5)
    const start = c.kind === 'liner' ? 1.02 : 0.85
    const heading = trip.yaw + Math.PI - (start + (2.72 - start) * k * k * (3 - 2 * k))
    if (trip.t > 0) trip.speed = Math.min(0.7, trip.speed + 0.09 * dt)
    c.x += Math.sin(heading) * trip.speed * dt
    c.y += Math.cos(heading) * trip.speed * dt
    c.h += (0.62 - c.h) * Math.min(1, dt * 0.25)
    locate(c, state.yaw, sky, mover.position)
    const lean = Math.sin(Math.PI * k) * 0.22
    mover.rotation.set(0.1 * (1 - k), Math.PI - wrap(heading - state.yaw), 0.1 * (1 - k) - lean)
    const jump = Math.max(0, (trip.t - 8.5) / 0.5)
    if (reduced) mover.scale.setScalar(s * Math.max(0.001, 1 - jump))
    else mover.scale.set(s * Math.max(0.05, 1 - jump), s * Math.max(0.05, 1 - jump), s * (1 + 9 * jump * jump))
    if (jump < 1) return
    if (!reduced) burst(ripples, { ...c }, 5, 0.5)
    mover.visible = false
    trip = null
  }
  return {
    phaser(contact, destroyed) {
      const last = ships.find((m) => m.userData.id === contact.id)
      const slow = destroyed && (contact.kind === 'veil' || (contact.kind === 'foundry' && patrolling)) && demise.begin(contact, last)
      if (destroyed && !slow) scatter(contact)
      gun.fire()
      stop = 0
      aimed = contact
      if (slow) burst(blasts, contact, 6, 1)
      else if (destroyed) burst(blasts, contact, { foundry: 25, veil: 15, slag: 8, mine: 9 }[contact.kind] || 11, contact.kind === 'foundry' ? 2.8 : 1.9)
    },
    // A shell stops the beams before they reach the ship.
    deflect(contact) {
      stop = shelter.strike(contact)
      if (stop) gun.deflect()
    },
    // The friendly drone cuts into an opponent.
    help(from, contact) {
      cutterAge = 0
      cut = { from, to: contact }
      burst(blasts, contact, 2.4, 0.5)
    },
    lance(contact, dodged) {
      salvo.lance()
      lanceFrom = contact
      lanceWide = dodged ? 22 : 0
    },
    collapse(contacts) {
      for (const c of contacts) {
        burst(blasts, c, c.kind === 'foundry' ? 24 : 9, c.kind === 'foundry' ? 2.8 : 1.6)
        scatter(c)
      }
    },
    // The ship turns its bow away from the window, speeds up and jumps.
    depart(contact, yaw, wait = 0) {
      trip = { c: { ...contact }, t: -wait, yaw, speed: 0 }
    },
    // A beam pulls the find below the window, where the hangar is.
    fetch(contact) {
      trip = { c: { ...contact }, t: 0, aboard: true }
    },
    // The Foundry burns out slowly, for whoever turns around to look.
    farewell(contact) {
      // Raised a little, so that the hull does not stand in front of it.
      burst(blasts, { ...contact, h: 6 }, 130, 50)
    },
    // The star of Caelum pulses, and its light runs out past the ship.
    pulse() {
      weather.pulse()
      this.ripple()
    },
    // The shields stop a blow. Without a sender it comes from ahead.
    guard(from, left, force) {
      if (from) locate(from, eye.yaw, eye.sky, point)
      else point.set((Math.random() - 0.5) * 22, 1 + Math.random() * 5, -24)
      barrier.strike(point, left, force)
    },
    ripple() {
      burst(ripples, { x: (Math.random() - 0.5) * 1.6, y: 2.6, h: 0.3 + Math.random() * 0.3, bow: true }, 9, 0.8)
    },
    // Whether the screens show a picture of the selected contact.
    get pictured() {
      return pictured
    },
    // Returns true while something outside is moving and needs a new frame.
    update(game, dt, t, sky, hidden, reduced, system, cue = () => {}) {
      const { state } = game
      patrolling = state.patrolling
      eye.yaw = state.yaw
      eye.sky = sky
      const guarded = state.shieldsUp && state.shield > 0
      const glowing = barrier.update(state.shieldsUp, dt, hidden, reduced)
      const fighting = state.patrolling && !state.drill && state.stage === 'combat'
      weather.update(fighting && !hidden ? system : null, hidden ? 9 : dt, t, state.yaw, sky, reduced)
      calm.value = Number(!!reduced)
      pulse.value =
        state.stage === 'return' || state.stage === 'complete' ? 0.65 + 0.35 * Math.sin(t * 3) : 0.04
      // The freighter lives on its emergency lamps until its reactor catches.
      if (state.mission === 2 && !state.patrolling && state.stage !== 'return' && state.stage !== 'complete')
        pulse.value = state.stage === 'transfer' ? 0.12 + 0.8 * state.signal : 0.12 + 0.12 * Math.sin(t * 1.6)
      // The liner's cabins light up as its reactor wakes. Mines blink slowly.
      if (state.stage === 'liner') pulse.value = 0.02 + 1.3 * state.signal
      if (state.stage === 'mines') pulse.value = reduced ? 0.8 : 0.65 + 0.35 * Math.sin(t * 3)
      const furnace = state.contacts.find((c) => c.kind === 'foundry')
      if (furnace) pulse.value = furnace.open ? (reduced ? 1 : 0.85 + 0.25 * Math.sin(t * 9)) : -0.1
      if (state.stage === 'escape') pulse.value = reduced ? 1 : 0.8 + 0.6 * Math.sin(t * (22 - state.left * 0.4))
      arrivals.begin(state.contacts, dt, hidden, reduced, (c) => cue('arrive', c))
      for (let i = 0; i < hulls.length; i++) {
        const c = state.contacts[i],
          echo = c?.kind === 'echo',
          skin = c && skinOf(c),
          mesh = skin ? ships[i] : hulls[i]
        hulls[i].visible = ships[i].visible = false
        mesh.visible = !!c && !hidden && c.kind !== 'front' && (!echo || (c.real && revealed(c))) && arrivals.braking(c.id) >= 0
        if (!mesh.visible) continue
        const hurt = c.kind === 'core' ? 0.55 + 0.45 * Math.max(0, 1 - state.left / 42) : sturdy.has(c.kind) ? Math.max(0, 1 - c.hp / c.full) : 0
        if (skin) {
          const u = mesh.material.uniforms
          fleet.dress(mesh, skin)
          // Opponents burn harder the faster they move. A ship without power
          // has no plume, and one that waits only idles.
          const { last } = mesh.userData,
            pace = last?.id === c.id && dt ? Math.hypot(c.x - last.x, c.y - last.y) / dt : 0
          mesh.userData.last = { id: c.id, x: c.x, y: c.y }
          const cold = echo || c.kind === 'liner' || (c.kind === 'freighter' && state.stage !== 'return' && state.stage !== 'complete')
          burn(mesh, skin, cold ? 0 : c.kind === 'drone' || c.kind === 'ally' ? 0.3 + Math.min(0.6, pace * 0.5 + arrivals.braking(c.id)) : 0.16, dt, reduced ? 0 : t)
          mesh.userData.id = c.id
          u.harm.value = hurt
          // Smoke would give a hidden ship away.
          if (!((c.fade || 0) > 0.3)) smoke.trail(c, skin.size * ({ foundry: 2.8, veil: 1.7 }[c.kind] || 1), hurt, dt, reduced)
          u.fade.value = c.fade || 0
          u.pulse.value = skin.follows ? pulse.value : 1
          u.clock.value = reduced ? 0 : t
          if (skin.model === 'foundry') {
            hatch += (Number(!!c.open || c.kind === 'core') - hatch) * Math.min(1, dt * (reduced ? 20 : 4.5))
            u.leaf.value.set(...hinge)
            u.open.value = hatch
            u.pulse.value = c.kind === 'core' || c.open ? pulse.value : 0.8
          }
        } else {
          mesh.geometry = shapes[c.kind]
          mesh.scale.setScalar(size[c.kind])
        }
        locate(c, state.yaw, sky, mesh.position)
        const spin = reduced ? 0 : t
        if (c.kind === 'drone' || c.kind === 'ally') mesh.rotation.set(0.12 * Math.sin(spin + c.id), 0.5 * Math.sin(spin * 0.4 + c.id), 0.2 * Math.sin(spin * 0.7 + c.id * 2))
        else if (c.kind === 'buoy') mesh.rotation.set(0.25, 0.45 + 0.12 * Math.sin(spin * 0.2), spin * 0.06)
        else if (c.kind === 'veil') mesh.rotation.set(0.1 * Math.sin(spin * 0.5), 0.35 * Math.sin(spin * 0.3), 0.16 * Math.sin(spin * 0.42))
        else if (c.kind === 'post') mesh.rotation.set(0.16, spin * 0.07, 0.22)
        else if (c.kind === 'pod') mesh.rotation.set(spin * 0.31, spin * 0.2, 0.9)
        else if (c.kind === 'foundry') mesh.rotation.set(0.1, 0.24 + 0.08 * Math.sin(spin * 0.15), 0.05)
        else if (c.kind === 'core') mesh.rotation.set(0.1 + (42 - state.left) * 0.006, 0.24, 0.05 + (42 - state.left) * 0.01)
        else if (c.kind === 'slag') mesh.rotation.set(spin * 1.1, spin * 0.7, 0.4)
        else if (c.kind === 'mine') mesh.rotation.set(0.3 + spin * 0.3, c.id + spin * 0.45, 0.2)
        else if (c.kind === 'liner') mesh.rotation.set(0.1, 1.02 + 0.04 * Math.sin(spin * 0.2), -0.07)
        else if (c.kind === 'marker') mesh.rotation.set(0, 0, 0)
        else if (echo || c.kind === 'freighter' || c.kind === 'caller') mesh.rotation.set(0.12, 0.85 + 0.05 * Math.sin(spin * 0.2), 0.1)
        else mesh.rotation.set(spin * 0.13, spin * 0.09, 0.4)
      }
      arrivals.draw(state.contacts, (c, out) => locate(c, state.yaw, sky, out), hidden)
      smoke.update(state.yaw, sky, dt, hidden, !state.contacts.length && state.stage !== 'combat')
      ice.update(state, dt, t, state.yaw, sky, hidden, reduced)
      const chosen = hidden ? null : (state.stage === 'hail' && state.contacts.find((c) => c.kind === 'caller')) || state.contacts.find((c) => c.id === state.selected)
      pictured = scope.update(chosen, (c) => ships.find((m) => m.visible && m.userData.id === c.id), dt, t, reduced, state.stage === 'hail')
      const thief = state.contacts.find((c) => c.loot)
      loot.visible = !!thief && !hidden
      if (loot.visible) {
        // The container hangs below the drone that took it.
        locate(thief, state.yaw, sky, loot.position)
        loot.position.y -= 2.2
        fleet.dress(loot, skins.cache)
        loot.scale.setScalar(1.05)
        loot.rotation.set(0.1, reduced ? 0.4 : 0.4 + 0.3 * Math.sin(t * 0.9), 0.08)
      }
      // Thin lines lead from the guardian to everybody it covers.
      const guardian = state.contacts.find((c) => c.role === 'guardian')
      const here = (c) => arrivals.braking(c.id) === 0
      const wards = guardian && here(guardian) ? state.contacts.filter((c) => game.guarded(c) && here(c)) : []
      for (let i = 0; i < covers.length; i++) {
        covers[i].visible = !!wards[i] && !hidden
        if (!covers[i].visible) continue
        const u = covers[i].material.uniforms
        locate(guardian, state.yaw, sky, u.from.value)
        locate(wards[i], state.yaw, sky, u.to.value)
        u.power.value = reduced ? 0.5 : 0.5 + 0.15 * Math.sin(t * 3 + i * 2)
      }
      shelter.update(wards, state.contacts, (c) => skinOf(c).size * ({ gunner: 3.1, dart: 2.8 }[c.role] || 2.5), state.yaw, sky, dt, t, hidden, reduced)
      mover.visible = !!trip && !hidden
      if (hidden) trip = null
      if (trip) travel(state, dt, t, sky, reduced)
      const freighter = state.contacts.find((c) => c.kind === 'freighter' || c.kind === 'liner')
      const post = state.contacts.find((c) => c.kind === 'post')
      supply.visible = !hidden && ((feeding(state.stage) && state.flow > 0.03 && !!freighter) || (state.beaming > 0 && !!post) || !!furnace?.grab)
      if (supply.visible && furnace?.grab) {
        // The crane pulls with its magnet, and flickers as it loses its hold.
        const u = supply.material.uniforms
        u.from.value.set(0, -3.4, -26)
        locate(furnace, state.yaw, sky, u.to.value)
        u.to.value.x += 11.6
        u.to.value.y += 0.3
        u.power.value = (1 - 0.6 * furnace.strain) * (reduced ? 0.8 : 0.8 + 0.2 * Math.sin(t * 7))
        u.color.value.setRGB(1, 0.42, 0.16)
      } else if (supply.visible && state.beaming) {
        // The transporter swells and fades once for every group.
        const u = supply.material.uniforms
        u.from.value.set(0, -3.4, -26)
        locate(post, state.yaw, sky, u.to.value)
        u.power.value = 0.7 * Math.sin(Math.PI * (1 - state.beaming / 1.8))
        u.color.value.setRGB(0.55, 0.75, 1)
      } else if (supply.visible) {
        const u = supply.material.uniforms
        u.from.value.set(0, -3.4, -26)
        locate(freighter, state.yaw, sky, u.to.value)
        u.power.value = state.flow * (reduced ? 0.8 : 0.75 + 0.25 * Math.sin(t * 13))
        u.color.value.setRGB(0.3 + 0.7 * state.heat, 1 - 0.55 * state.heat, 0.8 - 0.6 * state.heat)
      }
      if (trip?.aboard) {
        const u = supply.material.uniforms
        supply.visible = true
        u.from.value.set(0, -3.4, -26)
        u.to.value.copy(mover.position)
        u.power.value = 0.6 * Math.min(1, trip.t * 3, (2.4 - trip.t) * 3)
        u.color.value.setRGB(0.55, 0.75, 1)
      }
      view.mesh.visible = view.scene.children.some((m) => m.visible)
      const target = game.target()
      bracket.visible = !!target && !hidden && !target.hidden && target.kind !== 'marker' && target.kind !== 'front'
      if (bracket.visible) {
        locate(target, state.yaw, sky, bracket.material.uniforms.at.value)
        const far = bracket.material.uniforms.at.value.length()
        bracket.material.uniforms.size.value = Math.min(target.kind === 'drone' ? 5 : target.kind === 'slag' ? 1.9 : target.kind === 'mine' ? 2.2 : target.kind === 'veil' ? 7 : target.kind === 'foundry' || target.kind === 'core' ? 13 : 5.4, far * 0.2)
        bracket.material.uniforms.age.value = Number(['drone', 'veil', 'foundry', 'slag', 'mine'].includes(target.kind) && game.solution() === 'Ready')
      }
      const plasma = state.contacts.find((c) => c.kind === 'front')
      front.visible = !!plasma && !hidden
      if (front.visible) {
        const u = front.material.uniforms
        locate(plasma, state.yaw, sky, u.at.value)
        u.size.value = 52
        u.age.value = reduced ? 1 : t
      }
      const veil = state.contacts.find((c) => c.kind === 'veil')
      // Out of sight it still bends the light of the stars behind it.
      lens.value.y = veil && !hidden ? 0.62 * Math.max(0, (veil.fade - 0.35) / 0.65) : 0
      if (lens.value.y) {
        locate(veil, state.yaw, sky, lensAt.value)
        lens.value.x = 6.6
        lens.value.z = reduced ? 0 : t
      }
      charge.visible = !!veil && veil.lance > 0 && !hidden
      if (charge.visible) {
        const u = charge.material.uniforms
        locate(veil, state.yaw, sky, u.at.value)
        u.size.value = 3 + 4 * veil.lance
        u.age.value = veil.lance
      }
      const ready = hidden ? [] : state.contacts.filter((c) => c.kind === 'drone' && game.aiming(c) > 0)
      for (const [i, mesh] of muzzles.entries()) {
        mesh.visible = i < ready.length
        if (!mesh.visible) continue
        const u = mesh.material.uniforms
        locate(ready[i], state.yaw, sky, u.at.value)
        u.size.value = ready[i].role === 'gunner' ? 4.4 : 2.8
        u.age.value = game.aiming(ready[i])
      }
      salvo.burn(
        dt,
        (from, to) => {
          locate(lanceFrom, state.yaw, sky, from)
          if (lanceWide) to.set(lanceWide, 5, -9)
          else to.set(0, -3.4, -26)
        },
        lanceWide,
        hidden,
        reduced,
      )
      cutterAge += dt
      cutter.visible = cutterAge < 0.5 && !hidden
      if (cutter.visible) {
        const u = cutter.material.uniforms
        locate(cut.from, state.yaw, sky, u.from.value)
        locate(cut.to, state.yaw, sky, u.to.value)
        u.power.value = Math.min(1, (0.5 - cutterAge) / 0.2)
      }
      gun.update(dt, (out) => {
        locate(state.contacts.find((c) => c.id === aimed.id) || aimed, state.yaw, sky, out)
        if (stop) out.addScaledVector(point.set(0, -3.4, -26).sub(out).normalize(), stop)
      }, aimed?.kind === 'foundry', hidden, reduced)
      const smoldering = deck.update(dt, state.hull, hidden, reduced)
      salvo.update(
        dt,
        state.shots,
        (shot, from, to) => {
          locate(shot.from, state.yaw, sky, from)
          // Shields stop a shot at the dome, otherwise it runs on to the hull.
          if (guarded) barrier.meet(from, to)
          else to.set(0, 0.4, -22)
        },
        hidden,
        reduced,
      )
      demise.update(state, dt, t, sky, hidden, reduced, cue)
      for (let i = live.length - 1; i >= 0; i--) {
        const l = live[i],
          u = l.mesh.material.uniforms
        l.t += dt / l.span
        if (l.t >= 1 || hidden) {
          l.mesh.visible = false
          live.splice(i, 1)
          continue
        }
        u.age.value = l.t
        const place = locate(l.at, l.at.bow ? 0 : state.yaw, sky, u.at ? u.at.value : l.mesh.position)
        // Fires sit somewhere on the hull instead of in its middle.
        if (l.at.off) place.add(point.set(...l.at.off))
      }
      return smoldering || !hidden && (state.contacts.length > 0 || live.length > 0 || glowing || !!trip || ice.active || weather.amount > 0 || gun.busy || demise.busy || salvo.busy || cutter.visible)
    },
  }
}
