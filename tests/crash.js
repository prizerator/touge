// Езда напролом с газом в пол: удары, пробитые отбойники, падения, возвраты на дорогу.
import { createTrack, TRACKS } from '../public/js/track.js'; import { Car } from '../public/js/physics.js';
let bad = 0;
for (const id in TRACKS) if (id !== 'drag') for (const bias of [0, 0.35, -0.35]) {
  const tr = createTrack(id), c = new Car(tr), cnt = {}; let maxH = 0, t = 0, stuck = 0, mstuck = 0, y0 = 0, long = 0; const rolls = [];
  for (; t < 260 && c.pr.i < tr.finishI; t += 1 / 120) { const q = tr.pts[Math.min(tr.n - 1, c.pr.i + 6)], e = Math.atan2(q.x - c.x, -(q.z - c.z)) - c.yaw, a = Math.atan2(Math.sin(e), Math.cos(e));
    c.step(1 / 120, { steer: Math.max(-1, Math.min(1, a * 1.2 + bias)), thr: 1, brk: 0, hb: false }); if (c.rest > 0.5 || c.tumble > 30) { rolls.push(c.tumble.toFixed(0) + 'с ' + (y0 - c.y).toFixed(0) + 'м разв.' + c.wreck.toFixed(2)); if (c.tumble > 30) long++; c.respawn(); } if (!c.tumble) y0 = c.y; for (const ev of c.events) cnt[ev.k] = (cnt[ev.k] || 0) + 1; c.events.length = 0; if (!Number.isFinite(c.x + c.y + c.yaw)) { bad = 1; console.log('NaN'); break; }
    if (c.speed < 0.6 && !c.tumble) stuck += 1 / 120; else { mstuck = Math.max(mstuck, stuck); stuck = 0; } const h = c.y - tr.heightNear(c.x, c.z, c.pr.i); maxH = Math.max(maxH, h); if (h < -0.5) { bad = 1; } }
  console.log(id, bias, 't', t.toFixed(0), cnt, 'dmg', c.dmgTotal.toFixed(2), rolls.join(', '), 'долгих', long, 'maxAir', maxH.toFixed(1), 'stuck', Math.max(mstuck, stuck).toFixed(1), 'p%', (c.pr.i / tr.finishI * 100) | 0);
}
process.exit(bad);
