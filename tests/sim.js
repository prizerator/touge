// Прогон ботов по всем трассам: доезжают ли, сколько заносов, ударов, падений.
import { createTrack, TRACKS } from '../public/js/track.js'; import { Car, Bot, Score } from '../public/js/physics.js';
let bad = 0;
for (const id in TRACKS) if (id !== 'drag') for (const wet of [0, 0.8]) for (const sk of [0.6, 1]) {
  const tr = createTrack(id), c = new Car(tr), b = new Bot(sk), s = new Score(); c.wet = wet; let t = 0, drift = 0, hits = 0, mb = 0, vs = 0, n = 0, on = 0, off = 0;
  while (t < 400 && c.pr.i < tr.finishI) { const i = b.think(1 / 120, c); c.step(1 / 120, i); c.hitNow = false; for (const e of c.events) if (e.k === 'hit') { hits++; c.hitNow = true; } c.events.length = 0; s.update(1 / 120, c); if (c.d > 0.5) drift++; if (c.off) off++; mb = Math.max(mb, Math.abs(c.beta)); vs += c.speed; n++; t += 1 / 120; if (!Number.isFinite(c.x)) { console.log('NaN!'); bad = 1; break; } }
  s.flush(); if (t >= 400) bad = 1;
  console.log(id.padEnd(7), 'wet', wet, 'sk', sk, 'time', t.toFixed(1), 'avg km/h', (vs / n * 3.6).toFixed(0), 'drift%', (drift / n * 100).toFixed(0), 'off%', (off / n * 100).toFixed(1), 'maxβ', (mb * 57).toFixed(0), 'hits', hits, 'falls', c.falls, 'dmg', c.dmgTotal.toFixed(2), 'score', s.total);
}
// управляемость: ровный участок, вход ручником, удержание, выход
const tr = createTrack('sakura'), flat = { ...tr, project: (x, z) => ({ i: 40, p: { ...tr.pts[40], hw: 1e6, side: { '-1': 'soft', 1: 'soft' } }, lat: 0, al: 0, dist: 0, s: 0, roadY: 0 }), heightAt: () => 0, terrainAt: () => 0 };
for (const V of [14, 20, 28]) { const c = new Car(flat); c.yaw = 0; c.y = 0; c.vx = 0; c.vz = -V; c.r = 0; const log = []; let R = 0, back = -1;
  for (let k = 0; k < 720; k++) { const t = k / 120; c.step(1 / 120, { steer: t < 3.5 ? (t < 0.6 ? 1 : 0.7) : 0, thr: t > 0.4 ? 1 : 0, brk: 0, hb: t < 0.4 }); if (k % 60 === 59) log.push(`${(-c.beta * 57).toFixed(0)}°/${(c.speed * 3.6).toFixed(0)}`); if (t > 3.5 && back < 0 && Math.abs(c.beta) < 0.08) back = t - 3.5; if (k === 360) R = c.speed / Math.abs(Math.abs(c.r) || 1); }
  console.log('занос с', (V * 3.6).toFixed(0), 'км/ч: угол/скорость каждые 0.5с', log.join(' '), 'радиус~', R.toFixed(0), 'выравнивание', back.toFixed(2) + 'с'); }
process.exit(bad);
