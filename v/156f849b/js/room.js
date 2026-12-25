// Комнаты до 4 игроков: вход, настройки, старт, пересылка. Один и тот же код работает на сервере и в браузере хозяина комнаты.
export const MAX = 4, CODE = 6;
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(CODE)), (v) => 'ABCDEFGHKMNPRSTUVWXYZ'[v % 21]).join('');
export const str = (s, n) => String(s ?? '').replace(/[<>&"]/g, '').slice(0, n);
const TR = ['sakura', 'momiji', 'yuki', 'drag', 'garage'], TM = ['day', 'sunset', 'night', 'dawn'], WE = ['clear', 'rain', 'fog', 'snow', 'storm'];
export const WHERE = ['', 'room', 'garage', 'race', 'results'];
const pick = (v, a) => (a.includes(v) ? v : a[0]);
// level — сила соперников 0..3; на драг-полосе спокойной прогулки нет
export const cleanSet = (s = {}) => { const o = { track: pick(s.track, TR), time: pick(s.time, TM), weather: pick(s.weather, WE), bots: Math.max(0, Math.min(3, s.bots | 0)), level: Math.max(0, Math.min(3, Math.round(+(s.level ?? 2)) || 0)), mode: pick(s.mode, ['race', 'chill', 'hard']) }; if (o.track === 'drag' && o.mode === 'chill') o.mode = 'race'; return o; };
export const cleanCfg = (c) => { const o = {}; if (c && typeof c === 'object') for (const k of Object.keys(c).slice(0, 24)) { const v = c[k]; if (typeof v === 'number' || typeof v === 'boolean') o[str(k, 12)] = v; else if (typeof v === 'string') o[str(k, 12)] = str(v, 24); } return o; };
// only — код единственной комнаты (хозяин в браузере); out(строка, тип) — как отправить этому игроку
export function makeHub(only = '') {
  const rooms = new Map(); let nid = 1;
  const send = (c, m) => c.out(JSON.stringify(m), m.t);
  const cast = (room, m, not) => { const s = JSON.stringify(m); for (const c of room.cs) if (c !== not) c.out(s, m.t); };
  const info = (room) => ({ t: 'room', code: room.code, host: room.host, set: room.set, phase: room.phase, players: room.cs.map((c) => ({ id: c.id, name: c.name, cfg: c.cfg, res: c.res, away: !!c.away, where: c.where || '', ride: !!(c.racing && !c.res) })) });
  function endCheck(room) {
    if (room.phase === 'race' && room.cs.some((c) => c.away && c.racing && !c.res) && room.cs.every((c) => c.res || !c.racing || c.away)) { room.slow ||= setTimeout(() => { room.slow = null; if (room.phase !== 'race') return; for (const c of room.cs) if (c.away && c.racing && !c.res) c.res = { time: 0, score: 0, falls: 0, best: 0, dnf: true }; endCheck(room); }, 10000); return; }
    if (room.phase === 'race' && room.cs.length && room.cs.every((c) => c.res || !c.racing)) { room.phase = 'lobby'; clearTimeout(room.timer); room.timer = null; cast(room, { t: 'end' }); cast(room, info(room)); } }
  function leave(c) {
    const room = c.room; if (!room) return; c.room = null; room.cs = room.cs.filter((x) => x !== c);
    clearTimeout(c.at); if (!room.cs.length) { clearTimeout(room.timer); rooms.delete(room.code); return; }
    if (room.host === c.id) room.host = room.cs[0].id; cast(room, { t: 'left', id: c.id }); cast(room, info(room)); endCheck(room);
  }
  // короткий обрыв: место в комнате и в гонке держим 45 секунд, вернуться можно по секретному ключу
  function away(c) { if (!only || !c.key || !c.room || c.id === c.room.host) return leave(c); c.away = true; clearTimeout(c.at); c.at = setTimeout(() => leave(c), 45000); cast(c.room, info(c.room), c); endCheck(c.room); }
  return { connect(out) {
    let c = { out, id: nid++, name: 'Racer', cfg: {}, room: null, res: null, racing: false }; send(c, { t: 'hi', id: c.id });
    const link = c.link = {}; return { id: c.id, close: () => { if (c.link === link) away(c); }, recv(raw) {
      if (typeof raw !== 'string' || raw.length > 8192) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
      if (c.link !== link) return; const room = c.room;
      switch (m.t) {
        case 'ping': send(c, { t: 'pong', a: m.a, now: Date.now() }); break;
        case 'join': {
          const old = m.key && only && rooms.get(only)?.cs.find((x) => x.key && x.key === str(m.key, 40) && x !== c && x.id !== rooms.get(only).host);
          if (old) { clearTimeout(old.at); old.away = false; old.out = c.out; old.link = link; c = old; if (!m.re && c.racing && !c.res) c.res = { time: 0, score: 0, falls: 0, best: 0, dnf: true }; send(c, { t: 'hi', id: c.id }); cast(c.room, info(c.room)); if (m.re && c.room.phase === 'race' && c.racing && !c.res) send(c, c.room.go); endCheck(c.room); return; }
          leave(c); c.key = str(m.key, 40); c.name = str(m.name, 14) || 'Racer'; c.cfg = cleanCfg(m.cfg); c.res = null; c.racing = false;
          let r; if (m.code) { r = rooms.get(str(m.code, CODE).toUpperCase()); if (!r) return send(c, { t: 'err', m: 'Room not found' }); if (r.cs.length >= MAX) return send(c, { t: 'err', m: 'Room is full (4 racers)' }); }
          else if (only && (rooms.size || c.id !== 1)) return send(c, { t: 'err', m: 'Room not found' }); else { let k = only || newCode(); while (rooms.has(k)) k = newCode(); r = { code: k, cs: [], host: c.id, set: cleanSet(m.set), phase: 'lobby' }; rooms.set(r.code, r); }
          r.cs.push(c); c.room = r; cast(r, info(r)); break; }
        case 'where': { const w = pick(m.w, WHERE); if (w !== c.where) { c.where = w; if (room) cast(room, info(room)); } break; }
        case 'leave': leave(c); break;
        case 'me': c.name = str(m.name, 14) || c.name; c.cfg = cleanCfg(m.cfg); if (room) cast(room, info(room)); break;
        case 'set': if (room && room.host === c.id && room.phase === 'lobby') { room.set = cleanSet(m.set); cast(room, info(room)); } break;
        case 'start': if (room && room.host === c.id && room.phase === 'lobby') { room.phase = 'race'; for (const x of room.cs) { x.res = null; x.racing = true; } cast(room, info(room)); const at = Date.now() + 6500, film = room.set.track === 'drag' && !room.film ? 8000 : 0; room.film = room.set.track === 'drag'; /* заставка драга: один раз, повторный заезд сразу со светофора */ for (const x of room.cs) x.skip = false; cast(room, room.go = { t: 'go', at: at + film, n: at, film, set: room.set, order: room.cs.map((x) => x.id) }); } break;
        // пропуск заставки: только когда согласны все, кто на связи
        case 'skip': if (room?.go?.film && room.phase === 'race') { c.skip = true; const l = room.cs.filter((x) => x.racing && !x.away), n = l.filter((x) => x.skip).length; if (n >= l.length && Date.now() < room.go.at - 5500) { room.go = { ...room.go, at: Date.now() + 5000, film: 0 }; cast(room, { t: 'skip', at: room.go.at, n, of: l.length }); } else cast(room, { t: 'skip', at: 0, n, of: l.length }); } break;
        // спокойная прогулка: войти (и вернуться) можно в любой момент
        case 'ride': if (room && room.phase === 'race' && room.set.mode === 'chill' && !(c.racing && !c.res)) { c.res = null; c.racing = true; room.go = { ...room.go, order: room.cs.filter((x) => x.racing && !x.res).map((x) => x.id) }; cast(room, info(room)); send(c, { ...room.go, n: Date.now() }); } break;
        case 's': if (room && Array.isArray(m.d) && m.d.length <= 24 && m.d.every(Number.isFinite)) cast(room, { t: 's', id: c.id, d: m.d }, c); break;
        case 'ev': if (room) cast(room, { t: 'ev', id: c.id, k: str(m.k, 8), a: +m.a || 0, b: +m.b || 0, c: +m.c || 0 }, c); break;
        case 'fin': if (room && room.phase === 'race' && !c.res) { c.res = { time: +m.time || 0, score: +m.score || 0, clean: Math.max(0, Math.min(800, +m.clean || 0)), falls: m.falls | 0, best: +m.best || 0, dnf: !!m.dnf }; cast(room, info(room)); endCheck(room);
          if (!room.timer && room.set.mode !== 'chill') room.timer = setTimeout(() => { room.timer = null; if (room.phase !== 'race') return; for (const x of room.cs) if (x.racing && !x.res) x.res = { time: 0, score: 0, falls: 0, best: 0, dnf: true }; endCheck(room); }, 90000); } break;
      }
    } };
  } };
}
