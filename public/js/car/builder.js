import * as THREE from 'three';
// Сборщик: треугольники с автоориентацией, сглаживание по углу, один общий набор вершин.
const _c = new THREE.Color();
const colCache = new Map();
const lin = hex => { let c = colCache.get(hex); if (!c) { _c.set(hex); c = [_c.r, _c.g, _c.b]; colCache.set(hex, c); } return c; };
const WHITE_UV = [.985, .985];
export const CELLS = { // клетки атласа, 0..1: u0,v0,u1,v1
  white: [.98, .98, .99, .99], paint: [.94, .98, .95, .99], accent: [.90, .98, .91, .99],
  plate: [.002, .842, .123, .904], mesh: [.13, .842, .25, .904], ribs: [.26, .842, .38, .904], lens: [.39, .842, .45, .904], lamp: [.46, .842, .52, .904], fan: [.53, .842, .59, .904],
};
export class Builder {
  constructor() { this.t = []; }
  // вершина: [x,y,z,u?,v?]; mat: {col,cell,part,lamp,gloss,line}
  tri(a, b, c, hint, m) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-13) return;
    if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) { const q = b; b = c; c = q; n[0] *= -1; n[1] *= -1; n[2] *= -1; }
    this.t.push({ v: [a, b, c], n, m });
  }
  quad(a, b, c, d, hint, m) { this.tri(a, b, c, hint, m); this.tri(a, c, d, hint, m); }
  grid(rows, hint, mat) { // mat и hint — значение или функция(i,j, середина)
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
      const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1];
      const m = typeof mat === 'function' ? mat(i, j, a, c) : mat; if (!m) continue;
      const h = typeof hint === 'function' ? hint((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2) : hint;
      this.quad(a, b, c, d, h, m);
    }
  }
  // коробка со скосом: центр, размеры, фаска; xf — преобразование точки
  box(cx, cy, cz, sx, sy, sz, m, { bev = 0, xf = null, inside = false, both = false } = {}) {
    const b = Math.min(bev, sx * .45, sy * .45, sz * .45), hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const P = (x, y, z) => { const p = [cx + x, cy + y, cz + z]; return xf ? xf(p) : p; }, C = P(0, 0, 0);
    const S = [-1, 1], f = (pts) => {
      const k = pts.length, q = [0, 0, 0]; for (const p of pts) for (let i = 0; i < 3; i++) q[i] += p[i] / k;
      const h = [q[0] - C[0], q[1] - C[1], q[2] - C[2]], hi = h.map(v => -v);
      const go = hh => { this.tri(pts[0], pts[1], pts[2], hh, m); if (k > 3) this.tri(pts[0], pts[2], pts[3], hh, m); };
      if (!inside || both) go(h); if (inside || both) go(hi);
    };
    for (const s of S) {
      f([P(s * hx, -hy + b, -hz + b), P(s * hx, hy - b, -hz + b), P(s * hx, hy - b, hz - b), P(s * hx, -hy + b, hz - b)]);
      f([P(-hx + b, s * hy, -hz + b), P(hx - b, s * hy, -hz + b), P(hx - b, s * hy, hz - b), P(-hx + b, s * hy, hz - b)]);
      f([P(-hx + b, -hy + b, s * hz), P(hx - b, -hy + b, s * hz), P(hx - b, hy - b, s * hz), P(-hx + b, hy - b, s * hz)]);
      if (b > 0) for (const r of S) {
        f([P(s * hx, r * (hy - b), -hz + b), P(s * (hx - b), r * hy, -hz + b), P(s * (hx - b), r * hy, hz - b), P(s * hx, r * (hy - b), hz - b)]);
        f([P(s * hx, -hy + b, r * (hz - b)), P(s * (hx - b), -hy + b, r * hz), P(s * (hx - b), hy - b, r * hz), P(s * hx, hy - b, r * (hz - b))]);
        f([P(-hx + b, s * hy, r * (hz - b)), P(-hx + b, s * (hy - b), r * hz), P(hx - b, s * (hy - b), r * hz), P(hx - b, s * hy, r * (hz - b))]);
        for (const q of S) f([P(s * hx, r * (hy - b), q * (hz - b)), P(s * (hx - b), r * hy, q * (hz - b)), P(s * (hx - b), r * (hy - b), q * hz)]);
      }
    }
  }
  // тело вращения вокруг оси: prof [[вдоль, радиус]], axis 'x'|'z'
  lathe(prof, seg, center, axis, m, out = 1, arc = Math.PI * 2) {
    const rows = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * arc, c = i === seg && arc > 6.28 ? 1 : Math.cos(a), s = i === seg && arc > 6.28 ? 0 : Math.sin(a);
      rows.push(prof.map(([h, r]) => axis === 'x' ? [center[0] + h, center[1] + r * c, center[2] + r * s] : axis === 'y' ? [center[0] + r * c, center[1] + h, center[2] + r * s] : [center[0] + r * c, center[1] + r * s, center[2] + h])); }
    // подсказка: нормаль профиля слева по ходу * out
    for (let j = 0; j + 1 < prof.length; j++) { const dh = prof[j + 1][0] - prof[j][0], dr = prof[j + 1][1] - prof[j][1];
      const mat = Array.isArray(m) ? m[j] : m; if (!mat) continue;
      for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * arc, c = Math.cos(a), s = Math.sin(a), H = -dr * out, R = dh * out;
        const hint = axis === 'x' ? [H, R * c, R * s] : axis === 'y' ? [R * c, H, R * s] : [R * c, R * s, H];
        this.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], hint, mat); } }
  }
  build(creaseDeg = 33, scaleY = 1) {
    const cc = Math.cos(creaseDeg * Math.PI / 180), at = new Map(), all = new Map();
    const key = p => Math.round(p[0] * 5000) + '_' + Math.round(p[1] * 5000) + '_' + Math.round(p[2] * 5000);
    for (const t of this.t) { const l = Math.hypot(...t.n); t.u = t.n.map(v => v / l); t.k = t.v.map(key); const part = t.m.part || 0;
      t.k.forEach(k => { const kp = k + '|' + part; (at.get(kp) || at.set(kp, []).get(kp)).push(t);
        if (t.m.line !== 0) { const s = all.get(kp) || all.set(kp, [0, 0, 0]).get(kp); s[0] += t.u[0]; s[1] += t.u[1]; s[2] += t.u[2]; } }); }
    const pos = [], nor = [], uv = [], col = [], info = [], sm = [], idx = [], oidx = [], seen = new Map();
    for (const t of this.t) { const m = t.m, part = m.part || 0, c = lin(m.col || '#ffffff');
      const id = t.v.map((p, i) => {
        const kp = t.k[i] + '|' + part; let x = 0, y = 0, z = 0;
        for (const q of at.get(kp)) if (q.u[0] * t.u[0] + q.u[1] * t.u[1] + q.u[2] * t.u[2] > cc) { x += q.n[0]; y += q.n[1]; z += q.n[2]; }
        const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        let U = WHITE_UV[0], V = WHITE_UV[1]; const cell = m.cell && CELLS[m.cell];
        if (cell && p.length > 5) { U = cell[0] + (cell[2] - cell[0]) * p[5]; V = cell[3] + (cell[1] - cell[3]) * p[6]; }
        else if (cell) { U = (cell[0] + cell[2]) / 2; V = (cell[1] + cell[3]) / 2; }
        else if (m.map && p.length > 3) { U = p[3]; V = p[4]; }
        const k = kp + '|' + x.toFixed(2) + y.toFixed(2) + z.toFixed(2) + U.toFixed(4) + V.toFixed(4) + (m.col || '') + (m.lamp || 0) + '|' + (m.gloss ?? 1);
        let n = seen.get(k);
        if (n === undefined) { n = pos.length / 3; seen.set(k, n); pos.push(p[0], p[1], p[2]); nor.push(x, y, z); uv.push(U, V); col.push(...c);
          info.push(part, m.lamp || 0, m.gloss ?? 1, m.noDmg ? 0 : 1);
          const s = all.get(kp) || t.u, sl = Math.hypot(...s) || 1; sm.push(s[0] / sl, s[1] / sl, s[2] / sl); }
        return n; });
      idx.push(...id); if (m.line !== 0) oidx.push(...id); }
    const F = (a, n) => new THREE.Float32BufferAttribute(a, n), g = new THREE.BufferGeometry(), o = new THREE.BufferGeometry();
    const P = F(pos, 3), I = F(info, 4);
    g.setAttribute('position', P); g.setAttribute('normal', F(nor, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('color', F(col, 3)); g.setAttribute('aInfo', I); g.setIndex(idx);
    o.setAttribute('position', P); o.setAttribute('normal', F(sm, 3)); o.setAttribute('aInfo', I); o.setIndex(oidx);
    const bs = new THREE.Sphere(new THREE.Vector3(0, .6, 0), 3.4); g.boundingSphere = bs; o.boundingSphere = bs;
    return { geo: g, line: o };
  }
}
