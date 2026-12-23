// Драг: прямая дорога, четыре полосы, газ в пол, передачи вовремя, нитро, трамплины и мёртвая петля. Чистый JS, без three.js.
import { Car, HOT } from './physics.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// g — тяга на первой, top — до какой скорости тянет каждая передача (м/с), зоны стрелки: рано / хорошо / идеально / поздно
export const DRAG = { a: 11.2, top: [16, 28, 42, 58, 76, 93], grav: 20, good: 0.8, perf: 0.89, late: 0.985, launch: [0.6, 0.78], bottle: 1.35, nos: 9 };
export const LANES = [-0.7, -0.235, 0.235, 0.7]; // середины полос в долях полуширины дороги
const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), WH = 0.8; // WH — полколеи
// насколько поднимается машина, когда стоит на боку или крыше, чтобы не уходить в дорогу
export const lift = (r) => { const s = Math.abs(Math.sin(r)), c = Math.cos(r); return Math.max(WH * s + 0.6 * c, 0.7 * s - 0.65 * c) - 0.6; };
export const RING = 0.54, SQ = 0.36; // петля: насколько вбок сдвинут вход и выход, во сколько раз сжаты полосы
// что стоит на трассе: петля, трамплины, попутные машины
export function dragLayout(tr, hard) {
  const hw = tr.pts[40].hw, L = tr.length, loops = [{ s: 1180, R: 17 }], ramps = [{ s: 560, l: [1, 2] }, { s: 1480, l: [0] }, { s: 1510, l: [3] }, { s: 2330, l: [1, 2] }, { s: 2760, l: [0, 1, 2, 3], big: 1 },
    // узкие трамплины под одну сторону колёс: tw — какая сторона наезжает, машину закручивает в бочку
    { s: 715, l: [0], tw: 1 }, { s: 715, l: [3], tw: -1 }, { s: 1665, l: [0], tw: 1 }, { s: 1665, l: [3], tw: -1 }, { s: 2510, l: [1], tw: -1 }, { s: 2510, l: [2], tw: 1 }, { s: 3030, l: [0], tw: 1 }, { s: 3030, l: [3], tw: -1 }], cars = [];
  for (const r of ramps) { r.len = r.big ? 26 : 18; r.h = r.big ? 3.4 : 2.2; r.l0 = r.big ? -hw : LANES[r.l[0]] * hw - 1.9; r.l1 = r.big ? hw : LANES[r.l[r.l.length - 1]] * hw + 1.9; }
  for (const r of ramps) if (r.tw) { const c = LANES[r.l[0]] * hw + r.tw * WH; r.len = 16; r.h = 1.7; r.l0 = c - 0.85; r.l1 = c + 0.85; }
  // попутные: место зависит только от времени гонки, поэтому у всех игроков одинаково; at — когда к ним подъезжают
  const add = (s0, s1, n) => { for (let k = 0; k < n; k++) { const h = Math.abs(Math.sin((s0 + k * 71.3) * 12.9898) * 43758.5) % 1, s = s0 + (s1 - s0) * (k + 0.5) / n; cars.push({ s0: s, lane: (k * 3 + (h * 4 | 0)) % 4, v: 7 + h * 4, at: s / (hard ? 86 : 72) + 5, kind: h < 0.35 ? 1 : 0 }); } };
  add(330, 470, hard ? 3 : 2); add(800, 1000, hard ? 5 : 3); add(1700, 2240, hard ? 9 : 6); add(2560, 2680, hard ? 3 : 2);
  // пары машин вровень: между ними можно проскочить
  for (const [s, l] of (hard ? [[250, 1], [905, 0], [1900, 1]] : [[250, 1], [905, 0], [1930, 0]])) for (const q of [l, l + 2]) cars.push({ s0: s, lane: q, v: 9, at: s / (hard ? 86 : 72) + 5, kind: 0 });
  return { loops, ramps, cars, hw, L };
}
export const carS = (q, t) => { const d = q.v * (t - q.at); return Math.abs(d) < 70 ? q.s0 + d : -1e4; }; // вне своего отрезка машины нет
// путь u длиннее дороги s на длину петли
export function where(D, u) { let s = u; for (let k = 0; k < D.loops.length; k++) { const l = D.loops[k], c = 2 * Math.PI * l.R; if (s < l.s) break; if (s < l.s + c) return { s: l.s, k, a: (s - l.s) / l.R }; s -= c; } return { s, k: -1, a: 0 }; }
export function squeeze(D, s, lat) { for (const l of D.loops) { const d = s - l.s, c = D.hw * RING; if (d < -150 || d > 110) continue; const t = d <= 0 ? ease(-150, -25, d) : 1 - ease(20, 110, d), to = (d <= 0 ? -c : c) + lat * SQ; return lat + (to - lat) * t; } return lat; }
export function rampY(D, s, lat) { for (const r of D.ramps) { const d = s - r.s; if (d < 0 || d > r.len || lat < r.l0 || lat > r.l1) continue; return r.h * (d / r.len) ** 1.5; } return 0; }
export function pose(tr, D, u, lat, up = 0) {
  const w = where(D, u), i = clamp(Math.floor(w.s / 2), 0, tr.n - 2), p = tr.pts[i], q = tr.pts[i + 1], f = clamp(w.s / 2 - i, 0, 1), y = p.y + (q.y - p.y) * f, bx = p.x + (q.x - p.x) * f, bz = p.z + (q.z - p.z) * f;
  if (w.k < 0) { const l = squeeze(D, w.s, lat); return { x: bx + p.rx * l, y: y + up, z: bz + p.rz * l, pitch: -p.grade, th: p.th, s: w.s, i, l, a: 0 }; }
  const R = D.loops[w.k].R, c = D.hw * RING, l = -c + 2 * c * (w.a / 6.28318) + lat * SQ, F = R * Math.sin(w.a);
  return { x: bx + p.rx * l + p.fx * F, y: y + R * (1 - Math.cos(w.a)), z: bz + p.rz * l + p.fz * F, pitch: w.a, th: p.th, s: w.s + w.a / 6.3 * 1.5, i, l, a: w.a };
}
export class DragCar extends Car {
  constructor(tr, stats) { super(tr, stats); this.drag = true; this.D = tr.drag; }
  place(i, lat) { super.place(i, lat); this.u = i * 2; this.lat = clamp(lat, -9, 9); this.v = 0; this.vl = 0; this.gear = 1; this.rpm = 0.15; this.go = false; this.nos = 1; this.nosT = 0; this.pow = 0; this.bog = 0; this.spin = 0; this.heat = 0; this.over = 0; this.cut = 0; this.up = 0; this.uv = 0; this.airT = 0; this.perfect = 0; this.vmax = 0; this.req = 0; this.nosReq = 0; this.ghost = 0; this.clock = -9; this.loop = false; this.look = 0; this.roll = 0; this.rollV = 0; this.ry = 0; this.spun = 0; this.flip = 0; this.flipT = 0; this.barrels = 0; this.near = 0; this.nearT = 0; this.nears = 0; this.pass = [-9, 0]; this.draft = 0; this.draftT = 0; this.slingT = 0; this.ds = new Map(); }
  respawn() { this.flip = 0; this.roll = this.rollV = 0; this.lat = 0; this.vl = 0; this.ghost = 1.5; }
  topOf(g) { return DRAG.top[g - 1] * this.hot.top * (1 + (this.sTop - 1) * 0.5); }
  shift() { this.req = 1; }
  fire() { if (this.nos >= 1 && this.nosT <= 0 && this.go) { this.nos -= 1; this.nosT = DRAG.bottle; this.events.push({ k: 'nos' }); return true; } return false; }
  charge(q) { this.nos = Math.min(3, this.nos + q); }
  step(dt, inp) {
    const D = this.D, T = DRAG, ev = this.events, w0 = where(D, this.u); this.hitT = Math.max(0, this.hitT - dt); this.ghost = Math.max(0, this.ghost - dt); this.wallT = Math.max(0, this.wallT - dt); this.thr = inp.thr; this.braking = inp.brk > 0;
    this.hopV += (-this.hop * 260 - this.hopV * 13) * dt; this.hop = Math.max(-0.03, this.hop + this.hopV * dt);
    // до старта: газом держим обороты в зелёной зоне
    if (inp.hold) { this.rpm += ((inp.thr > 0.3 ? 1.03 : 0.12) - this.rpm) * Math.min(1, dt * (inp.thr > 0.3 ? 1.5 : 2.2)); this.limiting = this.rpm > 0.985; if (this.limiting) this.pop(dt); this.wheel = 0; this.slip = 0; this.boost = 0; return this.show(dt, 0); }
    if (!this.go) { this.go = true; const [a, b] = T.launch, q = this.rpm; if (q >= a && q <= b) { this.pow = 1.5; this.perfect++; this.charge(0.34); ev.push({ k: 'launch', q: 'perfect' }); } else if (q > b) { this.spin = 1.1; ev.push({ k: 'launch', q: 'spin' }); } else { this.bog = 0.9; ev.push({ k: 'launch', q: 'slow' }); } }
    if (this.flip) { inp = { ...inp, thr: 0, brk: 0, steer: 0, nos: false }; this.req = this.nosReq = 0; this.thr = 0; this.nosT = 0; }
    const air = this.up > 0 || this.uv > 0; let top = this.topOf(this.gear);
    // передача вверх — вручную, вниз — сама
    if (this.req) { this.req = 0; if (this.cut <= 0 && this.gear < 6 && this.v > 3) { const q = this.v / top, k = q > T.late ? 'late' : q >= T.perf ? 'perfect' : q >= T.good ? 'good' : 'early'; this.gear++; this.cut = 0.12; top = this.topOf(this.gear); if (k === 'perfect') { this.pow = 1; this.perfect++; this.charge(0.34); } if (k === 'early') this.bog = 0.8; ev.push({ k: 'shift', q: k }); this.bodyPitch = -0.03; } }
    if (this.gear > 1 && this.v < this.topOf(this.gear - 1) * 0.66 && this.cut <= 0 && inp.thr) { this.gear--; this.cut = 0.1; top = this.topOf(this.gear); }
    this.cut -= dt; this.pow = Math.max(0, this.pow - dt); this.bog = Math.max(0, this.bog - dt); this.spin = Math.max(0, this.spin - dt); this.over = Math.max(0, this.over - dt); this.nosT = Math.max(0, this.nosT - dt); if (inp.nos || this.nosReq) { this.nosReq = 0; this.fire(); }
    const q = this.v / top; this.rpm += (Math.max(0.12, Math.min(1.04, this.spin > 0 ? 1 : air ? Math.max(q, 0.97) : q)) - this.rpm) * Math.min(1, dt * 16); this.limiting = !air && inp.thr > 0.5 && q > T.late && !(this.gear === 6);
    if (this.limiting) { this.pop(dt); this.heat += dt * 0.5; if (this.heat >= 1) { this.heat = 0; this.over = 3; ev.push({ k: 'heat' }); } } else this.heat = Math.max(0, this.heat - dt * 0.35);
    // тяга
    const tq = q < 0.3 ? 0.62 + q : q < 0.9 ? 0.92 + 0.08 * Math.sin((q - 0.3) * 2.6) : q < 1 ? 1 - (q - 0.9) * 2.2 : 0; let ax = 0;
    if (!air) {
      if (inp.thr > 0 && this.cut <= 0) ax += inp.thr * T.a * this.hot.pow ** 0.7 * this.pw * this.sAcc * (T.top[0] / T.top[this.gear - 1]) ** 1.12 * tq * (this.pow > 0 ? 1.3 : 1) * (this.bog > 0 ? 0.5 : 1) * (this.spin > 0 ? 0.4 : 1) * (this.over > 0 ? 0.35 : 1) * (this.gear < 3 ? 1 - 0.12 * this.wet : 1) * (this.tow ? 1.1 : 1);
      if (q > 1.01 && this.nosT <= 0 && this.slingT <= 0) ax -= 7 * (q - 1) + 1; if (inp.brk > 0) ax -= 21 * inp.brk; if (!inp.thr) ax -= 1.6;
    }
    // хвост соперника: копим, вышел из-за него — рывок
    if (this.tow && !this.flip) { this.draft = Math.min(1, this.draft + dt / 1.5); this.draftT = 0.25; } else if ((this.draftT -= dt) <= 0 && this.draft > 0) { if (this.draft > 0.4) { this.slingT = 0.5 + this.draft; ev.push({ k: 'sling' }); } this.draft = 0; }
    this.slingT = Math.max(0, this.slingT - dt); if (this.slingT > 0 && this.nosT <= 0 && !air) ax += 6 * (q > 1.12 ? 0 : 1);
    if (this.nosT > 0) ax += T.nos * (q > 1.12 ? 0 : 1); ax -= this.v * this.v * 0.0003; if (w0.k >= 0) ax -= 9.8 * Math.sin(w0.a) + this.v * 0.14; else { const p = this.track.pts[clamp(Math.floor(w0.s / 2), 0, this.track.n - 1)]; ax += 9.8 * p.grade; }
    this.v = Math.max(0, this.v + ax * dt); if (w0.k >= 0) this.v = Math.max(28, this.v); this.vmax = Math.max(this.vmax, this.v); this.boost = this.nosT;
    // руль: перестроение
    const sp = Math.min(1, this.v / 14), want = inp.steer * (6.5 + this.v * 0.055) * sp; this.vl += (want - this.vl) * Math.min(1, dt * (air ? 1.2 : 6.5)); const l0 = this.lat, m = D.hw - 1.15; this.lat += this.vl * dt * (w0.k >= 0 ? 1.4 : 1);
    if (Math.abs(this.lat) > m) { const im = Math.abs(this.vl); this.lat = Math.sign(this.lat) * m; if (im > 1) ev.push({ k: im > 5 ? 'hit' : 'scrape', v: Math.min(6, im * 0.7) }); this.vl *= -0.15; this.v *= 1 - Math.min(0.05, im * 0.006); this.wallT = 0.25; this.wallS = Math.sign(this.lat); this.gap = 0; }
    this.u += this.v * dt; const w = where(D, this.u), s = w.s;
    // трамплины и полёт: каждая сторона колёс стоит на своей высоте, отсюда наклон, бочка или переворот
    if (w.k < 0) {
      const a0 = rampY(D, w0.s, l0 - WH), b0 = rampY(D, w0.s, l0 + WH); let a = rampY(D, s, this.lat - WH), b = rampY(D, s, this.lat + WH);
      if (!air) {
        if (Math.max(a - a0, b - b0) > 0.35) { this.lat = l0; this.vl *= -0.3; ev.push({ k: 'hit', v: 5 }); this.v *= 0.93; a = rampY(D, s, l0 - WH); b = rampY(D, s, l0 + WH); } // въехал бортом в бок трамплина
        if (a0 - a > 0.35 || b0 - b > 0.35) { // колёса сошли с трамплина
          const r = D.ramps.find((r) => w0.s >= r.s && w0.s <= r.s + r.len && s > r.s + r.len), sl = r ? 1.5 * r.h / r.len * this.v : 0, one = Math.abs(a0 - b0) > 0.5; this.up = Math.max(0.01, this.ry); this.uv = sl * (one ? 0.72 : 1); this.airT = 0; this.spun = 0;
          this.rollV = one ? Math.sign(b0 - a0) * (r ? Math.min(7, sl * 0.62) : 1.5) : !r ? Math.sign((a0 - a) - (b0 - b)) * 1.8 : 0; ev.push({ k: 'jump', one });
        } else { const t = Math.atan((b - a) / (WH * 2)), r0 = this.roll; this.roll += (t - this.roll) * Math.min(1, dt * (t ? 24 : 8)); this.rollV = (this.roll - r0) / dt; this.up = 0; this.ry = Math.min(a, b) + lift(this.roll); }
      }
      if (this.up > 0 || this.uv > 0) {
        this.airT += dt; this.uv -= T.grav * dt; this.up += this.uv * dt;
        if (this.flip) { this.flipT += dt; this.v = Math.max(14, this.v - 17 * dt); this.vl *= 1 - dt * 2; this.rollV += (this.flip * (4.6 + this.v * 0.05) - this.rollV) * Math.min(1, dt * 5); }
        else if (this.spun || Math.abs(this.rollV) > 1.2) { // руль в воздухе докручивает или тормозит вращение; почти полный оборот доводится до колёс
          this.spun = 1; this.rollV -= inp.steer * 5 * dt; const g = Math.sign(this.rollV) * TAU; if (Math.abs(this.roll) > 4.5) this.rollV += ((g - this.roll) * 7 - this.rollV) * Math.min(1, dt * 7);
        } else this.rollV -= (this.roll * 30 + this.rollV * 8) * dt;
        this.roll += this.rollV * dt; const g = Math.min(a, b) + lift(this.roll);
        if (this.up <= g && this.uv <= 0) {
          const im = -this.uv, q = wrap(this.roll), full = Math.abs(this.roll) > 4.5 && Math.abs(q) < 1; this.ry = g;
          if (this.flip) { if (this.flipT > 0.8 && Math.abs(q) < 0.6) { this.flip = 0; this.up = this.uv = 0; this.roll = q; this.rollV = 0; this.ghost = 1.2; ev.push({ k: 'up' }); } else { this.up = g + 0.001; this.uv = clamp(im * 0.45, 0.6, 3.5); if (im > 1.5) { this.hurt(['l', 'rt', 'f', 'r'][(this.flipT * 7 | 0) % 4], 0.1); ev.push({ k: 'hit', v: 4 + im * 0.5 }); } } }
          else if (Math.abs(q) > 1) { this.flip = Math.sign(this.rollV || q) || 1; this.flipT = 0; this.ghost = 9; this.up = g + 0.001; this.uv = clamp(im * 0.5, 1.5, 4); this.v *= 0.86; this.hitT = 1.5; this.hurt(q > 0 ? 'l' : 'rt', 0.25); ev.push({ k: 'flip' }); ev.push({ k: 'hit', v: 10 }); }
          else {
            this.up = this.uv = 0; this.roll = q; this.rollV = 0; const hard = Math.abs(q) > 0.55; this.v *= hard ? 0.9 : 0.975; this.hopV -= 0.4;
            if (full) { this.barrels++; this.charge(1); this.pow = 1.4; ev.push({ k: 'barrel' }); } else { this.charge(Math.min(0.7, this.airT * 0.5)); if (hard) ev.push({ k: 'close' }); }
            ev.push({ k: 'land', v: im, t: this.airT, full });
          }
        }
      }
    } else { this.up = this.uv = this.ry = 0; this.roll *= 1 - Math.min(1, dt * 8); }
    if (w.k >= 0 && !this.loop) ev.push({ k: 'loop' }); if (w.k < 0 && this.loop) { this.charge(0.5); ev.push({ k: 'looped' }); } this.loop = w.k >= 0;
    // попутные машины
    if (w.k < 0 && this.ghost <= 0 && this.up < 1.6) for (const q of D.cars) { const cs = carS(q, this.clock); if (Math.abs(cs - s) > (q.kind ? 6 : 4.6) || Math.abs(LANES[q.lane] * D.hw - this.lat) > 1.95) continue; this.v *= 0.52; this.near = 0; this.draft = 0; this.ghost = 1.4; this.nosT = 0; this.vl += (Math.sign(this.lat - LANES[q.lane] * D.hw) || 1) * 7; this.hitT = 1.5; this.hurt('f', 0.3, Math.sign(LANES[q.lane] * D.hw - this.lat)); ev.push({ k: 'hit', v: 11, car: 1 }); break; }
    // впритирку: обогнал попутную и не задел — нитро, чем ближе и быстрее, тем больше; подряд — серия
    if ((this.nearT -= dt) <= 0) this.near = 0; if (this.flip) this.near = 0;
    if (w.k < 0) for (const q of D.cars) {
      const cs = carS(q, this.clock), d = cs - s, was = this.ds.get(q); this.ds.set(q, d); if (!(was > 0 && was < 12 && d <= 0) || this.ghost > 0 || this.up > 1.6 || this.v < 20) continue;
      const dl = LANES[q.lane] * D.hw - this.lat, a = Math.abs(dl), sd = Math.sign(dl), fast = clamp(this.v / 65, 0.4, 1.2);
      if (a < 4.8 && this.clock - this.pass[0] < 0.4 && this.pass[1] === -sd) { this.near++; this.nears++; this.nearT = 7; this.charge(this.gain ?? 1); ev.push({ k: 'needle', n: this.near }); this.pass = [-9, 0]; continue; }
      if (a < 4.8) this.pass = [this.clock, sd]; if (a > 3.3) continue;
      this.near++; this.nears++; this.nearT = 7; this.charge((this.gain ?? 1) * (0.14 + 0.2 * (3.3 - a) / 1.35) * fast * Math.min(2, 1 + (this.near - 1) * 0.25)); ev.push({ k: 'near', n: this.near, sd });
    }
    this.show(dt, ax);
  }
  // заставка перед стартом: t — секунды от её начала, n — место в ряду. Подкатывает к линии, газует, жжёт резину
  intro(dt, t, n) {
    const q = clamp((t - n * 0.2) / 3.1, 0, 1), was = this.it ?? t; this.it = t; this.u = 24 - 11 * (1 - q) ** 2; this.v = q < 1 ? 22 * (1 - q) / 3.1 : 0; const b = t > 4.8 + n * 0.12 && t < 6.9, z = t - n * 0.13;
    for (const k of [2.15, 2.4, 2.85, 3.1, 3.25, 3.9, 4.4, 5.6, 6.3, 6.85]) if (was - n * 0.13 < k && z >= k) this.events.push({ k: 'bang', v: 1, q: Math.random(), big: 1 });
    this.thr = b ? 1 : (z > 2 && z < 3.4) || (z > 3.8 && z < 4.5) ? 0.5 + 0.5 * Math.sin(z * 14) : 0.15; this.rpm += ((b ? 0.98 : 0.2 + this.thr * 0.62) - this.rpm) * Math.min(1, dt * 9); this.burn = b ? 1 : 0; this.spin = b ? 0.1 : 0; this.bodyPitch = b ? Math.sin(t * 60) * 0.006 : this.bodyPitch; this.show(dt, this.v > 0.4 ? -4 : 0); this.spin = 0; this.limiting = false;
  }
  ready() { this.it = undefined; this.u = 24; this.v = 0; this.burn = 0; this.spin = 0; this.rpm = 0.15; this.show(1 / 120, 0); }
  pop(dt) { this.limT -= dt; if (this.limT <= 0) { this.limT = 0.16; this.events.push({ k: 'bang', v: 0.6, q: Math.random() }); } }
  show(dt, ax) {
    const o = pose(this.track, this.D, this.u, this.lat, this.up > 0 ? this.up : this.ry || 0); if (o.i > this.track.n - 6) this.v = 0; const slope = o.a ? 0 : this.up > 0 ? clamp(this.uv / Math.max(20, this.v), -0.12, 0.2) : (this.ry || 0) > 0.05 ? 0.16 : 0; this.nose = (this.nose || 0) + (slope - (this.nose || 0)) * Math.min(1, dt * 9);
    const p = this.track.pts[o.i], cw = Math.cos(o.a); this.x = o.x; this.y = o.y; this.z = o.z; this.pitch = o.pitch + this.nose; this.look += (Math.atan2(this.vl, Math.max(12, this.v)) - this.look) * Math.min(1, dt * 10); this.yaw = o.th + this.look; this.vx = p.fx * this.v * cw + p.rx * this.vl; this.vz = p.fz * this.v * cw + p.rz * this.vl; this.vy = 0; this.grounded = this.up <= 0; this.beta = 0; this.d = 0; this.delta = clamp(this.look * 1.6, -0.4, 0.4);
    this.wheel = this.spin > 0 ? 70 : this.v / 0.31; this.slip = this.spin > 0 && this.v > 0.5 ? 1 : this.pow > 0 && this.gear < 3 ? 0.4 : 0; const q = this.track.project(o.x, o.z, o.i); this.pr = { ...q, s: o.s, i: o.a ? o.i : q.i, lat: o.l, roadY: o.a ? o.y : q.roadY }; this.hint = this.pr.i; this.bodyRoll += (clamp(-this.vl * 0.008, -0.07, 0.07) - this.bodyRoll) * Math.min(1, dt * 7); this.bodyPitch += (clamp(ax * 0.0045, -0.07, 0.06) - this.bodyPitch) * Math.min(1, dt * 7);
  }
  get speed() { return this.v || 0; }
  // толчок бортами; сзади в чужой бампер — чуть теряем ход, но прячемся за ним от ветра
  bump(o) {
    if (this.loop || this.flip || this.ghost > 0 || Math.abs(o.y - this.y) > 1.5) return 0; const p = this.pr.p, dx = o.x - this.x, dz = o.z - this.z, f = dx * p.fx + dz * p.fz, l = dx * p.rx + dz * p.rz; if (f > 4 && f < 26 && Math.abs(l) < 1.6) this.towT = 0.2;
    if (Math.abs(f) > 4.2 || Math.abs(l) > 1.8) return 0; if (Math.abs(l) > 0.9 || Math.abs(f) < 2) { const s = Math.sign(l) || 1; this.lat -= s * (1.8 - Math.abs(l)) * 0.12; if (this.vl * s > 0) { if (this.vl * s > 3) this.events.push({ k: 'hit', v: 4 }); else this.events.push({ k: 'rub', x: this.x + p.rx * s * 0.8, z: this.z + p.rz * s * 0.8 }); this.vl *= -0.3; } } else if (f > 0 && this.v > 5) { const ov = Math.hypot(o.vx, o.vz); if (this.v > ov) { this.v += (ov - this.v) * 0.2; this.events.push({ k: 'hit', v: 3.2 }); } } return 1;
  }
}
// соперник в драге: чем сильнее, тем точнее старт и передачи, раньше видит машины и умнее тратит нитро
export class DragBot {
  constructor(skill = 0.7, seed = 1) { this.sk = skill; this.sd = seed * 7.13; this.g = 0; this.t = 0; this.inp = { steer: 0, thr: 1, brk: 0, hb: false }; this.lane = null; this.l1 = DRAG.launch[0] + 0.09 + this.rnd() * (1 - skill) * 0.32; }
  rnd() { this.sd = (this.sd * 16.807 + 3.17) % 101.3; return this.sd / 101.3 * 2 - 1; }
  think(dt, c) {
    c.gain = this.sk * this.sk; const D = c.D, inp = this.inp; this.t += dt; if (!c.go) { inp.thr = c.rpm < this.l1 ? 1 : 0; return inp; } inp.thr = 1;
    if (c.gear !== this.g) { this.g = c.gear; this.at = 0.935 + this.rnd() * (1 - this.sk) * 0.24; this.lag = this.at > 0.98 ? (this.at - 0.98) * 9 : 0; }
    if (c.gear < 6 && c.up <= 0 && c.v / c.topOf(c.gear) >= Math.min(this.at, 0.985) && (this.lag -= dt) <= 0) c.shift();
    if ((this.k = (this.k || 0) - dt) < 0) { this.k = 0.12 + (1 - this.sk) * 0.3; const s = where(D, c.u).s, see = 60 + c.v * (1.1 + this.sk); let best = -1e9; LANES.forEach((q, i) => { const l = q * D.hw; let v = -Math.abs(l - c.lat) * 3; for (const o of D.cars) { const d = carS(o, c.clock) - s; if (o.lane === i && d > -8 && d < see) v -= 300 * (1 - d / see) + 40; } for (const r of D.ramps) { const d = r.s - s; if (r.big || d <= 0 || d >= see || !r.l.includes(i)) continue; if (!r.tw) v += 26 * this.sk; else v += this.sk > 0.8 && c.v > 58 && c.v < 74 && c.hot !== HOT ? 14 : -60; } if (this.others) for (const o of this.others) if (Math.abs(o.ds) < 9 && Math.abs(o.lat - l) < 2.4) v -= 60; if (v > best) { best = v; this.lane = l; } }); this.ram = D.ramps.some((r) => s > r.s - 6 && s < r.s + r.len); }
    const e = (this.lane ?? 0) - c.lat; this.ds = c.spun && c.up > 0 ? c.roll : 0; inp.steer = this.ds ? (Math.abs(this.ds) > 4.5 ? 0 : -Math.sign(this.ds)) : this.ram ? 0 : clamp(e * 0.55 - c.vl * 0.06, -1, 1); inp.nos = c.nos >= 1 && c.nosT <= 0 && c.gear >= 3 && !this.ram && Math.abs(e) < 1.5 && this.t % 2.3 < 0.5 + this.sk * 1.6; return inp;
  }
}
export { HOT };
