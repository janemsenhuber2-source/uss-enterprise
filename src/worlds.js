// Solid ground for the bodies near the ship. Everything is computed on the
// sphere itself, so nothing pinches at the poles or blurs when it is large.
// Needs turn() and uGrain from src/drive.glsl.
export const worlds = /* glsl */ `
  float grit(ivec3 c){
    return texelFetch(uGrain,(c.xy+c.z*ivec2(37,17))&255,0).r;
  }
  // Value noise in x, its slope in yzw.
  vec4 crag(vec3 p){
    vec3 cell=floor(p),f=p-cell;
    ivec3 c=ivec3(cell);
    vec3 u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
    float a=grit(c),b=grit(c+ivec3(1,0,0)),d=grit(c+ivec3(0,1,0)),e=grit(c+ivec3(1,1,0));
    float g=grit(c+ivec3(0,0,1)),h=grit(c+ivec3(1,0,1)),i=grit(c+ivec3(0,1,1)),j=grit(c+ivec3(1,1,1));
    float k1=b-a,k2=d-a,k3=g-a,k4=a-b-d+e,k5=a-d-g+i,k6=a-b-g+h,k7=-a+b+d-e+g-h-i+j;
    return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,
      du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));
  }
  // Detail finer than a pixel fades out, so distant ground does not flicker.
  float seen(float pitch,float px){ return 1.-smoothstep(.25,.7,pitch*px); }
  vec4 ground(vec3 p,float px){
    vec4 sum=vec4(0.);
    float gain=.5,pitch=1.;
    for(int i=0;i<4;i++){
      vec4 layer=crag(p*pitch+17.3*float(i));
      sum+=gain*seen(pitch,px)*vec4(layer.x-.5,layer.yzw*pitch*.5);
      gain*=.5; pitch*=2.13;
    }
    return sum;
  }
  // Thin winding lines where the noise crosses its mean.
  float veins(vec3 p,float width){
    vec4 v=crag(p);
    return exp(-abs(v.x-.5)/(width*max(.35,length(v.yzw))));
  }
  // One crater at most in every cell. The sphere cuts them at any height,
  // which gives shallow and deep ones. Slope in xyz, brightness of ejecta in w.
  vec4 craters(vec3 p,float px){
    vec4 sum=vec4(0.);
    float pitch=1.;
    for(int i=0;i<4;i++){
      vec3 q=p*pitch+float(i)*vec3(5.3,2.7,8.1),cell=floor(q);
      ivec3 c=ivec3(cell);
      float size=mix(.13,.3,grit(c+ivec3(91,3,7)));
      vec3 mid=.5+(.5-1.5*size)*(2.*vec3(grit(c),grit(c+ivec3(11,29,3)),grit(c+ivec3(5,47,9)))-1.);
      vec3 v=q-cell-mid;
      float d=length(v)/size;
      float inside=smoothstep(.12,.7,d)*(1.-smoothstep(.82,.98,d));
      float outside=smoothstep(.9,1.02,d)*(1.-smoothstep(1.02,1.5,d));
      float keep=seen(pitch*2.5,px);
      sum.xyz+=keep*v/max(.001,size*d)*(inside*1.5-outside*.9);
      sum.w+=keep*(outside*.6-(1.-smoothstep(.5,.95,d))*.35);
      pitch*=1.87;
    }
    return sum;
  }
  vec3 tilted(vec3 n,vec3 slope,float depth){ return normalize(n-depth*(slope-n*dot(slope,n))); }
  // The body turns under its light. The y axis is its pole.
  vec3 spun(vec3 n,float rate){ n.xz=turn(rate*t)*n.xz; return n; }
  vec3 unspun(vec3 n,float rate){ n.xz=turn(-rate*t)*n.xz; return n; }

  // An airless moon that is close enough to see its ground.
  vec3 barren(vec2 x,vec3 light,vec3 tone,vec3 bg){
    float r2=dot(x,x);
    float px=max(fwidth(x.x),fwidth(x.y));
    if(r2>1.+4.*px) return bg;
    vec3 n=vec3(x,sqrt(max(0.,1.-r2)));
    vec3 s=spun(n,.004);
    vec4 land=ground(s*3.1,px*3.1),pits=craters(s*3.4,px*3.4);
    vec3 slope=unspun(land.yzw*.5+pits.xyz,.004);
    float mare=smoothstep(-.12,.16,crag(s*1.7+4.).x-.5+.6*land.x);
    float albedo=mix(.22,.56,mare)*(1.+.7*land.x+.32*pits.w);
    float sun=max(0.,dot(tilted(n,slope,.42),light))*smoothstep(-.10,.16,dot(n,light));
    vec3 rock=albedo*(tone*(.055+.09*pow(1.-n.z,3.))+vec3(1.52,1.47,1.43)*pow(sun,.8));
    return mix(bg,rock,1.-smoothstep(1.-2.*px,1.+2.*px,r2));
  }
  // Neris: a frozen ocean, broken along long cracks and drifted over by snow.
  vec3 frozen(vec3 n,vec3 light,float day,float px){
    vec3 s=spun(n,.0055);
    vec4 land=ground(s*2.6,px*2.6);
    vec3 warp=s+.16*land.yzw*.3;
    float wide=veins(warp*2.3+3.1,.05),fine=veins(warp*5.7+9.,.05)*seen(9.,px),hair=veins(warp*12.+1.7,.055)*seen(16.,px);
    float plates=crag(warp*3.3+21.).x;
    float drift=ground(warp*vec3(9.,15.,9.),px*13.).x;
    float snow=smoothstep(-.06,.24,land.x+.55*smoothstep(.45,.95,abs(s.y))+.55*drift);
    vec3 crust=mix(vec3(.10,.47,.60),vec3(.38,.80,.88),smoothstep(.25,.75,plates+.7*land.x));
    crust=mix(crust,vec3(.93,1.,1.),snow*.86);
    float crack=max(wide,max(fine*.62,hair*.36))*(1.-.62*snow);
    crust=mix(crust,vec3(.015,.19,.30),crack*.85);
    float shade=dot(tilted(n,unspun(land.yzw,.0055),.30),light)-dot(n,light);
    vec3 disk=crust*(vec3(.012,.07,.115)+day*vec3(.70,.95,.98)*(1.+1.5*shade));
    float glint=pow(max(0.,dot(reflect(-light,n),vec3(0.,0.,1.))),18.);
    return disk+vec3(.5,.9,1.)*glint*day*.32*(1.-snow);
  }
  // Vesper: dark crust over molten rock. The cracks light the night side.
  vec3 molten(vec3 n,vec3 light,float px){
    vec3 s=spun(n,.007);
    vec4 land=ground(s*3.4,px*3.4);
    vec3 warp=s+.05*land.yzw;
    float flow=.5+.5*sin(t*.31+9.*land.x);
    float wide=veins(warp*2.6+7.3,.07),fine=veins(warp*6.1+2.,.065)*seen(9.,px),hair=veins(warp*13.+5.,.06)*seen(16.,px);
    float young=smoothstep(.40,.66,crag(s*1.9+12.).x+.35*land.x);
    float heat=(wide*.95+fine*.55+hair*.22)*(.16+.84*young)*(.8+.2*flow);
    float lakes=smoothstep(.17,.25,-land.x)*young;
    float day=smoothstep(-.19,.5,dot(tilted(n,unspun(land.yzw,.007),.34),light));
    vec3 crust=mix(vec3(.13,.085,.08),vec3(.52,.27,.19),smoothstep(-.2,.25,land.x))*(1.-.5*heat);
    vec3 disk=crust*(vec3(.05,.045,.07)+day*vec3(1.75,1.02,.68));
    heat=heat*(1.-.5*day)+lakes*.62;
    return disk+vec3(.86,.18,.025)*heat+vec3(.55,.42,.12)*heat*heat*heat;
  }
`
