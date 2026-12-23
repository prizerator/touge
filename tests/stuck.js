// Много заездов стаей с разными характерами: ищем сцепившиеся машины. node tests/stuck.js <трасса> [заездов]
import { createTrack } from '../public/js/track.js'; import { Car, Bot, HOT } from '../public/js/physics.js';
const HARD = !!process.env.HARD, hot = (c) => { if (HARD) c.hot = HOT; return c; }; // HARD=1 — усиленный режим
const id = process.argv[2] || 'sakura', N = +process.argv[3] || 6, tr = createTrack(id, HARD); let bad = 0, worst = 0;
for (let s = 0; s < N; s++) { const R = [[12, -2.3], [12, 2.3], [8, -2.3], [8, 2.3]].map(([i, l], k) => { const c = hot(new Car(tr)); c.place(i, l); return { c, b: new Bot(0.5 + ((s * 0.13 + k * 0.21) % 0.5), (k % 2 ? 1 : -1) * (0.6 + (s * 0.37) % 1.2), s * 1.7 + k * 2.1), slow: 0, f: 0, log: '' }; });
  for (let t = 0; t < 320 && R.some((r) => !r.f); t += 1 / 120) for (const r of R) { if (r.f) continue; r.c.step(1 / 120, r.b.think(1 / 120, r.c)); for (const o of R) if (o !== r && !o.f) r.c.bump(o.c); r.c.events.length = 0; if (t > 6 && r.c.speed < 6 && !r.c.tumble) { r.slow += 1 / 120; r.log ||= `t${t.toFixed(0)} i${r.c.pr.i} lat${r.c.pr.lat.toFixed(1)}`; } if (r.c.pr.i >= tr.finishI) r.f = t; }
  for (const r of R) { worst = Math.max(worst, r.slow); if (!r.f || r.slow > 6) { bad++; console.log(id, 'заезд', s, 'финиш', r.f.toFixed(0), 'медленно', r.slow.toFixed(1), r.log); } } }
console.log(id, 'заездов', N, 'застряло машин', bad, 'худшее медленно', worst.toFixed(1)); process.exit(bad ? 1 : 0);
