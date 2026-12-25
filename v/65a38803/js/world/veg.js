// Растительность: кроны из карточек-сгустков, повёрнутых к камере, с нормалями от шара; трава; валуны.
import { moundY } from './tunnel.js';
import * as THREE from 'three';
import { rng, clamp, sstep, lerp, M4, shared, roadIndex } from './util.js';
import { noise2 } from '../track.js';
import { GROUND } from './terrain.js';

const F = (a, s) => new THREE.Float32BufferAttribute(a, s);
// атлас сгустков 2x2: 0 цветы, 1 листва, 2 хвоя, 3 клён. R — яркость листа, A — форма
function leafAtlas(low) {
  const C = low ? 256 : 512, cv = document.createElement('canvas'); cv.width = cv.height = C * 2; const x = cv.getContext('2d'), r = rng(3);
  const cell = (k, n, draw) => { const ox = (k % 2) * C, oy = (k >> 1) * C; for (let i = 0; i < n; i++) { const t = i / n, a = r() * 6.283, d = Math.sqrt(r()) * (0.44 - 0.10 * t) * C * (0.78 + 0.22 * Math.sin(a * 5 + k)); const v = (120 + 135 * (t * 0.65 + r() * 0.35)) | 0; x.save(); x.translate(ox + C / 2 + Math.cos(a) * d, oy + C / 2 + Math.sin(a) * d * 0.9); x.rotate(a + (r() - 0.5) * 1.6); x.fillStyle = x.strokeStyle = `rgb(${v},${v},${v})`; draw(C / 512, v); x.restore(); } };
  const blob = (w, h) => { x.beginPath(); x.ellipse(0, 0, w, h, 0, 0, 6.3); x.fill(); };
  cell(0, 260, (s) => { for (let k = 0; k < 5; k++) { x.rotate(1.2566); x.beginPath(); x.ellipse(11 * s, 0, 10 * s, 7.5 * s, 0, 0, 6.3); x.fill(); } });
  cell(1, 300, (s) => { x.beginPath(); x.moveTo(-20 * s, 0); x.quadraticCurveTo(0, -15 * s, 22 * s, 0); x.quadraticCurveTo(0, 15 * s, -20 * s, 0); x.fill(); });
  cell(2, 210, (s) => { x.lineWidth = 4 * s; for (let k = -4; k <= 4; k++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(k * 0.24) * 40 * s, Math.sin(k * 0.24) * 40 * s); x.stroke(); } blob(12 * s, 7 * s); });
  cell(3, 230, (s) => { for (let k = -2; k <= 2; k++) { x.save(); x.rotate(k * 0.62); x.beginPath(); x.moveTo(-3 * s, -6 * s); x.lineTo((30 - Math.abs(k) * 5) * s, 0); x.lineTo(-3 * s, 6 * s); x.fill(); x.restore(); } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
function grassAtlas() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'), r = rng(8);
  for (let c = 0; c < 4; c++) for (let i = 0; i < 46; i++) { const v = 95 + (i / 46) * 160 | 0, X = c * 128 + 64 + (r() - 0.5) * 74, h = 45 + r() * 72 * (c === 2 ? 1.1 : 0.9), b = (r() - 0.5) * 44, w = 3 + r() * 3; x.fillStyle = `rgb(${v},0,0)`; x.beginPath(); x.moveTo(X - w, 128); x.quadraticCurveTo(X + b * 0.2, 128 - h * 0.6, clamp(X + b, c * 128 + 4, c * 128 + 124), 128 - h); x.quadraticCurveTo(X + b * 0.3 + w, 128 - h * 0.5, X + w, 128); x.fill(); }
  for (let c = 1; c < 2; c += 2) for (let i = 0; i < 6; i++) { const X = c * 128 + 20 + r() * 88, Y = 14 + r() * 56; x.fillStyle = 'rgb(255,255,0)'; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(X + Math.cos(k * 1.257) * 3.4, Y + Math.sin(k * 1.257) * 3.4, 3, 3, 0, 0, 6.3); x.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}

class Tree {
  constructor(seed, l) { this.far = l === 3; this.p = []; this.n = []; this.k = []; this.u = []; this.a = []; this.i = []; this.r = rng(seed); }
  branch(a, b, r0, r1, s = 6) { if (this.far) return this; const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), t = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = new THREE.Vector3().crossVectors(d, t).normalize(), v = new THREE.Vector3().crossVectors(d, u); const o = this.p.length / 3;
    for (let k = 0; k <= s; k++) { const q = k / s * 6.28318, c = Math.cos(q), e = Math.sin(q), nx = u.x * c + v.x * e, ny = u.y * c + v.y * e, nz = u.z * c + v.z * e; for (const [w, R] of [[a, r0], [b, r1]]) { this.p.push(w[0] + nx * R, w[1] + ny * R, w[2] + nz * R); this.n.push(nx, ny, nz); this.k.push(0, 0); this.u.push(k / s, w[1]); this.a.push(-1, 0); } if (k) { const g = o + k * 2; this.i.push(g - 2, g, g - 1, g - 1, g, g + 1); } } return this; }
  // сгусток: n карточек на эллипсоиде
  puff(cx, cy, cz, rx, ry, rz, n, size, cell, cc) { const r = this.r, ph = r() * 6.28;
    for (let k = 0; k < n; k++) { let y = n === 1 ? 0.2 : 1 - (k + 0.5) / n * 1.72; const q = Math.sqrt(Math.max(0, 1 - y * y)), a = ph + k * 2.39996, X = n === 1 ? 0 : Math.cos(a) * q, Z = n === 1 ? 0 : Math.sin(a) * q; const e = n === 1 ? 0 : 0.78 + r() * 0.16; this.card(cx + X * rx * e, cy + y * ry * e, cz + Z * rz * e, X * 0.75 + (cx - cc[0]) / cc[3] * 0.55, y * 0.75 + (cy - cc[1]) / cc[3] * 0.55 + 0.12, Z * 0.75 + (cz - cc[2]) / cc[3] * 0.55, size * (0.85 + r() * 0.35), cell, clamp(0.5 + 0.38 * y + (cy - cc[1]) / cc[3] * 0.35)); } return this; }
  card(x, y, z, nx, ny, nz, s, cell, ao) { const r = this.r, o = this.p.length / 3, R = r() * 6.28, L = Math.hypot(nx, ny, nz) || 1, sq = cell === 2 ? 0.8 : 1; const c = Math.cos(R) * s, e = Math.sin(R) * s;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x, y, z); this.n.push(nx / L, ny / L, nz / L); this.k.push(a * c - b * e, (a * e + b * c) * sq); this.u.push(((cell % 2) + 0.5 + a * 0.496) / 2, 1 - ((cell >> 1) + 0.5 - b * 0.496) / 2); this.a.push(ao, r()); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('aCard', F(this.k, 2)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('aAO', F(this.a, 2)); g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 2; return g; }
}
// виды; lod 0 вблизи, 1 средне, 2 далеко
const SPEC = {
  sakura(l) { const t = new Tree(1, l), N = [18, 7, 3, 1][l], S = [0.9, 1.35, 1.95, 2.3][l], c = [0.2, 4.4, 0, 3.6]; t.branch([0, -0.6, 0], [0.25, 1.5, 0.1], 0.3, 0.21, l ? 4 : 8);
    if (l < 2) for (const b of [[-1.7, 3.9, 0.5], [1.9, 4.1, -0.7], [0.4, 4.9, 1.4], [0.1, 4.6, -1.7]]) { const m = [b[0] * 0.45 + 0.25, 2.7, b[2] * 0.45]; t.branch([0.25, 1.4, 0.1], m, 0.18, 0.12, l ? 3 : 6); if (!l) t.branch(m, b, 0.12, 0.05, 5); }
    const P = [[0.2, 5.6, 0, 1.9, 1.25, 1.9], [-2.1, 4.6, 0.6, 1.7, 1.1, 1.6], [2.2, 4.7, -0.8, 1.75, 1.15, 1.6], [0.6, 4.6, 2.0, 1.6, 1.05, 1.5], [-0.3, 4.7, -2.1, 1.6, 1.05, 1.5], [-3.2, 3.7, -0.4, 1.1, 0.75, 1.1], [3.3, 3.7, 0.6, 1.15, 0.75, 1.1]]; for (const p of P) t.puff(...p, N, S, 0, c); return t.build(); },
  leaf(l) { const t = new Tree(2, l), N = [16, 6, 3, 1][l], S = [1.0, 1.5, 2.1, 2.5][l], c = [0, 4.8, 0, 3.4]; t.branch([0, -0.6, 0], [0.1, 3.2, 0], 0.27, 0.15, l ? 4 : 7); if (!l) { t.branch([0.05, 2.2, 0], [-1.4, 4.0, 0.4], 0.12, 0.05, 5); t.branch([0.05, 2.5, 0], [1.4, 4.4, -0.5], 0.12, 0.05, 5); }
    for (const p of [[0, 6.4, 0, 1.7, 1.4, 1.7], [-1.5, 5.0, 0.5, 1.7, 1.35, 1.6], [1.6, 5.1, -0.5, 1.7, 1.3, 1.6], [0.3, 4.5, 1.6, 1.6, 1.2, 1.5], [-0.2, 4.6, -1.7, 1.6, 1.2, 1.5]]) t.puff(...p, N, S, 1, c); return t.build(); },
  maple(l) { const t = new Tree(3, l), N = [18, 7, 3, 1][l], S = [0.94, 1.4, 1.95, 2.3][l], c = [0, 4.0, 0, 3.5]; t.branch([0, -0.6, 0], [-0.15, 1.8, 0.1], 0.25, 0.17, l ? 4 : 7); if (l < 2) for (const b of [[-1.6, 3.6, 0.4], [1.6, 3.9, -0.5], [0.2, 4.4, 1.1]]) t.branch([-0.15, 1.7, 0.1], b, 0.14, 0.05, l ? 3 : 5);
    for (const p of [[0, 5.3, 0, 1.9, 1.05, 1.9], [-1.9, 4.2, 0.5, 1.7, 0.85, 1.6], [1.9, 4.4, -0.6, 1.7, 0.9, 1.6], [0.4, 3.8, 1.9, 1.6, 0.8, 1.5], [-0.3, 4.0, -1.9, 1.6, 0.85, 1.5], [-2.7, 3.2, -0.6, 1.1, 0.6, 1.1], [2.8, 3.3, 0.4, 1.1, 0.6, 1.1]]) t.puff(...p, N, S, 3, c); return t.build(); },
  ginkgo(l) { const t = new Tree(4, l), N = [15, 6, 3, 1][l], S = [0.9, 1.35, 1.8, 2.1][l], c = [0, 5.6, 0, 3.8]; t.branch([0, -0.6, 0], [0, 6, 0], 0.24, 0.07, l ? 4 : 7); for (const p of [[0, 8.6, 0, 0.9, 1.1, 0.9], [0.2, 7.2, 0.1, 1.35, 1.1, 1.3], [-0.6, 5.9, 0.4, 1.45, 1.1, 1.4], [0.8, 5.7, -0.4, 1.45, 1.1, 1.4], [0, 4.4, 0.8, 1.55, 1.0, 1.4], [0, 4.3, -0.8, 1.5, 1.0, 1.4], [0, 3.3, 0, 1.4, 0.8, 1.4]]) t.puff(...p, N, S, 1, c); return t.build(); },
  pine(l) { const t = new Tree(5, l), N = [15, 6, 3, 1][l], S = [0.8, 1.2, 1.65, 1.9][l], c = [0.3, 5.6, 0, 3.8], a = [0.5, 2.4, 0.1], b = [0.1, 4.8, -0.1], d = [0.7, 7.4, 0]; t.branch([0, -0.6, 0], a, 0.28, 0.2, l ? 4 : 7).branch(a, b, 0.2, 0.14, l ? 4 : 7).branch(b, d, 0.14, 0.06, l ? 3 : 6); if (!l) { t.branch(a, [2.3, 3.8, 0.6], 0.1, 0.05, 4); t.branch(b, [-1.8, 5.2, -0.5], 0.1, 0.05, 4); t.branch(b, [1.9, 6.0, -0.6], 0.09, 0.04, 4); }
    for (const p of [[0.7, 7.8, 0, 1.6, 0.62, 1.5], [2.1, 6.3, -0.6, 1.4, 0.5, 1.3], [-1.7, 5.5, -0.5, 1.6, 0.52, 1.4], [2.5, 4.1, 0.6, 1.4, 0.46, 1.2], [-0.2, 6.7, 1.1, 1.2, 0.5, 1.2]]) t.puff(...p, N, S, 2, c); return t.build(); },
  cedar(l) { const t = new Tree(6, l), T = [11, 7, 4, 3][l], S = [0.86, 1.25, 1.9, 2.5][l]; t.branch([0, -0.6, 0], [0, l ? 4 : 8, 0], 0.24, 0.05, l ? 4 : 6); for (let k = 0; k < T; k++) { const u = k / (T - 1), y = lerp(1.7, 9.6, u), R = lerp(1.9, 0.12, u ** 0.85), n = l === 3 ? 1 : l === 2 ? [4, 3, 2, 1][k] : Math.max(1, Math.round(lerp(l ? 8 : 15, 2, u))); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 1.3 + t.r() * 0.3, e = 0.75 + t.r() * 0.3; t.card(Math.cos(a) * R * e, y - R * 0.18 * e + (t.r() - 0.5) * 0.5, Math.sin(a) * R * e, Math.cos(a), 0.42, Math.sin(a), S * lerp(1.1, 0.42, u), 2, clamp(0.42 + 0.25 * u + (e - 0.75) * 0.6)); } } return t.build(); },
  bush(l) { const t = new Tree(7, l), N = [9, 4, 2, 1][l], S = [0.44, 0.65, 0.85, 1][l], c = [0, 0.4, 0, 1.3]; for (const p of [[0, 0.5, 0, 0.8, 0.6, 0.8], [0.8, 0.35, 0.3, 0.6, 0.45, 0.6], [-0.7, 0.35, -0.2, 0.6, 0.42, 0.6]]) t.puff(...p, N, S, 1, c); return t.build(); },
};
// [вид, вес, палитра, мин.масштаб, макс.масштаб]
const NEAR = {
  sakura: [['sakura', 0.62, ['#ffc0d6', '#ffd2e2', '#ffafcb', '#ffe2ec', '#fdb8d2'], 0.85, 1.25], ['pine', 0.16, ['#3f7a4a', '#4b8a4c'], 0.9, 1.3], ['leaf', 0.22, ['#6fa83f', '#86bb48', '#5a9a45'], 0.8, 1.2]],
  autumn: [['maple', 0.58, ['#e2401f', '#f0641f', '#d92f2a', '#f58a25', '#c92a35'], 0.9, 1.35], ['ginkgo', 0.24, ['#ffc928', '#f7b51d', '#ffd84a'], 0.85, 1.2], ['pine', 0.18, ['#4b7a44', '#5b8442'], 0.9, 1.3]],
  snow: [['cedar', 0.8, ['#3d6e62', '#47796a', '#35645f'], 0.8, 1.35], ['pine', 0.2, ['#4a7a62', '#3f6e5c'], 0.9, 1.2]],
};
const FARV = {
  sakura: [['leaf', ['#5c9440', '#79ac46', '#4c8544'], 1.1, 1.7], ['cedar', ['#2f6b46', '#3b7a4a'], 1, 1.6], ['sakura', ['#ffb3cf', '#ffc9dc', '#f79dc0'], 1.2, 1.7]],
  autumn: [['maple', ['#cf4a24', '#e07a2a', '#c23a2c', '#d99a34'], 1.2, 1.9], ['cedar', ['#47703f', '#57793f'], 1, 1.6], ['ginkgo', ['#eebb30', '#e0a02a'], 1.1, 1.6]],
  snow: [['cedar', ['#3b6a62', '#45766c', '#33605c'], 1, 1.8], ['cedar', ['#4d7d78', '#3b6a62'], 0.8, 1.3], ['pine', ['#46765f'], 1, 1.4]],
};

// Рассыпь: все растения вида лежат в массивах, отсортированных по клеткам; в кадр копируются только видимые, по уровням детализации.
class Scatter {
  constructor() { this.a = []; this.n = 0; }
  put(x, y, z, sx, sy, sz, yaw, r, g, b, lm) { this.a.push(x, y, z, sx, sy, sz, yaw, r, g, b, lm); this.n++; }
  finish(cell, lods, mats, group, opt) {
    const n = this.n, a = this.a, key = new Float64Array(n), ord = new Uint32Array(n); for (let k = 0; k < n; k++) { key[k] = Math.floor(a[k * 11] / cell) * 100003 + Math.floor(a[k * 11 + 2] / cell); ord[k] = k; } ord.sort((p, q) => key[p] - key[q]);
    const M = this.M = new Float32Array(n * 16), C = this.C = new Float32Array(n * 3), L = this.L = new Float32Array(n); this.bins = []; let bin = null, last = NaN;
    for (let k = 0; k < n; k++) { const q = ord[k], o = q * 11, x = a[o], y = a[o + 1], z = a[o + 2], c = Math.cos(a[o + 6]), s = Math.sin(a[o + 6]), e = k * 16; M[e] = c * a[o + 3]; M[e + 2] = -s * a[o + 3]; M[e + 5] = a[o + 4]; M[e + 8] = s * a[o + 5]; M[e + 10] = c * a[o + 5]; M[e + 12] = x; M[e + 13] = y; M[e + 14] = z; M[e + 15] = 1; C[k * 3] = a[o + 7]; C[k * 3 + 1] = a[o + 8]; C[k * 3 + 2] = a[o + 9]; L[k] = a[o + 10]; if (key[q] !== last) { last = key[q]; bin = { i0: k, i1: k, x: (Math.floor(x / cell) + 0.5) * cell, z: (Math.floor(z / cell) + 0.5) * cell }; this.bins.push(bin); } bin.i1 = k + 1; }
    this.a = null; this.r = cell * 0.71 + 5; this.near = opt.near || 0; this.cap = lods.map((_, l) => Math.min(n, opt.caps[l])); this.cnt = new Int32Array(lods.length);
    this.im = lods.map((g0, l) => { if (!g0) return null; const g = new THREE.BufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const c = this.cap[l], im = new THREE.InstancedMesh(g, mats, c); const at = new THREE.InstancedBufferAttribute(new Float32Array(c), 1); g.setAttribute('aLm', at); im.lm = at; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c * 3), 3); for (const t of [im.instanceMatrix, im.instanceColor, at]) t.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.matrixAutoUpdate = false; im.renderOrder = opt.order[l]; im.castShadow = !!opt.shadow && l === opt.shadowLod; im.receiveShadow = l === opt.shadowLod; if (opt.depth) im.customDepthMaterial = opt.depth; group.add(im); return im; });
  }
  // R — границы уровней; tx/cosHalf — сектор обзора с запасом
  fill(cx, cz, fx, fz, cosH, sinH, R) {
    const cnt = this.cnt, im = this.im, M = this.M, C = this.C, L = this.L, nl = im.length, far = R[nl - 1]; cnt.fill(0); const r = this.r;
    for (let b = 0; b < this.bins.length; b++) { const q = this.bins[b], dx = q.x - cx, dz = q.z - cz, d2 = dx * dx + dz * dz; if (d2 > (far + r) * (far + r)) continue; const d = Math.sqrt(d2);
      if (d > this.near + r) { const f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (s * cosH - f * sinH > r) continue; }
      for (let k = q.i0; k < q.i1; k++) { const e = k * 16, X = M[e + 12] - cx, Z = M[e + 14] - cz, D = X * X + Z * Z; let l = 0; while (l < nl && D > R[l] * R[l]) l++; if (l >= nl) continue; while (l < nl - 1 && (!im[l] || cnt[l] >= this.cap[l])) l++; const c = cnt[l]; if (c >= this.cap[l]) continue; cnt[l] = c + 1; const t = im[l], A = t.instanceMatrix.array, o = c * 16; for (let j = 0; j < 16; j++) A[o + j] = M[e + j]; const B = t.instanceColor.array; B[c * 3] = C[k * 3]; B[c * 3 + 1] = C[k * 3 + 1]; B[c * 3 + 2] = C[k * 3 + 2]; t.lm.array[c] = L[k]; } }
    for (let l = 0; l < nl; l++) { const t = im[l]; if (!t) continue; const c = cnt[l]; t.count = c; t.visible = c > 0; if (c) { this.up(t.instanceMatrix, c * 16); this.up(t.instanceColor, c * 3); this.up(t.lm, c); } }
  }
  up(a, n) { const u = a.updateRanges; if (u.length !== 1) { a.clearUpdateRanges(); a.addUpdateRange(0, n); } else { u[0].start = 0; u[0].count = n; } a.needsUpdate = true; }
}

export function buildVeg(ctx, group, track, A, bu, road) {
  const low = ctx.low, atlas = shared('leaf' + low, () => leafAtlas(low)), R = rng(track.seed + 100), fld = ctx.field;
  const vPars = 'attribute vec2 aCard;attribute vec2 aAO;varying vec2 vLU;varying vec3 vAO;varying vec3 vTint;';
  const vPos = `vec4 ip=vec4(transformed,1.);float isc=1.;
#ifdef USE_INSTANCING
 ip=instanceMatrix*ip;isc=length(instanceMatrix[1].xyz);
#endif
 vec4 wq=modelMatrix*ip;{float ht=max(0.,position.y)*.1;float ph=wq.x*.13+wq.z*.17;vec2 sw=vec2(sin(uTime*1.3+ph)+.5*sin(uTime*2.9+ph*2.3),cos(uTime*1.1+ph*1.3)*.6);wq.xz+=sw*uWind*.10*ht;if(aAO.x>=0.)wq.xyz+=uWind*.045*vec3(sin(uTime*3.1+aAO.y*40.),cos(uTime*2.7+aAO.y*31.),0.);}
 vec4 mvPosition=viewMatrix*wq;mvPosition.xy+=aCard*isc;mvPosition.z+=length(aCard)*isc*.25;gl_Position=projectionMatrix*mvPosition;vLU=uv;vAO=vec3(aAO,aCard.y/(length(aCard)+.001));`;
  const alpha = (cut) => `float leaf=1.;if(vAO.x>=0.){vec4 tx=texture2D(uLeaf,vLU);leaf=tx.r/max(tx.a,.05);if(tx.a<${cut})discard;}`;
  const uni = { ...bu, uLeaf: { value: atlas } };
  const mat = ctx.toon('leaf', { side: THREE.DoubleSide }, { uniforms: uni, vPars, vPos, vEnd: `
#ifdef USE_INSTANCING_COLOR
 vTint=instanceColor.rgb;
#else
 vTint=vec3(1.);
#endif
`, fPars: 'varying vec2 vLU;varying vec3 vAO;varying vec3 vTint;uniform sampler2D uLeaf;uniform vec3 uG3,uG4,uFocus;uniform float uSee;', color: `${alpha('.42')}
// «окно» к машине: крона между камерой и машиной тает точками
if(uSee>.001){vec3 ab=uFocus-uCam,pa=vWP-uCam;float tt=clamp(dot(pa,ab)/max(dot(ab,ab),.01),0.,1.);float rr=length(pa-ab*tt);float hid=max(smoothstep(3.,1.5,rr)*step(dot(pa,ab),dot(ab,ab)*1.05),smoothstep(4.5,2.5,length(pa)))*uSee*.72;if(hid>.02&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))<hid*1.02)discard;}
vec3 cr=vTint*vTint*.25+vTint*.75;float ao=vAO.x;cr*=mix(mix(uShade,vec3(1.),.5),vec3(1.),smoothstep(.22,.62,ao+(leaf-.7)*.45));cr*=.74+.34*smoothstep(.45,.95,leaf);cr=mix(cr,cr*1.22+.03,smoothstep(.72,.85,ao+(leaf-.7)*.5));cr*=.92+.16*vAO.y;
cr=mix(cr,SNOWC,uSnow*smoothstep(.40,.50,vAO.z*.42+wN.y*.30+(leaf-.7)*.5+vAO.y*.12+ao*.2)*.95);
vec3 tk=mix(vec3(.13,.085,.075),vec3(.27,.19,.16),texture2D(uNoise,vec2(vLU.x*.6,vLU.y*.13)).r);tk=mix(tk,SNOWC,uSnow*smoothstep(.35,.6,wN.x*.6+wN.y));diffuseColor.rgb=vAO.x>=0.?cr:tk;`,
    // у карточек нормаль не переворачивать на изнанке
    normal: 'normal=normalize(vNormal);', out: `if(vAO.x>=0.){vec3 V=normalize(uCam-vWP);float rim=pow(max(0.,1.-abs(dot(wN,V))),2.)*smoothstep(.35,.8,vAO.x+(leaf-.7)*.6);float bk=pow(max(dot(-V,uSunDir),0.),2.);outgoingLight+=uRim*diffuseColor.rgb*rim*(.5+1.8*bk)+uRim*diffuseColor.rgb*bk*.55*smoothstep(.55,.9,leaf);}` });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: ctx.U.uTime, uWind: ctx.U.uWind, uLeaf: uni.uLeaf }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind;' + vPars.replace('varying vec3 vTint;', '')).replace('#include <project_vertex>', vPos); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLU;varying vec3 vAO;uniform sampler2D uLeaf;').replace('#include <map_fragment>', alpha('.42')); };
  depth.customProgramCacheKey = () => 'leafDepth'; ctx.disp.push(depth);
  const kinds = {}, tree = new THREE.Color(), pal = {}; let trees = 0;
  const put = (kind, x, y, z, s, c) => { const K = kinds[kind] || (kinds[kind] = new Scatter()), h = c[(R() * c.length) | 0], q = pal[h] || (pal[h] = tree.set(h).toArray()), j = 0.92 + R() * 0.16, w = s * (0.9 + R() * 0.2); K.put(x, y, z, w, s, w, R() * 6.28, q[0] * j, q[1] * j, q[2] * j, kind === 'bush' ? fld.at(x, y + 0.8, z) : fld.at(x, y + 4, z) * 0.75); trees++; };
  const pick = (T, r) => { for (const t of T) { r -= t[1]; if (r <= 0) return t; } return T[0]; };
  const slope = (x, z) => Math.hypot(A.ht(x + 3, z) - A.ht(x - 3, z), A.ht(x, z + 3) - A.ht(x, z - 3)) / 6;
  const T = NEAR[track.biome], dens = low ? 0.55 : 1, [bx0, bx1, bz0, bz1] = track.box, pad = track.style === 'circuit' ? (x, z) => x > bx0 - 50 && x < bx1 + 50 && z > bz0 - 50 && z < bz1 + 50 : () => false; // на площадке ничего не растёт
  const roadB = roadIndex({ pts: track.pts.filter((p) => p.br) }), roof = (x, z, y) => { const r = roadB(x, z, 24); return !!r.p && r.d < r.p.hw + 6 && r.p.y > y && y > r.p.y - 17; }; // над головой мост: дереву нет места
  const under = (p, y) => p.br && y > p.low - 13; // под мостом — только то, что ниже настила
  // дерево-великан, вокруг которого вьётся спираль
  if (track.helix) { const H = track.helix, B = track.biome; if (B === 'snow') put('cedar', H.x, H.low - 20, H.z, 10.5, ['#4b8276']); else { const k = B === 'autumn' ? 'maple' : 'sakura', c = B === 'autumn' ? ['#e2401f', '#f0641f'] : ['#ffc0d6', '#ffafcb']; put(k, H.x, H.top - 6, H.z, 7.5, c); for (let q = 0; q < 6; q++) { const a = q * 1.047 + 0.4; put(k, H.x + Math.sin(a) * 15, H.top + 7 + (q % 3) * 3, H.z + Math.cos(a) * 15, 3.4 + (q % 2), c); } } }
  // ближние деревья вдоль трассы
  for (const p of track.pts) for (const sd of [-1, 1]) {
    for (let q = 0; q < 2; q++) { if (R() > 0.42 * dens) continue; const off = 3.6 + R() ** 1.4 * 38, l = sd * (p.hw + off), x = p.x + p.rx * l + (R() - 0.5) * 2, z = p.z + p.rz * l + (R() - 0.5) * 2, d = road(x, z), clear = d.d - d.p.hw; if (clear < (d.p.tn ? 15 : 3.4) || pad(x, z)) continue; const y = A.ht(x, z); if (under(d.p, y) || under(p, y) || roof(x, z, y)) continue; const below = y < d.p.y - 5, side = p.side[sd], drop = side === 'open' || side === 'rail';
      if (slope(x, z) > 1.15) continue; if (drop && !below && R() > 0.30) continue; if (side === 'wall' && clear < 4.6) continue; if (clear < 7 && Math.abs(p.k) > 0.02 && Math.sign(p.k) === sd && R() < 0.75) continue; if (noise2(x / 45, z / 45, 5) < 0.3 && !below) continue;
      const t = pick(T, clear < 16 ? R() * 0.72 : R()); put(t[0], x, y - 0.1, z, lerp(t[3], t[4], R()), t[2]); }
    if (R() < 0.34 * dens) { const l = sd * (p.hw + 2.7 + R() ** 1.5 * 12), x = p.x + p.rx * l, z = p.z + p.rz * l, d = road(x, z), side = p.side[sd]; if (d.d - d.p.hw > (d.p.tn ? 15 : side === 'wall' ? 4.8 : 2.6)) { const y = A.ht(x, z); if (slope(x, z) < 1.5 && !pad(x, z) && !under(d.p, y) && !under(p, y)) put('bush', x, y - 0.1, z, 0.7 + R() * 0.8, track.biome === 'sakura' ? ['#6aa243', '#7fb548', '#58923f', '#e889b5'] : track.biome === 'autumn' ? ['#c4552a', '#b8862f', '#8d8a3a', '#d9702b'] : ['#5b7f70', '#6d8a74']); } }
  }
  // на насыпи туннеля
  for (const p of track.pts) if (p.tn && R() < 0.5 * dens) { const l = (R() * 2 - 1) * (p.hw + 9), x = p.x + p.rx * l, z = p.z + p.rz * l, t = pick(T, R()); put(R() < 0.45 ? 'bush' : t[0], x, moundY(p, l, A.ht(x, z)) - 0.5, z, R() < 0.45 ? 1 : lerp(t[3], t[4], R()) * 0.8, t[2]); }
  // дальний лес по всему склону
  const V = FARV[track.biome], step = low ? 15 : 10.5; for (let z = A.z1 + 6; z < A.z0 - 6; z += step) for (let x = A.x0 + 6; x < A.x1 - 6; x += step) {
    const X = x + R() * step * 0.9, Z = z + R() * step * 0.9, i = Math.round((X - A.x0) / 5), j = Math.round((Z - A.z1) / 5), dd = track.grid.d[j * track.grid.nx + i]; if (!(dd > 42) || pad(X, Z)) continue; const n = noise2(X / 70, Z / 70, 21); if (n < 0.34) continue; if (slope(X, Z) > 1.2) continue; const m = noise2(X / 48, Z / 48, 33), t = m > 0.6 ? V[2] : m > 0.42 ? V[0] : V[1]; put(t[0], X, A.ht(X, Z) - 0.3, Z, lerp(t[2], t[3], R()), t[1]); }
  // бюджет: вблизи полная крона (и тень), дальше — всё более крупные и редкие карточки
  for (const k in kinds) kinds[k].finish(36, shared('lod' + k + low, () => [0, 1, 2, 3].map((l) => (low && l === 0 ? null : SPEC[k](l)))), mat, group, { near: low ? 26 : 46, caps: k === 'bush' ? [220, 700, 900, 1] : [260, 900, 5000, 9000], order: [4, 4.2, 6, 7], shadow: true, shadowLod: low ? 1 : 0, depth });

  // трава
  const ga = shared('grass', grassAtlas);
  const gg = (() => { const p = [], n = [], u = [], ix = []; for (let k = 0; k < 3; k++) { const a = k * 1.047 + 0.3, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = p.length / 3; p.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); for (let j = 0; j < 4; j++) n.push(0, 1, 0); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', F(p, 3)); g.setAttribute('normal', F(n, 3)); g.setAttribute('uv', F(u, 2)); g.setIndex(ix); return g; })();
  const gm = ctx.toon('grass', { side: THREE.DoubleSide }, { uniforms: { ...bu, uGr: { value: ga }, uFl: { value: new THREE.Color(track.biome === 'autumn' ? '#ffb03a' : '#fff4fb') } }, vPars: 'varying vec3 vG;uniform vec3 uCam;', vPos: `vec4 wq=modelMatrix*instanceMatrix*vec4(transformed,1.);vec3 io=instanceMatrix[3].xyz;float gf=smoothstep(${low ? '62.,40.' : '105.,60.'},distance(io,uCam));wq.xyz=mix(io,wq.xyz,vec3(1.,gf,1.));float gh=position.y*length(instanceMatrix[1].xyz)*gf;wq.xz+=gh*uWind*vec2(.16*sin(uTime*1.9+io.x*.35+io.z*.2)+.07*sin(uTime*4.3+io.x),.1*cos(uTime*1.6+io.z*.4));vec4 mvPosition=viewMatrix*wq;gl_Position=projectionMatrix*mvPosition;vG=vec3((uv.x+floor(fract(io.x*3.7+io.z*1.3)*4.))/4.,uv.y,fract(io.x*7.1+io.z*3.3));`,
    fPars: GROUND + 'varying vec3 vG;uniform sampler2D uGr;uniform vec3 uFl;', color: `vec4 gt=texture2D(uGr,vG.xy);if(gt.a<.4)discard;wN=vec3(0.,1.,0.);vec3 gc=grassCol(vWP.xz);float gv=gt.r/max(gt.a,.05);gc*=mix(.62,1.28,vG.y*.75+gv*.3)*(.88+.24*vG.z);gc=mix(gc,uFl,step(.5,gt.g/gt.a)*(1.-uSnow));gc=mix(gc,SNOWC,uSnow*smoothstep(.3,.9,vG.y+gv*.2)*.85);diffuseColor.rgb=gc*(1.-uWet*.2);`, normal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);' });
  const grass = new Scatter(), per = (low ? 4 : 13) * (track.biome === 'snow' ? 0.35 : 1);
  for (const p of track.pts) for (const sd of [-1, 1]) for (let q = 0; q < per && !p.br && !p.tn && !track.style; q++) { if (q + R() > per) continue; const l = sd * (p.hw + 1.25 + R() ** 1.7 * 11), a = (R() - 0.5) * 2, x = p.x + p.rx * l + p.fx * a, z = p.z + p.rz * l + p.fz * a, side = p.side[sd], o1 = Math.abs(l) - p.hw; if (side === 'wall' && o1 < 4.4) continue; const tight = Math.abs(p.k) > 0.012 || o1 > 6, d = tight ? road(x, z, 24) : null; if (d && !d.p) continue; const P = d ? d.p : p, o = d ? d.d - P.hw : o1; if (o < 1.2 || (side === 'wall' && o < 4.4)) continue; const y1 = A.ht(x, z); if (Math.abs(A.ht(x + 1.5, z) - y1) + Math.abs(A.ht(x, z + 1.5) - y1) > 1.6) continue; const t = sstep(1.2, 4, o), y = P.y * (1 - t) + y1 * t, s = 0.42 + R() * 0.5 + sstep(2, 6, o) * 0.35; grass.put(x, y - 0.06, z, s * 1.35, s * (0.8 + R() * 0.5), s * 1.35, R() * 6.28, 1, 1, 1, fld.at(x, y + 0.3, z)); }
  grass.finish(24, [shared('tuft', () => gg)], gm, group, { near: 12, caps: [low ? 3500 : 9000], order: [4.5], shadowLod: 0 });

  // валуны
  { const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), n = 0.72 + 0.6 * noise2(x * 1.6 + 5, y * 1.6 + z * 1.9 + 5, 2); P.setXYZ(k, x * n, Math.max(-0.35, y * n * 0.8), z * n); } g.computeVertexNormals();
    const m = ctx.toon('rock', {}, { uniforms: bu, fPars: GROUND, color: 'vec3 c=mix(rockCol(vWP,wN),uG0*.9,smoothstep(.7,.95,wN.y+(texture2D(uNoise,vWP.xz/5.).r-.5)*.7)*.7);diffuseColor.rgb=mix(c,SNOWC,uSnow*smoothstep(.35,.6,wN.y))*(1.-uWet*.25);' }), M = [];
    for (const p of track.pts) for (const sd of [-1, 1]) if (R() < 0.13) { const l = sd * (p.hw + 3 + R() * 22), x = p.x + p.rx * l, z = p.z + p.rz * l, s = 0.35 + R() ** 2 * 1.7, d = road(x, z); if (d.p.br || d.p.tn && d.d - d.p.hw < 15 || pad(x, z) || d.d - d.p.hw < 2.4 + s * 1.2 || slope(x, z) > 0.8) continue; M.push(M4(x, A.ht(x, z) - s * 0.15, z, s * (0.8 + R() * 0.6), s, s, 0, R() * 6.28, 0)); }
    const im = new THREE.InstancedMesh(g, m, M.length); M.forEach((q, k) => im.setMatrixAt(k, q)); im.receiveShadow = true; im.renderOrder = 4; im.frustumCulled = false; { const L = new Float32Array(M.length); M.forEach((q, k) => { L[k] = fld.at(q.elements[12], q.elements[13] + 0.5, q.elements[14]); }); g.setAttribute('aLm', new THREE.InstancedBufferAttribute(L, 1)); } group.add(im); }

  const RT = new Float32Array(4), RB = new Float32Array(4), RG = new Float32Array(1); let px = 1e9, pz = 0, pfx = 0, pfz = 0, ph = 0, pf = 0;
  return { trees, stats() { const o = {}; for (const k in kinds) o[k] = [...kinds[k].cnt]; o.grass = grass.cnt[0]; return o; }, update(cx, cz, fx, fz, half, far) {
    if ((cx - px) ** 2 + (cz - pz) ** 2 < 9 && fx * pfx + fz * pfz > 0.9976 && Math.abs(half - ph) < 0.05 && far === pf) return; px = cx; pz = cz; pfx = fx; pfz = fz; ph = half; pf = far;
    const h = Math.min(1.5, half + 0.14), c = Math.cos(h), s = Math.sin(h); RT[0] = low ? 0 : 42; RT[1] = low ? 34 : 105; RT[2] = low ? 130 : 270; RT[3] = far; for (let i = 0; i < 4; i++) RT[i] = Math.min(RT[i], far); RB[0] = low ? 0 : 26; RB[1] = low ? 30 : 60; RB[2] = Math.min(far, low ? 90 : 170); RB[3] = RB[2]; RG[0] = low ? 60 : 100;
    for (const k in kinds) kinds[k].fill(cx, cz, fx, fz, c, s, k === 'bush' ? RB : RT); grass.fill(cx, cz, fx, fz, c, s, RG);
  } };
}
