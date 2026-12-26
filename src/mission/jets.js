import * as T from 'three'

// Where the engines of each model open: x, y and z of the mouth, and its
// radius. They point aft, toward -z, like the models in scripts/ships.
const pair = (x, y, z, r) => [[-x, y, z, r], [x, y, z, r]]
export const nozzles = {
  drone: [[-0.48, 0.28, -1.94, 0.19], [0, -0.56, -1.94, 0.19], [0.48, 0.28, -1.94, 0.19]],
  dart: [...pair(0.62, 0.17, -2.27, 0.17), [0, 0, -2.51, 0.15]],
  guardian: [...pair(0.44, 0.44, -2.14, 0.2), ...pair(0.44, -0.44, -2.14, 0.2)],
  gunner: pair(0.62, -0.08, -2.93, 0.27),
  freighter: pair(0.86, 0.02, -5.43, 0.28),
  liner: pair(2.1, -0.32, -4.86, 0.3),
  trader: pair(0.84, -0.12, -3.77, 0.26),
  supply: pair(0.66, 0.1, -4.58, 0.28),
  impostor: pair(0.66, 0.1, -4.58, 0.28),
  hospital: pair(1.6, -0.05, -4.19, 0.26),
  convoy: [...pair(0.44, 0.42, -1.03, 0.17), [-3, -0.78, -1.88, 0.15], [-2.2, -0.78, -1.88, 0.15], [2.12, -0.27, -2.81, 0.15], [2.88, -0.27, -2.81, 0.15], [-0.26, 1.33, -4.79, 0.14], [0.46, 1.33, -4.79, 0.14]],
}
const blue = [0.3, 0.66, 1],
  amber = [1, 0.56, 0.2]
const fires = { freighter: amber, trader: amber, supply: amber, impostor: amber }

// All plumes of a model are one open cone each, merged into one mesh. x and y
// run around the cone, z along it, and `mouth` says where it belongs.
function plumes(list) {
  const around = 14,
    along = 10,
    place = [],
    mouth = [],
    index = []
  for (const at of list)
    for (let j = 0, base = place.length / 3; j <= along; j++)
      for (let i = 0; i < around; i++) {
        const a = (i / around) * Math.PI * 2
        place.push(Math.cos(a), Math.sin(a), j / along)
        mouth.push(...at)
        if (j === along) continue
        const o = base + j * around,
          k = (i + 1) % around
        index.push(o + i, o + k, o + around + i, o + k, o + around + k, o + around + i)
      }
  // Seen from behind a cone is only a ring, so each engine also has a soft halo
  // on a card that faces the eye. A z of -1 marks its corners.
  for (const at of list) {
    const o = place.length / 3
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      place.push(x, y, -1)
      mouth.push(...at)
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(place, 3))
  g.setAttribute('mouth', new T.Float32BufferAttribute(mouth, 4))
  g.setIndex(index)
  return g
}
const shapes = {}

export function createJet() {
  const uniforms = { drive: { value: 0 }, clock: { value: 0 }, color: { value: new T.Color() } }
  const mesh = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
        attribute vec4 mouth;
        uniform float drive;
        varying vec3 n, toEye; varying float t, far; varying vec2 card;
        void main(){
          t=position.z; far=mouth.x+mouth.y; card=position.xy;
          if(t<-.5){
            vec4 m=modelMatrix*vec4(mouth.xy,mouth.z-mouth.w*.3,1.);
            float size=mouth.w*length(modelMatrix[0].xyz)*(2.4+2.2*drive);
            // Only a mouth that opens toward the eye shows its halo.
            n=normalize(mat3(modelMatrix)*vec3(0.,0.,-1.)); toEye=cameraPosition-m.xyz;
            vec4 v=viewMatrix*m; v.xy+=position.xy*size;
            gl_Position=projectionMatrix*v;
            return;
          }
          // It swells a little behind the mouth and then runs to a point.
          float wide=mouth.w*(.92+.35*t)*pow(max(0.,1.-t),.55);
          float reach=mouth.w*(2.5+13.*drive);
          vec4 q=modelMatrix*vec4(mouth.xy+position.xy*wide,mouth.z+.02-t*reach,1.);
          n=mat3(modelMatrix)*vec3(position.xy,0.);
          toEye=cameraPosition-q.xyz;
          gl_Position=projectionMatrix*viewMatrix*q;
        }`,
      fragmentShader: `
        uniform float drive, clock; uniform vec3 color;
        varying vec3 n, toEye; varying float t, far; varying vec2 card;
        void main(){
          if(t<-.5){
            float d=length(card), aft=smoothstep(-.1,.75,dot(normalize(n),normalize(toEye)));
            float glow=(exp(-d*4.2)*.75+exp(-d*d*26.)*.6)*smoothstep(1.,.55,d)*aft*(.4+.8*drive)*(1.+.05*sin(clock*31.+far*5.));
            vec3 h=color*glow+vec3(1.,.95,.88)*glow*glow*.4;
            gl_FragColor=vec4(h,clamp(max(h.r,max(h.g,h.b)),0.,1.)*.6);
            return;
          }
          // Thick gas is brightest where the eye looks through its middle.
          float deep=pow(abs(dot(normalize(n),normalize(toEye))),1.6);
          float tail=pow(1.-t,2.1);
          float knots=1.+.45*drive*cos(t*(21.-8.*t))*(1.-t);
          float live=1.+.07*sin(clock*31.+far*5.)+.05*sin(clock*53.+t*9.);
          float power=deep*tail*knots*live*(.35+.85*drive);
          vec3 c=color*power*1.5+vec3(1.,.95,.88)*pow(deep,3.)*pow(1.-t,7.)*(.3+drive);
          float cover=clamp(max(c.r,max(c.g,c.b)),0.,1.);
          if(cover<.003) discard;
          gl_FragColor=vec4(c,cover);
        }`,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      toneMapped: false,
    }),
  )
  mesh.frustumCulled = false
  mesh.visible = false
  return {
    mesh,
    // The plume follows its throttle with a short delay.
    burn(model, light, want, dt, t) {
      const list = nozzles[model]
      uniforms.drive.value += (want - uniforms.drive.value) * Math.min(1, dt * 3)
      mesh.visible = !!list && uniforms.drive.value > 0.03
      if (!mesh.visible) return
      mesh.geometry = shapes[model] ||= plumes(list)
      uniforms.clock.value = t
      uniforms.color.value.setRGB(...light)
    },
  }
}
// Painted ships burn blue or amber, everybody else in the color of its lights.
export const fire = ({ model, light, metal }) => fires[model] || (metal ? blue : light)
