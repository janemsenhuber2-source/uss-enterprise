import * as T from 'three'

// A hidden ship bends the light of the stars behind it. The view through the
// window draws the lens: its place in the world, its reach and its strength.
// At strength 0 the sky looks as it always did.
export const lensAt = { value: new T.Vector3(0, 0, -50) }
export const lens = { value: new T.Vector3(0, 0, 0) }

export const bending = /* glsl */ `
  uniform vec3 lensAt, lens;
  // How far the sky shifts for a direction, in radians.
  vec2 bent(vec2 local, vec3 eye){
    vec3 way=lensAt-eye;
    float far=length(way);
    vec2 g=local-vec2(atan(way.x,-way.z),asin(way.y/far));
    vec2 q=g*far/vec2(lens.x,lens.x*.46);
    float d=dot(q,q);
    // Strongest just inside the rim. A slow ripple keeps it alive.
    float ripple=1.+.35*sin(length(q)*7.-lens.z*2.1);
    return -g*lens.y*1.15*exp(-d*1.5)*ripple*min(1.,d*3.+.35);
  }
`
