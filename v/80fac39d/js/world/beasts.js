// Звери: журавли над трассой, карпы-кои и кит в облаках у мостов, кои вокруг дерева-великана, лисы, тануки, коты и обезьянки на перилах.
import * as THREE from 'three';
import { Geo, PRIM, M4, rng, OUT } from './util.js';

const F = (a, s) => new THREE.Float32BufferAttribute(a, s), PI = Math.PI;
// тело из колец вдоль Z (нос в −Z): [z, ширина, высота, сдвиг вверх]; col(угол 0 снизу…1 сверху, доля длины, бок) — цвет
class Loft { constructor() { this.p = []; this.c = []; this.i = []; this.q = new THREE.Color(); }
  v(x, y, z, c) { this.q.set(c); this.p.push(x, y, z); this.c.push(this.q.r, this.q.g, this.q.b); return this.p.length / 3 - 1; }
  body(R, n, col) { const b = this.p.length / 3; R.forEach(([z, w, h, y = 0, x = 0], k) => { for (let j = 0; j < n; j++) { const a = j / n * PI * 2; this.v(x + Math.sin(a) * w, y - Math.cos(a) * h, z, col((1 - Math.cos(a)) / 2, k / (R.length - 1), Math.sin(a))); } }); for (let k = 0; k + 1 < R.length; k++) for (let j = 0; j < n; j++) { const a = b + k * n + j, e = b + k * n + (j + 1) % n; this.i.push(a, e, a + n, e, e + n, a + n); } return this; }
  tri(a, b, c, k1, k2 = k1, k3 = k2) { const q = this.v(...a, k1); this.v(...b, k2); this.v(...c, k3); this.i.push(q, q + 1, q + 2); return this; }
  add(g) { const P = g.attributes.position, C = g.attributes.color, b = this.p.length / 3; for (let k = 0; k < P.count; k++) { this.p.push(P.getX(k), P.getY(k), P.getZ(k)); this.c.push(C.getX(k), C.getY(k), C.getZ(k)); } for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); return this; }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', F(this.p, 3)); g.setAttribute('color', F(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; } }

function koi(patch) { const L = new Loft(), W = '#fff6ea', P = ['#ff3d12', '#ff9d0a', '#ff3d12'][patch % 3], spot = (u, s) => patch === 1 ? true : Math.sin(u * 13 + s * 0.9 + 0.6 + patch * 2) > -0.15, K = '#1d1b2b';
  L.body([[-1.5, .02, .02], [-1.42, .16, .13], [-1.2, .27, .25], [-.85, .34, .35], [-.4, .35, .39], [.1, .29, .33], [.6, .19, .23], [1.0, .09, .15], [1.15, .05, .13]], 10, (h, u, s) => h > (patch === 1 ? .3 : .42) && spot(u, s) ? (patch === 2 && h > .8 && u > .3 && u < .7 ? K : P) : W);
  L.tri([0, 0, 1.05], [0, .62, 1.95], [0, .1, 1.5], W, P, W).tri([0, 0, 1.05], [0, .1, 1.5], [0, -.5, 1.85], W, W, P); L.tri([0, .33, -.55], [0, .72, -.05], [0, .27, .35], P, W, W);
  for (const s of [-1, 1]) { L.tri([s * .3, -.1, -.85], [s * .95, -.3, -.25], [s * .3, -.14, -.45], W, P, W); L.tri([s * .2, -.18, .15], [s * .55, -.36, .55], [s * .16, -.18, .4], W, W, W); L.body([[-1.24, .001, .001, .1, s * .22], [-1.2, .05, .05, .1, s * .23], [-1.14, .001, .001, .1, s * .22]], 5, () => '#14121e'); L.tri([s * .1, -.05, -1.47], [s * .34, -.2, -1.62], [s * .12, -.08, -1.42], '#ffcf8a'); }
  return L.build(); }

function whale() { const L = new Loft(), top = '#3f63b8', mid = '#3458a8', bel = '#f1f4ff', gr = '#c3cfee';
  L.body([[-9.2, .1, .1, -.2], [-9, 1.0, .7, -.2], [-8, 1.75, 1.35, -.1], [-6.2, 2.25, 1.95, 0], [-4, 2.45, 2.2, .1], [-1.5, 2.35, 2.15, .15], [1, 1.95, 1.8, .2], [3.5, 1.35, 1.3, .3], [5.8, .75, .8, .4], [7.6, .34, .45, .5], [8.6, .16, .25, .55]], 20, (h, u, s) => h < .36 && u < .62 ? (Math.floor(Math.abs(s) * 9 + 20) % 2 ? bel : gr) : h < .5 ? mid : top);
  for (const s of [-1, 1]) { L.tri([s * 2.1, -.9, -5.2], [s * 6.2, -2.4, -2.2], [s * 2, -.9, -3.2], top, bel, mid); L.tri([s * .05, .55, 8.1], [s * 3.4, .9, 9.9], [s * .1, .55, 9.3], top, '#6f92dd', top); L.body([[-7.1, .001, .001, .1, s * 2.03], [-6.95, .16, .17, .1, s * 2.08], [-6.8, .001, .001, .1, s * 2.05]], 6, () => '#10132a'); }
  L.tri([0, 1.9, 1.8], [0, 2.75, 3.4], [0, 1.6, 3.7], top); 
  // светлые звёздочки на спине
  const r = rng(5); for (let k = 0; k < 46; k++) { const z = -8 + r() * 13, a = (r() - .5) * 2.3, u = Math.max(.2, 1 - Math.abs(z + 3.4) / 11), x = Math.sin(a) * 2.42 * u, y = .15 + Math.cos(a) * 2.22 * u, q = .05 + r() * .09; L.tri([x - q, y + .05, z], [x, y + .05, z - q * 1.7], [x + q, y + .05, z], '#ffffff').tri([x - q, y + .05, z], [x, y + .05, z + q * 1.7], [x + q, y + .05, z], '#ffffff'); }
  return L.build(); }

function crane() { const L = new Loft(), W = '#ffffff', B = '#1c1a28';
  L.body([[-1.75, .015, .015, .16], [-1.45, .045, .045, .17], [-1.35, .085, .085, .18], [-1.18, .06, .06, .15], [-.75, .06, .06, .06], [-.45, .14, .14, 0], [0, .2, .2, 0], [.45, .1, .1, .02], [.75, .02, .03, .03]], 8, (h, u) => u < .13 ? '#d8b45a' : u < .3 ? (h > .6 ? '#e8283c' : W) : u < .52 ? B : u > .9 ? B : W);
  for (const s of [-1, 1]) { const a = [s * .12, .08, -.35], b = [s * .12, .08, .3], c = [s * 1.0, .1, -.5], d = [s * 1.0, .1, .18], e = [s * 2.0, .08, -.1], f = [s * .5, .08, .42]; L.tri(a, c, b, W).tri(c, d, b, W).tri(c, e, d, W, B, B).tri(b, d, f, W, B, B); L.tri([s * .05, -.03, .55], [s * .05, -.05, 1.5], [s * .08, -.03, .55], B); }
  return L.build(); }

// сидящие зверята: из шаров и конусов
function sitter(kind) { const G = new Geo(), S = PRIM.sph, C = PRIM.cone, b = (x, y, z, r, h, d, c) => G.add(S, M4(x, y, z, r, h, d), c), K = { fox: ['#f08a34', '#fff3e2', '#3a2420'], snow: ['#f4f7ff', '#ffffff', '#6a7390'], cat: ['#2c2938', '#f6f2ea', '#2c2938'], tanuki: ['#8a6a4e', '#e8d4b4', '#3a2c28'], ape: ['#b9a48e', '#d8c8b4', '#8f7c6a'] }[kind], [A, W, D] = K;
  b(0, .27, .08, .2, .28, .22, A); b(0, .24, -.07, .13, .2, .12, W); for (const s of [-1, 1]) { b(s * .1, .1, -.16, .055, .12, .06, D); b(s * .15, .09, .1, .1, .1, .14, A); }
  b(0, .63, -.06, .19, .17, .18, A);
  if (kind === 'ape') { b(0, .61, -.19, .13, .12, .08, '#f0786a'); for (const s of [-1, 1]) { b(s * .19, .63, -.04, .05, .06, .04, '#f0786a'); b(s * .05, .65, -.265, .022, .028, .015, '#1a1420'); } b(0, .78, -.02, .12, .05, .12, '#f4f7ff'); }
  else { b(0, .57, -.21, .085, .065, .1, W); b(0, .59, -.305, .028, .024, .024, '#1a1420'); for (const s of [-1, 1]) { G.add(C, M4(s * .115, .82, -.03, .07, kind === 'tanuki' ? .11 : .2, .045, 0, 0, -s * .16), A); G.add(C, M4(s * .115, .81, -.055, .04, kind === 'tanuki' ? .06 : .12, .03, 0, 0, -s * .16), kind === 'cat' ? '#f0a0b0' : D); if (kind === 'tanuki') b(s * .085, .65, -.17, .075, .055, .05, D); b(s * .075, .66, -.215, .026, .034, .02, kind === 'cat' ? '#ffd23f' : kind === 'tanuki' ? '#fff6d8' : '#1a1420'); } }
  if (kind === 'fox' || kind === 'snow') { b(.17, .25, .3, .12, .12, .25, A); b(.24, .32, .5, .085, .09, .12, W); } else if (kind === 'tanuki') { b(.12, .2, .32, .11, .11, .2, A); b(.16, .22, .46, .08, .08, .08, D); } else if (kind === 'cat') { G.add(PRIM.cyl, M4(.14, -.12, .24, .035, .5, .035, .12), A); b(.14, -.38, .27, .045, .06, .045, W); G.add(new THREE.TorusGeometry(.13, .022, 5, 12), M4(0, .48, -.04, 1, 1, 1, PI / 2), '#e8283c'); b(0, .45, -.17, .035, .035, .035, '#ffd23f'); }
  return G.build(); }

const FLEX = {
  koi: 'float k=smoothstep(-1.2,1.6,p.z);p.x+=sin(T*4.2-p.z*1.9)*(.05+.34*k*k);', whale: 'float k=smoothstep(-9.,9.,p.z);p.y+=sin(T*.9-p.z*.22)*(.15+1.5*k*k);float w=smoothstep(2.3,6.,abs(p.x))*step(p.z,0.);p.y+=w*sin(T*.9+1.)*1.3;',
  crane: 'float g=.45+.55*smoothstep(-.5,.4,sin(T*.45)),w=abs(p.x),b=sin(T*3.6)*g;p.y+=w*b*.55+max(0.,w-1.)*sin(T*3.6-.9)*g*.6;p.x*=1.-abs(b)*.14;p.y-=b*.12;', sit: 'p.y*=1.+.03*sin(T*2.2);float hd=smoothstep(.45,.6,p.y);float a=sin(T*.5)*.55*hd;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;' };

export function buildBeasts(ctx, group, track, A) {
  const P = track.pts, n = track.n, low = ctx.low, R = rng(track.seed + 77), sets = [], tmp = new THREE.Matrix4(), O = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), E = new THREE.Vector3(), H = track.helix;
  const mk = (name, geo, list, flex, glow = 0.12) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, ctx.shader(`attribute vec3 color;attribute float aT;uniform float uTime;varying vec3 vC,vN,vWP;void main(){vec3 p=position;float T=uTime+aT*37.;{${FLEX[flex]}}vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vWP=w.xyz;vN=mat3(instanceMatrix)*normal;vC=color;gl_Position=projectionMatrix*viewMatrix*w;}`, `varying vec3 vC,vN,vWP;void main(){vec3 N=normalize(vN),V=normalize(uCam-vWP);if(!gl_FrontFacing)N=-N;float l=smoothstep(-.08,.12,dot(N,normalize(uSunDir+vec3(0.,.45,0.))));vec3 sh=mix(uShade,uSky2,.45)*.85+.08,li=mix(vec3(1.),uSunCol,.45)*1.08;vec3 c=vC*mix(sh,li,l*(1.-uNightK*.6));c+=vC*uNightK*${glow.toFixed(2)};float r=pow(1.-max(0.,dot(N,V)),3.);c+=uRim*r*.22;c+=lampSum(vWP,N)*vC*.5;gl_FragColor=vec4(applyFog(c,vWP),1.);${OUT}}`, { side: THREE.DoubleSide }), list.length);
    geo.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(list.map(() => R())), 1)); im.name = name; im.frustumCulled = false; im.renderOrder = 4.8; im.castShadow = im.receiveShadow = false; group.add(im); const s = { im, list }; sets.push(s); return s; };

  // путь вдоль моста: сглаженная ось дороги, сдвиг вбок и по высоте
  const runs = []; for (let i = 0; i < n; i++) if (P[i].br === 1 && P[i - 1]?.br !== 1) { let j = i; while (P[j + 1]?.br === 1) j++; if (j - i > 60) runs.push([i, j]); }
  const way = (a, b, lat, up, W = 26) => { const o = []; for (let i = a - 24; i <= b + 24; i += 4) { let x = 0, y = 0, z = 0, c = 0; for (let k = -W; k <= W; k += 4) { const p = P[Math.max(0, Math.min(n - 1, i + k))]; x += p.x; y += p.y; z += p.z; c++; } o.push([x / c, y / c, z / c]); } return o.map((q, k) => { const u = o[Math.max(0, k - 1)], v = o[Math.min(o.length - 1, k + 1)], dx = v[0] - u[0], dz = v[2] - u[2], l = Math.hypot(dx, dz) || 1; return new THREE.Vector3(q[0] - dz / l * lat, q[1] + up, q[2] + dx / l * lat); }); };
  // не задевает ни дорогу, ни склон
  const free = (w, r) => { let m = 1e9; for (const v of w) { m = Math.min(m, v.y - A.ht(v.x, v.z) - r); for (let i = 0; i < n; i += 4) { const p = P[i], d = Math.hypot(p.x - v.x, p.z - v.z) - p.hw - 2, e = Math.abs(p.y + 1 - v.y); if (d < r) m = Math.min(m, e - r - 2.5); } } return m; };
  const pick = (a, b, L, r) => { let best = null, bm = -1e9; for (const [l, u] of L) { const w = way(a, b, l, u), m = free(w, r); if (m > 0) return w; if (m > bm) { bm = m; best = w; } } return bm > -1 ? best : null; };
  const kois = [[], [], []], whales = [], cranes = [], sit = { fox: [], snow: [], cat: [], tanuki: [], ape: [] };
  for (const [a, b] of runs) {
    { const w = pick(a, b, [[34, 5], [-34, 5], [44, 6], [-44, 6], [30, 15], [-30, 15], [0, 19], [0, 24]], 5); if (w) whales.push({ w, s: 1.15, v: 6.5, o: R(), roll: 0.12 }); }
    for (const [l, u] of [[17, 3], [-17, 4], [8, 10], [-22, 7]]) { const w = pick(a, b, [[l, u], [l * 1.3, u + 5], [l * 0.4, 11]], 2); if (!w) continue; const c = low ? 2 : 4, o = R(); for (let q = 0; q < c; q++) kois[(R() * 3) | 0].push({ w, s: 1.15 + R() * 0.8, v: 7 + R() * 0.6, o: o + q * 0.022 + R() * 0.01, ox: (R() - 0.5) * 6, oy: (R() - 0.5) * 3, roll: 0.2 }); }
    // зверята на перилах
    const kind = track.biome === 'snow' ? ['ape', 'snow', 'cat', 'ape'] : track.biome === 'autumn' ? ['tanuki', 'fox', 'cat', 'tanuki'] : ['fox', 'cat', 'fox', 'tanuki']; let c = 0; for (let i = a + 9; i < b - 6; i += 12) { if (P[i].be < 0.5) continue; const sd = R() < 0.5 ? -1 : 1, k = kind[c++ % 4], m = R() < 0.4 ? 2 : 1; for (let q = 0; q < m; q++) { const p = P[i + (q ? 1 : 0)], l = sd * (p.hw + 1.78); sit[k].push({ at: [p.x + p.rx * l, p.y + 1.13, p.z + p.rz * l], yaw: -p.th + sd * PI / 2 * (0.75 + R() * 0.3), s: 1.25 + R() * 0.3 - q * 0.35 }); } }
  }
  // кои поднимаются вокруг дерева-великана
  if (H) for (let k = 0; k < (low ? 5 : 12); k++) kois[k % 3].push({ ring: [H.x, H.low - 4, H.z, Math.max(10, H.r - 20) + R() * 5, H.top - H.low + 22], s: 1.3 + R() * 0.9, v: 0.17, o: Math.floor(k / 3) / 4 + (k % 3) * 0.018, a: Math.floor(k / 3) * 2.1 + (k % 3) * 0.32, roll: 0.3 });
  // журавли: клином, широкими кругами над трассой
  if (!track.ceil) for (let f = 0, m = low ? 2 : 4; f < m; f++) { const p = P[Math.min(n - 1, Math.floor((f + 0.5) / m * n))], r = 42 + R() * 25, d = f % 2 ? 1 : -1; let top = p.y; for (let k = 0; k < 24; k++) { const a = k / 24 * PI * 2; for (const e of [r - 8, r + 8]) top = Math.max(top, A.ht(p.x + Math.sin(a) * e, p.z + Math.cos(a) * e) + 6); } for (let q = 0; q < 7; q++) { const g = Math.ceil(q / 2); cranes.push({ circ: [p.x, Math.max(p.y + 17, Math.min(top + 8, p.y + 46)), p.z, r + (q % 2 ? 1 : -1) * g * 2.6, d], back: g * 2.9, s: 1.25, v: 7.5, o: f * 1.7, roll: 0.25 }); } }
  const C = [koi(0), koi(1), koi(2)], all = [...kois.map((l, k) => mk('koi' + k, C[k], l, 'koi', 0.4)), mk('whale', whale(), whales, 'whale', 0.3), mk('crane', crane(), cranes, 'crane', 0.25)].filter(Boolean);
  for (const k in sit) { const s = mk(k, sitter(k), sit[k], 'sit', 0.18); if (s) { sit[k].forEach((q, i) => s.im.setMatrixAt(i, M4(...q.at, q.s, q.s, q.s, 0, q.yaw))); s.fix = true; s.im.instanceMatrix.needsUpdate = true; } }

  const place = (im, k, s, roll) => { D.normalize(); E.crossVectors(D, Y).normalize(); const U = _u.crossVectors(E, D); if (roll) { U.multiplyScalar(Math.cos(roll)).addScaledVector(E, Math.sin(roll)); E.crossVectors(D, U); } tmp.makeBasis(_x.copy(E).multiplyScalar(s), _y.copy(U).multiplyScalar(s), _z.copy(D).multiplyScalar(-s)); tmp.setPosition(O); im.setMatrixAt(k, tmp); };
  const _u = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), N1 = new THREE.Vector3();
  return { sets, whales, runs, update(cx, cz, far) { const t = ctx.U.uTime.value; for (const S of all) { let near = false; S.list.forEach((q, k) => { let s = q.s;
    if (q.circ) { const [x, y, z, r, d] = q.circ, a = d * (t * q.v / r + q.o) - d * q.back / r; O.set(x + Math.sin(a) * r, y + Math.sin(t * 0.3 + q.o * 5) * 2.5, z + Math.cos(a) * r); D.set(Math.cos(a) * d, 0.12 * Math.cos(t * 0.3 + q.o * 5), -Math.sin(a) * d); place(S.im, k, s, d * q.roll); }
    else if (q.ring) { const [x, y, z, r, h] = q.ring, f = (t * 0.022 + q.o) % 1, a = q.a + t * q.v + f * 1.5, R2 = r + Math.sin(t * 0.7 + q.o * 40) * 1.2; O.set(x + Math.sin(a) * R2, y + f * h, z + Math.cos(a) * R2); D.set(Math.cos(a), 0.16, -Math.sin(a)); s *= Math.min(1, f * 14, (1 - f) * 14); place(S.im, k, Math.max(0.001, s), -q.roll); }
    else { const w = q.w, L = w.length - 1, f = (t * q.v / (L * 8) + q.o) % 1, u = f * L, i = Math.min(L - 1, u | 0), e = u - i, A1 = w[i], B1 = w[i + 1], C1 = w[Math.min(L, i + 2)], Z = w[Math.max(0, i - 1)]; O.copy(A1).lerp(B1, e); D.subVectors(B1, Z).multiplyScalar(1 - e).addScaledVector(N1.subVectors(C1, A1), e); if (q.ox) { const l = Math.hypot(D.x, D.z) || 1; O.x -= D.z / l * q.ox; O.z += D.x / l * q.ox; O.y += q.oy; } const wave = Math.sin(t * 0.5 + q.o * 30); O.y += wave * 0.8; D.normalize(); D.y += Math.cos(t * 0.5 + q.o * 30) * 0.08; s *= Math.min(1, f * 12, (1 - f) * 12); place(S.im, k, Math.max(0.001, s), wave * q.roll); }
    if (!near && Math.abs(O.x - cx) < far && Math.abs(O.z - cz) < far) near = true; }); S.im.visible = near; S.im.instanceMatrix.needsUpdate = true; } } };
}
