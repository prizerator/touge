import * as THREE from 'three';
import { CARS, PAINTS, OPTIONS, DEFAULT_CFG, NEONS, TINTS, RIMS, LIGHT_HEX, FLAME_HEX, cleanCfg } from './car/specs.js';
import { buildBody } from './car/body.js';
import { buildWheel } from './car/wheel.js';
import { drawAtlas } from './car/atlas.js';
import { Debris } from './car/debris.js';
import { NP, bodyMat, lineMat, depthMat, glassMat, coneMat, glowMat, neonMat, blobMat, flameMat } from './car/materials.js';
export { CARS, PAINTS, OPTIONS, DEFAULT_CFG, LIGHT_HEX, cleanCfg };

const HOOD = 1, BF = 2, BR = 3, ML = 4, MR = 5, FL = 6, FR = 7, POP = 8, DL = 9, DR = 10, TRUNK = 11, WING = 12, MUF = 13, KL = 14, KR = 15;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, num = v => Number.isFinite(v) ? v : 0, R = .31;
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), m3 = new THREE.Matrix4(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion();
const ident = () => Array.from({ length: NP }, () => new THREE.Matrix4());
// деталь, сторона, порог обычного урона, порог развала
const DROP = [[BF, 'f', .6, .06], [ML, 'l', .35, .1], [MR, 'rt', .35, .15], [BR, 'r', .6, .2], [HOOD, 'f', .8, .26], [WING, 'r', .78, .31], [TRUNK, 'r', .86, .36], [DL, 'l', .92, .42], [MUF, 'r', .5, .46], [DR, 'rt', .92, .52], [FL, 'l', .78, .58], [FR, 'rt', .78, .64]];
const WDROP = [[1, .55], [2, .68], [0, .8], [3, .92]];
const DEFAULT_ST = { speed: 0 };

export function createCar(cfg, opt = {}) {
  const groundAt = typeof opt.groundAt === 'function' ? opt.groundAt : null;
  const group = new THREE.Group(), chassis = new THREE.Group(); group.add(chassis);
  const U = { uPart: { value: ident() }, uDmg: { value: new THREE.Vector4(0, 0, 0, 0) }, uWreck: { value: 0 }, uBias: { value: new THREE.Vector2() }, uTube: { value: 0 }, uDim: { value: new THREE.Vector3(1, 2, 1.3) }, uLamp: { value: new Float32Array(8) }, uBroke: { value: new Float32Array(8) }, uNight: { value: 0 }, uNeon: { value: new THREE.Color(0) },
    uHead: { value: new THREE.Color(1, 1, 1) }, uFlame: { value: 0 }, uFlameC: { value: new THREE.Color(1, .4, .1) }, uTime: { value: 0 }, uTint: { value: new THREE.Vector4() }, uCham: { value: 0 }, uBox: { value: new THREE.Vector2(.9, 2.2) }, uFade: { value: 1 }, uWh: { value: new THREE.Vector3(.7, -1.3, 1.2) } };
  const Ud = { ...U, uBias: { value: new THREE.Vector2() }, uPart: { value: ident() }, uDmg: { value: new THREE.Vector4(0, 0, 0, 0) }, uWreck: { value: 0 }, uNeon: { value: new THREE.Color(0) }, uTube: { value: 0 } };
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = opt.texSize || 1024;
  const tex = new THREE.CanvasTexture(canvas); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mats = { body: bodyMat(U, tex), line: lineMat(U), depth: depthMat(U), glass: glassMat(U), wheel: bodyMat(U, null, false), wline: lineMat(U, false), cone: coneMat(U), glow: glowMat(U), neon: neonMat(U), blob: blobMat(U), flame: flameMat(U), dbody: bodyMat(Ud, tex), dline: lineMat(Ud), ddepth: depthMat(Ud) };
  mats.dbody.side = THREE.DoubleSide;
  const E = new THREE.BufferGeometry(), mk = (m, p) => { const o = new THREE.Mesh(E, m); p.add(o); return o; };
  const body = mk(mats.body, chassis), line = mk(mats.line, chassis), glass = mk(mats.glass, chassis), cone = mk(mats.cone, chassis), glow = mk(mats.glow, chassis), flame = mk(mats.flame, chassis);
  body.castShadow = body.receiveShadow = true; body.customDepthMaterial = mats.depth; glass.renderOrder = 2; cone.renderOrder = 4; glow.renderOrder = 5; flame.renderOrder = 6; cone.frustumCulled = glow.frustumCulled = flame.frustumCulled = false;
  const GX = 3, GZ = 6, pg = new THREE.PlaneGeometry(2, 2, GX - 1, GZ - 1).rotateX(-Math.PI / 2), unit = pg.attributes.position.array.slice(), neon = new THREE.Mesh(pg, mats.neon), blob = new THREE.Mesh(pg, mats.blob);
  blob.renderOrder = -1; neon.renderOrder = 1; neon.frustumCulled = blob.frustumCulled = false; pg.attributes.position.setUsage(THREE.DynamicDrawUsage); group.add(neon, blob);
  const mkw = () => { const w = new THREE.InstancedMesh(E, mats.wheel, 4), l = new THREE.InstancedMesh(E, mats.wline, 4); w.castShadow = w.receiveShadow = true; w.frustumCulled = l.frustumCulled = false; l.instanceMatrix = w.instanceMatrix; w.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return [w, l]; };
  const [wheels, wline] = mkw(), [dwheels, dwline] = mkw(); group.add(wheels, wline); for (let i = 0; i < 4; i++) { m1.makeScale(0, 0, 0); dwheels.setMatrixAt(i, m1); }

  let c = null, B = null, time = 0, pop = 0, aF = 0, aR = 0, steer = 0, roll = 0, pitch = 0, night = 0, speed = 0, brakeK = 0, wreck = 0, fl = 0, demo = 0, gap = 0, scrapGeo = null, dirtyGround = true, live = false, CB = null, room = null, roomKey = ''; const tc = new THREE.Color();
  const dmg = { f: 0, r: 0, l: 0, rt: 0 }, eff = { f: 0, r: 0, l: 0, rt: 0 }, bias = U.uBias.value, gone = new Uint8Array(NP), wgone = new Uint8Array(4), vel = new THREE.Vector3(), lastP = new THREE.Vector3(1e9, 0, 0), lastQ = new THREE.Quaternion(), neonBase = new THREE.Color(0);
  const debris = new Debris(groundAt), pivots = Array.from({ length: NP }, () => new THREE.Vector3()), partCache = new Map();

  // смаз спиц: полупрозрачный диск на каждом колесе, тем плотнее, чем быстрее оно крутится
  const SPOKE = { eight: .785, mesh: .5236, star: 1.2566, six: 1.0472 }, bA = new THREE.InstancedBufferAttribute(new Float32Array(4), 1), bg = new THREE.CircleGeometry(.197, 28).rotateY(Math.PI / 2); bg.setAttribute('aB', bA); let spinF = 0, spinR = 0;
  const bmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, n: U.uNight }, vertexShader: 'attribute float aB;varying vec2 p;varying float b;void main(){p=position.zy/.197;b=aB;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);if(b<.02)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'varying vec2 p;varying float b;uniform vec3 c;uniform float n;void main(){float r=length(p),a=atan(p.y,p.x);float s=.62+.16*sin(a*2.+1.)+.10*sin(r*26.);s*=mix(.55,1.,smoothstep(.15,.95,r));gl_FragColor=vec4(c*s*(1.-.45*n),b*.82*smoothstep(.12,.3,r)*smoothstep(1.,.96,r));\n#include <colorspace_fragment>\n}' });
  const blur = new THREE.InstancedMesh(bg, bmat, 4); blur.instanceMatrix = wheels.instanceMatrix; blur.frustumCulled = false; blur.renderOrder = 1; blur.visible = false; group.add(blur);
  function blurs() { const k = (w) => clamp((w - 26) / 45, 0, 1), f = k(spinF), r = k(spinR); blur.visible = f > .02 || r > .02; if (!blur.visible) return; bA.array[0] = bA.array[1] = f; bA.array[2] = bA.array[3] = r; bA.needsUpdate = true; }
  // подробный салон: включает только гараж, в заезде его нет
  function fit() { const k = CB ? [c.type, c.cabin, c.lever].join() : ''; if (k === roomKey) return; roomKey = k; if (room) { free(room); room = null; } if (CB) { room = CB.buildCabin(c, B.M, opt.low); chassis.add(room); } }
  let free = null; function cabin(mod) { CB = mod; if (mod) free = mod.freeCabin; const n = c; c = null; setConfig(n); }
  function setConfig(cfgIn) {
    const n = cleanCfg(cfgIn), key = x => [x.type, x.kit, x.wing].join(), wk = x => [x.wheel, x.rim, x.kit].join();
    const rebuild = !c || key(c) !== key(n), rewheel = !c || wk(c) !== wk(n), repaint = !c || rebuild || ['paint', 'accent', 'livery'].some(k => c[k] !== n[k]); if (c && c.flame !== n.flame) demo = 1.3;
    c = n;
    if (rebuild) {
      debris.clear(); for (const p of partCache.values()) if (p) { p.g.dispose(); p.gl.dispose(); } partCache.clear(); for (const o of [body, line, glass, cone, glow, flame]) if (o.geometry !== E) o.geometry.dispose();
      B = buildBody(c, !!CB); const { S, hl, yT } = B.M; body.geometry = B.body.geo; line.geometry = B.body.line; glass.geometry = B.glass.geo; B.glass.line.dispose();
      U.uDim.value.set(S.W, hl, S.H); U.uBox.value.set(S.W, hl); U.uWh.value.set(B.trackX, S.zF, S.zR); cone.geometry = coneGeo(B.heads); glow.geometry = glowGeo(B.heads, B.tails); flame.geometry = flameGeo(B.pipes);
      const zh = S.gh.z1 - .03, dz = S.doors[0][0]; pivots[HOOD].set(0, yT(zh), zh); pivots[BF].set(.7, .45, -hl + .5); pivots[BR].set(-.7, .48, hl - .5);
      pivots[ML].set(-S.W + .08, yT(zh) + .02, zh + .3); pivots[MR].set(S.W - .08, yT(zh) + .02, zh + .3); pivots[FL].set(-S.W + .1, .7, dz); pivots[FR].set(S.W - .1, .7, dz); pivots[DL].set(-S.W + .05, .6, dz); pivots[DR].set(S.W - .05, .6, dz);
      pivots[TRUNK].set(0, yT(S.gh.z4 + .05), S.gh.z4 + .05); pivots[WING].set(-.4, yT(hl - .1), hl - .1); pivots[MUF].set(.45, .22, hl - .8); pivots[KL].set(-B.trackX, .31, S.zF); pivots[KR].set(B.trackX, .31, S.zF);
      const P = pg.attributes.position, hx = S.W + 1.35, hz = hl + 1.25; for (let i = 0; i < P.count; i++) { P.setX(i, unit[i * 3] * hx); P.setZ(i, unit[i * 3 + 2] * hz); } dirtyGround = true;
    }
    if (rewheel) { if (wheels.geometry !== E) { wheels.geometry.dispose(); wline.geometry.dispose(); } const w = buildWheel(c.wheel, c.rim, c.kit === 'wide' ? .022 : c.kit === 'aero' ? .008 : 0); wheels.geometry = dwheels.geometry = w.geo; wline.geometry = dwline.geometry = w.line; bmat.uniforms.c.value.set(RIMS[c.rim]); bg.dispose(); bg.copy(new THREE.CircleGeometry(.197, 28).rotateY(Math.PI / 2).translate(.075 + (c.kit === 'wide' ? .02 : 0), 0, 0)); bg.setAttribute('aB', bA); }
    if (repaint) { drawAtlas(canvas, c, B.M); tex.needsUpdate = true; }
    const nh = NEONS[c.neon]; neonBase.set(nh || '#000000'); neon.visible = !!nh; U.uTube.value = 0; { const [h, a] = TINTS[c.tint]; tc.set(h); U.uTint.value.set(tc.r, tc.g, tc.b, a); U.uCham.value = c.tint === 'cham' ? 1 : 0; } U.uHead.value.set(LIGHT_HEX[c.lights]); U.uFlameC.value.set(FLAME_HEX[c.flame]);
    glowColor(); plant(); pose(); conform(); fit();
  }
  function glowColor() { const n = U.uNeon.value; if (!neon.visible) { n.setRGB(0, 0, 0); return; } if (c.neonfx === 'rainbow') n.setHSL((time * .16) % 1, 1, .52); else { n.copy(neonBase); if (c.neonfx === 'pulse') n.multiplyScalar(.28 + .72 * (.5 + .5 * Math.sin(time * 3.6)) ** 1.6); } }

  function setDamage(d) {
    bias.set(clamp(num(d && d.fs), -1, 1), clamp(num(d && d.rs), -1, 1)); // какой угол побит: левый -1, правый 1
    let jump = 0, side = ''; for (const k in dmg) { const v = clamp(num(d && d[k]), 0, 1), dv = v - dmg[k]; if (Math.abs(dv) > .008 || (dv !== 0 && (v === 0 || v === 1))) { if (dv > jump) { jump = dv; side = k; } dmg[k] = v; } }
    if (live && jump > .07 && group.parent) for (let i = 0; i < (jump > .2 ? 2 : 1); i++) scrap(side);
  }
  const lost = (dv, lim, wl, was) => dv > lim - (was ? .1 : 0) || wreck > wl - (was ? .04 : 0);
  function drops(dt) { // по одной детали за раз
    gap -= dt; const { f, r, l, rt } = eff, b = U.uBroke.value;
    const q = (v, s, lim) => v * (1 + .8 * s) > lim; b[2] = b[1] = f > .8 || wreck > .4 ? 1 : 0; /* фары гаснут только вместе и только от сильного удара: одна горящая выглядит поломкой игры */ b[3] = b[5] = q(r, -bias.y, .5) || l > .95 ? 1 : 0; b[4] = b[6] = q(r, bias.y, .54) || rt > .95 ? 1 : 0;
    for (const d of DROP) { const p = d[0], on = lost(dmg[d[1]], d[2], d[3], gone[p]); if (!on) gone[p] = 0; else if (!gone[p] && (gap <= 0 || !live)) { gone[p] = 1; if (live) { launch(p, d[1]); gap = .13; } } }
    for (const d of WDROP) { const i = d[0], on = lost(0, 9, d[1], wgone[i]); if (!on) wgone[i] = 0; else if (!wgone[i] && (gap <= 0 || !live)) { wgone[i] = 1; if (live) { launchWheel(i); gap = .16; } } }
  }
  const plane = () => ({ p: group.position.clone(), n: new THREE.Vector3(0, 1, 0).applyQuaternion(group.quaternion) });
  const local = (x, y, z, out) => out.set(x, y, z).applyQuaternion(group.quaternion);
  const rnd = s => (Math.random() - .5) * 2 * s;
  function partGeo(part) {
    if (partCache.has(part)) return partCache.get(part);
    const src = B.body.geo, inf = src.attributes.aInfo, P = src.attributes.position, pick = g => { const a = g.index.array, o = []; for (let i = 0; i < a.length; i += 3) if (inf.getX(a[i]) === part) o.push(a[i], a[i + 1], a[i + 2]); const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(o); n.boundingSphere = g.boundingSphere; return n; };
    const g = pick(src), gl = pick(B.body.line), bb = new THREE.Box3(), a = g.index.array; let res = null;
    if (a.length) { for (let i = 0; i < a.length; i++) bb.expandByPoint(v1.fromBufferAttribute(P, a[i])); res = { g, gl, ctr: bb.getCenter(new THREE.Vector3()), half: bb.getSize(new THREE.Vector3()).multiplyScalar(.5).clampScalar(.03, 9) }; }
    partCache.set(part, res); return res;
  }
  const outDir = (side, part) => local(side === 'l' ? -2.4 : side === 'rt' ? 2.4 : rnd(1.4), part === HOOD || part === TRUNK ? 4.6 : 2.4, side === 'f' ? (part === HOOD ? 2.4 : -1.6) : side === 'r' ? 2.4 : rnd(1), new THREE.Vector3());
  function launch(part, side) {
    const parent = group.parent, G = partGeo(part); if (!parent || !G) return;
    Ud.uDmg.value.copy(U.uDmg.value); Ud.uWreck.value = U.uWreck.value; Ud.uBias.value.copy(bias);
    const o = new THREE.Group(), a = new THREE.Mesh(G.g, mats.dbody), b = new THREE.Mesh(G.gl, mats.dline); a.castShadow = true; a.customDepthMaterial = mats.ddepth; a.frustumCulled = b.frustumCulled = false; a.position.copy(G.ctr).negate(); b.position.copy(a.position); o.add(a, b);
    o.position.copy(G.ctr).applyQuaternion(group.quaternion).add(group.position); o.quaternion.copy(group.quaternion); parent.add(o);
    debris.add({ o, half: G.half, v: outDir(side, part).add(vel), spin: new THREE.Vector3(rnd(6) + (part === HOOD ? 6 : 0), rnd(5), rnd(6)), plane: plane(), onEnd: p => p.o.removeFromParent() });
  }
  function scrap(side) { // мелкий обломок обшивки
    const parent = group.parent; if (!scrapGeo) scrapGeo = scrapGeometry(); const o = new THREE.Mesh(scrapGeo, mats.wheel); o.castShadow = true; const { S, hl } = B.M;
    local(side === 'l' ? -S.W : side === 'rt' ? S.W : rnd(.6), .5, side === 'f' ? -hl : side === 'r' ? hl : rnd(1), o.position).add(group.position); parent.add(o);
    debris.add({ o, half: new THREE.Vector3(.1, .03, .07), v: outDir(side, 0).multiplyScalar(.8 + Math.random() * .6).addScaledVector(vel, .8), spin: new THREE.Vector3(rnd(12), rnd(12), rnd(12)), plane: plane(), onEnd: p => p.o.removeFromParent() });
  }
  function launchWheel(i) {
    const parent = group.parent; if (!parent) return; if (dwheels.parent !== parent) parent.add(dwheels, dwline); const sd = i & 1 ? 1 : -1, S = B.M.S, o = new THREE.Object3D();
    local(sd * (B.trackX + .1), R, i < 2 ? S.zF : S.zR, o.position).add(group.position);
    const p = debris.add({ o, half: null, wheel: true, v: local(sd * 2.6, 2.5, rnd(1.5), new THREE.Vector3()).addScaledVector(vel, 1.1), spin: new THREE.Vector3(), plane: plane(), onEnd: () => { m1.makeScale(0, 0, 0); dwheels.setMatrixAt(i, m1); dwheels.instanceMatrix.needsUpdate = true; } });
    p.idx = i; p.yaw = Math.atan2(-p.v.x, -p.v.z);
  }

  const setPart = (p, rx, ry, rz, dx, dy, dz) => { const m = U.uPart.value[p]; if (gone[p]) { m.makeScale(0, 0, 0); return; } const c0 = pivots[p]; m.makeRotationFromEuler(e1.set(rx, ry, rz)); m1.makeTranslation(-c0.x, -c0.y, -c0.z); m.multiply(m1); m1.makeTranslation(c0.x + dx, c0.y + dy, c0.z + dz); m.premultiply(m1); };
  function pose() {
    const S = B.M.S, L = U.uLamp.value, b = U.uBroke.value, { f, r, l, rt } = eff, sp = clamp(Math.abs(speed) / 25, 0, 1), sh = Math.sin(time * 31) * .6 + Math.sin(time * 47.3) * .4, sh2 = Math.sin(time * 23.7 + 1);
    const flick = f > .55 && f < .8 ? (Math.sin(time * 40) * Math.sin(time * 13.7) > .55 ? .25 : 1) : 1, on = clamp(night * 1.6, 0, 1), hd = c.type === 'hachi' ? on * clamp(pop * 2 - 1, 0, 1) : on;
    L[1] = hd * (1 - b[1]) * flick; L[2] = hd * (1 - b[2]) * flick; const tl = night * .7; L[3] = tl * (1 - b[3]); L[4] = tl * (1 - b[4]); L[5] = Math.max(tl * .8, brakeK * 1.15) * (1 - b[5]); L[6] = Math.max(tl * .8, brakeK * 1.15) * (1 - b[6]);
    if (brakeK > .5) { L[3] = Math.max(L[3], .85 * (1 - b[3])); L[4] = Math.max(L[4], .85 * (1 - b[4])); }
    cone.visible = hd > .02 && wreck < .3; glow.visible = on > .02 || brakeK > .02; flame.visible = U.uFlame.value > .02;
    const k = clamp((f - .25) / .35, 0, 1), kr = clamp((r - .25) / .35, 0, 1), ho = clamp((f - .4) / .4, 0, 1), tr = clamp((r - .5) / .36, 0, 1);
    setPart(HOOD, ho ? .06 + ho * .3 + sh * .01 * (.3 + sp) + sp * ho * .12 : 0, 0, ho * .03, 0, 0, 0);
    const sf = bias.x > 0 ? 1 : -1, sr = bias.y > 0 ? 1 : -1; pivots[BF].x = -.7 * sf; pivots[BR].x = -.7 * sr; // отвисает тот край, которым ударились
    setPart(BF, -k * .05, -sf * k * .06, k ? -sf * (.03 + k * .16 + sh * .008 * (.2 + sp)) : 0, 0, -k * .02, -k * .03);
    setPart(BR, kr * .05, sr * kr * .06, kr ? -sr * (.03 + kr * .15 + sh2 * .009 * (.2 + sp)) : 0, 0, -kr * .02, kr * .03);
    const kl = clamp((l - .15) / .2, 0, 1), kq = clamp((rt - .15) / .2, 0, 1); setPart(ML, kl * .5, 0, kl * .7 + kl * sh * .08, 0, 0, 0); setPart(MR, kq * .5, 0, -kq * .7 - kq * sh * .08, 0, 0, 0);
    const wl = clamp((l - .45) / .33, 0, 1), wr = clamp((rt - .45) / .33, 0, 1); setPart(FL, 0, wl * (.07 + sh * .006), 0, 0, 0, 0); setPart(FR, 0, -wr * (.07 + sh * .006), 0, 0, 0, 0);
    const dl = clamp((l - .6) / .32, 0, 1), dr = clamp((rt - .6) / .32, 0, 1); setPart(DL, 0, -dl * (.2 + sh2 * .05 * sp), 0, 0, 0, 0); setPart(DR, 0, dr * (.2 + sh2 * .05 * sp), 0, 0, 0, 0);
    setPart(TRUNK, tr ? -(.04 + tr * .22 + sh2 * .009 * sp) : 0, 0, 0, 0, 0, 0); setPart(WING, 0, 0, kr * .1 + (kr ? sh * .015 : 0), 0, 0, 0); setPart(MUF, kr * .14 + (kr ? sh2 * .02 : 0), kr * .1, 0, 0, 0, 0);
    setPart(KL, 0, -steer, 0, 0, 0, 0); setPart(KR, 0, -steer, 0, 0, 0, 0); U.uPart.value[POP].makeTranslation(0, (pop - 1) * B.popY, 0);
    const drop = c.kit === 'stock' ? -.005 : -.03; chassis.position.set(Math.sin(roll) * -.15, drop + rise - .07 * squash, 0); chassis.rotation.set(pitch + tiltP, 0, roll + tiltR);
    for (let i = 0; i < 4; i++) { if (wgone[i]) { m1.makeScale(0, 0, 0); wheels.setMatrixAt(i, m1); continue; }
      const front = i < 2, right = i & 1, sd = right ? 1 : -1, bend = (front ? f * (1 + sd * bias.x * .8) : r * (1 + sd * bias.y * .8)) * .35 + (right ? rt : l) * .5 + wreck * .8, cam = (front ? .045 : .03) + (c.kit === 'stock' ? 0 : .02) + bend * .12;
      m1.makeRotationY((front ? -steer : 0) - sd * bend * .06 * (front ? 1 : 0)); m2.makeRotationZ(sd * cam); m1.multiply(m2); if (!right) { m3.makeRotationY(Math.PI); m1.multiply(m3); } m3.makeRotationX((front ? aF : aR) * (right ? -1 : 1)); m1.multiply(m3);
      if (squash > .01) { m2.makeScale(1 + .12 * squash, 1 - .24 * squash, 1 + .06 * squash); m1.premultiply(m2); } m1.setPosition(sd * (B.trackX - bend * .02), (R + Math.sin(Math.abs(cam)) * .1) * (1 - .24 * squash) + lift[i], front ? S.zF : S.zR); wheels.setMatrixAt(i, m1); }
    wheels.instanceMatrix.needsUpdate = true;
  }
  // каждое колесо стоит на земле само; кузов наклоняется вслед за колёсами, а не подпрыгивает целиком над ними
  const lift = new Float32Array(4); let rise = 0, squash = 0, tiltP = 0, tiltR = 0;
  function plant(k = 1) {
    v2.set(0, 1, 0).applyQuaternion(group.quaternion); const ok = groundAt && v2.y > .8, S = B.M.S; let ov = -9;
    for (let i = 0; i < 4; i++) { let y = 0; if (ok) { v1.set((i & 1 ? 1 : -1) * B.trackX, 0, i < 2 ? S.zF : S.zR).applyQuaternion(group.quaternion).add(group.position); y = (num(groundAt(v1.x, v1.z)) - v1.y) / v2.y; ov = Math.max(ov, groundAt.over ?? 9); y = y < -.3 ? -.05 : clamp(y, -.07, .45); } lift[i] = y; }
    const [a, b, c2, d] = lift, mid = (a + b + c2 + d) / 4, pf = (a + b - c2 - d) / 4, pr = (b + d - a - c2) / 4, twist = Math.abs(a + d - b - c2) / 4, up = Math.max(0, mid + twist + Math.abs(pf) + Math.abs(pr) - .05), on = Math.min(1, up * 12) * clamp(ov * 2 + .4, 0, 1); // на полотне и у перил кузов держит дорога: на спирали его не трясёт
    rise += (Math.max(0, mid + twist - .05) * on - rise) * k; tiltP += (Math.atan2(pf * 2, S.zR - S.zF) * on - tiltP) * k; tiltR += (Math.atan2(pr * 2, B.trackX * 2) * on - tiltR) * k;
  }
  // пятно неона и тень ложатся на рельеф под машиной
  function conform() {
    if (!dirtyGround && lastP.distanceToSquared(group.position) < 1e-6 && Math.abs(lastQ.dot(group.quaternion)) > .999999) return;
    dirtyGround = false; lastP.copy(group.position); lastQ.copy(group.quaternion); const P = pg.attributes.position; v2.set(0, 1, 0).applyQuaternion(group.quaternion); let fade = clamp((v2.y - .35) * 3, 0, 1);
    if (groundAt && fade > 0) { let h = 0; for (let i = 0; i < P.count; i++) { v1.set(P.getX(i), 0, P.getZ(i)).applyQuaternion(group.quaternion).add(group.position); const y = clamp((num(groundAt(v1.x, v1.z)) - v1.y) / v2.y, -6, 1.5); h += y / P.count; P.setY(i, y + .012); } fade *= clamp(1.2 + h * .8, 0, 1); }
    else for (let i = 0; i < P.count; i++) P.setY(i, .012);
    U.uFade.value = fade; P.needsUpdate = true;
  }
  function update(dt, st) {
    dt = clamp(num(dt), 0, .1); time += dt; U.uTime.value = time % 100; st = st || DEFAULT_ST; const ks = 1 - Math.exp(-dt * 18), kr = 1 - Math.exp(-dt * 10);
    squash += ((st.flat > 0 ? 1 : 0) - squash) * (1 - Math.exp(-dt * 12)); speed = num(st.speed); let sgn = 1, st1 = num(st.steer); if (speed > 1 && Number.isFinite(st.vx) && Number.isFinite(st.vz)) { v1.set(st.vx, 0, st.vz).applyQuaternion(q1.copy(group.quaternion).invert()); sgn = v1.z > .3 ? -1 : 1; const be = Math.atan2(v1.x, Math.max(.1, -v1.z)); if (sgn > 0) st1 += (clamp(be, -.85, .85) - st1) * clamp(num(st.slip) * 1.4 - .3, 0, .8); } // в заносе передние колёса смотрят туда, куда едет машина
    steer += (clamp(st1, -.85, .85) - steer) * ks; roll += (num(st.roll) - roll) * kr; pitch += (num(st.pitch) - pitch) * kr; night = clamp(num(st.night), 0, 1);
    if (Number.isFinite(st.vx) && Number.isFinite(st.vz)) vel.set(st.vx, num(st.vy), st.vz); else local(0, 0, -speed, vel);
    const w0 = wreck; wreck = clamp(num(st.wreck), 0, 1); if (live && wreck > w0 + .04 && group.parent) for (let i = 0; i < 2; i++) scrap(i ? 'l' : 'rt');
    const wk = wreck > 0 ? .3 + .7 * wreck : 0, ke = live ? 1 - Math.exp(-dt * 14) : 1; eff.f += (Math.max(dmg.f, wk) - eff.f) * ke; eff.r += (Math.max(dmg.r, wk * .92) - eff.r) * ke; eff.l += (Math.max(dmg.l, wk * .85) - eff.l) * ke; eff.rt += (Math.max(dmg.rt, wk * .9) - eff.rt) * ke;
    U.uDmg.value.set(eff.f < .004 ? 0 : eff.f, eff.r < .004 ? 0 : eff.r, eff.l < .004 ? 0 : eff.l, eff.rt < .004 ? 0 : eff.rt); U.uWreck.value += (wreck - U.uWreck.value) * ke; if (U.uWreck.value < .004) U.uWreck.value = 0;
    // колесо не может на экране прокручиваться больше, чем на полспицы за кадр, иначе кажется, что оно стоит или крутится назад; дальше скорость показывает смаз
    const wf = sgn * speed / R, wr = Number.isFinite(st.wheelSpin) ? st.wheelSpin : wf, turn = (w, m) => Math.sign(w) * m * (1 - Math.exp(-Math.abs(w) * dt / m)); aF = (aF + turn(wf, SPOKE[c.wheel] * .3)) % 6.283185307; aR = (aR + turn(wr, SPOKE[c.wheel] * .4)) % 6.283185307; spinF += (Math.abs(wf) - spinF) * kr; spinR += (Math.abs(wr) - spinR) * kr; blurs();
    brakeK += ((st.brake ? 1 : 0) - brakeK) * (1 - Math.exp(-dt * 25)); pop = clamp(pop + (night > .3 ? dt : -dt) * 1.6, 0, 1); U.uNight.value = night;
    demo = Math.max(0, demo - dt); const ft = Math.max(clamp(num(st.flame), 0, 2.6), demo > 0 ? .75 : 0); fl = ft > fl ? ft : fl + (ft - fl) * (1 - Math.exp(-dt * 16)); U.uFlame.value = fl; glowColor();
    drops(dt); plant(1 - Math.exp(-dt * 30)); pose(); conform(); live = !!group.parent;
    if (debris.list.length) { debris.step(dt); let any = false; for (let i = 0; i < debris.list.length; i++) { const p = debris.list[i]; if (p.wheel) { p.o.updateMatrix(); dwheels.setMatrixAt(p.idx, p.o.matrix); any = true; } } if (any) dwheels.instanceMatrix.needsUpdate = true; }
    dwheels.visible = dwline.visible = debris.list.some(isWheel);
  }
  function reset() { for (const k in dmg) dmg[k] = eff[k] = 0; bias.set(0, 0); wreck = 0; gone.fill(0); wgone.fill(0); debris.clear(); U.uDmg.value.set(0, 0, 0, 0); U.uWreck.value = 0; U.uBroke.value.fill(0); pose(); }
  function dispose() { debris.clear(); for (const p of partCache.values()) if (p) { p.g.dispose(); p.gl.dispose(); } if (scrapGeo) scrapGeo.dispose(); group.removeFromParent(); dwheels.removeFromParent(); dwline.removeFromParent(); for (const o of [body, line, glass, cone, glow, flame, wheels, wline]) o.geometry.dispose(); for (const o of [wheels, wline, dwheels, dwline]) o.dispose(); pg.dispose(); tex.dispose(); for (const k in mats) mats[k].dispose(); canvas.width = canvas.height = 1; }
  setConfig(cfg);
  return { group, setConfig, update, setDamage, reset, dispose, cabin, tick(dt) { time += dt; glowColor(); }, get shape() { return B.M; }, get view() { return room?.userData.view; } };
}
const isWheel = p => p.wheel;

function scrapGeometry() { // гнутый треугольный лоскут, материал колёс (без текстуры)
  const g = new THREE.BufferGeometry(), p = [-.11, 0, -.06, .12, .03, -.05, .02, -.02, .09, -.1, .05, .05], idx = [0, 1, 2, 2, 1, 0, 0, 2, 3, 3, 2, 0], n = [], c = [], u = [], f = [];
  for (let i = 0; i < 4; i++) { n.push(0, 1, 0); c.push(.3, .31, .35); u.push(0, 0); f.push(0, 0, .5, 1); }
  const F = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); F('position', p, 3); F('normal', n, 3); F('color', c, 3); F('uv', u, 2); F('aInfo', f, 4); g.setIndex(idx); return g;
}
function coneGeo(heads) {
  const pos = [], nor = [], aL = [], aT = [], idx = [], used = {}, len = 9, sg = 20, st = 8;
  for (const [x, y, z, l] of heads) { if (used[l]) continue; used[l] = 1; const b = pos.length / 3, out = Math.sign(x) * .5;
    for (let j = 0; j <= st; j++) { const t = (j / st) ** 1.4; for (let i = 0; i <= sg; i++) { const a = i / sg * Math.PI * 2, rx = .08 + t * 1.3, ry = .06 + t * .5; pos.push(x + out * t + Math.cos(a) * rx, y - .12 * t + Math.sin(a) * ry, z - t * len); nor.push(Math.cos(a), Math.sin(a), .1); aL.push(l); aT.push(t); } }
    for (let j = 0; j < st; j++) for (let i = 0; i < sg; i++) { const q = b + j * (sg + 1) + i; idx.push(q, q + 1, q + sg + 1, q + 1, q + sg + 2, q + sg + 1); } }
  const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', pos, 3); F('normal', nor, 3); F('aL', aL, 1); F('aT', aT, 1); g.setIndex(idx); return g;
}
function glowGeo(heads, tails) {
  const pos = [], aC = [], aL = [], idx = [], add = (p, k) => { const b = pos.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(p[0], p[1], p[2]); aC.push(a, c, k, 0); aL.push(p[3]); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const n = (L, h) => 0.8 / Math.sqrt(L.filter((q) => q[3] === h[3]).length); for (const h of heads) add(h, h[4] * n(heads, h)); for (const t of tails) add(t, 0.8 * n(tails, t));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(aC, 4)); g.setAttribute('aL', new THREE.Float32BufferAttribute(aL, 1)); g.setIndex(idx); return g;
}
function flameGeo(pipes) { // z: 0 лента, 1 звезда, 2 ореол
  const pos = [], aC = [], idx = [];
  pipes.forEach((p, s) => { const q = (k, x0) => { const b = pos.length / 3; for (const [a, c] of [[x0, -1], [1, -1], [1, 1], [x0, 1]]) { pos.push(p[0], p[1], p[2]); aC.push(a, c, k, s); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }; q(2, -1); q(0, 0); q(1, -1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(aC, 4)); g.setIndex(idx); return g;
}
