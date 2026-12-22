// Меню, гараж, комната, приборы, итоги — всё на обычном HTML поверх игры.
import { TRACKS } from './track.js';
import { vol, applyVol, snd, myMusic, setMyMusic, menuTrack, nextTrack } from './audio.js';
export const TIMES = { sunset: ['Sunset', '夕'], day: ['Day', '昼'], night: ['Night', '夜'], dawn: ['Dawn', '朝'] };
export const WEATHER = { clear: ['Clear', '晴'], rain: ['Rain', '雨'], storm: ['Storm', '雷'], fog: ['Fog', '霧'], snow: ['Snow', '雪'] };
const JP = { sakura: '桜峠', momiji: '紅葉坂', yuki: '雪ノ峰' }, $ = (s, r = document) => r.querySelector(s), esc = (s) => String(s).replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`, num = (n) => Math.round(n).toLocaleString('en-US');
export const COL = ['#ff3d6e', '#23c8ff', '#ffc933', '#7dff7a'];
const root = $('#ui');
root.innerHTML = `<div id="hud" hidden><canvas id="lines"></canvas>
<div id="tl"><div id="place"></div><ol id="board"></ol></div><div id="tr"><div id="clock">0:00.00</div><div id="total"><b>0</b><span>PTS</span></div><canvas id="map" width="300" height="420"></canvas></div>
<div id="drift"><div id="dscore"></div><div id="dbar"><i></i></div><div id="dmult"></div><div id="dang"></div></div><div id="pop"></div><div id="warn"></div><div id="hint"></div>
<div id="speedo"><svg viewBox="0 0 220 130"><path class="bg" d="M20 120A92 92 0 0 1 200 120"/><path class="red" d="M20 120A92 92 0 0 1 200 120" pathLength="100"/><g id="ticks"></g><path id="tach" d="M20 120A92 92 0 0 1 200 120" pathLength="100"/></svg><b id="kmh">0</b><span>KM/H</span><i id="gear">1</i></div>
<div id="item"><div class="ic"></div><b></b><span></span><kbd>F</kbd></div><canvas id="splat"></canvas><div id="revk"><kbd>Shift</kbd>REV</div><div id="dmg"><svg viewBox="0 0 60 110"><path data-z="f" d="M12 26Q12 6 30 4Q48 6 48 26L44 30H16Z"/><path data-z="l" d="M11 31L20 36V76L11 82Z"/><path data-z="rt" d="M49 31L40 36V76L49 82Z"/><path data-z="r" d="M13 84L19 79H41L47 84V100Q46 106 40 106H20Q14 106 13 100Z"/><rect x="23" y="38" width="14" height="36" rx="3"/></svg></div>
<div id="prog"><i></i></div><div id="touch"><button data-k="l">◀</button><button data-k="r">▶</button><button data-k="b">BRAKE</button><button data-k="h">DRIFT</button><button data-k="v">REV</button><button data-k="i">USE</button><button data-k="p" aria-label="Pause">II</button></div></div>
<div id="count"></div><div id="menu"></div><canvas id="snap"></canvas><div id="slash"></div><div id="toast"></div>`;
const hud = $('#hud'), menu = $('#menu'), E = {}; for (const id of ['place', 'board', 'clock', 'dscore', 'dmult', 'dang', 'kmh', 'gear', 'tach', 'pop', 'warn', 'count', 'toast', 'hint', 'snap', 'slash', 'drift', 'total', 'speedo', 'item', 'splat', 'revk']) E[id] = $('#' + id);
const dbar = $('#dbar i'), prog = $('#prog i'), mapC = $('#map'), mg = mapC.getContext('2d'), lc = $('#lines'), lg = lc.getContext('2d'); let mapBg, mapF;
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
export const touch = { p: 0, i: 0, v: 0, l: 0, r: 0, b: 0, h: 0, on: document.body.classList.contains('touch') };
for (const b of document.querySelectorAll('#touch button')) { const k = b.dataset.k, f = (v) => (e) => { e.preventDefault(); touch[k] = v; }; b.onpointerdown = (e) => { b.releasePointerCapture?.(e.pointerId); f(1)(e); }; if (k !== 'i' && k !== 'p') b.onpointerenter = (e) => { if (e.pointerType === 'touch' || e.buttons) f(1)(e); }; b.oncontextmenu = (e) => e.preventDefault(); b.onpointerup = b.onpointercancel = b.onpointerleave = f(0); }
$('#ticks').innerHTML = Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (0.985 - i / 9 * 0.97), c = Math.cos(a), s = Math.sin(a); return `<text x="${110 + c * 112}" y="${124 - s * 108}" class="${i > 7 ? 'r' : ''}">${i}</text>`; }).join('');
const ICON = {
  noodle: '<svg viewBox="0 0 64 64"><path d="M6 30H58Q56 54 40 57H24Q8 54 6 30Z" fill="#ff2e4c" stroke="#100c22" stroke-width="4"/><path d="M10 29Q14 18 22 26Q28 14 34 25Q42 14 46 26Q52 20 54 29Z" fill="#ffe08a" stroke="#100c22" stroke-width="4"/><path d="M36 22L52 3M43 24L59 8" stroke="#d8742a" stroke-width="4" stroke-linecap="round"/></svg>',
  nitro: '<svg viewBox="0 0 64 64"><g transform="rotate(28 32 32)"><rect x="20" y="16" width="24" height="42" rx="9" fill="#36d1ff" stroke="#100c22" stroke-width="4"/><rect x="26" y="5" width="12" height="11" fill="#fff6e2" stroke="#100c22" stroke-width="4"/><path d="M35 24L25 40H32L29 51L40 35H33Z" fill="#fff6e2"/></g></svg>',
  broth: '<svg viewBox="0 0 64 64"><path d="M6 40Q4 28 18 29Q20 18 33 22Q46 16 48 28Q62 30 58 42Q54 54 38 51Q28 60 20 51Q8 52 6 40Z" fill="#f0a038" stroke="#100c22" stroke-width="4"/><circle cx="40" cy="37" r="7" fill="#fff"/><circle cx="40" cy="37" r="3" fill="#ff7fa6"/><path d="M14 40Q20 32 26 40T38 46" fill="none" stroke="#ffe9a8" stroke-width="4" stroke-linecap="round"/></svg>' };
function drawSplat(c) {
  const w = c.width = innerWidth, h = c.height = innerHeight, g = c.getContext('2d'), R = Math.random, k = Math.min(w, h) / 900; g.lineCap = g.lineJoin = 'round';
  const pts = Array.from({ length: 6 }, (_, i) => [w * (0.2 + 0.6 * ((i * 0.382 + R() * 0.12) % 1)), h * (0.16 + R() * 0.42), (95 + R() * 85) * k]);
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); const n = 22, o = Array.from({ length: n }, (_, i) => r * (i % 2 ? 0.72 + R() * 0.2 : 0.95 + R() * 0.55)); for (let i = 0; i <= n; i++) { const a = i / n * 6.283, q = o[i % n], b = (i + 0.5) / n * 6.283, z = (q + o[(i + 1) % n]) / 2; if (!i) g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.quadraticCurveTo(x + Math.cos(a) * q, y + Math.sin(a) * q, x + Math.cos(b) * z, y + Math.sin(b) * z); } g.fill(); };
  for (const [x, y, r] of pts) { blob(x, y, r, 'rgba(176,92,20,.8)'); blob(x - r * 0.05, y - r * 0.06, r * 0.82, 'rgba(240,160,56,.88)'); for (let i = 0; i < 4; i++) { const a = R() * 6.283, d = r * (1.3 + R() * 0.8); blob(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.08 + R() * 0.12), 'rgba(232,146,44,.85)'); } g.fillStyle = 'rgba(232,146,44,.7)'; for (let i = 0; i < 3; i++) { const X = x + (R() - 0.5) * r, L = r * (0.8 + R() * 1.4), q = r * 0.07; g.beginPath(); g.roundRect(X, y, q * 2, L, q); g.fill(); g.beginPath(); g.arc(X + q, y + L, q * 1.6, 0, 7); g.fill(); } }
  for (const [x, y, r] of pts) for (let i = 0; i < 9; i++) { let X = x + (R() - 0.5) * r * 1.3, Y = y - r * 0.5 + (R() - 0.5) * r, a = 1.57 + (R() - 0.5) * 1.6; const P = [[X, Y]], b = R() * 6; for (let j = 0; j < 13; j++) { a += Math.sin(j * 0.9 + b) * 0.55; X += Math.cos(a) * r * 0.16; Y += Math.sin(a) * r * 0.16; P.push([X, Y]); } for (const [lw, col] of [[17, '#a9641c'], [12, '#ffdf86'], [4, '#fff3c4']]) { g.strokeStyle = col; g.lineWidth = lw * k; g.beginPath(); g.moveTo(...P[0]); for (let j = 1; j < P.length - 1; j++) g.quadraticCurveTo(P[j][0], P[j][1], (P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2); g.stroke(); } }
  for (let i = 0; i < 4; i++) { const [x, y, r] = pts[i], X = x + (R() - 0.5) * r, Y = y + (R() - 0.5) * r, q = 34 * k; g.fillStyle = '#fff'; g.strokeStyle = '#c98a4a'; g.lineWidth = 3 * k; g.beginPath(); for (let a = 0; a <= 24; a++) { const z = q * (a % 2 ? 0.9 : 1.05); g.lineTo(X + Math.cos(a / 24 * 6.283) * z, Y + Math.sin(a / 24 * 6.283) * z); } g.fill(); g.stroke(); g.strokeStyle = '#ff6f9c'; g.lineWidth = 6 * k; g.beginPath(); for (let a = 0; a < 26; a++) g.lineTo(X + Math.cos(a * 0.45) * a * 0.85 * k, Y + Math.sin(a * 0.45) * a * 0.85 * k); g.stroke(); }
}
const txt = (e, s) => { if (e._t !== s) { e._t = s; e.textContent = s; } };
const wheel = {};
export const ui = {
  hud(on) { hud.hidden = !on; }, hint(html) { if (E.hint._t === html) return; E.hint._t = html; E.hint.classList.toggle('on', !!html); if (html) E.hint.innerHTML = html; },
  // смена сцены: старый кадр срезается наискось, без темноты
  freeze(src) { const s = E.snap; s.width = src.width; s.height = src.height; s.getContext('2d').drawImage(src, 0, 0); s.className = 'hold'; E.slash.className = ''; },
  wipe() { const s = E.snap; if (s.className !== 'hold') return; void s.offsetWidth; s.className = 'go'; E.slash.className = 'go'; clearTimeout(this.wt); this.wt = setTimeout(() => { s.className = ''; E.slash.className = ''; s.width = s.height = 1; }, 620); },
  toast(m, ms = 2600) { E.toast.textContent = m; E.toast.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => E.toast.classList.remove('on'), ms); },
  // бонус в руках и лапша на стекле
  item2(k, name = '') { const e = E.item; e.classList.toggle('on', !!k); if (k) { e.children[0].innerHTML = ICON[k]; e.children[1].textContent = name; e.children[2].textContent = { noodle: '', nitro: 'speed boost', broth: 'drop behind you' }[k]; e.classList.remove('new'); void e.offsetWidth; e.classList.add('new'); } },
  aim(s) { if (E.item.classList.contains('on') && s) txt(E.item.children[2], s); },
  splat(on) { const c = E.splat; clearTimeout(this.st); c.className = ''; if (!on) return; drawSplat(c); void c.offsetWidth; c.className = 'on'; this.st = setTimeout(() => { c.className = ''; }, 4300); },
  count(s, cls = '') { E.count.innerHTML = s === '' ? '' : `<b class="${cls}">${s}</b>`; },
  pop(big, small = '', cls = '') { const d = document.createElement('div'); d.className = 'p ' + cls; d.innerHTML = `<b>${big}</b><span>${small}</span>`; E.pop.replaceChildren(d); },
  warn(s) { txt(E.warn, s); E.warn.classList.toggle('on', !!s); },
  close() { menu.innerHTML = ''; menu.className = ''; },
  setMap(tr) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of tr.pts) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); d = Math.max(d, p.z); }
    const k = Math.min(270 / (b - a), 390 / (d - c)); mapF = (x, z) => [150 + (x - (a + b) / 2) * k, 210 - (z - (c + d) / 2) * k * -1];
    mapBg = document.createElement('canvas'); mapBg.width = 300; mapBg.height = 420; const g = mapBg.getContext('2d'); g.lineJoin = g.lineCap = 'round';
    for (const [w, s] of [[13, 'rgba(12,10,34,.75)'], [6, '#fff']]) { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); tr.pts.forEach((p, i) => { if (i % 3 === 0) g[i ? 'lineTo' : 'moveTo'](...mapF(p.x, p.z)); }); g.stroke(); }
    const f = mapF(tr.pts[tr.finishI].x, tr.pts[tr.finishI].z); g.fillStyle = '#ff3d6e'; g.beginPath(); g.arc(...f, 8, 0, 7); g.fill();
  },
  frame(o) {
    txt(E.kmh, String(Math.round(o.speed * 3.6))); txt(E.gear, String(o.gear)); E.tach.style.strokeDasharray = `${Math.min(100, o.rpm * 94)} 200`; E.tach.style.stroke = o.lim || o.rpm > 0.93 ? '#ff2e4c' : '#fff'; E.speedo.classList.toggle('lim', !!o.lim); E.revk.classList.toggle('on', !!o.lim); txt(E.clock, fmt(o.time)); txt(E.total.firstChild, num(o.total));
    const on = o.cur > 20; E.drift.classList.toggle('on', on); if (on) { txt(E.dscore, num(o.cur)); txt(E.dmult, '×' + o.mult.toFixed(1)); txt(E.dang, Math.round(o.ang) + '°'); dbar.style.transform = `scaleX(${o.hold})`; E.drift.style.setProperty('--h', o.mult >= 4 ? '#ff3d6e' : o.mult >= 2.5 ? '#ff9f2e' : '#ffe45c'); }
    prog.style.transform = `scaleX(${o.prog})`;
    if (o.slow) {
      for (const z of ['f', 'l', 'rt', 'r']) { const d = o.dmg[z], e = $(`[data-z=${z}]`, hud); e.style.fill = d < 0.05 ? 'rgba(255,255,255,.85)' : `hsl(${50 - d * 50} 100% ${62 - d * 12}%)`; }
      txt(E.place, o.n > 1 ? `${o.place}/${o.n}` : ''); E.board.innerHTML = o.n > 1 ? o.list.map((p) => `<li class="${p.me ? 'me' : ''}" style="--c:${p.col}"><i></i>${esc(p.name)}<em>${num(p.score)}</em></li>`).join('') : '';
      mg.clearRect(0, 0, 300, 420); if (mapBg) mg.drawImage(mapBg, 0, 0); for (const p of o.list) { const [x, y] = mapF(p.x, p.z); mg.fillStyle = '#14112e'; mg.beginPath(); mg.arc(x, y, p.me ? 13 : 11, 0, 7); mg.fill(); mg.fillStyle = p.col; mg.beginPath(); mg.arc(x, y, p.me ? 9 : 7, 0, 7); mg.fill(); }
    }
    // аниме-линии скорости
    const w = innerWidth, h = innerHeight; if (lc.width !== w || lc.height !== h) { lc.width = w; lc.height = h; } const k = Math.max(0, (o.speed - 31) / 14) + (o.mult >= 3 && on ? 0.35 : 0);
    if (k > 0 || lc._d) { lg.clearRect(0, 0, w, h); lc._d = k > 0; if (k > 0) { lg.fillStyle = `rgba(255,255,255,${Math.min(0.5, 0.18 + k * 0.25)})`; const R = Math.hypot(w, h) / 2; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, r0 = R * (0.74 + Math.random() * 0.2 - Math.min(0.12, k * 0.1)), t = 0.002 + Math.random() * 0.005, X = w / 2, Y = h / 2; lg.beginPath(); lg.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0); lg.lineTo(X + Math.cos(a - t) * R * 1.1, Y + Math.sin(a - t) * R * 1.1); lg.lineTo(X + Math.cos(a + t) * R * 1.1, Y + Math.sin(a + t) * R * 1.1); lg.fill(); } } }
  },
  scr(html, cls, acts) {
    menu.className = 'on ' + cls; menu.innerHTML = html;
    menu.onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; snd.click(); acts[b.dataset.a]?.(b.dataset.v, b); };
    menu.onchange = async (e) => { const k = e.target.dataset.f, f = e.target.files?.[0]; if (!k || !f) return; const r = await setMyMusic(k, f); ui.mySync(); ui.toast(r ? (r === 'once' ? 'Playing, but not saved for next time' : 'Your track is on') : 'This file cannot be played', 3000); };
    menu.onkeydown = (e) => { if (e.key === 'Enter' && e.target.dataset.i === 'name') e.target.blur(); };
    menu.oninput = (e) => { const k = e.target.dataset.i; if (k) acts[k]?.(e.target.value, e.target); };
  },
  picks(set, dis) {
    // одна строка: стрелки листают значения
    const seg = (k, t, ids, name) => { // барабан: выбранное в центре, соседи по бокам темнее и дальше
      const n = ids.length, i = Math.max(0, ids.indexOf(set[k])), at = (d) => ids[(i + d + n) % n], was = wheel[k], turn = was === undefined || was === ids[i] ? '' : was === at(-1) ? 'fwd' : 'back'; wheel[k] = ids[i];
      const b = (d, c, s, l) => `<button class="${c}" data-a="${k}" data-v="${at(d)}" ${dis ? 'disabled' : ''} ${l ? `aria-label="${l} ${t}"` : 'tabindex="-1" aria-hidden="true"'}>${s}</button>`;
      return `<div class="stp"><span>${t}</span>${b(-1, 'ar', '‹', 'Previous')}<div class="whl ${turn}">${b(-1, 'sd l', name(at(-1)))}<b>${name(ids[i])}</b>${b(1, 'sd r', name(at(1)))}</div>${b(1, 'ar', '›', 'Next')}</div>`; };
    return `<h3>Choose a road</h3><div class="tracks">${Object.entries(TRACKS).map(([id, t]) => `<button data-a="track" data-v="${id}" ${dis ? 'disabled' : ''} class="trk ${id} ${set.track === id ? 'sel' : ''}"><em>${JP[id]}</em><b>${t.name}</b></button>`).join('')}</div><div class="stps">${seg('time', 'Time', Object.keys(TIMES), (v) => TIMES[v][0])}${seg('weather', 'Weather', Object.keys(WEATHER), (v) => WEATHER[v][0])}${seg('bots', 'Rivals', [0, 1, 2, 3], (v) => v || 'None')}</div>`;
  },
  item: (a, en, jp, cls = '', x = '', sub = '') => `<button class="it ${cls}" data-a="${a}" ${x}><b>${en}</b><em>${jp}</em>${sub ? `<small>${sub}</small>` : ''}</button>`,
  main(st, a) {
    this.scr(`<div class="bigk">峠</div><div class="left"><h1>TOUGE</h1><p class="sub"><em>峠</em>Midnight drift club</p>
      ${this.item('solo', 'Drive', '走る', 'hot')}${this.item('garage', 'Garage', '車庫', '', '', '6 cars, paint, body kits, neon, tuning')}${this.item('host', 'Play with friends', '集う', '', '', 'Open a room, up to 4 racers')}
      <div class="join"><input data-i="code" maxlength="6" value="${esc(st.code || '')}" placeholder="CODE" spellcheck="false" aria-label="Room code"><button data-a="join">Join</button></div>
      <label class="name">Racer name<input data-i="name" maxlength="14" value="${esc(st.name)}" spellcheck="false"></label></div><div class="right card">${this.picks(st.set)}<details><summary>Sound</summary>${this.vols()}</details>${this.gfx()}</div>`, 'main', a);
  },
  vols() { return `<div class="vols"><label>Music<input type="range" min="0" max="1" step=".05" value="${vol.music}" data-i="vm"></label><label>Sound<input type="range" min="0" max="1" step=".05" value="${vol.sfx}" data-i="vs"></label></div>
    <div class="mtk" ${myMusic.menu ? 'hidden' : ''}><span>Menu</span><b>${menuTrack()}</b><button data-a="mnext" aria-label="Next menu track">Next</button></div><p class="myt">Your own music</p><p class="tip">Pick a file from your computer. It stays in your browser, nobody else gets it.</p><div class="mym">${[['menu', 'Menu'], ['race', 'Race']].map(([k, n]) => `<div><span>${n}</span><label class="pick"><b>${esc(myMusic[k]?.name || 'Choose a track')}</b><input type="file" accept="audio/*" data-f="${k}"></label><button data-a="myoff" data-v="${k}" ${myMusic[k] ? '' : 'hidden'} aria-label="Remove ${n} track">×</button></div>`).join('')}</div>
    <div class="vols"><label>Reverb<input type="range" min="0" max="1" step=".05" value="${vol.rev}" data-i="vr"></label><label>Speed<input type="range" min=".6" max="1" step=".05" value="${vol.slow}" data-i="vw"></label></div>`; },
  gmode: 'auto', gopen: false,
  gfx() { return `<details class="gfx" ${this.gopen ? 'open' : ''}><summary>Graphics</summary><div class="gseg">${[['auto', 'Auto', 'picks for you'], ['smooth', 'Smooth', 'faster, simpler'], ['sharp', 'Sharp', 'best picture']].map(([k, n, h]) => `<button data-a="gfx" data-v="${k}" class="${this.gmode === k ? 'sel' : ''}">${n}<small>${h}</small></button>`).join('')}</div><p class="ginfo"></p></details>`; },
  gfxSync(m) { this.gmode = m; menu.querySelectorAll('[data-a=gfx]').forEach((b) => b.classList.toggle('sel', b.dataset.v === m)); },
  gfxInfo(f) { const d = menu.querySelector('.gfx'); if (!d) return; this.gopen = d.open; if (d.open) txt($('.ginfo', d), f()); },
  trk() { const d = menu.querySelector('.mtk'); if (!d) return; d.hidden = !!myMusic.menu; txt($('b', d), menuTrack()); },
  mySync() { this.trk(); menu.querySelectorAll('[data-f]').forEach((e) => { const k = e.dataset.f, d = e.closest('div'); d.querySelector('b').textContent = myMusic[k]?.name || 'Choose a track'; d.querySelector('button').hidden = !myMusic[k]; e.value = ''; }); },
  volActs: { mnext: () => { nextTrack(); ui.trk(); }, vm: (v) => { vol.music = +v; applyVol(); }, vs: (v) => { vol.sfx = +v; applyVol(); }, vr: (v) => { vol.rev = +v; applyVol(); }, vw: (v) => { vol.slow = +v; applyVol(); }, myoff: (k) => setMyMusic(k, null).then(() => ui.mySync()) },
  garage(g, a) {
    const bar = (v) => `<i style="--v:${v / 5}"></i>`, sw = (key, t, tip) => `<h3>${t}</h3><p class="tip">${tip}</p><div class="sw">${g.paints.map((p) => `<button data-a="opt" data-v="${key}:${p.id}" title="${p.name}" aria-label="${p.name}" class="${g.cfg[key] === p.id ? 'sel' : ''}" style="background:${p.hex}"></button>`).join('')}</div>`;
    const opt = (o) => `<h3>${o.label}</h3>${o.tip || TIP[o.key] ? `<p class="tip">${o.tip || TIP[o.key]}</p>` : ''}<div class="seg">${o.values.map((v) => `<button data-a="opt" data-v="${o.key}:${v.id}" class="${(g.cfg[o.key] ?? o.values[0].id) === v.id ? 'sel' : ''}">${v.name}${v.hint ? `<small>${v.hint}</small>` : ''}</button>`).join('')}</div>`;
    const TIP = { livery: 'Drawing on the body, uses the second color', kit: 'Bumpers, skirts and fenders', wing: 'Wing on the trunk', wheel: 'Shape of the rims', rim: 'Paint for the rims', lights: 'Color of the beam, best seen at night', neon: 'Glow under the car', neonfx: 'How the glow moves', flame: 'Color of the fire from the exhaust' };
    const HEAD = { cars: 'Pick your car. Each one drives and sounds different.', paint: 'Give the car its colors.', parts: 'Change the shape of the car. Looks only, no effect on speed.', lights: 'Headlights, neon and exhaust fire.', setup: 'Change how the car drives.' };
    const light = ['neon', 'neonfx', 'lights', 'flame'], T = { cars: ['Cars', '車'], paint: ['Paint', '色'], parts: ['Parts', '部品'], lights: ['Lights', '光'], setup: ['Tuning', '調整'] };
    const body = { cars: () => `<div class="cars">${g.cars.map((c) => `<button data-a="pick" data-v="${c.id}" class="${c.id === g.car.id ? 'sel' : ''}"><b>${c.name}</b><span>${c.desc}</span></button>`).join('')}</div>`, paint: () => sw('paint', 'Body', 'Main color') + sw('accent', 'Second color', 'Body kit, wing, mirrors and livery') + g.options.filter((o) => o.key === 'livery').map(opt).join(''), parts: () => g.options.filter((o) => o.key !== 'livery' && !light.includes(o.key)).map(opt).join(''), lights: () => g.options.filter((o) => light.includes(o.key) && (o.key !== 'neonfx' || !/^(none|off|0)$/.test(g.cfg.neon || 'none'))).map(opt).join(''), setup: () => g.setup.map(opt).join('') }[g.tab]();
    const keep = $('.gar .scroll')?.dataset.t === g.tab ? $('.gar .scroll').scrollTop : 0;
    this.scr(`<div class="gname"><h2>${g.car.name}</h2><p>${g.car.desc}</p>${Object.entries({ power: 'Power', grip: 'Grip', drift: 'Slide' }).map(([k, n]) => `<div class="stat"><span>${n}</span>${bar(g.car.stats[k])}</div>`).join('')}</div><div class="spin">Drag to spin the car, scroll to zoom</div>
      <div class="right card"><div class="tabs">${Object.entries(T).map(([k, [n, j]]) => `<button data-a="tab" data-v="${k}" class="${g.tab === k ? 'sel' : ''}"><em>${j}</em>${n}</button>`).join('')}</div><p class="head">${HEAD[g.tab]}</p><div class="scroll" data-t="${g.tab}">${body}</div>${this.item('back', 'Done', '完了', 'hot')}</div>`, 'gar', a); $('.gar .scroll').scrollTop = keep;
  },
  lobby(r, me, a, name) {
    const host = r.host === me, busy = r.phase === 'race', was = document.activeElement, typing = was?.dataset?.i === 'name' && menu.contains(was) ? [was.selectionStart, was.selectionEnd, was.value] : null, open = !!menu.querySelector('details')?.open;
    this.scr(`<div class="bigk">集</div><div class="left"><p class="sub">Room code</p><h2 class="code">${r.code}</h2><button data-a="copy" class="lnk">Copy invite link</button><ul class="pl">${[0, 1, 2, 3].map((i) => { const p = r.players[i]; return p ? `<li style="--c:${COL[i]}"><i></i>${p.id === me ? `<input class="nm" data-i="name" maxlength="14" value="${esc(typing ? typing[2] : name)}" spellcheck="false" autocomplete="off" enterkeyhint="done" aria-label="Your name" title="Click to change your name">` : `<b>${esc(p.name)}</b>`}${p.id === r.host ? '<span>host</span>' : ''}${p.id === me ? '<span>you</span>' : ''}</li>` : '<li class="e">Open slot</li>'; }).join('')}</ul>
      ${host ? this.item('start', busy ? 'Race running' : 'Start', '出発', 'hot', busy ? 'disabled' : '') : `<p class="wait">${busy ? 'Race running. You are in the next one.' : 'Waiting for the host to start'}</p>`}${this.item('garage', 'Garage', '車庫')}${this.item('exit', 'Leave', '去る')}</div><div class="right card">${this.picks(r.set, !host || busy)}<details ${open ? 'open' : ''}><summary>Sound</summary>${this.vols()}</details>${this.gfx()}</div>`, 'main', a);
    if (typing) { const e = $('.nm', menu); e.focus({ preventScroll: true }); e.setSelectionRange(typing[0], typing[1]); }
  },
  results(list, o, a) {
    this.scr(`<div class="res card"><h2>${o.title}</h2><table><tr><th></th><th>Racer</th><th>Time</th><th>Drift</th><th>Best</th><th>Falls</th><th>Total</th></tr>${list.map((p, i) => `<tr class="${p.me ? 'me' : ''}" style="--c:${p.col}"><td>${p.wait ? '…' : i + 1}</td><td><i></i>${esc(p.name)}</td>${p.wait ? '<td colspan="5">still driving</td>' : p.dnf ? '<td colspan="5">did not finish</td>' : `<td>${fmt(p.time)}</td><td>${num(p.score)}</td><td>${num(p.best)}</td><td>${p.falls}</td><td><b>${num(p.sum)}</b></td>`}</tr>`).join('')}</table><p class="hint">Total = drift points + time bonus + clean car bonus</p><div class="row">${o.solo ? this.item('again', 'Again', '再戦', 'hot') : ''}${this.item('exit', o.solo ? 'Menu' : 'Back to room', '戻る', o.solo ? '' : 'hot')}</div></div>`, 'over', a);
  },
  pause(solo, a) { this.scr(`<div class="res card small"><h2>Paused</h2>${this.item('resume', 'Resume', '続ける', 'hot')}${solo ? this.item('again', 'Restart', '再戦') : ''}${touch.on ? this.item('road', 'Back to road', '復帰') : ''}${this.item('exit', 'Give up', '去る')}<p class="keys" ${touch.on ? 'hidden' : ''}><kbd>WASD</kbd> drive <kbd>Space</kbd> handbrake <kbd>Shift</kbd> rev <kbd>F</kbd> bonus<br><kbd>R</kbd> back to road <kbd>C</kbd> camera <kbd>M</kbd> mute</p>${this.vols()}${this.gfx()}</div>`, 'over', a); },
};
