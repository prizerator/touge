// Помощник для телефона: один палец рулит, другой держит DRIFT. Газ сам, перед поворотом сам сбрасывает,
// в заносе скорость уходит; отпустил DRIFT — тянет на выход. Без three.js, проверяется в tests/thumb.js.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Thumb {
  constructor() { this.t = 0; this.w = 0; }
  // какая скорость годится для дороги впереди
  safe(c) { const P = c.track.pts, n = c.track.n, i = c.pr.i; let v = 60; for (let j = 1; j < 42; j++) { const p = P[Math.min(n - 1, i + j)], k = Math.abs(p.k); if (k < 0.006) continue; const q = 9.6 * c.hot.pace * (c.track.slick || 1) * (1 - 0.2 * c.wet) / k; v = Math.min(v, Math.sqrt(q + 2 * 5 * Math.max(0, j * 2 - 7))); } return Math.max(9.5, v); }
  // inp меняется на месте: thr, brk, hb. held — DRIFT, brake — BRAKE
  step(dt, c, inp, held, brake) {
    c.ez = 1.05; // на телефоне машина чуть бодрее: автор просил на 5–8% быстрее
    const v = c.speed, sl = c.d > 0.35 && Math.abs(c.beta) > 0.16; this.t = held ? this.t + dt : 0; if (!this.n--) { this.n = 5; this.v = this.safe(c); } const vs = this.v;
    inp.hb = !!held; inp.brk = brake ? 1 : 0;
    if (brake) { inp.thr = 0; this.jam = this.back = 0; return; }
    // уткнулся носом: сам сдаёт назад, руль наоборот — и снова вперёд
    this.jam = v < 1.6 && c.grounded && !c.tumble ? (this.jam || 0) + dt : 0; if (this.jam > 0.9) { this.back = 1.1; this.jam = 0; }
    if (this.back > 0) { this.back -= dt; const p = c.pr, e = Math.atan2(Math.sin(p.th - c.yaw), Math.cos(p.th - c.yaw)); inp.hb = false; inp.thr = 0; inp.brk = 1; inp.steer = clamp(-e * 2, -1, 1); this.w = 0; return; }
    let thr = clamp((vs + 1.5 - v) * 0.4, 0, 1), brk = clamp((v - vs - 1.5) * 0.12, 0, 0.55);
    if (held) { thr = v > vs + 1 ? 0 : 0.8; brk *= 0.6; if (this.t > 0.45 && c.d > 0.7) inp.hb = v > vs - 1; } // удар ручником, дальше занос держится сам и гасит скорость
    else if (sl) { thr = Math.min(thr, v > 15 ? 0.7 : 1); brk *= 0.5; }
    if (c.boost > 0) { thr = 1; brk = 0; }
    this.w += (thr - this.w) * Math.min(1, dt * (thr < this.w ? 9 : 5)); inp.thr = this.w; inp.brk = brk > 0.06 ? brk : 0;
  }
}
