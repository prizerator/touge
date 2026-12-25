// Весь звук синтезируется: моторы, шины, ветер, дождь, удары, фоновая музыка.
let ctx, master, sfx, mus, noiseBuf, started = false;
const N = (type, o = {}) => { const n = ctx['create' + type](); for (const k in o) if (n[k] instanceof AudioParam) n[k].value = o[k]; else n[k] = o[k]; return n; };
const set = (p, v, t = 0.05) => Number.isFinite(v) && p.setTargetAtTime(v, ctx.currentTime, t);
export const vol = { music: 0.55, sfx: 0.8, mute: false, rev: 0.4, slow: 1 };
try { Object.assign(vol, JSON.parse(localStorage.tougeVol || '{}')); } catch {}
export function applyVol() { localStorage.tougeVol = JSON.stringify(vol); if (!ctx) return; set(master.gain, vol.mute ? 0 : 0.9); set(sfx.gain, vol.sfx); set(mus.gain, vol.music * 0.5); myFx(); }
const loop = (f, q, type = 'bandpass') => { const s = N('BufferSource', { buffer: noiseBuf, loop: true }), b = N('BiquadFilter', { type, frequency: f, Q: q }), g = N('Gain', { gain: 0 }); s.connect(b).connect(g).connect(sfx); s.start(0, Math.random()); return { b, g }; };
// записанные звуки; если файл не загрузился, играет синтез
const S = {}, FILES = ['eng_low', 'eng_mid', 'eng_high', 'skid', 'crash1', 'crash2', 'hit1', 'hit2', 'hit3', 'rail', 'roll', 'blow', 'thunder', 'rain', 'wind', 'night', 'splat', 'nitro', 'cone', ...['street', 'antilag'].flatMap((t) => [1, 2, 3].map((i) => `bang_${t}${i}`))];
const loadAll = () => FILES.forEach((n) => fetch(`sfx/${n}.wav`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((b) => { S[n] = b; if (LOOPS.includes(n)) { const s = N('BufferSource', { buffer: b, loop: true }), g = N('Gain', { gain: 0 }); s.connect(g).connect(sfx); s.start(); LP[n] = { s, g }; } }).catch(() => {}));
const LOOPS = ['rain', 'wind', 'night'], LP = {}; let lastHit = 0;
function play(n, g = 1, rate = 1) { const b = S[n]; if (!b || !ctx) return false; const s = N('BufferSource', { buffer: b, playbackRate: rate }), a = N('Gain', { gain: g }); s.connect(a).connect(sfx); s.start(); return true; }
const any = (n, k) => n + (1 + Math.floor(Math.random() * k));
let wind, rain, squeal, sq2, amb;
export function initAudio() {
  if (started) { if (ctx.state !== 'running') ctx.resume(); const t = synG && (menuOn ? TK.my_menu || TK.menu : mine && TK.my_race || TK.race); if (t?.el?.paused && !isHeld()) t.el.play().catch(() => {}); return; } started = true; // телефон пускает звук только после касания
  ctx = new AudioContext(); const comp = N('DynamicsCompressor', { threshold: -14, ratio: 5 }); master = N('Gain', { gain: 0.9 }); master.connect(comp).connect(ctx.destination); sfx = N('Gain'); mus = N('Gain'); sfx.connect(master); mus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  wind = loop(500, 0.5, 'lowpass'); rain = loop(3800, 0.35); squeal = loop(1050, 9); sq2 = loop(1650, 12); amb = loop(320, 0.6);
  applyVol(); loadAll(); music();
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const GE = [0, 11, 18.5, 26, 34, 60];
export class Engine {
  constructor(own) { this.own = own; this.gear = 1; this.rpm = 0.2; this.cut = 0; this.thr = 0; }
  boot() {
    if (this.g || !ctx) return !!ctx; this.g = N('Gain', { gain: 0 }); this.lp = N('BiquadFilter', { type: 'lowpass', frequency: 700, Q: 1.2 }); const ws = N('WaveShaper'), c = new Float32Array(256); for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * 2.6); ws.curve = c; const pre = N('Gain', { gain: 0.4 }); this.pan = N('StereoPanner');
    this.o = (this.own ? [['sawtooth', 1, 0.5], ['square', 0.5, 0.42], ['sawtooth', 1.503, 0.2], ['triangle', 2.01, 0.25]] : [['sawtooth', 1, 0.6], ['square', 0.5, 0.4]]).map(([t, m, v]) => { const o = N('Oscillator', { type: t, frequency: 60 }), g = N('Gain', { gain: v }); o.connect(g).connect(pre); o.start(); return [o, m]; });
    this.pre = pre; pre.connect(ws).connect(this.lp).connect(this.g).connect(this.pan).connect(sfx); return true;
  }
  update(dt, v, thr, slip, gain, pan, rev = 0, lim = false) {
    const G = GE; v = Math.max(0, v); this.cut -= dt;
    const X = this.fix; if (X) { if (X.gear > this.gear) { this.cut = 0.13; if (this.own && ctx) blow(); } this.gear = X.gear; } /* драг: передачу и обороты задаёт машина */ else if (v > G[this.gear] * 0.98 && this.gear < 5) { this.gear++; this.cut = 0.16; if (this.own && thr > 0.6 && ctx) blow(); } else if (this.gear > 1 && v < G[this.gear - 1] * 0.8) this.gear--;
    const t = X ? 0.14 + X.rpm * 0.84 : 0.24 + 0.72 * Math.min(1, v / G[this.gear]) + slip * thr * 0.14, hi = !X && slip * thr > 0.35 ? 0.8 + slip * 0.14 + Math.sin(this.wob = (this.wob || 0) + dt * 7) * 0.025 : 0; /* в заносе колёса буксуют — мотор поёт на верхах */ this.rpm += (Math.min(1.06, Math.max(t, hi)) - this.rpm) * Math.min(1, dt * 9); if (rev > 0.05) this.rpm += ((lim ? 0.97 + Math.random() * 0.07 : 1.02) - this.rpm) * Math.min(1, dt * 26 * rev); this.thr += ((this.cut > 0 ? 0 : thr) - this.thr) * Math.min(1, dt * 14); if (!this.boot()) return;
    if (!this.smp && S.eng_low && S.eng_mid && S.eng_high) this.smp = [['eng_low', 69], ['eng_mid', 121], ['eng_high', 240]].map(([n, hz]) => { const s = N('BufferSource', { buffer: S[n], loop: true }), g = N('Gain', { gain: 0 }); s.connect(g).connect(this.pan); s.start(0, Math.random() * 0.5); return { s, g, hz }; });
    const f = 34 + this.rpm * 172;
    if (this.smp) { const hz = 38 + this.rpm * 218, lv = gain * (0.16 + this.thr * 0.3 + this.rpm * 0.1) * (lim && Math.random() < 0.45 ? 0.35 : 1), w = [1 - ss(80, 112, hz), ss(80, 112, hz) * (1 - ss(150, 205, hz)), ss(150, 205, hz)]; this.smp.forEach((q, i) => { set(q.s.playbackRate, hz / q.hz, 0.025); set(q.g.gain, lv * w[i], 0.03); }); gain *= 0.32; } for (const [o, m] of this.o) set(o.frequency, f * m, 0.02); set(this.lp.frequency, 330 + this.rpm * 900 + this.thr * 1900 * this.rpm, 0.03); set(this.g.gain, gain * (0.08 + this.rpm * 0.07 + this.thr * 0.1), 0.04); set(this.pan.pan, pan || 0);
  }
  stop() { if (this.g) set(this.g.gain, 0, 0.05); this.smp?.forEach((q) => set(q.g.gain, 0, 0.05)); }
  kill() { if (this.g) { for (const [o] of this.o) o.stop(); this.smp?.forEach((q) => q.s.stop()); this.smp = null; this.pan.disconnect(); this.g.disconnect(); this.g = null; } }
}
function burst(f, q, len, g, type = 'bandpass', to) { if (!ctx) return; const t = ctx.currentTime, s = N('BufferSource', { buffer: noiseBuf }), b = N('BiquadFilter', { type, frequency: f, Q: q }), a = N('Gain'); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + len); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(b).connect(a).connect(sfx); s.start(t, Math.random()); s.stop(t + len); }
const blow = () => burst(5200, 1.2, 0.28, 0.12, 'bandpass', 1900);
function tone(f, len, g, type = 'sine', to, dst = sfx, at = 0) { if (!ctx) return; const t = ctx.currentTime + at, o = N('Oscillator', { type, frequency: f }), a = N('Gain'); o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(a).connect(dst); o.start(t); o.stop(t + len + 0.02); }
export const snd = {
  hit(v) { const g = Math.min(1, v / 12), t = ctx ? ctx.currentTime : 0; if (t - lastHit < 0.06) return; lastHit = t; if (v > 5 && Math.random() < 0.3) play('roll', 0.35 * g); if (v > 8 ? play(any('crash', 2), 0.35 + g * 0.5, 0.9 + Math.random() * 0.2) : play(any('hit', 3), 0.2 + g * 0.6, 0.85 + Math.random() * 0.3)) { tone(80, 0.2, 0.4 * g, 'sine', 36); return; } burst(300 + v * 20, 0.7, 0.2 + g * 0.35, 0.35 + g * 0.8, 'lowpass', 90); burst(2600, 2.5, 0.12 + g * 0.3, 0.12 + g * 0.3); tone(92, 0.22, 0.5 * g, 'sine', 38); },
  rail() { if (play('rail', 0.9)) return; burst(1500, 1, 0.8, 0.8, 'bandpass', 300); for (const f of [410, 667, 1130]) tone(f, 0.7, 0.12, 'triangle', f * 0.93); this.hit(12); },
  bang(type, g = 1, q = 0.5) { if (!ctx || g < 0.01) return; let pr = 1; const V = { rally: ['antilag', 0.74, 1.15], rotary: ['street', 1.4, 0.95], crackle: ['street', 1.12, 0.55], v8: ['street', 0.7, 1.15] }[type]; if (V) { type = V[0]; pr = V[1]; g *= V[2]; } const T = { street: [0.1, 170, 1], antilag: [0.17, 115, 1.3], }[type] || [0.1, 170, 1]; g *= T[2]; if (play(any('bang_' + (S['bang_' + type + '1'] ? type : 'street'), 3), 0.75 * g, pr * (0.92 + q * 0.18))) { tone(T[1] * 0.6, T[0] * 1.3, 0.35 * g, 'sine', 34); return; } burst(1500 + q * 900, 0.7, T[0], 0.7 * g, 'lowpass', 180); burst(3400, 1, T[0] * 0.5, 0.35 * g); tone(T[1] * (0.9 + q * 0.25), T[0] * 1.4, 0.6 * g, 'square', 42); },
  pick() { if (!ctx) return; tone(660, 0.09, 0.22, 'triangle', 990); setTimeout(() => tone(1180, 0.16, 0.22, 'triangle', 1560), 80); },
  // дверной «динь-дон»: кто-то вошёл; ниже и тише — вышел
  join() { [[784, 0], [1175, 0.13], [1568, 0.26]].forEach(([f, t]) => { tone(f, 0.55, 0.3, 'sine', 0, sfx, t); tone(f * 2, 0.3, 0.09, 'triangle', 0, sfx, t); }); }, left() { tone(660, 0.3, 0.2, 'sine', 0, sfx, 0); tone(440, 0.45, 0.2, 'sine', 0, sfx, 0.14); },
  chime() { [[1047, 0], [1319, 0.09], [1568, 0.18], [2093, 0.3]].forEach(([f, t]) => { tone(f, 1.1, 0.1, 'sine', 0, sfx, t); tone(f * 2.01, 0.5, 0.025, 'sine', 0, sfx, t); }); },
  toss() { if (!ctx) return; burst(900, 0.8, 0.28, 0.3, 'bandpass', 2600); },
  splat(g = 1) { if (!ctx || g < 0.02 || play('splat', 0.9 * g, 0.92 + Math.random() * 0.16)) return; burst(700, 0.6, 0.22, 0.8 * g, 'lowpass', 140); burst(2200, 1, 0.12, 0.3 * g); },
  stab() { if (!ctx) return; tone(900, 0.07, 0.3, 'square', 180); burst(3800, 0.7, 1.1, 0.5, 'bandpass', 900); tone(120, 0.18, 0.4, 'sine', 50); },
  thunk(g = 1) { if (!ctx) return; for (let i = 0; i < 4; i++) { tone(210 + i * 35, 0.13, 0.4 * g, 'triangle', 90, sfx, i * 0.045); } burst(1500, 1.2, 0.16, 0.6 * g, 'bandpass', 500); tone(70, 0.25, 0.6 * g, 'sine', 38); },
  // голос: sfx/yell/<кто>_<бонус><номер>.mp3, грузится при первом выкрике
  yell(n, g = 1) { if (g <= 0.03 || !ctx) return; const go = () => play('y_' + n, 0.95 * g, 0.97 + Math.random() * 0.06); if (S['y_' + n]) return go(); fetch(`sfx/yell/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { S['y_' + n] = b; go(); }).catch(() => {}); },
  nori() { if (!ctx) return; burst(1100, 1.4, 0.35, 0.45, 'bandpass', 380); },
  nitro() { if (!ctx || play('nitro', 0.7)) return; burst(1200, 0.5, 1.6, 0.6, 'bandpass', 4200); },
  whoosh(g = 1, up = 1) { if (!ctx) return; burst(500, 0.9, 0.3, 0.5 * g, 'bandpass', 2600 * up); setTimeout(() => burst(2400 * up, 0.9, 0.28, 0.32 * g, 'bandpass', 420), 90); },
  cone() { if (!ctx || play('cone', 0.7, 0.85 + Math.random() * 0.3)) return; burst(500, 1.2, 0.09, 0.5, 'lowpass', 160); tone(190, 0.1, 0.3, 'square', 90); },
  pop() { if (play(any('bang_street', 3), 0.3, 0.9 + Math.random() * 0.25)) { play('blow', 0.32, 0.95 + Math.random() * 0.12); return; } burst(900, 0.8, 0.09, 0.5, 'lowpass', 200); setTimeout(() => burst(1300, 1, 0.07, 0.35, 'lowpass', 260), 70); },
  scrape() { burst(3300, 3, 0.09, 0.16); },
  beep(go) { tone(go ? 1046 : 523, go ? 0.7 : 0.22, 0.3, 'square'); if (go) tone(1568, 0.7, 0.16, 'square'); },
  bank(n) { [0, 4, 7, 12].slice(0, n).forEach((s, i) => tone(659 * 2 ** (s / 12), 0.25, 0.14, 'triangle', 0, sfx, i * 0.06)); },
  lost() { tone(300, 0.4, 0.2, 'sawtooth', 90); }, click() { tone(880, 0.06, 0.1, 'square'); }, thunder() { if (play('thunder', 0.75, 0.85 + Math.random() * 0.25)) return; burst(160, 0.4, 2.6, 0.9, 'lowpass', 50); },
};
// визг шин: не петля, а внахлёст куски записи со случайного места. Мелкий занос шуршит низко, глубокий поёт, на скорости взвизгивает; высота гуляет
const SQ = { at: 0, walk: 0, was: 0, bus: null, lo: null };
function squealing(sq, speed, beta, wet) {
  if (!SQ.bus) { SQ.bus = N('Gain', { gain: 0 }); SQ.bus.connect(sfx); SQ.lo = N('Gain', { gain: 0 }); const s = N('BufferSource', { buffer: noiseBuf, loop: true }), f = N('BiquadFilter', { type: 'bandpass', frequency: 240, Q: 0.8 }); s.connect(f).connect(SQ.lo).connect(sfx); s.start(); }
  const t = ctx.currentTime, a = Math.min(1, Math.abs(beta) / 1.05), v = Math.min(1, speed / 32), R = Math.random; set(SQ.bus.gain, sq, 0.05); set(SQ.lo.gain, sq * (0.5 - 0.3 * a) * (0.4 + v), 0.08);
  const grain = (rate, len, g, at = 0) => { const s = N('BufferSource', { buffer: S.skid, loop: true }), e = N('Gain', { gain: 0 }), f = N('BiquadFilter', { type: 'peaking', frequency: 900 + R() * 2600, Q: 1.4, gain: R() * 14 - 7 }), p = N('StereoPanner', { pan: R() * 0.6 - 0.3 }), b = t + at; s.playbackRate.setValueAtTime(rate, b); s.playbackRate.linearRampToValueAtTime(rate * (0.93 + R() * 0.13), b + len); e.gain.setValueAtTime(0, b); e.gain.linearRampToValueAtTime(g, b + len * 0.35); e.gain.setValueAtTime(g, b + len * 0.6); e.gain.linearRampToValueAtTime(0, b + len); s.connect(f).connect(e).connect(p).connect(SQ.bus); s.start(b, R() * S.skid.duration); s.stop(b + len + 0.02); };
  if (sq < 0.03) { SQ.was = 0; SQ.at = 0; return; }
  if (SQ.was * beta <= 0 && Math.abs(beta) > 0.12) { SQ.was = Math.sign(beta); grain(0.95 + v * 0.35 + R() * 0.15, 0.22 + R() * 0.12, 0.8); } // сорвалась или перекинулась на другую сторону — короткий взвизг
  if (t < SQ.at) return; SQ.walk = Math.max(-0.14, Math.min(0.14, SQ.walk * 0.8 + (R() - 0.5) * 0.16)); const base = (0.66 + 0.22 * a + 0.2 * v) * (1 + SQ.walk) * (1 - wet * 0.12), len = 0.4 + R() * 0.6; grain(base, len, 0.55); SQ.at = t + len * (0.45 + R() * 0.15);
  if (R() < 0.25 + 0.35 * a) grain(base * (R() < 0.5 ? 0.75 : 1.26 + R() * 0.12), len * 0.7, 0.18 + 0.2 * a, len * 0.2); // второй голос: другое колесо
}
export function ambience(speed, slip, wet, weather, on, night = false, beta = 0.6) {
  if (!ctx) return; const k = Math.min(1, speed / 42), sq = on ? Math.max(0, slip - 0.25) * (1 - wet * 0.7) : 0;
  set(wind.g.gain, (on ? k * k * 0.42 : 0.03) * (LP.wind ? 0.45 : 1), 0.1); if (LP.wind) set(LP.wind.g.gain, (weather === 'storm' ? 0.3 : weather === 'snow' ? 0.2 : 0.06) + (on ? k * k * 0.3 : 0), 0.2); if (LP.night) set(LP.night.g.gain, night && weather !== 'rain' && weather !== 'storm' && weather !== 'snow' ? 0.06 - 0.035 * Math.min(1, k) : 0, 0.5); if (LP.rain) set(LP.rain.g.gain, weather === 'storm' ? 0.42 : weather === 'rain' ? 0.28 : 0, 0.4); set(wind.b.frequency, 260 + k * 900, 0.1); const k2 = S.skid ? 0.06 : 1; if (S.skid) squealing(sq, speed, beta, wet); set(squeal.g.gain, sq * 0.5 * k2, 0.05); set(sq2.g.gain, sq * 0.26 * k2, 0.05); const w = 1 + Math.sin(ctx.currentTime * 9) * 0.03; set(squeal.b.frequency, (820 + speed * 13) * w, 0.05); set(sq2.b.frequency, (1390 + speed * 17) * w, 0.05);
  set(rain.g.gain, LP.rain ? 0 : weather === 'storm' ? 0.22 : weather === 'rain' ? 0.14 : 0, 0.4); set(amb.g.gain, weather === 'storm' ? 0.3 : weather === 'snow' ? 0.09 : 0.04, 0.4);
}
// --- список треков меню: 0 — встроенная мелодия, дальше sfx/m1..m7.m4a (art-source/audio/menu/city.py, lofi.py); играют по кругу
export const MENU = ['Midnight Drift Club', 'Vending Machine Glow', 'Rain on the Guardrail', 'Last Train Home', 'Harbor Lights', 'Paper Lanterns', 'Slow Train to Nara', 'Neon in the Pond'];
let mi = 0, mt = 0, miss = 0; export const inRace = () => !menuOn, menuTrack = () => (menuOn ? myMusic.menu?.name || MENU[mi] : mine && myMusic.race?.name || MENU[ri]), menuWait = () => menuOn && !!mi && !myMusic.menu && !!TK.pl && TK.pl.el.readyState < 3, menuLive = () => ctx?.state === 'running' && !isHeld() && vol.music > 0 && !vol.mute;
// пауза плеера: отдельно для меню и заезда, новый заезд всегда начинается с музыкой
const held = { menu: false, race: false }; export const isHeld = () => held[menuOn ? 'menu' : 'race']; export function playPause() { const k = menuOn ? 'menu' : 'race'; held[k] = !held[k]; if (!held[k] && (vol.mute || !vol.music)) musicOnOff(); menuMusic(menuOn); }
let was = 0.55; export function musicOnOff() { if (vol.mute || !vol.music) { vol.mute = false; if (!vol.music) vol.music = was; } else { was = vol.music; vol.music = 0; } applyVol(); }
// заезд: каждый раз другая песня; колода перемешана и помнится между заходами, поэтому подряд не повторяется
let ri = 0, rmiss = 0; const deck = { q: [], h: [] }; try { Object.assign(deck, JSON.parse(localStorage.touge_deck || '{}')); } catch { /* новая колода */ }
// спокойный режим: свои неспешные песни и свой счёт повторов
const CALM = [3, 5, 6, 7]; let calm = false, cq = []; export const calmMusic = (on) => { calm = !!on; };
let mine = false; // своя песня игрока идёт в общую очередь, через одну с песнями игры
export function raceTrack(d = 1) {
  mine = !!TK.my_race && !mine; if (mine) { TK.my_race.el.currentTime = 0; menuMusic(menuOn); return; }
  if (calm) { if (!cq.length) { cq = CALM.slice().sort(() => Math.random() - 0.5); if (cq[0] === ri) cq.push(cq.shift()); } ri = cq.shift(); } else
  if (d === -1 && deck.h.length > 1) { deck.q.unshift(deck.h.pop()); ri = deck.h[deck.h.length - 1]; } else { if (!deck.q.length) { deck.q = MENU.map((_, i) => i).slice(1); for (let i = deck.q.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [deck.q[i], deck.q[j]] = [deck.q[j], deck.q[i]]; } if (deck.q[0] === deck.h[deck.h.length - 1]) deck.q.push(deck.q.shift()); } ri = deck.q.shift(); deck.h.push(ri); deck.h = deck.h.slice(-8); }
  try { localStorage.touge_deck = JSON.stringify(deck); } catch { /* без памяти */ } if (!ctx) return;
  if (!TK.race) { const el = new Audio(), g = N('Gain', { gain: 0 }); ctx.createMediaElementSource(el).connect(g).connect(mus); el.onended = () => { if (!menuOn) raceTrack(); }; el.onplaying = () => { rmiss = 0; }; el.onerror = () => { if (!menuOn && ++rmiss < 4) raceTrack(); }; TK.race = { el, g, v: 0.62 }; }
  TK.race.el.src = `sfx/m${ri}.m4a`; menuMusic(menuOn);
}
export function nextTrack(d = 1) {
  if (!menuOn) { held.race = false; raceTrack(d); return; }
  held.menu = false; mi = (mi + (d === -1 ? MENU.length - 1 : 1)) % MENU.length; mt = 0; if (!ctx) return; if (!TK.pl) { const el = new Audio(), g = N('Gain', { gain: 0 }); ctx.createMediaElementSource(el).connect(g).connect(mus); el.onended = () => nextTrack(); el.onplaying = () => { miss = 0; }; el.onerror = () => { if (mi && ++miss < 4) nextTrack(); else { mi = 0; menuMusic(menuOn); } }; TK.pl = { el, g, v: 0.55 }; }
  if (mi) TK.pl.el.src = `sfx/m${mi}.m4a`; menuMusic(menuOn);
}
setInterval(() => { if (ctx?.state === 'running' && menuOn && !held.menu && !mi && !TK.my_menu && !document.hidden && ++mt > 167) nextTrack(); }, 1000);
// --- музыка: меню — sfx/menu.wav или menu.m4a (на сайте их нет, играет синтез), заезд — raceTrack, запасной вариант — синтез
let synG = null, menuOn = true; const TK = {};
export function menuMusic(on) {
  const fresh = on !== menuOn; menuOn = on; if (fresh && !on) { held.race = false; raceTrack(); return; } const h = isHeld(); if (!ctx || !synG) return; const cur = on ? TK.my_menu || (mi ? TK.pl : TK.menu) : mine && TK.my_race || TK.race;
  for (const k of ['menu', 'pl', 'race', 'my_menu', 'my_race']) { const t = TK[k]; if (!t) continue; const up = t === cur && !h; set(t.g.gain, up ? t.v : 0, up ? 0.5 : 0.35); if (!t.el) continue; clearTimeout(t.w); if (up) { if (fresh && k.endsWith('race')) t.el.currentTime = 0; t.el.play().catch(() => {}); } else t.w = setTimeout(() => t.el.pause(), h ? 700 : 2500); }
  set(synG.gain, cur || h ? 0 : 1, cur ? 0.25 : 0.7);
}
// --- своя музыка: файл с компьютера игрока, хранится только в его браузере и никуда не отправляется
export const myMusic = {};
const db = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open('touge', 1); o.onupgradeneeded = () => o.result.createObjectStore('music'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('music', mode), q = f(t.objectStore('music')); t.oncomplete = () => { ok(q.result); o.result.close(); }; t.onerror = () => { no(t.error); o.result.close(); }; }; });
export const myReady = Promise.all(['menu', 'race'].map((k) => db('readonly', (s) => s.get(k)).then((f) => { if (f && !myMusic[k]) myMusic[k] = f; }).catch(() => {})));
let hall = null;
function myFx() { for (const k of ['my_menu', 'my_race']) { const t = TK[k]; if (!t) continue; set(t.wet.gain, vol.rev * 1.5); set(t.dry.gain, 1 - vol.rev * 0.35); t.el.playbackRate = vol.slow; } }
function myPlug(k) {
  const id = 'my_' + k, old = TK[id]; if (old) { old.el.pause(); URL.revokeObjectURL(old.el.src); old.g.disconnect(); delete TK[id]; }
  if (ctx && myMusic[k]) {
    if (!hall) { const n = ctx.sampleRate * 3.2 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; y += ((Math.random() * 2 - 1) - y) * 0.45; d[i] = y * Math.exp(-t * 1.9) * Math.min(1, t / 0.02); } } hall = b; }
    const el = new Audio(URL.createObjectURL(myMusic[k])), g = N('Gain', { gain: 0 }), dry = N('Gain'), wet = N('Gain', { gain: 0 }), cv = N('Convolver', { buffer: hall }), hp = N('BiquadFilter', { type: 'highpass', frequency: 220 }), src = ctx.createMediaElementSource(el);
    el.loop = k !== 'race'; if (k === 'race') el.onended = () => { if (!menuOn) raceTrack(); }; el.preservesPitch = false; src.connect(dry).connect(g); src.connect(hp).connect(cv).connect(wet).connect(g); g.connect(mus); TK[id] = { el, g, dry, wet, v: 0.85 }; myFx();
  }
  menuMusic(menuOn);
}
export async function setMyMusic(k, file) {
  if (file) { const ok = await new Promise((r) => { const a = new Audio(), u = URL.createObjectURL(file), z = (v) => { URL.revokeObjectURL(u); r(v); }; a.onloadedmetadata = () => z(true); a.onerror = () => z(false); a.src = u; }); if (!ok) return false; myMusic[k] = file; } else delete myMusic[k];
  myPlug(k); try { await db('readwrite', (s) => (file ? s.put(file, k) : s.delete(k))); } catch { return 'once'; } return true;
}
const got = (u) => fetch(u).then((r) => (r.ok ? r : Promise.reject()));
const long = (k, u, v) => got(u).then((r) => r.blob()).then((b) => { const el = new Audio(URL.createObjectURL(b)), g = N('Gain', { gain: 0 }); el.loop = true; ctx.createMediaElementSource(el).connect(g).connect(mus); TK[k] = { el, g, v }; });
const loopWav = (k, u, v) => got(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { const s = N('BufferSource', { buffer: b, loop: true }), g = N('Gain', { gain: 0 }); s.connect(g).connect(mus); s.start(); TK[k] = { g, v }; });
// --- запасная музыка: неспешный сити-поп, собирается из аккордов на лету
function music() {
  synG = N('Gain', { gain: 0 }); synG.connect(mus); const re = () => menuMusic(menuOn);
  const site = location.hostname.endsWith('github.io'); if (site) re(); else loopWav('menu', 'sfx/menu.wav', 1.15).catch(() => long('menu', 'sfx/menu.m4a', 1.15)).catch(() => {}).finally(re);
  if (!menuOn) raceTrack(); myReady.then(() => { myPlug('menu'); myPlug('race'); });
  const bpm = 92, s16 = 60 / bpm / 4, mid = (m) => 440 * 2 ** ((m - 69) / 12), CH = [[41, [57, 60, 64, 67]], [40, [56, 59, 62, 67]], [45, [55, 60, 64, 71]], [43, [58, 62, 65, 69]], [38, [57, 60, 65, 72]], [43, [59, 62, 65, 69]], [36, [55, 59, 64, 71]], [45, [55, 61, 64, 70]]];
  const lp = N('BiquadFilter', { type: 'lowpass', frequency: 1900 }), dl = N('Delay', { delayTime: s16 * 3 }), fb = N('Gain', { gain: 0.36 }), dg = N('Gain', { gain: 0.3 }); lp.connect(synG); lp.connect(dl); dl.connect(fb).connect(dl); dl.connect(dg).connect(synG);
  const note = (t, f, len, g, type, dst, det = 0) => { const o = N('Oscillator', { type, frequency: f, detune: det }), a = N('Gain'); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.setTargetAtTime(g * 0.55, t + 0.05, 0.12); a.gain.setTargetAtTime(0.0001, t + len, 0.07); o.connect(a).connect(dst); o.start(t); o.stop(t + len + 0.5); };
  const nz = (t, f, len, g, type) => { const s = N('BufferSource', { buffer: noiseBuf }), b = N('BiquadFilter', { type, frequency: f }), a = N('Gain'); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(b).connect(a).connect(synG); s.start(t, Math.random()); s.stop(t + len); };
  // мелодия Midnight Drift Club: [шаг, длина, нота] по тактам; соседние ноты всегда разные
  const LA = [[[0, 3, 76], [3, 3, 79], [6, 4, 81], [11, 2, 79], [14, 2, 76]], [[0, 4, 80], [5, 2, 83], [8, 3, 80], [11, 2, 76], [14, 2, 74]], [[0, 6, 72], [7, 2, 76], [10, 2, 79], [12, 4, 76]], [[2, 2, 74], [4, 3, 77], [8, 3, 82], [12, 3, 81]], [[0, 4, 77], [5, 2, 81], [8, 2, 84], [11, 4, 81]], [[0, 3, 83], [4, 2, 81], [6, 3, 79], [10, 2, 77], [13, 3, 74]], [[0, 5, 76], [6, 2, 79], [9, 2, 83], [12, 4, 79]], [[2, 3, 76], [6, 2, 73], [8, 2, 76], [10, 2, 79], [13, 3, 82]]];
  const LB = [[[2, 2, 69], [4, 2, 72], [7, 3, 76], [11, 4, 72]], [[0, 3, 71], [4, 3, 74], [8, 2, 76], [11, 4, 80]], [[0, 2, 81], [3, 2, 79], [6, 3, 76], [10, 2, 74], [12, 4, 72]], [[1, 2, 70], [4, 2, 74], [6, 2, 77], [9, 5, 74]], [[0, 3, 72], [4, 2, 74], [7, 3, 77], [12, 3, 76]], [[0, 2, 74], [3, 2, 77], [6, 2, 79], [8, 2, 83], [11, 4, 86]], [[0, 6, 84], [7, 2, 83], [10, 2, 79], [13, 2, 76]], [[0, 3, 73], [4, 3, 76], [8, 3, 79], [12, 4, 81]]];
  const LC = CH.map(([, c], i) => [0, 1, 2, 3, 1, 2].map((k, j) => [j * 2 + (j > 2 ? 2 : 0), 2, c[i % 2 ? 3 - k : k] + 12])), FORM = [null, LA, LB, LA, LC, LB, LA, null];
  let step = 0, next = ctx.currentTime + 0.2;
  setInterval(() => {
    if (ctx.state !== 'running' || held.menu && menuOn) return; if (next < ctx.currentTime - 0.5) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.25) {
      const q = step % 16, bar = Math.floor(step / 16), [b, ch] = CH[bar % 8], t = next + (q % 2 ? s16 * 0.16 : 0), sec = Math.floor(bar / 8) % 8, up = Math.floor(bar / 4) % 2;
      if (q === 0 || q === 6 || (q === 11 && bar % 2)) for (const [i, m0] of ch.entries()) { const m = m0 + (q === 6 && i === up ? 12 : q === 11 && i === 3 ? -12 : 0); note(t + i * 0.008, mid(m), q ? s16 * 2.4 : s16 * 4, 0.075, 'triangle', lp); note(t + i * 0.008, mid(m), s16 * 2, 0.02, 'sawtooth', lp, 9); }
      if ([0, 3, 6, 8, 11, 14].includes(q)) note(t, mid(q === 14 ? CH[(bar + 1) % 8][0] + (bar % 2 ? 1 : -1) : b + { 0: 0, 3: 7, 6: 12, 8: 0, 11: up ? 7 : 12 }[q]), s16 * 1.4, 0.24, 'triangle', synG);
      if (sec > 0) { if (q === 0 || q === 8 || q === 10) { const o = N('Oscillator'), a = N('Gain'); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); a.gain.setValueAtTime(0.6, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(a).connect(synG); o.start(t); o.stop(t + 0.26); } if (q === 4 || q === 12) { nz(t, 1700, 0.17, 0.26, 'bandpass'); nz(t, 5000, 0.1, 0.1, 'highpass'); } if (q % 2 === 0) nz(t, 8200, q % 4 === 2 ? 0.09 : 0.035, 0.07, 'highpass'); }
      const L = FORM[sec]; if (L) for (const [at, len, m] of L[bar % 8]) if (at === q) { note(t, mid(m), s16 * len * 0.85, 0.075, 'square', lp, 4); if (L === LC) note(t, mid(m - 12), s16 * len * 0.8, 0.05, 'triangle', lp); }
      next += s16; step++;
    }
  }, 60);
}

export const _dbg = { S, LP, get out() { return mus; }, get pl() { return TK.pl && { mi, src: TK.pl.el.src, t: TK.pl.el.currentTime, dur: TK.pl.el.duration, paused: TK.pl.el.paused, g: TK.pl.g.gain.value, syn: synG.gain.value, el: TK.pl.el }; }, get mus() { return { menu: TK.menu?.g.gain.value, my: ['my_menu', 'my_race'].map((k) => TK[k] && [+TK[k].g.gain.value.toFixed(2), TK[k].el.currentTime, TK[k].el.paused, TK[k].el.playbackRate, +TK[k].wet.gain.value.toFixed(2)]), ri, race: TK.race && [TK.race.el.duration, TK.race.g.gain.value, TK.race.el.currentTime, TK.race.el.paused], syn: synG?.gain.value, ctx: ctx?.state }; } };
