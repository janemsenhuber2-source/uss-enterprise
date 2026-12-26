import * as T from 'three'

// The phasers of the ship: two beams from the edge of the hull that meet on
// the target, and what flies off where they hit.
const emitters = [new T.Vector3(-2.6, -3.5, -25), new T.Vector3(2.6, -3.5, -25)]
const span = 0.55
export const noise = `
  float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  float soft(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }`
export const light = {
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
  toneMapped: false,
}

export function createPhaser({ keep, onGlass, clip }) {
  const age = { value: 9 },
    to = { value: new T.Vector3() },
    seed = { value: 0 },
    still = { value: 0 }
  const ribbon = new T.PlaneGeometry(1, 2, 40, 1).translate(0.5, 0, 0)
  const beams = emitters.map((from) => {
    const mesh = keep(
      new T.Mesh(
        ribbon,
        new T.ShaderMaterial({
          uniforms: { from: { value: from }, to, age, seed, still },
          vertexShader: `
            uniform vec3 from,to;
            varying float along, across, reach;
            ${onGlass}
            void main(){
              vec3 p=mix(from,to,position.x);
              vec3 side=normalize(cross(to-from,p-cameraPosition));
              along=position.x; across=position.y; reach=length(to-from);
              gl_Position=glass(p+side*across*1.05);
            }`,
          fragmentShader: `
            uniform float age, seed, still;
            varying float along, across, reach; varying vec2 pane;
            ${noise}
            void main(){
              ${clip}
              // The head runs out fast, and at the end the beam lets go of the ship.
              float head=age*9., tail=max(0.,age-.62)*2.7;
              if(along>head||along<tail) discard;
              float d=abs(across), run=along*reach;
              float t=age*(1.-still);
              // Threads of light twist around the core toward the target.
              float twist=sin(run*1.1-t*38.+seed)*.3;
              float thread=exp(-pow((across-twist)*9.,2.))+exp(-pow((across+twist)*9.,2.));
              float flow=.72+.55*soft(vec2(run*.9-t*46.,seed+across*1.5));
              float hold=smoothstep(1.,.55,age);
              float core=exp(-d*d*330.), sheath=exp(-d*8.);
              vec3 c=vec3(1.,.98,.92)*core*1.5+vec3(.18,.72,1.)*sheath*1.05*flow+vec3(.3,.85,1.)*thread*.32*flow;
              // Brighter where it leaves the hull and where its front is.
              c*=1.+1.2*exp(-along*14.)+exp(-(head-along)*9.)*step(head,1.4);
              // Both ends run to a soft point.
              float ends=smoothstep(head,head-.1,along+d*.12)*(tail>0.?smoothstep(tail,tail+.12,along-d*.12):1.);
              if(head>1.15) ends=tail>0.?smoothstep(tail,tail+.12,along-d*.12):1.;
              gl_FragColor=vec4(c*hold*ends*smoothstep(1.,.6,d),1.);
            }`,
          ...light,
        }),
      ),
      8,
    )
    mesh.material.userData.animatedPanel = true
    return mesh
  })
  const strike = { value: 0 }
  const splash = keep(
    new T.Mesh(
      new T.PlaneGeometry(2, 2, 12, 12),
      new T.ShaderMaterial({
        uniforms: { to, age, seed, still, shell: strike, size: { value: 4 } },
        vertexShader: `
          uniform vec3 to; uniform float size;
          varying vec2 q, back;
          ${onGlass}
          void main(){
            vec3 f=normalize(to-cameraPosition), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f);
            vec3 home=vec3(0.,-3.5,-25.)-to;
            back=normalize(vec2(dot(home,r),dot(home,u))+vec2(0.,-.001));
            q=position.xy;
            gl_Position=glass(to+(r*q.x+u*q.y)*size);
          }`,
        fragmentShader: `
          uniform float age, seed, still, shell;
          varying vec2 q, back, pane;
          ${noise}
          void main(){
            ${clip}
            float t=clamp((age-.1)/.9,0.,1.);
            if(age<.1) discard;
            float d=length(q), a=atan(q.y,q.x);
            float n=soft(q*7.+seed)*.6+soft(q*17.-seed)*.4;
            // A white point that boils while the beam holds, then an orange glow.
            float hold=smoothstep(.75,.45,age);
            vec3 hot=mix(vec3(1.,.5,.14),vec3(.25,.72,1.),shell);
            vec3 c=vec3(1.,.97,.9)*exp(-d*d*(300.+160.*n))*(1.5*hold+.2);
            c+=hot*exp(-d*(9.+9.*n))*(1.1*hold+.75*(1.-t))*(.55+.9*n);
            if(shell<.5){
              // Molten sparks fly back the way the beam came, in a wide fan.
              for(int k=0;k<3;k++){
                float slices=26.+13.*float(k), s=(a/6.28318+.5)*slices, id=floor(s);
                float dice=hash(vec2(id,seed+float(k)*7.));
                vec2 way=vec2(cos((id+.5)/slices*6.28318-3.14159),sin((id+.5)/slices*6.28318-3.14159));
                float fan=smoothstep(-.55,.75,dot(way,back));
                float go=(.2+.78*dice)*fan*(1.-exp(-3.4*t));
                float across=abs(fract(s)-.5)*6.28318/slices*d;
                float streak=smoothstep(go-.2*(1.-t),go,d)*step(d,go);
                c+=mix(vec3(1.,.85,.6),vec3(1.,.45,.12),t)*streak*exp(-across*130.)*(1.-t)*2.2*step(.25,dice);
              }
              // A puff of vapor from the hull.
              float puff=smoothstep(.12+.5*sqrt(t),0.,d+(n-.5)*.35);
              c+=vec3(.75,.3,.1)*puff*pow(1.-t,2.)*.4*n;
            }
            gl_FragColor=vec4(c*smoothstep(1.,.8,d),1.);
          }`,
        ...light,
      }),
    ),
    9,
  )
  splash.material.userData.animatedPanel = true
  return {
    get busy() {
      return age.value < 1
    },
    fire() {
      age.value = 0
      seed.value = Math.random() * 40
      strike.value = 0
    },
    // The shot ends on a shell: no sparks, only light.
    deflect() {
      strike.value = 1
    },
    // `aim` writes the point that is hit into its argument.
    update(dt, aim, large, hidden, reduced) {
      age.value += dt / span
      const on = age.value < 1 && !hidden
      for (const mesh of beams) mesh.visible = on
      splash.visible = on
      if (!on) return
      still.value = Number(!!reduced)
      splash.material.uniforms.size.value = large ? 9 : 5.6
      aim(to.value)
    },
  }
}
