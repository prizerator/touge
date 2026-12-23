// Туннели: бетонный свод с лампами, поверх — насыпь, которая сливается со склоном, на концах — порталы.
import * as THREE from 'three';
import { Geo, PRIM, M4, sstep } from './util.js';
const LOOK = { sakura: { hill: '#5f8f47', rock: '#7d7078', glow: '#ff5fae', band: '#d8486a' }, autumn: { hill: '#9a7a3c', rock: '#7a6a60', glow: '#ff9a2e', band: '#d9702b' }, snow: { hill: '#e6eefb', rock: '#77829a', glow: '#4fd0ff', band: '#3f78c0' } };
export const WIDE = 14, TOP = 8.6;
// высота насыпи над дорогой: a — вбок от оси
export function moundY(p, l, ground) { const a = Math.abs(l), k = sstep(p.hw * 0.7, p.hw + WIDE, a), y = (p.y + TOP) * (1 - k) + (ground - 0.6) * k; return a > p.hw + 4 ? Math.max(y, ground - 0.25) : y; }
export function tunnelRuns(track) { const P = track.pts, r = []; for (let i = 0; i < track.n; i++) if (P[i].tn && !P[i - 1]?.tn) { let j = i; while (P[j + 1]?.tn) j++; r.push([i, j]); } return r; }
export function buildTunnels(ctx, group, track, A, mat) {
  const P = track.pts, L = LOOK[track.biome], H = track.tunnelH, parts = [];
  const add = (g, shadow) => { const m = new THREE.Mesh(g, mat), c = g.boundingSphere; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = shadow; m.renderOrder = 3; group.add(m); parts.push({ m, x: c.center.x, z: c.center.z, r: c.radius }); };
  // свод: от стены к середине, [вбок от края дороги, высота]
  const arch = (hw) => { const o = [[1.74, -0.3], [1.74, 1.1], [1.74, 1.5], [1.7, 3.2]]; for (let k = 1; k <= 7; k++) { const a = k / 7 * Math.PI / 2; o.push([(hw + 1.7) * Math.cos(a) - hw, 3.2 + (H - 3.2) * Math.sin(a)]); } return o; };
  for (const [a, b] of tunnelRuns(track)) {
    const G = new Geo(ctx.field); for (const sd of [-1, 1]) { const q = arch(P[(a + b) >> 1].hw); // свод собран из полос разного цвета
      for (let s = a; s < b; s += 1) { const p = [P[s], P[s + 1]], w = p.map((v) => arch(v.hw)); for (let k = 0; k + 1 < q.length; k++) { const col = k === 0 ? '#5d5866' : k === 1 ? L.band : k === 2 ? '#cfc9cf' : k % 2 ? '#8f8a98' : '#87828f', v = [[0, k], [1, k], [1, k + 1], [0, k + 1]].map(([e, j]) => { const c = p[e], [o, y] = w[e][j], l = sd * (c.hw + o); return [c.x + c.rx * l, c.y + y, c.z + c.rz * l]; }); quad(G, v, [-(p[0].rx * sd), k > 3 ? -1 : 0, -(p[0].rz * sd)], col, k === 1 ? 0.5 : 0.16); }
        if (s % 5 === 1) { const c = P[s], l = sd * c.hw * 0.52; G.add(PRIM.box, M4(c.x + c.rx * l, c.y + H - 0.62, c.z + c.rz * l, 0.42, 0.12, 2.6, 0, -c.th, 0), '#ffe2ae', 6.5); }
        if (s % 12 === 6) { const c = P[s], l = sd * (c.hw + 1.6); G.add(PRIM.box, M4(c.x + c.rx * l, c.y + 1.3, c.z + c.rz * l, 0.1, 0.16, 0.5, 0, -c.th, 0), '#ff9a2e', 5); } }
    }
    add(G.build(), false);
    // насыпь: сетка поперёк дороги
    const p3 = [], cl = [], ix = [], C = 17, c = new THREE.Color(), hill = new THREE.Color(L.hill), rock = new THREE.Color(L.rock); for (let i = a; i <= b; i++) { const p = P[i]; for (let k = 0; k < C; k++) { const l = (k / (C - 1) * 2 - 1) * (p.hw + WIDE), x = p.x + p.rx * l, z = p.z + p.rz * l, end = Math.min(i - a, b - i), bump = Math.sin(x * 0.7) * Math.cos(z * 0.63) * 0.5 * Math.min(1, end / 4); p3.push(x, moundY(p, l, A.ht(x, z)) + bump * (Math.abs(l) < p.hw + 8 ? 1 : 0.2), z); c.copy(hill).lerp(rock, 0.12 + 0.25 * (Math.sin(x * 1.3 + z) * 0.5 + 0.5)); cl.push(c.r, c.g, c.b); } if (i > a) for (let k = 0; k + 1 < C; k++) { const q = (i - a - 1) * C + k; ix.push(q, q + 1, q + C, q + 1, q + C + 1, q + C); } }
    const g = new THREE.BufferGeometry(), F = (n, d, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s)), N = p3.length / 3; F('position', p3, 3); F('color', cl, 3); g.setIndex(ix); g.computeVertexNormals(); { const n = g.attributes.normal; if (n.getY(C * 2 + 8) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); } } { const w = new Geo(); w.add(PRIM.box, M4(0, 0, 0)); F('uv', Array.from({ length: N * 2 }, (_, i) => w.u[i % 2]), 2); } F('aEmit', new Float32Array(N), 1); F('aLm', new Float32Array(N), 1); g.computeBoundingSphere(); add(g, true);
    // порталы: каменная стенка от свода до насыпи и светящаяся дуга
    const E = new Geo(ctx.field); for (const [i, dir] of [[a, 1], [b, -1]]) { const p = P[i], q = arch(p.hw), nx = -p.fx * dir, nz = -p.fz * dir, at = (l, y, o = 0) => [p.x + p.rx * l + nx * o, y, p.z + p.rz * l + nz * o];
      for (const sd of [-1, 1]) for (let k = 0; k + 1 < q.length; k++) { const V = [k, k + 1].map((j) => { const [o, y] = q[j], l = sd * (p.hw + o), t = j / (q.length - 1), L2 = sd * (p.hw + WIDE) * (1 - t); const x = p.x + p.rx * L2, z = p.z + p.rz * L2; return { i: at(l, p.y + y, 0.25), o: at(L2, moundY(p, L2, A.ht(x, z)) + 0.35, 0.25), a: at(l, p.y + y, 0.6), b: at(l + sd * 0.55 * (1 - t), p.y + y + 0.55 * Math.min(1, t * 1.5), 0.6) }; }); quad(E, [V[0].i, V[1].i, V[1].o, V[0].o], [nx, 0, nz], k % 2 ? L.rock : '#8d8590'); quad(E, [V[0].a, V[1].a, V[1].b, V[0].b], [nx, 0, nz], '#e9e2e6', 0.1); quad(E, [V[0].i, V[1].i, V[1].a, V[0].a], [-p.rx * sd, 0, -p.rz * sd], '#b9b0ba'); if (k > 2) quad(E, [[0, 'a'], [1, 'a']].flatMap(([e]) => [V[e]]).flatMap((v, e) => { const u = v.b, d = 0.16; return e ? [[u[0], u[1] + d, u[2]], u] : [u, [u[0], u[1] + d, u[2]]]; }), [nx, 0, nz], L.glow, 5); } }
    add(E.build(), true);
  }
  return { update(cx, cz, far) { for (const c of parts) c.m.visible = Math.hypot(c.x - cx, c.z - cz) - c.r < far; } };
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), I4 = new THREE.Matrix4();
function quad(G, v, hint, col, e = 0) { // лицом туда, куда смотрит hint
  _a.set(v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]); _b.set(v[3][0] - v[0][0], v[3][1] - v[0][1], v[3][2] - v[0][2]); _a.cross(_b); if (_a.lengthSq() < 1e-9) _a.set(hint[0], hint[1], hint[2]); const f = _a.x * hint[0] + _a.y * hint[1] + _a.z * hint[2] < 0; _a.normalize(); if (f) _a.negate();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [_a.x, _a.y, _a.z]), 3)); g.setIndex(f ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); G.add(g, I4, col, e);
  if (G.f) { const m = Math.min(0.8, G.f.at(v[0][0], v[0][1], v[0][2]) * 0.5); for (let k = 1; k <= 4; k++) G.l[G.l.length - k] = m; }
}
