// Трасса: чистая математика без three.js — работает и в браузере, и в node-тестах.
// Курс th: 0 = к -Z, плюс = вправо. Долина всегда в сторону +X, гора — в сторону -X.
export const STEP = 2, CELL = 5;

const S = (l) => ['s', l], T = (r, d) => ['t', r, d];
export const TRACKS = {
  sakura: { name: 'Sakura Pass', biome: 'sakura', seed: 11, grade: 0.075, segs: [
    S(130), T(95, 40), S(50), T(70, -75), S(70), T(60, 95), S(60), T(28, -150), S(85), T(28, 170), S(95), T(28, -165), S(50),
    T(55, 85), S(140), T(120, -50), T(100, 90), S(40), T(48, -110), S(55), T(30, 150), S(75), T(30, -160), S(60), T(80, 100),
    S(190), T(150, -45), T(110, 60), T(62, -80), S(50), T(42, 100), S(50), T(32, -140), S(75), T(34, 130), T(90, -45), S(220)] },
  momiji: { name: 'Momiji Hairpins', biome: 'autumn', seed: 29, grade: 0.085, segs: [
    S(110), T(80, -55), S(40), T(60, 100), S(40), T(55, -95), S(60), T(40, 130), S(70), T(28, -165), S(60), T(28, 165), S(80), T(28, -165),
    S(60), T(30, 165), S(60), T(70, -80), S(120), T(140, 60), T(110, -80), T(90, 85), T(75, -90), S(50), T(45, 115), S(60), T(30, -150),
    S(70), T(30, 150), S(50), T(60, -75), S(210)] },
  yuki: { name: 'Yuki Peak', biome: 'snow', seed: 47, grade: 0.07, segs: [
    S(140), T(140, 50), T(120, -85), S(60), T(100, 80), S(90), T(65, -110), S(70), T(34, 155), S(90), T(34, -150), S(60), T(90, 80),
    S(160), T(170, 55), T(130, -90), T(100, 85), S(70), T(50, -115), S(80), T(36, 145), S(80), T(60, -100), S(40), T(80, 60), S(240)] },
  // кольцо: повороты в сумме 360°, прямые подобраны так, чтобы круг замкнулся; точки повторяются laps раз подряд, поэтому всё остальное считает его обычной дорогой
  ring: { name: 'Hanabi Ring', biome: 'sakura', seed: 71, grade: 0, laps: 3, segs: [
    S(189.7), T(37.9, 95), S(45.1), T(35.4, -65), S(26.7), T(34.6, 150), S(28.9), T(58.8, -40), S(113.2), T(34.4, 130), S(158.8), T(36.1, -90), S(58.8), T(31.5, 180), S(58)] },
};

export function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
const h2 = (x, y, s) => hash(x * 1.37 + y * 57.31 + s * 13.7);
export function noise2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h2(xi, yi, s) * (1 - a) + h2(xi + 1, yi, s) * a) * (1 - b) + (h2(xi, yi + 1, s) * (1 - a) + h2(xi + 1, yi + 1, s) * a) * b;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createTrack(id) {
  const def = TRACKS[id] || TRACKS.sakura;
  // 1. кривизна по длине, сглаженная (плавный вход в поворот)
  let k = [];
  for (const g of def.segs) {
    const len = g[0] === 's' ? g[1] : g[1] * Math.abs(g[2]) * Math.PI / 180, c = g[0] === 's' ? 0 : Math.sign(g[2]) / g[1];
    const n = Math.max(1, Math.round(len / STEP)); for (let i = 0; i < n; i++) k.push(c * len / (n * STEP));
  }
  const loop = def.laps || 0; if (loop) while (k.length % 4) k.splice(40, 0, 0); // отбойники идут по 4 точки
  for (let pass = 0; pass < 2; pass++) k = k.map((_, i) => { let s = 0; for (let j = -4; j <= 4; j++) s += (loop ? k[(i + j + k.length) % k.length] : k[i + j]) || 0; return s / 9; });
  if (loop) { const q = 2 * Math.PI / (k.reduce((a, b) => a + b, 0) * STEP); k = k.map((v) => v * q); }
  // 2. точки оси
  let n = k.length; const P = [];
  let x = 0, z = 0, y = 0, th = 0;
  for (let i = 0; i < n; i++) {
    const s = i * STEP, tight = Math.min(1, Math.abs(k[i]) * 32);
    P.push({ i, s, x, y, z, th, k: k[i], hw: 5.6 + 1.7 * tight, fx: Math.sin(th), fz: -Math.cos(th), rx: Math.cos(th), rz: Math.sin(th), side: { '-1': 'soft', 1: 'soft' }, grade: 0 });
    const edge = smooth(0, 60, s) * smooth(0, 90, (n - i) * STEP);
    const g = def.grade * (0.35 + 0.65 * edge) * (1 + 0.45 * Math.sin(s / 95 + def.seed) + 0.25 * Math.sin(s / 37));
    P[i].grade = g; th += k[i] * STEP; x += Math.sin(th) * STEP; z -= Math.cos(th) * STEP; y -= g * STEP;
  }
  const drop = -y; for (const p of P) p.y += drop + 60; // финиш на высоте 60 м
  if (loop) for (const p of P) { const u = p.i / n, f = u * 2 * Math.PI, L = n * STEP; p.x -= x * u; p.z -= z * u; p.y = 74 + 6 * Math.sin(f + 0.6) + 2.2 * Math.sin(2 * f); p.grade = -(6 * Math.cos(f + 0.6) + 4.4 * Math.cos(2 * f)) * 2 * Math.PI / L; } // остаток невязки разложен по кругу, спуски и подъёмы сходятся
  // 3. сетка высот
  const M = 260; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  x0 = Math.floor((x0 - M) / CELL) * CELL; z0 = Math.floor((z0 - M) / CELL) * CELL;
  const nx = Math.ceil((x1 + M - x0) / CELL) + 1, nz = Math.ceil((z1 + M - z0) / CELL) + 1;
  const W = new Float32Array(nx * nz), H = new Float32Array(nx * nz), D = new Float32Array(nx * nz).fill(1e9), IN = new Float32Array(nx * nz), RY = new Float32Array(nx * nz), HW = new Float32Array(nx * nz);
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
      if (d < D[q]) { D[q] = d; RY[q] = p.y; HW[q] = p.hw; }
    }
  }
  for (let j = 0; j < nz; j++) for (let a = 0; a < nx; a++) {
    const q = j * nx + a, wx = x0 + a * CELL, wz = z0 + j * CELL, far = smooth(12, 70, D[q]);
    let h = W[q] ? H[q] / W[q] : 0;
    h += far * (1 - 0.75 * (W[q] ? IN[q] / W[q] : 0)) * ((noise2(wx / 60, wz / 60, def.seed) - 0.5) * 34 + (noise2(wx / 19, wz / 19, def.seed + 3) - 0.5) * 9);
    if (D[q] < 60) { const t = smooth(HW[q] + 4.5, HW[q] + 15, D[q]); h = (RY[q] - 0.3) * (1 - t) + h * t; }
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
  function heightAt(x, z, pr) {
    pr = pr || project(x, z); const over = Math.max(Math.abs(pr.lat), pr.dist > 12 ? pr.dist : 0) - pr.p.hw;
    if (over <= 1.2 || over < 2.4 && pr.p.side?.[pr.lat > 0 ? 1 : -1] === 'wall') return pr.roadY;
    const t = smooth(1.2, 4, over); return pr.roadY * (1 - t) + terrainAt(x, z) * t;
  }
  // высота земли, как она нарисована (обочина и треугольники рельефа), — чтобы колёса стояли ровно на ней
  function seenAt(x, z, pr) {
    pr = pr || project(x, z); const over = Math.max(Math.abs(pr.lat), pr.dist > 12 ? pr.dist : 0) - pr.p.hw, y = over < 4.1 ? heightAt(x, z, pr) : -1e9; if (over < 1.3 || over < 2.4 && pr.p.side[pr.lat > 0 ? 1 : -1] !== 'soft' && pr.p.side[pr.lat > 0 ? 1 : -1] !== 'open') return y;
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
      let t = raw[i];
      if (t === 'drop') { const blk = Math.floor(i / 22), outer = -Math.sign(P[i].k) === sd && Math.abs(P[i].k) > 0.012; t = !loop && hash(blk * 3.1 + sd * 7 + def.seed) < (outer ? 0.16 : 0.34) && i > 60 ? 'open' : 'rail'; }
      P[i].side[sd] = t;
    }
  }
  // отбойники секциями по 4 точки (8 м)
  const rails = [];
  for (const sd of [-1, 1]) for (let i = 0; i + 4 < n + (loop ? 1 : 0); i += 4) if (P[i].side[sd] === 'rail' && P[i + 3].side[sd] === 'rail') { rails.push({ id: rails.length, i0: i, i1: i + 4, sd, broken: false }); for (let j = i; j < i + 4; j++) P[j].rail = { ...(P[j].rail || {}), [sd]: rails.length - 1 }; }
    else for (let j = i; j < i + 4; j++) if (P[j].side[sd] === 'rail') P[j].side[sd] = 'open';
  // дорожные работы (перекрыта одна полоса) и коробки с бонусами — на спокойных участках, одинаково у всех игроков
  const calm = (a, b) => { for (let i = a; i <= b; i++) if (Math.abs(P[i].k) > 0.007) return false; return true; }, works = [], boxes = [];
  for (let i = 150; i < n - 170 && works.length < 3 && !loop; i++) if (calm(i - 12, i + 14) && hash(i * 1.7 + def.seed) < 0.3) { works.push({ i0: i, i1: i + 11, sd: hash(i * 5.3 + def.seed) < 0.5 ? 1 : -1 }); i += Math.floor(n / 4.2); }
  for (let i = loop ? 60 : 95; i < n - (loop ? 30 : 110); i++) if (Math.abs(P[i].k) < 0.012 && works.every((w) => i < w.i0 - 45 || i > w.i1 + 20)) { for (const l of [-2.1, 2.1]) boxes.push({ i, x: P[i].x + P[i].rx * l, y: P[i].y, z: P[i].z + P[i].rz * l }); i += loop ? 110 : 165; }
  // круги: те же точки ещё раз, с продолжением длины; миру отдаём один круг
  let view = null; if (loop) { P.push({ ...P[0], i: n, s: n * STEP }); view = P.slice(); for (let i = n + 1; i < M0 * loop + 70; i++) P.push({ ...P[i % M0], i, s: i * STEP }); n = P.length; }
  const T = { works, boxes, id, name: def.name, biome: def.biome, seed: def.seed, pts: P, n, length: (n - 1) * STEP, startI: 14, finishI: loop ? M0 * loop + 14 : n - 45, laps: loop, lapN: M0, grid, rails, drop, project, heightAt, seenAt, terrainAt }; if (loop) T.view = { ...T, pts: view, n: M0 + 1, length: M0 * STEP, finishI: 110, loop: true }; return T;
}
