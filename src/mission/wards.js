import * as T from 'three'

// The shell that a guardian puts around everybody it covers. It is a faint rim
// in peace, lights up where a phaser strikes, and goes out cell by cell once
// the guardian is gone.
const most = 6

export function createWards({ sail, locate }) {
  // The pole of the sphere faces the eye, so the seam of the pattern stays on
  // the outline where nobody sees it.
  const ball = new T.SphereGeometry(1, 32, 20)
  const shells = Array.from({ length: most }, () => {
    const uniforms = { on: { value: 0 }, off: { value: 0 }, hit: { value: 1 }, clock: { value: 0 } }
    const mesh = sail(
      new T.Mesh(
        ball,
        new T.ShaderMaterial({
          uniforms,
          vertexShader: `
            varying vec3 n, toEye;
            void main(){
              vec4 p=modelMatrix*vec4(position,1.);
              n=position; toEye=normalize((inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position);
              gl_Position=projectionMatrix*viewMatrix*p;
            }`,
          fragmentShader: `
            uniform float on, off, hit, clock;
            varying vec3 n, toEye;
            float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
            void main(){
              vec3 N=normalize(n);
              float facing=clamp(dot(N,normalize(toEye)),0.,1.);
              vec2 q=N.xy/(1.+abs(N.z))*7.;
              const vec2 s=vec2(1.,1.7320508);
              vec4 h=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5;
              vec4 o=vec4(q-h.xy*s,q-(h.zw+.5)*s);
              bool first=dot(o.xy,o.xy)<dot(o.zw,o.zw);
              vec2 at=abs(first?o.xy:o.zw), id=first?h.xy:h.zw+.5;
              float rim=max(dot(at,s*.5),at.x), w=fwidth(rim)*1.3;
              float edge=smoothstep(.5-.05-w,.5-.01,rim)*(1.-smoothstep(.2,.6,w));
              float own=hash(id), turn=pow(1.-facing,2.6);
              // Light runs slowly over the shell, a little different in each cell.
              float calm=.75+.25*sin(clock*1.3+own*6.28);
              float power=(turn*(.34+.5*edge)+.1*edge*calm)*on;
              if(hit<1.){
                // Phasers come from below the window.
                float a=acos(clamp(dot(N,normalize(vec3(0.,-.45,1.))),-1.,1.)), left=(1.-hit)*(1.-hit);
                power+=left*on*(exp(-a*a*(5.-3.*hit))*(.22+1.1*edge)+exp(-pow((a-2.2*hit)*5.,2.))*(.1+.5*edge)+turn*.6);
              }
              vec3 c=vec3(.2,.66,1.);
              if(off>0.){
                power=(power+.35*edge+.2*turn)*smoothstep(own+.04,own-.1,off*1.12);
                c=mix(c,vec3(1.,.55,.25),smoothstep(0.,.5,off));
              }
              if(power<.004) discard;
              vec3 light=c*power+vec3(.8,.95,1.)*pow(min(power,1.2),3.)*.35;
              // It only adds light and hides very little of the ship inside.
              gl_FragColor=vec4(light,clamp(power,0.,1.)*.3);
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
    mesh.renderOrder = 4
    return { mesh, uniforms, id: null, at: null }
  })
  const free = (shell) => {
    shell.id = null
    shell.mesh.visible = false
  }
  return {
    // Returns how far from the ship the shell stopped the shot.
    strike(contact) {
      const shell = shells.find((s) => s.id === contact.id)
      if (!shell || shell.uniforms.off.value) return 0
      shell.uniforms.hit.value = 0
      return shell.mesh.scale.x
    },
    // `covered` are the contacts under a guardian, `radius` the size of a shell.
    update(covered, contacts, radius, yaw, sky, dt, t, hidden, reduced) {
      for (const c of covered) {
        if (shells.some((s) => s.id === c.id && !s.uniforms.off.value)) continue
        const shell = shells.find((s) => s.id === null)
        if (!shell) break
        const u = shell.uniforms
        shell.id = c.id
        u.on.value = u.off.value = 0
        u.hit.value = 1
      }
      for (const shell of shells) {
        if (shell.id === null) continue
        const u = shell.uniforms,
          c = contacts.find((o) => o.id === shell.id)
        // A ship that is destroyed takes its shell along.
        if (!c) {
          free(shell)
          continue
        }
        u.clock.value = reduced ? 0 : t
        u.hit.value = Math.min(1, u.hit.value + dt / 0.7)
        if (covered.includes(c)) u.on.value = Math.min(1, u.on.value + dt * 1.5)
        else if ((u.off.value += dt / 1.2) >= 1) {
          free(shell)
          continue
        }
        shell.mesh.visible = !hidden
        locate(c, yaw, sky, shell.mesh.position)
        shell.mesh.scale.setScalar(radius(c))
        shell.mesh.lookAt(0, 1.7, 0)
      }
    },
  }
}
