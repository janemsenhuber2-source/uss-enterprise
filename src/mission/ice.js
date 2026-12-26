import * as T from 'three'
import { skins } from './fleet.js'

// The search at Neris. Every echo hides in a bank of ice fog, and they all look
// alike. The scan thins the fog, so its last moments show what is inside: the
// freighter, or a block of ice that stays behind.
const banks = 4,
  thin = 0.45

export function createIce({ keep, sail, fleet, locate, onGlass, clip }) {
  const card = new T.PlaneGeometry(2, 2, 6, 6)
  const list = Array.from({ length: banks }, (_, i) => {
    const uniforms = { at: { value: new T.Vector3() }, size: { value: 7 }, dense: { value: 0 }, clock: { value: 0 }, seed: { value: i * 17.3 + 2 }, ping: { value: 0 } }
    const fog = keep(
      new T.Mesh(
        card,
        new T.ShaderMaterial({
          uniforms,
          vertexShader: `
            uniform vec3 at; uniform float size;
            varying vec2 q;
            ${onGlass}
            void main(){
              vec3 f=normalize(at-cameraPosition);
              vec3 r=normalize(cross(f,vec3(0.,1.,0.)));
              q=position.xy;
              gl_Position=glass(at+(r*q.x*1.5+cross(r,f)*q.y)*size);
            }`,
          fragmentShader: `
            uniform float dense,clock,seed,ping;
            varying vec2 q, pane;
            float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
            float soft(vec3 p){
              vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
              return mix(mix(mix(hash(i),hash(i+vec3(1.,0.,0.)),f.x),mix(hash(i+vec3(0.,1.,0.)),hash(i+vec3(1.,1.,0.)),f.x),f.y),
                mix(mix(hash(i+vec3(0.,0.,1.)),hash(i+vec3(1.,0.,1.)),f.x),mix(hash(i+vec3(0.,1.,1.)),hash(i+1.),f.x),f.y),f.z);
            }
            float cloud(vec3 p){ return soft(p)*.5+soft(p*2.1+3.)*.27+soft(p*4.3+7.)*.15+soft(p*8.9)*.08; }
            void main(){
              ${clip}
              float d=length(q);
              if(d>1.) discard;
              vec3 p=vec3(q*vec2(2.1,1.7)+seed,clock*.05);
              float warp=cloud(p+3.);
              float n=cloud(p+vec3(warp*1.3,clock*.03,seed));
              // The middle is solid. Toward the edge it breaks up into wisps.
              float body=smoothstep(.92,.1,d+(n-.5)*1.15);
              // The scan opens it from the middle.
              float open=1.-dense;
              float cover=body*smoothstep(open*1.25-.25,open*1.25+.12,n*.55+d*.45+.08*(1.-open))*min(1.,dense*3.);
              // A little depth: brighter where the same fog is thinner toward the light.
              float lit=clamp((n-cloud(p+vec3(warp*1.3-.16,clock*.03+.2,seed)))*3.+.55,0.,1.);
              vec3 c=mix(vec3(.04,.15,.21),vec3(.36,.68,.79),lit*.75+n*.2)*(.65+.35*body);
              // Crystals glint in it, and the echo itself glows faintly within.
              vec3 g=vec3(q*26.+seed,0.), i=floor(g);
              float spark=smoothstep(.32,0.,length(fract(g.xy)-.5))*step(.955,hash(i))*(.5+.5*sin(clock*.9+hash(i+5.)*40.));
              c+=vec3(.7,.95,1.)*spark*.7;
              c+=vec3(.25,.75,1.)*exp(-d*d*9.)*ping;
              gl_FragColor=vec4(c*cover,cover);
            }`,
          transparent: true,
          premultipliedAlpha: true,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
      7,
    )
    fog.material.userData.animatedPanel = true
    return { fog, uniforms, block: sail(fleet.mesh()), id: null, c: null, ice: false, dense: 0 }
  })
  return {
    // True while there is still something to see.
    get active() {
      return list.some((b) => b.id !== null)
    },
    update(state, dt, t, yaw, sky, hidden, reduced) {
      const searching = state.stage === 'search'
      for (const c of state.contacts) {
        if (c.kind !== 'echo' || list.some((b) => b.id === c.id)) continue
        const bank = list.find((b) => b.id === null)
        if (bank) Object.assign(bank, { id: c.id, c, ice: !c.real, dense: 1 })
      }
      for (const bank of list) {
        const { fog, block, uniforms: u } = bank
        fog.visible = block.visible = false
        if (bank.id === null) continue
        if (hidden || (state.mission !== 2 && !searching)) {
          bank.id = null
          continue
        }
        const now = state.contacts.find((c) => c.id === bank.id)
        if (now) bank.c = now
        const echo = now?.kind === 'echo'
        // Echoes nobody looked at drift apart once the freighter is found.
        const known = !echo && bank.ice && bank.c.scan >= 0.99
        const want = echo ? 1 - 0.6 * Math.max(0, (now.scan - 0.12) / 0.88) : 0
        bank.dense += (want - bank.dense) * Math.min(1, dt * (echo ? 5 : 1.6))
        if (known && !searching) bank.away = (bank.away || 0) + dt
        else bank.away = 0
        locate(bank.c, yaw, sky, u.at.value)
        const show = bank.ice && (known || (echo && now.scan > thin))
        if (show) {
          fleet.dress(block, skins.ice)
          const spin = reduced ? 0 : t
          block.visible = true
          block.position.copy(u.at.value)
          block.rotation.set(0.3 + bank.id + spin * 0.05, bank.id * 2.1 + spin * 0.07, bank.id * 0.7)
          block.scale.multiplyScalar(0.9 + 0.12 * (bank.id % 3))
          // The fog takes it back when the ship moves on.
          if (bank.away) block.material.uniforms.fade.value = Math.min(1, bank.away / 2.5)
          else block.material.uniforms.fade.value = 0
        }
        fog.visible = bank.dense > 0.01
        u.dense.value = bank.dense
        u.clock.value = reduced ? 0 : t
        u.ping.value = echo ? 0.28 + (reduced ? 0 : 0.1 * Math.sin(t * 1.3 + bank.id)) : 0
        u.size.value = 6.4
        if (!fog.visible && !show) bank.id = null
        if (bank.away > 2.5) bank.id = null
        if (bank.id === null) block.visible = false
      }
    },
    // Whether the freighter already shows through.
    reveals: (c) => c.real && c.scan > thin,
  }
}
