// Рельеф: чанки по сетке трассы + дальняя внешняя сетка, окраска по уклону.
import * as THREE from 'three';
import { noise2 } from '../track.js';
import { sstep, lerp, clamp } from './util.js';

export function analyze(track, road) {
  const g = track.grid, P = track.pts, x0 = g.x0, z1 = g.z0, x1 = g.x0 + (g.nx - 1) * g.cell, z0 = g.z0 + (g.nz - 1) * g.cell;
  let sz = 0, sy = 0, szz = 0, szy = 0, my = 0; for (const p of P) { sz += p.z; sy += p.y; szz += p.z * p.z; szy += p.z * p.y; } const n = P.length; my = sy / n; const b = (n * szy - sz * sy) / (n * szz - sz * sz), a = (sy - b * sz) / n;
  const za = track.loop ? Math.max(...P.map((p) => p.z)) : P[0].z, zb = track.loop ? Math.min(...P.map((p) => p.z)) : P[n - 1].z, plane = (z) => a + b * clamp(z, zb - 500, za + 500);
  // средняя линия дороги по z
  const N = 60, xs = new Float32Array(N + 1), ys = new Float32Array(N + 1), ws = new Float32Array(N + 1);
  for (const p of P) { const t = (za - p.z) / (za - zb) * N; for (let k = Math.max(0, Math.floor(t) - 4); k <= Math.min(N, t + 5); k++) { const w = Math.exp(-((k - t) ** 2) / 4); xs[k] += p.x * w; ys[k] += p.y * w; ws[k] += w; } }
  for (let k = 0; k <= N; k++) { xs[k] /= ws[k]; ys[k] /= ws[k]; }
  const at = (arr, z) => { const t = clamp((za - z) / (za - zb)) * N, k = Math.min(N - 1, t | 0); return lerp(arr[k], arr[k + 1], t - k); };
  const outer = (x, z) => {
    const over = z > za ? z - za : z < zb ? z - zb : 0, xr = at(xs, z), y = at(ys, z) + clamp(over, -900, 900) * 0.09, dx = x - xr;
    let h = dx < 0 ? 178 * (1 - Math.exp(dx / 170)) + 130 * sstep(-250, -700, dx) - 420 * sstep(-800, -1400, dx) : -190 * (1 - Math.exp(-dx / 150)) - 25 * sstep(300, 900, dx);
    const rough = dx < 0 ? 1 : lerp(1, 0.35, sstep(200, 700, dx));
    h += ((noise2(x / 210, z / 210, 3) - 0.5) * 120 * sstep(60, 420, Math.abs(dx)) + (noise2(x / 60, z / 60, track.seed) - 0.5) * 34 + (noise2(x / 24, z / 24, 8) - 0.5) * 10) * rough;
    return y + h;
  };
  // расстояние до дороги по сетке (двухпроходное), вместо поиска по точкам
  const RD = new Float32Array(g.nx * g.nz), c1 = g.cell, c2 = g.cell * 1.4142; for (let q = 0; q < RD.length; q++) RD[q] = g.d[q] < 46 ? g.d[q] : 1e6;
  for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) { const q = j * g.nx + i; let v = RD[q]; if (i) v = Math.min(v, RD[q - 1] + c1); if (j) { v = Math.min(v, RD[q - g.nx] + c1); if (i) v = Math.min(v, RD[q - g.nx - 1] + c2); if (i < g.nx - 1) v = Math.min(v, RD[q - g.nx + 1] + c2); } RD[q] = v; }
  for (let j = g.nz - 1; j >= 0; j--) for (let i = g.nx - 1; i >= 0; i--) { const q = j * g.nx + i; let v = RD[q]; if (i < g.nx - 1) v = Math.min(v, RD[q + 1] + c1); if (j < g.nz - 1) { v = Math.min(v, RD[q + g.nx] + c1); if (i) v = Math.min(v, RD[q + g.nx - 1] + c2); if (i < g.nx - 1) v = Math.min(v, RD[q + g.nx + 1] + c2); } RD[q] = v; }
  // видимая сетка: у краёв плавно переходит во внешний рельеф
  const H = new Float32Array(g.nx * g.nz);
  for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) {
    const q = j * g.nx + i, x = x0 + i * g.cell, z = z1 + j * g.cell, e = Math.min(i, j, g.nx - 1 - i, g.nz - 1 - j) * g.cell; let f = 0;
    if (g.d[q] > 46) { const rd = RD[q]; f = Math.max(sstep(110, 5, e), sstep(190, 330, rd)); }
    let h = f ? lerp(g.h[q], outer(x, z), f) : g.h[q]; if (g.d[q] < 9) h -= 0.35; H[q] = h;
  }
  const ht = (x, z) => { const u = (x - x0) / g.cell, v = (z - z1) / g.cell; if (u < 0 || v < 0 || u >= g.nx - 1 || v >= g.nz - 1) return outer(x, z); const a = u | 0, j = v | 0, fu = u - a, fv = v - j, q = j * g.nx + a; return (H[q] * (1 - fu) + H[q + 1] * fu) * (1 - fv) + (H[q + g.nx] * (1 - fu) + H[q + g.nx + 1] * fu) * fv; };
  return { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, ex: (x1 - x0) / 2, ez: (z0 - z1) / 2, my, a, b, plane, outer, H, ht };
}

const PAL = {
  sakura: ['#4f8f3a', '#86b94a', '#c3d56a', '#5d5a63', '#99938f', '#2f6a3c'],
  autumn: ['#93803a', '#c2a24a', '#d9783a', '#5c525a', '#988a84', '#a8492a'],
  snow: ['#7c8a6a', '#a7ab84', '#cfd4c0', '#55586a', '#8d92a6', '#3c5a58'],
};
export const biomeUniforms = (b) => { const u = {}; PAL[b].forEach((c, i) => { u['uG' + i] = { value: new THREE.Color(c) }; }); return u; };
export const GROUND = `uniform vec3 uG0,uG1,uG2,uG3,uG4,uG5;
vec3 grassCol(vec2 q){float a=texture2D(uNoise,q/210.).r;vec4 n2=texture2D(uNoise,q/61.+a*.12);float dab=n2.g*.55+texture2D(uNoise,q/17.).g*.45;vec3 g=mix(uG0,uG1,smoothstep(.22,.80,a+(dab-.5)*.40));return mix(g,uG2,smoothstep(.46,.86,n2.r*.7+dab*.3)*.5);}
vec3 rockCol(vec3 w,vec3 n){vec2 t=normalize(n.xz+vec2(1e-4,0.));float u=abs(t.x)>abs(t.y)?w.z:w.x;float big=texture2D(uNoise,vec2(u,w.y*1.6)/120.).r;
 // пласты: волнистые полосы, каждая своего тона; поверх — вертикальные мазки кистью
 float y=w.y+(big-.5)*11.+u*.10;float yb=y/3.4;float id=floor(yb),fy=fract(yb);float tn=h21(vec2(id,3.));
 float st=texture2D(uNoise,vec2(u/15.,w.y/62.+tn*.37)).g;float fi=texture2D(uNoise,vec2(u/5.,w.y/27.)).r;
 float v=.34+(tn-.5)*.34+(st-.5)*.30+(big-.5)*.7+(fi-.5)*.35;
 vec3 r=mix(uG3*.80,uG3*1.06,smoothstep(.20,.30,v));r=mix(r,mix(uG3,uG4,.62),smoothstep(.36,.45,v));r=mix(r,uG4*1.04,smoothstep(.58,.66,v));
 float br=smoothstep(.35,.62,texture2D(uNoise,vec2(u/23.+tn,id*.137)).r);r*=1.-.34*br*smoothstep(.16,.0,fy);r*=1.+.20*br*smoothstep(.84,.97,fy);
#ifndef LOW
 float cr=texture2D(uNoise,vec2(u/17.,w.y/70.)).a;r*=mix(.70,1.,smoothstep(.96,.86,cr));
#endif
 return r;}
float snowK(vec3 n,float dab){return uSnow*smoothstep(.62,.30,(1.-n.y)+(dab-.5)*.28);}
`;

export function buildTerrain(ctx, group, track, A, bu, lit) {
  const g = track.grid, H = A.H, C = 32, mat = ctx.toon('terrain', { side: THREE.FrontSide }, {
    uniforms: { ...bu, uLit: { value: new THREE.Color(lit) } }, vPars: 'attribute float aD;varying float vDr;', vEnd: 'vDr=aD;', fPars: GROUND + 'uniform vec3 uLit;varying float vDr;', color: `
vec4 t3=texture2D(uNoise,vWP.xz/9.3);float dab=t3.g*.5+texture2D(uNoise,vWP.xz/33.).g*.5;float sl=1.-wN.y;vec3 gr=grassCol(vWP.xz);
float far=smoothstep(60.,170.,vDr);
#ifndef LOW
vec4 fo=texture2D(uNoise,vWP.xz/85.);float fb=fo.g*.5+texture2D(uNoise,vWP.xz/29.).g*.5;gr=mix(gr,mix(uG5*.62,mix(uG5,uG0,.45),smoothstep(.3,.7,fb)),far*smoothstep(.36,.5,fo.r+.08));
#else
gr=mix(gr,uG5*.8,far*.7);
#endif

#ifndef LOW
{float dc=length(vWP-uCam),nk=smoothstep(55.,18.,dc)*smoothstep(.46,.30,sl);if(nk>0.){ // вблизи: мазки травы и опавшие листья
vec2 q=vWP.xz;float s1=texture2D(uNoise,vec2(q.x*.42+q.y*.10,q.y*.07-q.x*.03)).g,s2=texture2D(uNoise,vec2(q.x*1.7+q.y*.5,q.y*.21)).g;gr*=1.+((s1-.5)*.34+(s2-.5)*.30)*nk;
vec2 lq=q*3.1,li=floor(lq);vec2 hh=fract(sin(vec2(dot(li,vec2(12.98,78.23)),dot(li,vec2(39.35,11.13))))*43758.55);vec2 lo=fract(lq)-.5-(hh-.5)*.5;float an=hh.x*6.28;lo=mat2(cos(an),-sin(an),sin(an),cos(an))*lo;float lf=smoothstep(.25,.19,length(lo*vec2(1.,1.9)));gr=mix(gr,uLit*(.62+.45*hh.x),lf*step(hh.y,.10+.34*smoothstep(.40,.70,texture2D(uNoise,q/19.).r))*nk*.85);}}
#endif
float rk=smoothstep(.34,.47,sl+(dab-.5)*mix(.06,.24,smoothstep(.30,.46,sl)))*(1.-.85*smoothstep(.53,.60,texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*2.6)/75.).r+(dab-.5)*.22-(sl-.4)*.25));vec3 rc=rockCol(vWP,wN);vec3 c=mix(gr*(.9+.2*t3.r),rc,rk);c=mix(c,mix(uG3,uG0,.4)*.8,smoothstep(.10,.36,sl+(dab-.5)*.06)*(1.-rk)*.42);
float sk=snowK(wN,dab);c=mix(c,SNOWC*(.93+.09*t3.r),sk);diffuseColor.rgb=c*(1.-uWet*.22);`,
    normal: ctx.low ? "" : `{vec2 e=vec2(.35,0.);float s=.10+2.0*smoothstep(.2,.45,1.-wN.y);vec2 u=vWP.xz/47.+vWP.y*.013;float h0=texture2D(uNoise,u).r;vec3 gn=vec3(h0-texture2D(uNoise,u+e.xy*.03).r,0.,h0-texture2D(uNoise,u+e.yx*.03).r);normal=normalize(normal+(viewMatrix*vec4(gn*s*7.,0.)).xyz);}`,
  });
  const nm = (i, j) => { const l = H[j * g.nx + Math.max(0, i - 1)], r = H[j * g.nx + Math.min(g.nx - 1, i + 1)], u = H[Math.max(0, j - 1) * g.nx + i], d = H[Math.min(g.nz - 1, j + 1) * g.nx + i], x = l - r, y = 2 * g.cell, z = u - d, L = Math.hypot(x, y, z); return [x / L, y / L, z / L]; };
  const F = ctx.field, chunks = [];
  const mk = (P, N, D, I, I2) => { const n = P.length / 3, L = new Float32Array(n); for (let k = 0; k < n; k++) if (D[k] < 30) L[k] = F.at(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], N[k * 3], N[k * 3 + 1], N[k * 3 + 2]);
    const at = { position: new THREE.Float32BufferAttribute(P, 3), normal: new THREE.Float32BufferAttribute(N, 3), aD: new THREE.Float32BufferAttribute(D, 1), aLm: new THREE.BufferAttribute(L, 1) }, geo = (I) => { const b = new THREE.BufferGeometry(); for (const k in at) b.setAttribute(k, at[k]); b.setIndex(I); return b; };
    const g0 = geo(I), m = new THREE.Mesh(g0, mat); g0.computeBoundingSphere(); let g1 = null; if (I2) { g1 = geo(I2); g1.boundingSphere = g0.boundingSphere; } m.receiveShadow = !!I2; m.matrixAutoUpdate = false; group.add(m); const c = g0.boundingSphere; chunks.push({ m, g0, g1, x: c.center.x, z: c.center.z, r: c.radius }); return m; };
  for (let cj = 0; cj < g.nz - 1; cj += C) for (let ci = 0; ci < g.nx - 1; ci += C) {
    const w = Math.min(C, g.nx - 1 - ci), h = Math.min(C, g.nz - 1 - cj), P = [], N = [], D = [], I = [], I2 = [], W = w + 1;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = ci + i, b = cj + j, q = b * g.nx + a; P.push(g.x0 + a * g.cell, H[q], g.z0 + b * g.cell); N.push(...nm(a, b)); D.push(Math.min(300, g.d[q])); }
    const cells = (I, s) => { for (let j = 0; j < h; j += s) for (let i = 0; i < w; i += s) { const i1 = Math.min(w, i + s), j1 = Math.min(h, j + s), a = j * W + i, b = j * W + i1, c = j1 * W + i, d = j1 * W + i1; if (Math.abs(P[a * 3 + 1] - P[d * 3 + 1]) < Math.abs(P[b * 3 + 1] - P[c * 3 + 1])) I.push(a, c, d, a, d, b); else I.push(a, c, b, b, c, d); } };
    cells(I, 1); cells(I2, 3);
    const edge = []; for (let i = 0; i < w; i++) edge.push(i); for (let j = 0; j < h; j++) edge.push(j * W + w); for (let i = w; i > 0; i--) edge.push(h * W + i); for (let j = h; j > 0; j--) edge.push(j * W); const o = P.length / 3; for (const e of edge) { P.push(P[e * 3], P[e * 3 + 1] - 5, P[e * 3 + 2]); N.push(N[e * 3], N[e * 3 + 1], N[e * 3 + 2]); D.push(D[e]); } edge.forEach((e, k) => { const k1 = (k + 1) % edge.length, f = edge[k1]; I2.push(e, o + k, f, f, o + k, o + k1, e, f, o + k, f, o + k1, o + k); });
    mk(P, N, D, I, I2);
  }
  // внешняя сетка + юбка на стыке
  const S = 45, R = 1420, ax = [], az = []; const line = (arr, a, b) => { const n = Math.round((b - a) / S); for (let k = 0; k < n; k++) arr.push(lerp(a, b, k / n)); };
  line(ax, A.x0 - R, A.x0); const ix0 = ax.length; line(ax, A.x0, A.x1); const ix1 = ax.length; line(ax, A.x1, A.x1 + R); ax.push(A.x1 + R);
  line(az, A.z1 - R, A.z1); const iz0 = az.length; line(az, A.z1, A.z0); const iz1 = az.length; line(az, A.z0, A.z0 + R); az.push(A.z0 + R);
  const nx = ax.length, nz = az.length, HH = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) HH[j * nx + i] = A.outer(ax[i], az[j]);
  const B = 20; for (let cj = 0; cj < nz - 1; cj += B) for (let ci = 0; ci < nx - 1; ci += B) {
    const w = Math.min(B, nx - 1 - ci), h = Math.min(B, nz - 1 - cj), P = [], N = [], D = [], I = [];
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = ci + i, b = cj + j, q = b * nx + a, l = HH[b * nx + Math.max(0, a - 1)], r = HH[b * nx + Math.min(nx - 1, a + 1)], u = HH[Math.max(0, b - 1) * nx + a], d = HH[Math.min(nz - 1, b + 1) * nx + a], v = new THREE.Vector3(l - r, 2 * S, u - d).normalize(); P.push(ax[a], HH[q], az[b]); N.push(v.x, v.y, v.z); D.push(300); }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = ci + i, Z = cj + j; if (X >= ix0 && X < ix1 && Z >= iz0 && Z < iz1) continue; const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    if (I.length) mk(P, N, D, I);
  }
  { const P = [], N = [], D = [], I = [], ring = []; for (let i = 0; i < g.nx; i++) ring.push([i, 0]); for (let j = 1; j < g.nz; j++) ring.push([g.nx - 1, j]); for (let i = g.nx - 2; i >= 0; i--) ring.push([i, g.nz - 1]); for (let j = g.nz - 2; j >= 0; j--) ring.push([0, j]);
    ring.forEach(([i, j], k) => { const y = H[j * g.nx + i], n = nm(i, j); for (const d of [0, 22]) { P.push(g.x0 + i * g.cell, y - d, g.z0 + j * g.cell); N.push(...n); D.push(300); } if (k) { const b = k * 2; I.push(b - 2, b - 1, b, b, b - 1, b + 1, b - 2, b, b - 1, b, b + 1, b - 1); } }); mk(P, N, D, I); }
  const near = ctx.low ? 110 : 190;
  return { update(cx, cz, far) { for (const c of chunks) { const d = Math.hypot(c.x - cx, c.z - cz) - c.r; c.m.visible = d < far; if (c.g1) { c.m.geometry = d < near ? c.g0 : c.g1; c.m.receiveShadow = d < 80; c.m.renderOrder = 5 + Math.max(0, d) * 0.002; } else c.m.renderOrder = 20; } } };
}
