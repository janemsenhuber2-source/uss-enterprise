import * as T from 'three'

// Damaged opponents trail smoke and throw sparks. A puff stays where it left
// the ship and drifts, so a moving ship draws its own trail. All puffs of a
// fight share one mesh.
const most = 120
const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]

export function createSmoke({ sail, locate }) {
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(corners, 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  const place = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4)
  const look = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4)
  const way = new T.InstancedBufferAttribute(new Float32Array(most * 3), 3)
  g.setAttribute('place', place)
  g.setAttribute('look', look)
  g.setAttribute('way', way)
  g.instanceCount = 0
  const mesh = sail(
    new T.Mesh(
      g,
      new T.ShaderMaterial({
        vertexShader: `
          attribute vec4 place, look; attribute vec3 way;
          varying vec2 q; varying vec4 l;
          void main(){
            q=position.xy; l=look;
            vec4 v=viewMatrix*vec4(place.xyz,1.);
            if(look.w>.5){
              // A spark is a streak along its way.
              vec2 d=(viewMatrix*vec4(way,0.)).xy;
              d=length(d)>.001?normalize(d):vec2(0.,1.);
              v.xy+=(d*q.y*5.+vec2(-d.y,d.x)*q.x)*place.w;
            }else{
              float a=look.y*6.28+look.x*(look.y-.5)*1.4;
              v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*place.w;
            }
            gl_Position=projectionMatrix*v;
          }`,
        fragmentShader: `
          varying vec2 q; varying vec4 l;
          float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
          float soft(vec2 p){
            vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
          }
          void main(){
            float age=l.x, d=length(q);
            if(l.w>.5){
              float s=exp(-q.x*q.x*5.)*smoothstep(1.,.2,abs(q.y))*(1.-age);
              gl_FragColor=vec4(vec3(1.5,.8,.3)*s,s*.6);
              return;
            }
            float n=soft(q*2.1+l.y*40.)*.55+soft(q*4.7-l.y*23.)*.3+soft(q*10.+l.y*7.)*.15;
            float body=smoothstep(1.,.15,d+(n-.5)*1.1)*smoothstep(1.,.75,d);
            float cover=body*l.z*pow(1.-age,1.3)*smoothstep(0.,.06,age);
            // Lit from the upper left like the ships, and still glowing where fresh.
            float light=.5+.5*dot(q,vec2(-.62,.6))+(n-.5)*.9;
            vec3 c=mix(vec3(.03,.032,.04),vec3(.42,.42,.45),clamp(light,0.,1.));
            c+=vec3(1.5,.42,.08)*pow(1.-age,7.)*smoothstep(.3,.7,n)*2.;
            if(cover<.004) discard;
            gl_FragColor=vec4(c*cover,cover);
          }`,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        toneMapped: false,
      }),
    ),
  )
  mesh.renderOrder = 3
  const puffs = [],
    owed = new Map(),
    at = new T.Vector3()
  const any = (r) => (Math.random() - 0.5) * 2 * r

  function add(c, size, spark, hurt) {
    if (puffs.length >= most) puffs.shift()
    const side = (c.id % 2 ? 1 : -1) * size * 0.45
    puffs.push({
      c: { x: c.x, y: c.y, h: c.h },
      off: new T.Vector3(side + any(size * 0.15), size * 0.3 + any(size * 0.15), any(size * 0.2)),
      way: spark ? new T.Vector3(any(5), 1.5 + any(4), any(4)) : new T.Vector3(side * 1.1 + any(0.2), 0.75 + any(0.2), any(0.2)),
      t: 0,
      span: spark ? 0.5 + Math.random() * 0.5 : 2.2 + Math.random() * 1.4,
      seed: Math.random(),
      size: spark ? 0.05 + size * 0.02 : size * (0.34 + 0.24 * hurt),
      thick: 0.6 + 0.4 * hurt,
      spark,
    })
  }

  return {
    // Called for every opponent in sight. `hurt` runs from 0 to 1.
    trail(c, size, hurt, dt, reduced) {
      if (hurt < 0.3 || dt <= 0) return
      let due = (owed.get(c.id) || 0) + dt * (3 + 6 * hurt) * (reduced ? 0.6 : 1)
      for (; due >= 1; due--) add(c, size, false, hurt)
      owed.set(c.id, due)
      // Something shorts out every now and then and throws a handful of sparks.
      if (!reduced && Math.random() < dt * hurt * 1.1) for (let i = 0; i < 7; i++) add(c, size, true, hurt)
    },
    update(yaw, sky, dt, hidden, over) {
      if (over) {
        puffs.length = 0
        owed.clear()
      }
      let n = 0
      for (const p of [...puffs]) {
        p.t += dt / p.span
        if (p.t >= 1) {
          puffs.splice(puffs.indexOf(p), 1)
          continue
        }
        p.off.addScaledVector(p.way, dt)
        locate(p.c, yaw, sky, at).add(p.off)
        place.setXYZW(n, at.x, at.y, at.z, p.size * (p.spark ? 1 : 1 + 2.6 * Math.sqrt(p.t)))
        look.setXYZW(n, p.t, p.seed, p.thick, Number(p.spark))
        way.setXYZ(n, p.way.x, p.way.y, p.way.z)
        n++
      }
      g.instanceCount = n
      mesh.visible = n > 0 && !hidden
      if (n) place.needsUpdate = look.needsUpdate = way.needsUpdate = true
    },
  }
}
