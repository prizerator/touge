// Подземная парковка: зал с низким потолком, колонны, лампы с отражением в полу, машины на местах, покрышки в поворотах.
// Возвращает то же, что createWorld.
import * as THREE from 'three';
import { Ctx, Geo, PRIM, M4, rng, frame, roadIndex, shared, OUT } from './util.js';
import { sweep } from './dream.js';
import { edgeWalls } from './circuit.js';
import { signAtlas, RECT, AT, AH } from './props.js';

// a, b — цвета ламп; hz — дымка вдали; s — свет сверху; h — рассеянный; w — что видно в окнах под потолком
const MOOD = {
  day: { a: '#d8f4ff', b: '#7fe9dc', hz: '#3d5f6e', s: 2.2, h: 1.5, w: '#bfe6ff' },
  sunset: { a: '#ffc27a', b: '#ff6f9c', hz: '#5a2f4e', s: 1.9, h: 1.25, w: '#ff9a55' },
  dawn: { a: '#ffe1b8', b: '#b9a2ff', hz: '#55486e', s: 2.0, h: 1.35, w: '#ffc9b8' },
  night: { a: '#ff4fa8', b: '#3fd6ff', hz: '#1c1440', s: 1.5, h: 0.8, w: '#2b3a86' },
};
const CELL = 8, ZONE = 'float zone(vec2 p){return smoothstep(-.25,.25,sin(p.x*.047+1.)+sin(p.y*.061));}';

export function createParking(scene, renderer, track, opt = {}) {
  const low = opt.quality === 'low', ctx = new Ctx(low), U = ctx.U, group = new THREE.Group(), road = roadIndex(track), R = rng(83), P = track.pts, N = track.n - 1, y0 = P[0].y, H = track.ceil; group.name = 'world';
  const oldFog = scene.fog, oldBg = scene.background; renderer.shadowMap.enabled = true; scene.fog = new THREE.Fog('#ffffff', 20, 300); scene.background = new THREE.Color();
  const sn = (v, f) => f(v / CELL) * CELL, X0 = sn(track.box[0] - 24, Math.floor), X1 = sn(track.box[1] + 24, Math.ceil), Z0 = sn(track.box[2] - 24, Math.floor), Z1 = sn(track.box[3] + 24, Math.ceil), W = X1 - X0, D = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  const off = (x, z) => { const r = road(x, z, 48); return r.p ? r.d - r.p.hw : 40; };
  const uA = { value: new THREE.Color() }, uB = { value: new THREE.Color() }, uWin = { value: new THREE.Color() }, tint = { uA, uB };
  const tubes = []; for (let x = X0 + CELL / 2; x < X1; x += CELL) for (let z = Z0 + CELL / 2; z < Z1; z += CELL) { tubes.push([x, z]); ctx.field.add(x, y0 + H - 0.6, z, 0.34, H - 0.6); }

  const mat = ctx.toon('pkprop', { vertexColors: true, map: shared('signs' + track.id, () => signAtlas(track)), alphaTest: 0.5, side: THREE.DoubleSide }, { vPars: 'attribute float aEmit;varying float vEm;', vEnd: 'vEm=aEmit;', fPars: 'varying float vEm;', color: 'gEmit=vEm;diffuseColor.rgb*=.84+.32*texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*1.4)/3.3).r;', out: 'outgoingLight+=diffuseColor.rgb*gEmit*(.1+uNightK*1.05);' });
  const add = (g, m, o = 3) => { const q = new THREE.Mesh(g, m); q.renderOrder = o; q.matrixAutoUpdate = false; group.add(q); return q; };

  // пол: стёртый бетон, разметка мест, отражение ламп
  { const s = low ? 4 : 2, g = new THREE.PlaneGeometry(W, D, W / s, D / s).rotateX(-Math.PI / 2).translate(cx, y0 - 0.015, cz), q = g.attributes.position, L = new Float32Array(q.count), F = new Float32Array(q.count); for (let k = 0; k < q.count; k++) { L[k] = ctx.field.ground(q.getX(k), q.getZ(k)) * 0.55; F[k] = off(q.getX(k), q.getZ(k)); } g.setAttribute('aLm', new THREE.BufferAttribute(L, 1)); g.setAttribute('aD', new THREE.BufferAttribute(F, 1));
    const m = ctx.toon('pkfloor', {}, { uniforms: tint, vPars: 'attribute float aD;varying float vD;', vEnd: 'vD=aD;', fPars: 'varying float vD;uniform vec3 uA,uB;' + ZONE,
      color: `vec4 a=texture2D(uNoise,vWP.xz/27.),b=texture2D(uNoise,vWP.xz/3.7);float on=smoothstep(1.2,-.6,vD);vec3 c=mix(vec3(.30,.31,.35),vec3(.42,.42,.45),smoothstep(.3,.7,a.r*.6+b.r*.4));c=mix(c,c*vec3(.36,.37,.44),on);c*=.93+.14*texture2D(uNoise,vWP.xz/.8).b;c*=1.-.4*smoothstep(.80,.93,texture2D(uNoise,vWP.zx/vec2(13.,19.)).a);
vec2 u=vec2(abs(fract(vWP.x/2.6667)-.5)*2.6667,abs(fract(vWP.z/16.)-.5)*16.);float slot=step(1.27,u.x)*step(2.6,u.y)*step(u.y,7.7)*smoothstep(3.2,3.6,vD)*step(.36,b.r);c=mix(c,vec3(.88,.86,.78),slot*.8);diffuseColor.rgb=c;`,
      out: `{vec3 v=normalize(vWP-uCam);float ry=max(.02,-v.y);vec2 h=vWP.xz+v.xz*(${(H - 0.45).toFixed(2)}/ry);vec2 q=abs(fract(h/8.)-.5)*8.;float bl=.10+.05*length(h-vWP.xz)+.25*texture2D(uNoise,vWP.xz/5.).r;float t=smoothstep(.16+bl,.16,q.x)*smoothstep(2.1+bl*3.,2.0,q.y);float fr=.10+.75*pow(1.-ry,4.);float w=.55+.45*smoothstep(.45,.6,texture2D(uNoise,vWP.xz/9.).r);outgoingLight+=mix(uA,uB,zone(h))*t*fr*w*exp(-length(h-uCam.xz)*.011)*.85;}` });
    add(g, m, 4).receiveShadow = true; }
  // потолок и балки
  { const g = new THREE.PlaneGeometry(W, D, W / 4, D / 4).rotateX(Math.PI / 2).translate(cx, y0 + H, cz), q = g.attributes.position, L = new Float32Array(q.count).fill(0.16); g.setAttribute('aLm', new THREE.BufferAttribute(L, 1)); add(g, ctx.toon('pkceil', { side: THREE.DoubleSide }, { uniforms: tint, fPars: 'uniform vec3 uA,uB;' + ZONE, color: 'float a=texture2D(uNoise,vWP.xz/9.).r;vec2 q=abs(fract(vWP.xz/8.)-.5)*8.;float gl=exp(-q.x*q.x*.5)*exp(-max(0.,q.y-2.)*1.2);diffuseColor.rgb=vec3(.20,.20,.25)*(.8+.4*a)+mix(uA,uB,zone(vWP.xz))*gl*.42;' })); }
  { const G = new Geo(); for (let z = Z0; z <= Z1; z += CELL) G.add(PRIM.box, M4(cx, y0 + H - 0.2, z, W, 0.4, 0.5), '#565a6a'); const pc = ['#c8452f', '#8a93a6', '#3c8a78']; for (let x = X0 + 1.6, k = 0; x < X1; x += CELL * 2, k++) { G.add(PRIM.box, M4(x, y0 + H - 0.5, cz, 0.16, 0.16, D), pc[k % 3]); if (k % 2) G.add(PRIM.box, M4(x + 0.7, y0 + H - 0.42, cz, 0.7, 0.36, D), '#9aa2b2'); }
    // стены: цветная полоса, окна-щели под потолком
    for (const [x, z, w, d] of [[cx, Z0, W, 0.4], [cx, Z1, W, 0.4], [X0, cz, 0.4, D], [X1, cz, 0.4, D]]) { G.add(PRIM.box, M4(x, y0 + H / 2, z, w, H, d), '#7c8092'); G.add(PRIM.box, M4(x, y0 + 0.65, z, w + 0.06, 1.3, d + 0.06), '#2f6f86'); G.add(PRIM.box, M4(x, y0 + 1.42, z, w + 0.08, 0.16, d + 0.08), '#ffd23f', 0.3); }
    add(G.build(), mat).receiveShadow = true;
    const V = new Geo(); for (let x = X0 + 8; x < X1; x += CELL) for (const z of [Z0 + 0.25, Z1 - 0.25]) V.add(PRIM.box, M4(x + 0.0, y0 + H - 1.25, z, 5, 0.7, 0.1)); for (let z = Z0 + 8; z < Z1; z += CELL) for (const x of [X0 + 0.25, X1 - 0.25]) V.add(PRIM.box, M4(x, y0 + H - 1.25, z, 0.1, 0.7, 5));
    add(V.build(), ctx.shader('varying vec3 vWP;void main(){vWP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', `varying vec3 vWP;uniform vec3 uWin;void main(){gl_FragColor=vec4(applyFog(uWin*1.25,vWP),1.);${OUT}}`, { uniforms: { uWin } })); }
  // лампы
  { const g = new Geo(), T = new THREE.InstancedMesh(g.add(PRIM.box, M4(0, 0, 0, 0.3, 0.12, 4)).build(), ctx.shader('varying vec3 vWP;void main(){vec4 q=instanceMatrix*vec4(position,1.);vWP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', `varying vec3 vWP;uniform vec3 uA,uB;${ZONE}void main(){vec3 c=mix(uA,uB,zone(vWP.xz));gl_FragColor=vec4(applyFog(mix(c,vec3(1.),.45)*2.1,vWP),1.);${OUT}}`, { uniforms: tint }), tubes.length); tubes.forEach(([x, z], k) => T.setMatrixAt(k, M4(x, y0 + H - 0.5, z))); T.frustumCulled = false; T.renderOrder = 3; group.add(T); }
  // колонны: жёлто-чёрный низ, цветной пояс
  { const g = new Geo(), M = [], C = [], z = ['#ff5d8f', '#35c9e8', '#ffc53a', '#8f7bff'], c = new THREE.Color(); g.add(PRIM.box, M4(0, H / 2, 0, 0.9, H, 0.9), '#a3a7b5'); for (let k = 0; k < 5; k++) g.add(PRIM.box, M4(0, 0.12 + k * 0.24, 0, 0.96, 0.24, 0.96), k % 2 ? '#1c1c26' : '#ffcf2e', 0.08); g.add(PRIM.box, M4(0, 2.3, 0, 0.94, 0.9, 0.94), '#e8e8f0', 0.12);
    for (let x = X0 + CELL; x < X1; x += CELL) for (let q = Z0 + CELL; q < Z1; q += CELL) if (off(x, q) > 3.4) { M.push(M4(x, y0, q)); C.push(z[(Math.floor(x / 40) + Math.floor(q / 40) * 3 & 3)]); }
    const b = g.build(); b.attributes.aLm.array.fill(0.3); const im = new THREE.InstancedMesh(b, mat, M.length); M.forEach((m, k) => { im.setMatrixAt(k, m); im.setColorAt(k, c.set(C[k]).lerp(new THREE.Color('#fff'), 0.45)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = 3; group.add(im); }
  // машины на местах
  { const g = new Geo(), M = [], C = [], c = new THREE.Color(), pal = ['#e8443a', '#f2f0ea', '#2f6fd0', '#22242e', '#ffb52e', '#6fb8a0', '#8d93a3', '#b06ad8'], B = (x, y, z, a, b, d, col, e = 0, rx = 0) => g.add(PRIM.box, M4(x, y, z, a, b, d, rx), col, e);
    B(0, 0.52, 0, 1.7, 0.5, 4.2, '#ffffff'); B(0, 0.82, -1.35, 1.62, 0.14, 1.3, '#ffffff', 0, 0.06); B(0, 1.02, 0.35, 1.46, 0.5, 2.1, '#1b2030'); B(0, 1.3, 0.4, 1.36, 0.09, 1.6, '#ffffff'); for (const s of [-1, 1]) { B(s * 0.6, 0.62, -2.1, 0.36, 0.14, 0.06, '#fff6dc', 0.5); B(s * 0.6, 0.66, 2.1, 0.4, 0.14, 0.06, '#d8202c', 0.6); for (const z of [-1.3, 1.3]) g.add(PRIM.cyl, M4(s * 0.76, 0.31, z, 0.31, 0.22, 0.31, 0, 0, Math.PI / 2), '#15151c'); }
    for (let z = Z0 + 8; z < Z1 - 4; z += 16) for (const [dz, r] of [[-5.2, 0], [5.2, Math.PI]]) for (let x = X0 + 1.333; x < X1 - 1; x += 2.6667) { const Z = z + dz + 0; if (Z < Z0 + 3 || Z > Z1 - 3 || R() > (low ? 0.3 : 0.52) || off(x, Z) < 6.4 || off(x, Z - 2) < 5 || off(x, Z + 2) < 5) continue; M.push(M4(x, y0, Z, 1, 0.95 + R() * 0.2, 1, 0, r + (R() < 0.2 ? Math.PI : 0) + (R() - 0.5) * 0.05)); C.push(pal[R() * 8 | 0]); }
    const b = g.build(); b.attributes.aLm.array.fill(0.3); const im = new THREE.InstancedMesh(b, mat, Math.max(1, M.length)); M.forEach((m, k) => { im.setMatrixAt(k, m); im.setColorAt(k, c.set(C[k])); }); im.count = M.length; im.castShadow = !low; im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = 3; group.add(im); }
  // бортики, покрышки, линии, стрелки, неоновые вывески
  { const G = new Geo(ctx.field), sign = (k, m, e) => { const g = new THREE.PlaneGeometry(1, 1), [a, b, w, h] = RECT[k], u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (a + 1 + u.getX(i) * (w - 2)) / AT, 1 - (b + 1 + (1 - u.getY(i)) * (h - 2)) / AH); G.add(g, m, '#ffffff', e, true); }, on = (p, l, m) => new THREE.Matrix4().multiplyMatrices(frame(p, l), m);
    edgeWalls(track, () => G, mat, group, ['#26262e', '#26262e', '#ffcf2e', '#26262e', '#26262e', '#e9e6de']);
    for (const sd of [-1, 1]) { sweep(G, P, 0, N, sd, [[-0.32, 0.004], [-0.14, 0.004]], '#ffe9a8', 0.35); sweep(G, P, 0, N, sd, [[1.72, 0.97], [1.72, 1.03]], sd > 0 ? '#ff4fa8' : '#3fd6ff', 0); }
    for (let i = 0; i < N; i++) { const p = P[i]; if (Math.abs(p.k) > 0.02 && i % 4 === 0) { const s = -Math.sign(p.k), m = on(p, s * (p.hw + 3), M4(0, 1.95, 0, 1.3, 1.3, 1, 0, -s * 0.5)); sign(p.k > 0 ? 'chevR' : 'chevL', m, 1.6); } if (Math.abs(p.k) < 0.004 && i % 12 === 6) { for (const s of [-1, 1]) G.add(PRIM.box, on(p, s * 0.5, M4(0, 0.006, 0.0, 0.28, 0.008, 1.7, 0, s * 0.62)), '#ffffff', 0.25); } }
    { const p = P[2]; for (let a = 0; a < 14; a++) for (let b = 0; b < 2; b++) G.add(PRIM.box, on(p, -6.5 + a, M4(0, 0.004, b - 0.5, 1, 0.008, 1)), (a + b) % 2 ? '#15151c' : '#f4f1ea', 0.1); sign('start', on(P[4], 0, M4(0, H - 0.95, 0, 9, 1.05, 1)), 2.2); for (const s of [-1, 1]) G.add(PRIM.post, on(P[4], s * (p.hw + 2.6), M4(0, H / 2, 0, 0.14, H, 0.14)), '#e0452f', 0.2); G.add(PRIM.box, on(P[4], 0, M4(0, H - 0.4, -0.1, p.hw * 2 + 5.2, 0.12, 0.12)), '#e0452f', 0.2); }
    const S = ['drift', 'ramen', 'yoru', 'onsen']; for (let k = 0, x = X0 + 16; x < X1 - 8; x += 24, k++) { sign(S[k % 4], M4(x, y0 + 2.75, Z0 + 0.4, 5, 2, 1), 2); sign(S[(k + 2) % 4], M4(x, y0 + 2.75, Z1 - 0.4, 5, 2, 1, 0, Math.PI), 2); } for (let k = 1, z = Z0 + 16; z < Z1 - 8; z += 24, k++) { sign(S[k % 4], M4(X0 + 0.4, y0 + 2.75, z, 5, 2, 1, 0, Math.PI / 2), 2); sign(S[(k + 1) % 4], M4(X1 - 0.4, y0 + 2.75, z, 5, 2, 1, 0, -Math.PI / 2), 2); }
    const q = add(G.build(), mat); q.receiveShadow = true; }

  const sun = new THREE.DirectionalLight('#fff', 1.5), hemi = new THREE.HemisphereLight('#fff', '#667', 1.2), SZ = low ? 18 : 26, MAP = low ? 1024 : 2048, L = new THREE.Vector3(0.28, 1, 0.2).normalize(); sun.castShadow = true; sun.shadow.mapSize.set(MAP, MAP); Object.assign(sun.shadow.camera, { left: -SZ, right: SZ, top: SZ, bottom: -SZ, near: 1, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.intensity = 0.7; sun.shadow.camera.updateProjectionMatrix(); group.add(sun, sun.target, hemi); scene.add(group);
  let t = 0; const c = new THREE.Vector3(), q = new THREE.Color();
  const api = { wet: 0, nightK: 1, sun, trees: [], setMood, setSeeThrough() {}, lampAt: (x, z) => ctx.field.ground(x, z), breakRail() {}, resetRails() {}, update, dispose };
  function setMood(tm) {
    const T = MOOD[tm] || MOOD.night; uA.value.set(T.a); uB.value.set(T.b); uWin.value.set(T.w); q.set(T.hz); for (const k of ['uFogCol', 'uSky0', 'uSky1', 'uSky2', 'uSky3', 'uMist', 'uShade']) U[k].value.copy(q); U.uFogSun.value.copy(q); U.uSunDir.value.copy(L); U.uSunCol.value.set(T.a).multiplyScalar(0.4); U.uRim.value.set(T.b);
    U.uFogD.value = 1 / 150; U.uFogP.value.set(-999, 0, 0); U.uLay.value = 0; U.uNightK.value = 1; U.uWet.value = U.uSnow.value = U.uFlash.value = 0; U.uLampCol.value.set(T.a).lerp(q.set(T.b), 0.35).multiplyScalar(0.8);
    sun.color.set(T.a).lerp(q.set('#ffffff'), 0.4); sun.intensity = T.s; hemi.color.set(T.a).lerp(q.set(T.b), 0.5); hemi.groundColor.set(T.b).multiplyScalar(0.5); hemi.intensity = T.h;
    scene.background.set(T.hz); scene.fog.color.set(T.hz); scene.fog.near = 8; scene.fog.far = 260;
    const S = scene.userData; (S.sunDir || (S.sunDir = new THREE.Vector3())).copy(L); (S.sunCol || (S.sunCol = new THREE.Color())).set(T.a); S.sunK = 0; S.time = tm; S.weather = 'clear';
  }
  function update(dt, camera, focus) {
    t += Math.min(Math.max(dt || 0, 0), 0.1); U.uTime.value = t % 7200; camera.updateMatrixWorld(); c.setFromMatrixPosition(camera.matrixWorld); U.uCam.value.copy(c); U.uFocus.value.copy(focus);
    const g = SZ * 2 / MAP * 4; sun.target.position.set(Math.round(focus.x / g) * g, y0, Math.round(focus.z / g) * g); sun.position.copy(sun.target.position).addScaledVector(L, 30);
  }
  function dispose() { scene.remove(group); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); sun.shadow.map?.dispose(); sun.dispose(); for (const d of ctx.disp) d.dispose(); scene.fog = oldFog; scene.background = oldBg; }
  setMood(opt.time || 'night'); return api;
}
