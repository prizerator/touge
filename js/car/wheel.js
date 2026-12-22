import { Builder } from './builder.js';
import { RIMS } from './specs.js';
// Колесо, ось X, лицевая сторона +X.
export function buildWheel(design, rim, wide = 0) {
  const B = new Builder(), col = RIMS[rim], R = .31, w = .1 + wide, ty = { col: '#1c1c22', gloss: .12 }, m = { col, line: 0, gloss: .8 }, dk = { col: '#0e0f13', gloss: 0, line: 0 };
  B.lathe([[-w + .01, .2], [-w, .25], [-w + .006, .295], [-w + .03, .31], [w - .03, .31], [w - .006, .295], [w, .25], [w - .012, .212]], 24, [0, 0, 0], 'x', [0, 0, 1, 1, 1, 0, 0].map(l => ({ ...ty, line: l })));
  const lip = rim === 'black' ? '#c5ccd6' : col;
  B.lathe([[w - .012, .216], [w - .004, .209], [w - .014, .2], [w * .3, .188], [-w + .01, .186]], 24, [0, 0, 0], 'x', [{ ...m, col: lip }, { ...m, col: lip }, { ...m, col: lip }, { ...m, col: shade(col, .4), gloss: .2 }]);
  B.lathe([[-w + .01, .2], [-w + .01, .183]], 24, [0, 0, 0], 'x', { ...m, col: shade(col, .5) }, -1);
  const f = w * .42, bar = (a0, r0, a1, r1, w0, w1, x0 = f, x1 = f + .012, d = .035) => {
    const p = (a, r, o, x) => [x, Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o];
    const A = p(a0, r0, -w0 / 2, x0), C = p(a0, r0, w0 / 2, x0), D = p(a1, r1, w1 / 2, x1), E = p(a1, r1, -w1 / 2, x1), b = q => [q[0] - d, q[1], q[2]];
    B.quad(A, C, D, E, [1, 0, 0], m); const am = (a0 + a1) / 2, t = [0, -Math.sin(am), Math.cos(am)], n = t.map(v => -v), s = { ...m, col: shade(col, .55) }; B.quad(C, D, b(D), b(C), t, s); B.quad(A, E, b(E), b(A), n, s); };
  const T = Math.PI * 2;
  if (design === 'eight') for (let i = 0; i < 8; i++) bar(i / 8 * T, .035, i / 8 * T, .196, .04, .03);
  else if (design === 'star') for (let i = 0; i < 5; i++) bar(i / 5 * T, .03, i / 5 * T, .196, .058, .078, f - .01, f + .022);
  else if (design === 'six') for (let i = 0; i < 6; i++) for (const s of [-1, 1]) bar(i / 6 * T + s * .32, .045, i / 6 * T + s * .13, .196, .02, .022, f + .006, f + .012);
  else for (let i = 0; i < 12; i++) for (const s of [-1, 1]) bar(i / 12 * T, .06, (i + s * .95) / 12 * T, .196, .013, .012, f + s * .002, f + .008 + s * .002, .02);
  const hub = design === 'mesh' ? .07 : design === 'star' ? .045 : .052;
  B.lathe([[f - .03, hub], [f + .012, hub * .92], [f + .016, hub * .55], [f + .03, hub * .45], [f + .03, 0]], 10, [0, 0, 0], 'x', [m, m, { ...m, col: '#3a3d48' }, { ...m, col: '#3a3d48' }]);
  B.lathe([[f - .03, .1], [f - .03, 0]], 10, [0, 0, 0], 'x', dk, -1); for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * T; B.box(f + .018, Math.cos(a) * hub * .72, Math.sin(a) * hub * .72, .012, .011, .011, { col: '#e8ecf2', line: 0 }); }
  return B.build(30);
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return '#' + [16, 8, 0].map(s => Math.round(((n >> s) & 255) * k).toString(16).padStart(2, '0')).join(''); }
