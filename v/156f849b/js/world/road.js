// Дорога, обочины, подпорные стенки, отбойники.
import * as THREE from 'three';
import { hash, noise2 } from '../track.js';
import { Geo, PRIM, M4, clamp, sstep } from './util.js';
import { GROUND } from './terrain.js';

const F = (a, s) => new THREE.Float32BufferAttribute(a, s);

export function buildRoad(ctx, group, track, A, bu, litter) {
  const P = track.pts, n = track.n, pos = [], nor = [], uv = [], at = [], I = [];
  const sk = new Float32Array(n), slow = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0, q = 0; for (let j = -14; j <= 10; j++) { const p = P[i + j]; if (p) m = Math.max(m, Math.abs(p.k) * (1 - Math.abs(j) / 16)); } for (let j = 12; j < 34; j++) { const p = P[i + j]; if (p && Math.abs(p.k) > 0.026) q = 1; } sk[i] = clamp(m * 34); slow[i] = q && Math.abs(P[i].k) < 0.012 ? 1 : 0; }
  const lats = (hw) => [-hw - 4.6, -hw - 4, -hw - 3.3, -hw - 2.6, -hw - 1.9, -hw - 1.2, -hw, -hw / 2, 0, hw / 2, hw, hw + 1.2, hw + 1.9, hw + 2.6, hw + 3.3, hw + 4, hw + 4.6];
  const W = 17, lm = [];
  for (let i = 0; i < n; i++) {
    const p = P[i], L = lats(p.hw), g = p.grade, nl = Math.hypot(1, g);
    for (let c = 0; c < W; c++) {
      let l = L[c]; const cut = p.br && Math.abs(l) > p.hw + 1.75; if (cut) l = Math.sign(l) * (p.hw + 1.75); const x = p.x + p.rx * l, z = p.z + p.rz * l, over = Math.abs(l) - p.hw; let y = p.y;
      if (cut) y = p.y - 0.8; else if (over > 1.31 && !p.br) { const t = sstep(1.2, 4, over); y = p.y * (1 - t) + A.ht(x, z) * t - (over > 4.1 ? 0.12 : 0); }
      pos.push(x, y, z); nor.push(p.fx * g / nl, 1 / nl, p.fz * g / nl); uv.push(l, p.s); at.push(p.hw, sk[i] * Math.sign(p.k || 1), slow[i]); lm.push(ctx.field.at(x, y, z));
    }
    if (i) for (let c = 0; c < W - 1; c++) { const a = (i - 1) * W + c, b = a + 1, d = a + W, e = d + 1; I.push(a, b, d, b, e, d); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('aR', F(at, 3)); g.setAttribute('aLm', F(lm, 1)); g.setIndex(I);
  { const c = g.clone(); c.computeVertexNormals(); const N = g.attributes.normal, M = c.attributes.normal; for (let k = 0; k < N.count; k++) if (k % W < 5 || k % W > 11) N.setXYZ(k, M.getX(k), M.getY(k), M.getZ(k)); }
  const mat = ctx.toon('road', { side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, {
    uniforms: { ...bu, uLit: { value: new THREE.Color(litter) } }, vPars: 'attribute vec3 aR;varying vec3 vR;varying vec2 vQ;', vBegin: 'vR=aR;vQ=uv;', fPars: GROUND + 'varying vec3 vR;varying vec2 vQ;uniform vec3 uLit;float gRoad,gPud,gLine;', color: `
float al=abs(vQ.x),hw=vR.x,s=vQ.y,aw=fwidth(vQ.x)*.8+.004;vec4 nA=texture2D(uNoise,vWP.xz/23.),nB=texture2D(uNoise,vWP.xz/3.1),nC=texture2D(uNoise,vWP.xz/1.1);
gRoad=smoothstep(hw+.08+(nB.r-.5)*.25,hw-.02,al);
vec3 as=mix(vec3(.105,.110,.135),vec3(.165,.165,.185),smoothstep(.3,.7,nA.r*.6+nB.r*.4));as*=.92+.16*nC.b*smoothstep(60.,8.,length(vWP-uCam));
as=mix(as,as*.72,smoothstep(.86,.95,texture2D(uNoise,vWP.xz/14.).a)*.8);
float pt=step(.80,texture2D(uNoise,vec2(floor(s/9.)*.37,floor(vQ.x/3.)*.21+.13)).g);as*=1.-.05*pt;
float tr=exp(-pow((al-1.25)*1.7,2.))+exp(-pow((al-3.6)*1.9,2.));as*=1.-.13*tr;
// следы резины в поворотах
float kk=abs(vR.y),sg=sign(vR.y);float sm=0.;
#ifdef LOW
#define SK 2
#else
#define SK 4
#endif
for(int i=0;i<SK;i++){float fi=float(i);float o=(texture2D(uNoise,vec2(s/520.+fi*.23,fi*.31)).r-.5)*hw*2.6+sg*(fi-1.)*1.1;float on=smoothstep(.44,.62,texture2D(uNoise,vec2(s/230.+fi*.41,.7+fi*.13)).r+kk*.26-.1);float d1=abs(vQ.x-o),d2=abs(vQ.x-o-1.45-.4*sin(s*.05+fi));sm=max(sm,on*max(smoothstep(.13,.05,d1),smoothstep(.13,.05,d2)*.8));}
as*=1.-sm*kk*.5*(.75+.5*nB.r);
// разметка
float wear=smoothstep(.30,.46,nB.r*.55+nA.r*.45+.06);float ed=smoothstep(.075+aw,.075,abs(al-(hw-.38)));
float dbl=smoothstep(.05+aw,.05,abs(al-.14)),dsh=smoothstep(.075+aw,.075,al)*step(fract(s/10.),.5);float ce=mix(dsh,dbl,smoothstep(.25,.35,kk));
float sl=vR.z*step(al,hw-.5)*step(hw-1.7,al)*step(fract(s/4.),.13)*.8;
gLine=max(max(ed,sl*.6),ce*.8)*wear;as=mix(as,vec3(.86,.87,.86),max(ed,sl*.85)*wear*.95);as=mix(as,vec3(.93,.55,.06),ce*wear*.95);
float dab=nB.g*.5+nA.g*.5;vec3 gr=grassCol(vWP.xz);vec3 grav=mix(uG3,uG4,nB.g*.6+nC.b*.4)*.95;gr=mix(grav,gr,smoothstep(hw+.7,hw+1.7,al+(dab-.5)*1.5));gr=mix(gr,rockCol(vWP,wN),smoothstep(.24,.36,1.-wN.y));
vec3 c=mix(gr,as,gRoad);
// лепестки/листья у края
float ds0=length(vWP-uCam);vec2 lc=vWP.xz*5.5,li=floor(lc);float lh=h21(li);vec2 lo=fract(lc)-.5-(vec2(h21(li+3.),h21(li+9.))-.5)*.5;float le=smoothstep(.27,.2,length(lo*vec2(1.,1.5+lh)));float dens=(.05+.42*smoothstep(hw-2.2,hw+.4,al)+.25*smoothstep(.55,.75,nA.r))*smoothstep(70.,25.,ds0);c=mix(c,uLit*(.8+.3*fract(lh*17.)),le*step(1.-dens,lh)*(1.-uSnow)*.95);
c=mix(c,uLit*.95,(1.-uSnow)*.32*smoothstep(25.,70.,ds0)*smoothstep(hw-1.2,hw+.6,al)*step(.45,dab));
// снег
float se=smoothstep(hw-1.3,hw-.1,al+(nB.r-.5)*2.1+(nA.r-.5)*2.);float sp=smoothstep(.60,.70,nA.r*.65+nB.r*.35)*.7*(1.-tr*.8);float sn=uSnow*max(se*mix(1.,snowK(wN,dab),1.-gRoad),sp*gRoad);c=mix(c,SNOWC*(.92+.1*nB.r),sn);gLine*=(1.-sn)*gRoad;gRoad*=1.-sn;
gPud=smoothstep(.50,.62,nA.r*.7+texture2D(uNoise,vWP.xz/61.).r*.3+tr*.05);diffuseColor.rgb=c*(1.-uWet*mix(.25,.42,gRoad));`,
    out: `outgoingLight+=diffuseColor.rgb*uLampCol*(vLm*uNightK*mix(.6,2.3,gRoad*(1.-gLine)));outgoingLight+=diffuseColor.rgb*gLine*uNightK*smoothstep(4.,30.,length(vWP-uCam))*.55;if(uWet>.01){vec3 V=normalize(uCam-vWP);float ds=length(uCam-vWP);vec2 q=vWP.xz;vec2 w=(vec2(texture2D(uNoise,q/1.7+uTime*.05).r,texture2D(uNoise,q/1.7-uTime*.04+.5).r)-.5)*mix(.17,.05,gPud);
// круги от капель
vec2 rp=q*2.2,ri=floor(rp);float rt=fract(uTime*1.7+h21(ri));vec2 rc=fract(rp)-.5-(vec2(h21(ri+4.),h21(ri+8.))-.5)*.4;float rr=length(rc),rg=smoothstep(.06,.0,abs(rr-rt*.42))*(1.-rt)*smoothstep(26.,6.,ds)*step(.6,uWet)*step(.3,h21(ri+floor(uTime*1.7+h21(ri))));w+=rc/max(rr,.01)*rg*.35;
vec3 rn=normalize(vec3(w.x,1.,w.y));float nv=max(dot(rn,V),0.);float fr=.05+.95*pow(max(0.,1.-nv),4.);vec3 R=reflect(-V,rn);vec3 rf=skyGrad(R.y*.8+.03);rf=mix(rf,hazeCol(R),.45);rf+=uSunCol*pow(max(dot(R,uSunDir),0.),60.)*1.2;
vec3 lr=vec3(0.);for(int i=0;i<${ctx.nLamp};i++){vec3 L=uLamp[i].xyz-vWP;vec3 Ln=normalize(L);vec2 hd=normalize(R.xz)-normalize(Ln.xz);float az=dot(hd,hd);lr+=uLamp[i].w*exp(-az*160.)*smoothstep(.75,.0,abs(R.y-Ln.y))*uLampCol*.9;}
rf+=lr*uNightK;float k=uWet*fr*mix(.35,1.,gRoad)*mix(.62,1.,gPud);outgoingLight=mix(outgoingLight,rf,clamp(k,0.,.88));outgoingLight+=rg*uWet*gRoad*.10*uSky2;}` });
  const parts = []; split(g, I, (W - 1) * 6 * 110, mat, group, parts, 1, false);

  // --- стенки: бетон / камень, лицо на hw+1.75 (физика держит на hw+1.7)
  { const p3 = [], uu = [], kk = [], ii = []; const R = 8;
    for (const sd of [-1, 1]) { let run = false;
      for (let i = 0; i < n; i++) {
        const p = P[i], w = p.side[sd] === 'wall'; let near = 0; for (let j = 1; j <= 5; j++) { if (P[i - j]?.side[sd] !== 'wall') near = Math.max(near, 6 - j); if (P[i + j]?.side[sd] !== 'wall') near = Math.max(near, 6 - j); }
        const inR = w || P[i + 1]?.side[sd] === 'wall' || P[i - 1]?.side[sd] === 'wall'; if (!inR) { run = false; continue; }
        const blk = Math.floor(i / 34), con = hash(blk * 5.3 + sd * 3 + track.seed) < 0.5 ? 1 : 0, f = w ? 1 - near / 6 : 0, base = con ? 2.5 : 3 + 2.6 * noise2(i / 9, sd * 9, 4), h = Math.max(0.15, base * Math.sqrt(f)); const b0 = p3.length / 3;
        for (let c = 0; c < R; c++) {
          let off, y;
          if (c < 6) { const t = c / 5; off = 1.75 + t * (con ? 0.35 : 1.0); y = -0.35 + t * (h + 0.35); if (!con && c) { off += (noise2(i / 2.3, t * 4 + sd * 20, 6) - 0.25) * 1.3 * Math.sin(Math.min(1, t * 1.4) * 1.57); y += (noise2(i / 1.7, t * 5, 9) - 0.5) * 0.5 * f; } } else if (c === 6) { off = con ? 2.55 : 4.2; y = h + (con ? 0 : 0.35 * f); } else { off = 9.5; y = Math.max(h * 0.9, 0); }
          const l = sd * (p.hw + off), x = p.x + p.rx * l, z = p.z + p.rz * l; let Y = p.y + y; if (c === 7) Y = Math.min(p.y + h + 0.2, A.ht(x, z) - 0.15); p3.push(x, Y, z); uu.push(p.s, y); kk.push(con, h, c > 5 ? 1 : 0);
        }
        if (run) for (let c = 0; c < R - 1; c++) { const a = b0 - R + c, b = a + 1, d = b0 + c, e = d + 1; if (sd > 0) ii.push(a, b, d, b, e, d); else ii.push(a, d, b, b, d, e); }
        run = true;
      } }
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', F(p3, 3)); g0.setAttribute('uv', F(uu, 2)); g0.setAttribute('aK', F(kk, 3)); g0.setIndex(ii); g0.computeVertexNormals(); const gg = g0;
    const wm = ctx.toon('wall', { side: THREE.DoubleSide }, { uniforms: bu, vPars: 'attribute vec3 aK;varying vec3 vK;varying vec2 vQ;', vBegin: 'vK=aK;vQ=uv;', fPars: GROUND + 'varying vec3 vK;varying vec2 vQ;', color: `
vec4 a=texture2D(uNoise,vec2(vQ.x/19.,vQ.y/9.)),b=texture2D(uNoise,vec2(vQ.x/5.,vQ.y/11.));float aw=fwidth(vQ.x)+.01;float dab=a.g*.6+b.g*.4;
vec3 co=mix(vec3(.50,.49,.49),vec3(.66,.64,.62),smoothstep(.3,.7,a.r*.5+b.r*.5));vec2 pn=abs(fract(vec2(vQ.x/4.,vQ.y/1.25+.02))-.5);co*=1.-.32*max(smoothstep(.485-aw*.25,.495,pn.x),smoothstep(.475,.49,pn.y));
co*=1.-.35*smoothstep(.55,.75,texture2D(uNoise,vec2(vQ.x/2.3,vQ.y/38.)).r)*smoothstep(0.,1.6,vQ.y);vec2 wh=vec2((fract(vQ.x/4.+.25)-.5)*4.,vQ.y-.75);co=mix(co,vec3(.08),smoothstep(.09,.07,length(wh)));co*=1.-.35*smoothstep(.1,.0,abs(wh.x))*step(wh.y,0.);
co=mix(co,uG0*.85,smoothstep(.45,.62,b.r*.5+a.g*.3+(vQ.y/vK.y-.75)*.55)*.85);co=mix(co,uG0*.6,smoothstep(.35,.0,vQ.y+(b.r-.5)*.5)*.5);
vec3 ro=mix(rockCol(vWP,wN),uG0*.9,smoothstep(.45,.75,wN.y+(dab-.5)*.5));vec3 c=mix(ro,co,step(.5,vK.x));c=mix(c,grassCol(vWP.xz),smoothstep(.2,.8,vK.z)*smoothstep(.4,.7,wN.y));c=mix(c,SNOWC,max(snowK(wN,dab),uSnow*vK.z*.95));diffuseColor.rgb=c*(1.-uWet*.25);` });
    { const N = g0.attributes.normal, L = new Float32Array(N.count); for (let k = 0; k < L.length; k++) L[k] = ctx.field.at(p3[k * 3], p3[k * 3 + 1], p3[k * 3 + 2], N.getX(k), N.getY(k), N.getZ(k)); g0.setAttribute('aLm', new THREE.BufferAttribute(L, 1)); }
    split(g0, ii, 42 * 80, wm, group, parts, 2, true); }
  return { update(cx, cz, far) { for (const c of parts) { const d = Math.hypot(c.x - cx, c.z - cz) - c.r; c.m.visible = d < far; c.m.castShadow = c.cast && d < 50; } } };
}
// режет длинную ленту на куски: общие вершины, разные индексы
function split(g, I, step, mat, group, parts, order, cast) { const P = g.attributes.position; for (let s = 0; s < I.length; s += step) { const id = I.slice(s, s + step), q = new THREE.BufferGeometry(); let a = 1e9, b = 0; for (const k of id) { if (k < a) a = k; if (k > b) b = k; } for (const n in g.attributes) { const A = g.attributes[n]; q.setAttribute(n, new THREE.BufferAttribute(A.array.slice(a * A.itemSize, (b + 1) * A.itemSize), A.itemSize)); } q.setIndex(id.map((k) => k - a)); q.computeBoundingSphere(); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = order; group.add(m); const c = q.boundingSphere; parts.push({ m, cast, x: c.center.x, z: c.center.z, r: c.radius }); } }

// --- отбойники: по экземпляру на секцию
export function buildRails(ctx, group, track, mat) {
  const G = new Geo(), prof = [[0, 0.44], [0.07, 0.5], [0.07, 0.56], [0, 0.61], [0, 0.65], [0.07, 0.70], [0.07, 0.76], [0, 0.82]];
  { const p = [], n = [], ix = []; for (const z of [-0.5, 0.5]) prof.forEach(([x, y], k) => { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(7, k + 1)]; const L = Math.hypot(b[1] - a[1], b[0] - a[0]); p.push(-x, y, z); n.push(-(b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0); });
    for (let k = 0; k < 7; k++) ix.push(k, k + 8, k + 1, k + 1, k + 8, k + 9); const g = new THREE.BufferGeometry(); g.setAttribute('position', F(p, 3)); g.setAttribute('normal', F(n, 3)); g.setIndex(ix); G.add(g, new THREE.Matrix4(), '#e9edf2'); }
  for (const z of [-0.25, 0.25]) { G.add(PRIM.box, M4(0.14, 0.2, z, 0.13, 1.35, 0.016), '#c3c8d0'); G.add(PRIM.box, M4(0.05, 0.63, z, 0.1, 0.2, 0.02), '#c3c8d0'); }
  G.add(PRIM.box, M4(-0.085, 0.63, 0, 0.02, 0.1, 0.012), '#ff8a1e', 3.2);
  const g = G.build(), N = track.rails.length, im = new THREE.InstancedMesh(g, mat, Math.max(1, N)); im.count = N; im.renderOrder = 3; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im);
  const m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), base = [];
  for (const r of track.rails) {
    const a = track.pts[r.i0], b = track.pts[r.i1], la = r.sd * (a.hw + 1.2), lb = r.sd * (b.hw + 1.2), ax = a.x + a.rx * la, az = a.z + a.rz * la, bx = b.x + b.rx * lb, bz = b.z + b.rz * lb;
    Z.set(ax - bx, a.y - b.y, az - bz); const L = Z.length(); Z.divideScalar(L); X.crossVectors(Y, Z).normalize(); if ((X.x * a.rx + X.z * a.rz) * r.sd < 0) { X.negate(); Z.negate(); } const U = new THREE.Vector3().crossVectors(Z, X).normalize();
    m.makeBasis(X, U, Z.clone().multiplyScalar(L)); m.setPosition((ax + bx) / 2, (a.y + b.y) / 2, (az + bz) / 2); im.setMatrixAt(r.id, m); base.push(m.clone());
  }
  { const L = new Float32Array(Math.max(1, N)); base.forEach((b, k) => { const e = b.elements; L[k] = ctx.field.at(e[12], e[13] + 0.6, e[14]) * 0.42; }); g.setAttribute('aLm', new THREE.InstancedBufferAttribute(L, 1)); }
  // летящие секции
  const fly = Array.from({ length: 24 }, () => ({ on: false, id: -1, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), hit: 0 })); let cur = 0; const dq = new THREE.Quaternion(), off = new THREE.Vector3(), tm = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), refl = new THREE.Matrix4();
  return {
    mesh: im,
    break(id, vx, vz) { if (!(id >= 0 && id < N)) return; for (const o of fly) if (o.on && o.id === id) return; const f = fly[cur]; cur = (cur + 1) % fly.length; f.on = true; f.id = id; f.hit = 0; const e = base[id].elements; f.p.set(e[12], e[13] + 0.6, e[14]); f.q.identity(); const sp = Math.hypot(vx, vz); f.v.set(vx * 0.75, 2.5 + sp * 0.16, vz * 0.75); f.w.set((hash(id) - 0.5) * 5, (hash(id + 9) - 0.5) * 9, (hash(id + 5) - 0.5) * 6 + 2); },
    reset() { for (const f of fly) f.on = false; for (let k = 0; k < N; k++) im.setMatrixAt(k, base[k]); im.instanceMatrix.needsUpdate = true; },
    update(dt, ht) {
      let any = false; for (const f of fly) { if (!f.on) continue; any = true; f.v.y -= 9.8 * dt; f.p.addScaledVector(f.v, dt); const w = f.w.length(); if (w > 0.001) { off.copy(f.w).divideScalar(w); dq.setFromAxisAngle(off, w * dt); f.q.premultiply(dq); }
        const gy = ht(f.p.x, f.p.z) + 0.3; if (f.p.y < gy) { f.p.y = gy; f.v.y = Math.abs(f.v.y) * 0.35; f.v.x *= 0.7; f.v.z *= 0.7; f.w.multiplyScalar(0.55); if (++f.hit > 9) f.on = false; }
        tm.compose(f.p, f.q, one); refl.copy(base[f.id]); refl.elements[12] = 0; refl.elements[13] = -0.6; refl.elements[14] = 0; tm.multiply(refl); im.setMatrixAt(f.id, tm); }
      if (any) im.instanceMatrix.needsUpdate = true;
    },
  };
}
