import * as T from 'three'
import { noise, light } from './phaser.js'

// What the opponents fire. Every kind of ship has a shot of its own, so the
// window tells who is shooting: drones throw a ball of molten metal, darts a
// pair of needles and gunners a heavy slug inside a spinning ring.
const kinds = {
  drone: { style: 0, size: 1.5, width: 0.66, trail: 0.2, bend: 3.4 },
  dart: { style: 1, size: 1.05, width: 0.42, trail: 0.24, bend: 2.2 },
  gunner: { style: 2, size: 2.2, width: 1.05, trail: 0.26, bend: 4.6 },
}
const kindOf = (blow) => (blow > 20 ? kinds.gunner : blow < 10 ? kinds.dart : kinds.drone)

export function createSalvo({ keep, onGlass, clip }, count = 8) {
  const ribbon = new T.PlaneGeometry(1, 2, 30, 1).translate(0.5, 0, 0),
    card = new T.PlaneGeometry(2, 2, 8, 8)
  const add = (geometry, uniforms, vertexShader, fragmentShader, order) => {
    const material = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...light })
    material.userData.animatedPanel = true
    const mesh = keep(new T.Mesh(geometry, material), order)
    mesh.visible = false
    return mesh
  }
  const stream = `
    uniform vec3 from,to; uniform float width;
    varying float along, across, reach;
    ${onGlass}
    void main(){
      vec3 p=mix(from,to,position.x);
      vec3 side=normalize(cross(to-from,p-cameraPosition));
      along=position.x; across=position.y; reach=length(to-from);
      gl_Position=glass(p+side*across*width);
    }`
  const facing = `
    uniform vec3 at, from; uniform float size;
    varying vec2 q, back;
    ${onGlass}
    void main(){
      vec3 f=normalize(at-cameraPosition), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f);
      vec3 home=from-at;
      back=normalize(vec2(dot(home,r),dot(home,u))+vec2(0.,.001));
      q=position.xy;
      gl_Position=glass(at+(r*q.x+u*q.y)*size);
    }`

  const shots = Array.from({ length: count }, (_, i) => {
    const u = {
      from: { value: new T.Vector3() },
      to: { value: new T.Vector3() },
      width: { value: 1 },
      size: { value: 1 },
      style: { value: 0 },
      time: { value: 0 },
      young: { value: 0 },
      seed: { value: i * 7.3 },
    }
    const tail = add(
      ribbon,
      u,
      stream,
      `
      uniform float style, time, seed;
      varying float along, across, reach; varying vec2 pane;
      ${noise}
      void main(){
        ${clip}
        float d=abs(across), run=along*reach;
        float n=soft(vec2(run*1.3+time*14.,across*2.6+seed));
        float fade=along*along;
        vec3 c;
        if(style<.5){
          // Molten metal that tears off in flakes.
          float body=smoothstep(.12+.62*along,0.,d+(n-.5)*.55*(1.-along*.6));
          c=mix(vec3(1.,.22,.03),vec3(1.,.72,.3),fade)*body*fade*1.5+vec3(1.,.9,.7)*exp(-d*d*90.)*pow(along,5.);
        }else if(style<1.5){
          // Two thin needles side by side.
          float pair=exp(-pow((d-.36)*13.,2.));
          c=(vec3(1.,.62,.12)*pair*fade*1.5+vec3(1.,.96,.8)*exp(-pow((d-.36)*30.,2.))*fade*1.3);
        }else{
          // A thick wake that coils around the slug.
          float coil=sin(run*2.2-time*22.)*.42*(1.-along*.45);
          float thread=exp(-pow((across-coil)*7.,2.))+exp(-pow((across+coil)*7.,2.));
          float body=smoothstep(.5,0.,d+(n-.5)*.4);
          c=vec3(1.,.12,.06)*body*fade*1.1+vec3(1.,.42,.2)*thread*fade*.9+vec3(1.,.9,.8)*exp(-d*d*60.)*pow(along,4.);
        }
        gl_FragColor=vec4(c*smoothstep(1.,.75,d),1.);
      }`,
      8,
    )
    const head = add(
      card,
      { ...u, at: u.to },
      facing,
      `
      uniform float style, time, young, seed;
      varying vec2 q, back, pane;
      ${noise}
      void main(){
        ${clip}
        float d=length(q), a=atan(q.y,q.x);
        float n=soft(q*5.+vec2(time*5.,seed));
        vec3 c;
        if(style<.5){
          c=vec3(1.,.95,.82)*exp(-d*d*70.)*1.5+vec3(1.,.45,.1)*exp(-d*(6.+3.*n))*1.5;
        }else if(style<1.5){
          vec2 side=vec2(-back.y,back.x)*.34;
          float e=min(length(q-side),length(q+side));
          c=vec3(1.,.97,.85)*exp(-e*e*160.)*1.5+vec3(1.,.62,.12)*exp(-e*10.);
        }else{
          // The ring spins, with gaps, so it reads as a turning thing.
          float ring=exp(-pow((d-.46)*30.,2.))*(.35+.65*smoothstep(-.2,.5,sin(a*3.-time*9.)));
          c=vec3(1.,.94,.86)*exp(-d*d*46.)*1.6+vec3(1.,.2,.08)*exp(-d*(4.6+3.*n))*1.5+vec3(1.,.5,.25)*ring*.75;
        }
        // The muzzle flash, for a moment after it has left the ship.
        float star=pow(abs(cos(a*2.+seed)),26.);
        c+=(vec3(1.,.86,.6)*exp(-d*7.)+vec3(1.,.55,.2)*star*exp(-d*3.6))*young*1.5;
        gl_FragColor=vec4(c*smoothstep(1.,.7,d),1.);
      }`,
      9,
    )
    return { u, tail, head }
  })

  // The lance of a Veil: it tears across, wrapped in arcs.
  const lance = {
    from: { value: new T.Vector3() },
    to: { value: new T.Vector3() },
    width: { value: 1.9 },
    size: { value: 3.6 },
    age: { value: 9 },
    seed: { value: 0 },
    still: { value: 0 },
  }
  const ray = add(
    ribbon,
    lance,
    stream,
    `
    uniform float age, seed, still;
    varying float along, across, reach; varying vec2 pane;
    ${noise}
    void main(){
      ${clip}
      float head=age*8.;
      if(along>head) discard;
      float d=abs(across), run=along*reach, t=age*(1.-still);
      float hold=smoothstep(1.,.45,age);
      // Arcs jump to a new path several times while the lance burns.
      float jump=floor(t*9.), arcs=0.;
      for(int k=0;k<3;k++){
        float key=seed+jump*3.7+float(k)*11.;
        float path=(soft(vec2(run*.55,key))-.5)*1.5+(soft(vec2(run*2.1,key+5.))-.5)*.5;
        arcs+=exp(-abs(across-path)*30.);
      }
      float flow=.7+.6*soft(vec2(run*.8-t*40.,seed+across*2.));
      float thin=mix(.5,1.,hold);
      vec3 c=vec3(1.,.96,1.)*exp(-d*d*190./thin)*1.5+vec3(.62,.22,1.)*exp(-d*6.5)*1.5*flow+vec3(.8,.6,1.)*arcs*.55;
      c*=1.+exp(-along*10.)+exp(-(head-along)*8.)*step(head,1.4);
      float ends=head<1.2?smoothstep(head,head-.1,along+d*.1):1.;
      gl_FragColor=vec4(c*hold*ends*smoothstep(1.,.7,d),1.);
    }`,
    8,
  )
  const burn = add(
    card,
    { ...lance, at: lance.to },
    facing,
    `
    uniform float age, seed, still;
    varying vec2 q, back, pane;
    ${noise}
    void main(){
      ${clip}
      if(age<.12) discard;
      float d=length(q), t=(age-.12)/.88, hold=smoothstep(1.,.4,age);
      float n=soft(q*6.+seed+age*4.*(1.-still));
      vec3 c=vec3(1.,.95,1.)*exp(-d*d*200.)*1.2+vec3(.62,.22,1.)*exp(-d*(7.+6.*n))*1.1;
      c+=vec3(.7,.4,1.)*exp(-pow((d-.75*sqrt(t))*16.,2.))*(1.-t)*.6;
      gl_FragColor=vec4(c*hold*smoothstep(1.,.75,d),1.);
    }`,
    9,
  )

  let clock = 0
  return {
    get busy() {
      return lance.age.value < 1
    },
    lance() {
      lance.age.value = 0
      lance.seed.value = Math.random() * 40
    },
    // `path` writes where shot `i` came from and where it ends.
    update(dt, list, path, hidden, reduced) {
      if (!reduced) clock = (clock + dt) % 600
      shots.forEach(({ u, tail, head }, i) => {
        const shot = list[i]
        tail.visible = head.visible = !!shot && !hidden
        if (!shot || hidden) return
        const kind = kindOf(shot.blow)
        path(shot, u.from.value, u.to.value)
        start.copy(u.from.value)
        end.copy(u.to.value)
        // The shot leaves the ship first and its trail follows.
        // It swings out a little on the way, or it would fly straight at the
        // eye and hide its own trail.
        const way = Math.sin(shot.from.x * 91.7 + shot.from.y * 37.3) * 2.4
        swing.set(Math.sin(way), Math.cos(way) * 0.6, 0).multiplyScalar(kind.bend)
        along(u.from.value, Math.max(0, shot.t - kind.trail))
        along(u.to.value, Math.min(1, shot.t))
        u.style.value = kind.style
        u.width.value = kind.width
        u.young.value = Math.max(0, 1 - shot.t / 0.13)
        u.size.value = kind.size * (1 + 0.9 * u.young.value)
        u.time.value = clock
      })
    },
    // Runs after `update`; `path` writes both ends of the lance.
    burn(dt, path, dodged, hidden, reduced) {
      lance.age.value += dt / 0.6
      ray.visible = lance.age.value < 1 && !hidden
      burn.visible = ray.visible && !dodged
      if (!ray.visible) return
      lance.still.value = Number(!!reduced)
      path(lance.from.value, lance.to.value)
    },
  }
}
const start = new T.Vector3(),
  end = new T.Vector3(),
  swing = new T.Vector3()
const along = (out, t) => out.lerpVectors(start, end, t).addScaledVector(swing, Math.sin(Math.PI * t))
