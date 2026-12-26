import * as T from 'three'

// The shields of the ship, seen from inside: a dome of hexagonal cells that is
// dark until something strikes it. A hit lights the cells around it, raising
// the shields runs once across the whole dome, and losing them tears it open.
const center = new T.Vector3(0, -2, 0)
const reach = new T.Vector3(27, 13, 21)
const most = 5

export function createBarrier({ keep, onGlass, clip }) {
  const hits = Array.from({ length: most }, () => new T.Vector4(0, 0, -1, 2))
  const uniforms = {
    hits: { value: hits },
    force: { value: new Float32Array(most) },
    weak: { value: 0 },
    sweep: { value: 2 },
    lost: { value: 2 },
  }
  // Only the half in front of the bow, where the window looks.
  const dome = new T.SphereGeometry(1, 56, 36, Math.PI * 1.08, Math.PI * 0.84)
  const mesh = keep(
    new T.Mesh(
      dome,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec3 d;
          ${onGlass}
          void main(){
            d=position;
            gl_Position=glass(vec3(${center.toArray().map((n) => n.toFixed(1))})+position*vec3(${reach.toArray().map((n) => n.toFixed(1))}));
          }`,
        fragmentShader: `
          uniform vec4 hits[${most}]; uniform float force[${most}];
          uniform float weak, sweep, lost;
          varying vec3 d; varying vec2 pane;
          float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
          void main(){
            ${clip}
            vec3 n=normalize(d);
            vec2 q=n.xy/(1.-n.z)*40.;
            // The nearer of two offset grids gives the hexagon.
            const vec2 s=vec2(1.,1.7320508);
            vec4 h=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5;
            vec4 o=vec4(q-h.xy*s,q-(h.zw+.5)*s);
            bool first=dot(o.xy,o.xy)<dot(o.zw,o.zw);
            vec2 at=abs(first?o.xy:o.zw), id=first?h.xy:h.zw+.5;
            float rim=max(dot(at,s*.5),at.x), w=fwidth(q.x)*1.2;
            float edge=smoothstep(.5-.06-w,.5-.01,rim)*(1.-smoothstep(.25,.7,w));
            float own=hash(id);
            float glow=0., wave=0., core=0.;
            for(int i=0;i<${most};i++){
              float t=hits[i].w;
              if(t>=1.) continue;
              float a=acos(clamp(dot(n,hits[i].xyz),-1.,1.)), f=force[i], left=(1.-t)*(1.-t);
              glow+=f*left*exp(-a*a*(85.-55.*t))*(.55+.75*own);
              wave+=f*left*exp(-pow((a-.5*sqrt(t)-.02)*20.,2.))*(1.-t);
              core+=f*pow(1.-t,5.)*exp(-a*a*420.);
            }
            vec3 cold=mix(vec3(.16,.62,1.),vec3(1.,.42,.16),weak);
            vec3 c=cold*(glow*(.16+1.25*edge)+wave*(.05+.5*edge))+vec3(.85,.95,1.)*core*.8;
            if(sweep<1.){
              float a=acos(clamp(-n.z,-1.,1.));
              float band=exp(-pow((a-1.5*sweep)*7.,2.))+.35*step(a,1.5*sweep)*(1.-sweep);
              c+=vec3(.2,.72,1.)*band*(.05+.5*edge)*(1.-sweep*.6);
            }
            if(lost<1.){
              // Cells go out one after the other, in no order.
              float on=smoothstep(own+.05,own-.12,lost*1.1);
              c+=vec3(1.,.4,.14)*on*(.04+.5*edge)*(1.-lost);
            }
            if(max(c.r,c.b)<.004) discard;
            gl_FragColor=vec4(c,1.);
          }`,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    ),
    6,
  )
  mesh.material.userData.animatedPanel = true
  let next = 0,
    up = null
  const ray = new T.Vector3()
  const aim = (p) => ray.copy(p).sub(center).divide(reach).normalize()
  return {
    // Where a shot from `p` meets the dome.
    meet: (p, out) => out.copy(aim(p)).multiply(reach).add(center),
    // A blow from `p`. `left` is what remains of the shields, from 0 to 1.
    strike(p, left, force = 1) {
      const d = aim(p)
      hits[next].set(d.x, d.y, d.z, 0)
      uniforms.force.value[next] = force
      next = (next + 1) % most
      uniforms.weak.value = Math.min(1, Math.max(0, 1 - left * 1.6))
      if (left <= 0) uniforms.lost.value = 0
    },
    update(raised, dt, hidden, reduced) {
      if (up === false && raised) uniforms.sweep.value = 0
      up = raised
      let busy = false
      for (const [i, h] of hits.entries()) {
        if (h.w >= 1) continue
        // Reduced motion keeps the light and drops the wave that runs outward.
        h.w = Math.min(2, h.w + dt / (reduced ? 0.6 : 0.95))
        if (reduced) uniforms.force.value[i] = Math.min(uniforms.force.value[i], 0.5)
        busy = true
      }
      for (const u of [uniforms.sweep, uniforms.lost]) {
        if (u.value >= 1) continue
        u.value = reduced ? 2 : u.value + dt / 1.1
        busy = true
      }
      mesh.visible = busy && !hidden
      return mesh.visible
    },
  }
}
