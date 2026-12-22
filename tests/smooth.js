// плавность соперника по сети: медленный компьютер, неровная связь, потери. Второй аргумент — другой net.js для сравнения (старый, с общими часами)
globalThis.location = { hostname: 'x' }; const alt = process.argv[2], { Remote } = await import(alt || '../public/js/net.js'); let bad = 0;
const pos = (t) => { const w = 0.55, R = 40; return { x: R * Math.sin(w * t) + 9 * t, z: R * Math.cos(w * t) + 5 * Math.sin(t * 0.8), vx: R * w * Math.cos(w * t) + 9, vz: -R * w * Math.sin(w * t) + 4 * Math.cos(t * 0.8) }; };
for (const [name, fps, jit, loss, clock] of [['хорошо', 60, 8, 0, 0], ['слабый компьютер', 11, 40, 0, 45], ['плохая связь', 60, 120, 0.12, 25], ['всё сразу', 11, 120, 0.12, 60]]) {
  let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647, q = []; let off = 0, nf = 0, send = 0, ping = 0;
  for (let t = 0; t < 40000;) { if (t >= ping) { off = (R() - 0.5) * 2 * clock; ping += 2000; } if (t >= send) { const p = pos(t / 1000), d = [0, t + (alt ? off : 0), p.x, 0, p.z, 0, 0, 0, p.vx, p.vz, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 189]; if (R() >= loss) q.push([t + 40 + R() * jit, d]); send = t + 50; } t += 1000 / fps * (0.7 + R() * 0.6); }
  q.sort((a, b) => a[0] - b[0]); const r = new Remote(); let i = 0, p = null, pv = null, worst = 0, jumps = 0, n = 0, roff = 0, rp = 0, late = 0;
  for (let t = 0; t < 40000; t += 1000 / 60) { while (i < q.length && q[i][0] <= t) { r.push(q[i][1], q[i][0]); i++; } if (alt && t >= rp) { roff = (R() - 0.5) * 2 * clock; rp += 2000; } const o = r.sample(alt ? t + roff - 120 : t); if (!o) continue; if (p && t > 4000) { const v = [(o.x - p.x), (o.z - p.z)]; if (pv) { const j = Math.hypot(v[0] - pv[0], v[1] - pv[1]); worst = Math.max(worst, j); if (j > 0.12) jumps++; n++; } pv = v; } p = { x: o.x, z: o.z }; late = r.delay || 120; }
  const ok = jumps / n < 0.01 && worst < 0.6; if (!ok) bad++; console.log(ok ? 'ок   ' : 'ПЛОХО', name.padEnd(18), 'рывков в минуту', (jumps / n * 3600).toFixed(0).padStart(4), ' худший', worst.toFixed(2), 'м  отставание', late.toFixed(0), 'мс');
}
process.exit(bad && !alt ? 1 : 0);
