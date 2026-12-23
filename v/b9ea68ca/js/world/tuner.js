// Гараж: ночная тюнинг-мастерская в Токио. Мокрый пол с отражением, соты света, неон, прокачанные тачки вокруг, ворота на ночной город.
import * as THREE from 'three';
import { Geo, PRIM, M4, rng } from './util.js';
import { createCar } from '../carmodel.js';

const X = 15, Z = 14, H = 6.4, J = 'Dela,"Yu Gothic","Meiryo","Hiragino Sans","Noto Sans JP",sans-serif', PI = Math.PI;
export const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// ночной город за воротами
function city(x, w, h) {
  const R = rng(5), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0726'); g.addColorStop(0.45, '#3b1560'); g.addColorStop(0.75, '#c43a86'); g.addColorStop(1, '#ff9a62'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,240,255,${R() * 0.8})`; x.fillRect(R() * w, R() * h * 0.35, 2, 2); }
  for (const [n, a, b, body, k] of [[26, 0.34, 0.3, '#4a1f6e', 0.25], [20, 0.4, 0.36, '#21103f', 0.5], [13, 0.26, 0.34, '#0c0822', 0.75]]) for (let i = 0; i < n; i++) {
    const bw = w / n * (0.8 + R() * 0.6), bx = i * w / n + (R() - 0.5) * 20, bh = h * (a + R() * b), y = h - bh; x.fillStyle = body; x.fillRect(bx, y, bw, bh); if (R() < 0.4) { x.fillRect(bx + bw * 0.45, y - 26, 4, 26); x.fillStyle = '#ff3050'; x.fillRect(bx + bw * 0.45 - 1, y - 30, 6, 6); }
    for (let q = y + 8; q < h - 8; q += 11) for (let p = bx + 5; p < bx + bw - 7; p += 10) if (R() < k * 0.62) { x.fillStyle = R() < 0.72 ? '#ffd98a' : R() < 0.5 ? '#8fe6ff' : '#ff9ad0'; x.globalAlpha = 0.35 + R() * 0.65; x.fillRect(p, q, 5, 6); x.globalAlpha = 1; }
  }
  const tx = w * 0.3, ty = h * 0.12, tb = h * 0.86; x.strokeStyle = '#ff5a2a'; x.shadowColor = '#ff7a2a'; x.shadowBlur = 18; x.lineWidth = 5; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + s * 12, h * 0.55, tx + s * 62, tb); x.stroke(); } x.lineWidth = 3; for (let i = 0; i < 12; i++) { const t = 0.12 + i / 13, q = ty + (tb - ty) * t, r = 4 + 56 * t * t; x.beginPath(); x.moveTo(tx - r, q); x.lineTo(tx + r, q - 12); x.stroke(); } x.fillStyle = '#fff0d8'; x.fillRect(tx - 24, h * 0.5, 48, 12); x.fillRect(tx - 11, h * 0.28, 22, 8);
  const bb = (t, a, b, s, col, v) => { x.font = `${s}px ${J}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = col; const L = [...t], bw = v ? s * 1.4 : x.measureText(t).width + s * 0.6, bh = v ? L.length * s * 1.08 + s * 0.4 : s * 1.5; x.shadowBlur = 24; x.fillStyle = '#160a2c'; x.fillRect(a - bw / 2, b - bh / 2, bw, bh); x.strokeStyle = col; x.lineWidth = 4; x.strokeRect(a - bw / 2, b - bh / 2, bw, bh); x.fillStyle = col; if (v) L.forEach((c, i) => x.fillText(c, a, b - bh / 2 + s * 0.75 + i * s * 1.08)); else x.fillText(t, a, b); };
  bb('渋谷', w * 0.52, h * 0.42, 54, '#ff4fa8', 1); bb('カラオケ', w * 0.67, h * 0.5, 40, '#3fe0ff', 1); bb('湾岸線', w * 0.83, h * 0.36, 50, '#ffd23f'); bb('ラーメン', w * 0.13, h * 0.52, 38, '#ff6a3a', 1); bb('夜', w * 0.93, h * 0.6, 60, '#b06aff');
  x.shadowBlur = 0; x.fillStyle = '#0a0618'; x.fillRect(0, h * 0.86, w, h * 0.14); x.lineWidth = 3; for (let i = 0; i < 16; i++) { x.strokeStyle = i % 2 ? 'rgba(255,60,80,.8)' : 'rgba(255,240,200,.85)'; x.beginPath(); const y = h * (0.875 + i * 0.007); x.moveTo(R() * w * 0.4, y); x.lineTo(w * (0.5 + R() * 0.5), y); x.stroke(); }
}
// граффити во всю стену
export function mural(x, w, h) {
  const R = rng(11); x.fillStyle = '#3a3350'; x.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '20,14,40' : '130,120,170'},.05)`; x.fillRect(R() * w, R() * h, 20 + R() * 120, 6 + R() * 50); }
  const blob = (a, b, r, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26 * 2 * PI, q = r * (0.8 + 0.3 * R()); x.lineTo(a + Math.cos(t) * q * 1.5, b + Math.sin(t) * q); } x.fill(); for (let i = 0; i < 24; i++) { const t = R() * 6.3, q = r * (1.1 + R() * 0.7); x.beginPath(); x.arc(a + Math.cos(t) * q * 1.4, b + Math.sin(t) * q, 2 + R() * 9, 0, 7); x.fill(); } for (let i = 0; i < 6; i++) x.fillRect(a + (R() - 0.5) * r * 2, b + r * 0.4, 5 + R() * 5, r * (0.5 + R() * 0.7)); };
  blob(w * 0.22, h * 0.42, 150, '#ff2f7e'); blob(w * 0.55, h * 0.45, 170, '#19c8e0'); blob(w * 0.83, h * 0.4, 140, '#ffb01f'); blob(w * 0.4, h * 0.6, 90, '#7a3cff');
  x.strokeStyle = '#d8202c'; x.lineWidth = 26; x.beginPath(); x.arc(w * 0.5, h * 0.44, 172, 0, 7); x.stroke();
  const t = (s, a, b, z, c, r = 0, o = 20) => { x.save(); x.translate(a, b); x.rotate(r); x.transform(1, 0, -0.18, 1, 0, 0); x.font = `${z}px ${J}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = o + 16; x.strokeStyle = '#ffffff'; x.strokeText(s, 0, 0); x.lineWidth = o; x.strokeStyle = '#140c26'; x.strokeText(s, 0, 0); x.fillStyle = c; x.fillText(s, 0, 0); x.restore(); };
  const gr = x.createLinearGradient(0, -90, 0, 90); gr.addColorStop(0, '#fff27a'); gr.addColorStop(0.5, '#ff8a2a'); gr.addColorStop(1, '#ff2f7e'); t('ドリフト', w * 0.5, h * 0.4, 210, gr, -0.05, 28); t('MIDNIGHT DRIFT CLUB', w * 0.52, h * 0.66, 74, '#3fe6ff', -0.04, 16); t('走', w * 0.09, h * 0.7, 120, '#93ff4a', 0.1, 16); t('峠', w * 0.93, h * 0.68, 130, '#ff5aa8', -0.12, 16);
  x.fillStyle = '#1b1430'; x.fillRect(0, h * 0.86, w, h * 0.14); for (let i = 0; i < w; i += 60) { x.fillStyle = '#ffcf2e'; x.beginPath(); x.moveTo(i, h * 0.86); x.lineTo(i + 30, h * 0.86); x.lineTo(i + 14, h * 0.9); x.lineTo(i - 16, h * 0.9); x.fill(); }
}
// вывески: трубки неона со свечением (кладутся сложением). [x,y,w,h]
export const S = { touge: [0, 0, 1024, 300], drift: [0, 300, 620, 180], run: [620, 300, 404, 180], open: [0, 480, 420, 180], ramen: [420, 480, 604, 180], tokyo: [0, 660, 180, 364], bay: [180, 660, 180, 364], nitro: [360, 660, 420, 170], arrow: [360, 830, 420, 194], vend: [780, 660, 244, 364] };
export function neon(x) {
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const tube = (f, c, w = 7) => { x.strokeStyle = c; x.shadowColor = c; for (const [b, l, a] of [[46, w * 1.5, 0.5], [22, w * 1.2, 0.8]]) { x.shadowBlur = b; x.lineWidth = l; x.globalAlpha = a; f(); } x.globalAlpha = 1; x.shadowBlur = 6; x.lineWidth = w * 0.42; x.strokeStyle = '#fff'; f(); x.shadowBlur = 0; };
  const at = (k, f) => { const [a, b, w, h] = S[k]; x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); f(w, h); x.restore(); }, T = (s, a, b, z, c, w) => { x.font = `italic ${z}px ${J}`; tube(() => x.strokeText(s, a, b), c, w); }, B = (w, h, c, m = 22) => tube(() => x.strokeRect(m, m, w - 2 * m, h - 2 * m), c, 6);
  at('touge', (w, h) => { T('TOUGE', w * 0.6, h * 0.46, 176, '#ff2f9e', 11); T('峠', w * 0.13, h * 0.5, 190, '#35d8ff', 10); tube(() => { x.beginPath(); x.moveTo(w * 0.28, h * 0.84); x.quadraticCurveTo(w * 0.6, h * 0.76, w * 0.95, h * 0.88); x.stroke(); }, '#ffd23f', 9); });
  at('drift', (w, h) => { B(w, h, '#8f45ff'); T('ドリフト', w / 2, h / 2 + 4, 104, '#ff9a1f', 8); }); at('run', (w, h) => { T('走り屋', w / 2, h / 2, 112, '#4aff9a', 8); }); at('open', (w, h) => { B(w, h, '#35d8ff'); T('OPEN', w / 2, h * 0.42, 78, '#ff3a5a', 7); T('24H', w / 2, h * 0.76, 34, '#ffe04a', 4); }); at('ramen', (w, h) => T('ラーメン', w / 2, h / 2, 118, '#ff4a2a', 9));
  for (const [k, s, c] of [['tokyo', '東京', '#ff2f9e'], ['bay', '湾岸', '#35d8ff']]) at(k, (w, h) => { B(w, h, '#ffd23f', 16); T(s[0], w / 2, h * 0.3, 116, c, 8); T(s[1], w / 2, h * 0.7, 116, c, 8); });
  at('nitro', (w, h) => T('NITRO', w / 2, h / 2, 104, '#3f8bff', 8)); at('arrow', (w, h) => { for (let i = 0; i < 3; i++) tube(() => { const q = 60 + i * 110; x.beginPath(); x.moveTo(q, 34); x.lineTo(q + 74, h / 2); x.lineTo(q, h - 34); x.stroke(); }, ['#ff2f9e', '#b045ff', '#35d8ff'][i], 11); });
  at('vend', (w, h) => { x.fillStyle = '#dff6ff'; x.fillRect(8, 8, w - 16, h - 16); const R = rng(3), C = ['#e8323f', '#2f7fe0', '#ffb52e', '#2fae6a', '#f4f4f4', '#7a3cff']; for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) { x.fillStyle = C[R() * 6 | 0]; x.fillRect(24 + b * 34, 26 + a * 72, 22, 48); x.fillStyle = '#28405a'; x.fillRect(20, 78 + a * 72, w - 40, 6); } x.fillStyle = '#d8262c'; x.fillRect(8, 246, w - 16, 60); x.fillStyle = '#fff'; x.font = `36px ${J}`; x.fillText('つめた〜い', w / 2, 278); x.fillStyle = '#1c2434'; x.fillRect(40, 318, w - 80, 30); });
}
const FLOOR = `varying vec3 w;varying vec2 u;uniform sampler2D n;uniform float t;
float ln(float d,float a){return 1.-smoothstep(a,a+.02+fwidth(d),abs(d));}
void main(){float r=length(w.xz);vec4 a=texture2D(n,w.xz/9.),b=texture2D(n,w.xz/2.3);float wet=smoothstep(.36,.62,a.r*.75+b.r*.25);vec3 c=mix(vec3(.030,.026,.052),vec3(.055,.048,.085),b.r);c*=.8+.4*texture2D(n,w.xz/.7).b;
 /* следы жжёной резины */float rb=0.;for(int i=0;i<4;i++){float f=float(i);vec2 o=vec2(sin(f*2.4+.6),cos(f*2.4+.6))*(4.2+f*.7);float d=length(w.xz-o)-(2.1+f*.35);float ang=atan(w.z-o.y,w.x-o.x);rb+=(1.-smoothstep(.07,.13,abs(d)))*(.45+.55*sin(ang*2.+f))*step(3.0,r);}c*=1.-clamp(rb,0.,1.)*.75;
 float ring=ln(r-2.95,.035),r2=ln(r-3.2,.10)*step(.5,fract(atan(w.z,w.x)*19.1));vec3 hue=mix(vec3(1.,.12,.55),vec3(.1,.75,1.),.5+.5*sin(atan(w.z,w.x)+t*.8));c+=hue*(ring*1.5+exp(-abs(r-2.95)*5.)*.22);c=mix(c,vec3(.8,.62,.1)*.55,r2*.8);
 vec2 q=abs(w.xz);float bay=ln(fract((w.x+1.9)/3.8)*3.8-1.9,.04)*step(8.9,q.y)*step(q.y,13.2);c=mix(c,vec3(.75,.72,.68)*.6,bay*.75*step(.35,b.r));
 /* цвет неона на бетоне */c+=vec3(1.,.1,.5)*.10*exp(-(w.x+15.)*.22)+vec3(.05,.6,1.)*.10*exp(-(15.-w.x)*.22)+vec3(1.,.4,.35)*.12*exp(-(14.-w.z)*.25)+vec3(.5,.7,1.)*.05*exp(-r*.25);
 vec3 v=normalize(cameraPosition-w);float f=pow(1.-max(v.y,0.),3.);float k=(.16+.5*f)*(.35+.65*wet)*(1.-.5*clamp(rb,0.,1.))*(1.-ring);gl_FragColor=vec4(c,1.-k);
 #include <colorspace_fragment>
}`;
// чужие тачки: [угол, радиус, доворот, высота, настройка]
export const CREW = [
  [-14, 9.6, 0.5, 0, { type: 'kaze', paint: 'orange', accent: 'black', livery: 'bolts', kit: 'wide', wing: 'gt', wheel: 'star', rim: 'gold', neon: 'green', lights: 'ice' }],
  [-64, 9.8, -0.45, 0, { type: 'kuma', paint: 'red', accent: 'black', livery: 'stripes', kit: 'wide', wing: 'duck', wheel: 'mesh', rim: 'black', neon: 'violet', neonfx: 'pulse', lights: 'violet' }],
  [68, 9.6, 0.4, 0, { type: 'rei', paint: 'violet', accent: 'lime', livery: 'petals', kit: 'aero', wing: 'high', wheel: 'six', rim: 'cyan', neon: 'pink', neonfx: 'rainbow', lights: 'ice' }],
  [158, 10.2, 0, 1.75, { type: 'hachi', paint: 'white', accent: 'red', livery: 'kanji', kit: 'aero', wing: 'gt', wheel: 'eight', rim: 'red', neon: 'none', lights: 'yellow' }],
  [-118, 9.6, 0.5, 0, { type: 'mame', paint: 'yellow', accent: 'pink', livery: 'petals', kit: 'wide', wing: 'high', wheel: 'star', rim: 'white', neon: 'amber', lights: 'yellow' }],
  [112, 9.8, -0.5, 0, { type: 'oni', paint: 'teal', accent: 'silver', livery: 'bolts', kit: 'wide', wing: 'gt', wheel: 'mesh', rim: 'bronze', neon: 'blue', neonfx: 'pulse', lights: 'white' }],
];

export function createTuner(noise, low, touch) {
  const scene = new THREE.Scene(), G = new Geo(), box = (x, y, z, a, b, c, col, e = 0, ry = 0) => G.add(PRIM.box, M4(x, y, z, a, b, c, 0, ry), col, e), cyl = (x, y, z, r, h, col, e = 0, rx = 0, rz = 0) => G.add(PRIM.cyl, M4(x, y, z, r, h, r, rx, 0, rz), col, e), R = rng(21);
  scene.background = new THREE.Color('#0a0618'); scene.fog = new THREE.Fog('#0a0618', 60, 300); Object.assign(scene.userData, { sunDir: new THREE.Vector3(0, 1, 0), sunCol: new THREE.Color(), sunK: 0, time: 'night', weather: 'clear' });
  // те же источники, что и на трассах: шейдеры машины не собираются заново
  const sun = new THREE.DirectionalLight('#dfe6ff', 1.75), hemi = new THREE.HemisphereLight('#c9a8ff', '#6a3a78', 1.5), sp = new THREE.SpotLight('#ff5ab0', 170, 40, 0.9, 0.8, 1.3), pt = new THREE.PointLight('#38c8ff', 60, 26, 1.2);
  sun.position.set(3, 12, -4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; sp.position.set(-10, 4.5, 6); pt.position.set(9, 3, -5); scene.add(sun, sun.target, hemi, sp, sp.target, pt);

  // --- мастерская
  // потолок: балки, короб, соты света над машиной
  for (let z = -Z + 2; z < Z; z += 4) box(0, H - 0.25, z, 2 * X, 0.5, 0.35, '#3c3658'); for (const x of [-9, 9]) { box(x, H - 0.7, 0, 0.9, 0.55, 2 * Z, '#6d6a88'); for (let z = -Z + 1; z < Z; z += 2.4) box(x, H - 0.7, z, 0.96, 0.61, 0.08, '#8a87a6'); }
  const bar = (x0, z0, x1, z1, y, c, e, r = 0.05) => { const l = Math.hypot(x1 - x0, z1 - z0); G.add(PRIM.box, M4((x0 + x1) / 2, y, (z0 + z1) / 2, r * 2, r * 1.4, l, 0, Math.atan2(x1 - x0, z1 - z0)), c, e); };
  { const q = 1.25, done = new Set(); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (Math.abs(i + j) > 2) continue; const cx = q * 1.5 * i, cz = q * 1.732 * (j + i / 2); for (let k = 0; k < 6; k++) { const a = k * PI / 3, b = a + PI / 3, p = [cx + Math.cos(a) * q, cz + Math.sin(a) * q, cx + Math.cos(b) * q, cz + Math.sin(b) * q], id = [Math.round((p[0] + p[2]) * 9), Math.round((p[1] + p[3]) * 9)].join(); if (done.has(id)) continue; done.add(id); bar(...p, H - 0.62, '#eaf4ff', 2.3); } } }
  for (const [x, c] of [[-X + 1.2, '#ff2f9e'], [X - 1.2, '#2fc8ff']]) bar(x, -Z + 1, x, Z - 1, H - 0.6, c, 2.2, 0.06); bar(-X + 1, -Z + 1, X - 1, -Z + 1, H - 0.6, '#a04aff', 2.2, 0.06);
  // колонны по углам зала с тигровой полосой
  for (const [x, z] of [[-X + 0.6, -5], [-X + 0.6, 6], [X - 0.6, -5], [X - 0.6, 6], [-5.5, -Z + 0.5], [5.5, -Z + 0.5]]) { box(x, H / 2, z, 0.9, H, 0.9, '#77718f'); for (let k = 0; k < 6; k++) box(x, 0.13 + k * 0.25, z, 0.96, 0.25, 0.96, k % 2 ? '#1a1626' : '#ffc92e'); }
  // ворота: рама, поднятая штора
  for (const s of [-1, 1]) { box(s * 9.4, H / 2, Z - 0.2, 0.6, H, 0.7, '#4a4468'); box(s * 9.05, 2.5, Z - 0.6, 0.08, 5, 0.08, '#ff7a3a', 2.2); } for (let k = 0; k < 6; k++) box(0, H - 0.25 - k * 0.24, Z - 0.35 - (k % 2) * 0.05, 18.4, 0.22, 0.12, k % 2 ? '#8e88a8' : '#aaa4c2'); box(0, 5.0, Z - 0.6, 18.1, 0.08, 0.08, '#ff7a3a', 2.2);
  // стеллажи с резиной, инструмент, верстак, бочки, баллоны, колонки
  const tyre = (x, y, z, rim, rx = 0, rz = 0) => { cyl(x, y, z, 0.33, 0.24, '#1b1826', 0, rx, rz); cyl(x, y, z, 0.2, 0.26, rim, 0.05, rx, rz); cyl(x, y, z, 0.06, 0.28, '#2a2438', 0, rx, rz); }, RC = ['#d9a53a', '#d5dbe3', '#d62b34', '#35c4dc', '#f2f2ee', '#9a6238'];
  for (const [x0, z0] of [[-X + 0.55, -10.5], [X - 0.55, 10.2]]) { for (const y of [0.35, 1.25, 2.15, 3.05]) { box(x0, y - 0.05, z0, 0.8, 0.06, 5, '#b0482f'); for (let k = 0; k < 6; k++) tyre(x0, y + 0.33, z0 - 2.05 + k * 0.82, RC[R() * 6 | 0], 0, PI / 2); } for (const s of [-2.5, 0, 2.5]) box(x0, 1.9, z0 + s, 0.85, 3.8, 0.07, '#8c3522'); }
  for (const [x, z, n] of [[-12.6, -12.4, 4], [-11.7, -12.8, 3], [12.7, 5.2, 4], [12.4, -12.6, 5], [-8.2, 12.6, 3]]) for (let k = 0; k < n; k++) tyre(x + (R() - 0.5) * 0.06, 0.13 + k * 0.25, z, RC[R() * 6 | 0]);
  for (const [x, c] of [[-9.6, '#d8202c'], [-8.1, '#d8202c'], [8.3, '#2350d8']]) { box(x, 0.72, -Z + 0.8, 1.35, 1.2, 0.8, c); for (let k = 0; k < 5; k++) box(x, 0.3 + k * 0.22, -Z + 1.21, 1.2, 0.03, 0.03, '#e8e6f4'); box(x, 1.36, -Z + 0.8, 1.42, 0.07, 0.86, '#2a2438'); box(x - 0.3, 1.5, -Z + 0.8, 0.4, 0.2, 0.3, '#ffc92e'); }
  box(X - 1, 0.92, 1, 1.1, 0.1, 4, '#8a5a34'); for (const z of [-0.8, 2.8]) box(X - 1, 0.45, z, 0.9, 0.9, 0.12, '#3c3658'); box(X - 0.9, 1.35, 0.2, 0.7, 0.75, 0.9, '#a8adbd'); box(X - 0.9, 1.78, 0.2, 0.5, 0.14, 1.0, '#d8202c', 0.1); for (let k = 0; k < 4; k++) cyl(X - 1.35, 1.3, 0.0 + k * 0.14, 0.05, 0.4, '#d5dbe3', 0, 0, 0.7); for (let k = 0; k < 3; k++) { cyl(X - 1.1, 1.26, 1.5 + k * 0.36, 0.13, 0.55, '#2f6bff', 0.25); cyl(X - 1.1, 1.58, 1.5 + k * 0.36, 0.05, 0.1, '#e8e6f4'); }
  for (const [x, z, c] of [[-13.6, 3.6, '#2f7fe0'], [-13.4, 4.5, '#d8202c'], [13.4, -8.2, '#ffb52e'], [11.6, 12.6, '#2f7fe0']]) { cyl(x, 0.45, z, 0.32, 0.9, c); for (const y of [0.3, 0.6]) cyl(x, y, z, 0.34, 0.04, '#1b1826'); }
  for (const x of [-11.4, 11.6]) for (let k = 0; k < 2; k++) { box(x, 0.62 + k * 1.22, Z - 1.1, 1.2, 1.2, 0.8, '#1d1830'); for (const [r, c, e] of [[0.44, '#ff2f9e', 1.6], [0.40, '#2a2440', 0], [0.14, '#8f88b0', 0]]) G.add(PRIM.cyl, M4(x, 0.62 + k * 1.22, Z - 1.5 - (0.5 - r) * 0.1, r, 0.06, r, PI / 2), c, e); }
  // подъёмник с машиной
  { const a = 158 * PI / 180, cx = Math.sin(a) * 10.2, cz = Math.cos(a) * 10.2, dx = Math.cos(a), dz = -Math.sin(a); for (const s of [-1, 1]) { const x = cx + dx * s * 1.75, z = cz + dz * s * 1.75; G.add(PRIM.box, M4(x, 1.7, z, 0.35, 3.4, 0.45, 0, a), '#2350d8'); G.add(PRIM.box, M4(x - dx * s * 0.5, 1.68, z - dz * s * 0.5, 1.2, 0.12, 0.2, 0, a), '#ffc92e'); G.add(PRIM.box, M4(x, 3.45, z, 0.4, 0.1, 0.5, 0, a), '#ffc92e', 0.4); } }
  // автоматы, конусы
  for (const x of [-2.2, -0.9]) box(x, 1, -Z + 0.6, 1.2, 2, 0.8, x < -2 ? '#d8262c' : '#2350d8'); for (const [x, z] of [[-6, 11.9], [6.3, 11.8], [-6.6, -11.2]]) { G.add(PRIM.cone, M4(x, 0.38, z, 0.2, 0.7, 0.2), '#ff6a1f', 0.12); box(x, 0.03, z, 0.5, 0.05, 0.5, '#ff6a1f', 0.12); cyl(x, 0.42, z, 0.12, 0.1, '#fff', 0.2); }

  // свет запекается в вершины: от вывесок, сот и города
  const LI = [[0, H - 0.8, 0, '#cfdcff', 9], [-X + 1.5, 4, 0, '#ff2f9e', 7], [-X + 1.5, 4, -9, '#ff2f9e', 5], [X - 1.5, 4, 0, '#2fb8ff', 7], [X - 1.5, 4, 8, '#2fb8ff', 5], [0, 3, Z + 1, '#ff8a6a', 11], [0, 4.5, -Z + 1.5, '#9a4aff', 8], [-9, 4, -Z + 1.5, '#ff7a2a', 4], [9, 4, -Z + 1.5, '#35ff9a', 3.5]].map(([x, y, z, c, p]) => [x, y, z, new THREE.Color(c), p]);
  const bake = (g) => { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, E = g.attributes.aEmit; for (let i = 0; i < P.count; i++) { let r = 0.10, q = 0.085, b = 0.16; const e = E ? E.getX(i) : 0; for (const [x, y, z, c, p] of LI) { const dx = x - P.getX(i), dy = y - P.getY(i), dz = z - P.getZ(i), d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), n = Math.max(0, (dx * N.getX(i) + dy * N.getY(i) + dz * N.getZ(i)) / d) * 0.75 + 0.25, k = p * n / (4 + d2 * 0.55); r += c.r * k; q += c.g * k; b += c.b * k; } const m = Math.min(1, e * 2); C.setXYZ(i, C.getX(i) * (r * (1 - m) + e), C.getY(i) * (q * (1 - m) + e), C.getZ(i) * (b * (1 - m) + e)); } return g; };
  const vc = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), room = new THREE.Group(), add = (g, m) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; room.add(o); return o; };
  const wall = (w, h, x, y, z, ry, col, map, rx = 0) => { const g = new THREE.PlaneGeometry(w, h, Math.ceil(w / 1.2), Math.ceil(h / 1.2)); g.applyMatrix4(M4(x, y, z, 1, 1, 1, rx, ry)); const c = new THREE.Color(col), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return add(bake(g), map ? new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false }) : vc); };
  const props = add(bake(G.build()), vc), tCity = canvas(1024, 512, city), tMural = canvas(2048, 512, mural), tNeon = canvas(1024, 1024, neon);
  wall(2 * Z, H, -X, H / 2, 0, PI / 2, '#ffffff', tMural); wall(2 * Z, H, X, H / 2, 0, -PI / 2, '#7d7898'); wall(2 * X, H, 0, H / 2, -Z, 0, '#7d7898'); wall(2 * X, 2 * Z, 0, H, 0, 0, '#5a5478', null, PI / 2); for (const s of [-1, 1]) wall(X - 9.4, H, s * (X + 9.4) / 2, H / 2, Z, PI, '#7d7898');
  { const g = new THREE.PlaneGeometry(27, 8.1), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, 0.1 + 0.9 * u.getY(i)); g.applyMatrix4(M4(0, 4.05, Z + 5, 1, 1, 1, 0, PI)); /* ровно от пола: ниже город спорил со своим отражением и рябил */ add(g, new THREE.MeshBasicMaterial({ map: tCity, fog: false, color: new THREE.Color(1.15, 1.15, 1.15) })); const s = new THREE.PlaneGeometry(22, 5).applyMatrix4(M4(0, -0.01, Z + 2.5, 1, 1, 1, -PI / 2)); add(s, new THREE.MeshBasicMaterial({ color: '#1c1230', fog: false })); }
  // неон на стенах
  const blink = [], mN = () => new THREE.MeshBasicMaterial({ map: tNeon, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: new THREE.Color(1.5, 1.5, 1.5) }), base = mN();
  const sign = (k, w, x, y, z, ry, m = base, solid) => { const [a, b, sw, sh] = S[k], g = new THREE.PlaneGeometry(w, w * sh / sw), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (a + u.getX(i) * sw) / 1024, 1 - (b + (1 - u.getY(i)) * sh) / 1024); g.applyMatrix4(M4(x, y, z, 1, 1, 1, 0, ry)); const o = add(g, solid ? new THREE.MeshBasicMaterial({ map: tNeon, fog: false }) : m); o.renderOrder = 3; return o; };
  const f1 = mN(), f2 = mN(); blink.push(f1, f2); const xr = X - 0.12, zb = -Z + 0.12;
  sign('touge', 9, 0, 4.15, zb, 0); sign('drift', 4.2, -9.3, 3.5, zb, 0, f1); sign('ramen', 4.4, 9.4, 3.6, zb, 0); for (const x of [-2.2, -0.9]) sign('vend', 1.1, x, 1.12, -Z + 1.02, 0, base, true);
  sign('run', 4.4, xr, 4.2, -9.2, -PI / 2); sign('arrow', 4, xr, 4.1, -2, -PI / 2, f2); sign('nitro', 3.4, xr, 2.9, 1, -PI / 2); sign('open', 3.2, xr, 4.5, 3.6, -PI / 2); sign('tokyo', 1.7, -12.3, 3.6, Z - 0.15, PI); sign('bay', 1.7, 12.3, 3.6, Z - 0.15, PI, f1);
  scene.add(room);
  // вентилятор под потолком задней стены
  const fan = new THREE.Mesh(bake((() => { const g = new Geo(); for (let k = 0; k < 5; k++) g.add(PRIM.box, new THREE.Matrix4().multiplyMatrices(M4(5.4, 5.2, -Z + 0.35, 1, 1, 1, 0, 0, k * 1.2566), M4(0, 0.36, 0, 0.2, 0.62, 0.04)), '#b8b4d0'); return g.build(); })()), vc), fanP = new THREE.Vector3(5.4, 5.2, 0); fan.geometry.translate(-fanP.x, -fanP.y, 0); fan.position.set(fanP.x, fanP.y, 0); scene.add(fan);

  // --- отражение: та же комната и машины вверх ногами под полупрозрачным полом
  const under = new THREE.Group(); under.scale.y = -1; scene.add(under); for (const o of room.children) { const m = new THREE.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.renderOrder = o.material.transparent ? -5 : 0; under.add(m); }
  const uT = { value: 0 }, floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, 2 * Z + 0.4).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { n: { value: noise }, t: uT }, vertexShader: 'varying vec3 w;varying vec2 u;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: FLOOR })); floor.renderOrder = -3; scene.add(floor);
  const twins = []; function mirror(root) { const l = []; root.traverse((o) => { if (!o.isMesh || o.userData.solo || o.material.blending === THREE.AdditiveBlending && o.renderOrder < 5 || o.renderOrder === -1) return; let m; if (o.isInstancedMesh) { m = new THREE.InstancedMesh(o.geometry, o.material, o.count); m.instanceMatrix = o.instanceMatrix; } else m = new THREE.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = -5; under.add(m); l.push([o, m]); }); return l; }
  const sync = (l, on) => { for (const [o, m] of l) { m.visible = on && o.visible; if (!m.visible) continue; if (m.geometry !== o.geometry) m.geometry = o.geometry; m.matrix.copy(o.matrixWorld); } };

  // --- чужие машины
  const cars = (low ? CREW.slice(0, 4) : CREW).map(([a, r, turn, y, cfg]) => { const t = a * PI / 180, m = createCar(cfg, { texSize: low ? 512 : 1024, groundAt: () => 0 }), g = m.group, x = Math.sin(t) * r, z = Math.cos(t) * r; g.position.set(x, y, z); g.rotation.set(0, t + turn, 0); g.traverse((o) => { o.castShadow = false; }); scene.add(g); return { m, g, x, z, r, y, st: { night: 1, brake: false }, tw: low ? null : mirror(g), hot: cfg.neon !== 'none' }; });
  let mine = null, mt = [], first = 2;
  return {
    scene, X, Z, H,
    enter(model) { this.leave(); mine = model; scene.add(model.group); mt = mirror(model.group); first = 2; },
    leave() { for (const [, m] of mt) { m.removeFromParent(); } mt = []; mine = null; },
    keep(p) { p.x = Math.max(-X + 0.7, Math.min(X - 0.7, p.x)); p.z = Math.max(-Z + 0.9, Math.min(Z - 0.9, p.z)); p.y = Math.max(0.35, Math.min(H - 1.1, p.y)); },
    update(dt, t, cam) {
      uT.value = t; fan.rotation.z = t * 5; f1.color.setScalar(Math.sin(t * 31) * Math.sin(t * 1.3 + 2) > 0.82 ? 0.35 : 1.5); f2.color.setScalar(0.7 + 0.9 * (Math.floor(t * 2.5) % 2));
      const cx = cam.position.x, cz = cam.position.z, cr = Math.hypot(cx, cz); cars.forEach((c, i) => { // машина между камерой и своей — прячем
        const cs = (cx * c.x + cz * c.z) / (cr * c.r || 1), hide = cr > c.r - 3.4 && cs > 0.86; c.g.visible = !hide; if (hide) { if (c.tw) sync(c.tw, false); return; } if (first) c.m.update(1, c.st); else if (c.hot) c.m.tick(dt * 0.45); if (c.tw && first !== 0) { c.g.updateMatrixWorld(true); sync(c.tw, true); } else if (c.tw) for (const q of c.tw) q[1].visible = q[0].visible; });
      if (mine) { mine.group.updateMatrixWorld(true); sync(mt, true); } if (first) first--;
    },
  };
}
