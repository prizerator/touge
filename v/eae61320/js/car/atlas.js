import { ATLAS } from './body.js';
import { CELLS } from './builder.js';
import { paintHex } from './specs.js';
// Рисует раскраску, щели дверей и мелкие узоры в один холст 2048².
const N = 2048, KANJI = '"Yu Mincho","MS Mincho","Hiragino Mincho ProN","Noto Serif CJK JP","Yu Gothic","MS Gothic",serif';
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const lum = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) / 255; };
export function drawAtlas(cv, cfg, M) {
  const c = cv.getContext('2d'), P = paintHex(cfg.paint); let A = paintHex(cfg.accent); const { S, hl, len, sz, yT } = M, H = 414;
  if (A === P) A = lum(P) > .5 ? '#23242c' : '#f4f3ee';
  const Y = y => (ATLAS.y1 - y) / (ATLAS.y1 - ATLAS.y0) * H, X = s => s / len * N, XZ = z => X(sz(z));
  const K = cv.width / N; c.setTransform(K, 0, 0, K, 0, 0); c.globalAlpha = 1; c.fillStyle = P; c.fillRect(0, 0, N, N);
  const line = lum(P) < .25 ? '#050507' : '#1a1620', ppm = N / len, tpm = N / S.L, seed = rnd(4711);
  const petals = Array.from({ length: 70 }, () => [seed(), seed(), .5 + seed() * .9, seed() * 6.28, seed()]);
  const petal = (x, y, r, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(r * .95, r * .3, r * .6, -r * .8, r * .14, -r * .85); c.lineTo(0, -r * .55); c.lineTo(-r * .14, -r * .85); c.bezierCurveTo(-r * .6, -r * .8, -r * .95, r * .3, 0, r); c.fill(); c.restore(); };
  const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); };
  for (let k = 0; k < 2; k++) { // k=0 правый борт (перед справа), k=1 левый — текст зеркалим
    c.save(); c.beginPath(); c.rect(0, ATLAS.strip[k] - 2, N, 418); c.clip(); c.translate(0, ATLAS.strip[k]);
    const L = cfg.livery, split = s => .17 + (yT(M.at(s).z) - .17) * .615;
    if (L === 'panda') { c.fillStyle = A; c.beginPath(); c.moveTo(0, H + 9); for (let i = 0; i <= 80; i++) c.lineTo(i / 80 * N, Y(split(i / 80 * len))); c.lineTo(N, H + 9); c.fill(); }
    if (L === 'stripes') { c.fillStyle = A; for (const [a, b] of [[.30, .42], [.445, .465]]) c.fillRect(0, Y(b), N, Y(a) - Y(b)); }
    if (L === 'bolts') { const z = (f, y) => [X(len * f), Y(y)]; poly([z(.22, .84), z(.44, .62), z(.42, .55), z(.62, .5), z(.6, .44), z(.8, .36), z(.66, .33), z(.68, .27), z(.46, .32), z(.48, .4), z(.3, .44), z(.33, .52), z(.2, .56)], A);
      poly([z(.3, .78), z(.5, .6), z(.485, .545), z(.66, .47), z(.5, .5), z(.51, .56), z(.36, .62)], lum(A) > .5 ? '#ffffff' : '#ffd021'); poly([z(.18, .3), z(.4, .27), z(.39, .24), z(.56, .21), z(.4, .2), z(.41, .23), z(.2, .22)], A); }
    if (L === 'petals') { poly([[X(len * .1), Y(.95)], [X(len * .34), Y(.95)], [X(len * .56), Y(.1)], [X(len * .16), Y(.1)]], A + ''); for (const [a, b, r, t, q] of petals) petal(X(len * (.06 + a * .78)), Y(.2 + b * .65), 24 * r * (1 - a * .35), t, q > .55 ? '#ffd3e4' : q > .2 ? '#ff9cc4' : '#ffffff'); }
    if (L === 'kanji') { const txt = { hachi: '峠風', kaze: '疾風', rei: '零式', oni: '鬼神', mame: '豆弾', kuma: '熊王' }[S && cfg.type], zm = (S.doors[0][0] + S.doors[0][1]) / 2; c.save(); c.translate(XZ(zm), Y(.52)); if (k) c.scale(-1, 1); c.fillStyle = A; c.font = `900 ${Math.round(.34 * ppm)}px ${KANJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = A; c.fillText(txt, 0, 0); c.strokeText(txt, 0, 0); c.restore(); c.fillStyle = A; c.fillRect(0, Y(.255), N, 8); }
    // тонкая линия второго цвета и наклейки — всегда
    if (L === 'none') { c.fillStyle = A; c.beginPath(); for (let q = 0; q < 2; q++) for (let i = 0; i <= 80; i++) { const s = (q ? 80 - i : i) / 80 * len, y = .17 + (yT(M.at(s).z) - .17) * .6 + (q ? 0 : .022); c[i || q ? 'lineTo' : 'moveTo'](X(s), Y(y)); } c.fill(); }
    const tag = (z, y, h, txt, bg, fg, it = 1) => { c.save(); c.translate(XZ(z), Y(y)); if (k) c.scale(-1, 1); c.font = `900 italic ${h * .8}px "Arial Black",Arial,${KANJI}`; const w = c.measureText(txt).width + h * .6; c.transform(1, 0, -.2 * it, 1, 0, 0); c.fillStyle = bg; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, h * .04); c.restore(); };
    const zq = S.zF + .56, dk2 = lum(P) > .5 ? '#1b1c24' : '#f4f3ee', lt = lum(P) > .5 ? '#f4f3ee' : '#1b1c24'; tag(zq, .4, 26, '峠 RUN', dk2, lt); tag(zq - .01, .335, 20, 'NAGARE', '#e0252f', '#fff'); tag(S.zR - .47, .32, 22, '夜行', '#ffd021', '#1b1c24'); tag(S.zR - .47, .265, 17, 'KIRI OIL', '#2350d8', '#fff');
    // щели
    c.lineJoin = 'round'; for (const [col, w, dx] of [['rgba(255,255,255,.3)', 4, 5], [line, 5, 0]]) { c.save(); c.translate(dx, 0); c.strokeStyle = col; c.lineWidth = w;
    S.doors.forEach(([a, b], i) => { const rear = i === S.doors.length - 1, cut = rear && b > S.zR - .5 ? S.zR - .39 : b; c.beginPath(); c.moveTo(XZ(a), Y(1)); c.lineTo(XZ(a), Y(.235)); c.lineTo(XZ(Math.min(cut, b)), Y(.235)); if (cut < b) c.quadraticCurveTo(XZ(cut + .02), Y(.5), XZ(b), Y(.68)); c.lineTo(XZ(b), Y(1)); c.stroke(); }); c.restore(); }
    c.lineWidth = 3; if (k === 0) { c.beginPath(); c.roundRect(XZ(S.zR + .32), Y(yT(S.zR) - .09), .13 * ppm, .11 * ppm, 8); c.stroke(); } // лючок
    const gr = c.createLinearGradient(0, Y(.42), 0, H); gr.addColorStop(0, 'rgba(20,12,45,0)'); gr.addColorStop(1, 'rgba(20,12,45,.4)'); c.fillStyle = gr; c.fillRect(0, 0, N, H + 6);
    c.restore();
  }
  // верх: x вдоль z, y поперёк
  { const [t0, t1] = ATLAS.top, cy = (t0 + t1) / 2, q = (t1 - t0) / 2 / ATLAS.hx, TX = z => (z + hl) / S.L * N, TY = x => cy + x * q; c.save(); c.beginPath(); c.rect(0, t0 - 1, N, t1 - t0 + 2); c.clip();
    const L = cfg.livery;
    if (L === 'stripes') { c.fillStyle = A; for (const s of [-1, 1]) { c.fillRect(0, TY(s * .19) - .085 * q, N, .17 * q); c.fillRect(0, TY(s * .32) - .012 * q, N, .024 * q); } }
    if (L === 'bolts') for (const s of [-1, 1]) poly([[TX(-hl), TY(s * .1)], [TX(-hl + .7), TY(s * .22)], [TX(-hl + .66), TY(s * .3)], [TX(-hl + 1.35), TY(s * .5)], [TX(-hl + .6), TY(s * .44)], [TX(-hl + .64), TY(s * .35)], [TX(-hl), TY(s * .34)]], A);
    if (L === 'petals') for (const [a, b, r, t, p] of petals) petal(TX(-hl + a * S.L), TY(-.75 + b * 1.5), 20 * r, t, p > .5 ? '#ffd3e4' : p > .2 ? '#ff9cc4' : A);
    if (L === 'kanji') { c.save(); c.translate(TX(-hl + .78), TY(0)); c.transform(0, -1, -1, 0, 0, 0); c.fillStyle = A; c.font = `900 ${Math.round(.6 * tpm)}px ${KANJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText({ hachi: '峠', kaze: '風', rei: '零', oni: '鬼', mame: '豆', kuma: '熊' }[cfg.type], 0, 0); c.restore(); }
    const zH = S.gh.z1 - .03; c.fillStyle = '#17181f'; c.fillRect(TX(zH - .005), TY(-S.gh.wb + .03), .3 * tpm, (S.gh.wb - .03) * 2 * q); // жабо
    c.strokeStyle = line; c.lineWidth = 4; const e = z => (M.at(sz(z)).x - S.rr) * .86;
    for (const s of [-1, 1]) { c.beginPath(); for (let i = 0; i <= 30; i++) { const z0 = -hl + .1, z = z0 + (zH - z0) * i / 30; c[i ? 'lineTo' : 'moveTo'](TX(z), TY(s * e(z))); } c.stroke(); }
    c.beginPath(); c.moveTo(TX(zH), TY(-e(zH))); c.lineTo(TX(zH), TY(e(zH))); c.stroke();
    const zT = S.gh.z4 + .05, w = (M.at(sz(1.6)).x - S.rr) * .84; c.strokeRect(TX(zT), TY(-w), (hl + .2 - zT) * tpm, w * 2 * q); // багажник
    c.fillStyle = '#17181f'; if (cfg.type === 'kaze') for (const s of [-1, 1]) { c.beginPath(); c.roundRect(TX(-1.25), TY(s * .45) - .05 * q, .3 * tpm, .1 * q, 20); c.fill(); }
    if (cfg.type === 'oni' || cfg.kit === 'wide') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) c.fillRect(TX(-1.32 + i * .06), TY(s * .3) - .11 * q, .028 * tpm, .22 * q);
    // линия люка крыши
    if (cfg.type === 'kaze') { const g = S.gh, a = TX(g.z2 + .1), b = TX(g.z3 - .06); c.fillStyle = '#20222c'; c.fillRect(a, TY(-.38), b - a, .76 * q); }
    c.restore(); }
  // клетки
  const cell = (k, f) => { const r = CELLS[k], x = r[0] * N, y = r[1] * N, w = (r[2] - r[0]) * N, h = (r[3] - r[1]) * N; c.save(); c.beginPath(); c.rect(x - 4, y - 4, w + 8, h + 8); c.clip(); c.translate(x, y); f(w, h); c.restore(); };
  c.fillStyle = '#fff'; c.fillRect(0, 1710, N, N - 1710);
  const solid = (k, col) => { const r = CELLS[k]; c.fillStyle = col; c.fillRect(r[0] * N - 20, r[1] * N - 20, (r[2] - r[0]) * N + 40, (r[3] - r[1]) * N + 40); };
  solid('accent', A); solid('paint', P); solid('white', '#fff');
  cell('plate', (w, h) => { c.fillStyle = '#f7f6ef'; c.fillRect(-4, -4, w + 8, h + 8); c.strokeStyle = '#1d6b45'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#1d6b45'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const [a, k, n] = { hachi: ['霧峠 86', 'と', '13-54'], kaze: ['嵐山 34', 'か', '32-80'], rei: ['夜谷 77', 'れ', '・7-07'], oni: ['鬼坂 55', 'お', '40-02'], mame: ['豆川 50', 'ま', '6-60'], kuma: ['熊谷 33', 'く', '70-07'] }[cfg.type]; c.font = `700 ${h * .27}px ${KANJI}`; c.fillText(a, w / 2, h * .21); c.font = `700 ${h * .26}px ${KANJI}`; c.fillText(k, w * .12, h * .64); c.font = `800 ${h * .56}px "Arial Narrow",Arial,sans-serif`; c.fillText(n, w * .57, h * .66); });
  cell('mesh', (w, h) => { c.fillStyle = '#0d0e13'; c.fillRect(-4, -4, w + 8, h + 8); c.strokeStyle = '#3a3e4a'; c.lineWidth = 5; for (let i = 0; i < 6; i++) { const y = (i + .5) / 6 * h; c.beginPath(); c.moveTo(-4, y); c.lineTo(w + 4, y); c.stroke(); } c.lineWidth = 3; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i / 6 * w, 0); c.lineTo(i / 6 * w, h); c.stroke(); } });
  cell('lamp', (w, h) => { const q = (r, f, x = .5, y = .5) => { c.fillStyle = f; c.beginPath(); c.arc(w * x, h * y, w * r, 0, 7); c.fill(); }; c.fillStyle = '#c3cedb'; c.fillRect(-4, -4, w + 8, h + 8); q(.5, '#c9d4e0'); q(.43, '#eef3f8'); q(.3, '#b4c1d0'); q(.26, '#ffffff'); q(.13, '#8695a8'); q(.09, '#ffffff'); c.strokeStyle = 'rgba(90,110,140,.3)'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.beginPath(); c.moveTo(w * (.5 + .28 * Math.cos(a)), h * (.5 + .28 * Math.sin(a))); c.lineTo(w * (.5 + .5 * Math.cos(a)), h * (.5 + .5 * Math.sin(a))); c.stroke(); } q(.07, '#ffffff', .3, .26); });
  cell('ribs', (w, h) => { c.fillStyle = '#fff'; c.fillRect(-4, -4, w + 8, h + 8); c.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 6; i++) c.fillRect(0, (i + .6) / 6 * h, w, h * .05); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(0, h * .12, w, h * .1); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, h * .84, w, h * .2); });
  cell('lens', (w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8f9db0'); g.addColorStop(.45, '#dfe8f0'); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.fillRect(-4, -4, w + 8, h + 8); c.fillStyle = 'rgba(70,85,110,.35)'; for (let i = 1; i < 6; i++) c.fillRect(i / 6 * w, 0, 2, h); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * .15, 0); c.lineTo(w * .4, 0); c.lineTo(w * .2, h); c.lineTo(-w * .05, h); c.fill(); });
}
