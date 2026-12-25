// Аркадная физика заноса. Чистый JS (браузер и node). Углы как в track.js: yaw 0 = -Z, плюс = вправо.
import { smooth } from './track.js';
export const TUNE = {
  a: 1.22, b: 1.28, iz: 1.55, g: 9.81, muF: 1.42, muR: 1.36, driftMuR: 0.9, driftMuF: 1.0, B: 7.5, C: 1.45,
  accel: 8.5, topV: 47, brake: 11.5, hbDrag: 3.6, steerLo: 0.56, steerHi: 0.13, steerRate: 4.2, steerBack: 6,
  deepBeta: 1.22, deepMax: 1.4, deepLine: 0.6, deepHold: 0.7, deepDrag: 2.2, deepKnee: 0.8, deepSlow: 0.25, deepGrow: 1, deepTurn: 1, deepFree: 0.15, softEdge: 5, softIn: 3, // занос игрока: глубокий угол, держится на газу, гасит скорость
  beta: 0.84, betaMax: 1.02, betaRate: 2.6, yawK: 7, yawD: 5.6, driftPull: 3.8, liftPull: 5.2, liftDrag: 2.3, coast: 1.3, coastV: 0.11, line: 2.6, hbPull: 2.2, rollDrag: 0.012, airDrag: 0.0021,
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// усиленный режим: во сколько раз больше тяга, предел скорости, сцепление (без него на такой скорости не повернуть)
export const HOT = { pow: 1.6, top: 1.25, grip: 1, pull: 1.45, quick: 1.9, pace: 1.15 }, COOL = { pow: 1, top: 1, grip: 1, pull: 1, quick: 1, pace: 1 }; // quick — насколько быстрее машина слушается руля: без этого на такой мощности бьётся о стены
const HL = 2.05, HW = 0.84;
// отсечка: частота хлопков в секунду, неровность, сила подскока, насколько сбивает занос
export const LIMITERS = { street: [9, 0.25, 1, 1], antilag: [6, 0.75, 1.45, 1.35], rally: [4, 0.45, 1.7, 1.2], rotary: [8, 0.6, 0.5, 0.6], v8: [7, 0.1, 1.25, 1.05], crackle: [5, 0.8, 0.35, 0.5] };
// заводская отсечка у каждой машины своя
export const CAR_LIMITER = { hachi: 'crackle', kaze: 'antilag', rei: 'street', oni: 'rally', mame: 'rotary', kuma: 'v8' };
export const limiterOf = (c) => (LIMITERS[c.limiter] ? c.limiter : CAR_LIMITER[c.type] || 'street');
export class Car {
  constructor(track, stats = {}) {
    this.track = track; this.wet = 0; this.hot = COOL; this.setStats(stats); this.dmg = { f: 0, r: 0, l: 0, rt: 0, fs: 0, rs: 0 }; this.events = []; this.falls = 0; this.place(track.startI, 0);
  }
  setStats(s) { const q = (v) => ((v || 3) - 3) / 2; this.pw = 1 + 0.10 * q(s.power); this.gr = 1 + 0.06 * q(s.grip); this.ms = 1 - 0.05 * q(s.weight); this.ez = this.ez || 1; this.dr = 1 + 0.1 * q(s.drift); this.setSetup({}); }
  // настройка в гараже: у каждого выбора есть плюс и минус
  setSetup(c) {
    this.sAcc = { torque: 1.1, top: 0.94 }[c.gearbox] || 1; this.sTop = { torque: 0.92, top: 1.09 }[c.gearbox] || 1;
    this.sGrip = { grip: 1.06, slide: 0.95 }[c.tyres] || 1; this.sAng = { grip: 0.88, slide: 1.12 }[c.tyres] || 1;
    this.sYaw = { calm: 0.78, wild: 1.3 }[c.handling] || 1; this.sHb = { soft: 0.7, hard: 1.35 }[c.hbrake] || 1; this.limType = limiterOf(c);
  }
  place(i, lat) {
    const p = this.track.pts[clamp(i, 0, this.track.n - 1)];
    Object.assign(this, { x: p.x + p.rx * lat, z: p.z + p.rz * lat, y: p.y, vx: 0, vz: 0, vy: 0, yaw: p.th, r: 0, steer: 0, delta: 0, d: 0, dt0: 0, hint: i, air: 0, grounded: true, tumble: 0, pitch: -p.grade, roll: 0, wb: 0, hbk: 0, wreck: 0, rest: 0, rev: 0, limT: 0, limN: 0, limAuto: 0, limiting: false, sag: 0, hop: 0, hopV: 0, hopP: 0, bangs: 0, wallT: 0, hitT: 0, pen0: 0, boost: 0, slick: 0, sticky: 0, flat: 0, spinT: 0, flame: 0, qx: 0, qy: 0, qz: 0, qw: 1, wx: 0, wy: 0, wz: 0, bodyRoll: 0, bodyPitch: 0, beta: 0, wheel: 0, slip: 0, safeI: i, stuck: 0, thr: 0, braking: false, hb: false, off: false, lastAx: 0 });
    this.pr = this.track.project(this.x, this.z, i);
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get dmgTotal() { const d = this.dmg; return Math.min(1, (d.f * 1.3 + d.r + d.l + d.rt) / 3.2); }
  // side: какой стороной приложились спереди или сзади (-1 левый угол, 1 правый, 0 всей шириной) — там и бьются фары, гнётся бампер
  hurt(zone, v, side = 0) { if (!(v > 0)) return; const d = this.dmg, k = zone === 'f' ? 'fs' : zone === 'r' ? 'rs' : ''; if (k) d[k] = clamp((d[k] * d[zone] + side * v) / (d[zone] + v), -1, 1); d[zone] = Math.min(1, d[zone] + v); }
  respawn() {
    const d = this.dmg; for (const k of ['f', 'r', 'l', 'rt']) d[k] = Math.min(0.55, d[k] * 0.6); this.place(Math.max(this.track.startI, this.safeI - 6), 0);
    const p = this.pr.p; this.vx = p.fx * 7; this.vz = p.fz * 7; this.ghost = 2.5; this.events.push({ k: 'respawn' });
  }
  // inp: {steer -1..1, thr 0..1, brk 0..1, hb bool}
  step(dt, inp) {
    if (this.ghost > 0) this.ghost -= dt; this.jam = Math.max(0, (this.jam || 0) - dt * 0.5); this.wallT = Math.max(0, this.wallT - dt); this.hitT = Math.max(0, this.hitT - dt); this.boost = Math.max(0, this.boost - dt); this.slick = Math.max(0, this.slick - dt); this.sticky = Math.max(0, (this.sticky || 0) - dt); this.flat = Math.max(0, (this.flat || 0) - dt);
    if (this.tumble > 0) return this.stepTumble(dt, inp);
    const T = TUNE, tr = this.track, S = Math.sin(this.yaw), Co = Math.cos(this.yaw), fx = S, fz = -Co, rx = Co, rz = S;
    let vf = this.vx * fx + this.vz * fz, vl = this.vx * rx + this.vz * rz; const v = Math.hypot(vf, vl), dT = this.dmgTotal;
    const sr = Math.abs(inp.steer) > Math.abs(this.steer) || inp.steer * this.steer < 0 ? T.steerRate * this.hot.quick : T.steerBack;
    this.steer += clamp(inp.steer - this.steer, -sr * dt, sr * dt); this.thr = inp.thr; this.hb = !!inp.hb; this.hbk += ((inp.hb ? 1 : 0) - this.hbk) * Math.min(1, dt * (inp.hb ? 4.5 : 7)); const hk = this.hbk;
    const beta = v > 1.5 ? Math.atan2(vl, Math.abs(vf)) : 0; this.beta = beta; this.stepRev(dt, inp, v, beta);
    const side = this.pr.lat > 0 ? 1 : -1, over = Math.abs(this.pr.lat) - this.pr.p.hw, off = over > 0.6 && this.grounded; this.off = off;
    const surf = (1 - 0.2 * this.wet) * (off ? 0.66 : 1) * (this.spinT > 0 ? 0.22 : this.slick > 0 ? 0.62 : this.flat > 0 ? 0.8 : 1) * this.gr * this.sGrip * (tr.slick || 1) * this.hot.grip;
    // --- состояние заноса
    const flick = inp.brk > 0.3 && Math.abs(this.steer) > 0.6 && v > 13 && vf > 0, pl = true, power = inp.thr > 0.6 && Math.abs(this.steer) > (pl ? 0.75 : 0.85) && v > (pl ? 7.5 : 9) && v < (pl ? 31 : 26) * this.hot.top && Math.abs(this.r) > (pl ? 0.34 : 0.42); // у соперников ровно та же физика, что у игрока
    if (this.wallT > 0) { this.d = Math.max(0, this.d - dt * 5); this.wb = beta; } else if (this.grounded && vf > 3 && v > 6.5 && (this.hb && Math.abs(this.steer) > 0.1 || flick || power || Math.abs(beta) > 0.24)) { this.d = Math.min(1, this.d + dt * (this.hb ? 2.9 : 2.2)); this.dt0 = 0.22; }
    else { if (this.d < 0.02) this.wb = beta; this.dt0 -= dt; if (this.dt0 < 0 && Math.abs(beta) < 0.13 || v < 5) this.d = Math.max(0, this.d - dt * 3.2); }
    const d = this.d;
    // --- руль
    const lim = T.steerLo + (T.steerHi - T.steerLo) * smooth(3, 36, v), pullD = (this.dmg.rt - this.dmg.l) * 0.035 * Math.min(1, v / 12);
    let delta = this.steer * lim * (this.wallT > 0 && this.steer * (this.wallS || 0) > 0 ? 0.4 : 1) + pullD + beta * 0.75 * smooth(0.07, 0.2, Math.abs(beta)) * (vf > 0 ? 1 : 0); delta = clamp(delta, -0.75, 0.75); this.delta = delta;
    let ax = 0, az = 0, rAcc = 0, spin = Math.max(0, vf);
    this.braking = false;
    if (this.grounded) {
      let Fx = 0; const P = T.accel * this.hot.pow * this.sAcc * this.pw * this.ms * this.ez ** 2 * (1 - 0.4 * dT) * (off ? 0.75 : 1);
      if (inp.thr > 0) Fx += inp.thr * (this.limiting ? 0.45 : 1) * P * Math.max(0, 1 - (Math.max(0, vf) / (T.topV * this.hot.top * this.sTop * this.ez * (this.boost > 0 ? 1.22 : 1) * (1 - 0.18 * dT))) ** 2) * (1 - 0.16 * d) * (this.cap ? clamp((this.cap - v) * 0.35, 0, 1) : 1); if (this.cap && v > this.cap) Fx -= (v - this.cap) * 0.9; // cap — потолок спокойной поездки
      if (this.boost > 0 && !inp.brk) Fx += 7.5 * Math.min(1, this.boost * 3) * Math.max(0, 1 - vf / 62);
      if (this.sticky > 0) Fx -= Math.max(0, vf - 8) * 0.55; if (this.flat > 0) Fx -= vf * 0.16; // нори на колёсах; пробитые шины
      if (inp.brk > 0) { if (vf > 0.7) { Fx -= inp.brk * T.brake * surf * (1 - 0.45 * d); this.braking = true; } else if (vf > -9) Fx -= inp.brk * 4.5; }
      if (hk > 0.02) Fx -= Math.sign(vf) * Math.min(T.hbDrag * hk * this.sHb, Math.abs(vf) * 4);
      if (!inp.brk && this.boost <= 0) Fx -= Math.max(0, 1 - inp.thr * 2.5) * clamp(vf, -1, 1) * (T.coast + Math.abs(vf) * T.coastV) * (1 - 0.65 * d); // торможение двигателем
      Fx -= vf * (T.rollDrag + (off ? 0.28 : 0)) + vf * Math.abs(vf) * T.airDrag;
      const muF = (T.muF + (T.driftMuF - T.muF) * d) * surf, mr = T.muR + (T.driftMuR - T.muR) * d, muR = (mr + (0.62 - mr) * hk * (1 - 0.6 * d)) * surf;
      const uf = Math.max(Math.abs(vf), 3), dir = vf < -0.5 ? -1 : 1, curve = (al) => Math.sin(T.C * Math.atan(T.B * al));
      const af = Math.atan2(vl + T.a * this.r, uf) - delta * dir, ar = Math.atan2(vl - T.b * this.r, uf);
      const low = smooth(0, 3, v), Ff = -muF * T.g * 0.5 * curve(af), Fr = -muR * T.g * 0.5 * curve(ar);
      const cd = Math.cos(delta), sd = Math.sin(delta); let Fl = Ff * cd + Fr; const FxT = Fx - Math.abs(Ff * sd) * 0.35 * (1 - d);
      // в заносе тяга тянет машину внутрь поворота — это и держит дугу
      // газ отпущен — колёса цепляются и машина заворачивает туда, куда смотрит нос, теряя скорость
      const lift = d * (1 - inp.thr), bite = smooth(0.1, 0.5, Math.abs(beta)) * smooth(4, 11, v) * d * surf * this.hot.pull / this.hot.grip * (pl ? T.deepFree + (T.deepTurn - T.deepFree) * Math.min(1, Math.max(0, -Math.sign(beta) * this.steer)) : 1); // руль отпущен — дуга распрямляется, а машина ещё боком
      Fl += -Math.sign(beta) * bite * (T.driftPull * (0.35 + 0.65 * inp.thr) + T.liftPull * lift + T.hbPull * hk + T.line * clamp(-Math.sign(beta) * this.steer, -0.6, 1)); // рулём в поворот — дуга уже, от поворота — шире
      rAcc = (T.a * Ff * cd - T.b * Fr) / T.iz * (0.35 + 0.65 * low);
      if (this.slick > 0) rAcc += Math.sin(this.slick * 11) * 5 * low; if (this.flat > 0) rAcc += Math.sin(this.flat * 9) * 2.2 * low;
      if (d > 0.01) {
        // руль управляет углом заноса, а не «колёсами» — поэтому легко держать
        const st = Math.abs(this.steer) < 0.05 ? 0 : pl ? Math.sign(this.steer) * Math.abs(this.steer) ** T.deepLine : this.steer, bm = (pl ? T.deepMax : T.betaMax) * (tr.angle || 1), amp = (pl ? T.deepBeta : T.beta) * this.dr * this.sAng * (tr.angle || 1) * (0.86 + 0.14 * inp.thr + 0.22 * hk), want = clamp(-st * amp, -bm, bm);
        const aw = Math.abs(this.wb), grow = pl && st * this.wb <= 0 && Math.abs(want) > aw, br = T.betaRate * this.hot.quick * this.sYaw * (st * this.wb > 0 ? 1.5 : pl && !st && inp.thr > 0.6 ? T.deepHold : grow ? (aw > T.deepKnee ? T.deepSlow * this.hot.quick ** 2 : hk > 0.3 ? 1 : T.deepGrow) : 1); /* руль отпущен, газ в пол — машина ещё едет боком, выравнивает её руль в другую сторону */ this.wb += clamp(want - this.wb, -br * dt, br * dt); // угол набирается плавно
        const wVel = v > 3 ? Fl * Math.cos(beta) / v : 0, target = wVel + (beta - this.wb) * 3.3;
        rAcc = rAcc * (1 - 0.92 * d) + clamp((target - this.r) * T.yawK * this.sYaw, -11, 11) * d;
        const scrub = (0.45 + T.liftDrag * 0.5 * (1 - inp.thr)) * d * Math.abs(Math.sin(beta)) * (0.5 + 0.5 * (1 - inp.thr)); const deep = pl ? T.deepDrag / this.ez ** 2 * d * Math.max(0, Math.abs(beta) - 0.5) * smooth(9, 24, v) : 0, sq = (scrub * 2 + deep) / Math.max(1, v); ax -= this.vx * sq; az -= this.vz * sq;
      }
      if (this.soft && T.softEdge) { const p = this.pr.p, sd = Math.sign(this.pr.lat), e = clamp((Math.abs(this.pr.lat) - p.hw + T.softIn) / 2, 0, 1), out = (this.vx * p.rx + this.vz * p.rz) * sd; if (e > 0 && out > 0) { const q = out * e * T.softEdge * sd; ax -= p.rx * q; az -= p.rz * q; } } // спокойная поездка: у края дорога мягко отводит от стены
      this.lastAx += (FxT - this.lastAx) * Math.min(1, dt * 7);
      ax += fx * FxT + rx * Fl; az += fz * FxT + rz * Fl; this.latA = Fl;
      // занос не должен съедать скорость, пока игрок держит газ
      const eat = Fl * Math.sin(beta); if (eat < 0 && d > 0.05 && v > 1) { const q = -eat * d * (0.45 + 0.27 * inp.thr) * (1 - 0.45 * hk) / v; ax += this.vx * q; az += this.vz * q; }
      // уклон
      const e = 1.2, q0 = this.pr.p, flatR = over < 1.2, gx = flatR ? -q0.grade * q0.fx : (tr.heightNear(this.x + e, this.z, this.hint) - tr.heightNear(this.x - e, this.z, this.hint)) / (2 * e), gz = flatR ? -q0.grade * q0.fz : (tr.heightNear(this.x, this.z + e, this.hint) - tr.heightNear(this.x, this.z - e, this.hint)) / (2 * e); // на полотне наклон берём у дороги: скала рядом машину не качает
      const sl = Math.hypot(gx, gz), ks = sl > 0.35 ? 1 : 0.75, dv = 1 + sl * sl; ax -= T.g * gx * ks / dv; az -= T.g * gz * ks / dv; this.gx = gx; this.gz = gz;
      spin = this.hb ? 0 : Math.max(vf, 0) + d * inp.thr * 20 + (inp.thr > 0.9 && v < 7 ? 6 : 0);
      if (over > 1.5 && sl > 0.3 && this.y > this.pr.roadY + 0.1) { const up = (this.vx * gx + this.vz * gz) / sl; if (up > 0) { const q = up * Math.min(1, dt * 7) / sl; this.vx -= gx * q; this.vz -= gz * q; } } // на откос у дороги не въехать
      const wantP = Math.atan(gx * fx + gz * fz), E = 0.84, wantR = Math.atan(gx * rx + gz * rz) + (flatR && over > -E && !/rail|wall|guard/.test(q0.side[side]) ? clamp((tr.heightNear(this.x + q0.rx * E * side, this.z + q0.rz * E * side, this.hint, this.y) - tr.heightNear(this.x - q0.rx * E * side, this.z - q0.rz * E * side, this.hint, this.y)) / (2 * E), -0.4, 0.4) * side * Math.cos(this.yaw - this.pr.th) : 0); // одна сторона колёс за краем дороги — машина кренится
      this.pitch += (wantP - this.pitch) * Math.min(1, dt * 14); this.roll += (wantR - this.roll) * Math.min(1, dt * 14);
      if (sl > 0.75 && this.y < this.pr.roadY - 1.5) return this.startTumble();
    }
    this.r += rAcc * dt; this.r *= 1 - Math.min(1, dt * (this.grounded ? 0.5 + 3 * (1 - smooth(0, 3, v)) : 0.2)); this.r = clamp(this.r, -3.4, 3.4); if (this.spinT > 0) { this.spinT -= dt; if (this.grounded && v > 3) this.r = (this.spinD || 1) * 6.6 * Math.min(1, this.spinT * 4 + 0.25); }
    this.yaw = wrap(this.yaw + this.r * dt); this.vx += ax * dt; this.vz += az * dt;
    if (this.grounded && v < 0.35 && !inp.thr && !inp.brk) { this.vx *= 0.8; this.vz *= 0.8; }
    const x0 = this.x, z0 = this.z; this.x += this.vx * dt; this.z += this.vz * dt; this.pr = tr.project(this.x, this.z, this.hint);
    if (tr.moundHit?.(this.x, this.z, this.y, this.pr)) { // упёрлась в насыпь или портал туннеля снаружи: внутрь не пускает
      const q = Math.hypot(this.vx, this.vz); this.x = x0; this.z = z0; this.pr = tr.project(x0, z0, this.hint); this.vx *= -0.25; this.vz *= -0.25; if (q > 4) { this.hitT = 1.5; this.events.push({ k: 'hit', v: Math.min(9, q * 0.5) }); this.hurt('f', Math.min(0.2, q * 0.008)); }
    }
    this.hint = this.pr.i;
    // --- вертикаль
    const h = tr.heightAt(this.x, this.z, this.pr, this.y); const ny = this.y + (this.vy - 13 * dt) * dt;
    if (this.grounded) {
      const rough = Math.abs(this.pr.lat) > this.pr.hw + 1.2 && !/wall|guard/.test(this.pr.p.side[side]), sg = this.sag, gvy = (h - this.y + sg) / dt; // по обочине и траве подвеска сглаживает неровности: машина не скачет
      if (rough ? h < ny - 0.3 - Math.max(0, sg) : h < ny - sg - 0.16 || gvy < this.vy - 260 * dt && h < ny - sg - 0.05) { this.sag = 0; this.grounded = false; this.air = 0; this.vy = clamp(this.vy, -6, 2); this.y = Math.min(ny, this.y + 0.02); } // наехал на бугор — не взлетает
      else { const y0 = this.y; const e = clamp(this.sag, -0.4, 0.4) * (1 - Math.min(1, dt * 9)); this.y = rough ? y0 + (h - y0) * Math.min(1, dt * 22) : h + (Math.abs(e) < 0.004 ? 0 : e); this.sag = this.y - h; this.vy = clamp(rough ? (this.y - y0) / dt : gvy, -14, 14); if (!rough && gvy > v * 1.15 + 4) { this.vx *= 0.9; this.vz *= 0.9; } }
    } else {
      this.air += dt; this.vy -= 13 * dt; this.y += this.vy * dt; this.pitch -= dt * 0.22;
      if (this.y <= h) { const hit = -this.vy - 2; this.y = h; this.grounded = true; if (hit > 5) { this.hurt('f', (hit - 5) * 0.03); this.events.push({ k: 'hit', v: hit }); } this.vy = 0; }
      else if (this.air > (this.y - h > 3 ? 0.2 : 0.45) && this.y < this.pr.roadY + 1 && Math.abs(this.pr.lat) > this.pr.p.hw + 1.5) return this.startTumble();
    }
    this.collideSides(side);
    if (Math.abs(this.pr.lat) < this.pr.p.hw && this.grounded && Math.abs(this.y - this.pr.roadY) < 1) this.safeI = this.pr.i;
    // --- кузов и колёса для картинки
    this.bodyRoll += (clamp((this.latA || 0) * 0.0085, -0.1, 0.1) - this.bodyRoll) * Math.min(1, dt * 7); this.bodyPitch += (clamp(this.lastAx * 0.0055, -0.06, 0.05) - this.bodyPitch) * Math.min(1, dt * 7);
    this.wheel = spin / 0.31; this.slip = this.grounded ? clamp(d * smooth(0.1, 0.45, Math.abs(beta)) + (this.hb && v > 3 ? 0.5 : 0) + (this.braking && inp.brk > 0.9 && v > 8 ? 0.25 : 0), 0, 1) : 0;
  }
  // перегазовка: обороты упираются в отсечку, выхлоп бахает, машина подпрыгивает и занос чуть срывается
  stepRev(dt, inp, v, beta) {
    const deep = this.grounded && v > 13 && this.hitT <= 0 && this.d > 0.8 && inp.thr > 0.9 && Math.abs(beta) > 0.55; this.limAuto = deep ? this.limAuto + dt : Math.min(0, this.limAuto + dt); if (this.limAuto > 1.9) this.limAuto = -1.6;
    if (this.hitT > 0) this.limAuto = Math.min(0, this.limAuto); const auto = this.limAuto > 1.35, on = !!inp.rev || auto; this.rev += ((on ? 1 : 0) - this.rev) * Math.min(1, dt * (on ? 9 : 6)); this.limiting = on && this.rev > 0.86;
    if (this.limiting) {
      this.limT -= dt; if (this.limT <= 0) {
        const L = LIMITERS[this.limType], n = ++this.limN, R = ((Math.sin(n * 91.7) * 43758.5) % 1 + 1) % 1, k = L[2] * (auto && !inp.rev ? 0.6 : 1); this.limT = 1 / L[0] * (1 + (R - 0.5) * 2 * L[1]);
        const hk = this.wallT > 0 ? 0 : Math.max(0, 1 - this.dmgTotal * 2.5); /* побитая машина не подпрыгивает */ const jp = !inp.rev ? 0 : v < 6 ? 2 : 1; /* в долгом заносе отсечка включается сама — кузов при этом не прыгает; стоя на месте с Shift машина приплясывает */ this.hopV += 0.75 * k * hk * jp; this.hopP += 0.32 * k * hk * jp * (R > 0.3 ? 1 : -0.6); if (this.grounded && v > 4) this.r += (R - 0.5) * 1.5 * L[3] * k * (0.4 + this.d); this.bangs++; this.events.push({ k: 'bang', v: k, q: R });
      }
    } else this.limT = 0;
    this.hopV += (-this.hop * 260 - this.hopV * 13) * dt; this.hop = Math.max(-0.03, this.hop + this.hopV * dt); this.hopA = (this.hopA || 0) + (this.hopP - (this.hopA || 0) * 9) * dt * 6; this.hopP *= 1 - Math.min(1, dt * 9);
  }
  collideSides(sd) {
    const pr = this.pr, p = pr.p; this.gap = 9; if (Math.abs(this.y - pr.roadY) > 2.2 || Math.abs(pr.al) > 4) return;
    const type = p.side[sd]; if (type !== 'rail' && type !== 'wall' && type !== 'guard') return;
    let rail = null; if (type === 'rail') { rail = p.rail && this.track.rails[p.rail[sd]]; if (!rail || rail.broken) return; }
    const lim = pr.hw + (type === 'rail' ? 1.15 : 1.7), rel = this.yaw - pr.th, c = Math.cos(rel), s = Math.sin(rel);
    const back = rail && pr.lat * sd > lim ? -1 : 1; let pen = 0, cx = 0, cy = 0, far = -9; // back: машина за отбойником, держим её снаружи
    for (const f of [HL, -HL]) for (const w of [HW, -HW]) { const l = ((pr.lat + f * s + w * c) * sd - lim) * back; if (l > far) { far = l; this.gapX = f; this.gapY = w; } if (l > pen) { pen = l; cx = f; cy = w; } }
    this.gap = Math.max(0, -far); const was = this.pen0; this.pen0 = pen; if (pen > 3) return;
    const nx = pr.rx * sd * back, nz = pr.rz * sd * back, S = Math.sin(this.yaw), C = Math.cos(this.yaw); let im = 0, touch = false;
    if (pen > 0) im = Math.max(0, this.vx * nx + this.vz * nz); const ir = far > -0.04 ? Math.max(0, this.vx * nx + this.vz * nz) : 0; // отбойник чувствует удар с того же расстояния, с которого гасится ход, иначе удар «не замечен» и он цел
    if (rail && back > 0 && !this.soft && ir > 1.5) rail.wear = (rail.wear || 0) + ir; // отбойник копит удары
    if (rail && back > 0 && !this.soft && (ir > 6 || ir > 2.5 && rail.wear > 8)) { rail.broken = true; this.hitT = 1.5; this.hurt(cx > 0 ? 'f' : 'r', 0.3, Math.sign(cy) * Math.min(1, 1.6 * Math.abs(c))); this.vx *= 0.86; this.vz *= 0.86; this.events.push({ k: 'rail', id: rail.id, vx: this.vx, vz: this.vz, v: ir }); return; }
    /* с изнанки отбойник не держит: машина, попавшая за него, сносит секцию и выезжает на дорогу, а не застревает */
    if (back < 0 && ir > 0.35) { rail.broken = true; this.vx *= 0.92; this.vz *= 0.92; this.events.push({ k: 'rail', id: rail.id, vx: this.vx, vz: this.vz, v: Math.max(3, ir) }); return; }
    // наехал на торец: теряет скорость и плавно соскальзывает вбок, без рывка и прыжка
    if (was <= 0 && pen > 0.45) { const v = this.speed; if (v > 4) { this.vx *= 0.7; this.vz *= 0.7; this.hitT = 1.5; this.events.push({ k: 'hit', v: Math.min(9, v * 0.4) }); this.hurt('f', Math.min(0.12, v * 0.004), Math.sign(cy)); } }
    // касание: каждый угол у стены не даёт двигаться в неё (с учётом вращения), поэтому машина скользит вдоль, а не бьётся о стену каждый кадр
    for (let n = 0; n < 3; n++) for (const f of [HL, -HL]) for (const w of [HW, -HW]) {
      const l = ((pr.lat + f * s + w * c) * sd - lim) * back; if (l < -0.04) continue; touch = true;
      const ox = S * f + C * w, oz = -C * f + S * w, arm = -oz * nx + ox * nz, vc = this.vx * nx + this.vz * nz + this.r * arm; if (vc <= 0) continue;
      const J = vc / (1 + arm * arm / 1.9); this.vx -= nx * J; this.vz -= nz * J; this.r -= arm * J / 1.9;
    }
    if (pen > 0.01) { const push = Math.min(pen, Math.max(Math.min(0.2, (pen - 0.01) * 0.12), Math.min(0.05, im / 200))); this.x -= nx * push; this.z -= nz * push; pr.lat -= push * sd * back; }
    if (!touch) return; this.wallT = 0.25; this.wallS = sd * back; this.r = clamp(this.r, -2.2, 2.2);
    { const vt = this.vx * p.fx + this.vz * p.fz, fr = Math.min(Math.abs(vt), im * 0.6 + 0.006) * Math.sign(vt); this.vx -= p.fx * fr; this.vz -= p.fz * fr; if (im > 1) this.hitT = 1.5; if (im > 0.4 || Math.abs(vt) > 5) this.events.push({ k: im > 2.6 ? 'hit' : 'scrape', v: im }); }
    if (im > 2.6) { const q = (im - 2.6) * 0.036, al = Math.abs(s); this.hurt(cx > 0 ? 'f' : 'r', q * (al > 0.35 ? 1 : 0.35), Math.sign(cy) * Math.min(1, 1.6 * Math.abs(c))); this.hurt(cy > 0 ? 'rt' : 'l', q * (al > 0.35 ? 0.5 : 0.9)); }
  }
  // --- падение: твёрдое тело, катится по склону сколько хочет, пока игрок не нажмёт «вернуться»
  startTumble() {
    this.tumble = 0.001; this.rest = 0; this.grounded = false; this.falls++; this.d = 0; this.slip = 0; this.braking = false; this.hbk = 0;
    const cy = Math.cos(-this.yaw / 2), sy = Math.sin(-this.yaw / 2), cx = Math.cos(this.pitch / 2), sx = Math.sin(this.pitch / 2), cz = Math.cos(this.roll / 2), sz = Math.sin(this.roll / 2);
    this.qx = sx * cy * cz + cx * sy * sz; this.qy = cx * sy * cz - sx * cy * sz; this.qz = cx * cy * sz - sx * sy * cz; this.qw = cx * cy * cz + sx * sy * sz;
    const v = this.speed, l = v || 1, k = 0.05 + v * 0.02; this.wx = this.vz / l * k * 1.6; this.wz = -this.vx / l * k * 1.6; this.wy = -this.r * 0.5; this.events.push({ k: 'fall' });
  }
  axis(i) { const { qx: x, qy: y, qz: z, qw: w } = this; return i === 0 ? [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)] : i === 1 ? [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)] : [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]; }
  stepTumble(dt, inp) {
    const tr = this.track, T0 = this.tumble; this.tumble += dt; this.beta = 0; this.wheel *= 1 - dt; this.slip = 0; this.r = 0; this.thr = 0; this.latA = 0; this.bodyRoll *= 0.95; this.bodyPitch *= 0.95; if (this.autoBack && this.tumble > 4.2) return this.respawn();
    if (this.rest > 1.2) { this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; return; }
    this.vy -= 12 * dt; this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; this.pr = tr.project(this.x, this.z, this.hint); this.hint = this.pr.i;
    let { qx: x, qy: y, qz: z, qw: w, wx, wy, wz } = this; const h2 = dt * 0.5; x += h2 * (wx * w + wy * z - wz * y); y += h2 * (wy * w + wz * x - wx * z); z += h2 * (wz * w + wx * y - wy * x); w += h2 * (-wx * this.qx - wy * this.qy - wz * this.qz); const ql = Math.hypot(x, y, z, w); this.qx = x / ql; this.qy = y / ql; this.qz = z / ql; this.qw = w / ql;
    const e = 1.4, gx = (tr.heightNear(this.x + e, this.z, this.hint, this.y) - tr.heightNear(this.x - e, this.z, this.hint, this.y)) / (2 * e), gz = (tr.heightNear(this.x, this.z + e, this.hint, this.y) - tr.heightNear(this.x, this.z - e, this.hint, this.y)) / (2 * e), l = Math.hypot(gx, 1, gz), nx = -gx / l, ny = 1 / l, nz = -gz / l;
    const A = [this.axis(0), this.axis(1), this.axis(2)], dt3 = (a) => a[0] * nx + a[1] * ny + a[2] * nz, dr = dt3(A[0]), du = dt3(A[1]), df = dt3(A[2]), ext = Math.abs(dr) * 0.86 + Math.abs(du) * 0.6 + Math.abs(df) * 1.95, cy = this.y + 0.6, hh = tr.heightNear(this.x, this.z, this.hint, this.y), pen = ext - (cy - hh) * ny;
    if (pen > 0) {
      this.y += Math.min(pen, 0.5) * ny + Math.max(0, pen - 0.5); const vn = this.vx * nx + this.vy * ny + this.vz * nz; const im = Math.max(0, -vn);
      if (vn < 0) { const j = im * (im > 3 ? 1.36 : 1); this.vx += nx * j; this.vy += ny * j; this.vz += nz * j; }
      const v = Math.hypot(this.vx, this.vy, this.vz), rx = (ny * this.vz - nz * this.vy) / ext, ry = (nz * this.vx - nx * this.vz) / ext, rz = (nx * this.vy - ny * this.vx) / ext; // качение
      const g = Math.min(1, dt * (4 + im * 9)); this.wx += (rx - this.wx) * g; this.wy += (ry * 0.4 - this.wy) * g; this.wz += (rz - this.wz) * g;
      const drag = Math.max(0, 1 - dt * (0.35 + (v < 7 ? 1.1 : 0) + (ny > 0.9 ? 0.8 : 0)) - im * 0.012); this.vx *= drag; this.vy *= drag; this.vz *= drag;
      if (im > 2.2) { // удар: мнёт ту сторону, которой приложился, и отрывает куски
        const c = [[df > 0 ? 'f' : 'r', Math.abs(df)], [dr > 0 ? 'l' : 'rt', Math.abs(dr)], ['f', Math.abs(du) * 0.5], ['r', Math.abs(du) * 0.4]]; for (const [k, q] of c) this.hurt(k, q * im * 0.022); this.wreck = Math.min(1, this.wreck + 0.03 + im * 0.012);
        const R = (q) => (((this.tumble * q) % 1) - 0.5) * im * 0.28; this.wx += R(971); this.wy += R(613) * 0.6; this.wz += R(787); this.events.push({ k: 'hit', v: im, crash: 1 });
      }
      if (v < 3.2) { // успокаиваемся на ближайшей грани: колёса, крыша или борт
        const a = Math.abs(du) >= Math.abs(dr) ? A[1] : A[0], s = Math.sign(a === A[1] ? du : dr) || 1, k = dt * 9; this.wx = this.wx * (1 - dt * 5) + (a[1] * nz - a[2] * ny) * s * k; this.wy = this.wy * (1 - dt * 5) + (a[2] * nx - a[0] * nz) * s * k; this.wz = this.wz * (1 - dt * 5) + (a[0] * ny - a[1] * nx) * s * k;
        const q = Math.max(0, 1 - dt * 3); this.vx *= q; this.vz *= q; if (Math.max(Math.abs(du), Math.abs(dr)) > 0.985 && v < 1.6) this.rest += dt;
      }
    }
    const wl = Math.hypot(this.wx, this.wy, this.wz); if (wl > 11) { const q = 11 / wl; this.wx *= q; this.wy *= q; this.wz *= q; }
    // край карты
    const G = tr.grid, m = 25, X1 = G.x0 + (G.nx - 1) * G.cell - m, Z1 = G.z0 + (G.nz - 1) * G.cell - m; if (this.x > X1 || this.x < G.x0 + m) { this.x = clamp(this.x, G.x0 + m, X1); this.vx *= -0.2; } if (this.z > Z1 || this.z < G.z0 + m) { this.z = clamp(this.z, G.z0 + m, Z1); this.vz *= -0.2; }
    // обратно в углы для картинки и сети (порядок YXZ)
    const [f0, f1, f2] = A[2], u1 = A[1][1], r1 = A[0][1]; this.pitch = Math.asin(clamp(-f1, -1, 1)); this.yaw = -Math.atan2(f0, f2); this.roll = Math.atan2(r1, u1);
  }
  // толчок от чужой машины (позиция и скорость чужой)
  bump(o) {
    if (this.ghost > 0 || o.ghost > 0 || this.tumble || Math.abs(o.y - this.y) > 2) return 0;
    const dx = this.x - o.x, dz = this.z - o.z, d2 = dx * dx + dz * dz; if (d2 > 30) return 0;
    // прямоугольник к прямоугольнику в осях чужой машины: гладкие борта, машины не сцепляются
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), OS = Math.sin(o.yaw), OC = Math.cos(o.yaw), q0 = this.yaw - o.yaw, sr = Math.abs(Math.sin(q0)), cr = Math.abs(Math.cos(q0));
    const lx = dx * OC + dz * OS, lz = dx * OS - dz * OC, px = HW + HW * cr + HL * sr * 0.8 - Math.abs(lx), pz = HL + HL * cr + HW * sr - Math.abs(lz); if (px <= 0 || pz <= 0) return 0;
    if (this.speed < 7) { this.jam = (this.jam || 0) + 1 / 60; if (this.jam > 1.2) { this.jam = 0; this.ghost = 1.5; return 0; } } // сцепились на малом ходу: на миг проходят насквозь
    let best, bx, bz; if (px < pz) { best = px; const g = lx < 0 ? -1 : 1; bx = OC * g; bz = OS * g; } else { best = pz; const g = lz < 0 ? -1 : 1; bx = OS * g; bz = -OC * g; }
    best = Math.min(best, 0.25); this.x += bx * best * 0.5; this.z += bz * best * 0.5;
    const vn = (this.vx - o.vx) * bx + (this.vz - o.vz) * bz; if (Math.hypot(this.vx - o.vx, this.vz - o.vz) > 2) this.events.push({ k: 'rub', x: this.x - bx * HW, z: this.z - bz * HW }); if (vn >= 0) return 0;
    const j = -vn * 0.62; this.vx += bx * j; this.vz += bz * j; const lf = -(bx * S - bz * C), lr = -(bx * C + bz * S); this.r += clamp(lr * lf * j * 0.3, -1, 1);
    if (-vn > 2.5) { const q = (-vn - 2.5) * 0.02; this.hurt(Math.abs(lf) > 0.6 ? (lf > 0 ? 'f' : 'r') : lr > 0 ? 'rt' : 'l', q, clamp(-(dx * C + dz * S) / HW, -1, 1)); this.events.push({ k: 'hit', v: -vn }); } return -vn;
  }
}

// Очки за занос
const NEAR = 1.3; // метры от угла машины до стены или отбойника
export class Score {
  constructor() { this.total = 0; this.cur = 0; this.mult = 1; this.t = 0; this.best = 0; this.hold = 0; this.close = 0; this.last = null; }
  update(dt, c) {
    const a = Math.abs(c.beta), v = c.speed; this.last = null;
    if (c.soft && (c.tumble || c.hitNow)) { const g = Math.round(this.cur * this.mult); this.flush(); this.hold = this.near = this.nearT = 0; if (g > 40) this.last = { got: g }; return; } // спокойный режим: задел борт — очки остаются
    if (c.tumble || c.hitNow) { if (this.cur > 50) this.last = { lost: Math.round(this.cur * this.mult * (c.hot === HOT ? 0.5 : 1)) }; if (c.hot === HOT && this.cur > 50) this.total += Math.round(this.cur * this.mult * 0.5); /* в усиленном режиме удар забирает половину, а не всё */ this.cur = 0; this.mult = 1; this.t = 0; this.hold = 0; this.near = this.nearT = 0; return; }
    const on = c.grounded && !c.off && c.d > 0.4 && a > 0.2 && v > 7;
    if (on && c.limiting) this.cur += dt * 60; // бахать в заносе выгодно, но он сбивается
    if (on) {
      const gap = c.pr.p.hw - Math.abs(c.pr.lat); this.close = gap < 1.7 ? 1 : 0; const g = c.gap ?? 9, w = g < NEAR && c.wallT <= 0 && v > 9 ? 1 - g / NEAR : -1; this.near = w < 0 ? 0 : 1.5 + w * 1.5; this.nearT = this.near ? (this.nearT || 0) + dt : 0; this.t += dt; this.hold = 1.1; // вплотную к стене, не касаясь: очки до ×3
      this.cur += dt * v * (0.35 + a) * 4.2 * Math.max(1 + this.close * 0.6, this.near); this.mult = Math.min(5, 1 + Math.floor(this.t / 1.6) * 0.5);
    } else { this.close = this.near = this.nearT = 0; if (this.cur > 0) { this.hold -= dt; if (this.hold <= 0) { const g = Math.round(this.cur * this.mult); if (g > 40) { this.total += g; this.best = Math.max(this.best, g); this.last = { got: g }; } this.cur = 0; this.mult = 1; this.t = 0; } } }
  }
  flush() { const g = Math.round(this.cur * this.mult); if (g > 40) { this.total += g; this.best = Math.max(this.best, g); } this.cur = 0; this.mult = 1; this.t = 0; }
}

// Автопилот: соперники-боты и тесты. grip — смелость в поворотах, top — предел на прямых, turn — насколько выкручивает руль в заносе
// уровни соперников: grip/top/turn — обычная гонка, mad/madTop — усиленный режим (автору понравился темп уровня 2), sk — насколько ровно едут
export const LEVELS = [
  { name: 'Rookie', grip: 6.8, top: 30, turn: 0.75, mad: 5.39 / 6.8 * 0.8, madTop: 23, sk: 0.45, up: 0.2 },
  { name: 'Street', grip: 8.5, top: 34, turn: 0.75, mad: 0.57, madTop: 24.5, sk: 0.55, up: 0.2 },
  { name: 'Pro', grip: 11, top: 38, turn: 0.4, mad: 5.39 / 11, madTop: 26, sk: 0.7, up: 0.14 },
  { name: 'Legend', grip: 13, top: 44, turn: 0.35, mad: 6.6 / 13, madTop: 31, sk: 0.86, up: 0.07 }];
export const BOT = { ...LEVELS[2] };
export const botSkill = (lv, i) => LEVELS[lv].sk + LEVELS[lv].up * (i % 3);
export class Bot {
  constructor(skill = 0.8, lane = 0, seed = 1, B = BOT) { this.B = B; this.sk = skill; this.lane = lane; this.seed = seed; this.hbT = 0; this.cd = 0; this.t = 0; this.inp = { steer: 0, thr: 0, brk: 0, hb: false }; }
  think(dt, c) {
    c.autoBack = true;
    const tr = c.track, v = c.speed, i = c.pr.i, P = tr.pts, inp = this.inp; this.t += dt; this.cd -= dt; this.hbT -= dt;
    const la = clamp(Math.round((5 + v * 0.62) / 2), 3, 20), q = P[Math.min(tr.n - 1, i + la)], wk = tr.works?.find((w) => i + la > w.i0 - 16 && i < w.i1 + 4); let lane = wk ? -wk.sd * 3 + this.lane * 0.3 : this.lane + Math.sin(this.t * 0.4 + this.seed) * 0.7 + clamp(q.k * 60, -1.8, 1.8);
    // усиленный режим: рядом живой игрок — подрезает, прижимает и толкает, потом отпускает на пару секунд
    const f = this.foe; this.ramT = (this.ramT || 0) + dt; if (this.ramT > 5.5) this.ramT = 0; const ram = f && !wk && this.ramT < 4 && f.ds > -16 && f.ds < 18 ? clamp(f.lat + (Math.abs(f.ds) < 5 ? Math.sign(f.lat - c.pr.lat) * 2.5 : 0), -c.pr.hw + 1.9, c.pr.hw - 1.9) : null; if (ram !== null) lane = ram;
    const tx = q.x + q.rx * lane - c.x, tz = q.z + q.rz * lane - c.z, dir = v > 3 ? Math.atan2(c.vx, -c.vz) : c.yaw, err = wrap(Math.atan2(tx, -tz) - dir);
    const hot = c.hot, B = this.B; // темп свой и постоянный: никого не ждёт и не догоняет
    let vmax = 60; for (let j = 0; j < 45; j++) { const p = P[Math.min(tr.n - 1, i + j)], k = Math.abs(p.k); if (k > 0.004) { const vc = Math.sqrt(B.grip * hot.pull * (hot.pow > 1 ? B.mad : 1) * (tr.slick || 1) * (0.3 + 0.7 * this.sk) * (1 - 0.2 * c.wet) / k); vmax = Math.min(vmax, Math.sqrt(vc * vc + 2 * 6 * Math.max(0, j * 2 - 6))); } } vmax = Math.min(vmax, (hot.pow > 1 ? B.madTop : B.top) * hot.top * (0.75 + 0.25 * this.sk)) * (ram !== null && f.ds > 2 ? 1.12 : 1);
    const kn = P[Math.min(tr.n - 1, i + Math.round(v * 0.22))].k, at = (m) => P[Math.min(tr.n - 1, i + Math.round(m / 2))].k;
    if (c.d > 0.3) { const want = clamp(err * 1.5 + kn * 13, -1, 1); inp.steer = want; if (Math.abs(kn) > 0.012) inp.thr = 1; } else inp.steer = clamp(err * 3.2, -1, 1);
    inp.hb = this.hbT > 0; const dv = vmax - v; inp.thr = dv > 0 ? Math.min(1, 0.45 + dv * 0.3) : 0; inp.brk = dv < -1.2 && !inp.hb ? Math.min(0.9, -dv * 0.22) : 0;
    // занос ради очков: кидаем машину ручником перед поворотом, держим угол рулём; чем слабее бот, тем только в более крутых
    const kd = (at(v * 0.25) + at(v * 0.5) + at(v * 0.8)) / 3, k0 = 0.0195 - 0.0115 * this.sk, turn = Math.abs(kd) > k0 * (c.d > 0.3 ? 0.45 : 1) ? Math.sign(kd) : 0;
    if (turn && v > 9 && c.wallT <= 0 && !(c.flat > 0)) {
      const g = P[Math.min(tr.n - 1, i + clamp(Math.round((5 + v * 0.62) / 2), 3, 20))], ln = wk ? lane : (ram !== null ? ram * 0.7 : this.lane * 0.5) + clamp(g.k * 60, -1.5, 1.5), e = wrap(Math.atan2(g.x + g.rx * ln - c.x, -(g.z + g.rz * ln - c.z)) - dir), L = c.pr.lat, eo = Math.max(0, Math.abs(L) - (c.pr.hw - 2.5));
      if (c.d > 0.3) { inp.steer = clamp(turn * (B.turn + 0.1 * this.sk) + e * 5 + kd * 6 - Math.sign(L) * eo * 0.4, -1, 1); const hold = v > vmax + 1.5; inp.brk = hold ? Math.min(0.4, (v - vmax) * 0.08) : 0; if (v < 18) inp.thr = Math.max(inp.thr, hold ? 0.2 : 0.7); if (eo > 0 && L * turn < 0) inp.thr = Math.min(inp.thr, 0.3); }
      else if (this.cd < 0 && e * turn > -0.05 && Math.abs(L) < c.pr.hw - 1.4) { this.hbT = 0.3; this.cd = 1; }
      if (this.hbT > 0) { inp.steer = turn; inp.hb = true; inp.brk = 0; }
    }
    if (v < 4 && this.t > 3) { c.stuck += dt; if (c.stuck > 2.2) { c.stuck = 0; c.respawn(); } } else c.stuck = 0; return inp;
  }
}
