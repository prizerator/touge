// Мир: собирает небо, рельеф, дорогу, реквизит, растительность, погоду; управляет настроением и светом.
import * as THREE from 'three';
import { Ctx, roadIndex, shared, Geo, PRIM, M4, PHONE } from './world/util.js';
import { analyze, buildTerrain, biomeUniforms } from './world/terrain.js';
import { buildSky } from './world/sky.js';
import { buildRoad, buildRails } from './world/road.js';
import { buildProps, planProps, signAtlas } from './world/props.js';
import { buildVeg } from './world/veg.js';
import { buildDream } from './world/dream.js';
import { buildTunnels } from './world/tunnel.js';
import { buildBeasts } from './world/beasts.js';
import { buildCircuit } from './world/circuit.js';
import { buildStrip } from './world/strip.js';
import { createParking } from './world/parking.js';
import { buildWeather } from './world/weather.js';

const K = (s) => new THREE.Color(s);
// sky: зенит, середина, низ, горизонт; dir — солнце в небе, ld — откуда светит
const TIME = {
  day: { sky: ['#1c5fc4', '#4a9cec', '#a3d8f8', '#dff2fa'], haze: '#b9dcf0', hazeSun: '#d6ebf2', dir: [0.55, 0.62, 0.1], ld: [0.62, 0.95, 0.35], sun: '#fff0d2', si: 3.7, hs: '#b4d6ff', hg: '#8f946e', hi: 1.75, disk: '#fffbe8', dr: 0.032, glow: '#5a5848', ridge: '#3f7f96', cl: ['#ffffff', '#d3e6f8', '#8fb4dc'], cir: 0.55, rim: '#fff2c8', shade: '#6f86b8', seaL: '#ffffff', seaD: '#a9cbe6', sea: 0.75, fog: 1 / 900, night: 0 },
  sunset: { sky: ['#31287c', '#b04a8e', '#ff7c50', '#ffd078'], haze: '#ea8a7c', hazeSun: '#ffc868', dir: [0.66, 0.115, -0.74], ld: [0.72, 0.5, -0.42], sun: '#ff9a4e', si: 4.2, hs: '#b592e0', hg: '#b5706a', hi: 1.85, disk: '#fff3c4', dr: 0.058, glow: '#ff8a3a', ridge: '#5b3a78', cl: ['#ffd0a0', '#f08a88', '#8f5a9e'], cir: 0.8, rim: '#ffb454', shade: '#8a5aa0', seaL: '#ffc79a', seaD: '#c0709a', sea: 0.85, fog: 1 / 820, night: 0.5 },
  dawn: { sky: ['#5578c0', '#a9b4e2', '#ffc2bc', '#ffeab4'], haze: '#f2c6c4', hazeSun: '#ffe2a0', dir: [0.86, 0.13, -0.4], ld: [0.85, 0.55, -0.1], sun: '#ffcf98', si: 3.2, hs: '#b6c6f4', hg: '#c79a96', hi: 2.0, disk: '#fff8dc', dr: 0.052, glow: '#ffb070', ridge: '#7f86b4', cl: ['#fff2dc', '#ffc0b6', '#a99fd0'], cir: 0.7, rim: '#ffe0a0', shade: '#8a88c4', seaL: '#fff2e0', seaD: '#e6b0bc', sea: 0.95, fog: 1 / 540, night: 0.42 },
  night: { sky: ['#01010a', '#040821', '#0e1744', '#33285a'], haze: '#0d1130', hazeSun: '#2c3468', dir: [0.56, 0.36, -0.75], ld: [0.6, 0.75, -0.3], sun: '#b4ccff', si: 0.62, hs: '#4660c4', hg: '#2c2760', hi: 0.4, disk: '#fbf6e0', dr: 0.06, glow: '#6a84d8', ridge: '#070a24', cl: ['#5a6cae', '#1a2458', '#0c1030'], cir: 0.35, rim: '#9ab6ff', shade: '#3f4b8c', seaL: '#3a529a', seaD: '#0c1636', sea: 0.35, fog: 1 / 850, night: 1 },
};
// g — во что уводим цвет, m — насколько, l — яркость солнца, a — рассеянный свет
const WEATHER = {
  clear: { cov: 0, m: 0, l: 1, a: 1, fog: 1, lay: 0, wet: 0, wind: 1, valley: 0.72, ca: 1, dark: 1 },
  rain: { cov: 1, m: 0.72, l: 0.3, a: 1.12, fog: 3.4, lay: 0.10, wet: 1, wind: 1.7, valley: 0.95, ca: 0, dark: 0.72 },
  storm: { cov: 1, m: 0.8, l: 0.2, a: 1.0, fog: 4.2, lay: 0.14, wet: 1, wind: 3.6, valley: 0.95, ca: 0, dark: 0.5 },
  fog: { cov: 0.75, m: 0.5, l: 0.45, a: 1.15, fog: 10.5, lay: 0.32, wet: 0.25, wind: 0.6, valley: 1, ca: 0, dark: 0.95 },
  snow: { cov: 0.8, m: 0.5, l: 0.5, a: 1.12, fog: 4.6, lay: 0.08, wet: 0.12, wind: 1.1, valley: 0.95, ca: 0.25, dark: 0.95 },
};
const GREY = { day: '#93a5b8', sunset: '#8a7590', dawn: '#a3a3b2', night: '#141d3c' };
const BIO = { sakura: { litter: '#ffb7d0', p: ['#ffc4da', '#ff9cc2'], leafy: 0 }, autumn: { litter: '#d9572a', p: ['#ff6a2a', '#ffc53a'], leafy: 1 }, snow: { litter: '#c9d2e0', p: ['#ffffff', '#dfe8ff'], leafy: 0 } };

// виадук в долине и ночной поезд с огоньками
function buildTrain(ctx, group, track, A, mat) {
  const X = A.x1 + 40, z0 = A.z0 + 100, z1 = A.z1 - 100, Y = (z) => A.a - 58 + A.b * z, L = z0 - z1, sl = Math.atan(A.b), G = new Geo(), T = new Geo(), B = PRIM.box, zc = (z0 + z1) / 2;
  G.add(B, M4(X, Y(zc) - 1.2, zc, 5, 2.2, L / Math.cos(sl), -sl), '#8d8890'); for (let z = z0; z > z1; z -= 34) { G.add(B, M4(X, Y(z) - 34, z, 3.2, 65, 3.6), '#837e88'); G.add(B, M4(X, Y(z) - 3.6, z, 4.4, 3, 9), '#837e88'); } for (let z = z0; z > z1; z -= 68) G.add(B, M4(X - 2.3, Y(z) + 3, z, 0.25, 7, 0.25), '#4a4650');
  for (let k = 0; k < 6; k++) { const z = k * 19.4; T.add(B, M4(0, 2.1, z, 3, 3.0, 18.6), k % 5 ? '#e9e3d6' : '#f2ece0'); T.add(B, M4(0, 1.1, z, 3.06, 0.7, 18.6), '#c8362e'); T.add(B, M4(0, 3.75, z, 2.7, 0.35, 18.2), '#6d6a74'); for (let w = 0; w < 7; w++) T.add(B, M4(0, 2.55, z - 7.6 + w * 2.53, 3.08, 1.05, 1.7), '#ffd994', 3.2); } T.add(B, M4(0, 2.4, -9.4, 2.2, 1, 0.2), '#fff4d0', 5);
  const via = new THREE.Mesh(G.build(), mat), tr = new THREE.Mesh(T.build(), mat); via.matrixAutoUpdate = false; via.renderOrder = tr.renderOrder = 19; tr.rotation.x = -sl; group.add(via, tr); const run = L + 500;
  return { update(t) { const z = z0 + 100 - (t * 27) % run; tr.position.set(X, Y(z) - 0.1, z); tr.visible = z > z1 && z < z0 - 120; } };
}

export function createWorld(scene, renderer, track, opt = {}) {
  if (track.style === 'parking') return createParking(scene, renderer, track, opt);
  const low = opt.quality === 'low', ctx = new Ctx(low), U = ctx.U, group = new THREE.Group(), road = roadIndex(track), bio = BIO[track.biome], bu = biomeUniforms(track.biome); group.name = 'world';
  const oldFog = scene.fog, oldBg = scene.background; renderer.shadowMap.enabled = true;
  scene.fog = new THREE.Fog('#ffffff', 40, 2500); scene.background = new THREE.Color();
  const A = analyze(track, road), plan = planProps(ctx, track, A, road), sky = buildSky(ctx, group, track, A), S = sky.S;
  const terrain = buildTerrain(ctx, group, track, A, bu, bio.litter), ribbon = buildRoad(ctx, group, track, A, bu, bio.litter);
  const propMat = ctx.toon('prop', { vertexColors: true, map: shared('signs' + track.id, () => signAtlas(track)), alphaTest: 0.5, side: THREE.DoubleSide }, { vPars: 'attribute float aEmit;varying float vEm;', vEnd: 'vEm=aEmit;', fPars: 'varying float vEm;', color: 'gEmit=vEm;diffuseColor.rgb*=.86+.28*texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*1.4)/3.3).r;diffuseColor.rgb=mix(diffuseColor.rgb,SNOWC,uSnow*smoothstep(.55,.85,wN.y)*step(gEmit,.5))*(1.-uWet*.2);', out: 'outgoingLight+=diffuseColor.rgb*gEmit*(.1+uNightK*1.05);' });
  const rails = buildRails(ctx, group, track, propMat), props = buildProps(ctx, group, track, A, road, propMat, plan), veg = buildVeg(ctx, group, track, A, bu, road), wx = buildWeather(ctx, group, track), train = buildTrain(ctx, group, track, A, propMat), extra = [track.pts.some((p) => p.br) && buildDream(ctx, group, track, A, propMat), track.pts.some((p) => p.tn) && buildTunnels(ctx, group, track, A, propMat), buildBeasts(ctx, group, track, A), track.style === 'circuit' && buildCircuit(ctx, group, track, A, road, propMat), track.drag && buildStrip(ctx, group, track, A, propMat)].filter(Boolean);

  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#888', 1.5), SZ = low ? 26 : 34, MAP = low || PHONE ? 1024 : 2048; sun.castShadow = true; sun.shadow.mapSize.set(MAP, MAP);
  Object.assign(sun.shadow.camera, { left: -SZ, right: SZ, top: SZ, bottom: -SZ, near: 1, far: 230 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.camera.updateProjectionMatrix(); group.add(sun, sun.target, hemi); scene.add(group);

  let time = 'day', weather = 'clear', wind = 1, flashT = 0, nextBolt = 5, baseSun = 1, baseHemi = 1, t = 0, fi = 0, lampTick = 0, see = 0, first = true, wasRain = false, nextMet = 4, inT = false; const L = new THREE.Vector3(), Lx = new THREE.Vector3(), Ly = new THREE.Vector3(), c = new THREE.Vector3(), pc = new THREE.Vector3(), vel = new THREE.Vector3(), fwd = new THREE.Vector3(), g1 = new THREE.Color(), q = new THREE.Color();
  const lampD = new Float32Array(ctx.nLamp), lampI = new Int32Array(ctx.nLamp);
  const api = { wet: 0, nightK: 0, sun, trees: veg.trees, setMood, setSeeThrough: (k) => { see = Math.min(1, Math.max(0, +k || 0)); }, lampAt: (x, z) => ctx.field.ground(x, z), breakRail: rails.break, resetRails: rails.reset, update, dispose };

  function setMood(tm, we) { inT = false;
    const snowB = track.biome === 'snow'; time = TIME[tm] ? tm : 'day'; weather = WEATHER[we] ? we : 'clear'; const T = TIME[time], W = WEATHER[weather], bliz = snowB && weather === 'storm'; g1.set(GREY[time]).multiplyScalar(W.dark); const night = time === 'night';
    const set = (u, col, k = 1) => u.value.set(col).lerp(q.copy(g1).multiplyScalar(k), W.m);
    const lift = weather === 'fog' || weather === 'snow' ? 1.45 : 1; set(U.uSky0, T.sky[0], 0.55 * lift); set(U.uSky1, T.sky[1], 0.75 * lift); set(U.uSky2, T.sky[2], 1.0 * lift); set(U.uSky3, T.sky[3], 1.25 * lift); set(U.uFogCol, T.haze, 1.1 * lift); set(U.uFogSun, T.hazeSun, 1.25 * lift);
    U.uSunDir.value.fromArray(T.dir).normalize(); U.uSunCol.value.set(T.sun).multiplyScalar(night ? 0.55 * W.l : 1.0 * W.l); U.uFogD.value = T.fog * W.fog * (night && W.fog > 1 ? 0.85 : 1); U.uFogP.value.set(A.a - (weather === 'clear' ? 88 : 72), A.b, W.valley); U.uLay.value = W.lay;
    wind = U.uWind.value = W.wind; U.uRim.value.set(T.rim).multiplyScalar(1.5 * W.l); U.uShade.value.set(T.shade).lerp(q.set('#8a93ad'), W.m * 0.6);
    const storm = weather === 'storm'; api.nightK = U.uNightK.value = night ? 1 : Math.max(T.night, storm ? 0.45 : weather === 'rain' ? 0.25 : weather === 'fog' ? 0.2 : 0); api.wet = U.uWet.value = bliz ? 0.15 : snowB && W.wet < 0.5 ? 0.1 : W.wet; U.uSnow.value = snowB ? 1 : weather === 'snow' ? 0.8 : 0;
    S.uCov.value = W.cov; S.uDeckA.value.copy(g1).multiplyScalar(0.62 * lift); S.uDeckB.value.copy(g1).multiplyScalar(1.15 * lift).lerp(q.set(T.sky[2]), 0.12); S.uStar.value = night ? 1 : 0; S.uMoon.value = night ? 1 : 0; S.uDisk.value.set(T.disk).multiplyScalar(night ? 1 : 1.25); S.uDiskR.value = T.dr; S.uGlow.value.set(T.glow).multiplyScalar(W.l); S.uCirr.value = T.cir;
    S.uCL.value.set(T.cl[0]); S.uCM.value.set(T.cl[1]); S.uCD.value.set(T.cl[2]); S.uCA.value = W.ca; set(S.uRidge, T.ridge, 0.6); S.uRidgeHaze.value = weather === 'clear' ? 0 : weather === 'fog' ? 0.95 : 0.6; S.uFuji.value = weather === 'clear' ? 1 : weather === 'snow' ? 0.35 : 0; set(S.uSeaL, T.seaL, 1.5 * lift); set(S.uSeaD, T.seaD, 0.9 * lift); U.uMist.value.copy(S.uSeaD.value).lerp(S.uSeaL.value, 0.4); S.uSeaA.value = weather === 'clear' ? T.sea : 0.9; S.uCity.value = night ? (weather === 'clear' ? 1 : weather === 'fog' ? 0 : 0.35) : 0; sky.city.visible = S.uCity.value > 0;
    sun.color.set(T.sun).lerp(q.set('#c4d0e4'), W.m * 0.7); baseSun = T.si * W.l; hemi.color.set(T.hs).lerp(q.copy(g1).multiplyScalar(1.7), W.m * 0.5); hemi.groundColor.set(T.hg).lerp(q.copy(g1), W.m * 0.4); baseHemi = T.hi * W.a * (snowB || weather === 'snow' ? 0.92 : 1); sun.intensity = baseSun; hemi.intensity = baseHemi;
    L.fromArray(T.ld).normalize(); Lx.set(0, 1, 0).cross(L).normalize(); Ly.crossVectors(L, Lx); sun.shadow.intensity = weather === 'clear' ? 0.92 : 0.6;
    scene.background.copy(U.uFogCol.value); scene.fog.color.copy(U.uFogCol.value); scene.fog.near = 10; scene.fog.far = 1.7 / U.uFogD.value;
    const isRain = weather === 'rain' || (storm && !bliz), isSnow = weather === 'snow' || bliz || (snowB && weather !== 'rain'); wx.rain.visible = wx.splash.visible = isRain; wx.snow.visible = isSnow; wx.uAmt.value = isSnow && weather === 'clear' ? 0.55 : 1; wx.petals.visible = !snowB && weather !== 'snow'; wx.uPCol.value.set(bio.p[0]); wx.uPCol2.value.set(bio.p[1]); wx.uLeafy.value = bio.leafy; wx.snow.geometry.instanceCount = (low ? 1300 : 3400) * (weather === 'clear' ? 0.3 : 1) | 0;
    wx.fly.visible = night && !isRain && weather !== 'snow' && !bliz; wx.uIce.value = snowB ? 1 : 0; wx.birds.visible = false && !night && !isRain && !bliz; wx.gust.visible = weather !== 'fog'; wx.mist.material.uniforms.uMistA.value = weather === 'clear' ? (night ? 0.34 : 0.55) : 0.7; S.uBow.value = weather === 'clear' && !night && (wasRain || time === 'dawn') ? (wasRain ? 1 : 0.45) : 0; wasRain = isRain; S.uMet.value.w = 0; nextMet = 2;
    const D = scene.userData; (D.sunDir || (D.sunDir = new THREE.Vector3())).copy(U.uSunDir.value); (D.sunCol || (D.sunCol = new THREE.Color())).set(night ? T.rim : T.hazeSun); D.sunK = (night ? 0.1 : time === 'day' ? 0.5 : 1) * (weather === 'clear' ? 1 : weather === 'fog' ? 0.35 : 0); D.time = time; D.weather = weather;
    flashT = 0; U.uFlash.value = 0; S.uBolt.value.z = 0; nextBolt = 2.5; first = true;
  }

  function update(dt, camera, focus) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1); t += dt; U.uTime.value = t % 7200; camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; c.set(e[12], e[13], e[14]); U.uCam.value.copy(c); if (camera.far < 6000) { camera.far = 6000; camera.updateProjectionMatrix(); }
    if (first || pc.distanceToSquared(c) > 400) { vel.set(0, 0, 0); first = false; } else if (dt > 0) { const k = 1 - Math.exp(-dt * 8); vel.x += ((c.x - pc.x) / dt - vel.x) * k; vel.y += ((c.y - pc.y) / dt - vel.y) * k; vel.z += ((c.z - pc.z) / dt - vel.z) * k; } pc.copy(c);
    U.uFocus.value.copy(focus); U.uSee.value += (see - U.uSee.value) * Math.min(1, dt * 5); if (Math.abs(see - U.uSee.value) < 0.01) U.uSee.value = see;
    fwd.set(-e[8], 0, -e[10]).normalize();
    // ближайшая точка дороги к фокусу
    { const P = track.pts; let b = 1e18, bi = fi, a = Math.max(0, fi - 20), z = Math.min(track.n - 1, fi + 20); for (let k = a; k <= z; k++) { const d = (P[k].x - focus.x) ** 2 + (P[k].z - focus.z) ** 2; if (d < b) { b = d; bi = k; } } if (b > 900) for (let k = 0; k < track.n; k++) { const d = (P[k].x - focus.x) ** 2 + (P[k].z - focus.z) ** 2; if (d < b) { b = d; bi = k; } } fi = bi; }
    // тень: центр чуть впереди машины, привязка к текселю в осях света
    { const px = focus.x + fwd.x * 20, py = focus.y, pz = focus.z + fwd.z * 20, tx = SZ * 2 / MAP; let u = Lx.x * px + Lx.y * py + Lx.z * pz, v = Ly.x * px + Ly.y * py + Ly.z * pz; const w = L.x * px + L.y * py + L.z * pz; u = Math.round(u / tx) * tx; v = Math.round(v / tx) * tx; sun.target.position.set(Lx.x * u + Ly.x * v + L.x * w, Lx.y * u + Ly.y * v + L.y * w, Lx.z * u + Ly.z * v + L.z * w); sun.position.copy(sun.target.position).addScaledVector(L, 110); }
    // молнии
    if (weather === 'storm') { nextBolt -= dt; if (nextBolt < 0) { nextBolt = 3 + Math.random() * 7; flashT = 1; S.uBolt.value.set(Math.random() * 2.4 - 0.5 + Math.atan2(fwd.x, -fwd.z), Math.random(), 1); } flashT = Math.max(0, flashT - dt * 2.4); const f = flashT * (0.55 + 0.45 * Math.sin(flashT * 26)); U.uFlash.value = f; S.uBolt.value.z = flashT > 0.35 ? f : 0; hemi.intensity = baseHemi * (1 + f * 1.1); }
    // ближайшие фонари
    if (--lampTick <= 0) { lampTick = 6; const n = ctx.nLamp, l = props.lamps; for (let k = 0; k < n; k++) { lampD[k] = 1e9; lampI[k] = -1; } for (let j = 0; j < l.length; j++) { const dx = l[j][0] - c.x - fwd.x * 35, dz = l[j][2] - c.z - fwd.z * 35, d = dx * dx + dz * dz; for (let k = 0; k < n; k++) if (d < lampD[k]) { for (let m = n - 1; m > k; m--) { lampD[m] = lampD[m - 1]; lampI[m] = lampI[m - 1]; } lampD[k] = d; lampI[k] = j; break; } } for (let k = 0; k < n; k++) { const v = U.uLamp.value[k]; if (lampI[k] < 0) v.w = 0; else { const a = l[lampI[k]], f = Math.sqrt(lampD[k]); v.set(a[0], a[1], a[2], a[3] * 1.35 * Math.min(1, Math.max(0, (160 - f) / 50))); } } }
    if (S.uStar.value > 0 && weather === 'clear') { const m = S.uMet.value; if (m.w > 0) m.w = Math.max(0, m.w - dt * 1.1); else if ((nextMet -= dt) < 0) { nextMet = 3 + Math.random() * 8; m.set(Math.atan2(fwd.x, -fwd.z) + (Math.random() - 0.5) * 1.6, 0.3 + Math.random() * 0.4, Math.random() < 0.5 ? 1 : -1, 1); } }
    { const fd = U.uFogD.value, far = Math.min(1500, 2.1 / fd), half = Math.atan(1 / camera.projectionMatrix.elements[0]); terrain.update(c.x, c.z, Math.max(420, far * 1.3)); ribbon.update(c.x, c.z, Math.min(far, 900)); props.update(c.x, c.z, Math.min(far, low ? 420 : 700)); for (const e of extra) e.update(c.x, c.z, Math.min(far, 700)); veg.update(c.x, c.z, fwd.x, fwd.z, half, Math.min(low ? 420 : 950, 1.35 / fd)); } train.update(t);
    { const T = !!track.pts[fi]?.tn; if (T !== inT) { inT = T; for (const m of [wx.rain, wx.splash, wx.snow, wx.petals, wx.fly, wx.mist, wx.gust]) if (T) { m.userData.on = m.visible; m.visible = false; } else m.visible = m.userData.on ?? m.visible; } } // в туннеле ни дождя, ни снега
    rails.update(dt, A.ht); wx.update(dt, t, wind, vel.x, vel.y, vel.z, fi, c.x, c.z, fwd.x, fwd.z);
  }

  function dispose() { scene.remove(group); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); sun.shadow.map?.dispose(); sun.dispose(); for (const d of ctx.disp) d.dispose(); scene.fog = oldFog; scene.background = oldBg; }
  setMood(opt.time || 'sunset', opt.weather || 'clear'); return api;
}
