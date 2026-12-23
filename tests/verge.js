// Езда по обочине за сломанным отбойником: машина не должна скакать и отрываться от земли.
import { createTrack } from '../public/js/track.js'; import { Car, HOT } from '../public/js/physics.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let fail = 0; for (const id of ['sakura', 'momiji', 'yuki']) for (const off of [-3, 0.6, 1.4, 2.2, 3]) { const tr = createTrack(id), P = tr.pts; for (const r of tr.rails) r.broken = true; let n = 0, air = 0, jv = 0, jp = 0, bad = 0, ex = [], hop = 0, ph = 0;
  for (let i0 = 60; i0 < tr.n - 60; i0 += 40) for (const sd of [-1, 1]) { if (!['open', 'rail', 'soft'].includes(P[i0].side[sd])) continue; const c = new Car(tr); c.place(i0, sd * (P[i0].hw + off)); c.vx = P[i0].fx * 16; c.vz = P[i0].fz * 16; let vy = 0, py = c.y, pp = c.pitch, pv = 0, g = true;
    for (let k = 0; k < 240; k++) { const q = P[Math.min(tr.n - 1, c.pr.i + 5)], L = sd * (q.hw + off), e = wrap(Math.atan2(q.x + q.rx * L - c.x, -(q.z + q.rz * L - c.z)) - c.yaw); c.step(1 / 120, { steer: Math.max(-1, Math.min(1, e * 3)), thr: c.speed < 16 ? 0.8 : 0, brk: 0, hb: false }); if (c.tumble) break; const v = (c.y - py) * 120; if (k > 20) { n++; if (c.grounded !== g) air++; jv += Math.abs(v - pv); jp += Math.abs(c.pitch - pp) * 120; if (Math.abs(v - pv) > 1.2) { bad++; if (ex.length < 4) ex.push([c.pr.i, (Math.abs(c.pr.lat) - c.pr.hw).toFixed(1), (v - pv).toFixed(1), c.grounded | 0, P[c.pr.i].side[sd]].join('/')); } } pv = v; py = c.y; pp = c.pitch; g = c.grounded; } }
  if (air / n * 120 > 0.6) fail = 1;
  console.log(id, 'за край', off, 'отрывов/с', (air / n * 120).toFixed(2), 'рывок', (jv / n).toFixed(3), 'клевок', (jp / n).toFixed(2), 'скачков/с', (bad / n * 120).toFixed(2), ex.join(' ')); }
process.exit(fail);
