import * as T from 'three'
import { span } from '../layout.js'
import { air } from './weather.js'

// The ships outside are modeled and painted by scripts/ships. Each one is a file
// of vertices and three textures: its color, its normals, and the shade,
// roughness and glow of the finish.
export const files = {
  drone: ['./ships/drone.bin', './ships/drone-color.webp', './ships/drone-data.webp', './ships/drone-normal.webp'],
  dart: ['./ships/dart.bin', './ships/dart-color.webp', './ships/dart-data.webp', './ships/dart-normal.webp'],
  guardian: ['./ships/guardian.bin', './ships/guardian-color.webp', './ships/guardian-data.webp', './ships/guardian-normal.webp'],
  gunner: ['./ships/gunner.bin', './ships/gunner-color.webp', './ships/gunner-data.webp', './ships/gunner-normal.webp'],
  veil: ['./ships/veil.bin', './ships/veil-color.webp', './ships/veil-data.webp', './ships/veil-normal.webp'],
  foundry: ['./ships/foundry.bin', './ships/foundry-color.webp', './ships/foundry-data.webp', './ships/foundry-normal.webp'],
  mine: ['./ships/mine.bin', './ships/mine-color.webp', './ships/mine-data.webp', './ships/mine-normal.webp'],
  buoy: ['./ships/buoy.bin', './ships/buoy-color.webp', './ships/buoy-data.webp', './ships/buoy-normal.webp'],
  freighter: ['./ships/freighter.bin', './ships/freighter-color.webp', './ships/freighter-data.webp', './ships/freighter-normal.webp'],
  post: ['./ships/post.bin', './ships/post-color.webp', './ships/post-data.webp', './ships/post-normal.webp'],
  pod: ['./ships/pod.bin', './ships/pod-color.webp', './ships/pod-data.webp', './ships/pod-normal.webp'],
  cache: ['./ships/cache.bin', './ships/cache-color.webp', './ships/cache-data.webp', './ships/cache-normal.webp'],
  liner: ['./ships/liner.bin', './ships/liner-color.webp', './ships/liner-data.webp', './ships/liner-normal.webp'],
  trader: ['./ships/trader.bin', './ships/trader-color.webp', './ships/trader-data.webp', './ships/trader-normal.webp'],
  supply: ['./ships/supply.bin', './ships/supply-color.webp', './ships/supply-data.webp', './ships/supply-normal.webp'],
  impostor: ['./ships/impostor.bin', './ships/impostor-color.webp', './ships/impostor-data.webp', './ships/impostor-normal.webp'],
  hospital: ['./ships/hospital.bin', './ships/hospital-color.webp', './ships/hospital-data.webp', './ships/hospital-normal.webp'],
  convoy: ['./ships/convoy.bin', './ships/convoy-color.webp', './ships/convoy-data.webp', './ships/convoy-normal.webp'],
  slag: ['./ships/slag.bin', './ships/slag-color.webp', './ships/slag-data.webp', './ships/slag-normal.webp'],
  rocks: ['./ships/rocks.bin', './ships/rocks-color.webp', './ships/rocks-data.webp', './ships/rocks-normal.webp'],
  ice: ['./ships/ice.bin', './ships/ice-color.webp', './ships/ice-data.webp', './ships/ice-normal.webp'],
  wreck: ['./ships/wreck.bin', './ships/wreck-color.webp', './ships/wreck-data.webp', './ships/wreck-normal.webp'],
}

const white = [1, 1, 1]
// Which model from the fleet a contact wears, and the color of its lights.
// Painted hulls shine less like bare metal. The lights of some follow the
// story, and `molten` is the radius of a glowing core.
export const skins = {
  drone: { model: 'drone', light: [1, 0.4, 0.09], size: 1.3 },
  dart: { model: 'dart', light: [1, 0.62, 0.16], size: 1.15 },
  guardian: { model: 'guardian', light: [0.2, 0.62, 1], size: 1.1 },
  gunner: { model: 'gunner', light: [1, 0.2, 0.07], size: 1.1 },
  veil: { model: 'veil', light: [0.55, 0.3, 1], size: 1.2 },
  foundry: { model: 'foundry', light: [1, 0.46, 0.14], size: 1.7, molten: 1.93 },
  core: { model: 'foundry', light: [1, 0.46, 0.14], size: 1.7, molten: 1.93 },
  mine: { model: 'mine', light: [1, 0.22, 0.08], size: 0.62, follows: true },
  ally: { model: 'drone', light: [0.25, 1, 0.8], size: 1.1 },
  slag: { model: 'slag', light: [1, 0.46, 0.14], size: 1, molten: 1.05 },
  buoy: { model: 'buoy', light: white, size: 0.85, metal: 0.35, follows: true },
  freighter: { model: 'freighter', light: white, size: 0.72, metal: 0.35, follows: true },
  liner: { model: 'liner', light: white, size: 0.6, metal: 0.35, follows: true },
  post: { model: 'post', light: white, size: 0.8, metal: 0.35 },
  pod: { model: 'pod', light: white, size: 0.75, metal: 0.35 },
  cache: { model: 'cache', light: white, size: 0.7, metal: 0.35 },
  ice: { model: 'ice', light: white, size: 2.8, metal: 0.12 },
  wreck: { model: 'wreck', light: white, size: 0.9, metal: 0.6 },
  caller: { model: 'freighter', light: white, size: 0.74, metal: 0.35 },
  trader: { model: 'trader', light: white, size: 0.74, metal: 0.4 },
  supply: { model: 'supply', light: white, size: 0.74, metal: 0.35 },
  impostor: { model: 'impostor', light: white, size: 0.74, metal: 0.45 },
  hospital: { model: 'hospital', light: white, size: 0.74, metal: 0.3 },
  convoy: { model: 'convoy', light: white, size: 0.74, metal: 0.4 },
}

// scripts/ships/pack.py stores the steps between vertices, folded so that small
// negative ones stay small, and low and high bytes apart.
export function unpack(buffer) {
  const [count, length] = new Uint32Array(buffer, 0, 2),
    [reach] = new Float32Array(buffer, 8, 1),
    bytes = new Uint8Array(buffer)
  let at = 12
  const take = (Kind, size, count) => {
    const list = new Kind(count * size),
      width = Kind.BYTES_PER_ELEMENT
    for (let c = 0; c < size; c++) {
      let value = 0
      for (let i = 0, to = c; i < count; i++, to += size) {
        let step = 0
        for (let b = 0; b < width; b++) step |= bytes[at + i + b * count] << (8 * b)
        value += (step >>> 1) ^ -(step & 1)
        list[to] = value
      }
      at += count * width
    }
    return list
  }
  return {
    // The fourth number of a place says which leaf of a hatch it belongs to.
    place: [take(Int16Array, 4, count), 4],
    normal: [take(Int8Array, 4, count), 4, true],
    tangent: [take(Int8Array, 4, count), 4, true],
    uv: [take(Uint16Array, 2, count), 2, true],
    center: [take(Int8Array, 4, count), 4, true],
    index: take(count > 65535 ? Uint32Array : Uint16Array, 1, length),
    reach,
  }
}

const vertexShader = /* glsl */ `
  attribute vec4 place, center, tangent;
  uniform float reach, open, age;
  uniform vec4 leaf;
  varying vec2 spot; varying vec3 n, along, toEye, shape; varying float hand;
  mat3 roll(vec3 a,float r){
    float c=cos(r), s=sin(r), k=1.-c;
    return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);
  }
  void main(){
    vec3 p=place.xyz*(reach/32767.), N=normal, A=tangent.xyz;
    spot=uv; shape=p; hand=tangent.w;
    if(place.w!=0.){
      // The leaves of a hatch swing around their hinge.
      mat3 swing=roll(vec3(0.,1.,0.),place.w*open*leaf.w);
      vec3 hinge=vec3(leaf.x*place.w,leaf.yz);
      p=swing*(p-hinge)+hinge; N=swing*N; A=swing*A;
    }
    if(age>0.){
      // A ship breaks up along its own seams, and every plate flies alone.
      vec3 c=center.xyz*reach;
      vec3 h=fract(sin(vec3(dot(c,vec3(12.7,31.1,7.4)),dot(c,vec3(26.9,18.3,24.6)),dot(c,vec3(11.3,27.1,16.8))))*4375.85);
      mat3 tumble=roll(normalize(h-.5),(h.x*9.-4.5)*age);
      vec3 fling=(normalize(c+.001)*(.7+1.6*h.y)+(h-.5)*1.5)*reach;
      p=c+fling*(1.-exp(-1.5*age))+tumble*(p-c)*(1.-smoothstep(.62+.3*h.z,1.,age));
      N=tumble*N; A=tumble*A;
    }
    vec4 q=modelMatrix*vec4(p,1.);
    n=mat3(modelMatrix)*N; along=mat3(modelMatrix)*A;
    toEye=cameraPosition-q.xyz;
    gl_Position=projectionMatrix*viewMatrix*q;
  }`
const fragmentShader = /* glsl */ `
  uniform sampler2D paint, finish, relief;
  uniform vec3 sun, light; uniform vec4 haze;
  uniform float pulse, harm, fade, age, sheen, molten, clock, metal;
  varying vec2 spot; varying vec3 n, along, toEye, shape; varying float hand;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  float soft(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  const vec3 keyWay=vec3(-.590,.533,.606), backWay=vec3(.612,.298,-.733);
  // What a hull reflects: deep space, the lit world below, the star, and the
  // long bright flank of the ship it is facing.
  vec3 around(vec3 d,float rough){
    float wide=.08+rough*.9;
    vec3 c=mix(vec3(.016,.03,.06),vec3(.05,.085,.14),smoothstep(-.6,.9,d.y));
    c+=vec3(.07,.19,.36)*smoothstep(.1+wide,-.35-wide*.3,d.y+.25*d.z);
    float bar=smoothstep(wide,0.,abs(d.y-.34-.12*d.x)-.07)*smoothstep(-.2-wide,.5,d.z);
    c+=vec3(.52,.62,.74)*bar*(1.-.55*rough);
    c+=vec3(1.7,1.55,1.35)*sun*smoothstep(1.-.02-.5*rough*rough,1.,dot(d,keyWay))*(1.25-rough);
    c+=vec3(.3,.62,1.1)*smoothstep(1.-.1-.7*rough,1.,dot(d,backWay))*(1.2-rough);
    return c;
  }
  float lobe(float nh,float a){ float k=nh*nh*(a*a-1.)+1.; return a*a/(3.1416*k*k); }
  void main(){
    float left=1.;
    if(fade>0.){
      // Scale by scale from the tips of the wings to the eye in the middle.
      vec2 scale=vec2(shape.x*4.2,shape.z*4.2+floor(mod(shape.x*4.2,2.))*.5);
      float reachOut=1.-min(1.,abs(shape.x)/5.);
      left=.72*reachOut+.2*hash(floor(scale))+.08*soft(shape.xz*9.)-fade*1.06;
      if(left<-.03) discard;
    }
    vec3 base=texture2D(paint,spot).rgb, data=texture2D(finish,spot).rgb, b=texture2D(relief,spot).xyz*2.-1.;
    vec3 N=normalize(n), A=normalize(along-N*dot(along,N)), V=normalize(toEye);
    N=normalize(A*b.x+cross(N,A)*hand*b.y+N*max(b.z,.2));
    float ndv=max(.02,dot(N,V));
    float shade=data.r, rough=clamp(data.g,.16,1.), glow=smoothstep(.35,.75,data.b);
    // Hits burn patches into the hull, with embers along their edges.
    float burn=harm>0.?soft(shape.xy*1.7+shape.z*1.3+3.)*.65+soft(shape.yz*4.6+shape.x)*.35:1.;
    float scar=harm>0.?smoothstep(.07,-.07,burn-harm*.56):0.;
    float ember=harm>0.?exp(-pow((burn-harm*.56)*48.,2.)):0.;
    base*=1.-.85*scar; rough=mix(rough,.9,scar);
    vec3 f0=mix(vec3(.05),min(vec3(1.),base*2.4+.05),metal*(1.-glow));
    // Bright paint would wash out in the light that bare metal needs.
    vec3 body=base*mix(1.,.62,metal/.8*(1.-glow))*mix(.52,1.,max(glow,metal/.8));
    vec3 c=vec3(0.);
    float nl=max(0.,dot(N,keyWay)), nb=max(0.,dot(N,backWay));
    vec3 H=normalize(keyWay+V), K=normalize(backWay+V);
    float a=rough*rough;
    vec3 rim=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-ndv,5.);
    c+=(body*1.25+f0*min(6.,lobe(max(0.,dot(N,H)),a))*.55)*vec3(3.1,2.85,2.5)*sun*nl;
    c+=(body+f0*min(6.,lobe(max(0.,dot(N,K)),a))*.5)*vec3(.5,.95,1.75)*nb;
    c+=body*mix(vec3(.12,.24,.4),vec3(.2,.26,.34),N.y*.5+.5)*shade*1.5;
    c+=around(reflect(-V,N),rough)*rim*sheen*mix(shade,1.,.25);
    c*=mix(.45,1.,shade);
    c+=vec3(1.4,.36,.07)*ember*smoothstep(.42,.8,soft(shape.xy*5.+shape.z*3.+pulse*.6));
    // The lights burn white in the middle and keep their color at the edge.
    vec3 lamp=base*light*2.1+vec3(1.,.9,.78)*pow(ndv,3.)*.5;
    if(molten>0.&&length(shape)<molten){
      // Slag drifts over the melt and tears open along bright seams.
      vec2 flow=shape.xy*vec2(1.5,1.9)+vec2(shape.z*.7,-clock*.12);
      float drift=soft(flow*1.3+clock*.05), cells=soft(flow*1.7+drift*2.2)*.6+soft(flow*4.1-drift*1.6)*.28+soft(flow*9.)*.12;
      float seam=exp(-abs(cells-.5)*15.), crust=smoothstep(.46,.74,cells);
      lamp=mix(vec3(1.15,.33,.045),vec3(.34,.05,.012),crust)+vec3(1.1,.72,.26)*seam;
      lamp*=.8+.6*pow(ndv,1.5);
    }
    c=mix(c,lamp*max(.04,pulse),glow*(1.-scar));
    if(age>0.) c=c*(1.-.5*age)+vec3(1.5,.42,.09)*pow(max(0.,1.-age),4.)*soft(shape.xy*3.+shape.z*2.);
    c=mix(c,haze.rgb,haze.a*(1.-exp(-length(toEye)*.016)));
    c+=vec3(.55,.38,1.)*(smoothstep(.07,0.,left)*1.15+smoothstep(.3,0.,left)*.2)*step(.01,fade);
    gl_FragColor=vec4(c,1.);
  }`

const blank = new T.DataTexture(new Uint8Array([90, 90, 95, 255]), 1, 1)
blank.needsUpdate = true

// Nobody sees a ship before the bridge stands. So the fleet waits for the
// bridge and then fills in one model after the other.
const ready = () =>
  new Promise((done) => {
    const { body } = document
    const look = () => body.dataset.ready && (watch.disconnect(), done())
    const watch = new MutationObserver(look)
    watch.observe(body, { attributes: true, attributeFilter: ['data-ready'] })
    look()
  })

export function createFleet() {
  // The default manager reports the bridge as loaded and must not do so twice.
  const manager = new T.LoadingManager(),
    images = new T.ImageLoader(manager),
    shapes = new T.FileLoader(manager).setResponseType('arraybuffer')
  const map = (color) => {
    const t = new T.Texture()
    t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
    t.anisotropy = 4
    return t
  }
  const models = {}
  for (const name in files)
    models[name] = {
      geometry: new T.BufferGeometry(),
      reach: { value: 1 },
      paint: { value: map(true) },
      finish: { value: map() },
      relief: { value: map() },
    }
  async function fill(name) {
    const { geometry, reach, paint, finish, relief } = models[name],
      [shape, ...pictures] = files[name]
    const [packed, ...drawn] = await Promise.all([shapes.loadAsync(shape), ...pictures.map((p) => images.loadAsync(p))])
    ;[paint, finish, relief].forEach(({ value }, i) => {
      value.image = drawn[i]
      value.needsUpdate = true
    })
    const plain = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    const { index, reach: size, ...attributes } = unpack(await new Response(plain).arrayBuffer())
    reach.value = size
    // Last of all, because a ship appears as soon as it has a shape.
    for (const key in attributes) geometry.setAttribute(key, new T.BufferAttribute(...attributes[key]))
    geometry.setIndex(new T.BufferAttribute(index, 1))
  }
  const loaded = ready().then(async () => {
    for (const name in files) await fill(name).catch((error) => console.error('No model for ' + name, error))
  })
  return {
    models,
    loaded,
    // Every mesh has a material of its own, because damage and light differ.
    mesh() {
      const uniforms = { ...air, paint: { value: blank }, finish: { value: blank }, relief: { value: blank }, reach: { value: 1 }, open: { value: 0 }, leaf: { value: new T.Vector4() }, age: { value: 0 }, pulse: { value: 1 }, harm: { value: 0 }, fade: { value: 0 }, sheen: { value: 1 }, metal: { value: 0.8 }, molten: { value: 0 }, clock: { value: 0 }, light: { value: new T.Color(1, 1, 1) } }
      const m = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, toneMapped: false }))
      m.frustumCulled = false
      m.visible = false
      return m
    },
    dress(mesh, { model: name, light, size, metal = 0.8, molten = 0 }) {
      const model = models[name],
        u = mesh.material.uniforms
      u.light.value.setRGB(...light)
      u.metal.value = metal
      u.molten.value = molten
      u.open.value = 0
      mesh.scale.setScalar(size)
      mesh.geometry = model.geometry
      for (const key of ['paint', 'finish', 'relief']) u[key].value = model[key].value
      u.reach = model.reach
    },
  }
}

// Ships outside get a picture of their own, with true depth and smooth edges.
// The window shows that picture on its glass, so the frame and the consoles
// still cover it.
export function createView(root, onGlass, clip) {
  const scene = new T.Scene(),
    eye = new T.PerspectiveCamera(),
    size = new T.Vector2(),
    old = new T.Color()
  const target = new T.WebGLRenderTarget(2, 2, { samples: 4, type: T.HalfFloatType })
  const near = 0.5,
    far = 900
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2, 40, 1),
    new T.ShaderMaterial({
      uniforms: { picture: { value: target.texture } },
      vertexShader: `
        varying vec3 screen;
        ${onGlass}
        void main(){
          vec3 spot=vec3(position.x*${(3.94 * span).toFixed(4)},1.692+position.y*1.32,${(-5.19 * span).toFixed(4)});
          spot.z+=.49*position.x*position.x;
          gl_Position=glass(cameraPosition+(spot-cameraPosition)*60.);
          screen=gl_Position.xyw;
        }`,
      fragmentShader: `
        uniform sampler2D picture;
        varying vec3 screen; varying vec2 pane;
        void main(){
          ${clip}
          vec4 c=texture2D(picture,screen.xy/screen.z*.5+.5);
          if(c.a<.002) discard;
          gl_FragColor=vec4(c.rgb/c.a,1.);
          #include <colorspace_fragment>
          gl_FragColor=vec4(gl_FragColor.rgb*c.a,c.a);
        }`,
      transparent: true,
      premultipliedAlpha: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  )
  mesh.material.userData.animatedPanel = true
  mesh.renderOrder = 6
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    const now = renderer.getRenderTarget()
    if (now) size.set(now.width, now.height)
    else renderer.getDrawingBufferSize(size)
    target.setSize(size.x, size.y)
    eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false
    eye.matrixWorld.copy(camera.matrixWorld)
    eye.matrixWorldInverse.copy(camera.matrixWorldInverse)
    eye.projectionMatrix.copy(camera.projectionMatrix)
    eye.projectionMatrix.elements[10] = -(far + near) / (far - near)
    eye.projectionMatrix.elements[14] = (-2 * far * near) / (far - near)
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    const alpha = renderer.getClearAlpha(),
      auto = renderer.autoClear
    renderer.getClearColor(old)
    renderer.setRenderTarget(target)
    renderer.setClearColor(0, 0)
    renderer.autoClear = true
    renderer.render(scene, eye)
    renderer.autoClear = auto
    renderer.setClearColor(old, alpha)
    renderer.setRenderTarget(now)
  }
  root.add(mesh)
  return { scene, mesh }
}
