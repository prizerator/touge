import * as THREE from 'three';
export const NP = 16;
const PARS = /* glsl */`
uniform mat4 uPart[${NP}]; uniform vec4 uDmg; uniform vec2 uBias; uniform float uWreck; uniform vec3 uDim; attribute vec4 aInfo;
varying vec3 vP; varying vec4 vWd; varying vec3 vInf; varying vec3 vMN; uniform float uTube;
vec3 macroN(vec3 p){ vec3 q=vec3(p.x/uDim.x,0.,p.z/uDim.y); return normalize(vec3(sign(q.x)*pow(abs(q.x),5.),(p.y-.42)*.42,sign(q.z)*pow(abs(q.z),12.)*.9)+vec3(0.,.02,0.)); }
float ch3(vec3 p){ p=fract(p*.3183099+vec3(.11,.23,.37)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float cn3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(ch3(i),ch3(i+vec3(1,0,0)),f.x),mix(ch3(i+vec3(0,1,0)),ch3(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch3(i+vec3(0,0,1)),ch3(i+vec3(1,0,1)),f.x),mix(ch3(i+vec3(0,1,1)),ch3(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec4 cdW(vec3 p){ float nx=p.x/uDim.x, nz=p.z/uDim.y;
 vec2 sd=clamp(1.+uBias*clamp(nx*1.6,-1.,1.)*.85,.1,1.6); return min(vec4(1.),uDmg*vec4(sd,1.,1.))*vec4(1.-smoothstep(-1.,-.36,nz), smoothstep(.42,1.,nz), 1.-smoothstep(-1.,-.45,nx), smoothstep(.45,1.,nx)); }
vec3 cDeform(vec3 p){ if(uDmg.x+uDmg.y+uDmg.z+uDmg.w+uWreck<.02) return p;
 vec4 w=cdW(p); vec3 q=p+20.; float a=cn3(q*2.1), b=cn3(q*3.7+5.), c=cn3(q*7.3), d=cn3(q*7.3+31.);
 float ss=smoothstep(1.25,.75,p.y), k=min(1.,w.x+w.y+w.z+w.w);
 p.z+=w.x*(.03+w.x*(.1+.42*a)); p.z-=w.y*(.03+w.y*(.08+.38*a));
 p.y+=(w.x*w.x+w.y*w.y)*((b-.42)*.26*smoothstep(.3,.7,p.y));
 p.x+=(w.z-w.w)*ss*(.02+.24*a*b*1.6); p.x*=1.-.08*(w.x*w.x+w.y*w.y)*b*2.;
 p+=k*(vec3(c,d,cn3(q*6.1+60.))-.5)*(.085+.05*uWreck);
 p.y-=uWreck*smoothstep(.8,1.25,p.y)*(.07+.42*a*b*(p.x*uDim.x>0.?1.25:.75)); p.x+=uWreck*smoothstep(.75,1.3,p.y)*(b-.45)*.3; p.z+=uWreck*(c-.5)*.09*smoothstep(.25,.6,p.y); return p; }
void cDefN(inout vec3 p, inout vec3 n){ if(uDmg.x+uDmg.y+uDmg.z+uDmg.w+uWreck<.02) return;
 vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), s=cross(n,t); vec3 o=cDeform(p);
 n=normalize(cross(cDeform(p+t*.03)-o,cDeform(p+s*.03)-o)+n*1e-5); p=o; }
`;
let grad = null;
export function toonGrad() { if (!grad) { grad = new THREE.DataTexture(new Uint8Array([92, 92, 178, 255]), 4, 1, THREE.RedFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true; } return grad; }

const vertDeform = (sh, U) => { for (const k in U) sh.uniforms[k] = U[k]; };
export function bodyMat(U, map, deform = true) {
  const m = new THREE.MeshToonMaterial({ map, vertexColors: true, gradientMap: toonGrad(), shadowSide: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    vertDeform(sh, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <beginnormal_vertex>', deform ? `vec3 cp=position; vec3 objectNormal=normal; vP=position; vWd=cdW(cp); vInf=aInfo.yzw; cDefN(cp,objectNormal);
        mat4 pm=uPart[int(aInfo.x+.5)]; cp=(pm*vec4(cp,1.)).xyz; if(aInfo.y>6.5&&uTube<.5) cp=vec3(0.,.4,0.); objectNormal=mat3(pm)*objectNormal; vMN=normalMatrix*(normal.y>.62?normalize(vec3(position.x*.22,1.,position.z*.06)):macroN(position));` : `vec3 cp=position; vec3 objectNormal=normal; vP=vec3(0.,1.,0.); vWd=vec4(0.); vInf=aInfo.yzw; vMN=vec3(0.);`)
      .replace('#include <begin_vertex>', 'vec3 transformed=cp;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying vec4 vWd; varying vec3 vInf; varying vec3 vMN; uniform float uLamp[8]; uniform float uBroke[8]; uniform float uNight; uniform vec3 uNeon; uniform vec3 uHead;
      float fh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float fn(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int lid=int(vInf.x+.5); float cdm=clamp(max(max(vWd.x,vWd.y),max(vWd.z,vWd.w)),0.,1.); float cbare=0.;
      if(cdm>.02&&lid==0){ vec2 q=vec2(vP.z+vP.x*.6,vP.y+vP.x*.25); float n1=fn(q*vec2(3.,7.)+4.), sc=fn(vec2(q.x*2.2+q.y*3.,q.y*85.)), sc2=fn(vec2(q.x*5.-q.y*2.,q.y*46.+9.)), pt=fn(q*9.+20.);
        cbare=step(1.-cdm*.46,sc*.62+n1*.38)*step(.05,cdm)*vInf.y; float chip=step(1.02-cdm*.42,pt*.55+n1*.45)*vInf.y;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.5,step(1.-cdm*.5,sc2)*.8*vInf.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.44,.48),max(cbare,chip)); 
        float dirt=smoothstep(.95-cdm*.75,1.05-cdm*.55,fn(q*4.+50.)*.6+fn(q*11.)*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.085,.07),dirt*.62); }
      if(lid>0) diffuseColor.rgb*=mix(1.,.16,uBroke[lid]); if(lid>0&&lid<3) diffuseColor.rgb*=mix(vec3(1.),uHead*1.1,.42);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 shN=normal; { float ml=length(vMN); if(ml>.1&&vInf.y>.6){ vec3 mn=vMN/ml; float k=smoothstep(.8,.94,dot(mn,normal))*(1.-smoothstep(.02,.3,cdm)); shN=normalize(mix(normal,mn,k*.92)); normal=normalize(mix(normal,mn,k*.5)); } }
      if(cdm>.1){ vec3 fl=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); if(dot(fl,normal)<0.) fl=-fl; normal=normalize(mix(normal,fl,min(.75,cdm*.9))); shN=mix(shN,normal,step(.1,cdm)); }`)
      .replace('#include <opaque_fragment>', `
      { vec3 V=normalize(vViewPosition), wn=inverseTransformDirection(normal,viewMatrix), wr=inverseTransformDirection(reflect(-V,normalize(shN)),viewMatrix);
        float gl=vInf.y*(1.-cdm*.75), up=smoothstep(.55,.75,wn.y), aa=fwidth(wr.y)+.004;
        float side=(smoothstep(.10-aa,.10+aa,wr.y)-smoothstep(.20-aa,.20+aa,wr.y))+.55*(smoothstep(.25-aa,.25+aa,wr.y)-smoothstep(.275-aa,.275+aa,wr.y));
        float az=dot(wr.xz,vec2(.83,.56)), ab=fwidth(az)+.004; float top=(smoothstep(.20-ab,.20+ab,az)-smoothstep(.36-ab,.36+ab,az))+.6*(smoothstep(.41-ab,.41+ab,az)-smoothstep(.45-ab,.45+ab,az));
        float fr=pow(1.-clamp(dot(V,normal),0.,1.),3.); vec3 sky=mix(vec3(1.,.99,.96),vec3(.34,.42,.72),uNight);
        float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1)); float amt=mix(.42,.3,lum)*mix(1.,.45,uNight);
        outgoingLight=mix(outgoingLight,sky*max(1.,1.),clamp(mix(side,top*.8,up),0.,1.)*amt*gl);
        outgoingLight+=sky*step(.42,fr)*.10*gl*(1.-uNight*.5);
        { float nk=1.-smoothstep(.08,.34,vP.y); outgoingLight+=uNeon*nk*nk*.5*(.35+.65*uNight)*(.55+.45*clamp(.35-wn.y,0.,1.))*(.35+dot(diffuseColor.rgb,vec3(.35)))*step(.001,vP.y); }
        if(lid>0){ float e=uLamp[lid]; vec3 lc=lid<3?mix(uHead,vec3(1.),.45):lid<7?vec3(1.,.02,.015):min(vec3(1.),uNeon+.35); float core=lid<3?1.12:.95; if(lid==7) e=1.; outgoingLight=mix(outgoingLight,lc*core+vec3(.05,.05,.03)*step(1.05,e)*step(2.5,float(lid)),clamp(e,0.,1.)); } }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'carBody' + deform;
  return m;
}
export function lineMat(U, deform = true) {
  const m = new THREE.MeshBasicMaterial({ color: '#14111f', side: THREE.BackSide });
  m.onBeforeCompile = sh => {
    vertDeform(sh, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <begin_vertex>', deform ? `vec3 transformed=position; vec3 cn=normal; cDefN(transformed,cn); mat4 pm=uPart[int(aInfo.x+.5)]; transformed=(pm*vec4(transformed,1.)).xyz; cn=mat3(pm)*cn; vP=position; vWd=vec4(0.); vInf=vec3(0.);`
        : 'vec3 transformed=position; vec3 cn=normal; vP=position; vWd=vec4(0.); vInf=vec3(0.);')
      .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        cn=mat3(instanceMatrix)*cn;
      #endif
      vec3 vn=normalize(normalMatrix*cn); vec2 cd=vec2(vn.x*projectionMatrix[0][0]/projectionMatrix[1][1],vn.y);
      gl_Position.xy+=cd*.0036*clamp(gl_Position.w,2.,13.); gl_Position.z+=.0004*gl_Position.w;`);
  };
  m.customProgramCacheKey = () => 'carLine' + deform;
  return m;
}
export function depthMat(U) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = sh => { vertDeform(sh, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PARS)
    .replace('#include <begin_vertex>', 'vec3 transformed=(uPart[int(aInfo.x+.5)]*vec4(cDeform(position),1.)).xyz; vP=position; vWd=vec4(0.); vInf=vec3(0.);'); };
  m.customProgramCacheKey = () => 'carDepth';
  return m;
}
export function glassMat(U) {
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false });
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = sh => {
    vertDeform(sh, U); sh.uniforms.uTint = U.uTint; sh.uniforms.uCham = U.uCham;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PARS + 'varying vec3 vWN; varying vec3 vWP; varying vec2 vE;')
      .replace('#include <begin_vertex>', `vec3 transformed=position; vec3 cn=normal; vP=position; vWd=cdW(position); vInf=aInfo.yzw; cDefN(transformed,cn); vE=uv;
        vWN=normalize(mat3(modelMatrix)*cn); vWP=(modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying vec4 vWd; varying vec3 vInf; varying vec3 vWN; varying vec3 vWP; varying vec2 vE; uniform vec4 uTint; uniform float uCham; uniform vec4 uDmg; uniform float uWreck; uniform float uNight;
      vec2 gh2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
      vec2 vor(vec2 x){ vec2 n=floor(x),f=fract(x),mr; float md=8.; vec2 mg; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+gh2(n+g)-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
        float id=gh2(n+mg).x; md=8.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j),r=g+gh2(n+g)-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); } return vec2(md,id); }`)
      .replace('#include <color_fragment>', `
      { vec3 V=normalize(cameraPosition-vWP), n=normalize(vWN), r=reflect(-V,n); float day=1.-uNight*.8;
        float nv=clamp(dot(V,n),0.,1.); vec3 tc=mix(uTint.rgb,.5+.5*cos(6.283*(nv*1.15+n.x*.25+vP.y*.35+vec3(.62,.95,.28))),uCham); vec3 c=tc*(1.-.45*uNight); float a=uTint.a; float fr=pow(1.-nv,2.);
        vec3 lo=mix(vec3(.42,.58,.72),vec3(.10,.12,.24),uNight), hi=mix(vec3(.72,.90,1.),vec3(.16,.22,.44),uNight);
        float g=smoothstep(-.1,.75,r.y); vec3 rf=mix(lo,hi,g); float k=(.16+.42*fr+.22*step(.42,r.y))*mix(.45,1.,smoothstep(.1,.45,uTint.a)); c=mix(c,mix(rf,rf*(.35+tc),.6*step(.2,uTint.a)),k); a=mix(a,max(.8,a),k);
        float d=vP.x*.9+vP.y*1.1-vP.z*.75+dot(r,vec3(.5,0.,.35)); float s=fract(d*.8); float st=step(.30,s)*step(s,.44)+step(.49,s)*step(s,.525); c=mix(c,mix(vec3(.95,.99,1.),vec3(.35,.42,.7),uNight),st*.5); a=mix(a,.85,st*mix(.3,.5,smoothstep(.1,.45,uTint.a)));
        int id=int(vInf.x+.5); float dm=max(id==1?uDmg.x:id==2?uDmg.y:id==3?uDmg.z:uDmg.w,smoothstep(.12,.42,uWreck+float(id)*.03)); if(dm>.985) discard; float cr=smoothstep(.25,.95,dm);
        if(cr>0.){ vec2 q=id<3?vec2(vP.x,vP.y*1.6+vP.z*.3):vec2(vP.z,vP.y*1.2); vec2 o=q-(id<3?vec2(.22,id==1?1.35:1.6):vec2(-.05,1.2)); float L=length(o);
          vec2 v=vor(vec2(atan(o.y,o.x)*2.6,log(L+.04)*2.8)); vec2 v2=vor(q*11.); float w=fwidth(L)*3.; float near=smoothstep(cr*1.15,cr*.75,L);
          float ln=max(1.-smoothstep(.012,.035+w,v.x),(1.-smoothstep(.02,.05+w,v2.x))*smoothstep(cr*.45,cr*.2,L))*near;
          c=mix(c,vec3(.9,.95,1.)*mix(1.,.45,uNight),ln*.85); a=max(a,ln*.9); float wh=smoothstep(cr*.3,0.,L)*.4; c=mix(c,vec3(.8,.86,.92)*day,wh); a=max(a,wh);
          if(dm>.86&&(v.y<(dm-.86)*3.4||L<(dm-.86)*2.2)) discard; }
        float ed=1.-smoothstep(.014,.017,min(vE.x,vE.y)); c=mix(c,vec3(.012,.012,.02),ed); a=max(a,ed);
        diffuseColor=vec4(c,a); }`);
  };
  m.customProgramCacheKey = () => 'carGlass';
  return m;
}
const addMat = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export function coneMat(U) {
  return addMat({ uniforms: { uLamp: U.uLamp, uNight: U.uNight, uHead: U.uHead },
    vertexShader: `attribute float aL; attribute float aT; uniform float uLamp[8]; uniform float uNight; varying float vT; varying float vA; varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vT=aT; vY=position.y; vA=uLamp[int(aL+.5)]*uNight; vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; if(vA<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying float vT; varying float vA; varying vec3 vN; varying vec3 vV; varying float vY; uniform vec3 uHead; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); f=f*f; float a=pow(max(0.,1.-vT),2.4)*smoothstep(0.,.9,f)*vA*.15*smoothstep(0.,.05,vT)*smoothstep(.02,.42,vY)*smoothstep(1.5,6.,length(vV)); gl_FragColor=vec4(uHead*a,1.);${END}}` });
}
export function glowMat(U) {
  return addMat({ side: THREE.FrontSide, uniforms: { uLamp: U.uLamp, uNight: U.uNight, uHead: U.uHead },
    vertexShader: `attribute vec4 aC; attribute float aL; uniform float uLamp[8]; uniform float uNight; uniform vec3 uHead; varying vec2 vU; varying vec3 vC; varying float vA;
    void main(){ int id=int(aL+.5); vec4 mv=modelViewMatrix*vec4(position,1.); vec3 dir=normalize((modelViewMatrix*vec4(0.,0.,id<3?-1.:1.,0.)).xyz); float fc=dot(normalize(-mv.xyz),dir);
      float e=uLamp[id]; vA=smoothstep(-.05,.7,fc)*e*(id<3?.15+.85*uNight:.12+.95*uNight); vU=aC.xy; vC=id<3?uHead:vec3(1.,.04,.03); mv.xyz+=normalize(-mv.xyz)*.15; float sz=(id<3?.42:.42)*aC.z*(1.+.25*step(1.05,e))*(.6+.4*uNight)*(1.+max(0.,-mv.z-10.)*.03);
      mv.xy+=aC.xy*sz; gl_Position=projectionMatrix*mv; if(vA<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vA; void main(){ float r=length(vU); float g=pow(max(0.,1.-r),2.4)*.7+smoothstep(.2,.12,r)*.3; float st=max(0.,1.-abs(vU.y)*22.)*pow(max(0.,1.-abs(vU.x)),2.)*.4; gl_FragColor=vec4(mix(vC,vec3(1.),smoothstep(.3,.0,r)*.45*vC.g)*(g+st)*vA,1.);${END}}` });
}
// Пятно на земле: сетка ложится по дороге (ground.js), глубина чуть ближе к камере — без z-борьбы и обрезки
const GV = `uniform float uPull; varying vec2 vQ; varying vec2 vE; void main(){ vQ=position.xz; vE=uv*2.-1.; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vec4 q=projectionMatrix*vec4(mv.xyz*(1.-(uPull+max(0.,length(mv.xyz)-6.)*.006)/max(1.,length(mv.xyz))),1.); gl_Position.z=q.z/q.w*gl_Position.w; }`;
const SDF = 'float bx(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }';
export function neonMat(U) {
  return addMat({ uniforms: { uNeon: U.uNeon, uNight: U.uNight, uBox: U.uBox, uWh: U.uWh, uFade: U.uFade, uPull: { value: .024 } }, vertexShader: GV,
    fragmentShader: `varying vec2 vQ; varying vec2 vE; uniform vec3 uNeon; uniform vec2 uBox; uniform vec3 uWh; uniform float uNight; uniform float uFade; ${SDF} void main(){ float d=bx(vQ,uBox-vec2(.42,.55),.3); float o=max(d,0.); float g=exp(-o*o*3.2)*.75+exp(-o*1.9)*.3; vec2 e=smoothstep(vec2(1.),vec2(.72),abs(vE)); g*=e.x*e.y*1.; vec2 q=vec2(abs(vQ.x)-uWh.x,min(abs(vQ.y-uWh.y),abs(vQ.y-uWh.z))); g*=.3+.7*smoothstep(-.02,.13,bx(q,vec2(.13,.17),.05)); vec3 c=mix(uNeon,vec3(1.),smoothstep(.55,1.05,g)*.16); gl_FragColor=vec4(c*g*uFade*(.5+.5*uNight),1.);${END}}` });
}
export function blobMat(U) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uBox: U.uBox, uFade: U.uFade, uPull: { value: .012 } }, vertexShader: GV,
    fragmentShader: `varying vec2 vQ; varying vec2 vE; uniform vec2 uBox; uniform float uFade; ${SDF} void main(){ float d=max(0.,bx(vQ,uBox-.1,.4)); float a=exp(-d*d*11.)*.6; vec2 e=smoothstep(vec2(1.),vec2(.8),abs(vE)); gl_FragColor=vec4(.02,.02,.05,a*e.x*e.y*uFade); }` });
}
// Пламя: лента вдоль трубы (видна сбоку) + звезда-вспышка (видна сзади). Предумноженная альфа: видно и днём.
export function flameMat(U) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uFlame: U.uFlame, uFlameC: U.uFlameC, uTime: U.uTime },
    vertexShader: `attribute vec4 aC; uniform float uFlame; uniform float uTime; varying vec2 vU; varying float vK; varying float vS;
    void main(){ vK=aC.z; vS=aC.w; vU=aC.xy; float fl=.86+.14*sin(uTime*71.+vS*4.)+.1*sin(uTime*43.+vS*9.); vec4 mv=modelViewMatrix*vec4(position,1.); vec3 ax=normalize((modelViewMatrix*vec4(0.,.06,1.,0.)).xyz); float fc=abs(dot(normalize(-mv.xyz),ax));
      if(vK<.5){ vec3 sd=normalize(cross(ax,normalize(-mv.xyz)+vec3(1e-4))); float L=(.25+.95*uFlame)*fl; mv.xyz+=ax*(aC.x*L-.05)+sd*aC.y*(.13+.09*uFlame+.12*max(0.,uFlame-1.)); vU.x=aC.x; }
      else { mv.xyz+=normalize(-mv.xyz)*.12+ax*(vK>1.5?.1:.06); mv.xy+=aC.xy*(vK>1.5?.75:.34*mix(.4,1.,smoothstep(.3,1.,fc)))*(.35+.65*uFlame+(vK>1.5?.1:.45)*max(0.,uFlame-1.))*fl; }
      gl_Position=projectionMatrix*mv; { vec4 q=projectionMatrix*vec4(mv.xyz*(1.-(vK>1.5?1.1:vK>.5?.35:.12)*smoothstep(-.1,.3,dot(normalize(-mv.xyz),ax))/max(2.,length(mv.xyz))),1.); gl_Position.z=q.z/q.w*gl_Position.w; } if(uFlame<.02) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec2 vU; varying float vK; varying float vS; uniform float uFlame; uniform float uTime; uniform vec3 uFlameC;
    float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec3 edge=uFlameC, mid=mix(uFlameC,vec3(1.,.86,.45),.6), core=vec3(.86,.96,1.); if(uFlameC.r<.5) mid=mix(uFlameC,vec3(.75,.95,1.),.5); float a=0.; vec3 c=edge;
      if(vK<.5){ float n=ns(vec2(vU.x*5.-uTime*22.,vU.y*2.5+vS*7.))-.5, y=abs(vU.y+n*.55*vU.x); float w=sqrt(clamp(vU.x*9.,0.,1.))*pow(max(0.,1.-vU.x),.75)*(.92+n*.5); float d=y/max(w,.001);
        a=step(d,1.); c=mix(edge,mid,step(d,.68)); c=mix(c,core,step(d,.40)*step(vU.x,.62+n*.3)); c=mix(c,vec3(.35,.62,1.),step(vU.x,.10)*step(.35,d)); gl_FragColor=vec4(c*a,a*.82); }
      else if(vK<1.5){ float r=length(vU), t=atan(vU.y,vU.x); float k=ns(vec2(cos(t)*2.6+uTime*19.,sin(t)*2.6+vS*5.)); float sp=.52+.34*pow(abs(sin(t*3.5+floor(uTime*24.)*1.7+vS)),3.)*k*1.6+.16*k+.12*sin(t); float d=r/max(sp,.05); a=step(d,1.); c=mix(edge,mid,step(d,.72)); c=mix(c,core,step(d,.42)); gl_FragColor=vec4(c*a,a*.85); }
      else { float r=length(vU); float g=pow(max(0.,1.-r),2.2)*min(uFlame,1.5); gl_FragColor=vec4(edge*g*.75,0.); }
      ${END}}` });
}
