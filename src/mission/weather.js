import * as T from 'three'
import { span } from '../layout.js'
import { createField } from './shapes.js'

// On patrol every system bends the rules of a fight in its own way, and the
// space beyond the window shows how. `star` is where the heart of the system
// stands in the painted sky, `sun` the light on the hulls, and `haze` what
// lies between them and the ship, with its density last.
const systems = {
  1: { star: [0.117, 0.01, -0.993], sun: [1.12, 1, 0.8], haze: [0.2, 0.15, 0.09, 0.45], rocks: [1, 0.86, 0.66] },
  2: { star: [-0.05, 0.03, -0.998], sun: [0.68, 1, 1.12], haze: [0.09, 0.27, 0.32, 0.8], rocks: null },
  3: { star: [-0.12, 0.068, -0.99], sun: [1.55, 0.86, 0.5], haze: [0.3, 0.1, 0.03, 0.3], rocks: null },
  4: { star: [0.068, 0.028, -0.997], sun: [1.18, 0.72, 0.46], haze: [0.05, 0.02, 0.01, 0.3], rocks: [0.75, 0.5, 0.36] },
  5: { star: [-0.103, 0.031, -0.994], sun: [0.95, 0.82, 1.25], haze: [0, 0, 0, 0], rocks: null },
  6: { star: [0.139, 0.024, -0.99], sun: [0.55, 0.95, 1.4], haze: [0.01, 0.05, 0.07, 0.3], rocks: null },
}
// The light and the haze that every hull outside shares.
export const air = { sun: { value: new T.Color(1, 1, 1) }, haze: { value: new T.Vector4() } }

export function createWeather(root, onGlass, clip, solid) {
  const uniforms = {
    kind: { value: 1 },
    amount: { value: 0 },
    time: { value: 0 },
    // Seconds since the star last pulsed.
    since: { value: 99 },
    star: { value: new T.Vector3() },
    turn: { value: new T.Matrix3() },
  }
  const pane = new T.Mesh(
    new T.PlaneGeometry(2, 2, 40, 1),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec3 way;
        ${onGlass}
        void main(){
          vec3 spot=vec3(position.x*${(3.94 * span).toFixed(4)},1.692+position.y*1.32,${(-5.19 * span).toFixed(4)});
          spot.z+=.49*position.x*position.x;
          way=spot-cameraPosition;
          gl_Position=glass(cameraPosition+way*60.);
        }`,
      fragmentShader: `
        uniform float kind,amount,time,since; uniform vec3 star; uniform mat3 turn;
        varying vec3 way; varying vec2 pane;
        float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float soft(vec3 p){
          vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(hash(i),hash(i+vec3(1.,0.,0.)),f.x),mix(hash(i+vec3(0.,1.,0.)),hash(i+vec3(1.,1.,0.)),f.x),f.y),
            mix(mix(hash(i+vec3(0.,0.,1.)),hash(i+vec3(1.,0.,1.)),f.x),mix(hash(i+vec3(0.,1.,1.)),hash(i+1.),f.x),f.y),f.z);
        }
        void main(){
          ${clip}
          // Directions belong to the system, so the weather stays in place
          // while the ship turns.
          vec3 d=normalize(turn*normalize(way));
          vec3 east=normalize(cross(star,vec3(0.,1.,0.))), north=cross(east,star);
          vec2 q=vec2(dot(d,east),dot(d,north));
          float r=acos(clamp(dot(d,star),-1.,1.)), a=atan(q.y,q.x);
          vec3 c=vec3(0.); float veil=0.;
          if(kind<1.5){
            // The ring reaches all around the ship as thin sheets of dust.
            float h=dot(d,normalize(vec3(.14,.97,.2)))+.03;
            float band=exp(-h*h*34.);
            float sheet=soft(vec3(d.x*2.,h*38.,d.z*2.+time*.03))*.45+soft(vec3(d.x*5.-time*.05,h*110.,d.z*5.))*.3+soft(vec3(d.x*34.+time*.1,h*150.,d.z*34.))*.25;
            float dust=band*smoothstep(.32,.9,sheet);
            c=vec3(.5,.37,.22)*dust*(.45+.45*exp(-r*1.2)); veil=dust*.45;
          }else if(kind<2.5){
            float n=soft(d*2.6+vec3(time*.03,0.,time*.02))*.55+soft(d*6.1-vec3(time*.05,time*.02,0.))*.3+soft(d*14.+time*.04)*.15;
            float fog=smoothstep(.3,.78,n)*smoothstep(.75,-.3,d.y);
            c=vec3(.14,.4,.47)*fog*.66; veil=fog*.5;
          }else if(kind<3.5){
            // Heat streams away from the two suns in long, slow threads.
            vec3 u=vec3(cos(a),sin(a),0.);
            float n=soft(u*3.4+vec3(0.,0.,r*2.2-time*.16))*.6+soft(u*8.+vec3(0.,0.,r*3.6-time*.3))*.4;
            float threads=pow(smoothstep(.34,.9,n),1.5);
            c=vec3(1.,.38,.09)*(threads*(.15+.32*exp(-r*1.5))+.2*exp(-r*2.6)); veil=threads*.12;
          }else if(kind<4.5){
            // Matter winds around the black hole and falls in ever faster.
            float w=a+2.1*log(r+.05)+time*.09;
            vec3 u=vec3(cos(w),sin(w),0.);
            float n=soft(u*4.2+vec3(0.,0.,log(r+.05)*2.4+time*.12))*.45+soft(u*12.+vec3(0.,0.,log(r+.05)*4.+time*.2))*.3+soft(u*31.+vec3(0.,0.,log(r+.05)*9.+time*.3))*.25;
            float stream=pow(smoothstep(.36,.9,n),1.5)*smoothstep(.12,.3,r);
            c=mix(vec3(1.,.45,.14),vec3(.5,.16,.1),smoothstep(.2,1.6,r))*stream*(.2+.42*exp(-r*1.3)); veil=stream*.12;
          }else if(kind<5.5){
            // Hardly anything: a breath of violet and a few slow glints.
            float n=soft(d*2.1+vec3(0.,time*.012,0.));
            c=vec3(.2,.12,.42)*smoothstep(.42,.95,n)*.34;
            vec3 g=d*42., i=floor(g);
            float glint=smoothstep(.3,0.,length(fract(g)-.5))*step(.965,hash(i))*(.5+.5*sin(time*.8+hash(i+7.)*40.));
            c+=vec3(.75,.7,1.)*glint*.55;
          }else{
            // Two beams sweep around the pulsar. When they meet the ship, a
            // front of light runs out from the star.
            float sweep=sin(a-1.-time*.571);
            float fan=exp(-sweep*sweep*(26.+60.*r))*smoothstep(.02,.25,r);
            float mist=.45+.55*soft(d*9.+vec3(0.,0.,time*.2));
            c=vec3(.1,.55,.75)*fan*mist*(.26+.4*exp(-r*1.1));
            c+=vec3(.05,.24,.33)*smoothstep(.45,.95,soft(d*2.3+vec3(time*.04,0.,0.)))*.5;
            float front=since*1.15;
            float wall=exp(-pow((r-front)*7.,2.))+.4*exp(-max(0.,front-r)*3.)*smoothstep(.12,-.12,r-front);
            c+=vec3(.15,.62,.85)*wall*mist*.6*smoothstep(2.6,.4,since)*smoothstep(0.,.35,since);
          }
          // The frame leans, so the picture fades before it reaches the edge.
          vec2 rim=smoothstep(vec2(1.,1.),vec2(.8,.7),abs(pane));
          gl_FragColor=vec4(c,veil)*amount*rim.x*rim.y;
        }`,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  )
  pane.material.userData.animatedPanel = true
  // Rocks drift past in a wide ring around the ship.
  const stone = solid.clone()
  const light = { value: new T.Color() },
    grown = { value: 0 }
  stone.uniforms = { ...solid.uniforms, harm: { value: 0 }, ...air, sun: light, grown }
  stone.vertexShader = solid.vertexShader
    .replace('attribute vec2 hull;', 'attribute vec2 hull; attribute vec3 center; uniform float grown;')
    .replace('vec4(position,1.)', 'vec4(center+(position-center)*grown,1.)')
    .replace('flatGlass(p,modelMatrix[3].xyz)', 'flatGlass(p,(modelMatrix*vec4(center,1.)).xyz)')
  stone.userData.animatedPanel = true
  const field = new T.Mesh(createField(), stone)
  for (const [mesh, order] of [[pane, 5], [field, 6]]) {
    mesh.renderOrder = order
    mesh.frustumCulled = false
    mesh.visible = false
    root.add(mesh)
  }
  const aim = new T.Matrix4(),
    tilt = new T.Euler()
  let amount = 0,
    calm = false,
    shown = null
  return {
    get amount() {
      return amount
    },
    // With reduced motion the front of light stays away.
    pulse() {
      uniforms.since.value = calm ? 99 : 0
    },
    // wanted is the number of a system, or null when nothing should be seen.
    update(wanted, dt, t, yaw, sky, reduced) {
      if (wanted !== shown && amount === 0) shown = systems[wanted] ? wanted : null
      amount = shown && wanted === shown ? Math.min(1, amount + dt / 2.5) : Math.max(0, amount - dt / 1.8)
      calm = !!reduced
      const here = systems[shown]
      const eased = amount * amount * (3 - 2 * amount)
      pane.visible = !!here && amount > 0
      field.visible = pane.visible && !!here.rocks
      uniforms.since.value += dt
      if (!pane.visible) {
        air.sun.value.setRGB(1, 1, 1)
        air.haze.value.set(0, 0, 0, 0)
        return
      }
      uniforms.kind.value = shown
      uniforms.amount.value = eased
      uniforms.time.value = reduced ? 20 : t
      uniforms.star.value.set(...here.star).normalize()
      tilt.set(-sky.y, yaw + sky.x, 0)
      aim.makeRotationFromEuler(tilt)
      uniforms.turn.value.setFromMatrix4(aim).transpose()
      const [r, g, b] = here.sun
      air.sun.value.setRGB(1 + (r - 1) * eased, 1 + (g - 1) * eased, 1 + (b - 1) * eased)
      air.haze.value.set(...here.haze)
      air.haze.value.w *= eased
      if (!field.visible) return
      light.value.setRGB(...here.rocks.map((v, i) => v * here.sun[i]))
      grown.value = eased
      field.position.y = 1.7
      field.rotation.copy(tilt)
      field.rotateY(reduced ? 0 : t * 0.006)
    },
  }
}
