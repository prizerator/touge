import { Builder } from './builder.js';
import { SPECS } from './specs.js';
// Кузов: обечайка «периметр × высота» + крышка + кабина + накладки по поверхности.
// Части: 0 корпус,1 капот,2 пер.бампер,3 зад.бампер,4/5 зеркала Л/П,6/7 крылья Л/П,8 подъёмные фары,9/10 двери,11 багажник,12 антикрыло,13 глушитель,14/15 передние суппорты
export const ATLAS = { strip: [2, 418, 838], top: [842, 1702], y0: .1, y1: 1.0, hx: 1.0 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const DARK = '#15161c', TRIM = '#24262e', GREY = '#4a4d57', CHROME = '#d9dee6';

function curve(keys, x) { // монотонный кубический интерполянт
  const n = keys.length; if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (x > keys[i + 1][0]) i++;
  const d = k => (keys[k + 1][1] - keys[k][1]) / (keys[k + 1][0] - keys[k][0]);
  const m = k => { if (k === 0) return d(0); if (k === n - 1) return d(n - 2); const a = d(k - 1), b = d(k); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = keys[i + 1][0] - keys[i][0], t = (x - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * keys[i + 1][1] + (t3 - t2) * h * m(i + 1);
}

export function makeShape(type, kit) {
  const S = SPECS[type], hl = S.L / 2, R = .31, Ra = .362, yc = .315;
  const dense = [], N = 500;
  for (let i = 0; i <= N; i++) { // от центра кормы к центру носа, правая сторона
    const t = i / N * Math.PI, c = Math.sin(t), s = Math.cos(t);
    dense.push([S.W * Math.pow(Math.abs(c), 2 / S.n), hl * Math.sign(s) * Math.pow(Math.abs(s), 2 / S.m), 0]);
  }
  dense[0][0] = dense[N][0] = 0;
  for (let i = 1; i <= N; i++) dense[i][2] = dense[i - 1][2] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]);
  const len = dense[N][2];
  const at = (s) => { // точка плана и нормаль
    s = clamp(s, 0, len); let a = 0, b = N; while (b - a > 1) { const k = (a + b) >> 1; if (dense[k][2] <= s) a = k; else b = k; }
    const A = dense[a], B = dense[b], t = (s - A[2]) / (B[2] - A[2] || 1);
    const p = dense[Math.max(0, a - 3)], q = dense[Math.min(N, b + 3)]; let nx = -(q[1] - p[1]), nz = q[0] - p[0];
    if (s < 1e-5 || s > len - 1e-5) { nx = 0; nz = s < 1 ? 1 : -1; }
    const l = Math.hypot(nx, nz); return { x: lerp(A[0], B[0], t), z: lerp(A[1], B[1], t), nx: nx / l, nz: nz / l };
  };
  const sz = z => { let a = 0, b = N; while (b - a > 1) { const k = (a + b) >> 1; if (dense[k][1] >= z) a = k; else b = k; } const A = dense[a], B = dense[b]; return lerp(A[2], B[2], clamp((z - A[1]) / (B[1] - A[1] || 1), 0, 1)); };
  const yT = z => curve(S.top, z);
  const flareA = kit === 'aero' ? .032 : .018;
  const ridgeF = .7;
  const prof = (z, nx, nz, y) => {
    const top = yT(z), side = nx * nx, end = nz * nz; let o = 0;
    if (y < .45) o -= (.035 * side + .02) * ((.45 - y) / .28) ** 2; else o -= .05 * side * ((y - .45) / .4) ** 1.6;
    if (y > .45) o -= (nz < 0 ? S.lean : S.leanR) * end * end * (y - .45) * (nz < 0 ? 1.1 : .8);
    const f = (y - .17) / (top - .17); o += S.ridge * Math.max(0, 1 - Math.abs(f - ridgeF) / .06) * side;
    const d = Math.max(0, top - y); if (d < S.rr) o -= S.rr * (1 - Math.sqrt(Math.max(0, 1 - ((S.rr - d) / S.rr) ** 2)));
    if (S.hip) o += S.hip * side * (Math.exp(-(((z - S.zR) / .5) ** 2)) + .45 * Math.exp(-(((z - S.zF) / .42) ** 2)) - .35 * Math.exp(-(((z - (S.zF + S.zR) / 2) / .5) ** 2))) * smooth(.2, .5, y);
    for (const zc of [S.zF, S.zR]) { const e = (Math.hypot(z - zc, y - yc) - Ra) / .13; if (e < 1) o += flareA * (1 - Math.max(0, e)) ** 2 * side; }
    return o;
  };
  const wall = (sd, s, y, off = 0) => {
    const p = at(s); y = Math.min(y, yT(p.z)); const o = prof(p.z, p.nx, p.nz, y) + off;
    return [(p.x + p.nx * o) * sd, y, p.z + p.nz * o, s / len, 0];
  };
  const mapWall = (p, sd) => { const A = ATLAS, st = sd > 0 ? A.strip[0] : A.strip[1]; p[4] = (st + (A.y1 - p[1]) / (A.y1 - A.y0) * 414) / 2048; return p; };
  const mapTop = p => { p[3] = clamp((p[2] + hl) / S.L, .001, .999); p[4] = (ATLAS.top[0] + (p[0] / ATLAS.hx * .5 + .5) * 860) / 2048; return p; };
  const g = S.gh, crownAt = z => S.crown * smooth(-hl + .05, -hl + .7, z) * (1 - smooth(hl - .5, hl - .02, z));
  const capY = (x, z) => {
    const w = at(sz(clamp(z, -hl + .02, hl - .02))).x - S.rr || .1; const f = clamp(Math.abs(x) / Math.max(w, .3), 0, 1);
    let y = yT(z) + crownAt(z) * (1 - f * f);
    if (type === 'kaze') y += .022 * smooth(.42, .3, Math.abs(x)) * smooth(-2.1, -1.7, z) * smooth(-.5, -.8, z);
    if (type === 'oni') y += .018 * smooth(.3, .26, Math.abs(x)) * smooth(-2.2, -1.8, z) * smooth(-.5, -.75, z);
    if (type === 'kuma') y += .05 * smooth(.27, .2, Math.abs(x)) * smooth(-1.75, -1.62, z) * smooth(-.62, -1.1, z);
    return y;
  };
  // кабина: уровень t 0..1, inset, столбец [вид, доля]
  const roofY = z => S.H - g.rake * (z - (g.z2 + g.z3) / 2) ** 2;
  const gh = (sd, t, ins, col, off = 0) => {
    const e = Math.pow(t, .94), zf = lerp(g.z1, g.z2, e) + ins * .8, zr = lerp(g.z4, g.z3, type === 'hachi' ? Math.pow(t, 1.25) : e) - ins * .8;
    const w = lerp(g.wb, g.wr, Math.pow(t, 1.12)) - ins, zc = (zf + zr) / 2, H = (zr - zf) / 2; let x, z;
    if (col[0] === 'S') { z = zc + col[1] * H; x = w * Math.pow(1 - Math.pow(Math.abs(col[1]), g.m), 1 / g.n); }
    else { x = col[1] * w; z = zc + (col[0] === 'F' ? -1 : 1) * H * Math.pow(1 - Math.pow(col[1], g.n), 1 / g.m); }
    if (off) { if (col[0] === 'S') x += off; else z += (col[0] === 'F' ? -off : off); }
    const y = lerp(capY(x, z) - .03, roofY(z) - Math.sqrt(Math.max(0, .05 * .05 - (.05 - ins) ** 2)) * 0 - ins * .0, t);
    return [x * sd, y + (off && col[0] !== 'S' ? off * .5 : 0), z];
  };
  return { S, type, kit, hl, R, Ra, yc, len, at, sz, yT, wall, mapWall, mapTop, capY, roofY, gh, prof };
}

export function buildBody(cfg, bare = false) { // bare — без сидений и водителя: в гараже там подробный салон
  const M = makeShape(cfg.type, cfg.kit), { S, hl, Ra, yc, len, at, sz, yT, wall, mapWall, mapTop, capY, gh } = M, g = S.gh;
  const B = new Builder(), G = new Builder(), kit = cfg.kit, type = cfg.type;
  const paint = { map: 1 }, dark = { col: DARK, gloss: 0, line: 0 }, sides = f => { f(1); f(-1); };
  const FENDER = sd => sd > 0 ? 7 : 6, MIRR = sd => sd > 0 ? 5 : 4, DOOR = sd => sd > 0 ? 10 : 9, zD1 = S.doors[0][1], zTr = g.z4 + .05, ACC = { cell: 'accent' };
  const sArchF = sz(S.zF - Ra - .012), sArchR = sz(S.zR + Ra + .012), zDoor = S.doors[0][0], zHood = g.z1 - .03;
  const zc0 = g.z1 + .22, zc1 = g.z4 - (type === 'hachi' ? .3 : .2);

  // --- станции периметра
  const st = [], hard = [];
  for (const zc of [S.zF, S.zR]) { for (let i = 0; i <= 14; i++) hard.push(sz(zc + Ra * Math.cos(i / 14 * Math.PI))); hard.push(sz(zc + Ra + .003), sz(zc - Ra - .003)); }
  hard.push(sz(zHood), sz(zDoor), sz(zD1), ...(zTr < hl - .15 ? [sz(zTr)] : []), sz(zc0), sz(zc1), 0, len, sArchF, sArchR);
  st.push(...hard);
  for (let s = 0; s < len;) { const p = at(s), step = Math.abs(p.nz) > .25 ? .075 : .115; s += step; if (hard.every(h => Math.abs(h - s) > .035)) st.push(s); }
  st.sort((a, b) => a - b); for (let i = st.length - 1; i > 0; i--) if (st[i] - st[i - 1] < 1e-4) st.splice(i, 1);
  const inArch = (s) => { const p = at(s); if (Math.abs(p.nx) < .5) return null; for (const zc of [S.zF, S.zR]) if (Math.abs(p.z - zc) <= Ra + 5e-4) return zc; return null; };
  const low = s => {
    const p = at(s), zc = inArch(s); if (zc !== null) return yc + Math.sqrt(Math.max(0, Ra * Ra - (p.z - zc) ** 2));
    if (s >= sArchF - 1e-4) return S.bumpF.y1 - .02; if (s <= sArchR + 1e-4) return S.bumpR.y1 - .02; return .17;
  };
  const fr = [0, .1, .22, .34, .46, .57, .64, .7, .76];
  const levels = s => { const top = yT(at(s).z), lo = low(s), a = fr.map(f => .17 + (top - .17) * f), rr = S.rr;
    a.push(top - rr, top - rr * .62, top - rr * .29); if (rr > .035) a.push(top - rr * .08); a.push(top); return a.map(y => Math.max(y, lo)); };

  // --- борта и крышка
  const coreW = .5;
  sides(sd => {
    const out = (x, y, z) => { const q = at(sz(z)); return Math.abs(z) > hl - .3 ? [x * .6, .25, z > 0 ? 2 : -2] : [sd, .25, 0]; };
    const rows = st.map(s => levels(s).map(y => mapWall(wall(sd, s, y), sd)));
    B.grid(rows, out, (i, j, a, c) => { const s = (st[i] + st[i + 1]) / 2, z = at(s).z; if (st[i + 1] - st[i] < .004 && inArch(s) === null) { /* торец арки */ }
      return { map: 1, part: z < zDoor && s < sArchF - .0 && z > S.zF - Ra - .02 ? FENDER(sd) : z > zDoor && z < zD1 && j >= 1 ? DOOR(sd) : 0 }; });
    const inner = z => { if (z <= zc0 - 1e-3 || z >= zc1 + 1e-3) return 0; return Math.max(.2, g.wb - .05); };
    const cols = [1, .93, .86, .66, .4, .2, 0];
    const cap = st.map((s, i) => { const e = rows[i][rows[i].length - 1], x = Math.abs(e[0]), z = e[2], fi = x > 0 ? inner(at(s).z) / x : 0;
      return cols.map((f, k) => { const xx = x * (fi > 0 ? lerp(fi, 1, f) : f); return mapTop([xx * sd, k === 0 ? e[1] : e[1] + capY(xx, z) - yT(z), z]); }); });
    B.grid(cap, [0, 1, 0], (i, j) => { const z = (at(st[i]).z + at(st[i + 1]).z) / 2;
      return { map: 1, line: j < 4 ? 1 : 0, part: z < zHood ? (j >= 2 ? 1 : (z > S.zF - Ra - .02 ? FENDER(sd) : 0)) : z > zTr && j >= 2 ? 11 : 0 }; });
    // арки: губа, ниша
    for (const zc of [S.zF, S.zR]) {
      const as = st.filter(s => inArch(s) === zc), P = [], cx = S.W - .02;
      const pts = [[as[0], .17], ...as.map(s => [s, low(s)]), [as[as.length - 1], .17]];
      for (const [s, y] of pts) { const p = wall(sd, s, y); P.push([p, [p[0] - sd * .035, y, p[2]], [sd * coreW, y, p[2]]]); }
      B.grid(P, (x, y, z) => [0, yc - y, zc - z], (i, j) => ({ col: j ? DARK : '#2a2c35', gloss: 0, line: j ? 0 : 1, part: zc === S.zF && j === 0 ? FENDER(sd) : 0 }));
      B.grid(P.map(r => [r[2], [r[2][0], .17, r[2][2]]]), [sd, 0, 0], dark);
      if (kit === 'wide') { // накладные расширители
        const rw = Math.min(.09, yT(zc) - yc - Ra - .015), ring = [];
        for (let i = 0; i <= 14; i++) { const a = (-.1 + i / 14 * 1.2) * Math.PI, pr = [[-.008, -.02], [-.008, .07], [.012, .078], [rw * .8, .062], [rw, .045], [rw, -.01]];
          ring.push(pr.map(([dr, off]) => { const r = Ra + dr, z = zc - r * Math.cos(a), y = Math.max(.17, yc + r * Math.sin(a)), p = wall(sd, sz(z), y); return [p[0] + sd * off, y, p[2], 0, 0, .5, .5]; })); }
        const ctr = [0, 0, 0], hint = (x, y, z) => [sd * .5, (y - yc) * .3, (z - zc) * .3];
        B.grid(ring, (x, y, z) => { const r = Math.hypot(y - yc, z - zc); return r < Ra - .004 ? [0, yc - y, zc - z] : r > Ra + rw - .002 ? [0, y - yc, z - zc] : hint(x, y, z); }, (i, j) => ({ cell: 'accent', line: j === 0 || j === 2 ? 0 : 1, part: zc === S.zF ? FENDER(sd) : 0 }));
        for (let i = 0; i < 5; i++) { const a = (.12 + i * .19) * Math.PI, r = Ra + rw * .72, z = zc - r * Math.cos(a), y = yc + r * Math.sin(a), p = wall(sd, sz(z), y);
          B.box(p[0] + sd * .064, y, z, .012, .02, .02, { col: '#30323b', line: 0, part: zc === S.zF ? FENDER(sd) : 0 }); }
      }
    }
    // днище
    B.grid(st.map(s => { const p = at(s), a = inArch(s) !== null ? coreW : Math.max(0, Math.abs(wall(1, s, .19)[0]) - .004); const y = s < sArchR ? S.bumpR.y0 + .05 : s > sArchF ? S.bumpF.y0 + .06 : .25; return [[a * sd, y, p.z * .992], [0, y, p.z * .992]]; }), [0, -1, 0], { ...dark, col: '#2c2f39' });
    // силовая структура под бамперами
    for (const [a, b] of [[0, sArchR], [sArchF, len]]) { const ss = st.filter(s => s >= a - 1e-4 && s <= b + 1e-4);
      B.grid(ss.map(s => [.2, .34, .44, .56].map((y, k) => wall(sd, s, y, k === 1 || k === 2 ? -.05 : -.1))), out, (i, j) => ({ col: j === 1 ? '#8b909c' : DARK, gloss: .2, line: 0 })); }
  });

  // --- накладка по поверхности борта: углы [s,y] ×4 (s0y0,s1y0,s1y1,s0y1)
  const patch = (sd, c, o) => {
    const { off = .012, base = -.02, nu = 4, r = .012, open = 0 } = o;
    const w = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), h = Math.hypot(c[3][0] - c[0][0], c[3][1] - c[0][1]);
    const rx = clamp(2 * r / w, 0, 1), ry = clamp(2 * r / h, 0, 1), bs = r > 0 ? (r > h * .4 ? [0, .22, .58, 1] : [0, .3, 1]) : [];
    const rowsB = r > 0 ? [...bs.map(k => -1 + ry * (1 - Math.cos(k * Math.PI / 2))), ...(ry < .95 && h > .2 ? [0] : []), ...bs.slice().reverse().map(k => 1 - ry * (1 - Math.cos(k * Math.PI / 2)))] : [-1, 1];
    const uniq = rowsB.filter((v, i) => !i || v - rowsB[i - 1] > 1e-4);
    const P = (a, b, of) => { const u = (a + 1) / 2, v = (b + 1) / 2, s0 = lerp(c[0][0], c[3][0], v), s1 = lerp(c[1][0], c[2][0], v), y0 = lerp(c[0][1], c[1][1], u), y1 = lerp(c[3][1], c[2][1], u);
      const y = lerp(y0, y1, v), p = wall(sd, lerp(s0, s1, u), y, of); mapWall(p, sd); p[5] = sd > 0 ? u : 1 - u; p[6] = v; return p; };
    const shr = b => { const k = (Math.abs(b) - (1 - ry)) / (ry || 1); return k > 0 ? rx * (1 - Math.sqrt(Math.max(0, 1 - k * k))) : 0; };
    const F = [], ends = [[], []];
    for (const b of uniq) { const k = shr(b), row = []; for (let i = 0; i <= nu; i++) { let a = -1 + 2 * i / nu; if (open !== 1 || a > 0) a = a > 0 && open !== 2 ? a * (1 - k) : a < 0 && open !== 1 ? a * (1 - k) : a; row.push([a, b]); } F.push(row); }
    const mid = P(0, 0, off), q = at((c[0][0] + c[1][0]) / 2), hint = [q.nx * sd, .02, q.nz];
    const m = { ...o.m }, em = { col: DARK, gloss: .3, ...(o.edge || {}), part: m.part, line: m.line };
    B.grid(F.map(rw => rw.map(([a, b]) => P(a, b, off))), hint, m);
    const loop = [...F[0], ...F.slice(1).map(rw => rw[nu]), ...F[F.length - 1].slice(0, -1).reverse(), ...F.slice(0, -1).reverse().map(rw => rw[0])];
    for (let i = 0; i + 1 < loop.length; i++) { const A = loop[i], C = loop[i + 1]; if (open === 1 && A[0] < -.999 && C[0] < -.999) continue; if (open === 2 && A[0] > .999 && C[0] > .999) continue;
      const p = P(...A, off), t = P(...C, off), p2 = P(...A, base), t2 = P(...C, base); B.quad(p, t, t2, p2, [(p[0] + t[0]) / 2 - mid[0], (p[1] + t[1]) / 2 - mid[1], (p[2] + t[2]) / 2 - mid[2]], em); }
    return mid;
  };
  const fx = x => len - x, rect = (a, b, y0, y1, sk = 0) => [[a, y0], [b, y0], [b + sk, y1], [a + sk, y1]];
  const heads = [], tails = [], pipes = [];
  // --- бамперы
  const bumper = (front) => {
    const b = front ? S.bumpF : S.bumpR, part = front ? 2 : 3, aero = kit !== 'stock', y0 = b.y0 - (aero ? .05 : 0), y1 = b.y1, o = b.off;
    const ss = front ? st.filter(s => s >= sArchF - 1e-4) : st.filter(s => s <= sArchR + 1e-4), ym = lerp(y0, y1, .5);
    const pr = [[y0 + .01, -.12], [y0, aero ? .012 : -.01], [y0 + .035, o + (aero ? .016 : 0)], [ym - .02, o + (aero ? .004 : 0)], [ym, o], [y1 - .05, o], [y1 - .02, o - .004], [y1, o - .014], [y1 + .001, -.035]];
    sides(sd => {
      B.grid(ss.map(s => pr.map(([y, of]) => mapWall(wall(sd, s, y, of), sd))), (x, y, z) => y > y1 - .004 ? [0, 1, 0] : y < y0 + .006 ? [0, -1, 0] : Math.abs(at(sz(z)).nx) > .8 ? [sd, 0, 0] : [x * .4, 0, front ? -1 : 1],
        (i, j) => (b.black && j >= 4) || j === 0 ? { col: TRIM, gloss: .35, part } : j === 1 && !aero ? { cell: 'accent', part } : { map: 1, part });
      // торец у арки
      const e = front ? sArchF : sArchR; B.grid([pr.map(([y, of]) => wall(sd, e, y, of)), pr.map(([y]) => wall(sd, e, y, -.12))], [0, 0, front ? 1 : -1], { col: DARK, gloss: 0, part, line: 0 });
      if (front) {
        const mw = type === 'rei' ? .44 : .36, my0 = y0 + .05, my1 = ym + (b.black ? -.02 : .0);
        patch(sd, rect(fx(mw), len, my0, my1), { off: o + .012 + (aero ? .014 : 0), open: 2, nu: 5, r: .03, m: { cell: 'mesh', gloss: 0, part, line: 0 } });
        if (type === 'rei') patch(sd, rect(fx(.76), fx(.52), my0, my1), { off: o + .012 + (aero ? .014 : 0), nu: 3, r: .03, m: { col: DARK, gloss: 0, part, line: 0 } });
        else patch(sd, rect(fx(.68), fx(.46), my0 + .015, my1 - .005), { off: o + .012 + (aero ? .014 : 0), nu: 3, r: .02, m: aero ? { cell: 'mesh', gloss: 0, part, line: 0 } : { col: type === 'oni' ? '#ffe28a' : '#f3f0dc', cell: 'lens', part, line: 0 } });
        patch(sd, type === 'rei' ? rect(fx(.8), fx(.6), my1 + .03, my1 + .07) : rect(fx(.74), fx(.46), y1 - .075, y1 - .035), { off: o + .008, nu: 3, r: .012, m: { col: '#ff9d2e', cell: 'ribs', part, line: 0 } });
        if (aero) { // губа и канарды
          B.grid(ss.map(s => { const sideK = 1 - Math.abs(at(s).nx) * .7; return [[y0 + .012, -.03], [y0 + .012, .07 * sideK], [y0 - .008, .07 * sideK], [y0 - .008, -.1]].map(([y, of]) => wall(sd, s, y, of)); }), (x, y) => y > y0 + .008 ? [0, 1, 0] : y < y0 - .004 ? [0, -1, 0] : [x * .3, 0, -1], { cell: 'accent', part });
          if (kit === 'wide') for (const yy of [.3, .4]) { const s0 = sArchF + .05, s1 = sArchF + .32, n = 4, r1 = [], r2 = []; for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), y = yy + .06 * (1 - i / n), of = o + .012 + .07 * (1 - i / n) + .012; r1.push(wall(sd, s, y, 0)); r2.push(wall(sd, s, y, of)); }
            B.grid([r1, r2], [0, 1, 0], { cell: 'accent', part }); B.grid([r1, r2].map(r => r.map(p => [p[0], p[1] - .008, p[2]])), [0, -1, 0], { cell: 'accent', part }); }
        }
      } else {
        patch(sd, rect(0, .2, S.plateLow ? y0 + .06 : ym - .05, S.plateLow ? y0 + .17 : ym + .075), { off: o + .01, open: 1, nu: 2, r: .012, m: { col: DARK, gloss: 0, part, line: 0 } });
        if (aero) { B.grid([0, .2, .4, .58].map(x => [[x * sd, y0 + .1, hl + .0], [x * sd, y0 - .005, hl + .03], [x * sd, y0 - .02, hl - .25]]), (x, y, z) => [0, -1, .8], { col: TRIM, gloss: .3, part });
          for (const x of [.1, .3, .5]) B.box(x * sd, y0 + .02, hl - .04, .012, .1, .2, { col: DARK, gloss: .2, part, line: 0 }); }
        patch(sd, rect(.6, .72, ym + .0, ym + .05), { off: o + .008, nu: 2, r: .01, m: { col: '#d8232c', cell: 'ribs', part, line: 0 } });
      }
    });
    // номер
    const py = front ? y0 + .1 : (S.plateLow ? y0 + .115 : ym + .012), pz = wall(1, front ? len : 0, py, o + (aero && front ? .034 : .02))[2], f = front ? -1 : 1, hw = .165, hh = .062, px = 0;
    const V = (x, y, u, v, dz = 0) => [px + x, py + y, pz + f * (.013 + dz), 0, 0, u, v], pm = { cell: 'plate', part, line: 0, gloss: .4 };
    B.quad(V(-hw * f, -hh, 0, 0), V(hw * f, -hh, 1, 0), V(hw * f, hh, 1, 1), V(-hw * f, hh, 0, 1), [0, 0, f], pm);
    B.box(px, py, pz - f * .008, hw * 2 + .012, hh * 2 + .012, .024, { col: GREY, part, line: 0 });
  };
  bumper(true); bumper(false);

  // --- лицо и корма
  sides(sd => {
    const yb = S.bumpF.y1 + .012, yn = yT(-hl) - S.rr * .6, L = sd > 0 ? 2 : 1, T = sd > 0 ? 4 : 3, ST = sd > 0 ? 6 : 5, lens = { cell: 'lens', lamp: L, line: 0 };
    const black = (a, b, y0, y1, r = .015, op = 0, off = .006, nu = 5) => patch(sd, rect(a, b, y0, y1), { off, open: op, nu, r, m: { col: DARK, gloss: .15, line: 0 } });
    const head = (c, o) => { const p = patch(sd, c, { nu: 3, off: .014, base: -.01, edge: { col: CHROME }, ...o, m: { ...lens, ...(o.m || {}) } }); heads.push([...p.slice(0, 3), L, o.glow || 1]); };
    const t = S.head.type;
    if (t === 'pop') { // hachi: щель решётки + коробочки фар
      black(fx(.72), len, yb + .02, yn - .025, .02, 2); patch(sd, rect(fx(.36), len, yb + .035, yn - .04), { off: .012, open: 2, nu: 3, r: .008, m: { cell: 'mesh', gloss: .2, line: 0 } });
      patch(sd, rect(fx(.7), fx(.42), yb + .04, yn - .045), { off: .014, nu: 3, r: .01, m: { col: '#f4ead0', cell: 'ribs', line: 0 } });
      const cx = .53 * sd, z = -hl + .27, yy = capY(.53, z), m = { cell: 'paint', part: 8 };
      B.box(cx, yy + .045, z, .3, .17, .24, m, { bev: .022, xf: p => { p[1] += (p[2] - z) * .22; p[2] += (p[1] - yy) * .12 * (p[2] < z ? 1 : 0); return p; } });
      const V = (a, b, d = 0) => [cx + a, yy + .05 + b - .026, z - .121 - d + (b + .045) * .12, 0, 0, a / .24 + .5, b / .125 + .5];
      const fr = (hw, hh, d, mm) => B.quad(V(-hw, -hh, d), V(hw, -hh, d), V(hw, hh, d), V(-hw, hh, d), [0, 0, -1], mm);
      fr(.128, .068, .004, { col: DARK, part: 8, line: 0, gloss: .2 }); fr(.112, .054, .008, { ...lens, part: 8 });
      heads.push([cx, yy + .03, z - .14, L, 1]);
    } else if (t === 'slim') {
      black(fx(.8), len, yb + .008, yn - .008, .02, 2, .006, 8);
      head(rect(fx(.79), fx(.46), yb + .02, yn - .018), { nu: 5, r: .014 }); patch(sd, rect(fx(.42), len, yb + .022, yn - .024), { off: .012, open: 2, nu: 3, r: .01, m: { cell: 'mesh', gloss: .2, line: 0 } });
      patch(sd, rect(fx(1.02), fx(.84), yb + .015, yn - .012), { off: .01, nu: 3, r: .012, m: { col: '#ff9d2e', cell: 'ribs', line: 0 } });
    } else if (t === 'slant') {
      const y0 = yT(-hl) - .105; patch(sd, [[fx(.84), y0 + .062], [fx(.38), y0], [fx(.42), y0 + .05], [fx(.86), y0 + .145]], { off: .006, nu: 6, r: .012, m: { col: DARK, gloss: .3, line: 0 } });
      head([[fx(.81), y0 + .071], [fx(.43), y0 + .012], [fx(.46), y0 + .045], [fx(.83), y0 + .13]], { nu: 6, r: .01, off: .013 });
    } else if (t === 'round') { // mame: большие круглые глаза и щель решётки
      const cy = (yb + yn) / 2 + .004, r = Math.min(.092, (yn - yb) / 2 - .012), cx = .5;
      patch(sd, rect(fx(cx + r + .014), fx(cx - r - .014), cy - r - .014, cy + r + .014), { off: .012, nu: 8, r: r + .014, m: { col: CHROME, line: 0 } }); head(rect(fx(cx + r), fx(cx - r), cy - r, cy + r), { nu: 8, r, off: .026, m: { cell: 'lamp' } });
      black(fx(.36), len, cy - .045, cy + .045, .02, 2, .008, 3); for (const d of [-.022, .012]) patch(sd, rect(fx(.34), len, cy + d, cy + d + .01), { off: .014, open: 2, nu: 2, r: 0, m: { col: CHROME, line: 0 } });
      patch(sd, rect(fx(.7), fx(.625), cy - .035, cy + .035), { off: .014, nu: 3, r: .034, m: { col: '#ff9d2e', cell: 'ribs', line: 0 } });
    } else if (t === 'muscle') { // kuma: широкая утопленная решётка, 4 круга
      black(fx(.86), len, yb + .004, yn - .006, .03, 2, .006, 8); const cy = (yb + yn) / 2, r = (yn - yb) / 2 - .02;
      for (const x of [.72, .72 - r * 2.3]) { patch(sd, rect(fx(x + r + .01), fx(x - r - .01), cy - r - .01, cy + r + .01), { off: .012, nu: 6, r: r + .01, m: { col: '#8d94a1', line: 0 } }); head(rect(fx(x + r), fx(x - r), cy - r, cy + r), { nu: 6, r, off: .022, glow: .8, m: { cell: 'lamp' } }); }
      patch(sd, rect(fx(.72 - r * 3.6), len, yb + .025, yn - .025), { off: .012, open: 2, nu: 3, r: .01, m: { cell: 'mesh', gloss: .2, line: 0 } }); if (sd > 0) patch(sd, rect(fx(.09), fx(-.0) - .001, cy - .03, cy + .03), { off: .024, nu: 1, r: .008, m: { ...ACC, line: 0 } });
    } else { // quad
      black(fx(.8), len, yb + .005, yn - .008, .012, 2, .006, 8);
      const cy = (yb + yn) / 2, r = (yn - yb) / 2 - .018;
      for (const x of [.68, .68 - r * 2.25]) { patch(sd, rect(fx(x + r + .008), fx(x - r - .008), cy - r - .008, cy + r + .008), { off: .013, nu: 6, r: r + .008, m: { col: CHROME, line: 0 } }); head(rect(fx(x + r), fx(x - r), cy - r, cy + r), { nu: 6, r, off: .02, glow: .75, m: { cell: 'lamp' } }); }
      const gx = .68 - r * 3.6; for (let i = 0; i < 4; i++) { const y = lerp(yb + .03, yn - .035, i / 3); patch(sd, rect(fx(gx), len, y - .007, y + .007), { off: .02, open: 2, nu: 2, r: 0, m: { col: i === 1 || i === 2 ? '#9aa1ad' : CHROME, line: 0 } }); }
      patch(sd, rect(fx(1.03), fx(.83), yb + .02, yn - .02), { off: .01, nu: 3, r: .01, m: { col: '#ff9d2e', cell: 'ribs', line: 0 } });
    }
    // корма
    const rb = S.bumpR.y1 + .02, rt = yT(hl) - S.rr - .012, tail = (c, o = {}) => { const p = patch(sd, c, { nu: 4, off: .014, base: -.01, r: .012, ...o, m: { cell: 'ribs', line: 0, col: '#d41c26', lamp: T, ...(o.m || {}) } }); if (!o.noglow) tails.push([...p.slice(0, 3), T]); };
    const tt = S.tail.type, amber = '#ff9d2e', white = '#f1f1ec';
    if (tt === 'bar') { black(0, .78, rb, rt, .02, 1, .006, 8); tail(rect(.36, .62, rb + .025, rt - .02)); tail(rect(.6, .76, rb + .025, rt - .02), { m: { lamp: ST, col: '#b8141f' }, noglow: 1 }); patch(sd, rect(.36, .6, rb + .028, rb + .075), { off: .017, nu: 2, r: 0, m: { col: amber, cell: 'ribs', line: 0 } }); patch(sd, rect(.26, .345, rb + .03, rt - .03), { off: .014, nu: 2, r: .01, m: { col: white, cell: 'ribs', line: 0 } }); }
    else if (tt === 'wide') { black(0, .82, rb, rt, .02, 1, .006, 8); tail(rect(0, .4, rb + .03, rt - .03), { open: 1, noglow: 1, m: { lamp: T } }); tail(rect(.42, .79, rb + .02, rt - .1), { m: { lamp: ST } }); tail(rect(.42, .79, rt - .085, rt - .018), { m: { lamp: T } }); patch(sd, rect(.64, .79, rb + .02, rb + .06), { off: .018, nu: 2, r: 0, m: { col: amber, cell: 'ribs', line: 0 } }); }
    else if (tt === 'round') { black(0, .76, rb - .0, rt, .05, 1, .006, 8); const cy = (rb + rt) / 2, r = Math.min(.082, (rt - rb) / 2 - .012);
      for (const [x, l] of [[.61, T], [.61 - r * 2.3, ST]]) { patch(sd, rect(x - r - .007, x + r + .007, cy - r - .007, cy + r + .007), { off: .012, nu: 6, r: r + .007, m: { col: '#6b707b', line: 0 } }); tail(rect(x - r, x + r, cy - r, cy + r), { r, nu: 6, off: .02, m: { lamp: l } }); patch(sd, rect(x - r * .36, x + r * .36, cy - r * .36, cy + r * .36), { off: .025, nu: 4, r: r * .36, m: { col: l === T ? amber : white, cell: 'lens', line: 0 } }); } }
    else if (tt === 'vert') { tail(rect(.53, .67, (rb + rt) / 2 - .02, rt)); tail(rect(.53, .67, rb + .055, (rb + rt) / 2 - .03), { m: { lamp: ST } }); patch(sd, rect(.53, .67, rb, rb + .045), { off: .014, nu: 3, r: .01, m: { col: amber, cell: 'ribs', line: 0 } }); if (sd > 0) patch(sd, rect(.02, .3, rt - .06, rt - .02), { off: .012, nu: 2, r: .01, m: { col: TRIM, line: 0 } }); }
    else if (tt === 'slots') { black(0, .86, rb, rt, .03, 1, .006, 8); for (let i = 0; i < 3; i++) { const x = .4 + i * .15; tail(rect(x, x + .115, rb + .025, rt - .025), { nu: 2, r: .02, noglow: i !== 1, m: { lamp: i === 1 ? T : ST } }); } patch(sd, rect(.26, .36, rb + .05, rt - .05), { off: .014, nu: 2, r: .015, m: { col: white, cell: 'ribs', line: 0 } }); }
    else { black(.3, .83, rb, rt, .012, 0, .006, 8); tail(rect(.5, .8, rb + .022, (rb + rt) / 2 + .01), { m: { lamp: ST } }); tail(rect(.5, .8, (rb + rt) / 2 + .022, rt - .02)); patch(sd, rect(.33, .485, (rb + rt) / 2 + .022, rt - .02), { off: .014, nu: 2, r: .01, m: { col: amber, cell: 'ribs', line: 0 } }); patch(sd, rect(.33, .485, rb + .022, (rb + rt) / 2 + .01), { off: .014, nu: 2, r: .01, m: { col: white, cell: 'ribs', line: 0 } }); }
    // борт: молдинг, ручки, поворотник, порог
    if (S.mould) { const zz = S.doors.length > 1 ? [S.zR - Ra - .05, zD1, zDoor, S.zF + Ra + .05] : [S.zR - Ra - .05, zD1, zDoor, S.zF + Ra + .05]; for (let i = 0; i < 3; i++) patch(sd, rect(sz(zz[i]) + .004, sz(zz[i + 1]) - .004, .47, .505), { off: .012, nu: 6, r: 0, m: { col: TRIM, gloss: .3, line: 0, part: i === 2 ? FENDER(sd) : i === 1 && S.doors.length < 2 ? DOOR(sd) : 0 } }); }
    for (const [a, b] of S.doors) { const z = b - .13, y = yT(z) * .84, part = b === zD1 ? DOOR(sd) : 0; patch(sd, rect(sz(z + .085), sz(z - .085), y - .012, y + .044), { off: .004, nu: 2, r: .012, m: { col: '#0c0d12', gloss: 0, line: 0, part } }); patch(sd, rect(sz(z + .07), sz(z - .07), y, y + .032), { off: .014, nu: 3, r: .01, m: { ...(type === 'oni' || type === 'kuma' ? { col: CHROME } : S.mould || type === 'rei' ? { col: '#3a3d48' } : { cell: 'paint' }), line: 0, part } }); }
    patch(sd, rect(sz(S.zF + Ra + .12), sz(S.zF + Ra + .05), .56, .59), { off: .01, nu: 1, r: .008, m: { col: '#ff9d2e', cell: 'ribs', line: 0, part: FENDER(sd) } });
    const s0 = sz(S.zR - Ra - .004), s1 = sz(S.zF + Ra + .004), sk = kit !== 'stock', ss = st.filter(s => s > s0 && s < s1);
    const pr = sk ? [[.2, -.06], [.115, .0], [.11, .045], [.15, .05], [.25, .022], [.275, -.02]] : [[.165, -.08], [.16, -.004], [.205, .006], [.215, -.03]];
    B.grid([s0, ...ss, s1].map(s => pr.map(([y, of]) => { const p = wall(sd, s, .3, 0), q = wall(sd, s, y, 0), x = Math.min(Math.abs(p[0]), Math.abs(q[0]) + .03); return mapWall([(x + of) * sd, y, p[2], p[3], 0], sd); })), (x, y) => [sd, y < .13 ? -.4 : .4, 0], (i, j) => sk ? (j < 2 ? { col: TRIM, gloss: .3 } : ACC) : j === 1 ? ACC : { col: TRIM, gloss: .3 });
    if (sk) B.grid([s0, s1].map(s => [wall(sd, s, .27, .03), wall(sd, s, .11, .045), wall(sd, s, .11, -.1)]), [0, 0, 1], () => null);
    // зеркало
    const mz = g.z1 + .36, mx = at(sz(mz)).x + .06, my = yT(mz) + .09, mp = { cell: 'accent', part: MIRR(sd) };
    B.box(mx * sd, my, mz, .19, .115, .085, mp, { bev: .022, xf: p => { p[2] += (Math.abs(p[0]) - mx) * .25; return p; } });
    B.box((mx - .1) * sd, my - .06, mz + .01, .1, .035, .05, mp); B.quad(...[[-.075, -.042], [.075, -.042], [.075, .042], [-.075, .042]].map(([a, b]) => [mx * sd + a, my + b, mz + .0445 + a * sd * .25]), [0, 0, 1], { col: '#9fc4e0', part: MIRR(sd), line: 0 });
    // выхлоп
    // конец трубы торчит за бампер, внутри глухое тёмное дно — обвес сквозь трубу не виден
    if (sd > 0 || S.twinPipe) { const ze = hl + S.bumpR.off + (kit === 'stock' ? .055 : .08), r = kit === 'stock' ? .031 : .055, q = r * .78, pm = { ...dark, part: 13 }; pipes.push([.5 * sd, .235, ze + .01]); B.lathe([[-.34, r * .94], [0, r], [0, q], [-.03, q], [-.03, 0]], 14, [.5 * sd, .235, ze], 'z', [{ col: '#aeb4c0', part: 13 }, { col: '#e8ecf2', part: 13 }, pm, pm], 1); }
  });

  // --- кабина
  const [qa, qb1, qb2, qc] = g.side, fg = .88;
  const cols = [['F', 0], ['F', .3], ['F', .6], ['F', fg], ['F', .955], ['S', -.93], ['S', qa], ['S', (qa * 2 + qb1) / 3], ['S', (qa + qb1 * 2) / 3], ['S', qb1], ['S', qb2], ['S', (qb2 + qc) / 2], ['S', qc], ['S', lerp(qc, .93, .5)], ['S', .93], ['R', .955], ['R', g.rx], ['R', g.rx * .66], ['R', g.rx * .33], ['R', 0]];
  const lv = [[0, 0], [.07, 0], [.28, 0], [.5, 0], [.72, 0], [.9, 0], [.955, .004], [.985, .018], [1, .045]];
  const zone = j => j < 3 ? 1 : j < 6 ? 0 : j < 9 ? 2 : j === 9 ? 5 : j < 12 ? 3 : j < 16 ? 0 : 4; // 1 лоб, 2/3 бок, 4 зад, 5 стойка B
  const roofMat = S.blackRoof ? { col: '#1d1e26', gloss: .8 } : { map: 1 };
  sides(sd => {
    const rows = lv.map(([t, ins]) => cols.map(c => mapTop(gh(sd, t, ins, c))));
    const h = (x, y, z) => [x * 1.2, .35, z - (g.z2 + g.z3) / 2];
    B.grid(rows, h, (i, j) => { const k = zone(j), glass = i >= 1 && i < 5; if (glass && k >= 1 && k <= 4) return null;
      if (k === 5 || (k && i < 1)) return { col: '#1b1c23', gloss: .3 }; return S.blackRoof ? roofMat : i >= 5 ? { map: 1 } : { cell: 'paint' }; });
    const cap = cols.map((c, j) => [1, .8, .5, .25, 0].map(f => { const p = rows[lv.length - 1][j], x = Math.abs(p[0]) * f; return mapTop([x * sd, p[1] + .022 * (1 - f * f) * smooth(0, .3, Math.min(p[2] - g.z2, g.z3 - p[2]) + .02), p[2]]); }));
    B.grid(cap, [0, 1, 0], (i, j) => ({ ...roofMat, line: j ? 0 : 1 }));
    // стёкла: aInfo.y = сторона (1 f,2 r,3 L,4 R), uv в метрах от края
    for (const [k, j0, j1] of [[1, 0, 3], [2, 6, 9], [3, 10, 12], [4, 16, 19]]) {
      const idd = k === 1 ? 1 : k === 4 ? 2 : sd > 0 ? 4 : 3, half = k === 1 || k === 4;
      G.grid([1, 2, 3, 4, 5].map(i => { const r = []; for (let j = j0; j <= j1; j++) { const p = rows[i][j].slice(0, 3), a = rows[i][j0], b = rows[i][j1], du = q => Math.hypot(p[0] - q[0], p[2] - q[2]);
        const ed = half ? (k === 1 ? du(b) : du(a)) : Math.min(du(a), du(b)); p[3] = ed; p[4] = Math.min(Math.hypot(p[1] - rows[1][j][1], p[2] - rows[1][j][2]), Math.hypot(p[1] - rows[5][j][1], p[2] - rows[5][j][2])); r.push(p); } return r; }), h, { map: 1, lamp: idd, line: 0 });
    }
    // дворники
    const W = (c, t) => gh(sd, t, 0, ['F', c], .012), wa = W(sd > 0 ? .1 : .62, .07), wb = W(sd > 0 ? .75 : .02, .2); B.quad(wa, wb, [wb[0], wb[1] + .018, wb[2]], [wa[0], wa[1] + .018, wa[2]], [0, .5, -1], { col: DARK, gloss: 0, line: 0 });
  });

  // --- салон
  const tub = { col: '#2b2c38', gloss: 0, line: 0 }, zi0 = zc0 - .12, zi1 = zc1 + .06, yb = yT(0) - .05, tw = g.wb - .05;
  { const y0 = .27, both = (a, b, c, d, n, m) => { B.quad(a, b, c, d, n, m); B.quad(a, b, c, d, n.map(v => -v), m); };
    B.quad([-tw, y0, zi0], [tw, y0, zi0], [tw, y0, zi1], [-tw, y0, zi1], [0, 1, 0], tub);
    for (const z of [zi0, zi1]) both([-tw, y0, z], [tw, y0, z], [tw, yb, z], [-tw, yb, z], [0, 0, 1], tub);
    const zz = [zi0, clamp(zDoor, zi0 + .02, zi1), Math.min(zD1, zi1 - .02), zi1]; sides(sd => { for (let i = 0; i < 3; i++) both([sd * tw, y0, zz[i]], [sd * tw, y0, zz[i + 1]], [sd * tw, yb, zz[i + 1]], [sd * tw, yb, zz[i]], [sd, 0, 0], i === 1 ? { ...tub, col: '#3a3c4a', part: DOOR(sd) } : tub);
      B.quad([sd * tw, .272, zi0], [sd * (S.W - .06), .272, zi0], [sd * (S.W - .06), .272, zi1], [sd * tw, .272, zi1], [0, 1, 0], { ...tub, col: '#1d1e27' }); }); }
  if (!bare) {
  B.box(0, yb - .02, zi0 + .09, tw * 2 - .02, .15, .34, { col: '#20212a', gloss: .1, line: 0 }, { bev: .04 });
  B.box(0, yb - .06, zi1 - .24, tw * 2 - .02, .1, .5, tub);
  B.box(0, .42, .1, .16, .22, .9, tub, {});
  const sp = type === 'oni' ? .02 : .1, seat = (x, z, col) => { B.box(x, .43, z, .46, .16, .48, { col, gloss: 0, line: 0 }, { bev: .05 }); const lean = p => { p[2] += (p[1] - .45) * .22; return p; }; B.box(x, .73, z + .2, .46, .52, .12, { col, gloss: 0, line: 0 }, { bev: .05, xf: lean }); B.box(x, 1.02, z + .19, .24, .13, .09, { col, gloss: 0, line: 0 }, { bev: .03, xf: lean }); };
  const sx = Math.min(.36, tw - .24); seat(sx, sp + .12, '#3a3c4c'); seat(-sx, sp + .12, '#3a3c4c'); if (type === 'oni' || type === 'hachi' || type === 'mame') B.box(0, .66, sp + .86, 1.1, .36, .13, { col: '#34364a', gloss: 0, line: 0 }, { bev: .05 });
  { // руль, водитель справа (Япония)
    const x = sx, hy = Math.min(1.03, S.H - .2), dz = sp + .1, suit = { col: '#e9e6dc', gloss: 0, line: 0 }, acc = { cell: 'accent', line: 0 };
    const wz = zi0 + .33, wy = yb + .06, tilt = p => { const a = p[1] - wy, b = p[2] - wz; p[1] = wy + a * .9 - b * .42; p[2] = wz + b * .9 + a * .42; return p; }, R = .16, sg = 10, ring = [];
    for (let i = 0; i <= sg; i++) { const a = i / sg * 6.28319; ring.push([[0, 0], [.018, .012], [0, .024], [-.018, .012], [0, 0]].map(([dr, d]) => tilt([x + Math.cos(a) * (R + dr), wy + Math.sin(a) * (R + dr), wz + d]))); }
    B.grid(ring, (px, py, pz) => { const a = Math.atan2(py - wy, px - x); return [Math.cos(a) * .01, .3, 1]; }, { col: '#0d0e12', gloss: .3, line: 0 }); B.box(x, wy, wz, .3, .035, .02, { col: '#0d0e12', line: 0 }, { xf: tilt });
    B.box(x, .72, dz + .06, .36, .42, .22, suit, { bev: .07 });
    for (const s of [-1, 1]) { const A = [x + s * .17, .84, dz], C = [x + s * .13, wy + .02, wz + .02]; B.box(0, 0, 0, .085, .085, 1, suit, { bev: .02, xf: p => { const t = p[2] + .5; return [lerp(A[0], C[0], t) + p[0], lerp(A[1], C[1], t) + p[1], lerp(A[2], C[2], t)]; } }); }
    const rows = []; for (let i = 0; i <= 7; i++) { const r = []; for (let k = 0; k <= 10; k++) { const a = i / 7 * Math.PI, b = k / 10 * Math.PI * 2; r.push([x + .125 * Math.sin(a) * Math.sin(b), hy + .135 * Math.cos(a), dz + .03 - .145 * Math.sin(a) * Math.cos(b)]); } rows.push(r); }
    B.grid(rows, (px, py, pz) => [px - x, py - hy, pz - dz - .03], (i, k) => i === 3 && (k < 2 || k > 7) ? { col: '#10131c', line: 0 } : acc);
  }
  }
  // --- моторный отсек
  const ez0 = -hl + .22, ez1 = zHood; B.box(0, .48, (ez0 + ez1) / 2, Math.min(1.16, S.W * 2 - .36), .34, ez1 - ez0, dark, { inside: true, both: true, xf: p => { p[1] = Math.min(p[1], yT(p[2]) - .07); return p; } });
  B.box(0, .56, S.zF + .16, .36, .24, .6, { col: '#7d838f', gloss: .5, line: 0 }, {}); B.box(0, .672, S.zF + .16, .24, .05, .5, { col: '#c92a2f', line: 0 }, { bev: .015 }); B.box(.4, .56, S.zF + .3, .22, .16, .3, { col: '#3b3f4a', line: 0 }, {}); B.box(-.4, .56, S.zF + .1, .2, .18, .24, { col: '#c8ccd4', line: 0 }, {});

  // --- антикрыло (часть 12)
  const W12 = { part: 12 }, rfW = !!S.roofWing, zt = rfW ? g.z3 + .1 : hl - .1, dy = x => rfW ? M.roofY(g.z3) - .02 : capY(x, hl - .1);
  if (cfg.wing === 'duck') sides(sd => { const X = rfW ? g.wr - .04 : at(sz(hl - .16)).x - .07, z1 = rfW ? g.z3 + .2 : hl - .03, rows = []; for (let i = 0; i <= 6; i++) { const x = X * i / 6, zz = z1 - .05 * (x / X) ** 4, y = rfW ? M.roofY(g.z3) - .012 : capY(x, hl - .15), h = (rfW ? .035 : .1) * (1 - .35 * (x / X) ** 6); rows.push([[x * sd, y - (rfW ? -.004 : .02), zz - .3], [x * sd, y + h * .35, zz - .12], [x * sd, y + h, zz + .02], [x * sd, y + h - .02, zz + .035], [x * sd, y - .04, zz - (rfW ? .14 : .02)]]); }
    B.grid(rows.map(r => r.slice(0, 4)), [0, 1, .3], { ...ACC, ...W12 }); B.grid(rows.map(r => r.slice(3)), rfW ? [0, -1, .1] : [0, .1, 1], { ...ACC, ...W12 }); B.grid([rows[6], rows[6].map(() => rows[6][4])], [sd, 0, 0], { ...ACC, ...W12 }); });
  else if (cfg.wing !== 'none') {
    const hi = cfg.wing === 'high', X = S.W * (hi ? .94 : .86), h = (hi ? .38 : .235) * (rfW ? .55 : 1), ch = hi ? .3 : .24, wz = zt + (hi ? .06 : 0), wy = dy(.4) + h;
    const foil = [[-.5, .01], [-.3, .05], [.1, .045], [.5, .0], [.5, -.012], [.1, .008], [-.3, -.012], [-.5, .01]], wing = (X, wy, wz, ch) => { const rows = [];
      for (let i = 0; i <= 4; i++) { const x = -X + 2 * X * i / 4; rows.push(foil.map(([c, t]) => [x, wy + t * ch * 2 + c * ch * .2 + (hi ? 0 : -.02 * (x / X) ** 2), wz + c * ch])); }
      for (let j = 0; j < 7; j++) B.grid(rows.map(r => [r[j], r[j + 1]]), j < 3 ? [0, 1, 0] : j === 3 ? [0, 0, 1] : [0, -1, 0], { ...ACC, ...W12 }); };
    wing(X, wy, wz, ch); if (hi) wing(X - .01, wy + .075, wz + .19, .13);
    sides(sd => { B.box(X * sd, wy + .01 + (hi ? .02 : 0), wz + (hi ? .04 : 0), .016, hi ? .2 : .11, ch * 1.2, { cell: 'paint', ...W12 }, { bev: .004 });
      B.box(Math.min(.42, S.W * .5) * sd, wy - h / 2 - .005, wz, .022, h + .05, .14, { col: '#2c2e38', gloss: .4, ...W12 }, { xf: p => { const t = (wy - p[1]) / h; p[2] += (p[2] - wz) * (t - .4) * .6 - t * .06; return p; } }); });
  }
  // задняя полка/рёбра для sei: спинка мотора
  if (type === 'rei') for (let i = 0; i < 4; i++) { const z = 1.4 + i * .1; B.box(0, capY(0, z) + .006, z, .86 - i * .05, .012, .055, { col: '#1b1c24', gloss: .2, line: 0, part: 11 }); }

  // --- багажная ниша, днище, подвеска
  const hasTr = zTr < hl - .15; if (hasTr) B.box(0, .56, (zTr + hl - .14) / 2, S.W * 2 - .5, .4, hl - .14 - zTr + .1, dark, { inside: true, both: true, xf: p => { p[2] = Math.min(p[2], hl - .24); p[0] = Math.sign(p[0]) * Math.min(Math.abs(p[0]), at(sz(p[2])).x - .2); p[1] = Math.min(p[1], yT(p[2]) - .06); return p; } });
  const trackX = S.W - .115 + (kit === 'wide' ? .062 : kit === 'aero' ? .02 : .004), U0 = '#4c515e', U1 = '#8b93a1', U2 = '#b7bec9', um = (col, part = 0, gloss = .25) => ({ col, part, gloss, line: 0 });
  const zE = S.zF + .12, zG = zE + .62, beam = (a, b, w, h, m) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; B.box(0, 0, 0, 1, 1, 1, m, { xf: p => { const t = p[0] + .5; return [a[0] + dx * t + nx * p[2] * w, a[1] + dy * t + p[1] * h, a[2] + dz * t + nz * p[2] * w]; } }); };
  sides(sd => {
    B.box(.34 * sd, .225, 0, .075, .07, S.L - .75, um(U0)); B.box((S.W - .13) * sd, .21, (S.zF + S.zR) / 2, .1, .08, S.zR - S.zF - Ra * 2 - .02, um('#3b3f4b')); // лонжероны, пороги
    for (const [zc, k] of [[S.zF, 1], [S.zR, -1]]) { // рычаги, пружины, стойка
      for (const dz of [-.15, .13]) beam([.3 * sd, .235, zc + dz * 1.3], [(trackX - .13) * sd, .24, zc + dz * .25], .05, .035, um(U1));
      const sxx = (trackX - .17) * sd, pr = [[.24, .02]]; for (let i = 0; i < 5; i++) pr.push([.29 + i * .055, .058], [.317 + i * .055, .036]); pr.push([.58, .05], [.6, .02]); B.lathe(pr, 7, [sxx, 0, zc], 'y', { ...ACC, line: 0 });
      const P = k > 0 ? (sd > 0 ? 15 : 14) : 0, dx = (trackX - .035) * sd, H = [dx, .31, zc]; // диск, ступица, суппорт
      B.lathe([[-.012 * sd, .05], [-.012 * sd, .152], [.012 * sd, .152], [.012 * sd, .05], [.05 * sd, .045], [.05 * sd, .0]], 14, H, 'x', [um(U1, P, .5), um(U0, P), um(U2, P, .8), um(U1, P), um(U0, P)], sd);
      B.box(dx, .335, zc + .115 * k, .07, .15, .06, { ...ACC, part: P, line: 0 }, { bev: .015 });
    }
    B.box((trackX - .28) * sd * .5, .245, S.zF - .02, trackX - .28, .03, .04, um(U0)); // рулевая рейка
    B.box((S.W - .05) * sd, .145, (S.zF + S.zR) / 2, .024, .024, S.zR - S.zF - Ra * 2 - .06, { col: '#ffffff', lamp: 7, line: 0 });
    for (const z of [-hl + .3, hl - .3]) B.box(.24 * sd, .165, z, .48, .022, .022, { col: '#ffffff', lamp: 7, line: 0 });
  });
  for (const z of [S.zF - .26, zG + .12, (zG + S.zR) / 2 + .1, S.zR + .3]) B.box(0, .232, z, .76, .05, .07, um(U0));
  B.box(0, .2, zE, .36, .13, .44, um('#6d7482'), { bev: .035 }); for (let i = 0; i < 4; i++) B.box(0, .133, zE - .14 + i * .09, .27, .012, .025, um(U2)); // картер
  B.box(0, .215, zE + .47, .24, .13, .5, um(U1), { bev: .03, xf: p => { p[0] *= 1 - (p[2] - zE - .22) * .7; return p; } });
  { const a = zE + .7, b = S.zR - .1; B.lathe([[0, .038], [b - a, .038]], 8, [0, .215, a], 'z', um(U2, 0, .8)); for (const z of [a + .02, b - .06]) B.box(0, .215, z, .1, .1, .05, um(U0)); }
  B.lathe([[-.1, .03], [-.075, .1], [.075, .1], [.1, .03]], 10, [0, .235, S.zR], 'z', um('#6d7482')); B.lathe([[-trackX + .1, .042], [trackX - .1, .042]], 8, [0, .25, S.zR], 'x', um(U1));
  B.box(-.18, .2, Math.min(S.zR + .52, hl - .42), .5, .11, .3, um('#59606e'), { bev: .03 }); for (const x of [-.32, -.04]) B.box(x, .143, Math.min(S.zR + .52, hl - .42), .03, .012, .31, um(U2));
  { const zM = hl - .42, tube = (p, r, m) => { for (let i = 0; i + 1 < p.length; i++) beam(p[i], p[i + 1], r, r, m); }; tube([[.16, .2, zE + .1], [.2, .19, zG], [.2, .19, S.zR - .32], [.26, .17, S.zR - .02], [.42, .2, zM - .2]], .05, um('#a59a90', 0, .6)); B.lathe([[-.24, .03], [-.2, .085], [.12, .085], [.17, .03]], 12, [.45, .215, zM], 'z', um(U2, 13, .8)); B.box(.2, .19, zG + .35, .12, .08, .3, um(U1), { bev: .02 }); if (S.twinPipe) B.lathe([[-.24, .03], [-.2, .085], [.12, .085], [.17, .03]], 10, [-.5, .215, zM], 'z', um(U2, 13, .8)); }
  // --- мелочи: антенна, буксирная петля, жабры, воздухозаборник, защёлки капота
  { const z = type === 'mame' ? g.z2 + .1 : hl - .5, x = type === 'mame' ? -.3 : -(at(sz(z)).x - .13), y = type === 'mame' ? M.roofY(z) : capY(x, z); B.box(x, y + .012, z, .03, .03, .04, um(TRIM)); B.box(x, y + .2, z + .07, .009, .38, .009, um('#1a1b22'), { xf: p => { p[2] += (p[1] - y - .2) * .4; return p; } }); }
  { const m = { col: '#ff2f3c', part: 2, line: 0, gloss: .6 }, x = -.42, y = S.bumpF.y0 + .075, z = wall(1, fx(.42), y, S.bumpF.off)[2] - .03; for (const [dx, dy, w, h] of [[0, .024, .056, .011], [0, -.024, .056, .011], [-.024, 0, .011, .056], [.024, 0, .011, .056]]) B.box(x + dx, y + dy, z - .015, w, h, .016, m); B.box(x, y, z + .02, .02, .02, .06, m); }
  if (S.scoop) { const z = type === 'mame' ? -1.12 : -1.5, w = type === 'mame' ? .3 : .34, y = capY(0, z), h = .055; B.box(0, y + .012, z + .16, w, h + .03, .34, { cell: 'paint', part: 1 }, { bev: .015, xf: p => { p[1] -= Math.max(0, p[2] - z) * .12; p[0] *= 1 - (p[2] - z) * .25; return p; } }); B.box(0, y + .016, z - .008, w - .05, h - .012, .012, { col: '#08090c', part: 1, gloss: 0, line: 0 }); }
  sides(sd => { if (type === 'kaze' || type === 'kuma') for (let i = 0; i < 3; i++) { const z = zDoor - .09 - i * .05; if (z - .03 > S.zF + Ra + .1) patch(sd, rect(sz(z), sz(z - .028), .4, .54, .02), { off: .006, nu: 1, r: 0, m: { col: '#0c0d12', gloss: 0, line: 0, part: FENDER(sd) } }); }
    if (type === 'rei') patch(sd, [[sz(zD1 - .02), .42], [sz(zD1 - .3), .5], [sz(zD1 - .3), .53], [sz(zD1 - .02), .57]], { off: .007, nu: 3, r: .006, m: { col: '#0c0d12', gloss: 0, line: 0, part: DOOR(sd) } });
    if (kit !== 'stock') { const x = at(sz(-hl + .3)).x * .6, y = capY(x, -hl + .3); B.box(x * sd, y + .004, -hl + .3, .035, .014, .035, { col: '#e4e8ee', part: 1, line: 0 }, { bev: .006 }); } });
  const body = B.build(), glass = G.build(60);
  const lampSort = heads.sort((a, b) => a[0] - b[0]);
  return { M, body, glass, heads: lampSort, tails, pipes, trackX, popY: .15 };
}
