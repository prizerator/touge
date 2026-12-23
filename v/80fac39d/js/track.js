// Трасса: чистая математика без three.js — работает и в браузере, и в node-тестах.
// Курс th: 0 = к -Z, плюс = вправо. Долина всегда в сторону +X, гора — в сторону -X.
import { dragLayout } from './drag.js';
export const STEP = 2, CELL = 5;
// насыпь туннеля: a — вбок от оси; одна форма для картинки и для физики
export const MOUND = { wide: 14, top: 8.6 };
export function moundY(p, l, ground) { const a = Math.abs(l), k = smooth(p.hw * 0.7, p.hw + MOUND.wide, a), y = (p.y + MOUND.top) * (1 - k) + (ground - 0.6) * k; return a > p.hw + 4 ? Math.max(y, ground - 0.25) : y; }

// третий признак: 'br' — мост в облаках, 'hx' — спираль на опорах (витки друг над другом)
const S = (l, b) => ['s', l, 0, b], T = (r, d, b) => ['t', r, d, b];
export const TRACKS = {
  // серпантин: шпильки радиусом 20–30 м почти без прямых; 'tn' — туннель сквозь гору
  // большие петли по рисунку автора (24.12): 'ov' — эстакада, дорога проходит над собой
  sakura: { name: 'Sakura Pass', biome: 'sakura', seed: 11, grade: 0.07, segs: [
    // петля к воде и обратно, язык в гору, мелкий зигзаг
    S(60), T(44, 55), T(40, 35), S(20), T(30, 50), T(36, -225), S(90), T(30, 200), S(24), T(21, -175), T(22, 75), T(22, -95), S(70), T(31, 215), S(20), T(26, -75), T(28, 60), T(33, -210), S(70), T(28, 180), S(20),
    // спираль вокруг дерева, большая дуга, быстрый спуск
    S(50, 'hx'), T(35, -855, 'hx'), S(45, 'hx'), S(60), T(95, 75), T(60, 50), S(40), T(50, 45),
    // восьмёрка: две петли, дорога дважды проходит над собой; острый угол, туннель
    S(26), S(56, 'ov'), T(36, 275), S(52), S(60, 'ov'), T(36, -275), S(106), T(27, -158), S(84), T(25, 138), S(18, 'tn'), T(38, -170, 'tn'), S(18, 'tn'),
    // мост в облаках со своей спиралью, финиш
    S(16), T(24, 140), S(22, 'br'), T(46, -170, 'br'), S(24, 'br'), T(40, 200, 'br'), T(42, -470, 'br'), S(22, 'br'), T(26, 90), T(24, -165), T(30, 110), T(50, -40), S(105)
  ] },
  momiji: { name: 'Momiji Hairpins', biome: 'autumn', seed: 29, grade: 0.075, segs: [
    S(56), T(40, -60), T(25, 140), S(14), T(22, -165), S(24), T(21, 175), S(20), T(21, -180), S(26), T(21, 180), S(16), T(23, -175), T(38, 40), S(24, 'br'), T(46, 110, 'br'), T(38, -150, 'br'), T(40, 165, 'br'), T(54, -60, 'br'), S(24, 'br'),
    T(26, -110), S(16), T(22, 175), S(18, 'tn'), T(34, -180, 'tn'), S(18, 'tn'), T(22, 180), S(22), T(21, -175), S(18), T(23, 180), T(36, -35), S(50, 'hx'), T(32, -450, 'hx'), S(45, 'hx'),
    T(26, 125), S(16), T(21, -180), S(24), T(21, 180), S(52), T(22, -180), S(18), T(23, 175), T(30, -120), T(44, 60), S(105)] },
  yuki: { name: 'Yuki Peak', biome: 'snow', seed: 47, grade: 0.065, segs: [
    S(60), T(46, 55), T(29, -135), S(12), T(26, 160), S(16), T(24, -165), S(20), T(24, 165), T(30, -100), T(34, 45), T(34, -80), S(22, 'br'), T(58, 130, 'br'), T(46, -155, 'br'), T(46, 160, 'br'), T(60, -75, 'br'), S(22, 'br'),
    T(28, -85), S(12), T(24, 165), S(18, 'tn'), T(40, -170, 'tn'), S(18, 'tn'), T(24, 170), S(18), T(23, -165), S(14), T(25, 160), T(27, -180), S(50, 'hx'), T(38, 810, 'hx'), S(45, 'hx'),
    T(28, 90), S(12), T(24, -165), S(52), T(24, 165), S(16, 'tn'), T(36, -165, 'tn'), S(16, 'tn'), T(26, 160), T(34, -110), S(115)] },
  // замкнутые трассы: углы [x, z, радиус] по кругу; точки повторяются laps раз подряд, поэтому всё остальное считает их обычной дорогой
  // драг (25.12, вместо кольца): прямая, туннель, петля, мост в облаках; что где стоит — dragLayout в drag.js
  drag: { name: 'Dragon Mile', biome: 'sakura', seed: 71, grade: 0.022, hw: 8.6, style: 'drag', segs: [S(800), S(240, 'tn'), S(830), S(420, 'br'), S(1200)] },
  garage: { name: 'Neon Garage', biome: 'sakura', seed: 83, grade: 0, laps: 4, style: 'parking', y: 0, hw: 7, ceil: 5.2, slick: 0.93, angle: 1.14, path: [[0, 26], [0, -54, 21], [46, -54, 21], [46, 26, 22], [92, 26, 22], [92, -54, 21], [142, -54, 23], [142, 74, 23], [84, 74, 28], [54, 100, 28], [0, 100, 23]] },
};

export function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
const h2 = (x, y, s) => hash(x * 1.37 + y * 57.31 + s * 13.7);
export function noise2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h2(xi, yi, s) * (1 - a) + h2(xi + 1, yi, s) * a) * (1 - b) + (h2(xi, yi + 1, s) * (1 - a) + h2(xi + 1, yi + 1, s) * a) * b;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// hard — усиленный режим: дорога уже, ремонта больше
export function createTrack(id, hard = false) {
  const def = TRACKS[id] || TRACKS.sakura;
  // 1. кривизна по длине, сглаженная (плавный вход в поворот)
  let k = []; const B = [], TN = [];
  for (const g of def.segs || []) {
    const len = g[0] === 's' ? g[1] : g[1] * Math.abs(g[2]) * Math.PI / 180, c = g[0] === 's' ? 0 : Math.sign(g[2]) / g[1];
    const n = Math.max(1, Math.round(len / STEP)); for (let i = 0; i < n; i++) { k.push(c * len / (n * STEP)); B.push(g[3] === 'br' ? 1 : g[3] === 'hx' ? 2 : g[3] === 'ov' ? 3 : 0); TN.push(g[3] === 'tn' ? 1 : 0); }
  }
  const loop = def.laps || 0, ring = def.path && closed(def.path); if (ring) k = ring.k;
  if (!ring) for (let pass = 0; pass < 2; pass++) k = k.map((_, i) => { let s = 0; for (let j = -4; j <= 4; j++) s += k[i + j] || 0; return s / 9; });
  // 2. точки оси
  let n = k.length; const P = [];
  let x = 0, z = 0, y = 0, th = 0;
  for (let i = 0; i < n; i++) {
    const s = i * STEP, tight = Math.min(1, Math.abs(k[i]) * 32);
    P.push({ i, s, x, y, z, th, k: k[i], br: B[i] || 0, tn: TN[i] || 0, hw: (def.hw || (B[i] === 2 ? 7 : B[i] ? 6.4 : 5.6) + (B[i] ? 0.4 : 1.7) * tight) * (hard ? 0.93 : 1), fx: Math.sin(th), fz: -Math.cos(th), rx: Math.cos(th), rz: Math.sin(th), side: { '-1': 'soft', 1: 'soft' }, grade: 0 });
    const edge = smooth(0, 60, s) * smooth(0, 90, (n - i) * STEP);
    let u = 0; for (let j = -10; j <= 10; j++) u += B[i + j] ? 1 / 21 : 0; const g = def.grade * (0.35 + 0.65 * edge) * (1 + (0.45 * Math.sin(s / 95 + def.seed) + 0.25 * Math.sin(s / 37)) * (1 - u) + (B[i] === 1 ? -0.35 * u : 0.1 * u));
    P[i].grade = g; if (ring) { const q = ring.p[i]; Object.assign(P[i], { x: q.x, z: q.z, th: q.th, fx: Math.sin(q.th), fz: -Math.cos(q.th), rx: Math.cos(q.th), rz: Math.sin(q.th) }); continue; } th += k[i] * STEP; x += Math.sin(th) * STEP; z -= Math.cos(th) * STEP; y -= g * STEP;
  }
  const drop = -y; for (const p of P) p.y += drop + 60; // финиш на высоте 60 м
  if (loop) for (const p of P) { p.y = def.y; p.grade = 0; }
  // мосты: насколько далеко от конца (у концов опираются на склон) и самый нижний виток рядом
  for (let i = 0; i < n; i++) if (P[i].br) { let e = 0; while (e < 12 && P[i - e]?.br && P[i + e]?.br) e++; P[i].be = smooth(1, 12, e); P[i].low = P[i].y; for (let j = Math.max(0, i - 420); j < Math.min(n, i + 420); j += 2) if ((P[j].br || P[j].y < P[i].y - 7) && Math.hypot(P[j].x - P[i].x, P[j].z - P[i].z) < 24) P[i].low = Math.min(P[i].low, P[j].y); }
  // 3. сетка высот
  const M = 260; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  x0 = Math.floor((x0 - M) / CELL) * CELL; z0 = Math.floor((z0 - M) / CELL) * CELL;
  const nx = Math.ceil((x1 + M - x0) / CELL) + 1, nz = Math.ceil((z1 + M - z0) / CELL) + 1;
  const W = new Float32Array(nx * nz), H = new Float32Array(nx * nz), D = new Float32Array(nx * nz).fill(1e9), IN = new Float32Array(nx * nz), RY = new Float32Array(nx * nz), HW = new Float32Array(nx * nz), DN = new Float32Array(nx * nz).fill(1e9), CV = new Float32Array(nx * nz).fill(1e9);
  const R = 420, cr = Math.ceil(R / CELL);
  for (let i = 0; i < n; i += 6) {
    const p = P[i], ci = Math.round((p.x - x0) / CELL), cj = Math.round((p.z - z0) / CELL);
    for (let j = Math.max(0, cj - cr); j <= Math.min(nz - 1, cj + cr); j++) for (let a = Math.max(0, ci - cr); a <= Math.min(nx - 1, ci + cr); a++) {
      const dx = x0 + a * CELL - p.x, dz = z0 + j * CELL - p.z, d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
      const w = 1 / ((d2 + 30) * (d2 + 30));
      const inn = loop && dx * p.rx + dz * p.rz > 0, prof = inn ? -3.5 * (1 - Math.exp(-Math.sqrt(d2) / 30)) : dx < 0 ? 170 * (1 - Math.exp(dx / 170)) * 1.05 : -190 * (1 - Math.exp(-dx / 150));
      W[j * nx + a] += w; H[j * nx + a] += w * (p.y + prof); if (inn) IN[j * nx + a] += w;
    }
  }
  for (const p of P) {
    const ci = Math.round((p.x - x0) / CELL), cj = Math.round((p.z - z0) / CELL);
    for (let j = cj - 9; j <= cj + 9; j++) for (let a = ci - 9; a <= ci + 9; a++) {
      if (j < 0 || a < 0 || j >= nz || a >= nx) continue;
      const d = Math.hypot(x0 + a * CELL - p.x, z0 + j * CELL - p.z), q = j * nx + a;
      if (d < D[q]) D[q] = d; if (!p.br && d < DN[q]) { DN[q] = d; RY[q] = p.y; HW[q] = p.hw; }
    }
  }
  // под мостами — пропасть: чем дальше от моста, тем выше земля
  for (let i = 0; i < n; i += 2) { const p = P[i]; if (!p.br) continue; const ci = Math.round((p.x - x0) / CELL), cj = Math.round((p.z - z0) / CELL), dp = Math.min(p.y - 0.4 - (p.br === 1 ? 46 : p.br === 3 ? 13 : 20) * p.be, p.low < p.y - 3 && p.br === 3 ? p.low - 0.6 : 1e9), sl = p.br === 1 ? 0.5 : p.br === 3 ? 0.9 : 0.75; for (let j = Math.max(0, cj - 30); j <= Math.min(nz - 1, cj + 30); j++) for (let a = Math.max(0, ci - 30); a <= Math.min(nx - 1, ci + 30); a++) { const v = dp + sl * Math.max(0, Math.hypot(x0 + a * CELL - p.x, z0 + j * CELL - p.z) - p.hw - 4), q = j * nx + a; if (v < CV[q]) CV[q] = v; } }
  const bx = [1e9, -1e9, 1e9, -1e9]; for (const p of P) { bx[0] = Math.min(bx[0], p.x); bx[1] = Math.max(bx[1], p.x); bx[2] = Math.min(bx[2], p.z); bx[3] = Math.max(bx[3], p.z); }
  for (let j = 0; j < nz; j++) for (let a = 0; a < nx; a++) {
    const q = j * nx + a, wx = x0 + a * CELL, wz = z0 + j * CELL, far = smooth(12, 70, D[q]);
    let h = W[q] ? H[q] / W[q] : 0;
    h += far * (1 - 0.75 * (W[q] ? IN[q] / W[q] : 0)) * ((noise2(wx / 60, wz / 60, def.seed) - 0.5) * 34 + (noise2(wx / 19, wz / 19, def.seed + 3) - 0.5) * 9);
    if (CV[q] < h) h = CV[q];
    if (DN[q] < 60) { const t = smooth(HW[q] + 4.5, HW[q] + 15, DN[q]); h = (RY[q] - 0.3) * (1 - t) + h * t; }
    if (loop) { const o = Math.hypot(Math.max(0, bx[0] - wx, wx - bx[1]), Math.max(0, bx[2] - wz, wz - bx[3])), t = def.style === 'parking' ? 0 : smooth(55, 190, o); h = (def.y - (def.style === 'parking' ? 0 : 0.3)) * (1 - t) + h * t; }
    H[q] = h;
  }
  const grid = { x0, z0, nx, nz, cell: CELL, h: H, d: D }; // d — расстояние до дороги (1e9 = дальше ~45 м)
  const M0 = k.length; // точек в одном круге
  function terrainAt(x, z) {
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELL)), v = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELL));
    const a = u | 0, j = v | 0, fu = u - a, fv = v - j, q = j * nx + a;
    return (H[q] * (1 - fu) + H[q + 1] * fu) * (1 - fv) + (H[q + nx] * (1 - fu) + H[q + nx + 1] * fu) * fv;
  }
  // проекция на дорогу: hint — прошлый индекс
  function project(x, z, hint = -1, far = false) {
    let best = 1e18, bi = 0, a = 0, b = n - 1;
    if (hint >= 0) { a = Math.max(0, hint - 12); b = Math.min(n - 1, hint + 12); }
    for (let i = a; i <= b; i++) { const p = P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } }
    if (hint >= 0 && best > 400 && !far) { if (!loop) return project(x, z, -1); const q = project(x, z, -1).i % M0; return project(x, z, Math.max(0, Math.min(n - 1, q + Math.round((hint - q) / M0) * M0)), true); } // на кольце остаёмся на своём круге
    const p = P[bi], dx = x - p.x, dz = z - p.z, al = dx * p.fx + dz * p.fz, lat = dx * p.rx + dz * p.rz;
    // между точками дороги всё меняется плавно: без ступенек по высоте и вбок на поворотах
    const q = P[bi + (al > 0 ? 1 : -1)]; if (!q) return { i: bi, p, lat, al, dist: Math.sqrt(best), s: p.s + al, roadY: p.y - p.grade * al, hw: p.hw, rx: p.rx, rz: p.rz, th: p.th };
    const ex = x - q.x, ez = z - q.z, a2 = ex * q.fx + ez * q.fz, l2 = ex * q.rx + ez * q.rz, u = al * a2 < 0 ? al / (al - a2) : 0, w = 1 - u;
    return { i: bi, p, lat: lat * w + l2 * u, al, dist: Math.sqrt(best), s: p.s * w + q.s * u, roadY: p.y * w + q.y * u, hw: p.hw * w + q.hw * u, rx: p.rx * w + q.rx * u, rz: p.rz * w + q.rz * u, th: p.th + Math.atan2(Math.sin(q.th - p.th), Math.cos(q.th - p.th)) * u };
  }
  // насыпь над туннелем — твёрдая снаружи: рядом с ним и сверху по ней можно ехать и падать, но не сквозь неё
  const TB = []; for (let i = 0; i < n; i++) if (P[i].tn) { if (!P[i - 1]?.tn) TB.push({ a: i, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }); const b = TB[TB.length - 1], p = P[i], m = p.hw + MOUND.wide; b.b = i; b.x0 = Math.min(b.x0, p.x - m); b.x1 = Math.max(b.x1, p.x + m); b.z0 = Math.min(b.z0, p.z - m); b.z1 = Math.max(b.z1, p.z + m); }
  function mound(x, z) { // высота насыпи в точке, край дороги под ней
    for (const b of TB) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; let best = 1e9, p = null; for (let i = b.a; i <= b.b; i++) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < best) { best = d; p = P[i]; } }
      const dx = x - p.x, dz = z - p.z, l = dx * p.rx + dz * p.rz; if (Math.abs(dx * p.fx + dz * p.fz) > 1.6 || Math.abs(l) > p.hw + MOUND.wide) continue; return { y: moundY(p, l, terrainAt(x, z)), l: Math.abs(l), p }; }
    return null;
  }
  const inTube = (m, y) => m.l < m.p.hw + 2.2 && y < m.p.y + 6.2; // внутри свода
  // машина снаружи упёрлась в насыпь выше колёс
  function moundHit(x, z, y, pr) { if (!TB.length || Math.abs(pr.lat) < pr.hw + 1.2) return false; const m = mound(x, z); return !!m && m.l > m.p.hw + 1.2 && !inTube(m, y) && m.y > y + 0.9; }
  function heightAt(x, z, pr, y) {
    const h = roadH(x, z, pr); if (!TB.length || y === undefined && !(pr && pr.p.tn)) return h; pr = pr || project(x, z); if (pr.p.tn && Math.abs(pr.lat) < pr.hw + 2.4 && !(y > pr.roadY + 6.2)) return h; if (!pr.p.tn && Math.abs(pr.lat) < pr.hw + 1.2 && Math.abs((y ?? h) - pr.roadY) < 3) return h;
    const m = mound(x, z); return m && !(y !== undefined && inTube(m, y)) ? Math.max(h, m.y) : h;
  }
  function roadH(x, z, pr) {
    pr = pr || project(x, z); const over = Math.max(Math.abs(pr.lat), pr.dist > 12 ? pr.dist : 0) - pr.hw;
    if (over <= 1.2 || over < 2.4 && /wall|guard/.test(pr.p.side?.[pr.lat > 0 ? 1 : -1])) return pr.roadY;
    const t = smooth(1.2, 4, over); return pr.roadY * (1 - t) + terrainAt(x, z) * t;
  }
  const heightNear = (x, z, hint, y) => heightAt(x, z, project(x, z, hint), y); // на спирали витки друг над другом: нужен свой
  // высота земли, как она нарисована (обочина и треугольники рельефа), — чтобы колёса стояли ровно на ней
  function seenAt(x, z, pr) {
    pr = pr || project(x, z); const over = Math.max(Math.abs(pr.lat), pr.dist > 12 ? pr.dist : 0) - pr.hw, y = over < 4.1 ? heightAt(x, z, pr) : -1e9; if (over < 1.3 || over < 2.4 && pr.p.side[pr.lat > 0 ? 1 : -1] !== 'soft' && pr.p.side[pr.lat > 0 ? 1 : -1] !== 'open') return y;
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELL)), v = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELL)), i = u | 0, j = v | 0, fu = u - i, fv = v - j, q = j * nx + i, a = H[q], b = H[q + 1], c = H[q + nx], d = H[q + nx + 1];
    const t = Math.abs(a - d) < Math.abs(b - c) ? (fv > fu ? a + (c - a) * fv + (d - c) * fu : a + (b - a) * fu + (d - b) * fv) : fu + fv < 1 ? a + (b - a) * fu + (c - a) * fv : d + (c - d) * (1 - fu) + (b - d) * (1 - fv);
    return Math.max(y, t); // на обочине видно то, что выше: полотно или рельеф
  }
  // 4. что по краям: wall — скала, rail — отбойник, open — обрыв без отбойника, soft — трава
  for (const sd of [-1, 1]) {
    const raw = P.map((p) => {
      const o = p.hw + 12, h = terrainAt(p.x + p.rx * sd * o, p.z + p.rz * sd * o) - p.y;
      return h > 2.2 ? 'wall' : h < -2 ? 'drop' : 'soft';
    });
    for (let i = 0; i < n; i++) {
      let t = raw[i]; if (loop || P[i].br || P[i + 1]?.br || P[i - 1]?.br || P[i].tn || P[i + 1]?.tn || P[i - 1]?.tn) { P[i].side[sd] = 'guard'; continue; }
      if (t === 'drop') { const blk = Math.floor(i / 22), outer = -Math.sign(P[i].k) === sd && Math.abs(P[i].k) > 0.012; t = !loop && def.style !== 'drag' && hash(blk * 3.1 + sd * 7 + def.seed) < (outer ? 0.16 : 0.34) && i > 60 ? 'open' : 'rail'; }
      P[i].side[sd] = t;
    }
  }
  // отбойники секциями по 4 точки (8 м)
  const rails = [];
  for (const sd of [-1, 1]) for (let i = 0; i + 4 < n + (loop ? 1 : 0); i += 4) if (P[i].side[sd] === 'rail' && P[i + 3].side[sd] === 'rail') { rails.push({ id: rails.length, i0: i, i1: i + 4, sd, broken: false }); for (let j = i; j < i + 4; j++) P[j].rail = { ...(P[j].rail || {}), [sd]: rails.length - 1 }; }
    else for (let j = i; j < i + 4; j++) if (P[j].side[sd] === 'rail') P[j].side[sd] = 'open';
  // дорожные работы (перекрыта одна полоса) и коробки с бонусами — на спокойных участках, одинаково у всех игроков
  const calm = (a, b) => { for (let i = a; i <= b; i++) if (Math.abs(P[i].k) > (hard ? 0.026 : 0.017) || P[i].br || P[i].tn) return false; return true; }, works = [], boxes = [];
  for (let i = 150; i < n - 170 && works.length < (hard ? 5 : 2) && !loop; i++) if (calm(i - 5, i + 13) && hash(i * 1.7 + def.seed) < (hard ? 0.5 : 0.3)) { works.push({ i0: i, i1: i + 11, sd: hash(i * 5.3 + def.seed) < 0.5 ? 1 : -1 }); i += Math.floor(n / (hard ? 9 : 4.2)); }
  for (let i = loop ? 60 : 95; i < n - (loop ? 30 : 110); i++) if (Math.abs(P[i].k) < (loop ? 0.03 : 0.05) && P[i].br !== 2 && works.every((w) => i < w.i0 - 45 || i > w.i1 + 20)) { for (const l of [-2.1, 2.1]) boxes.push({ i, x: P[i].x + P[i].rx * l, y: P[i].y, z: P[i].z + P[i].rz * l }); i += loop ? 95 : 130; }
  // спираль: середина, верх, низ, радиус
  let helix = null; { const h0 = P.findIndex((p) => p.br === 2), H = []; for (let i = h0; i >= 0 && P[i]?.br === 2; i++) if (Math.abs(P[i].k) > 0.022) H.push(P[i]); if (H.length) { const m = H[H.length >> 1], r = 1 / Math.abs(m.k), s = Math.sign(m.k); helix = { x: m.x + m.rx * s * r, z: m.z + m.rz * s * r, r, top: H[0].y, low: H[H.length - 1].y }; } }
  // камера в помещении: не дальше бортика и ниже потолка
  const keepCam = def.ceil ? (v, hint) => { const q = project(v.x, v.z, hint), m = q.hw + 1.3, l = Math.min(m, Math.max(-m, q.lat)); if (l !== q.lat) { v.x += q.rx * (l - q.lat); v.z += q.rz * (l - q.lat); } v.y = Math.min(v.y, def.y + def.ceil - 0.95); } : null;
  // туннель: камера не выходит сквозь стены и свод, пока сама внутри
  const TH = 6.4, keepTn = TN.some(Boolean) ? (v, hint) => { const q = project(v.x, v.z, hint), a = P[q.i]; if (!a.tn || Math.abs(q.lat) > q.hw + 6) return; const m = q.hw + 0.9, l = Math.min(m, Math.max(-m, q.lat)); if (l !== q.lat) { v.x += q.rx * (l - q.lat); v.z += q.rz * (l - q.lat); } v.y = Math.min(v.y, q.roadY + TH - 1.6 - 1.7 * (l / m) ** 2); } : null;
  // круги: те же точки ещё раз, с продолжением длины; миру отдаём один круг
  if (def.style === 'drag') works.length = boxes.length = 0;
  let view = null; if (loop) { P.push({ ...P[0], i: n, s: n * STEP }); view = P.slice(); for (let i = n + 1; i < M0 * loop + 70; i++) P.push({ ...P[i % M0], i, s: i * STEP }); n = P.length; }
  const T = { helix, keepCam: keepCam || keepTn, tunnelH: TH, style: def.style || '', ceil: def.ceil || 0, slick: def.slick || 1, angle: def.angle || 1, box: bx, heightNear, works, boxes, id, name: def.name, biome: def.biome, seed: def.seed, pts: P, n, length: (n - 1) * STEP, startI: 14, finishI: loop ? M0 * loop + 14 : def.style === 'drag' ? n - 170 : n - 45, laps: loop, lapN: M0, grid, rails, drop, project, moundHit, heightAt, seenAt, terrainAt }; if (loop) T.view = { ...T, pts: view, n: M0 + 1, length: M0 * STEP, finishI: 110, loop: true }; if (def.style === 'drag') T.drag = dragLayout(T, hard); return T;
}

// замкнутая линия по углам: прямые и дуги, ровный шаг, кривизна и курс — из самих точек
function closed(C) {
  const N = C.length, Q = []; const at = (i) => C[(i + N) % N]; const line = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l * 4)); for (let q = 0; q < m; q++) Q.push([a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m]); };
  let last = C[0]; for (let i = 1; i < N; i++) { const c = C[i], a = at(i - 1), b = at(i + 1), u = [a[0] - c[0], a[1] - c[1]], v = [b[0] - c[0], b[1] - c[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), half = Math.acos((u[0] * v[0] + u[1] * v[1]) / lu / lv) / 2, t = c[2] / Math.tan(half), A = [c[0] + u[0] / lu * t, c[1] + u[1] / lu * t], E = [c[0] + v[0] / lv * t, c[1] + v[1] / lv * t]; line(last, A);
    const m = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], lm = Math.hypot(...m), R = c[2] / Math.sin(half), O = [c[0] + m[0] / lm * R, c[1] + m[1] / lm * R], a0 = Math.atan2(A[1] - O[1], A[0] - O[0]), da = Math.atan2(Math.sin(Math.atan2(E[1] - O[1], E[0] - O[0]) - a0), Math.cos(Math.atan2(E[1] - O[1], E[0] - O[0]) - a0)), M = Math.round(Math.abs(da) * c[2] * 4); for (let q = 0; q < M; q++) Q.push([O[0] + Math.cos(a0 + da * q / M) * c[2], O[1] + Math.sin(a0 + da * q / M) * c[2]]); last = E; }
  line(last, C[0]);
  const re = (Q, n) => { const S = [0]; for (let i = 1; i <= Q.length; i++) { const a = Q[i - 1], b = Q[i % Q.length]; S.push(S[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const L = S[Q.length]; n ||= Math.round(L / STEP / 4) * 4; const o = []; let j = 0; for (let i = 0; i < n; i++) { const s = L * i / n; while (S[j + 1] < s) j++; const f = (s - S[j]) / (S[j + 1] - S[j] || 1), a = Q[j], b = Q[(j + 1) % Q.length]; o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } return [o, L]; };
  let [P] = re(Q); const n = P.length; for (let q = 0; q < 2; q++) P = P.map((_, i) => { let x = 0, z = 0; for (let j = -3; j <= 3; j++) { const p = P[(i + j + n) % n]; x += p[0]; z += p[1]; } return [x / 7, z / 7]; });
  let L; [P, L] = re(P, n); const g = n * STEP / L; P = P.map((p) => [p[0] * g, p[1] * g]); const th = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; return Math.atan2(b[0] - a[0], a[1] - b[1]); });
  const w = (a) => Math.atan2(Math.sin(a), Math.cos(a)), k0 = th.map((_, i) => w(th[(i + 1) % n] - th[(i + n - 1) % n]) / (2 * STEP)), k = k0.map((_, i) => (k0[(i + n - 1) % n] + k0[i] * 2 + k0[(i + 1) % n]) / 4); return { k, p: P.map((p, i) => ({ x: p[0], z: p[1], th: th[i] })) };
}
