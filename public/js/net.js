// Связь игроков: напрямую между браузерами (PeerJS), хозяин комнаты держит её у себя; запасной путь — локальный server.js. Плюс плавное движение чужих машин.
import { makeHub, newCode, str, cleanSet, cleanCfg, WHERE } from './room.js';
const PRE = 'touge-drift-v1-', LOCAL = /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
// как найти друг друга; сюда же вписать TURN (пересыльщик для закрытых сетей), когда он появится: встроенные в PeerJS больше не работают
const ICE = { iceServers: [{ urls: ['stun:stun.sipnet.ru:3478', 'stun:stun.nextcloud.com:443', 'stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] /* первый — для России: Google и Cloudflare там часто не отвечают */ }], sdpSemantics: 'unified-plan' };
const fail = (why, m) => Object.assign(new Error(m), { why });
export const SITE = 'https://prizerator.github.io/touge/';
const lib = () => (window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => no(new Error('Cannot load')); document.head.append(s); }));
const nums = (o) => { const r = {}; for (const k of ['time', 'score', 'clean', 'falls', 'best']) r[k] = +o[k] || 0; r.dnf = !!o.dnf; return r; };
// чужому браузеру не доверяем: пропускаем только ожидаемое
function safe(m) {
  switch (m?.t) {
    case 'hi': return { t: 'hi', id: m.id | 0 }; case 'pong': return { t: 'pong', a: +m.a || 0, now: +m.now || 0 }; case 'end': return { t: 'end' }; case 'bye': return { t: 'bye' }; case 'left': return { t: 'left', id: m.id | 0 }; case 'err': return { t: 'err', m: str(m.m, 60) };
    case 'room': return Array.isArray(m.players) ? { t: 'room', code: str(m.code, 6), host: m.host | 0, set: cleanSet(m.set), phase: m.phase === 'race' ? 'race' : 'lobby', players: m.players.slice(0, 4).map((p) => ({ id: p.id | 0, name: str(p.name, 14), cfg: cleanCfg(p.cfg), res: p.res ? nums(p.res) : null, away: !!p.away, where: WHERE.includes(p.where) ? p.where : '', ride: !!p.ride })) } : null;
    case 'skip': return { t: 'skip', at: +m.at || 0, n: m.n | 0, of: m.of | 0 };
    case 'go': return Array.isArray(m.order) ? { t: 'go', at: +m.at || 0, n: +m.n || 0, film: +m.film || 0, set: cleanSet(m.set), order: m.order.slice(0, 4).map((x) => x | 0) } : null;
    case 's': return Array.isArray(m.d) && m.d.length <= 24 && m.d.every(Number.isFinite) ? { t: 's', id: m.id | 0, d: m.d } : null;
    case 'ev': return { t: 'ev', id: m.id | 0, k: str(m.k, 8), a: +m.a || 0, b: +m.b || 0, c: +m.c || 0 };
  }
  return null;
}
export class Net {
  constructor(on) { this.on = on; this.id = 0; this.room = null; this.off = 0; this.rtt = 999; this.out = null; this.stop = null; this.p2p = false; const k = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => v.toString(16)).join(''); try { this.key = sessionStorage.tougeKey ||= k(); } catch { this.key = k(); } this.tk = 0;
    // хозяин не прощается: телефон мог выгрузить вкладку, пока отправляли ссылку, — после возвращения комната откроется с тем же кодом
    addEventListener('pagehide', () => { if (this.room && this.guestOf) this.send({ t: 'leave' }); this.quiet = !this.guestOf; this.close(); }); addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
    let hid = 0; addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); return; } if (hid && Date.now() - hid > 8000) this.wake(); hid = 0; }); addEventListener('online', () => this.wake()); }
  // вернулись на вкладку: связь с сервером знакомств могла тихо умереть — поднимаем заново, друзья в комнате при этом не отключаются
  wake() { const p = this.hp; if (!p || p.destroyed) return; try { if (!p.disconnected) p.disconnect(); } catch {} setTimeout(() => { if (!p.destroyed && p.disconnected) try { p.reconnect(); } catch {} }, 300); }
  saved() { try { const h = JSON.parse(sessionStorage.tougeHost || 'null'); return h && /^[A-Z]{6}$/.test(h.code) && Date.now() - h.at < 36e5 * 3 ? h : null; } catch { return null; } }
  keep() { try { if (this.hc && this.room && !this.guestOf) sessionStorage.tougeHost = JSON.stringify({ ...this.hc, set: this.room.set, at: Date.now() }); } catch {} }
  // в какой комнате были гостем: после обновления страницы вкладка сама вернётся туда
  stay(code) { try { if (code) sessionStorage.tougeRoom = code; else delete sessionStorage.tougeRoom; } catch {} }
  got(raw) {
    let m; try { m = safe(JSON.parse(raw)); } catch { return; } if (!m) return; this.seen = performance.now();
    if (m.t === 'hi') { this.id = m.id; this.rtt = 999; this.ok?.(); this.ping(); clearInterval(this.pt); let tk = performance.now(); this.pt = setInterval(() => { const n = performance.now(); if (n - tk > 6000) this.seen = n; /* сама вкладка спала — это не обрыв */ tk = n; this.ping(); if (n - this.seen > 12000) this.lost(); }, 2000); return; }
    if (m.t === 'bye') { if (this.guestOf) { this.guestOf = ''; this.lost(); } return; } /* хозяин закрыл комнату сам: ждать некого */
    if (m.t === 'pong') { const r = performance.now() - m.a; if (r < this.rtt * 1.2 + 5) { this.rtt = r; this.off = m.now + r / 2 - performance.now(); } else this.rtt *= 1.05; return; }
    if (m.t === 'room') { this.room = m; this.keep(); } this.on(m);
  }
  // code пустой — открыть свою комнату
  async open(code, me, old = null) {
    this.close(); this.me = me; this.guestOf = code || ''; if (!old) this.forget(); const tk = ++this.tk; this.old = old; const go = (code) => this.send({ t: 'join', code, key: this.key, ...me });
    try { await lib(); if (code) await this.enter(code); else await this.host(); this.p2p = true; this.guestOf = code || ''; } catch (e) { if (tk !== this.tk) throw fail('stop', ''); this.close(); if (!LOCAL || old || e.why === 'stop') throw e; this.p2p = false; try { await this.lan(); } catch { throw e; } }
    if (tk !== this.tk) throw fail('stop', ''); go(code); this.stay(code);
  }
  forget() { try { delete sessionStorage.tougeHost; } catch {} this.hc = null; }
  cancel() { this.tk++; this.close(); }
  peer(id, token) { return new Promise((ok, no) => { const p = new Peer(id, { debug: 0, config: ICE, ...(token ? { token } : {}) }), t = setTimeout(() => { p.destroy(); no(fail('server', 'No answer from the connection server')); }, 12000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', (e) => { clearTimeout(t); no(e); }); p.on('disconnected', () => setTimeout(() => { if (!p.destroyed && p.disconnected) try { p.reconnect(); } catch {} }, 2000)); }); }
  async host() {
    let p, code, token; const old = this.old; for (let i = 0; !p; i++) { code = old ? old.code : newCode(); token = old ? old.token : newCode() + newCode(); try { p = await this.peer(PRE + code, token); } catch (e) { if (e.type !== 'unavailable-id' || i > (old ? 20 : 3)) throw e; if (old) await new Promise((r) => setTimeout(r, 3000)); } }
    this.hp = p; this.hc = { code, token };
    const hub = makeHub(code), G = new Map(), me = hub.connect((s) => queueMicrotask(() => this.out && this.got(s)));
    this.out = (s) => me.recv(s);
    const drop = (g) => { if (g.dead) return; g.dead = true; G.delete(g.id); g.c?.close(); g.ctl?.close(); g.st?.close(); };
    p.on('connection', (d) => {
      let g = G.get(d.peer); if (!g) { if (G.size >= 8) { d.close(); return; } G.set(d.peer, g = { id: d.peer, seen: performance.now() }); } const ctl = d.label === 'ctl'; if (ctl ? g.ctl : g.st) { d.close(); return; } g[ctl ? 'ctl' : 'st'] = d;
      d.on('data', (s) => { g.seen = performance.now(); g.c?.recv(s); }); d.on('error', () => {}); if (!ctl) return;
      d.on('open', () => { g.c = hub.connect((s, t) => { if (t === 's' && g.st?.open && Math.random() < 0.25 && g.ctl.open && (g.ctl.dataChannel?.bufferedAmount || 0) < 4000) g.ctl.send(s); const q = t === 's' && g.st?.open ? g.st : g.ctl; if (!q.open || (t === 's' && (q.dataChannel?.bufferedAmount || 0) > 20000)) return; q.send(s); }); }); d.on('close', () => drop(g));
    });
    let tk = performance.now(); const w = setInterval(() => { const n = performance.now(); if (n - tk > 8000) for (const g of G.values()) g.seen = n; tk = n; for (const g of G.values()) if (n - g.seen > 30000) drop(g); }, 3000);
    this.stop = () => { clearInterval(w); this.hp = null; const quiet = this.quiet; if (!quiet) for (const g of G.values()) try { if (g.ctl?.open) g.ctl.send('{"t":"bye"}'); } catch {} const end = () => { for (const g of [...G.values()]) drop(g); p.destroy(); }; if (quiet) end(); else setTimeout(end, 400); };
    this.got(JSON.stringify({ t: 'hi', id: me.id }));
  }
  // две попытки: первая часто срывается, пока сети узнают друг друга
  async enter(code) {
    // «комнаты нет» — чаще всего хозяин ещё в мессенджере и его вкладка спит: ждём до двух минут
    const tk = this.tk, end = performance.now() + 120000; for (let i = 1, bad = 0; ; i++) try { return await this.guest(code); } catch (e) { if (tk !== this.tk) throw fail('stop', ''); const s = this.stop; this.stop = this.out = null; s?.(); const none = e.why === 'room'; if (none ? performance.now() > end : ++bad >= 2) throw e; this.on({ t: none ? 'wait' : 'try', n: i + 1 }); await new Promise((r) => setTimeout(r, none ? 2500 : 1200)); if (tk !== this.tk) throw fail('stop', ''); }
  }
  async guest(code) {
    const p = await this.peer(); let up = false; this.gp = p; this.stop = () => { if (this.gp === p) this.gp = null; p.destroy(); };
    await new Promise((ok, no) => {
      const o = (label) => p.connect(PRE + code, { label, reliable: label === 'ctl', serialization: 'raw' }), c = o('ctl'), s = o('st'), t = setTimeout(() => no(fail('route', 'No direct route')), 14000);
      const pc = c.peerConnection; pc?.addEventListener('iceconnectionstatechange', () => { if (!up && pc.iceConnectionState === 'failed') { clearTimeout(t); no(fail('route', 'No direct route')); } });
      p.on('error', (e) => { if (!up) { clearTimeout(t); no(e.type === 'peer-unavailable' ? fail('room', 'Room not found') : e.type === 'webrtc' || e.type === 'negotiation-failed' ? fail('route', 'No direct route') : e); } });
      this.ok = () => { up = true; clearTimeout(t); ok(); }; this.out = (m, k) => { if (k === 's' && s.open && Math.random() < 0.25 && c.open && (c.dataChannel?.bufferedAmount || 0) < 4000) c.send(m); /* запасной путь: если быстрый канал молчит, соперника всё равно видно */ const q = k === 's' && s.open ? s : c; if (q.open && !(k === 's' && (q.dataChannel?.bufferedAmount || 0) > 20000)) q.send(m); };
      c.on('data', (m) => this.got(m)); s.on('data', (m) => this.got(m)); s.on('error', () => {}); c.on('error', () => {}); c.on('close', () => { if (this.gp !== p) return; if (up) this.lost(); else { clearTimeout(t); no(fail('route', 'No direct route')); } });
    });
  }
  lan() { return new Promise((ok, no) => { const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host); this.ok = ok; this.out = (m) => ws.readyState === 1 && ws.send(m); this.stop = () => ws.close(); ws.onmessage = (e) => this.got(e.data); ws.onerror = () => no(new Error('ws')); ws.onclose = () => { no(new Error('ws')); if (this.room) this.lost(); }; }); }
  close() { this.back = null; clearInterval(this.pt); const s = this.stop; this.stop = this.out = this.ok = null; this.room = null; if (s) s(); }
  // связь пропала: гость сам возвращается на своё место, гонка у него тем временем продолжается
  async lost() {
    const had = this.room, code = this.guestOf, me = this.me, off = this.off; if (this.back) return; this.close(); if (!had) return; if (!this.p2p || !code) { this.stay(''); return this.on({ t: 'lost' }); }
    const my = this.back = {}; this.room = had; this.off = off; this.on({ t: 'cut' });
    for (let i = 0, end = performance.now() + 180000; performance.now() < end && this.back === my; i++) {
      try { await this.guest(code); if (this.back !== my) return; this.back = null; this.send({ t: 'join', code, key: this.key, re: 1, ...me }); this.on({ t: 'back' }); return; } catch (e) { const s = this.stop; this.stop = this.out = null; s?.(); if (this.back !== my) return; await new Promise((r) => setTimeout(r, i < 10 ? 1500 : 3000)); }
    }
    if (this.back === my) { this.back = null; this.room = null; this.stay(''); this.on({ t: 'lost' }); }
  }
  ping() { this.send({ t: 'ping', a: performance.now() }); }
  now() { return performance.now() + this.off; }
  send(m) { this.out?.(JSON.stringify(m), m.t); }
  leave() { this.tk++; this.stay(''); this.forget(); this.send({ t: 'leave' }); this.close(); }
  link() { return (this.p2p && LOCAL ? SITE : location.origin + location.pathname) + '?room=' + this.room.code; }
}
// d: [bot, t, x, y, z, yaw, pitch, roll, vx, vz, steer, wheel, slip, flags, f, r, l, rt, s, score, beta, wreck, flame, стороны ударов]
export const pack = (bot, t, c, score) => [bot, Math.round(t), c.x, c.y + (c.hop || 0), c.z, c.yaw, c.pitch, c.roll, c.vx * (c.slow || 1), c.vz * (c.slow || 1), c.delta, c.wheel, c.slip, (c.braking ? 1 : 0) | (c.tumble ? 2 : 0) | (c.grounded ? 4 : 0) | (c.flat > 0 ? 8 : 0), c.dmg.f, c.dmg.r, c.dmg.l, c.dmg.rt, c.pr.s, score, c.beta, c.wreck || 0, c.flame || 0, (Math.round((c.dmg.fs || 0) * 9) + 9) * 20 + Math.round((c.dmg.rs || 0) * 9) + 9].map((v) => Math.round(v * 1000) / 1000);
const la = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
export class Remote {
  constructor() { this.buf = []; this.lat = []; this.s = null; this.clk = null; this.base = 0; this.delay = 120; this.ex = this.ey = this.ez = this.ew = 0; this.guess = null; }
  // часы соперника свои: по приходу пакетов узнаём, насколько он «в прошлом» и как неровно доходят; общие часы скачут, когда компьютер занят
  push(d, now = performance.now()) {
    const b = this.buf, last = b[b.length - 1]; if (last && d[1] < last[1] - 1500) { b.length = 0; this.lat.length = 0; this.clk = null; } else if (last && d[1] <= last[1]) return;
    b.push(d); if (b.length > 40) b.shift(); const q = this.lat; q.push([now - d[1], last && b.length > 1 ? Math.min(400, d[1] - last[1]) : 50]); if (q.length > 80) q.shift();
    const l = q.map((x) => x[0]).sort((x, y) => x - y), g = q.map((x) => x[1]).sort((x, y) => x - y), hi = Math.min(q.length - 1, Math.floor(q.length * 0.95)); this.base = l[0];
    const want = Math.min(480, Math.max(90, l[hi] - l[0] + g[hi] + 15)); this.delay += (want - this.delay) * (want > this.delay ? 0.25 : 0.02);
  }
  sample(now) {
    const b = this.buf; if (!b.length) return null; const goal = now - this.base - this.delay, step = this.clk === null ? 0 : now - this.at; this.at = now;
    if (this.clk === null || Math.abs(goal - this.clk - step) > 700) this.clk = goal; else { const e = goal - this.clk - step; this.clk += step + Math.max(-0.12 * step, Math.min(0.12 * step, e * 0.06)); }
    const t = this.clk; let i = b.length - 1; while (i > 0 && b[i][1] > t) i--;
    const A = b[i], B = b[i + 1], o = this.s || (this.s = { dmg: {} }), had = this.guess, px = o.x, py = o.y, pz = o.z, pw = o.yaw, sec = step / 1000;
    const T = B ? (B[1] - A[1]) / 1000 : 0, way = B ? Math.hypot(B[2] - A[2], B[4] - A[4]) : 0, sp = B ? Math.max(Math.hypot(A[8], A[9]), Math.hypot(B[8], B[9])) : 0, near = B && way < 12 + sp * T * 1.6;
    if (B && A[1] <= t && near) {
      const k = (t - A[1]) / (B[1] - A[1]), k2 = k * k, k3 = k2 * k, h0 = 2 * k3 - 3 * k2 + 1, h1 = k3 - 2 * k2 + k, h2 = -2 * k3 + 3 * k2, h3 = k3 - k2, M = T * Math.min(1, 1.5 * way / Math.max(0.01, sp * T));
      o.x = h0 * A[2] + h1 * M * A[8] + h2 * B[2] + h3 * M * B[8]; o.z = h0 * A[4] + h1 * M * A[9] + h2 * B[4] + h3 * M * B[9]; o.y = A[3] + (B[3] - A[3]) * k;
      o.yaw = la(A[5], B[5], k); o.pitch = la(A[6], B[6], k); o.roll = la(A[7], B[7], k); o.delta = A[10] + (B[10] - A[10]) * k; this.guess = null;
    } else { const e = 0.3 * (1 - Math.exp(-Math.max(0, t - A[1]) / 300)); o.x = A[2] + A[8] * e; o.z = A[4] + A[9] * e; o.y = A[3]; o.yaw = A[5]; o.pitch = A[6]; o.roll = A[7]; o.delta = A[10]; this.guess = t > A[1] ? A : null; }
    // угадали неточно — подтягиваем плавно, а не прыжком
    if (had && this.guess !== had && px !== undefined) { const L = b[b.length - 1], x = px + L[8] * sec - o.x, y = py - o.y, z = pz + L[9] * sec - o.z; if (Math.hypot(x, y, z) < 9) { this.ex = x; this.ey = y; this.ez = z; this.ew = Math.atan2(Math.sin(pw - o.yaw), Math.cos(pw - o.yaw)); } else this.ex = this.ey = this.ez = this.ew = 0; }
    else { const f = Math.exp(-sec * 5); this.ex *= f; this.ey *= f; this.ez *= f; this.ew *= f; }
    o.x += this.ex; o.y += this.ey; o.z += this.ez; o.yaw += this.ew;
    const L = B || A; o.vx = L[8]; o.vz = L[9]; o.wheel = L[11]; o.slip = L[12]; o.braking = !!(L[13] & 1); o.tumble = !!(L[13] & 2); o.grounded = !!(L[13] & 4); o.flat = L[13] & 8 ? 1 : 0; o.dmg.f = L[14]; o.dmg.r = L[15]; o.dmg.l = L[16]; o.dmg.rt = L[17]; { const q = L[23] ?? 189; o.dmg.fs = (Math.floor(q / 20) - 9) / 9; o.dmg.rs = (q % 20 - 9) / 9; } o.s = L[18]; o.score = L[19]; o.beta = L[20]; o.wreck = L[21] || 0; o.flame = L[22] || 0; o.vy = 0; o.speed = Math.hypot(o.vx, o.vz); return o;
  }
}
