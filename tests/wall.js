// Удар о стену и отбойник: машина не должна подпрыгивать, крутиться и телепортироваться.
import { createTrack, TRACKS } from '../public/js/track.js'; import { Car } from '../public/js/physics.js';
let bad = 0; const DT = 1 / 120, W = {};
for (const id in TRACKS) { const tr = createTrack(id);
  for (const type of ['wall', 'rail', 'end']) for (const kmh of [30, 60, 90]) for (const ang of [0.2, 0.6, 1.2, 1.57]) for (const thr of [0, 1]) {
    let i0 = -1, sd = 1; for (let i = 60; i < tr.n - 80 && i0 < 0; i++) for (const s of [1, -1]) { const p = tr.pts[i]; if (type === 'end' ? p.side[s] !== 'rail' && tr.pts[i + 1].side[s] === 'rail' && tr.pts[i + 4].side[s] === 'rail' : [0, 4, 8, 12, 16].every((q) => tr.pts[i + q].side[s] === type)) { i0 = i; sd = s; break; } } if (i0 < 0) continue;
    for (const r of tr.rails) r.broken = false; const c = new Car(tr), v = kmh / 3.6, p = tr.pts[i0]; if (type === 'end') { c.place(i0 - 4, sd * (p.hw + 1.1)); } else c.place(i0, sd * (p.hw - 2.6)); c.yaw += type === 'end' ? 0 : sd * ang; c.vx = Math.sin(c.yaw) * v; c.vz = -Math.cos(c.yaw) * v;
    let hop = 0, air = 0, tele = 0, bangs = 0, flips = 0, lr = 0, px = c.x, pz = c.z; for (let t = 0; t < 4; t += DT) { c.step(DT, { steer: thr ? sd : 0, thr, brk: 0, hb: false }); if (c.tumble) break; if (c.hitT > 0) hop = Math.max(hop, c.hop - 0.01); if (!c.grounded && Math.abs(c.pr.lat) < c.pr.p.hw + 1) air += DT; const m = Math.hypot(c.x - px, c.z - pz) - c.speed * DT; tele = Math.max(tele, m); px = c.x; pz = c.z; if (c.r * lr < -0.4) flips++; if (Math.abs(c.r) > 0.6) lr = c.r; if (c.hitT > 0 && c.events.some((e) => e.k === 'bang')) bangs++; c.events.length = 0; }
    const w = W[type] ||= { hop: 0, air: 0, tele: 0, bangs: 0, flips: 0, fall: 0 }; w.hop = Math.max(w.hop, hop); w.air = Math.max(w.air, air); w.tele = Math.max(w.tele, tele); w.bangs = Math.max(w.bangs, bangs); w.flips = Math.max(w.flips, flips); w.fall += c.tumble ? 1 : 0;
  } }
for (const k in W) { const w = W[k], b = w.hop > 0.02 || w.air > 0.3 || w.tele > 0.3 || w.bangs > 0; bad |= b; console.log(k, b ? 'ПЛОХО' : 'ок', Object.entries(w).map(([a, v]) => a + ' ' + v.toFixed(2)).join('  ')); } process.exit(bad);
