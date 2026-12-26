import * as T from 'three'

// Burns on the visible part of the hull. The view through the window draws
// them, the missions decide where they are. Each one holds its place on the
// deck, its size and how hot it still is. Without damage `scarred` is 0 and
// the hull looks as it always did.
export const scars = { value: Array.from({ length: 6 }, () => new T.Vector4()) }
export const scarred = { value: 0 }

export const scarring = /* glsl */ `
  uniform vec4 scars[6];
  uniform int scarred;
  float sootDice(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  float soot(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(sootDice(i),sootDice(i+vec2(1.,0.)),f.x),mix(sootDice(i+vec2(0.,1.)),sootDice(i+1.),f.x),f.y);
  }
  vec3 burned(vec3 plating, vec2 hit){
    for(int i=0;i<6;i++){
      if(i>=scarred) break;
      vec4 s=scars[i];
      if(s.z<.01) continue;
      // Longer away from the bridge, because the deck is seen at a low angle.
      vec2 out2=normalize(s.xy), q=hit-s.xy;
      vec2 p=vec2(dot(q,vec2(-out2.y,out2.x)),dot(q,out2)*.4)/s.z;
      float d=length(p);
      if(d>2.2) continue;
      float n=soot(p*2.6+s.xy)*.6+soot(p*7.3-s.yx)*.4;
      // Soot is blown toward the rim.
      float wake=length(vec2(p.x,p.y>0.?p.y*.55:p.y*1.2));
      plating*=1.-.92*smoothstep(1.45,.4,wake+(n-.5)*.9);
      // The plate is torn open. Its edge glows, and so does what lies below.
      float rip=d+(n-.5)*.62;
      float open=smoothstep(.5,.4,rip);
      plating=mix(plating,vec3(.02,.018,.02),open*.92);
      plating+=vec3(1.,.36,.07)*exp(-pow((rip-.47)*11.,2.))*(.1+1.5*s.w);
      plating+=vec3(1.,.5,.16)*open*soot(p*5.+3.)*s.w*1.1;
      plating+=vec3(.9,.25,.05)*exp(-d*2.4)*s.w*.35;
    }
    return plating;
  }
`
