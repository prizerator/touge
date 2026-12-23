// Четыре бота вместе: не сцепляются ли машины.
import { createTrack, TRACKS } from '../public/js/track.js'; import { Car, Bot, HOT } from '../public/js/physics.js';
const HARD = !!process.env.HARD, hot = (c) => { if (HARD) c.hot = HOT; return c; }; // HARD=1 — усиленный режим
let bad = 0; const P0 = [[12, -2.3], [12, 2.3], [8, -2.3], [8, 2.3]];
for (const id in TRACKS) if (id !== 'drag') { const tr = createTrack(id, HARD), R = P0.map(([i, l], k) => { const c = hot(new Car(tr)); c.place(i, l); return { c, b: new Bot(0.55 + 0.2 * (k % 3), k % 2 ? 1.6 : -1.6, k * 2.1), slow: 0, hits: 0, f: 0, log: [] }; });
  for (let t = 0; t < 320; t += 1 / 120) for (const r of R) { if (r.f) continue; r.c.step(1 / 120, r.b.think(1 / 120, r.c)); for (const o of R) if (o !== r && !o.f) r.c.bump(o.c); for (const e of r.c.events) if (e.k === 'hit') r.hits++; r.c.events.length = 0; if (t > 6 && r.c.speed < 6 && !r.c.tumble) { r.slow += 1 / 120; if (r.log.length < 1) r.log.push([t.toFixed(1), r.c.pr.i, r.c.pr.lat.toFixed(1), r.c.speed.toFixed(1), (r.c.yaw - r.c.pr.p.th).toFixed(2)]); } if (r.c.pr.i >= tr.finishI) r.f = t; }
  for (const r of R) { console.log(id, 'финиш', r.f.toFixed(0), 'медленно с', r.slow.toFixed(1), 'удары', r.hits, 'падений', r.c.falls, 'урон', r.c.dmgTotal.toFixed(2), r.log.join()); if (!r.f || r.slow > 6) bad = 1; } }
process.exit(bad);
