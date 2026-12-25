import * as THREE from 'three';
import { createTrack } from './track.js';
import { Car, Bot, Score, LIMITERS, limiterOf, HOT, LEVELS, botSkill } from './physics.js';
import { DragCar, DragBot, DRAG, LANES, rampY } from './drag.js';
import { Items, ITEMS, KIND , AIMED } from './items.js';
import { createWorld } from './world.js';
import * as CM from './carmodel.js';
import { FX } from './fx.js';
import { Net, Remote, pack } from './net.js';
import { cleanSet } from './room.js';
import { ui, touch, COL } from './ui.js';
import { Thumb } from './assist.js';
import { createTuner } from './world/tuner.js';
import { createThumbs } from './thumbs.js';
import { shared, makeNoiseTex } from './world/util.js';
import { initAudio, Engine, snd, ambience, menuMusic, raceTrack, calmMusic, _dbg as audioDbg, vol, applyVol } from './audio.js';

const { createCar, CARS, PAINTS, OPTIONS, DEFAULT_CFG } = CM; let createPost = null; try { ({ createPost } = await import('./post.js')); } catch { /* без свечения */ }
const Q = new URLSearchParams(location.search), DT = 1 / 120, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), angd = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
const gpu = (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })();
// графика: auto подбирает сама и запоминает для этого экрана; smooth — легче; sharp — всё на максимум, ничего не снижает
const SOFT = /SwiftShader|Basic Render|llvmpipe|softpipe|Software/i.test(gpu) || Q.has('soft'); // браузер рисует без видеокарты
if (SOFT) renderer.shadowMap.enabled = false;
const WEAK = SOFT || touch.on || (/Intel|UHD|Iris|SwiftShader|Basic Render|Mali|Adreno|Radeon\(TM\) (Graphics|Vega)|Radeon Graphics|Vega \d|GeForce (GT |MX|9\d\dM|8\d\dM)/i.test(gpu) && !/Arc\(TM\) [AB]\d/i.test(gpu)), STRONG = !WEAK && /RTX|RX (6[6-9]|7|9)\d|Apple M\d/i.test(gpu), SCR = screen.width + 'x' + screen.height;
let gfx = { mode: 'auto' }; try { gfx = { ...gfx, ...JSON.parse(localStorage.tougeGfx || '{}') }; } catch {} if (gfx.scr !== SCR) gfx = { mode: gfx.mode, scr: SCR }; gfx.k ||= 1; if (touch.on) gfx.done = 0; // телефон греется по ходу игры: подбор не закрываем навсегда
const saveGfx = () => { localStorage.tougeGfx = JSON.stringify(gfx); }, wantQ = () => Q.get('q') || (gfx.mode === 'sharp' ? 'high' : gfx.mode === 'smooth' || WEAK || gfx.low ? 'low' : 'high');
let quality = wantQ(), pr = 1;
const pickPr = () => { if (SOFT && gfx.mode !== 'sharp') return Math.min(1, Math.sqrt(3.6e5 / Math.max(1, innerWidth * innerHeight))); const sharp = gfx.mode === 'sharp', px = sharp && touch.on ? 2.6e6 : sharp || STRONG && gfx.mode === 'auto' ? 8.4e6 : gfx.mode === 'smooth' || WEAK ? 2.1e6 : 3.8e6; return Math.min(devicePixelRatio, sharp ? (touch.on ? 1.7 : 2) : touch.on ? 1.2 : 1.75, Math.sqrt(px / Math.max(1, innerWidth * innerHeight))) * (sharp && !touch.on ? 1 : gfx.k); };
const cam = new THREE.PerspectiveCamera(65, 1, 0.25, 12000); cam.rotation.order = 'YXZ';
function resize() { pr = pickPr(); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); post?.setSize(innerWidth, innerHeight, pr); } addEventListener('resize', resize); let post = null; resize();

// --- сохранения
const store = (k, d) => { try { return { ...d, ...JSON.parse(localStorage[k] || '{}') }; } catch { return { ...d }; } };
const cfg = store('tougeCar', DEFAULT_CFG), prof = store('tougeMe', { name: 'Racer' + (10 + Math.random() * 89 | 0) }), set = store('tougeSet', { track: 'sakura', time: 'sunset', weather: 'clear', bots: 2, level: 2, mode: 'race' });
if (cfg.limiter && cfg.limiter !== 'stock' && !LIMITERS[cfg.limiter]) cfg.limiter = 'stock'; // убранные варианты
for (const k of ['track', 'time', 'weather', 'mode']) if (Q.get(k)) set[k] = Q.get(k); if (Q.has('bots')) set.bots = +Q.get('bots'); set.bots = +set.bots || 0; if (Q.has('level')) set.level = +Q.get('level'); Object.assign(set, cleanSet(set)); if (!localStorage.tougeCar) { const r = (a) => a[Math.random() * a.length | 0].id; cfg.type = r(CARS); cfg.paint = r(PAINTS); }
const save = () => { localStorage.tougeCar = JSON.stringify(cfg); localStorage.tougeMe = JSON.stringify(prof); localStorage.tougeSet = JSON.stringify(set); };
const spec = (c) => CARS.find((x) => x.id === c.type) || CARS[0];

// --- мир
let scene, world, track, fx, items, trackId, worldId, cur = {}, headlight, lamp; const cache = new Map(), isHard = (s) => s.mode === 'hard', wid = (s) => s.track + (isHard(s) ? '!' : '');
// у трассы в памяти один вариант, обычный или усиленный: второй освобождается
function freeWorld(id) { const w = cache.get(id); if (!w) return; cache.delete(id); w.sc.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); } if (o.isInstancedMesh || o.isLight) o.dispose?.(); }); }
post = SOFT ? null : createPost?.(renderer, { quality: gfx.low ? 'low' : quality }) || null; if (SOFT) ui.soft(); post?.setSize(innerWidth, innerHeight, pr);
function loadWorld(s) {
  if (wid(s) !== worldId) {
    trackId = s.track; worldId = wid(s); let w = cache.get(worldId);
    if (!w) {
      const sc = new THREE.Scene(), tr = createTrack(trackId, isHard(s)); w = { sc, tr, wo: createWorld(sc, renderer, tr.view || tr, { time: s.time, weather: s.weather, quality }), fx: new FX(sc), time: s.time, weather: s.weather }; w.fx.near = (o) => o.y - tr.heightNear(o.x, o.z, Math.round((o.s || 0) / 2)) < 1.4;
      w.hl = new THREE.SpotLight(0xfff0cc, 0, 90, 0.5, 0.65, 1.1); w.lp = new THREE.PointLight(0xffc890, 0, 9, 1.4); sc.add(w.hl, w.hl.target, w.lp); w.it = new Items(sc, tr); cache.set(worldId, w);
    }
    ({ sc: scene, tr: track, wo: world, fx, hl: headlight, lp: lamp, it: items } = w); for (const r of racers) if (r.model) scene.add(r.model.group); ui.setMap(track); freeWorld(worldId.endsWith('!') ? worldId.slice(0, -1) : worldId + '!');
  }
  const w = cache.get(worldId); if (s.time !== w.time || s.weather !== w.weather) { world.setMood(s.time, s.weather); w.time = s.time; w.weather = s.weather; } post?.setMood(s.time, s.weather); cur = { ...s };
}
// смена сцены без темноты: старый кадр держится поверх, пока готовится новый
let wipeIn = 0, snapReq = null;
let soft = false; // в меню вид за ним меняется мягким проявлением, без красной полосы
function swap(fn, gentle = false) { if (!world || !last0) { fn(); return; } soft = gentle; snapReq = fn; }
// --- участники
const racers = []; // {key,name,cfg,car|remote,bot,score,model,me,col,...}
let me = null, state = 'menu', goAt = 0, raceT = 0, solo = true, paused = false, finished = false, shown = false, camMode = 0, order = [];
const net = new Net(onNet), P0 = [[12, -2.3], [12, 2.3], [8, -2.3], [8, 2.3]], BOTN = ['Kenji', 'Midori', 'Ryu', 'Hana'];
const WET = { clear: 0, rain: 0.75, storm: 1, fog: 0.2, snow: 0.85 };
function addRacer(o) {
  const c = { score: new Score(), sk: {}, prev: {}, fin: null, eng: new Engine(!!o.me), vis: {}, ...o }; let gh = -1; const gAt = (x, z) => { if (c.me && state === 'garage') return 0; const near = c.car ? c.car.hint : c.o && Number.isFinite(c.o.s) ? Math.round(c.o.s / 2) : gh, h0 = near ?? gh, q = track.project(x, z, h0 < track.n ? h0 : -1), e = Math.abs(q.lat) - q.hw; gh = q.i; gAt.over = e < 3 && q.p.side[q.lat > 0 ? 1 : -1] === 'guard' ? -1 : e; return track.seenAt(x, z, q) + (drag ? rampY(track.drag, q.s, q.lat) : 0); }; gAt.over = 9; c.model = createCar(c.cfg, { groundAt: gAt }); scene.add(c.model.group); c.model.group.rotation.order = 'YXZ';
  if (o.slot !== undefined && !o.remote) { c.car = new (drag ? DragCar : Car)(track, spec(c.cfg).stats); c.car.setSetup(c.cfg); c.car.wet = track.ceil ? 0 : WET[cur.weather] ?? 0; c.car.place(...grid(o.slot)); snapPrev(c); }
  racers.push(c); return c;
}
// место на старте: в драге все в ряд, каждый на своей полосе
const grid = (n) => (drag ? [12, LANES[[1, 2, 0, 3][n]] * track.drag.hw] : P0[n]);
const snapPrev = (r) => { const c = r.car; Object.assign(r.prev, { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch, roll: c.roll }); };
function clearRacers() { tuner?.leave(); for (const r of racers) { r.eng.kill(); if (r.model) r.model.dispose(); if (r.model?.group.parent) r.model.group.removeFromParent(); } racers.length = 0; me = null; }
function botCfg(i) { const R = Math.random, p = (a) => a[R() * a.length | 0].id, c = { ...DEFAULT_CFG, type: CARS[(i + 1 + (R() * 3 | 0)) % CARS.length].id, paint: p(PAINTS), accent: p(PAINTS) }; for (const o of OPTIONS) c[o.key] = p(o.values); return c; }

// где стоит машина в меню: на каждой трассе своё место; yaw — поворот машины к дороге, cam — откуда смотрим
const SPOTS = { sakura: { i: 30, lat: 1, yaw: -0.5, cam: -0.5 }, momiji: { i: 161, lat: 0.6, yaw: 0.75, cam: -0.42 }, yuki: { i: 300, lat: 0.8, yaw: 2.5, cam: -0.5 }, drag: { i: 24, lat: 1, yaw: -0.5, cam: -0.42 }, garage: { i: 24, lat: 0, yaw: -0.5, cam: -0.42 } }; let spot = SPOTS.sakura;
function showroom() { drag = false; if (track.drag) track.drag.now = undefined; cam.up.set(0, 1, 0); clearRacers(); me = addRacer({ key: 'me', me: true, name: prof.name, cfg, slot: 0, col: COL[0] }); const sp = spot = SPOTS[trackId] || SPOTS.sakura, p = track.pts[sp.i], c = me.car; c.place(sp.i, sp.lat); c.yaw = p.th + sp.yaw; for (let i = 0; i < 90; i++) c.step(1 / 120, { steer: 0, thr: 0, brk: 0, hb: true }); c.events.length = 0; c.wheel = 0; c.delta = 0; snapPrev(me); fx.clear(); ui.hud(false); headlight.intensity = 0; }
function begin(s, list, at, film) { swap(() => begin2(s, list, at, film)); }
function begin2(s, list, at, film) {
  ui.close(); clearRacers(); loadWorld(s); fx.clear(); drag = !!track.drag; cam.up.set(0, 1, 0); cam.rotation.order = 'XYZ'; ui.drag(drag && track); dragN = -1;
  for (const r of track.rails) { r.broken = false; r.wear = 0; } if (world.resetRails) world.resetRails(); items.reset(); ui.splat(0); chill = s.mode === 'chill'; hard = isHard(s); ui.hard(hard); calmMusic(chill); items.calm(chill || drag); ui.chill(chill); Object.assign(bt, { t: 0, clean: 0, seen: {}, gate: -1, gates: 0 });
  list.forEach((o, i) => { const r = addRacer({ ...o, slot: i, col: COL[i] }); if (o.me) me = r; if (o.remote) r.remote = new Remote(); if (o.isBot) r.bot = drag ? new DragBot([0.25, 0.5, 0.75, 0.95][s.level] + 0.04 * (i % 3), i * 2.1 + Math.random() * 9) : new Bot(botSkill(s.level, i), i % 2 ? 1.6 : -1.6, i * 2.1, LEVELS[s.level]); }); items.alone = list.length < 2; if (hard) for (const r of racers) if (r.car) r.car.hot = HOT; if (chill) for (const r of racers) if (r.car) { r.car.soft = true; r.car.cap = 20.5; r.car.hurt = () => {}; }
  film = drag && film; goAt = at ?? performance.now() + (chill ? 700 : 4300 + (film ? FILM * 1000 : 0)); intro = !!film && goAt - performance.now() > 5500; ui.intro(intro, track.name, '竜の道'); if (hard) ui.count('Demon Mode<small>鬼</small>', 'vibe oni'); if (chill) { ui.count('Chill Vibe<small>夜のドライブ</small>', 'vibe'); setTimeout(() => { if (chill) ui.count(''); }, 3400); } raceT = 0; lap = 0; sendOff = net.off; finished = shown = paused = false; if (musState) raceTrack(); state = 'race'; camT.init = false; lastCount = 9; ui.hud(true); hintI = 0; if (touch.on) localStorage.tougeGuide = guideN = guideN + 1;
}
// --- заставка перед драгом: FILM секунд до обычного светофора
const FILM = 8; let intro = false; const introT = () => (intro && state === 'race' && raceT < -4.3 ? Math.max(0, raceT + 4.3 + FILM) : -1);
function endIntro(at) { if (!intro) return; swap(() => { if (state !== 'race' || !intro) return; goAt = at || performance.now() + 4300; stopIntro(); }); }
function stopIntro() { intro = false; ui.intro(false); for (const r of racers) if (r.car?.ready) { r.car.ready(); snapPrev(r); r.fb = 0; } camT.init = false; }
function skipIntro() { if (introT() < 0 || paused) return; if (solo) endIntro(); else net.send({ t: 'skip' }); }
function startSolo(again) { net.cancel(); solo = true; const l = [{ key: 'me', me: true, name: prof.name, cfg }]; for (let i = 0; i < (set.mode === 'chill' ? 0 : set.bots); i++) l.push({ key: 'b' + i, isBot: i + 1, name: BOTN[i], cfg: botCfg(i) }); begin(set, l, undefined, again !== true); }
function toMenu() { solo = true; chill = false; swap(() => { state = 'menu'; loadWorld(set); showroom(); menuMain(); }); }
const setActs = (done, s = set) => ({ level: (v) => done({ level: +v }), track: (v) => done(v === 'drag' && s.mode === 'chill' ? { track: v, mode: 'race' } : { track: v }), time: (v) => done({ time: v }), weather: (v) => done({ weather: v }), bots: (v) => done({ bots: +v }), mode: (v) => done(v === 'chill' ? { mode: v, time: 'night', weather: 'clear', ...(s.track === 'drag' ? { track: 'sakura' } : {}) } : { mode: v }) });
const sameView = (s) => wid(s) === worldId && s.time === cur.time && s.weather === cur.weather;
function applySet(ch) { Object.assign(set, ch); save(); if (sameView(set) && !snapReq) { cur = { ...set }; return; } swap(() => { const nt = wid(set) !== worldId; loadWorld(set); if (nt) showroom(); }, true); }
let codeIn = '';
function menuMain() {
  ui.main({ name: prof.name, set, code: codeIn }, { ...ui.volActs, gfx: setGfx, names: () => setNames(), name: (v) => { v = v.trim(); if (v) { prof.name = v; save(); } }, code: (v) => { codeIn = v; }, solo: () => startSolo(), host: () => joinRoom(''), join: () => (codeIn.trim().length === 6 ? joinRoom(codeIn.trim().toUpperCase()) : ui.toast('Type the 6 letter code')), garage: () => garage(menuMain), ...setActs((c) => { applySet(c); ui.repick(set); }) });
}
const LIM = [{ id: 'stock', name: 'Factory', hint: 'its own for every car', pic: 'pop:?' }, { id: 'street', name: 'Even', hint: 'pop, pop, pop', pic: 'pop:55555555' }, { id: 'antilag', name: 'Bangs', hint: 'loud and random', pic: 'pop:93070948' }, { id: 'crackle', name: 'Crackle', hint: 'quiet, like a campfire', pic: 'pop:23123213' }, { id: 'rally', name: 'Jumper', hint: 'rare, the car hops', pic: 'pop:90009000' }, { id: 'rotary', name: 'Sewing machine', hint: 'thin and fast', pic: 'pop:4647464746474647' }, { id: 'v8', name: 'Thunder', hint: 'deep and heavy', pic: 'pop:808080' }];
const VOICES = [{ id: 'mix', name: 'All three', hint: 'a new voice each time', pic: 'kan:皆' }, { id: 'sam', name: 'Samurai', hint: 'old warrior, deep', pic: 'kan:侍' }, { id: 'ryu', name: 'Ryu', hint: 'young street racer', pic: 'kan:竜' }, { id: 'kano', name: 'Kano', hint: 'cute anime girl', pic: 'kan:花' }];
// подсказки — простыми словами, рядом полоски: чего становится больше
const SETUP = [
  { key: 'handling', label: 'Steering', tip: 'How quickly the car turns sideways', values: [{ id: 'calm', name: 'Lazy', hint: 'good for the first drives', pic: 'bar:Turns 1,Easy 3' }, { id: 'normal', name: 'Normal', hint: 'good for everyone', pic: 'bar:Turns 2,Easy 2' }, { id: 'wild', name: 'Sharp', hint: 'for brave drivers', pic: 'bar:Turns 3,Easy 1' }] },
  { key: 'tyres', label: 'Tyres', tip: 'Go faster or slide more', values: [{ id: 'grip', name: 'Sticky', hint: 'fast, slides less', pic: 'bar:Speed 3,Slide 1' }, { id: 'street', name: 'Normal', hint: 'a bit of both', pic: 'bar:Speed 2,Slide 2' }, { id: 'slide', name: 'Slippery', hint: 'big slides, slower', pic: 'bar:Speed 1,Slide 3' }] },
  { key: 'hbrake', label: 'Handbrake power', tip: 'How much speed you lose when you press Space', values: [{ id: 'soft', name: 'Soft', hint: 'you keep your speed', pic: 'bar:Braking 1' }, { id: 'normal', name: 'Normal', hint: 'in the middle', pic: 'bar:Braking 2' }, { id: 'hard', name: 'Strong', hint: 'you slow down a lot', pic: 'bar:Braking 3' }] },
  { key: 'gearbox', label: 'Gears', tip: 'Quick start or high top speed', values: [{ id: 'torque', name: 'Quick start', hint: 'for roads with many turns', pic: 'bar:Start 3,Top speed 1' }, { id: 'mid', name: 'Normal', hint: 'for any road', pic: 'bar:Start 2,Top speed 2' }, { id: 'top', name: 'Top speed', hint: 'for long straights', pic: 'bar:Start 1,Top speed 3' }] },
  { key: 'limiter', label: 'Exhaust bangs', tip: 'Hold Shift while driving: fire, bangs and extra drift points. Tap to listen', values: LIM },
  { key: 'voice', label: 'Battle cry', tip: 'Who shouts when you use a bonus. Tap to listen', values: VOICES }];
let gBang = 0, tab = 'cars'; const orb = { yaw: 2.5, pitch: 0.2, dist: 6.6, vy: 0, auto: true, drag: false, spot: 'out', k: 0, iy: 0, ip: 0.3, id: 0.75, lk: 0 };
// мастерская строится один раз, при первом входе
let tuner = null; function shop() { tuner ||= createTuner(shared('noise' + (quality === 'low'), () => makeNoiseTex(quality === 'low' ? 256 : 512)), quality === 'low', touch.on); return tuner; }
// камера сама поворачивается к той детали, которую меняешь
let demoN = 0;
function demo(id) { const L = { street: [7, 110], antilag: [7, 190], crackle: [6, 200], rally: [5, 250], rotary: [9, 125], v8: [7, 143] }, x = limiterOf({ limiter: id, type: cfg.type }), n = ++demoN; for (let i = 0, t = 0; i < L[x][0]; i++, t += L[x][1] * (1 + (Math.random() - 0.5) * LIMITERS[x][1])) setTimeout(() => { if (state !== 'garage' || n !== demoN) return; snd.bang(x, 1, Math.random()); gBang = performance.now(); me.car.hopV += 0.7; }, t); }
// подробный салон и картинки меню грузятся только для гаража
let CBN = null, thumbs = null;
function garage(back) { import('./car/cabin.js').then((m) => { CBN = m; }).catch(() => {}).then(() => swap(() => { if (state !== 'menu') return; shop().enter(me.model); if (CBN) { me.model.cabin(CBN); thumbs ||= createThumbs(renderer, createCar, CBN); } orb.spot = 'out'; orb.k = 0; if (tab === 'cabin') look3('in'); post?.setMood('night', 'clear'); garage2(back); if (!localStorage.tougeSetup) ui.setupTip(() => { tab = 'setup'; garage2(back); }); })); }
// откуда смотрим: снаружи, из салона, на ручник
function look3(s) { if (!me.model.view) s = 'out'; if (s === orb.spot) return; orb.spot = s; orb.vy = 0; orb.turn = s === 'in'; if (s === 'in') Object.assign(orb, { iy: 0.05, ip: 0.46, id: 0.72 }); if (s === 'lever') Object.assign(orb, { iy: 0.22, ip: 0.3, id: 0.46 }); }
function zoom3(f) { if (orb.spot === 'out') orb.dist = clamp(orb.dist * f, 3.4, 8.6); else orb.id = clamp(orb.id * f, orb.spot === 'lever' ? 0.24 : 0.3, 1.5); }
function outGarage() { ui.setupTip(null); me?.model.cabin(null); cam.near = 0.25; cam.far = 12000; cam.updateProjectionMatrix(); tuner?.leave(); if (me) scene.add(me.model.group); post?.setMood(cur.time, cur.weather); }
function garage2(back) {
  state = 'garage'; orb.auto = !orb.held; orb.vy = 0; const draw = () => { ui.garage({ cfg, tab, setup: SETUP, cars: CARS, car: spec(cfg), paints: PAINTS, options: OPTIONS, spot: orb.spot, inside: !!me.model.view }, { tab: (v) => { tab = v; if (v === 'setup') localStorage.tougeSetup = '1'; look3(v === 'cabin' ? 'in' : 'out'); draw(); }, spot: (v) => { look3(v); draw(); }, zoom: (v) => zoom3(+v), pick: (v) => { cfg.type = v; re(); if ((cfg.limiter || 'stock') === 'stock') demo('stock'); }, opt: (v) => { const [k, x] = v.split(':'); cfg[k] = x; if (k === 'limiter') demo(x); if (k === 'voice') shout(me, 'nitro', 1); if (k === 'lever') look3('lever'); else if (k === 'cabin') look3('in'); else if (orb.spot !== 'out') look3('out'); re(); }, back: () => { net.send({ t: 'me', name: prof.name, cfg }); swap(() => { if (state !== 'garage') return; state = 'menu'; outGarage(); back(); }); } }); thumbs?.fill(document.getElementById('menu'), cfg); }, re = () => { save(); me.model.setConfig(cfg); draw(); }; draw();
}
// два пальца в гараже — ближе и дальше
const pts = new Map(); let pinch = 0; addEventListener('pointerdown', (e) => { if (state === 'garage' && !e.target.closest('.card')) pts.set(e.pointerId, [e.clientX, e.clientY]); });
addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom3(pinch / d); pinch = d; orb.drag = false; } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { pts.delete(e.pointerId); pinch = 0; });
addEventListener('pointerdown', (e) => { if (state === 'garage' && !e.target.closest('button,.card,input')) { orb.drag = orb.held = true; orb.auto = false; orb.vy = 0; } });
addEventListener('pointermove', (e) => { if (!orb.drag) return; orb.vy = -e.movementX * 0.0075; if (orb.spot === 'out') { orb.yaw += orb.vy; orb.pitch = clamp(orb.pitch + e.movementY * 0.005, 0.03, 1.1); } else { orb.turn = false; orb.iy += orb.vy; orb.ip = clamp(orb.ip + e.movementY * 0.005, -0.5, 1.2); } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { orb.drag = false; });
addEventListener('wheel', (e) => { if (state === 'garage' && !e.target.closest('.card')) zoom3(1 + Math.sign(e.deltaY) * 0.09); }, { passive: true });
// --- сеть
async function joinRoom(code, old) {
  wk = ''; ui.toast(code ? 'Connecting…' : 'Opening a room…', 15000);
  try { await net.open(code, { name: prof.name, cfg, set: old?.set || set }, old); ui.toast('', 1); } catch (e) { if (e.why === 'stop') return; ui.toast({ room: 'The host is not in the game. Ask them to open the game tab, then try the link again', route: 'Room found, but your networks block a direct link. Try phone internet or another Wi-Fi, no VPN' }[e.why] || 'Cannot reach the connection server. Check the internet or turn VPN off', 14000); if (state === 'menu') menuMain(); }
}
// на телефоне — родное окно «поделиться»: игра остаётся на экране, вкладка не засыпает
const copyCode = () => copy1(net.room.code);
const copy1 = (u) => { (navigator.clipboard?.writeText(u) || Promise.reject()).then(() => ui.toast('Code copied'), () => ui.toast('Your code: ' + u, 6000)); };
let nameT = 0, seen = null, wk = '';
const rename = (v) => { v = v.trim(); if (!v) return; prof.name = v; save(); clearTimeout(nameT); nameT = setTimeout(() => net.room && net.send({ t: 'me', name: prof.name, cfg }), 500); };
// кто вошёл и вышел: звук, надпись, а если вкладка не на экране — ещё и заголовок вкладки
const TITLE = document.title; addEventListener('visibilitychange', () => { if (!document.hidden) document.title = TITLE; });
function whoCame(m) {
  const now = new Map(m.players.map((p) => [p.id, p.name])), old = seen?.code === m.code ? seen.ids : null; seen = { code: m.code, ids: now }; if (!old) return;
  for (const [id, n] of now) if (!old.has(id) && id !== net.id) { snd.join(); ui.toast(`${n} joined`, 2600); if (document.hidden) document.title = `● ${n} joined`; }
  if (state !== 'race') for (const [id, n] of old) if (!now.has(id)) { snd.left(); ui.toast(`${n} left`, 2200); }
}
function lobby() {
  const r = net.room; if (!r) return menuMain(); state = 'menu';
  ui.lobby(r, net.id, { ...ui.volActs, gfx: setGfx, names: () => setNames(), name: rename, copy: copyCode, start: () => net.send({ t: 'start' }), ride: () => net.send({ t: 'ride' }), garage: () => garage(lobby), exit: () => { net.leave(); toMenu(); }, ...setActs((c) => net.send({ t: 'set', set: { ...r.set, ...c } }), r.set) }, prof.name, (c) => CARS.find((x) => x.id === c?.type)?.name || '');
}
// меню графики; подробность мира меняется только с новой загрузкой, в комнате не перезагружаемся, чтобы не выкинуть игрока
function setGfx(mode) { gfx = { mode, scr: SCR, k: 1 }; saveGfx(); bench.bad = 0; bench.trial = null; bench.t = -1.5; bench.n = 0; const q = wantQ(); post?.setQuality(q); resize(); ui.gfxSync(gfx.mode); if (q !== quality && state === 'menu' && !net.room) { ui.toast('Loading…', 3000); setTimeout(() => location.reload(), 250); } }
const gfxInfo = () => `${SOFT ? 'No graphics card in use! Turn on graphics acceleration in the browser settings. ' : ''}${gpu.replace(/^ANGLE \([^,]*, */, '').replace(/ \(0x.*| Direct3D.*|, *D3D.*/g, '').slice(0, 60)} · ${renderer.domElement.width}×${renderer.domElement.height} · ${Math.round(bench.f || fps)} fps`;
// друзьям в комнате видно, где игрок: в комнате, в гараже, в гонке, смотрит итоги
setInterval(() => { if (!net.room) return; const w = state === 'garage' ? 'garage' : state === 'race' ? (finished ? 'results' : 'race') : 'room', p = net.room.players.find((x) => x.id === net.id); if (p && p.where !== w) net.send({ t: 'where', w }); }, 400);
setInterval(() => { ui.gfxInfo(gfxInfo); ui.trk(); }, 500);
// подбор на ходу: снизили что-то — смотрим, стало ли быстрее; не помогло (монитор 30 Гц, слабый процессор) — возвращаем чёткость
const bench = { t: -4, n: 0, f: 0, bad: 0, trial: null, st: '' };
function tune(raw) {
  if (document.hidden || raw > 0.4) { bench.t = -1; bench.n = 0; return; } if (bench.st !== state) { bench.st = state; bench.t = -1.5; bench.n = 0; bench.trial = null; }
  bench.t += raw; if (bench.t <= 0) return; bench.n++; if (bench.t < 2.5) return; const f = bench.f = bench.n / bench.t; bench.t = 0; bench.n = 0; if (gfx.mode === 'sharp' && !touch.on || Q.has('q')) return;
  const T = bench.trial; if (T) { bench.trial = null; if (f < T.f * 1.08) { gfx.k = T.k; if (T.fx) { gfx.low = false; post?.setQuality('high'); } resize(); bench.bad++; if (bench.bad > 1) gfx.done = 1; } saveGfx(); bench.t = -0.6; return; }
  if (f > 50 || bench.bad > 1 || gfx.done) return; const fx = post && !post.low, h = pr * innerHeight, t = { f, k: gfx.k, fx: false };
  if (fx && (h <= 1200 || bench.bad)) { t.fx = true; gfx.low = true; post.setQuality('low'); } else if (h > 760) { gfx.k *= Math.max(0.8, 740 / h); resize(); } else return; bench.trial = t; bench.t = -0.8;
}
function lobbyWorld() { swap(() => { const r = net.room; if (!r) return; const nt = wid(r.set) !== worldId; loadWorld(r.set); if (nt || racers.length !== 1) showroom(); }, true); }
let lastGo = 0;
// прогулка с друзьями: кто вошёл — появляется на дороге, кто вышел — исчезает
function riders(m) {
  for (let i = racers.length - 1; i >= 0; i--) { const r = racers[i]; if (r.remote && !m.players.some((p) => p.id + ':0' === r.key && p.ride)) { ui.toast(`${r.name} left the ride`, 2200); r.eng.kill(); r.model.dispose(); r.model.group.removeFromParent(); racers.splice(i, 1); } }
  m.players.forEach((p, i) => { if (!p.ride || p.id === net.id || racers.some((r) => r.key === p.id + ':0')) return; const r = addRacer({ key: p.id + ':0', remote: true, name: p.name, cfg: p.cfg, slot: i, col: COL[i] }); r.remote = new Remote(); snd.join(); ui.toast(`${p.name} is riding with you`, 2600); });
}
function onNet(m) {
  if (m.t === 'try') return ui.toast(`Connecting… attempt ${m.n}`, 20000);
  if (m.t === 'wait') return ui.toast('The host is away from the game. Waiting for them, you will join by yourself…', 20000);
  if (m.t === 'err') { ui.toast(m.m); if (!net.room) return; net.leave(); return toMenu(); }
  if (m.t === 'cut') return ui.toast('Connection lost. Getting you back into the room…', 40000);
  if (m.t === 'back') return ui.toast('Connected again', 2000);
  if (m.t === 'lost') { ui.toast('The host closed the room or the connection was lost', 5000); if (!solo || state !== 'race') toMenu(); return; }
  if (m.t === 'room') { solo = false; whoCame(m); if (state === 'race' && chill) return riders(m); if (state === 'race') { for (const p of m.players) { const r = racers.find((x) => x.key === p.id + ':0'); if (r && !r.me) { if (p.res) r.fin = p.res; if (p.away !== !!r.away) { r.away = p.away; ui.toast(p.away ? `${p.name} lost connection, waiting` : `${p.name} is back`, 3000); } } } if (shown) results(); } else if (state === 'menu') { const k = m.code + JSON.stringify(m.set); if (k !== wk) { wk = k; lobbyWorld(); } lobby(); } return; }
  if (m.t === 'go') {
    if (!net.room || (m.n || m.at) === lastGo) return; lastGo = m.n || m.at; /* старт общий для всех, даже если ещё открыты итоги прошлой гонки */ const pl = net.room.players, l = m.order.map((id) => pl.find((p) => p.id === id)).filter(Boolean).map((p) => (p.id === net.id ? { key: p.id + ':0', me: true, name: p.name, cfg } : { key: p.id + ':0', remote: true, name: p.name, cfg: p.cfg })), host = net.room.host;
    for (let i = 0; l.length < 4 && i < (m.set.mode === 'chill' ? 0 : m.set.bots); i++) l.push(host === net.id ? { key: `${host}:${i + 1}`, isBot: i + 1, name: BOTN[i], cfg: { ...botCfg(i), type: CARS[i % CARS.length].id } } : { key: `${host}:${i + 1}`, remote: true, isBotR: true, name: BOTN[i], cfg: { ...DEFAULT_CFG, type: CARS[i % CARS.length].id, paint: PAINTS[(i * 5 + 3) % PAINTS.length].id } });
    solo = false; begin(m.set, l, m.at - net.off, m.film); return;
  }
  if (m.t === 'skip') { if (state !== 'race' || !intro) return; if (m.at) endIntro(m.at - net.off); else ui.skips(m.n, m.of); return; }
  if (m.t === 's') { const r = racers.find((x) => x.key === m.id + ':' + m.d[0]); if (r?.remote) r.remote.push(m.d); return; }
  if (m.t === 'ev') { if (m.k === 'pick') { items.off[m.a] = 9; return; } if (m.k === 'item') { const from = racers.find((x) => x.key === `${m.id}:${m.a / 10 | 0}`); if (!from) return; const kd = KIND[m.a % 10]; if (from.o) shout(from, kd); if (kd === 'sushi') { if (from.o) items.roll(from, m.b, m.c); } else if (kd === 'sticks') { if (from.o) items.stick(m.b, m.c, from); } else if (kd === 'noodle' && m.b < 0) { if (from.o) items.lob(from, -m.b - 1, m.c); } else if (kd === 'noodle') { const to = racers.find((x) => x.key === `${m.b / 10 | 0}:${m.b % 10}`); if (to?.o && from.o) { items.throw(from, to, kd); if (to.me) ui.toast(`${from.name} threw noodles!`, 1400); } } else items.spill(m.b, m.c, from); return; } if (m.k === 'rail' && track.rails[m.a]) { track.rails[m.a].broken = true; world.breakRail(m.a, m.b, m.c); } if (m.k === 'bfin') { const r = racers.find((x) => x.key === m.id + ':' + m.a); if (r) { r.fin = { time: m.b, score: Math.floor(m.c / 1000), clean: m.c % 1000, falls: 0, best: 0 }; if (shown) results(); } } return; }
  if (m.t === 'left' && state === 'race') { for (let i = racers.length - 1; i >= 0; i--) { const r = racers[i]; if (r.remote && r.key.startsWith(m.id + ':')) { ui.toast(`${r.name} left`); r.eng.kill(); r.model.dispose(); r.model.group.removeFromParent(); racers.splice(i, 1); } } if (shown) results(); }
}
// --- итоги
// победа: главное — очки за занос; место на финише и целая машина дают немного сверху
const PLACE = [1500, 1000, 500, 0], placeOf = (r) => (r.fin.dnf ? 9 : racers.filter((q) => q !== r && q.fin && !q.fin.dnf && q.fin.time < r.fin.time).length), placePts = (r) => (racers.length < 2 ? 0 : PLACE[placeOf(r)] || 0);
const sumOf = (r) => drag ? 1e5 - r.fin.time : r.fin.score + placePts(r) + (r.fin.clean || 0);
function finish(r, dnf) {
  if (r.fin) return; r.score.flush(); const s = r.score, c = r.car; r.fin = { time: raceT, score: s.total, clean: dnf ? 0 : Math.round((1 - c.dmgTotal) * 500), best: s.best, falls: c.falls, dnf }; if (drag) { r.fin.score = c.perfect; r.fin.clean = Math.min(799, Math.round(c.vmax * 3.6)); } /* в драге: идеальные передачи и наибольшая скорость */
  if (r.me) { finished = true; r.bot = drag ? new DragBot(0.5, 3) : new Bot(0.4, 0, 3); if (!dnf) { ui.pop('GOAL!', 'ゴール'); snd.bank(4); } if (!solo) net.send({ t: 'fin', ...r.fin }); setTimeout(() => { if (state === 'race' && finished && racers.includes(r)) { shown = true; results(); } }, dnf ? 0 : 2200); }
  else { if (!solo) net.send({ t: 'ev', k: 'bfin', a: r.isBot, b: r.fin.time, c: r.fin.score * 1000 + r.fin.clean }); if (shown) results(); }
}
function results() {
  const l = racers.map((r) => ({ me: r.me, name: r.name, col: r.col, wait: !r.fin, ...(r.fin || {}), place: r.fin ? placePts(r) : 0, sum: r.fin && !r.fin.dnf ? sumOf(r) : -1 })).sort((a, b) => b.sum - a.sum || a.wait - b.wait), i = l.findIndex((x) => x.me);
  ui.hud(false); ui.results(l, { solo, drag, title: me.fin?.dnf ? 'Did not finish' : l.length > 1 ? (l.some((x) => x.wait) ? 'Finished! Waiting for the rest' : i === 0 ? 'You win!' : `Place ${i + 1}`) : drag ? 'Run finished' : 'Downhill clear' }, { again: () => startSolo(true), exit: () => { if (solo) toMenu(); else backToRoom(); } });
}
function backToRoom() { chill = false; if (!net.room) return toMenu(); swap(() => { state = 'menu'; clearRacers(); loadWorld(net.room.set); showroom(); lobby(); }); }
let askR = 0; // стоя на дороге, R сначала переспрашивает; вылетел — возвращает сразу
function backToRoad() { if (!canRoad()) return; const c = me.car, t = performance.now(); if (c.grounded && !c.tumble && Math.abs(c.pr.lat) < c.pr.hw + 1.2 && t > askR) { askR = t + 3000; return ui.toast(padOn ? 'You are on the road. Press again to turn the car straight' : 'You are on the road. Press R again to turn the car straight', 3000); } askR = 0; c.respawn(); }
const canRoad = () => state === 'race' && !drag && raceT > 0 && !finished && !paused && !(me.car.tumble && cine.t < CUT);
function pause() { if (state !== 'race' || shown) return; paused = !paused; for (const k of 'lrbhvm') touch[k] = 0; if (!paused) return ui.close(); ui.pause(solo, chill, drag, { ...ui.volActs, gfx: setGfx, names: () => setNames(), resume: () => { paused = false; ui.close(); }, road: () => { paused = false; ui.close(); if (canRoad()) me.car.respawn(); }, again: () => startSolo(true), exit: () => { paused = false; ui.close(); if (finished) return; if (chill && !solo) { net.send({ t: 'fin', time: raceT, score: me.score.total, dnf: true }); return backToRoom(); } if (solo) toMenu(); else { finish(me, true); } } }); }

// --- ввод
const K = {}, G = { steer: 0, thr: 0, brk: 0, hb: false, rev: false }; let padPrev = 0, padOn = false; const thumb = new Thumb();
addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; if (/^(Arrow|Space)/.test(e.code) && state === 'race') e.preventDefault(); if (e.repeat) return; K[e.code] = 1; initAudio(); if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code === 'KeyC') camMode = (camMode + 1) % 3; if ((e.code === 'KeyF' || e.code === 'KeyQ' || e.code === 'Enter') && state === 'race' && !paused && !finished) useItem(me); if (/^(Space|Enter)$/.test(e.code)) skipIntro(); if (drag && /^(Space|Shift|KeyE)/.test(e.code)) shiftUp(); if (e.code === 'KeyM') { vol.mute = !vol.mute; applyVol(); ui.toast(vol.mute ? 'Sound off' : 'Sound on', 1200); } if (e.code === 'KeyN') setNames(); if (e.code === 'KeyR') backToRoad(); });
addEventListener('keyup', (e) => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; }); for (const t of ['pointerdown', 'pointerup', 'click']) addEventListener(t, () => initAudio());
// телефон: касание поднимает перевёрнутую машину, игра на весь экран боком, экран не гаснет
if (touch.on) {
  addEventListener('pointerdown', (e) => { if (state === 'race' && !e.target.closest('button') && me?.car?.tumble && canRoad()) me.car.respawn(); });
  const awake = () => navigator.wakeLock?.request('screen').catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });
  addEventListener('click', (e) => { if (!e.target.closest('[data-a=solo],[data-a=host],[data-a=join],[data-a=start],[data-a=again]')) return; awake(); const d = document.documentElement; if (!document.fullscreenElement) d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }, true);
}
function input() {
  G.steer = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0); G.thr = K.ArrowUp || K.KeyW ? 1 : 0; G.brk = K.ArrowDown || K.KeyS ? 1 : 0; G.hb = !!K.Space; G.rev = !!(K.ShiftLeft || K.ShiftRight || K.KeyE || touch.v);
  if (touch.on) { G.steer += touch.r - touch.l; G.brk = Math.max(G.brk, touch.b); G.hb ||= !!touch.h; if (!G.brk) G.thr = 1; } // дальше решает Thumb
  if (drag && touch.on) { const h = touch.h || touch.v; if (h && !G.h0) shiftUp(); G.h0 = h; if (raceT <= 0) G.thr = h ? 1 : 0; }
  if (touch.p) { touch.p = 0; pause(); }
  if (touch.i) { touch.i = 0; if (state === 'race' && !paused && !finished) useItem(me); }
  const p = navigator.getGamepads?.()[0]; if (p && p.buttons.some((b) => b.pressed)) padOn = true; if (p) { const x = p.axes[0] || 0; if (Math.abs(x) > 0.12) G.steer = Math.sign(x) * ((Math.abs(x) - 0.12) / 0.88) ** 1.3; G.thr = Math.max(G.thr, p.buttons[7]?.value || 0); G.brk = Math.max(G.brk, p.buttons[6]?.value || 0); G.hb ||= !!(p.buttons[0]?.pressed || p.buttons[5]?.pressed); G.rev ||= !!(p.buttons[2]?.pressed ); const b = (p.buttons[3]?.pressed ? 1 : 0) | (p.buttons[9]?.pressed ? 2 : 0) | (p.buttons[1]?.pressed ? 4 : 0) | (p.buttons[4]?.pressed ? 8 : 0) | (p.buttons[0]?.pressed || p.buttons[5]?.pressed ? 16 : 0), n = b & ~padPrev; padPrev = b; if (n & 1) camMode = (camMode + 1) % 3; if (n & 16) { skipIntro(); shiftUp(); } if (n & 2) pause(); if (n & 8 && state === 'race' && !paused && !finished) useItem(me); if (n & 4) backToRoad(); G.back = !!p.buttons[11]?.pressed; } else G.back = false; if (touch.m) G.back = true;
  return G;
}
// --- бонусы
const GIFT = 5000, rollItem = (r) => { const alone = racers.length < 2, pos = racers.filter((q) => q !== r && q.o && q.o.s > r.o.s).length, x = Math.random(); if (alone) return 'nitro'; if (!pos) return x < 0.32 ? 'sticks' : x < 0.58 ? 'broth' : x < 0.8 ? 'sushi' : x < 0.9 ? 'noodle' : 'nitro'; return x < 0.36 ? 'noodle' : x < 0.62 ? 'sushi' : x < 0.88 ? 'nitro' : x < 0.95 ? 'sticks' : 'broth'; };
// выкрик при броске: надпись у своей машины, голос слышно и от соперников рядом
const YELL = { noodle: [['食らえ！', 'KURAE!', 'Eat this!'], ['受け取れ！', 'UKETORE!', 'Take it!']], sushi: [['お待ちどう！', 'OMACHIDOU!', 'Order up!'], ['これでも食え！', 'KORE DEMO KUE!', 'Chew on this!']], sticks: [['覚悟しろ！', 'KAKUGO SHIRO!', 'Brace yourself!'], ['ざまあみろ！', 'ZAMAA MIRO!', 'Serves you right!']], broth: [['どけどけ！', 'DOKE DOKE!', 'Out of my way!'], ['滑っちまえ！', 'SUBECCHIMAE!', 'Slip on it!']], nitro: [['行くぜ！', 'IKUZE!', 'Here we go!'], ['ぶっちぎるぜ！', 'BUCCHIGIRUZE!', 'I am gone!']] };
function shout(r, k, test) { const n = Math.random() * YELL[k].length | 0, V = VOICES.slice(1), v = V.find((x) => x.id === r.cfg?.voice) || V[Math.random() * 3 | 0]; if (r.me && !test) ui.shout(...YELL[k][n]); snd.yell(`${v.id}_${k}${n + 1}`, r.me ? 1 : near01(r) * 0.8); }
function useItem(r) {
  if (drag) { if (raceT > 0 && !r.fin) r.car.nosReq = 1; return; }
  const k = r.item, c = r.car; if (!k || !c || raceT < 0 || c.tumble || r.fin) return; const send = (a, b = 0, z = 0) => { if (!solo) net.send({ t: 'ev', k: 'item', a: KIND.indexOf(a) + 10 * (r.isBot || 0), b, c: z }); };
  if (k === 'sushi') { const to = items.target(r, racers), [s, l] = to ? items.aimRoll(to) : items.ahead(r); items.roll(r, s, l); if (!to) items.rolls[items.rolls.length - 1].free = true; if (r.me) snd.toss(); send(k, s, l); }
  if (k === 'noodle') { const to = items.aimAt(r, racers); if (r.me) snd.toss(); if (!to) { const [s, l] = items.ahead(r, true); items.lob(r, s, l); send(k, -s - 1, l); } else items.throw(r, to, k); if (to && !solo) { const [id, b] = to.key.split(':'); send(k, +id * 10 + +b); } }
  if (k === 'nitro') { c.boost = 2.3; if (r.me) { snd.nitro(); shake = Math.min(0.6, shake + 0.35); } }
  if (k === 'broth') { const x = c.x - Math.sin(c.yaw) * 3.4, z = c.z + Math.cos(c.yaw) * 3.4; items.spill(x, z, r); if (r.me) snd.toss(); send(k, x, z); }
  if (k === 'sticks') { const x = c.x - Math.sin(c.yaw) * 5, z = c.z + Math.cos(c.yaw) * 5; items.stick(x, z, r); if (r.me) snd.toss(); send(k, x, z); }
  if (r.o) shout(r, k); r.item = null; if (r.me) ui.item2(null);
}
const near01 = (r) => { if (!r.o || !me.o) return 0; const d = Math.hypot(r.o.x - me.o.x, r.o.z - me.o.z); return Math.max(0, 1 - d / 55) ** 2; };
const itemCb = {
  pick(r, i) { r.item = items.kindOf(i); r.itemT = 2 + Math.random() * 5; if (!solo) net.send({ t: 'ev', k: 'pick', a: i }); if (r.me) { snd.pick(); ui.item2(r.item, ITEMS[r.item]); } },
  knock(r, big, v) { if (!r.car) return; const c = r.car, k = big === 1 ? 0.84 : big === 2 ? 1 : 0.985; c.vx *= k; c.vz *= k; if (big) { c.events.push({ k: 'hit', v: Math.min(8, 3.5 + v * 0.12) }); c.hitT = 1; } if (r.me && !big) { snd.cone(); shake = Math.min(0.6, shake + 0.12); } },
  splat(to, from) { if (!to.o) return; const g = to.me ? 1 : near01(to) * 0.7; snd.splat(g); fx.sparks(to.o.x, to.o.y + 1.2, to.o.z, to.o.vx, to.o.vz, 10); if (to.me) { if (!finished) { ui.splat(1); ui.pop('SPLAT!', 'ベチャッ', 'bad'); } to.car.slick = 0.35; } else if (to.car) to.car.slick = 0.9; if (from?.me) ui.pop('DIRECT HIT!', '命中'); },
  stab(to, from) { if (!to.o) return; const g = to.me ? 1 : near01(to); if (g > 0.05) snd.stab(); fx.sparks(to.o.x, to.o.y + 0.4, to.o.z, to.o.vx, to.o.vz, 16); if (to.car && !to.car.tumble) { to.car.flat = 4; to.car.spinT = 0.95; to.car.spinD = Math.random() < 0.5 ? 1 : -1; to.car.vx *= 0.6; to.car.vz *= 0.6; to.car.hurt('f', 0.07); } if (to.me && !finished) { shake = Math.min(1, shake + 0.5); ui.pop('FLAT TIRES!', 'パンク', 'bad'); } if (from?.me) ui.pop('DIRECT HIT!', '命中'); },
  thunk(p) { const d = Math.hypot(p.x - me.o.x, p.z - me.o.z), g = Math.max(0, 1 - d / 60) ** 2; if (g > 0.02) snd.thunk(g); if (d < 12) shake = Math.min(0.7, shake + 0.35); for (let i = 0; i < 14; i++) fx.smoke.add(p.x + (Math.random() - 0.5) * 3.6, p.y + 0.2, p.z + (Math.random() - 0.5) * 3.6, (Math.random() - 0.5) * 5, 1 + Math.random() * 2, (Math.random() - 0.5) * 5, 0.8, 0.5, 1.6, 0.6, fx.tint[0], fx.tint[1], fx.tint[2]); fx.sparks(p.x, p.y + 0.2, p.z, 0, 0, 14); },
  nori(r) { const c = r.car; if (c.sticky <= 0.05 && r.me) { snd.nori(); ui.pop('STICKY NORI!', 'ベタベタ', 'bad'); } c.sticky = 0.8; c.slick = Math.max(c.slick, 0.25); },
  plop(x, y, z) { const d = Math.hypot(x - me.o.x, z - me.o.z), g = Math.max(0, 1 - d / 70) ** 2 * 0.6; if (g > 0.02) snd.splat(g); fx.sparks(x, y + 0.2, z, 0, 0, 8); },
  slip(r) { r.car.slick = 0.9; if (r.me) { snd.splat(0.6); ui.pop('SLIPPERY!', 'つるっ', 'bad'); } },
};
// --- шаг
let musState = null; const IDLE = { steer: 0, thr: 0, brk: 0, hb: true }; let acc = 0, sendT = 0, lastCount = 9, hudT = 0, shake = 0, wrongT = 0;
// кого прижимать: ближайший живой игрок, для бота-соперника раз в несколько шагов
function foe(r) { const b = r.bot; if (b.foeN-- > 0) return; b.foeN = 6; b.foe = null; const c = r.car; for (const q of racers) { if (q === r || q.isBot || q.isBotR || q.fin) continue; const o = q.car || q.remote?.s; if (!o || o.x === undefined || o.tumble) continue; const p = track.project(o.x, o.z, c.pr.i), ds = p.s - c.pr.s; if (Math.hypot(o.x - c.x, o.z - c.z) < 30 && Math.abs(ds) < 25 && (!b.foe || Math.abs(ds) < Math.abs(b.foe.ds))) b.foe = { ds, lat: p.lat }; } }
// --- драг: своя езда по полосам, см. drag.js
const shiftUp = () => { if (drag && state === 'race' && raceT > 0 && !paused && !finished) me.car.shift(); };
const SAY = { perfect: ['PERFECT SHIFT!', '完璧'], good: ['Good shift', 'よし'], early: ['Too early', '早い'], late: ['Too late', '遅い'] }, LSAY = { perfect: ['PERFECT START!', '完璧な発進'], spin: ['WHEELSPIN', '空転'], slow: ['Slow start', '出遅れ'] };
function stepDrag(r) {
  const c = r.car; snapPrev(r); c.clock = raceT; let inp; const hold = raceT <= 0;
  if (r.bot) { r.bot.others = racers.filter((q) => q !== r && q.o).map((q) => { const o = q.car ? { s: q.car.pr.s, lat: q.car.lat } : { s: q.o.s, lat: track.project(q.o.x, q.o.z, q.o.s / 2 | 0).lat }; return { ds: o.s - c.pr.s, lat: o.lat }; }); inp = { ...r.bot.think(DT, c), hold }; } else inp = { steer: paused && !solo ? 0 : G.steer, thr: G.brk ? 0 : G.thr, brk: G.brk, hold };
  if (r.fin) { inp.thr = 0; inp.nos = false; inp.brk = c.speed > 1 ? 0.55 : 0; if (c.speed < 1) c.v = 0; }
  const it = introT(); if (it >= 0) c.intro(DT, it, r.slot); else if (c.it !== undefined) { c.ready(); snapPrev(r); }
  if (c.loop) inp.brk = 0; c.towT = Math.max(0, (c.towT || 0) - DT); c.tow = c.towT > 0; if (it < 0) c.step(DT, inp); c.slow = 1; if (it < 0) for (const o of racers) if (o !== r) { const q = o.car || o.remote?.s; if (q && q.x !== undefined) c.bump(q); }
  const say = (a, k, q) => { if (r.me && !r.fin) { ui.pop(a[0], a[1], k); if (q) snd.bank(q); } };
  for (const e of c.events) {
    if (e.k === 'near') { if (r.me) snd.whoosh(0.8 + Math.min(0.5, e.n * 0.08)); say(e.n > 1 ? [`CLOSE! ×${e.n}`, '紙一重'] : ['CLOSE!', '紙一重'], '', Math.min(4, e.n)); } if (e.k === 'needle') { if (r.me) { snd.whoosh(1.4); shake = Math.min(0.5, shake + 0.3); } say(['RIGHT BETWEEN!', '間一髪'], '', 4); } if (e.k === 'sling') { if (r.me) { snd.whoosh(1.3, 0.7); shake = Math.min(0.5, shake + 0.25); } r.fb = 0.4; say(['SLINGSHOT!', '追い抜き'], 'cv', 2); }
    if (e.k === 'bang') { r.fb = Math.max(r.fb || 0, e.big ? 0.13 : 0.055); if (r.me) shake = Math.min(0.4, shake + 0.05); snd.bang(c.limType, r.me ? 0.8 : near01(r) * 0.6, e.q); }
    if (e.k === 'hit') { const b = c.vl > 0 ? 0.8 : -0.8; fx.sparks(c.x + c.pr.p.rx * b, c.y + 0.4, c.z + c.pr.p.rz * b, c.vx, c.vz, Math.min(26, 6 + e.v * 2)); if (r.me) { snd.hit(e.v); shake = Math.min(1, shake + e.v * 0.06); if (e.car) ui.pop('CRASH!', 'ガシャン', 'bad'); } }
    if (e.k === 'scrape' && r.me) snd.scrape(); if (e.k === 'rub' && Math.random() < 0.5) { fx.grind(e.x, c.y + 0.45, e.z, c.vx, c.vz, 0, 0, 1); if (r.me && Math.random() < 0.12) snd.scrape(); }
    if (e.k === 'shift') { r.fb = 0.32; if (r.me) snd.pop(); say(SAY[e.q], e.q === 'perfect' ? '' : e.q === 'good' ? 'cv' : 'bad', e.q === 'perfect' ? 2 : 0); } if (e.k === 'launch') { say(LSAY[e.q], e.q === 'perfect' ? '' : 'bad', e.q === 'perfect' ? 3 : 0); if (r.me) shake = 0.4; }
    if (e.k === 'barrel') { say(['BARREL ROLL!', 'バレルロール'], '', 4); if (r.me) shake = 0.6; } if (e.k === 'close') say(['CLOSE ONE!', '危ない'], 'cv', 1); if (e.k === 'flip') { say(['FLIPPED!', '横転'], 'bad'); if (r.me) shake = 1; }
    if (e.k === 'heat') say(['ENGINE TOO HOT', 'オーバーヒート'], 'bad'); if (e.k === 'loop') { say(['LOOP!', '宙返り'], '', 3); if (r.me) shake = 0.5; }
    if (e.k === 'nos') { if (r.me) { snd.nitro(); shake = Math.min(0.6, shake + 0.35); } shout(r, 'nitro'); } if (e.k === 'land') { if (r.me) { snd.thunk(0.6); shake = Math.min(0.8, shake + 0.25 + e.v * 0.02); if (e.t > 0.6 && !e.full) say([`AIR ${e.t.toFixed(1)}s`, '大ジャンプ'], '', 2); } for (let i = 0; i < 10; i++) fx.smoke.add(c.x + (Math.random() - 0.5) * 2, c.y + 0.2, c.z + (Math.random() - 0.5) * 2, c.vx * 0.5 + (Math.random() - 0.5) * 5, 1 + Math.random(), c.vz * 0.5 + (Math.random() - 0.5) * 5, 0.7, 0.4, 1.4, 0.5, fx.tint[0], fx.tint[1], fx.tint[2]); }
  }
  c.events.length = 0; if (r.me) { const n = Math.floor(c.nos + 1e-6); if (n !== dragN) { dragN = n; ui.item2(n ? 'nitro' : null, `Nitro ×${n}`); if (n > 1) snd.pick(); } }
  if (raceT > 0 && !r.fin && c.pr.s >= track.finishI * 2) finish(r);
}
function stepRacer(r) {
  if (drag) return stepDrag(r);
  const c = r.car; snapPrev(r); IDLE.rev = r.me && (G.rev || !touch.on && G.thr > 0) || !!r.bot && ((raceT * 0.7 + r.slot * 0.37) % 1 + 1) % 1 > 0.6 && raceT > -3.2; const inp = raceT <= 0 ? IDLE : r.bot ? (hard && r.isBot && foe(r), r.bot.think(DT, c)) : paused && !solo ? { steer: 0, thr: 0, brk: 0.4, hb: false } : G; if (r.me && touch.on && !r.bot && raceT > 0 && !(paused && !solo) && !padOn) thumb.step(DT, c, inp, touch.h || K.Space, touch.b || K.ArrowDown || K.KeyS);
  if (r.fin && c.pr.i > track.n - 30) { inp.thr = 0; inp.brk = c.speed > 1 ? 0.8 : 0; if (c.speed < 1) { c.vx = c.vz = 0; } }
  if (chill) c.step(DT, inp); else c.step(r.me ? DT * slowK() : DT, inp); c.slow = r.me ? slowK() : 1; for (const o of racers) if (o !== r) { const q = o.car || o.remote?.s; if (q && q.x !== undefined) c.bump(q); }
  c.hitNow = false;
  for (const e of c.events) {
    if (e.k === 'hit' && e.v > 3) c.hitNow = true;
    if (e.k === 'rail') { c.hitNow = true; world.breakRail(e.id, e.vx, e.vz); if (!solo) net.send({ t: 'ev', k: 'rail', a: e.id, b: e.vx, c: e.vz }); }
    if (e.k === 'hit' || e.k === 'rail') { const b = c.pr.lat > 0 ? 0.8 : -0.8; fx.sparks(c.x + c.pr.p.rx * b, c.y + 0.4, c.z + c.pr.p.rz * b, c.vx, c.vz, Math.min(26, 6 + e.v * 2)); }
    if (e.k === 'bang') { r.fb = Math.max(r.fb || 0, 0.055); r.bangT = 1; if (r.me) { shake = Math.min(0.5, shake + 0.1 * e.v); } const q = Math.hypot(c.x - me.car.x, c.z - me.car.z); snd.bang(c.limType, r.me ? 1 : Math.max(0, 1 - q / 55) ** 2 * 0.7, e.q); }
    if (e.k === 'scrape' && r.me && Math.random() < 0.08) snd.scrape();
    if (e.k === 'rub' && Math.random() < 0.5) { fx.grind(e.x, c.y + 0.45, e.z, c.vx, c.vz, 0, 0, 1); if (r.me && Math.random() < 0.12) snd.scrape(); }
    if (r.me) { if (e.k === 'hit') { snd.hit(e.v); shake = Math.min(1, shake + e.v * 0.05); } if (e.k === 'rail') { snd.rail(); shake = 1; ui.pop('CRASH!', 'ガシャン', 'bad'); } if (e.k === 'fall') { if (!chill) { ui.pop('OFF THE CLIFF!', '落ちた', 'bad'); startCine(c); } } if (e.k === 'respawn') { camT.init = false; snapPrev(r); } }
    else if (e.k === 'respawn') snapPrev(r);
  }
  c.events.length = 0;
  if (raceT > 0 && !r.fin) {
    r.score.update(DT, c); const L = r.score.last; if (r.me && r.score.nearT > 0.7 && !r.kiss) { ui.pop('SO CLOSE!', '壁ギリギリ'); snd.bank(2); } r.kiss = r.score.nearT > (r.kiss ? 0 : 0.7);
    if (r.me && L) { if (L.got > 250) { const t = L.got > 6000 ? 'GODLIKE 神業' : L.got > 3000 ? 'SUPREME 最高' : L.got > 1200 ? 'NICE DRIFT ナイス' : 'DRIFT ドリフト'; ui.pop('+' + L.got.toLocaleString('en-US'), t); snd.bank(L.got > 3000 ? 4 : L.got > 1200 ? 3 : 2); } if (L.lost > 250) { ui.pop('−' + L.lost.toLocaleString('en-US'), 'COMBO LOST', 'bad'); snd.lost(); } }
    // каждые GIFT очков за занос — бонус в руки; если руки заняты, подождёт
    if (r.item) r.gb = r.score.total; /* пока бонус в руках, новый не копится: сначала используй этот */ if (!chill && !r.item && r.score.total - (r.gb || 0) >= GIFT && !c.tumble) { r.gb = r.score.total; r.item = rollItem(r); r.itemT = hard ? 0.5 + Math.random() * 1.5 : 2 + Math.random() * 4; if (r.me) { snd.pick(); ui.item2(r.item, ITEMS[r.item]); ui.toast(`Drift bonus: ${ITEMS[r.item]}`, 1800); } }
    if (chill) { if (r.me) beauty(c); endless(r, c); } else if (c.pr.i >= track.finishI && c.grounded) finish(r);
  }
}
// --- вылет с трассы как в кино: своя машина замедляется, камера со стороны, как с дрона; вернуться можно не сразу
// --- спокойный режим: без финиша, оружия и поломок; очки за красоту
let chill = false, hard = false, drag = false, dragN = -1; const bt = { t: 0, clean: 0, seen: {}, gate: -1, gates: 0 };
function bonus(n, name, jp) { me.score.total += n; ui.pop('+' + n, `${name} ${jp}`, 'cv'); snd.chime(); const o = me.car; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, q = i % 3; fx.smoke.add(o.x + Math.sin(a) * 1.2, o.y + 0.5, o.z + Math.cos(a) * 1.2, o.vx * 0.8 + Math.sin(a) * 3.4, 1.6 + Math.random() * 2, o.vz * 0.8 + Math.cos(a) * 3.4, 1.3, 0.16, 0.05, 0.95, 1, q ? 0.62 : 0.86, q ? 0.8 : 0.5); } }
function beauty(c) {
  const p = c.pr.p, on = c.d > 0.4 && Math.abs(c.beta) > 0.2 && c.speed > 7 && c.grounded && !c.tumble, S = bt.seen;
  bt.clean = c.hitNow ? 0 : bt.clean + DT; if (bt.clean > 40) { bt.clean = 0; return bonus(600, 'Serenity', '静寂'); }
  if (!on) { bt.t = Math.max(0, bt.t - DT * 3); if (!p.br) S.br = S.hx = 0; return; }
  const t = bt.t; bt.t += DT; if (Math.floor(bt.t / 4) > Math.floor(t / 4)) return bonus(300 * Math.min(4, Math.floor(bt.t / 4)), 'Flow', '流れ');
  if (p.br === 1) { S.br = (S.br || 0) + DT; if (S.br > 1.5 && S.br - DT <= 1.5) return bonus(700, 'Cloud drift', '雲海'); if (p.be > 0.6 && c.pr.i % 13 === 0 && bt.gate !== c.pr.i) { bt.gate = c.pr.i; return bonus(150, 'Through the gate', '鳥居'); } }
  if (p.br === 2) { S.hx = (S.hx || 0) + DT; if (S.hx > 2 && S.hx - DT <= 2) return bonus(700, 'Spiral', '螺旋'); }
}
// дорога не кончается: круг продолжается, с горы — снова наверх
function endless(r, c) {
  const T = track; if (c.tumble > 1.3) c.respawn();
  if (T.laps) { const back = T.lapN * (T.laps - 1); if (c.pr.i >= T.startI + back + 20) { c.hint = c.pr.i - back; c.pr = T.project(c.x, c.z, c.hint); c.hint = c.pr.i; c.safeI = Math.max(T.startI, c.safeI - back); } return; }
  if (c.pr.i < T.finishI - 6 || r.up) return; r.up = true; swap(() => { r.up = false; if (state !== 'race' || !racers.includes(r)) return; c.place(T.startI, 0); c.vx = c.pr.p.fx * 12; c.vz = c.pr.p.fz * 12; snapPrev(r); if (r.me) camT.init = false; fx.clear(); });
}
const CUT = 1.6, cine = { on: false, t: 9, p: new THREE.Vector3(), dx: 0, dz: 0, fov: 50 }, slowK = () => (!chill && cine.t < CUT && me?.car?.tumble ? 0.32 + 0.68 * clamp((cine.t - 1.05) / 0.55, 0, 1) ** 2 : 1);
const clearTo = (p, x, y, z) => { for (let k = 1; k < 14; k++) { const t = k / 14; if (track.terrainAt(p.x + (x - p.x) * t, p.z + (z - p.z) * t) > p.y + (y - p.y) * t - 0.4) return false; } return true; };
function startCine(c) {
  const sd = Math.sign(c.pr.lat) || 1, ox = c.pr.rx * sd, oz = c.pr.rz * sd, v = Math.hypot(c.vx, c.vz), dx = v > 3 ? c.vx / v : ox, dz = v > 3 ? c.vz / v : oz, run = Math.min(16, v * 0.5); cine.t = 0; cine.on = false; cine.dx = dx * Math.min(5, v * 0.15); cine.dz = dz * Math.min(5, v * 0.15); cine.fov = 52;
  for (const [a, b, h] of [[13, 11, 1.5], [15, 7, 3], [6, 15, 2], [17, 13, 5], [-3, 14, 4], [15, -5, 5], [4, 9, 8], [-8, 5, 6]]) { const x = c.x + dx * a + ox * b, z = c.z + dz * a + oz * b; cine.p.set(x, Math.max(c.y + h, track.terrainAt(x, z) + 2.2), z); if (cine.p.y - c.y > 11) continue; if (clearTo(cine.p, c.x, c.y + 0.8, c.z) && clearTo(cine.p, c.x + dx * run, c.y + 0.6, c.z + dz * run)) { cine.on = true; break; } }
}
// взгляд вокруг: зажал мышь (или палец на пустом месте) и крутишь; B — взгляд назад
const look = { drag: false, id: 0, x: 0, y: 0, yaw: 0, pitch: 0, t: 9 }, lookOk = () => state === 'race' && !shown && !(paused && solo);
addEventListener('pointerdown', (e) => { if (!lookOk() || look.drag || e.target.closest('button,input,#menu.on')) return; Object.assign(look, { drag: true, id: e.pointerId, x: e.clientX, y: e.clientY }); });
addEventListener('pointermove', (e) => { if (!look.drag || e.pointerId !== look.id) return; const k = Math.PI * 1.7 / Math.min(innerWidth, 1400); look.yaw += (e.clientX - look.x) * k; look.pitch = clamp(look.pitch + (e.clientY - look.y) * k * 0.7, -0.25, 1); look.x = e.clientX; look.y = e.clientY; });
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, (e) => { if (t !== 'blur' && e.pointerId !== look.id) return; look.drag = false; look.t = 0; });
addEventListener('contextmenu', (e) => { if (state === 'race') e.preventDefault(); });
function lookAngle(dt) { if (!look.drag && (look.t += dt) > 0.5) { const k = 1 - Math.exp(-dt * 6); look.yaw = angd(0, look.yaw) * (1 - k); look.pitch *= 1 - k; } return (K.KeyB || G.back ? Math.PI : 0) + look.yaw; }
// --- камера
const camT = { init: false, x: 0, y: 0, z: 0, yaw: 0, fov: 65, look: new THREE.Vector3() }, V = new THREE.Vector3();
const GO = { x: 0, y: 0, z: 0 }, aim = new THREE.Vector3(), inP = new THREE.Vector3(), inA = new THREE.Vector3(), tP = new THREE.Vector3(), tA = new THREE.Vector3();
// камера в салоне: крутится вокруг точки внутри и не выходит сквозь стенки
function inside(dt) {
  const v = me.model.view, on = v && orb.spot !== 'out'; orb.k = clamp(orb.k + (on ? 1 : -1) * dt / 0.9, 0, 1); cam.near = orb.k > 0 ? 0.02 : 0.25; cam.far = orb.k > 0 ? 120 : 12000; if (!v || !orb.k) { orb.k = 0; return; }
  if (on) {
    if (orb.turn && orb.k === 1) orb.iy += dt * 0.16; // пока не тронули — салон сам медленно поворачивается
    const lev = orb.spot === 'lever', [bx, y0, y1, z0, z1] = v.box, C = Math.cos(orb.ip); if (lev) tA.set(...v.lever); else tA.set(0, v.at[1] - 0.02, v.lever[2] - 0.12);
    tP.set(tA.x + Math.sin(orb.iy) * C * orb.id, tA.y + Math.sin(orb.ip) * orb.id, tA.z + Math.cos(orb.iy) * C * orb.id); tP.x = clamp(tP.x, -bx, bx); tP.y = clamp(tP.y, lev ? 0.55 : y0, y1); tP.z = clamp(tP.z, z0, z1);
    // спинки сидений: облетаем спереди или сзади
    const zs = v.lever[2]; if (Math.abs(tP.x) > 0.17 && tP.z > zs + 0.02 && tP.z < zs + 0.5) tP.z = tP.z < zs + 0.26 || z1 < zs + 0.5 ? zs + 0.02 : zs + 0.5;
    if (!lev && Math.hypot(tP.x - tA.x, tP.z - tA.z) < 0.5) { tA.x += (tA.x - tP.x) * 0.6; tA.z += (tA.z - tP.z) * 0.6; }
    const s = orb.k < 0.05 ? 1 : 1 - Math.exp(-dt * 9); inP.lerp(tP, s); inA.lerp(tA, s);
  }
  const k = orb.k * orb.k * (3 - 2 * orb.k); cam.position.lerp(inP, k); aim.lerp(inA, k); cam.fov += ((orb.spot === 'lever' ? 52 : 78) - cam.fov) * k;
}
// камера драга едет в осях самой машины, поэтому переворачивается вместе с ней в петле
const DF = new THREE.Vector3(), DU = new THREE.Vector3();
function dragCam(dt, o) {
  if (cam.view?.enabled) cam.clearViewOffset(); const C = camT, c = me.car, v = c.v; if (!C.init) { C.init = true; C.p = o.pitch; C.fov = 62; C.sx = 0; C.y = 0; } let dp = angd(C.p, o.pitch); C.p += dp * Math.min(1, dt * (c.loop ? 9 : 5)); C.y += ((o.yaw - c.pr.p.th) - C.y) * Math.min(1, dt * 5);
  shake = Math.max(0, shake - dt * 2.4); const sh = shake * shake * 0.2 + Math.max(0, v - 45) * 0.0007 + (c.nosT > 0 ? 0.02 : 0), th = c.pr.p.th + C.y * 0.5, S = Math.sin(th), K2 = Math.cos(th), sp = Math.sin(C.p), cp = Math.cos(C.p), la = lookAngle(dt), back = Math.cos(la) < 0;
  DF.set(S * cp, sp, -K2 * cp); DU.set(-S * sp, cp, K2 * sp); const near = camMode === 1, D = (near ? 5 : 7) + clamp(v / 80, 0, 1) * 0.8 + (c.nosT > 0 ? 0.7 : 0), H = near ? 1.6 : 2.5; C.d = (C.d || D) + (D - (C.d || D)) * Math.min(1, dt * 5);
  if (camMode === 2 && !finished) { cam.position.set(o.x, o.y, o.z).addScaledVector(DU, 1.36).addScaledVector(DF, 0.2); V.copy(cam.position).addScaledVector(DF, back ? -10 : 10); }
  else { cam.position.set(o.x, o.y, o.z).addScaledVector(DF, (back ? 1 : -1) * C.d).addScaledVector(DU, H + look.pitch * 3); if (!c.loop) cam.position.y = Math.max(cam.position.y, track.heightNear(cam.position.x, cam.position.z, c.pr.i) + 0.8); V.set(o.x, o.y, o.z).addScaledVector(DU, 1.15).addScaledVector(DF, back ? -3 : 4); }
  cam.position.x += (Math.random() - 0.5) * sh; cam.position.y += (Math.random() - 0.5) * sh; cam.up.copy(DU); cam.lookAt(V); if (camMode === 2 && !finished) cam.rotateZ(back ? -o.roll : o.roll); C.fov += (lerp(60, 88, clamp(v / 82, 0, 1)) + (c.nosT > 0 ? 9 : 0) - C.fov) * Math.min(1, dt * 4); cam.fov = C.fov; cam.updateProjectionMatrix();
}
// заставка: колесо у земли — выхлоп — проезд вдоль ряда — дым из-под колёс — взлёт за машину
const IP = new THREE.Vector3(), IL = new THREE.Vector3(), LP2 = new THREE.Vector3(), LL = new THREE.Vector3();
function introCam(dt, o, t) {
  const p = track.pts[12], L = me.car.lat, side = L > 0 ? -1 : 1, k = (a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, at = (v, f, r, h) => v.set(p.x + p.fx * f + p.rx * r, p.y - p.grade * f + h, p.z + p.fz * f + p.rz * r), f0 = me.car.u - 24; let fov = 40;
  if (t < 2.05) { const q = k(0, 2.05); at(IP, f0 + 3.5 - q * 0.9, L + side * (1.75 + q * 0.15), 0.3); at(IL, f0 + 0.9, L + side * 0.75, 0.42); }
  else if (t < 3.5) { const q = k(2.05, 3.5); at(IP, f0 - 4.5 + q * 0.5, L + 1.25 - q * 0.25, 0.5); at(IL, f0 - 1.9, L + 0.35, 0.42); fov = 34; }
  else if (t < 5.1) { const x = lerp(7, -7, clamp((t - 3.5) / 1.6, 0, 1)); at(IP, 7.4, x, 1.05); at(IL, 0, x * 0.5, 0.75); fov = 50; }
  else if (t < 6.6) { const q = k(5.1, 6.6); at(IP, 6.4 - q * 0.9, L + side * 1.9, 0.55); at(IL, 0.6, L, 0.75); fov = 38; }
  else { dragCam(dt, o); const q = k(6.6, 7.95); at(LP2, -4, L + side * 5, 7.5); at(LL, 3, L, 0.6); IP.copy(cam.position); cam.getWorldDirection(IL).multiplyScalar(11).add(IP); IP.lerpVectors(LP2, IP, q); IL.lerpVectors(LL, IL, q); fov = lerp(46, cam.fov, q); }
  if (cam.view?.enabled) cam.clearViewOffset(); shake = Math.max(0, shake - dt * (t < 6.6 ? 2.4 : 0)); const s = shake * shake * 0.12; IP.x += (Math.random() - 0.5) * s; IP.y += (Math.random() - 0.5) * s; cam.up.set(0, 1, 0); cam.position.copy(IP); cam.lookAt(IL); cam.fov = fov; cam.updateProjectionMatrix();
}
function camera(dt, o, t) {
  if (introT() >= 0) return introCam(dt, o, introT());
  if (drag && state === 'race') return dragCam(dt, o);
  if (state !== 'race') {
    const gar = state === 'garage', side = gar && innerHeight <= 600 && innerWidth > innerHeight, wide = innerWidth > 820 || side; cam.fov = 46;
    if (gar) { o = GO; if (orb.auto) { if (orb.spot === 'out') orb.yaw += dt * 0.25; } else if (!orb.drag) { if (orb.spot === 'out') orb.yaw += orb.vy; else orb.iy += orb.vy; orb.vy *= 1 - Math.min(1, dt * 4); } if (innerWidth < innerHeight) cam.fov = 62; const tall = innerWidth < innerHeight, far = Math.min(8.6, orb.dist * (tall ? 1.24 : 1)), R = far * Math.cos(orb.pitch); cam.position.set(o.x + Math.sin(orb.yaw) * R, o.y + 0.65 + Math.sin(orb.pitch) * far, o.z + Math.cos(orb.yaw) * R); tuner.keep(cam.position); aim.set(o.x, o.y + 0.75, o.z); inside(dt); }
    else { const a = Math.sin(t * 0.12) * 0.22 + spot.cam - track.pts[spot.i].th; cam.position.set(o.x + Math.sin(a) * 8.2, o.y + 1.9, o.z + Math.cos(a) * 8.2); }
    if (!gar) track.keepCam?.(cam.position, spot.i); if (gar) cam.lookAt(aim); else cam.lookAt(o.x, o.y + 0.75, o.z); if (wide) cam.setViewOffset(innerWidth, innerHeight, innerWidth * (side ? 0.23 : gar ? 0.215 : 0.02), 0, innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.18, innerWidth, innerHeight); cam.updateProjectionMatrix(); return;
  }
  if (cam.view?.enabled) cam.clearViewOffset(); const v = Math.hypot(o.vx, o.vz), C = camT;
  if (!C.init) { C.init = true; C.yaw = o.yaw; C.x = o.x; C.y = o.y; C.z = o.z; C.fov = 65; C.dist = 6; }
  shake = Math.max(0, shake - dt * 2.4); const sh = shake * shake * 0.22 + (v > 30 ? (v - 30) * 0.0009 : 0), sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh;
  const la = lookAngle(dt);
  if (o.tumble && cine.on && cine.t < 3.4) { cine.p.x += cine.dx * dt * slowK(); cine.p.z += cine.dz * dt * slowK(); const p = cine.p, gy = track.terrainAt(p.x, p.z) + 2; if (p.y < gy) p.y = gy; const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z), T = cine.t; if (T < 0.05) C.look.set(o.x, o.y + 0.5, o.z); else C.look.lerp(V.set(o.x, o.y + 0.5, o.z), Math.min(1, dt * 10)); cam.position.set(p.x + Math.sin(T * 2.3) * 0.12, p.y + Math.sin(T * 3.1) * 0.1, p.z + Math.cos(T * 1.9) * 0.12); cam.lookAt(C.look); cine.fov += (clamp(780 / Math.max(8, d), 22, 56) - cine.fov) * Math.min(1, dt * 2.5); cam.fov = cine.fov; cam.updateProjectionMatrix(); C.yaw = o.yaw; if (d < 75) return; cine.on = false; }
  if (o.tumble) { V.set(o.x, o.y + 0.6, o.z); C.look.lerp(V, Math.min(1, dt * 9)); let dx = cam.position.x - o.x, dz = cam.position.z - o.z; const l = Math.hypot(dx, dz) || 1, D = 7.5 + Math.min(4, v * 0.12), rest = v < 1 ? dt * 0.18 : 0, tx = o.x + (dx / l * Math.cos(rest) - dz / l * Math.sin(rest)) * D, tz = o.z + (dz / l * Math.cos(rest) + dx / l * Math.sin(rest)) * D, k = Math.min(1, dt * 3.2);
    const X = cam.position.x + (tx - cam.position.x) * k, Z = cam.position.z + (tz - cam.position.z) * k; cam.position.set(X + sx, Math.max(track.heightNear(X, Z, me.car.pr.i) + 1.6, cam.position.y + (o.y + 3.4 - cam.position.y) * Math.min(1, dt * 3.5)) + sy, Z); cam.fov += (62 - cam.fov) * k; cam.updateProjectionMatrix(); cam.lookAt(C.look); C.yaw = o.yaw; return; }
  if (camMode === 2 && !finished) { const S = Math.sin(o.yaw), Co = Math.cos(o.yaw); cam.position.set(o.x + S * 0.25 + sx, o.y + 1.36 + sy, o.z - Co * 0.25); cam.rotation.set(o.pitch * 0.8 - 0.04, -o.yaw - clamp(o.beta * 0.45, -0.5, 0.5) - la, o.roll * 0.5 * Math.cos(la)); cam.fov = lerp(72, 86, clamp(v / 45, 0, 1)); cam.updateProjectionMatrix(); return; }
  const vy = v > 4 ? Math.atan2(o.vx, -o.vz) : o.yaw, rel = clamp(angd(o.yaw, vy), -1.2, 1.2), want = o.yaw + rel * 0.62; C.yaw += angd(C.yaw, want) * Math.min(1, dt * 6.5);
  const near = camMode === 1, D = (near ? 4.7 : chill ? 7.6 : 6.7) + clamp(v / 45, 0, 1) * 0.9, H = (near ? 1.55 : 2.95) + Math.sin(look.pitch) * 5, S = Math.sin(C.yaw + la), Co = Math.cos(C.yaw + la); C.y += (o.y - C.y) * Math.min(1, dt * 11);
  const px = o.x - S * D, pz = o.z + Co * D; cam.position.set(px + sx, Math.max(C.y + H, track.heightNear(px, pz, me.car.pr.i) + 0.9) + sy, pz); track.keepCam?.(cam.position, me.car.pr.i); C.look.set(o.x + S * 3.4, C.y + 1.05 + Math.sin(o.pitch) * 2.4 * Math.cos(la), o.z - Co * 3.4); cam.lookAt(C.look); cam.rotation.z += clamp(-o.beta * 0.05, -0.05, 0.05);
  C.fov += (lerp(63, 83, clamp(v / 44, 0, 1)) + (o.boost > 0 ? 9 : 0) - C.fov) * Math.min(1, dt * 4); cam.fov = C.fov; cam.updateProjectionMatrix();
}
// искры, пока борт трётся о стену или отбойник: своя машина, боты и друзья одинаково
function grind(r, o, dt) {
  const v = Math.hypot(o.vx, o.vz); if (o.tumble || !o.grounded || v < 5) return; let gap, f, w; const S = Math.sin(o.yaw), C = Math.cos(o.yaw), q = r.car ? r.car.pr : track.project(o.x, o.z, r.gh ?? -1), sd = q.lat > 0 ? 1 : -1; r.gh = q.i;
  if (r.car) { gap = o.gap; f = r.car.gapX; w = r.car.gapY; } else { const t = q.p.side[sd]; if (t !== 'wall' && t !== 'rail' || t === 'rail' && track.rails[q.p.rail?.[sd]]?.broken !== false) return; const e = o.yaw - q.th, s = Math.sin(e) * sd, c = Math.cos(e) * sd; f = s > 0 ? 2.05 : -2.05; w = c > 0 ? 0.84 : -0.84; gap = q.hw + (t === 'rail' ? 1.15 : 1.7) - (q.lat * sd + f * s + w * c); }
  if (gap > (r.car ? 0.06 : 0.16)) return; r.gr = (r.gr || 0) + dt * Math.min(230, v * 10); const n = r.gr | 0; r.gr -= n; if (n) for (const k of [1, 0.2]) fx.grind(o.x + S * f * k + C * w, o.y + 0.5, o.z - C * f * k + S * w, o.vx, o.vz, -q.rx * sd, -q.rz * sd, k === 1 ? n : n >> 1);
}
// огонь из выхлопа: хлопок при сбросе газа и переключении, факел в заносе под газом
function flames(r, dt) { const c = r.car, th = c.thr || 0, g = r.eng.gear; r.fb = Math.max(0, (r.fb || 0) - dt); if ((r.th0 > 0.6 && th < 0.3 || g > (r.g0 || 1)) && c.speed > 13 && !c.tumble) { r.fb = 0.24; if (r.me) snd.pop(); } r.th0 = th; r.g0 = g; r.fl = c.tumble ? 0 : c.boost > 0 ? (drag ? 2 : 1.35) + Math.random() * 0.35 : r.fb > 0 ? (drag ? 1.7 : 1.2) : c.limiting ? 0.1 : 0; if (r.fb <= 0 && c.d > 0.6 && th > 0.8 && c.speed > 9 && (r.fw = (r.fw ?? 1) - dt) < 0) { r.fb = 0.1 + Math.random() * 0.1; r.fw = 1.4 + Math.random() * 2.6; } }
// короткие подсказки: каждая исчезает, как только сделал
const kb = (k) => `<kbd>${k}</kbd>`, HINTS = touch.on ? [[`Steer and hold ${kb('DRIFT')} to slide and slow down`, () => me.car.d > 0.6, 0], [`Let go of ${kb('DRIFT')} to pull out of the corner`, () => me.car.d > 0.4 && !touch.h, 7]] : [
  [`${kb('W')} Gas`, () => me.car.speed > 9, 0], [`Turn, then tap ${kb('Space')} to slide`, () => me.car.d > 0.6 && Math.abs(me.car.beta) > 0.3, 0], [`Keep the gas on and steer to hold the slide`, () => me.score.t > 1.6, 0], [`Lift off the gas to tuck into the corner`, () => me.car.d > 0.5 && me.car.thr < 0.2, 7], [`Hold ${kb('Shift')}: rev limiter, flames and extra points`, () => me.car.bangs > 3, 9], [`Drive through a food box to get a bonus`, () => !!me.item, 14], [`${kb('F')} Use the bonus`, () => !me.item, 12]];
let guideN = +(localStorage.tougeGuide || 0), hintI = 0, hintT = 0, known = localStorage.tougeKnown === '1';
function dragHint() {
  if (introT() >= 0) return ''; if (me.car.draft > 0.4) return 'Swing out: slingshot!';
  { const c = me.car, s = c.pr.s, q = track.drag.ramps.find((r) => r.tw && r.s > s && r.s - s < 190); if (c.spun && c.up > 0 && !c.flip) return Math.abs(c.roll) < 4.5 ? 'Steer into the roll!' : ''; if (q && !c.flip) return 'Pink ramp: one side of the wheels = barrel roll'; }
  const c = me.car, t = touch.on, sh = kb(t ? 'SHIFT' : 'Space'); if (raceT <= 0) return t ? `Hold and release ${sh}: keep the needle in green` : `Tap ${kb('W')}: keep the needle in green`; if (c.gear < 4 && c.v / c.topOf(c.gear) > 0.8) return `${sh} Shift when the needle is in green`;
  if (raceT < 9 && raceT > 5) return `${t ? '◀ ▶' : `${kb('A')} ${kb('D')}`} Change lane, hit the ramps`; if (raceT > 9 && raceT < 13 && c.nos >= 1) return t ? 'Tap the blue bottle for nitro' : `${kb('F')} Nitro`; return '';
}
function hints(dt) {
  ui.guide(!drag && touch.on && !finished && raceT < 2.5 && guideN < 4); if (finished) return ui.hint(''); const c = me.car; if (c.tumble) return ui.hint(cine.t < CUT ? '' : `${kb(touch.on ? 'TAP' : 'R')} Back to road`); if (drag) return ui.hint(dragHint()); if (known || raceT < 0) return ui.hint('');
  const h = HINTS[hintI]; if (chill && hintI > 3) return ui.hint(''); if (!h) { known = true; localStorage.tougeKnown = '1'; return ui.hint(''); } hintT += dt; ui.hint(h[0]); if (h[1]() && hintT > 0.8 || h[2] && hintT > h[2]) { hintI++; hintT = 0; }
}
// --- имена над машинами: вблизи ясно, вдали гаснут, за горой пропадают; клавиша N прячет
let names = localStorage.tougeNames !== '0', tagT = 0; const TV = new THREE.Vector3();
function setNames(v) { names = v === undefined ? !names : v; localStorage.tougeNames = names ? '1' : '0'; ui.namesSync(names); if (state === 'race' && !paused) ui.toast(names ? 'Names on' : 'Names off', 1200); }
const hiddenBy = (o) => { const c = cam.position; for (let k = 1; k < 12; k++) { const t = k / 12, x = c.x + (o.x - c.x) * t, z = c.z + (o.z - c.z) * t; if (track.terrainAt(x, z) > c.y + (o.y + 2 - c.y) * t + 0.6) return true; } return false; };
let lockOn = null; // кого сейчас достанет лапша
function tags(dt) {
  tagT -= dt; const chk = tagT <= 0; if (chk) tagT = 0.2; const L = [];
  if (!me.item) lockOn = null; if ((names || lockOn) && state === 'race' && !shown) for (const r of racers) { if (r.me || !r.o || !names && r !== lockOn) continue; const o = r.o, d = Math.hypot(o.x - cam.position.x, o.y - cam.position.y, o.z - cam.position.z); if (chk) r.hid = d > 25 && hiddenBy(o); const want = r.hid || d > 260 || d < 3 ? 0 : d < 25 ? 0.95 : lerp(0.95, 0.28, clamp((d - 25) / 170, 0, 1)); r.tagO = lerp(r.tagO || 0, want, Math.min(1, dt * 6));
    TV.set(o.x, o.y + 1.75 + d * 0.012, o.z).project(cam); if (TV.z > 1 || Math.abs(TV.x) > 1.05 || Math.abs(TV.y) > 1.05) continue; const X = (TV.x * 0.5 + 0.5) * innerWidth; let Y = (0.5 - TV.y * 0.5) * innerHeight; for (let n = 0; n < 3; n++) for (const q of L) if (q.o > 0.05 && Math.abs(q.x - X) < 90 && Math.abs(q.y - Y) < 24) Y = q.y - 26; L.push({ n: (r === lockOn ? '◎ ' : '') + r.name + (r.away ? ' · no signal' : ''), c: r.col, x: X, y: Y, o: r.tagO, k: clamp(1.1 - d / 260, 0.62, 1) }); }
  ui.tags(L);
}
// --- кадр
let last0 = 0, lap = 0, sendOff = 0; // sendOff: часы отправки не меняются по ходу заезда

const st = { speed: 0, steer: 0, wheelSpin: 0, slip: 0, brake: false, roll: 0, pitch: 0, night: 0 }, up = new THREE.Vector3(), hudO = { list: [] }; let last = performance.now(), fps = 60;
// браузер перестал присылать кадры видимой вкладке — толкаем игру сами, чтобы гонка не застыла
let raf = 0, beat = 0; setInterval(() => { if (!document.hidden && beat && performance.now() - beat > 1200) frame(performance.now()); }, 300);
function dragHud() { const c = me.car, d = hudO.d ||= {}, T = DRAG; d.rpm = c.rpm; d.gear = c.gear; d.start = raceT <= 0; d.top = c.gear === 6; d.now = raceT > 0 && c.up <= 0 && !c.flip && c.gear < 6 && c.rpm >= T.perf && c.rpm <= T.late; d.hot = c.heat > 0.35 || c.over > 0; d.nos = c.nos; d.on = c.nosT > 0; d.draft = c.draft; d.kmh = c.v * 3.6; hudO.place = hudO.place || 1; }
function frame(now) {
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); beat = performance.now(); const raw = Math.max(0, now - last) / 1000; last = now; let dt = Math.min(raw, 0.05); if (!world || !me) return; const live = state === 'race' && !(paused && solo); if (musState !== (state === 'race')) { musState = state === 'race'; menuMusic(!musState); }
  input(); if (drag) track.drag.now = raceT; if (live) cine.t += dt; ui.cine(introT() >= 0 || state === 'race' && !!me.car?.tumble && cine.t < (cine.on ? 3.4 : CUT));
  if (state === 'race') {
    if (solo) goAt += (paused ? raw : Math.max(0, raw - 0.1)) * 1000; raceT = (now - goAt) / 1000; if (intro && raceT >= -4.3) { intro = false; ui.intro(false); } const n = Math.ceil(-raceT);
    if (!chill && n !== lastCount && n <= 3) { if (n > 0) { ui.count(n); snd.beep(); } else if (lastCount > 0 && lastCount < 9) { ui.count('GO!', 'go'); snd.beep(true); setTimeout(() => ui.count(''), 900); } lastCount = n; }
  }
  if (live) { acc = Math.min(acc + raw, solo ? 0.1 : 0.4); while (acc >= DT) { acc -= DT; for (const r of racers) if (r.car) stepRacer(r); } } if (state !== 'race') acc = 0;
  const al = state === 'race' ? acc / DT : 1, nt = now;
  if (state === 'race' && !solo) { sendT -= raw; if (sendT <= 0) { sendT = 0.05; for (const r of racers) if (r.car) net.send({ t: 's', d: pack(r.isBot || 0, now - acc * 1000 + sendOff, r.car, r.score.total) }); } }
  for (let i = 0; i < racers.length; i++) {
    const r = racers[i], v = r.vis; let o;
    if (r.car) { const c = r.car, p = r.prev; o = v; v.x = lerp(p.x, c.x, al); v.y = lerp(p.y, c.y, al) + c.hop; v.z = lerp(p.z, c.z, al); v.yaw = p.yaw + angd(p.yaw, c.yaw) * al; v.pitch = p.pitch + angd(p.pitch, c.pitch) * al; v.roll = p.roll + angd(p.roll, c.roll) * al; v.vy = c.vy; v.wreck = c.wreck; if (state === 'race') flames(r, dt); v.flame = c.flame = r.fl || 0; v.vx = c.vx; v.vz = c.vz; v.delta = c.delta; v.wheel = c.wheel; v.slip = c.slip; v.gap = c.wallT > 0 ? c.gap : 9; v.braking = c.braking; v.tumble = c.tumble; v.grounded = c.grounded; v.dmg = c.dmg; v.beta = c.beta; v.speed = c.speed; v.s = c.pr.s; v.bodyRoll = c.bodyRoll; v.bodyPitch = c.bodyPitch + clamp((c.hopA || 0) * 0.35, -0.08, 0.1); v.rev = c.rev; v.boost = c.boost; v.flat = c.flat; v.limiting = c.limiting; }
    else { o = r.remote.sample(nt); if (!o) { const [pi, pl] = grid(r.slot), p = track.pts[pi]; o = v; Object.assign(v, { x: p.x + p.rx * pl, y: p.y, z: p.z + p.rz * pl, yaw: p.th, pitch: -p.grade, roll: 0, vx: 0, vz: 0, delta: 0, wheel: 0, slip: 0, dmg: { f: 0, r: 0, l: 0, rt: 0 }, beta: 0, speed: 0, s: pi * 2, score: 0, grounded: true }); } else if (!drag && o.src && o.grounded && !o.tumble) { /* соперник по сети стоит на дороге, а не там, где застал его пакет */ const a = o.src, h = track.heightNear(o.x, o.z, Math.round(o.s / 2), o.y); if (Math.abs(o.y - h) < 1.5) { r.hs = lerp(r.hs || 0, clamp(a[3] - track.heightNear(a[2], a[4], Math.round(a[18] / 2), a[3]), -0.4, 0.4), Math.min(1, dt * 20)); o.y = h + r.hs; } } o.bodyRoll = clamp(o.beta * 0.12, -0.08, 0.08); o.bodyPitch = 0; }
    if (drag && r.car) { r.eng.fix ||= {}; r.eng.fix.gear = r.car.gear; r.eng.fix.rpm = clamp(r.car.rpm, 0, 1.04); } r.o = o; const g = r.model.group; if (state === 'garage') { g.rotation.set(0, 0, 0); g.position.set(0, r.car?.hop || 0, 0); } else { g.rotation.set(o.pitch, -o.yaw, o.roll); g.position.set(o.x, o.y, o.z); } if (o.tumble || drag && Math.abs(o.roll) > 0.01) { up.set(0, 0.6, 0).applyEuler(g.rotation); g.position.set(o.x - up.x, o.y + 0.6 - up.y, o.z - up.z); }
    st.speed = o.speed; st.steer = o.delta; st.wheelSpin = o.wheel; st.slip = o.slip; st.brake = o.braking || state !== 'race'; st.roll = o.bodyRoll; st.pitch = o.bodyPitch; st.night = state === 'garage' ? 1 : world.nightK; st.wreck = o.wreck || 0; st.flat = o.flat || 0; st.vx = o.vx; st.vy = o.vy || 0; st.vz = o.vz; st.flame = state === 'garage' ? (now - gBang < 55 ? 1 : 0) : o.flame || 0; if (state === 'garage') { const c = me.car; c.stepRev(Math.min(dt, 0.02), { thr: 0 }, 0, 0); } if (r.wr0 > 0 && !st.wreck) r.model.reset(); r.wr0 = st.wreck; r.model.setDamage(o.dmg); r.model.update(r.me && state === 'race' ? dt * slowK() : dt, st); if (live || o.tumble) { fx.car(r.me ? dt * slowK() : dt, o, r.sk, world.wet || 0, track.biome); if (drag && o.flame > 1.2 && Math.random() < dt * 28) { const S = Math.sin(o.yaw), C = Math.cos(o.yaw); fx.spark.add(o.x - S * 2.3, o.y + 0.35, o.z + C * 2.3, o.vx * 0.72 + (Math.random() - 0.5) * 3, 0.6 + Math.random() * 2, o.vz * 0.72 + (Math.random() - 0.5) * 3, 0.3 + Math.random() * 0.3, 0.16 + Math.random() * 0.12, 0, 1, 1, 0.55 + Math.random() * 0.3, 0.15); } /* искры из трубы */ if (introT() > 4.8 + r.slot * 0.12 && introT() < 6.9) for (let k = 0; k < 2; k++) if (Math.random() < dt * 55) { const q = k ? 0.75 : -0.75, S = Math.sin(o.yaw), C = Math.cos(o.yaw), R = Math.random; fx.smoke.add(o.x + C * q - S * 1.4, o.y + 0.25, o.z + S * q + C * 1.4, C * q * 1.6 - S * 2.4 + R() - 0.5, 0.7 + R() * 1.3, S * q * 1.6 + C * 2.4 + R() - 0.5, 1.3 + R() * 0.9, 0.5, 2.2 + R() * 1.6, 0.6, fx.tint[0], fx.tint[1], fx.tint[2]); } /* прогрев шин в заставке */ grind(r, o, dt); }
    if (state === 'race' && !paused) { const d = Math.hypot(o.x - me.car.x, o.z - me.car.z); if (r.me) r.eng.update(dt, o.speed, drag ? (r.fin ? 0 : raceT <= 0 ? (introT() >= 0 ? r.car.thr : G.thr * 0.8) : 1) : r.car.rev > 0.1 ? 1 : raceT <= 0 ? (touch.on ? 0.1 : G.thr * 0.8) : r.bot ? 0.4 : G.thr, o.slip, chill ? 0.5 : 1, 0, o.rev, o.limiting); else { const rx = (o.x - cam.position.x) * cam.matrixWorld.elements[0] + (o.z - cam.position.z) * cam.matrixWorld.elements[2]; r.eng.update(dt, o.speed, 0.7, o.slip, Math.max(0, 1 - d / 60) ** 2 * 0.8, clamp(rx / 14, -0.8, 0.8), o.rev || 0, o.limiting); if (r.remote) { const f = o.flame > 0.9; if (f && !r.wf) snd.bang(limiterOf(r.cfg), Math.max(0, 1 - d / 55) ** 2 * 0.7, Math.random()); r.wf = f; } } } else r.eng.stop();
  }
  if ((chill || drag) && state === 'race') { /* дорога пустая */ } else if (state === 'race') { items.update(live ? dt : 0, racers, itemCb); if (live) for (const r of racers) if (r.bot && r.item && !r.fin && (r.itemT -= dt) < 0) { const to = r.item === 'noodle' ? items.aimAt(r, racers) : items.target(r, racers); if (!AIMED[r.item] || to && Math.abs(to.o.s - r.o.s) < (hard ? 120 : 80)) { r.itemW = 0; useItem(r); } else if ((r.itemW = (r.itemW || 0) + 1) > 6) { r.itemW = 0; useItem(r); } else r.itemT = 1.5; } lockOn = null; if (me.item === 'noodle') { lockOn = items.aimAt(me, racers); ui.aim(lockOn ? `${lockOn.name} ${Math.round(Math.hypot(lockOn.o.x - me.o.x, lockOn.o.z - me.o.z))} m` : 'keep a rival in front', !!lockOn); } else if (AIMED[me.item]) { const to = items.target(me, racers); ui.aim(to ? `${to.name} ${Math.round(Math.abs(to.o.s - me.o.s))} m` : 'throw ahead'); } else ui.aim(''); }
  else if (!chill && state !== 'garage') items.update(dt, [], itemCb);
  const o = me.o; camera(dt, o, now / 1000); if (camMode === 2 && state === 'race' && !finished && introT() < 0) me.model.group.visible = false; else me.model.group.visible = true;
  tags(dt); if (state === 'race') { if (camMode === 2 && !o.tumble) ui.tail(innerWidth / 2, innerHeight * 0.74); else { TV.set(o.x - Math.sin(o.yaw) * 2.1, o.y + 0.1, o.z + Math.cos(o.yaw) * 2.1).project(cam); ui.tail((TV.x * 0.5 + 0.5) * innerWidth, (0.5 - TV.y * 0.5) * innerHeight); } }
  ambience(o.speed, o.slip, world.wet || 0, track.ceil ? 'clear' : cur.weather, live, cur.time === 'night', o.beta ?? me.car?.beta);
  const nk = world.nightK || 0; headlight.intensity = nk * (state === 'race' ? 130 : 45); headlight.color.set(CM.LIGHT_HEX?.[cfg.lights] || '#fff0cc'); if (nk > 0) { const S = Math.sin(o.yaw), C = Math.cos(o.yaw); headlight.position.set(o.x + S * 2.25, o.y + 0.8, o.z - C * 2.25); headlight.target.position.set(o.x + S * 22, o.y - 0.4 + Math.sin(o.pitch) * 22, o.z - C * 22); }
  const lit = 1 - nk * 0.55; fx.tint[0] = lit; fx.tint[1] = lit * (cur.time === 'sunset' ? 0.9 : 1); fx.tint[2] = lit * (cur.time === 'sunset' ? 0.94 : 1.04);
  fx.update(live || state !== 'race' ? dt * slowK() : 0, innerHeight * pr); if (state === 'garage') tuner.update(dt, now / 1000, cam); else { world.setSeeThrough?.(o.tumble ? 1 : 0); world.update(dt, cam, me.model.group.position, o.speed); }
  if (state === 'race' && !shown) {
    const s = me.score; hudT -= dt; hudO.slow = hudT <= 0; if (hudO.slow) { hudT = 0.12; hudO.list = racers.map((r) => ({ me: r.me, name: r.name, col: r.col, x: r.o.x, z: r.o.z, s: r.fin ? 1e6 - r.fin.time : r.o.s, away: r.away, score: r.fin ? r.fin.score : r.car ? r.score.total : r.o.score || 0 })).sort((a, b) => b.s - a.s); hudO.place = hudO.list.findIndex((x) => x.me) + 1; hudO.n = racers.length; }
    { const T = track.laps, l = T ? clamp(Math.floor((me.car.pr.i - track.startI) / track.lapN) + 1, 1, T) : 0; if (!chill && l > lap && lap && !finished) { ui.pop(l === T ? 'FINAL LAP!' : 'LAP ' + l, l === T ? '最終周' : `${l}周目`); snd.bank(3); } lap = l; hudO.lap = T ? `LAP ${l}/${T}` : ''; } hudO.speed = o.speed; hudO.gear = me.eng.gear; hudO.rpm = me.eng.rpm; hudO.lim = !!o.limiting; hudO.time = me.fin ? me.fin.time : Math.max(0, raceT); hudO.total = s.total; hudO.cur = s.cur; hudO.mult = s.mult; hudO.near = s.near; hudO.hold = clamp(s.hold / 1.1, 0, 1); hudO.ang = Math.abs(o.beta) * 57.3; hudO.gift = clamp((s.total - (me.gb || 0)) / GIFT, 0, 1); hudO.wait = false; hudO.mx = o.x; hudO.mz = o.z; hudO.mi = me.car.pr.i; hudO.dt = dt; hudO.prog = clamp((o.s - 28) / ((track.finishI - 14) * 2), 0, 1); hudO.dmg = o.dmg; if (drag) dragHud(); ui.frame(hudO);
    const back = !drag && raceT > 2 && Math.cos(angd(o.yaw, me.car.pr.p.th)) < -0.3 && !me.car.tumble && me.car.d < 0.3; wrongT = back ? wrongT + dt : 0; ui.warn(finished ? '' : wrongT > 0.8 ? touch.on ? 'Wrong way! 逆走' : 'Wrong way! 逆走 Press R twice' : !drag && me.car.off && o.speed < 3 && raceT > 3 && !me.car.tumble ? 'Press R to get back on the road' : '');
  }
  if (state === 'race') hints(dt); else ui.hint('');
  const L = world.lampAt && nk > 0.2 ? world.lampAt(o.x, o.z) * nk : 0; lamp.intensity = L * 14; if (L) lamp.position.set(o.x, o.y + 3.6, o.z);
  if (state === 'garage') thumbs?.step(); const view = state === 'garage' ? tuner.scene : scene; if (post) { post.blur = drag && state === 'race' && !paused ? clamp((me.car.v - 28) / 42, 0, 1.1) + (me.car.nosT > 0 ? 0.45 : me.car.slingT > 0 ? 0.3 : 0) : 0; post.render(view, cam, dt); } else renderer.render(view, cam); last0 = 1;
  if (snapReq) { const f = snapReq; snapReq = null; ui.freeze(renderer.domElement); wipeIn = 3; requestAnimationFrame(() => setTimeout(() => { f(); last = performance.now(); }, 0)); } else if (wipeIn > 0 && --wipeIn === 0) ui.wipe(soft);
  // если медленно — снижаем чёткость, а не плавность
  if (raw < 0.2) fps += (1 / Math.max(raw, 0.001) - fps) * 0.03; if (now > 5000) tune(raw);
}
window.__g = { ui, cine, look, startCine, get cam() { return cam; }, get slow() { return slowK(); }, fx: () => fx, show(i, lat, yaw, cam) { SPOTS[trackId] = { i, lat, yaw, cam }; showroom(); }, get state() { return state; }, audio: audioDbg, orb, get me() { return me; }, get track() { return track; }, get racers() { return racers; }, get fps() { return fps; }, get raceT() { return raceT; }, renderer, net, get gfx() { return { ...gfx, quality, fx: !post?.low, bad: bench.bad, f: bench.f, info: gfxInfo() }; }, get pr() { return pr; }, get finished() { return finished; }, K, useItem, get mus() { return audioDbg.mus; }, get items() { return items; }, auto() { me.bot = drag ? new DragBot(0.9, 1) : new Bot(1, 0, 1); }, get world() { return world; }, get chill() { return chill; }, get drag() { return drag; }, get tuner() { return tuner; }, bonus };
ui.onSkip(skipIntro); ui.names = names; ui.gmode = gfx.mode; loadWorld(set); showroom(); menuMain(); requestAnimationFrame(frame); document.fonts?.load('20px Dela');
if (Q.get('room')) { codeIn = Q.get('room').toUpperCase(); history.replaceState(null, '', location.pathname); joinRoom(codeIn); } else if (net.saved()) joinRoom('', net.saved()); else if (sessionStorage.tougeRoom) { codeIn = sessionStorage.tougeRoom; net.stay(''); joinRoom(codeIn); } else if (Q.has('go')) startSolo();
