// Подскок кузова от отсечки: сам по себе в долгом заносе (auto) машина прыгать не должна, от кнопки Shift — слегка.
import { createTrack } from '../public/js/track.js'; import { Car, LIMITERS } from '../public/js/physics.js';
const tr = createTrack('sakura'); let fail = 0;
for (const lim of Object.keys(LIMITERS)) { const o = []; for (const rev of [0, 1]) { const c = new Car(tr); c.limType = lim; c.grounded = true; let m = 0, a = 0, n = 0, up = 0, was = 0; for (let k = 0; k < 120 * 12; k++) { c.d = 1; c.hitT = 0; c.stepRev(1 / 120, { thr: 1, rev }, 20, 0.8); m = Math.max(m, c.hop); a = Math.max(a, Math.abs(c.hopA)); const h = c.hop > 0.015; if (h && !was) up++; was = h; } c.events.length = 0; o.push(`${rev ? 'Shift' : 'сам'}: вверх ${(m * 100).toFixed(1)} см, прыжков/с ${(up / 12).toFixed(1)}, клевок ${(a * 57.3 * 0.35).toFixed(1)}°`); if (!rev && m > 0.012) fail = 1; } console.log(lim, o.join(' | ')); }
console.log(fail ? 'ПЛОХО: машина прыгает сама' : 'ок'); process.exit(fail);
