import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { span } from '../layout.js'
import { wrap } from './encounter.js'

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

function part(geometry, color, glow = 0, place = () => {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  place(g)
  g.computeVertexNormals()
  const c = new T.Color(color)
  const n = g.attributes.position.count
  const tint = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) tint.set([c.r, c.g, c.b, glow], i * 4)
  g.setAttribute('tint', new T.BufferAttribute(tint, 4))
  g.deleteAttribute('uv')
  return g
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d)

// A lopsided salvage craft: a cargo drum, a cutting arm and one offset engine.
function droneShape() {
  const rust = '#8d4a2c',
    bone = '#b9ab8c',
    dark = '#2c2a2e'
  return mergeGeometries([
    part(new T.CylinderGeometry(1, 1.15, 2.6, 7), rust, 0, (g) => g.rotateX(Math.PI / 2)),
    part(new T.CylinderGeometry(1.22, 1.22, 0.34, 7), bone, 0, (g) => g.rotateX(Math.PI / 2).translate(0, 0, 0.4)),
    part(new T.SphereGeometry(0.5, 8, 6), '#ffb13d', 1, (g) => g.translate(0, 0.25, 1.3)),
    part(box(3.2, 0.3, 0.7), dark, 0, (g) => g.rotateZ(0.32).translate(1.7, 0.6, -0.2)),
    part(new T.ConeGeometry(0.42, 2.8, 5), bone, 0, (g) => g.rotateX(Math.PI / 2).translate(3.1, 1.05, 0.9)),
    part(box(1.9, 0.26, 0.5), dark, 0, (g) => g.rotateZ(-0.4).translate(-1.5, 0.4, -0.4)),
    part(new T.CylinderGeometry(0.62, 0.46, 1.9, 9), rust, 0, (g) => g.rotateX(Math.PI / 2).translate(-2.4, 0.8, -0.5)),
    part(new T.CylinderGeometry(0.4, 0.4, 0.12, 9), '#ff7a35', 1, (g) => g.rotateX(Math.PI / 2).translate(-2.4, 0.8, 0.5)),
    part(box(0.2, 1.7, 1.1), bone, 0, (g) => g.rotateZ(0.2).translate(0.2, -1.5, -0.4)),
  ])
}
// The buoy hangs a lantern in an open ring, with three long sail panels.
function buoyShape() {
  const list = [
    part(new T.OctahedronGeometry(0.85), '#d9dde0'),
    part(new T.TorusGeometry(2, 0.13, 6, 28), '#8b98a4'),
    part(new T.CylinderGeometry(0.07, 0.07, 4.4, 6), '#b8c2ca'),
    part(new T.SphereGeometry(0.24, 8, 6), '#7dffd0', 2, (g) => g.translate(0, 2.3, 0)),
    part(new T.SphereGeometry(0.24, 8, 6), '#7dffd0', 2, (g) => g.translate(0, -2.3, 0)),
  ]
  for (let i = 0; i < 3; i++)
    list.push(
      part(box(0.95, 2.7, 0.08), '#28577d', 0, (g) => g.translate(0, 3.6, 0).rotateZ((i * Math.PI * 2) / 3 + 0.5)),
      part(box(0.1, 1.7, 0.12), '#b8c2ca', 0, (g) => g.translate(0, 1.6, 0).rotateZ((i * Math.PI * 2) / 3 + 0.5)),
    )
  return mergeGeometries(list)
}
// A stubby freighter: a cab in front of mismatched cargo drums on one keel.
function freighterShape() {
  const list = [
    part(box(0.5, 0.4, 7.4), '#5b6068'),
    part(box(1.9, 1.5, 1.5), '#c9b26a', 0, (g) => g.translate(0, 0.5, 4)),
    part(box(1.5, 0.3, 0.1), '#ffe9b0', 1, (g) => g.translate(0, 0.8, 4.78)),
    part(new T.SphereGeometry(0.16, 6, 5), '#ff5140', 2, (g) => g.translate(0, 1.5, 4)),
    part(box(2.6, 0.9, 1), '#4a4f57', 0, (g) => g.translate(0, 0, -3.8)),
  ]
  for (const x of [-0.85, 0.85])
    list.push(part(new T.CylinderGeometry(0.36, 0.48, 0.9, 10), '#7e8790', 0, (g) => g.rotateX(Math.PI / 2).translate(x, 0, -4.6)))
  const paint = ['#3f7f79', '#b5653a', '#8a8f94', '#3f7f79', '#c9b26a', '#b5653a']
  for (let i = 0; i < 6; i++)
    list.push(part(new T.CylinderGeometry(0.78, 0.78, 1.75, 10), paint[i], 0, (g) =>
      g.rotateX(Math.PI / 2).translate(i % 2 ? 1 : -1, i % 3 ? 0.35 : 0.15, 2.1 - 2 * Math.floor(i / 2))))
  return mergeGeometries(list)
}
// The Veil is one thin crescent around a lit slit, with uneven trailing quills.
function veilShape() {
  const outline = new T.Shape()
  outline.moveTo(-5.2, -1.6)
  outline.quadraticCurveTo(-3.4, 2.3, 0.4, 2.5)
  outline.quadraticCurveTo(3.9, 2.1, 4.4, -0.7)
  outline.quadraticCurveTo(2.4, 0.9, 0.2, 0.9)
  outline.quadraticCurveTo(-2.7, 0.8, -5.2, -1.6)
  const list = [
    part(new T.ExtrudeGeometry(outline, { depth: 0.34, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.2, bevelSegments: 2, curveSegments: 14 }), '#4b4168', 0,
      (g) => g.translate(0, -1, 0).rotateX(0.35)),
    part(box(1.9, 0.16, 0.2), '#d9a6ff', 1, (g) => g.rotateZ(0.05).translate(0.2, 0.55, 0.85)),
    part(new T.SphereGeometry(0.42, 10, 7), '#f3e3ff', 1, (g) => g.translate(0.2, -0.35, 0.55)),
  ]
  for (const [x, length, lean] of [[-3.6, 2.6, 0.5], [-1.9, 3.6, 0.22], [1.6, 3.1, -0.16], [3.2, 1.9, -0.42]])
    list.push(part(new T.ConeGeometry(0.17, length, 5), '#7f73a3', 0, (g) => g.rotateX(Math.PI).translate(0, -length / 2, 0).rotateZ(lean).translate(x, -0.3, 0)))
  return mergeGeometries(list)
}
// Halden Post: labs strung along a mast, no two of the same size.
function postShape() {
  const list = [
    part(new T.CylinderGeometry(0.16, 0.16, 8.6, 8), '#8d97a0'),
    part(new T.CylinderGeometry(1.5, 1.25, 0.8, 16), '#c7ccd0', 0, (g) => g.translate(0, 1.6, 0)),
    part(new T.CylinderGeometry(1.53, 1.53, 0.14, 16), '#ffd98a', 1, (g) => g.translate(0, 1.7, 0)),
    part(new T.CylinderGeometry(0.8, 0.95, 1.3, 12), '#6f8794', 0, (g) => g.translate(0, 0.1, 0)),
    part(new T.CylinderGeometry(2, 2, 0.3, 20), '#a9564a', 0, (g) => g.translate(0, -1.3, 0)),
    part(new T.CylinderGeometry(1.1, 0.5, 1, 12), '#c7ccd0', 0, (g) => g.translate(0, -2, 0)),
    part(new T.SphereGeometry(0.2, 8, 6), '#7dffd0', 2, (g) => g.translate(0, 4.4, 0)),
    part(new T.ConeGeometry(0.9, 0.5, 14, 1, true), '#d8dde0', 0, (g) => g.rotateX(-1.1).translate(0.5, 3.2, 0.5)),
  ]
  for (const side of [-1, 1])
    list.push(part(box(2.7, 0.07, 1), '#3b4f7a', 0, (g) => g.rotateX(0.4).translate(side * 2.6, 0.2, 0)))
  return mergeGeometries(list)
}
// The Foundry: a smelter drum with a split hatch, one tall flue, a crane and
// a tail of ore bins. The furnace behind the hatch lights up when it opens.
function foundryShape() {
  const iron = '#4c4a4d',
    rust = '#8d4a2c',
    bone = '#b9ab8c'
  const list = [
    part(new T.CylinderGeometry(2.3, 2.7, 3.4, 9, 1, true), iron, 0, (g) => g.rotateX(Math.PI / 2)),
    part(new T.TorusGeometry(2.05, 0.34, 6, 9), bone, 0, (g) => g.translate(0, 0, 1.75)),
    part(new T.CircleGeometry(2.4, 9), '#ff8a35', 2, (g) => g.translate(0, 0, 0.2)),
    part(new T.CylinderGeometry(0.5, 0.75, 4.6, 7), rust, 0, (g) => g.rotateZ(-0.14).translate(-1.5, 3.4, -0.5)),
    part(new T.CylinderGeometry(0.56, 0.56, 0.2, 7), '#ff8a35', 2, (g) => g.rotateZ(-0.14).translate(-1.19, 5.7, -0.5)),
    part(box(4.4, 0.36, 0.5), bone, 0, (g) => g.rotateZ(0.22).translate(4, 1.5, 0.3)),
    part(box(0.3, 1.9, 0.3), iron, 0, (g) => g.translate(6, 1.1, 0.3)),
    part(box(1, 0.5, 0.8), rust, 0, (g) => g.translate(6, 0.1, 0.3)),
    part(box(1.1, 0.22, 0.1), '#ffdf94', 1, (g) => g.translate(0.4, 2.1, 2.4)),
    part(box(5.2, 0.5, 0.6), iron, 0, (g) => g.rotateZ(-0.08).translate(-4.4, -0.7, -0.6)),
  ]
  for (const side of [-1, 1])
    list.push(part(box(0.5, 3.4, 0.3), rust, 0, (g) => g.rotateZ(side * 0.3).translate(side * 1.55, 0, 2.3)))
  for (const [x, y, s, paint] of [[-3.4, -1.7, 1.5, rust], [-5.1, -1.5, 1.2, bone], [-6.5, -1.2, 1, rust], [-4.4, 0.4, 0.9, iron]])
    list.push(part(box(s, s, s * 1.2), paint, 0, (g) => g.rotateY(0.2).translate(x, y, -0.6)))
  return mergeGeometries(list)
}
// A pod with a stubby nose, one window and a folded drag sail.
function podShape() {
  return mergeGeometries([
    part(new T.CylinderGeometry(0.5, 0.95, 1.7, 9), '#e0d6c3'),
    part(new T.CylinderGeometry(0.98, 0.98, 0.3, 9), '#c2512f', 0, (g) => g.translate(0, -0.7, 0)),
    part(new T.SphereGeometry(0.5, 9, 6), '#e0d6c3', 0, (g) => g.translate(0, 0.85, 0)),
    part(new T.CircleGeometry(0.24, 12), '#ffdf94', 1, (g) => g.rotateX(-0.27).translate(0, 0.2, 0.76)),
    part(box(1.9, 0.06, 0.7), '#c2512f', 0, (g) => g.rotateZ(0.35).translate(1.4, -0.5, 0)),
    part(new T.SphereGeometry(0.13, 6, 5), '#ff5140', 2, (g) => g.translate(0, 1.42, 0)),
  ])
}
// A strapped container with one corner torn open.
function cacheShape() {
  const list = [part(box(2.3, 1.5, 1.5), '#6d7f62'), part(box(0.7, 0.6, 0.6), '#2a2d2b', 0, (g) => g.rotateZ(0.5).translate(1.1, 0.7, 0.5))]
  for (const x of [-0.7, 0.35]) list.push(part(box(0.16, 1.6, 1.6), '#d0c08a', 0, (g) => g.translate(x, 0, 0)))
  list.push(part(box(0.3, 0.12, 0.05), '#ffd257', 1, (g) => g.translate(-0.15, 0.3, 0.78)))
  return mergeGeometries(list)
}
function wreckShape() {
  return mergeGeometries([
    part(box(2.2, 0.2, 1.4), '#59636d', 0, (g) => g.rotateX(0.5)),
    part(box(0.3, 2.6, 0.3), '#7e8890', 0, (g) => g.rotateZ(0.7).translate(1.4, 0.4, 0.3)),
    part(new T.IcosahedronGeometry(0.6), '#4a4644', 0, (g) => g.translate(-1.7, 0.7, -0.4)),
    part(new T.TetrahedronGeometry(0.7), '#6f5a48', 0, (g) => g.translate(0.2, -1.3, 0.8)),
  ])
}

export function createOutside(scene) {
  const root = new T.Group()
  root.name = 'Contacts'
  scene.add(root)
  const pulse = { value: 0 }
  const solid = new T.ShaderMaterial({
    uniforms: { pulse },
    vertexShader: `
      attribute vec4 tint;
      varying vec4 paint; varying vec3 n, toEye;
      ${onGlass}
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        paint=tint; n=mat3(modelMatrix)*normal; toEye=cameraPosition-p;
        gl_Position=glass(p);
      }`,
    fragmentShader: `
      uniform float pulse;
      varying vec4 paint; varying vec3 n, toEye; varying vec2 pane;
      void main(){
        ${clip}
        vec3 N=normalize(n);
        float key=max(0.,dot(N,normalize(vec3(-.62,.64,.46))));
        float rim=pow(1.-abs(dot(N,normalize(toEye))),3.);
        vec3 c=paint.rgb*(.1+1.25*key)+vec3(.16,.27,.38)*rim*.5;
        float glow=paint.a>1.5?pulse:paint.a;
        c=mix(c,paint.rgb*(.25+2.2*glow),step(.5,paint.a));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    side: T.DoubleSide,
    toneMapped: false,
  })
  solid.userData.animatedPanel = true
  // The Veil dissolves into grains of light instead of turning transparent,
  // so it still hides the stars behind whatever is left of it.
  const fade = { value: 0 }
  const cloak = solid.clone()
  cloak.uniforms = { pulse, fade }
  cloak.fragmentShader = solid.fragmentShader
    .replace('void main(){', `
      uniform float fade;
      float grain(vec2 p){ return fract(sin(dot(floor(p),vec2(12.99,78.23)))*43758.5); }
      void main(){
        float left=grain(gl_FragCoord.xy*.5)-fade*1.06;
        if(left<-.03) discard;`)
    .replace('gl_FragColor=', 'c+=vec3(.55,.38,1.)*smoothstep(.12,0.,left)*step(.01,fade)*1.6;\n        gl_FragColor=')
  cloak.userData.animatedPanel = true
  function keep(mesh, order) {
    mesh.renderOrder = order
    mesh.frustumCulled = false
    mesh.visible = false
    root.add(mesh)
    return mesh
  }
  const shapes = { drone: droneShape(), buoy: buoyShape(), wreck: wreckShape(), freighter: freighterShape(), veil: veilShape(), post: postShape(), pod: podShape(), cache: cacheShape(), foundry: foundryShape() }
  shapes.core = shapes.foundry
  // An unscanned echo is only a glint until science knows what it is.
  shapes.marker = part(new T.TorusGeometry(2.2, 0.1, 5, 32), '#7dffd0', 1)
  shapes.echo = part(new T.OctahedronGeometry(0.5), '#9fdcff', 1)
  const size = { drone: 0.98, buoy: 0.85, wreck: 0.9, freighter: 0.72, echo: 0.8, veil: 0.95, post: 0.8, marker: 1.2, pod: 0.75, cache: 0.7, foundry: 1.7, core: 1.7 }
  const hulls = Array.from({ length: 8 }, () => keep(new T.Mesh(shapes.wreck, solid), 6))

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
  const phaser = beam('#4fd8ff', 0.5)
  const lance = beam('#c07bff', 1.5)
  const bolts = Array.from({ length: 8 }, () => beam('#ff8a2b', 0.62))

  // 0 is an explosion, 1 the target bracket, 2 a ripple on the shields.
  const card = new T.PlaneGeometry(2, 2, 16, 16)
  function flare(mode) {
    const m = new T.ShaderMaterial({
      uniforms: { at: { value: new T.Vector3() }, size: { value: 1 }, age: { value: 0 }, mode: { value: mode } },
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
        uniform float age,mode;
        varying vec2 q, pane;
        void main(){
          ${clip}
          float d=length(q), a=atan(q.y,q.x);
          vec3 c;
          if(mode<.5){
            float ragged=.8+.2*sin(a*7.+sin(a*3.)*2.);
            float edge=age*ragged;
            c=vec3(1.,.72,.38)*exp(-pow((d-edge)*9.,2.))*(1.-age)*1.4;
            c+=vec3(1.,.93,.8)*exp(-d*(5.+16.*age))*(1.-age)*2.4;
          }else if(mode<1.5){
            vec2 b=abs(q);
            float line=step(.9,max(b.x,b.y))*step(.56,min(b.x,b.y))*step(max(b.x,b.y),.985);
            c=mix(vec3(.45,.9,1.),vec3(1.,.55,.3),age)*line*.95;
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
  const front = flare(4)
  const blasts = Array.from({ length: 6 }, () => flare(0))
  const ripples = Array.from({ length: 4 }, () => flare(2))
  const live = []
  let lanceAge = 9,
    lanceFrom = null,
    lanceWide = 0
  let beamAge = 9,
    beamAim = null

  function locate(c, yaw, sky, out) {
    const a = wrap(Math.atan2(c.x, c.y) - yaw) - sky.x
    const r = Math.max(2.4, Math.hypot(c.x, c.y) * scale)
    return out.set(Math.sin(a) * r, 1.7 + c.h * scale * 0.55 - sky.y * r, -Math.cos(a) * r)
  }
  const point = new T.Vector3()
  function burst(pool, at, size, span) {
    const mesh = pool.find((m) => !m.visible) || pool[0]
    mesh.material.uniforms.size.value = size
    mesh.visible = true
    const old = live.findIndex((l) => l.mesh === mesh)
    if (old >= 0) live.splice(old, 1)
    live.push({ mesh, at, t: 0, span })
  }
  return {
    phaser(contact, destroyed) {
      beamAge = 0
      beamAim = contact
      burst(blasts, contact, destroyed ? 9 : 2.6, destroyed ? 1.5 : 0.5)
    },
    lance(contact, dodged) {
      lanceAge = 0
      lanceFrom = contact
      lanceWide = dodged ? 22 : 0
    },
    collapse(contacts) {
      for (const c of contacts) burst(blasts, c, c.kind === 'foundry' ? 20 : 7, c.kind === 'foundry' ? 2.2 : 1.3)
    },
    ripple() {
      burst(ripples, { x: (Math.random() - 0.5) * 1.6, y: 2.6, h: 0.3 + Math.random() * 0.3, bow: true }, 9, 0.8)
    },
    // Returns true while something outside is moving and needs a new frame.
    update(game, dt, t, sky, hidden, reduced) {
      const { state } = game
      pulse.value =
        state.stage === 'return' || state.stage === 'complete' || state.mission === 2 ? 0.65 + 0.35 * Math.sin(t * 3) : 0.04
      const furnace = state.contacts.find((c) => c.kind === 'foundry')
      if (furnace) pulse.value = furnace.open ? (reduced ? 1 : 0.85 + 0.25 * Math.sin(t * 9)) : -0.1
      if (state.stage === 'escape') pulse.value = reduced ? 1 : 0.8 + 0.6 * Math.sin(t * (22 - state.left * 0.4))
      for (let i = 0; i < hulls.length; i++) {
        const mesh = hulls[i],
          c = state.contacts[i]
        mesh.visible = !!c && !hidden && c.kind !== 'front'
        if (!mesh.visible) continue
        mesh.geometry = shapes[c.kind]
        mesh.material = c.kind === 'veil' ? cloak : solid
        if (c.kind === 'veil') fade.value = c.fade
        mesh.scale.setScalar(size[c.kind])
        locate(c, state.yaw, sky, mesh.position)
        const spin = reduced ? 0 : t
        if (c.kind === 'drone') mesh.rotation.set(0.12 * Math.sin(spin + c.id), 0.5 * Math.sin(spin * 0.4 + c.id), 0.2 * Math.sin(spin * 0.7 + c.id * 2))
        else if (c.kind === 'buoy') mesh.rotation.set(0.25, 0.45 + 0.12 * Math.sin(spin * 0.2), spin * 0.06)
        else if (c.kind === 'veil') mesh.rotation.set(0.1 * Math.sin(spin * 0.5), 0.35 * Math.sin(spin * 0.3), 0.16 * Math.sin(spin * 0.42))
        else if (c.kind === 'post') mesh.rotation.set(0.16, spin * 0.07, 0.22)
        else if (c.kind === 'pod') mesh.rotation.set(spin * 0.31, spin * 0.2, 0.9)
        else if (c.kind === 'foundry') mesh.rotation.set(0.1, 0.24 + 0.08 * Math.sin(spin * 0.15), 0.05)
        else if (c.kind === 'core') mesh.rotation.set(0.1 + (42 - state.left) * 0.006, 0.24, 0.05 + (42 - state.left) * 0.01)
        else if (c.kind === 'marker') mesh.rotation.set(0, 0, 0)
        else if (c.kind === 'freighter') mesh.rotation.set(0.12, 0.85 + 0.05 * Math.sin(spin * 0.2), 0.1)
        else mesh.rotation.set(spin * 0.13, spin * 0.09, 0.4)
      }
      const target = game.target()
      bracket.visible = !!target && !hidden && !target.hidden && target.kind !== 'marker' && target.kind !== 'front'
      if (bracket.visible) {
        locate(target, state.yaw, sky, bracket.material.uniforms.at.value)
        const far = bracket.material.uniforms.at.value.length()
        bracket.material.uniforms.size.value = Math.min(target.kind === 'drone' ? 4.4 : target.kind === 'veil' ? 6.2 : target.kind === 'foundry' || target.kind === 'core' ? 11 : 5.4, far * 0.2)
        bracket.material.uniforms.age.value = Number(['drone', 'veil', 'foundry'].includes(target.kind) && game.solution() === 'Ready')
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
      charge.visible = !!veil && veil.lance > 0 && !hidden
      if (charge.visible) {
        const u = charge.material.uniforms
        locate(veil, state.yaw, sky, u.at.value)
        u.size.value = 3 + 4 * veil.lance
        u.age.value = veil.lance
      }
      lanceAge += dt
      lance.visible = lanceAge < 0.6 && !hidden
      if (lance.visible) {
        const u = lance.material.uniforms
        locate(lanceFrom, state.yaw, sky, u.from.value)
        u.to.value.set(lanceWide, lanceWide ? 5 : -3.4, lanceWide ? -9 : -26)
        u.power.value = Math.min(1, (0.6 - lanceAge) / 0.3)
      }
      beamAge += dt
      phaser.visible = beamAge < 0.42 && !hidden
      if (phaser.visible) {
        const u = phaser.material.uniforms
        u.from.value.set(0, -3.4, -26)
        locate(beamAim, state.yaw, sky, u.to.value)
        u.power.value = Math.min(1, (0.42 - beamAge) / 0.16)
      }
      for (let i = 0; i < bolts.length; i++) {
        const shot = state.shots[i],
          mesh = bolts[i]
        mesh.visible = !!shot && !hidden
        if (!mesh.visible) continue
        const { from, to } = mesh.material.uniforms
        locate(shot.from, state.yaw, sky, point)
        to.value.set(0, 0.4, -22)
        from.value.lerpVectors(point, to.value, shot.t)
        to.value.lerpVectors(point, to.value, Math.min(1, shot.t + 0.09))
      }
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
        locate(l.at, l.at.bow ? 0 : state.yaw, sky, u.at.value)
      }
      return !hidden && (state.contacts.length > 0 || live.length > 0 || phaser.visible || lance.visible)
    },
  }
}
