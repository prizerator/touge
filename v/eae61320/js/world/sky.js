// Небо, облака, Фудзи, дальние хребты, море облаков и огни города.
import * as THREE from 'three';
import { rng, clamp, sstep, lerp, OUT, shared } from './util.js';
import { noise2 } from '../track.js';

// рисуется после непрозрачной сцены: закрытые рельефом пиксели отбрасываются; между собой — по порядку renderOrder
const BG = { depthTest: true, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide };
const FAR = 'gl_Position.z=gl_Position.w*.999999;';


const SEA = `uniform float uSeaA;uniform vec3 uSeaL,uSeaD;
vec4 seaCol(vec2 w){vec2 q=w/620.+vec2(uTime*.0016,uTime*.0007)*uWind;float a=texture2D(uNoise,q).r,b=texture2D(uNoise,q*2.7+a*.35).r,c=texture2D(uNoise,q*7.3+b*.2).r,n=a*.52+b*.33+c*.15;vec2 s=normalize(uSunDir.xz)*.03;float n2=texture2D(uNoise,q+s).r*.52+texture2D(uNoise,(q+s)*2.7+a*.35).r*.33+texture2D(uNoise,(q+s*.6)*7.3+b*.2).r*.15;
 float l=smoothstep(-.012,.03,n-n2);vec3 k=mix(uSeaD,uSeaL,l*.8+.2*smoothstep(.45,.6,n));k=mix(k,uSeaD*.82,smoothstep(.47,.38,n)*.7);return vec4(k,smoothstep(.40,.52,n));}
`;
// кучевые облака: шары → карта нормалей + плотность; освещаются в шейдере под любое время суток
function cloudAtlas(low) {
  const CW = low ? 512 : 768, CH = CW / 2, W = CW * 2, H = CH * 4, d = new Uint8Array(W * H * 4), Z = new Float32Array(CW * CH), r = rng(5);
  for (let k = 0; k < W * H; k++) { d[k * 4] = 128; d[k * 4 + 1] = 180; }
  for (let v = 0; v < 8; v++) {
    Z.fill(-1e9); const ox = (v % 2) * CW, oy = (v >> 1) * CH, S = [], tall = v < 3 ? 1 : v < 6 ? 0.62 : 0.4, towers = [];
    for (let k = 0, m = v < 3 ? 3 : 4; k < m; k++) towers.push([lerp(0.28, 0.72, (k + r() * 0.8) / m), (0.55 + r() * 0.45) * tall, 0.1 + r() * 0.08]);
    // крупные клубы → на них средние → мелкие; нормаль смешиваем с родительской, чтобы свет ложился большими пятнами
    const kids = (q, n, k, lv) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, e = 0.25 + 0.75 * r(), R = q[3] * k * (0.65 + r() * 0.6), nx = Math.cos(a) * e, ny = Math.sin(a) * e * 0.92 + 0.08, c = [q[0] + nx * q[3] * 0.86, q[1] + ny * q[3] * 0.86, q[2] + Math.sqrt(1 - e * e * 0.98) * q[3] * 0.72, R, q[4] * 0.45 + nx * 0.55, q[5] * 0.45 + ny * 0.55]; S.push(c); if (lv) kids(c, 6, 0.42, lv - 1); } };
    for (let k = 0; k < 46; k++) {
      const u = 0.13 + 0.74 * (k + r()) / 46; let top = 0.12 * tall; for (const t of towers) top = Math.max(top, t[1] * Math.exp(-(((u - t[0]) / t[2]) ** 2)));
      const env = Math.sqrt(clamp(Math.min(u - 0.06, 0.94 - u) * 7)), h = Math.pow(r(), 0.8) * top * env * 0.74, rad = (0.018 + 0.034 * r() + 0.022 * top) * env * (0.55 + 0.45 * tall), q = [u * CW, (0.10 + h) * CH + rad * CW * 0.3, r() * 40, rad * CW, 0, 0];
      let X = 0; for (const t of towers) X += (u - t[0]) * Math.exp(-(((u - t[0]) / 0.14) ** 2)); q[4] = clamp(X * 7, -0.8, 0.8); q[5] = clamp((h / Math.max(0.05, top) - 0.45) * 1.3, -0.6, 0.8); kids(q, 15, 0.46, 1); q[3] *= 0.88; S.push(q);
    }
    for (const [cx, cy, cz, R, px, py] of S) {
      const x0 = Math.max(2, (cx - R) | 0), x1 = Math.min(CW - 3, cx + R), y0 = Math.max(2, (cy - R) | 0), y1 = Math.min(CH - 3, cy + R);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / R, dy = (y - cy) / R, dd = dx * dx + dy * dy; if (dd >= 1) continue;
        const nz = Math.sqrt(1 - dd), z = cz + nz * R, q = y * CW + x, o = ((oy + y) * W + ox + x) * 4, base = sstep(0.06 * CH, 0.17 * CH, y); d[o + 3] = Math.max(d[o + 3], 255 * base * sstep(0, 0.3, nz)); if (z <= Z[q]) continue; Z[q] = z;
        d[o] = clamp((dx * 0.5 + px * 0.6) * 0.5 + 0.5) * 255; d[o + 1] = clamp((dy * 0.5 + py * 0.6) * 0.5 + 0.5) * 255; d[o + 2] = clamp(y / CH) * 255;
      }
    }
  }
  const t = new THREE.DataTexture(d, W, H); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function buildSky(ctx, group, track, A) {
  const S = { uCov: { value: 0 }, uDeckA: { value: new THREE.Color() }, uDeckB: { value: new THREE.Color() }, uStar: { value: 0 }, uDisk: { value: new THREE.Color() }, uDiskR: { value: 0.03 }, uMoon: { value: 0 }, uGlow: { value: new THREE.Color() }, uBolt: { value: new THREE.Vector3() }, uCirr: { value: 0.5 },
    uCL: { value: new THREE.Color() }, uCM: { value: new THREE.Color() }, uCD: { value: new THREE.Color() }, uCA: { value: 1 }, uRidge: { value: new THREE.Color() }, uRidgeHaze: { value: 0 }, uSeaA: { value: 0.8 }, uSeaL: { value: new THREE.Color() }, uSeaD: { value: new THREE.Color() }, uCity: { value: 0 }, uFuji: { value: 1 }, uBow: { value: 0 }, uMet: { value: new THREE.Vector4() }, uHalo: { value: 0 } };
  const add = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order < 0 ? order + 300 : order; group.add(o); return o; };

  // --- купол
  add(new THREE.SphereGeometry(1, 48, 32), ctx.shader(`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.);gl_Position=p;${FAR}}`, `
${SEA}varying vec3 vD;uniform float uCov,uStar,uDiskR,uMoon,uCirr,uBow;uniform vec4 uMet;uniform vec3 uDeckA,uDeckB,uDisk,uGlow,uBolt;
void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=skyGrad(y);
 float sd=dot(d,uSunDir),ang=acos(clamp(sd,-1.,1.));
 vec3 hz=hazeCol(d);c=mix(c,hz,smoothstep(.16,-.01,y)*.9);
 c+=uGlow*(exp(-ang*2.6)*.55+exp(-ang*9.)*.6)*(1.-uCov*.8);
 // перистые мазки
 vec2 p=d.xz/(max(y,0.)+.22);float ci=texture2D(uNoise,p*vec2(.16,.52)+vec2(uTime*.0009,.0)+texture2D(uNoise,p*.11).r*.22).r;ci=smoothstep(.52,.8,ci)*smoothstep(.06,.3,y);
 c=mix(c,mix(uSky3,vec3(1.),.35)*(.6+.4*max(sd,0.)),ci*uCirr*(1.-uCov));
 // звёзды и млечный путь
 if(uStar>0.){float mw=0.;vec3 mn=normalize(vec3(.55,.35,.62));float bd=dot(d,mn);float nn=texture2D(uNoise,d.xy*.9+d.z*.4).r;mw=exp(-bd*bd*26.)*(.35+nn*1.1);float dust=smoothstep(.45,.62,texture2D(uNoise,d.zy*1.3+.3).r)*exp(-bd*bd*160.);
  vec3 st=vec3(0.);for(int k=0;k<2;k++){float s=k==0?90.:170.;vec3 q=d*s;vec3 a=abs(d);vec2 uv=a.y>a.x&&a.y>a.z?q.xz/a.y:(a.x>a.z?q.yz/a.x+31.:q.xy/a.z+77.);vec2 ce=floor(uv),f=fract(uv)-.5;float h=h21(ce+float(k)*19.);vec2 o=(vec2(h21(ce+3.1),h21(ce+7.7))-.5)*.7;float r=length(f-o);float th=k==0?.93:.86-mw*.12;
   float b=step(th,h)*smoothstep(k==0?.13:.17,0.,r)*(k==0?1.7:.8);b*=.7+.3*sin(uTime*(1.+h*3.)+h*90.);st+=b*mix(vec3(.65,.8,1.),vec3(1.,.86,.7),h21(ce+5.));}
  float k=uStar*smoothstep(.02,.22,y)*(1.-uCov);c+=(st+(vec3(.34,.36,.72)*mw+vec3(.4,.2,.42)*mw*mw*.6)*(1.-dust*.65)*.55)*k;}
 // море облаков до горизонта
 if(y<.0){float tt=max(20.,uCam.y-(uFogP.x+uFogP.y*uCam.z))/max(-y,.004);vec4 k=seaCol(uCam.xz+d.xz*tt);vec3 b=mix(uSeaD*.8,k.rgb,mix(.45,1.,k.a)*max(uSeaA,.4));c=mix(b,hz,clamp(1.-exp(-tt*uFogD*.42),0.,1.));}
 // солнце / луна
 float disk=smoothstep(uDiskR,uDiskR*.93,ang)*(1.-smoothstep(0.,.6,uCov));if(uMoon>0.){vec3 r=normalize(cross(vec3(0.,1.,0.),uSunDir)),u=cross(uSunDir,r);vec2 q=vec2(dot(d,r),dot(d,u))/uDiskR;float cr=texture2D(uNoise,q*.12+.37).r;c=mix(c,uDisk*(.78+.3*smoothstep(.42,.56,cr)),disk);}
 else c=mix(c,uDisk,disk);
 if(uMoon>0.){float k=1.-uCov;c+=uDisk*k*(smoothstep(.055,.0,abs(ang-.30))*.05+exp(-ang*14.)*.24+exp(-ang*4.)*.07);}
 // падающая звезда
 if(uMet.w>0.){float mt=1.-uMet.w;vec3 a=normalize(vec3(sin(uMet.x),uMet.y,-cos(uMet.x)));vec3 r=normalize(cross(vec3(0.,1.,0.),a)),u=cross(a,r);vec2 q=vec2(dot(d,r),dot(d,u));vec2 dir=normalize(vec2(uMet.z,-.45));q-=dir*mt*.55;float al=-dot(q,dir),pe=abs(dot(q,vec2(-dir.y,dir.x)));float tl=.22*sin(mt*3.14);c+=step(0.,dot(d,a))*(1.-uCov)*smoothstep(.0035*(1.-al/max(tl,.001)*.8),0.,pe)*step(0.,al)*smoothstep(tl,0.,al)*vec3(1.5,1.6,1.9)*sin(mt*3.14);}
 // радуга напротив солнца
 if(uBow>0.){vec3 bx=normalize(vec3(.42,-.13,-1.));float g=acos(clamp(dot(d,bx),-1.,1.));float t=(g-.60)/.055;vec3 rb=clamp(vec3(1.-abs(t-.82)*2.6,1.-abs(t-.5)*2.6,1.-abs(t-.2)*2.6),0.,1.);c+=rb*uBow*.34*smoothstep(.0,.10,y)*(1.-uCov*.6);}
 // сплошная облачность
 if(uCov>0.){vec2 q=d.xz/(max(y,0.)+.16)*.13;vec2 w=vec2(uTime*.0022*uWind,uTime*.0006);float a=texture2D(uNoise,q+w).r,b=texture2D(uNoise,q*2.3+w*1.7+a*.3).r;float n=a*.6+b*.4;
  vec3 k=mix(uDeckA,uDeckB,smoothstep(.36,.62,n));k=mix(k,uDeckB*1.18,smoothstep(.6,.66,n)*.5);k+=uGlow*exp(-ang*3.)*.25;k+=uFlash*vec3(.5,.5,.7)*smoothstep(.3,.7,n);c=mix(c,mix(k,hz,smoothstep(.3,.0,y)),uCov);}
 // молния
 if(uBolt.z>0.){vec2 a=normalize(d.xz);float az=atan(a.x,-a.y)-uBolt.x;az=atan(sin(az),cos(az));float x=az+(texture2D(uNoise,vec2(y*1.1+uBolt.y,uBolt.y)).r-.5)*.5+(texture2D(uNoise,vec2(y*7.+uBolt.y,.3)).r-.5)*.06;float t=step(.0,y)*smoothstep(.62,.5,y);c+=uBolt.z*t*(vec3(1.4,1.4,1.7)*smoothstep(.006,.001,abs(x))+vec3(.35,.35,.6)*exp(-abs(x)*22.));}
 gl_FragColor=vec4(c,1.);${OUT}}`, { uniforms: S, ...BG, side: THREE.BackSide }), -100);

  // --- Фудзи: щит в сторону вперёд-вправо
  const ax = A.cx, az = A.cz, fd = new THREE.Vector3(0.62, 0, -0.78).normalize(), FD = 6800;
  { const g = new THREE.PlaneGeometry(1, 1, 200, 40), P = g.attributes.position, h = new Float32Array(P.count);
    for (let k = 0; k < P.count; k++) { const u = P.getX(k) * 2, v = P.getY(k) + 0.5, a = Math.abs(u), prof = a < 0.055 ? 1 - 0.018 * Math.abs(Math.sin(u * 90)) : Math.exp(-(a - 0.055) * 3.3) * (1 - sstep(0.75, 1, a)); h[k] = v * prof; P.setXYZ(k, u * 4700, -260 + h[k] * 1720, 0); }
    g.setAttribute('aH', new THREE.BufferAttribute(h, 1)); const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), fd, new THREE.Vector3(0, 1, 0)); m.setPosition(ax + fd.x * FD, A.my, az + fd.z * FD); g.applyMatrix4(m);
    add(g, ctx.shader(`attribute float aH;varying float vH;varying vec2 vU;varying vec3 vW;void main(){vH=aH;vU=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);${FAR}}`, `
varying float vH;varying vec2 vU;varying vec3 vW;uniform vec3 uRidge;uniform float uFuji,uRidgeHaze;
void main(){float u=vU.x*2.-1.;float ry=texture2D(uNoise,vec2(u*3.2/(1.12-vH),vH*.35)).r,r2=texture2D(uNoise,vec2(u*7./(1.12-vH),vH*.6+.4)).r;
 float line=.56+(ry-.5)*.75+(r2-.5)*.35;float snow=smoothstep(line-.012,line+.012,vH);
 vec3 r=normalize(vec3(uSunDir.x,0.,uSunDir.z));float side=dot(r,normalize(vec3(.78,0.,.62)));float lit=smoothstep(-.08,.08,u*side+(ry-.5)*.5+uSunDir.y*.25);
 vec3 hz=hazeCol(vW-uCam);vec3 rock=mix(mix(uRidge,uSky1,.45),hz,.28);vec3 sn=mix(mix(uSky1,vec3(.72,.76,.95),.45),mix(uSunCol,vec3(1.),.45+.4*(1.-min(1.,(uSunCol.r-uSunCol.b)*2.)))*.96,lit);sn=mix(sn,uSky0,uNightK*.35);
 sn*=mix(vec3(1.),vec3(.62,.8,1.35),smoothstep(.6,1.,uNightK));vec3 c=mix(rock*(.9+.2*lit),sn,snow);c=mix(c,hz,clamp(smoothstep(.55,.12,vH)*.95+uRidgeHaze,0.,1.));gl_FragColor=vec4(c,uFuji);${OUT}}`, { uniforms: S, ...BG }), -90); }

  // --- кумулюсы по кругу
  const atlas = shared('cloud' + ctx.low, () => cloudAtlas(ctx.low));
  { const r = rng(9), p = [], q = [], uv = [], id = []; const L = [];
    const hero = (a) => { a = Math.atan2(Math.sin(a - 0.72), Math.cos(a - 0.72)); return Math.abs(a) < 0.42; }; // окно под Фудзи и солнце
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + r() * 0.3; L.push([a, 0.01 + r() * 0.03, hero(a) ? 0.12 : 0.26 + r() * 0.2, (r() * 3) | 0, 0.0005]); }
    for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283 + r() * 0.4; L.push([a, (hero(a) ? 0.3 : 0.16) + r() * 0.16, 0.13 + r() * 0.12, 3 + ((r() * 5) | 0), 0.0012]); }
    for (let k = 0; k < 5; k++) L.push([k / 5 * 6.283 + r() * 0.8, 0.5 + r() * 0.3, 0.2 + r() * 0.12, 6 + ((r() * 2) | 0), 0.002]);
    L.push([1.5, 0.02, 0.62, 0, 0.0004]); L.push([-0.12, 0.02, 0.55, 1, 0.0004]); L.push([0.62, 0.012, 0.13, 5, 0.0005]);
    const I = []; L.forEach((l, k) => { const fl = r() < 0.5 ? 1 : 0; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(a * 2 - 1, b, k); q.push(l[0], l[1], l[2], l[4]); uv.push(((l[3] % 2) + (fl ? 1 - a : a) * 0.996 + 0.002) / 2, ((l[3] >> 1) + b * 0.994 + 0.003) / 4); id.push(fl ? -1 : 1); } const b = k * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aF', new THREE.Float32BufferAttribute(id, 1)); g.setIndex(I);
    add(g, ctx.shader(`attribute vec4 aQ;attribute float aF;uniform float uTime,uWind;uniform vec3 uSunDir;varying vec2 vU,vL;varying vec3 vS,vD;varying float vF;
void main(){vU=uv;vF=aF;vL=position.xy;float a=aQ.x+uTime*aQ.w*uWind;float e=aQ.y+position.y*aQ.z;a+=position.x*aQ.z/max(.35,cos(e));
 vec3 d=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));vD=d;vec3 f=vec3(sin(a),0.,-cos(a)),r=vec3(cos(a),0.,sin(a));vS=vec3(dot(uSunDir,r),uSunDir.y,-dot(uSunDir,f));
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d*50.,1.);${FAR}}`, `
varying vec2 vU,vL;varying vec3 vS,vD;varying float vF;uniform sampler2D uAt;uniform vec3 uCL,uCM,uCD;uniform float uCA;
void main(){vec2 w=vec2(texture2D(uNoise,vU*3.1).r,texture2D(uNoise,vU*3.1+.5).r)-.5;vec4 t=texture2D(uAt,vU+w*vec2(.006,.007));float a=smoothstep(.3,.62,t.a);if(a<.01)discard;
 vec2 n2=(t.rg*2.-1.)*vec2(vF,1.);vec3 n=normalize(vec3(n2,sqrt(max(.02,1.-dot(n2,n2)))));float g=texture2D(uNoise,vU*6.).r-.5;
 vec3 s=normalize(vS+vec3(0.,.35,.12));float l=dot(n,s)+g*.35;vec3 c=mix(uCD,uCM,smoothstep(-.32,-.12,l));c=mix(c,uCL,smoothstep(.18,.34,l));c+=uCL*.25*smoothstep(.62,.8,l);
 float edge=1.-smoothstep(.45,.95,t.a);float back=max(dot(normalize(vD),uSunDir),0.);c+=uSunCol*edge*pow(back,6.)*.7;c+=uCL*uNightK*uNightK*(.55*edge*pow(back,2.)+.30*pow(back,8.)*smoothstep(-.1,.3,l));
 vec3 hz=hazeCol(vD);c=mix(c,hz,smoothstep(.24,.06,t.b)*.55);c=mix(c,hz,smoothstep(.22,0.,vD.y)*.45);gl_FragColor=vec4(c,a*uCA*smoothstep(-.01,.05,vD.y));${OUT}}`, { uniforms: { ...S, uAt: { value: atlas } }, ...BG }), -88); }

  // --- хребты: 5 колец настоящей геометрии на разных расстояниях (честный параллакс)
  const RL = [[4700, 760, 5, 0.86], [3500, 520, 9, 0.68], [2550, 330, 14, 0.5], [1950, 190, 22, 0.32], [1500, 90, 34, 0.16]];
  const P = [], U = [], I = [], Q = [];
  RL.forEach(([D, H, fr, hz], li) => {
    const n = 480, o0 = P.length / 3;
    for (let k = 0; k <= n; k++) {
      const a = (k % n) / n * 6.28318, ca = Math.sin(a), sa = -Math.cos(a), x = ax + ca * (A.ex + D), z = az + sa * (A.ez + D); let f = 0, am = 1, s = 0;
      for (let o = 0; o < 6; o++) { const q = fr * 0.32 * 2 ** o, v = noise2(ca * q + 40, sa * q + 40, li * 7 + o); f += (o < 3 ? 1 - Math.abs(v * 2 - 1) : v) * am; s += am; am *= 0.5; }
      f = f / s; const valley = 0.72 + 0.28 * sstep(-0.2, 0.7, Math.abs(ca)); const top = A.plane(z) * 0.55 + A.my * 0.45 + H * (f * 2.1 - 0.55) * valley + (li === 4 ? (k % 2) * 5 : 0);
      for (const v of [0, 1]) { P.push(x, v ? top : A.my - 900, z); U.push(a * 6 * (D / 1500), top); Q.push(hz, H); } if (k < n) { const b = o0 + k * 2; I.push(b, b + 2, b + 3, b, b + 3, b + 1); }
    }
  });
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I);
    add(g, ctx.shader(`attribute vec2 aQ;varying vec2 vQ;varying vec2 vU;varying vec3 vW;void main(){vQ=aQ;vU=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);${FAR}}`, `
varying vec2 vQ;varying vec2 vU;varying vec3 vW;uniform vec3 uRidge;uniform float uRidgeHaze;
void main(){float uHz=vQ.x,uH=vQ.y;vec3 hz=hazeCol(vW-uCam);float dn=vU.y-vW.y;float r=texture2D(uNoise,vec2(vU.x*.05+dn*.00035,dn*.0006)).a,m=texture2D(uNoise,vec2(vU.x*.16,dn*.0021)).r;
 vec3 c=mix(uRidge,mix(uSky1,hz,.35),uHz);float k=smoothstep(.38,.62,r*.6+m*.4);c*=mix(.86,1.12,k);c=mix(c,mix(vec3(.82,.88,1.)*(.35+.65*max(uSunCol.g,.2)),uSky2*1.7,smoothstep(.6,1.,uNightK)),uSnow*smoothstep(.45,.6,r*.5+m*.5+.18-dn/uH*.25)*.42*(1.-uNightK*.6));
 c+=uSunCol*.18*smoothstep(uH*.05,0.,dn)*(1.-uNightK);c=mix(c,hz,clamp(smoothstep(uH*.15,uH*1.3,dn)*.6+uRidgeHaze*(.55+.45*uHz)+uHz*.12,0.,1.));gl_FragColor=vec4(c,smoothstep(-25.,75.,vW.y+(m-.5)*50.-uFogP.x-uFogP.y*uCam.z));${OUT}}`, { uniforms: S, ...BG }), -80); }

  // --- море облаков в долине (следует за уклоном трассы)
  const sg = new THREE.PlaneGeometry(2800, 2800, 56, 56); sg.rotateX(-Math.PI / 2);
  const sea = add(sg, ctx.shader(`uniform vec3 uCam,uFogP;uniform float uTime;uniform sampler2D uNoise;varying vec3 vW;void main(){vec3 p=position;p.xz+=floor(uCam.xz/50.)*50.;float n=texture2D(uNoise,p.xz/900.+uTime*.0009).r;p.y=uFogP.x+uFogP.y*p.z+(n-.5)*60.;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `
${SEA}varying vec3 vW;
void main(){vec4 k=seaCol(vW.xz);float d=length(vW-uCam);vec3 c=mix(k.rgb,hazeCol(vW-uCam),clamp(1.-exp(-d*uFogD*.42),0.,1.));float al=mix(k.a,1.,smoothstep(140.,560.,d)*.85)*uSeaA*smoothstep(40.,160.,d)*smoothstep(1390.,1000.,length(vW.xz-uCam.xz));if(al<.004)discard;gl_FragColor=vec4(c,al);${OUT}}`, { uniforms: S, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 1);


  // --- город в долине
  let city;
  { const r = rng(31), P = [], C = [], n = ctx.low ? 1200 : 2600, hubs = []; for (let k = 0; k < 9; k++) hubs.push([ax + A.ex + 520 + r() * 620, A.z0 - 300 - r() * (A.z0 - A.z1 - 100), 110 + r() * 240]);
    for (let k = 0; k < n; k++) { const h = hubs[(r() * hubs.length) | 0]; let x = h[0] + (r() + r() + r() - 1.5) * h[2] * 1.6, z = h[1] + (r() + r() + r() - 1.5) * h[2] * 2.2; const t = r(); if (t < 0.45) x = Math.round(x / 34) * 34 + (z * 0.12) % 34; else if (t < 0.8) z = Math.round(z / 42) * 42 + (x * 0.1) % 42; else if (t < 0.9) { const s = r(); x = lerp(hubs[0][0], hubs[k % 9][0], s) + Math.sin(s * 9) * 30; z = lerp(hubs[0][1], hubs[k % 9][1], s); }
      P.push(x, A.outer(x, z) + 4 + r() * r() * 26, z); const c = r(); C.push(...(c < 0.6 ? [1, 0.72, 0.36] : c < 0.85 ? [1, 0.93, 0.78] : c < 0.95 ? [0.6, 0.85, 1] : [1, 0.3, 0.26])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const o = new THREE.Points(g, ctx.shader(`attribute vec3 color;varying vec3 vC;uniform float uTime;void main(){vC=color*(.75+.25*sin(uTime*(1.+fract(position.x)*3.)+position.z));vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(3800./-m.z,1.6,6.);}`, `varying vec3 vC;uniform float uCity;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*5.)*1.3;gl_FragColor=vec4(vC*1.25,min(1.,a)*uCity*.85);${OUT}}`, { uniforms: S, transparent: true, depthWrite: false })); o.frustumCulled = false; o.renderOrder = 2; group.add(o); city = o; }
  return { S, sea, city };
}
