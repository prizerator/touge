// Общее для мира: случайные числа, текстура шума, общие uniform'ы, туман, тун-материал, сборщик геометрии.
import * as THREE from 'three';

export const PHONE = document.body.classList.contains('touch'); // телефон: тени и сглаживание скромнее
export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// тайлящийся шум: R — плавный fbm, G — «мазки» (ячейки), B — мелкое зерно, A — гребни/трещины
export function makeNoiseTex(N = 512) {
  const r = rng(77), d = new Uint8Array(N * N * 4);
  const layer = (p) => { const g = new Float32Array(p * p).map(() => r()); return (x, y) => { const u = x * p / N, v = y * p / N, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % p, j1 = (j + 1) % p; return (g[j * p + i] * (1 - s) + g[j * p + i1] * s) * (1 - t) + (g[j1 * p + i] * (1 - s) + g[j1 * p + i1] * s) * t; }; };
  const L = [4, 8, 16, 32, 64, 128].map(layer), C = 22, cx = new Float32Array(C * C).map(() => r()), cy = new Float32Array(C * C).map(() => r()), cv = new Float32Array(C * C).map(() => r());
  const w1 = layer(24), w2 = layer(24), rg = [6, 12, 24, 48].map(layer);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let f = 0, a = 0.5; for (let k = 0; k < 6; k++) { f += (L[k](x, y) - 0.5) * a; a *= 0.55; }
    const u = x * C / N + (w1(x, y) - 0.5) * 0.9, v = y * C / N + (w2(x, y) - 0.5) * 0.9; let best = 9, val = 0;
    const iu = Math.floor(u), iv = Math.floor(v);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (((iv + j) % C + C) % C) * C + ((iu + i) % C + C) % C, dd = (iu + i + cx[q] - u) ** 2 + (iv + j + cy[q] - v) ** 2; if (dd < best) { best = dd; val = cv[q]; } }
    let R = 0; a = 0.5; for (let k = 0; k < 4; k++) { R += (1 - Math.abs(rg[k](x, y) * 2 - 1)) * a; a *= 0.5; }
    const q = (y * N + x) * 4; d[q] = clamp(0.5 + f * 1.1) * 255; d[q + 1] = val * 255; d[q + 2] = r() * 255; d[q + 3] = clamp((R - 0.35) * 1.6) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export function makeUniforms(noise, nLamp) {
  const c = () => ({ value: new THREE.Color() }), v3 = () => ({ value: new THREE.Vector3() }), f = (x = 0) => ({ value: x });
  return {
    uSee: f(), uFocus: v3(), uTime: f(), uCam: v3(), uSunDir: v3(), uSunCol: c(), uFogCol: c(), uFogSun: c(), uFogD: f(0.001), uFogP: v3(), uLay: f(), uFogMax: f(1),
    uSky0: c(), uSky1: c(), uSky2: c(), uSky3: c(), uNoise: { value: noise }, uWet: f(), uNightK: f(), uSnow: f(), uWind: f(1), uFlash: f(), uRim: c(), uShade: c(), uMist: c(),
    uLamp: { value: Array.from({ length: nLamp }, () => new THREE.Vector4(0, -999, 0, 0)) }, uLampCol: { value: new THREE.Color('#ffca85') },
  };
}

export const glslCommon = (nLamp) => /* glsl */`
uniform float uTime,uFogD,uLay,uFogMax,uWet,uNightK,uSnow,uWind,uFlash; uniform vec3 uCam,uSunDir,uSunCol,uFogCol,uFogSun,uFogP,uSky0,uSky1,uSky2,uSky3,uRim,uShade,uMist,uLampCol;
uniform sampler2D uNoise; uniform vec4 uLamp[${nLamp}];
#define SNOWC (vec3(.55,.62,.76)*(1.+.35*uNightK))
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 hazeCol(vec3 d){float s=max(dot(normalize(d.xz+vec2(1e-5)),normalize(uSunDir.xz)),0.);return mix(uFogCol,uFogSun,s*s*s)+uFlash*vec3(.22,.24,.32);}
float fogAmt(vec3 wp){vec3 v=wp-uCam;float d=length(v);
 float f=1.-exp(-pow(d*uFogD,1.25)); float l=uFogP.x+uFogP.y*wp.z;
 
#ifdef LOW
 float n=.5;
#else
 float n=texture2D(uNoise,wp.xz/420.+uTime*.0016).r;
#endif

 float h=smoothstep(l+34.+(n-.5)*70.,l-60.,wp.y)*smoothstep(30.,240.,d)*uFogP.z; f=1.-(1.-f)*(1.-h);
 if(uLay>0.){float y=wp.y-uCam.y;float b=texture2D(uNoise,vec2(wp.x+wp.z,wp.y*5.)/260.+vec2(uTime*.006,0.)).r; float g=smoothstep(3.,-3.,y+(b-.5)*8.)*.35+(b-.5)*.7; f=clamp(f+g*uLay*smoothstep(6.,60.,d),0.,1.);}
 return f*uFogMax;}
vec3 applyFog(vec3 c,vec3 wp){float l=uFogP.x+uFogP.y*wp.z;vec3 h=hazeCol(wp-uCam);return mix(c,mix(h,mix(uMist,h,.35),smoothstep(l+40.,l-30.,wp.y)*uFogP.z),fogAmt(wp));}
vec3 skyGrad(float y){y=max(y,0.);vec3 c=mix(uSky3,uSky2,smoothstep(0.,.13,y));c=mix(c,uSky1,smoothstep(.09,.38,y));return mix(c,uSky0,smoothstep(.32,.95,y));}
vec3 lampSum(vec3 wp,vec3 n){vec3 s=vec3(0.);if(uNightK<.01)return s;for(int i=0;i<${nLamp};i++){vec3 d=uLamp[i].xyz-wp;float r=dot(d,d);float a=max(0.,1.-r/330.);s+=uLamp[i].w*a*a*(.35+.65*max(0.,dot(n,d)/sqrt(r+.01)));}return s*uLampCol;}
`;

// общие на все миры текстуры и геометрия: делаются один раз, при смене трассы не пересчитываются
const SHARED = new Map(); export const shared = (k, f) => { let v = SHARED.get(k); if (!v) SHARED.set(k, v = f()); return v; };

// поле света фонарей: считается один раз при сборке и кладётся в вершины (атрибут aLm)
export class LampField {
  constructor() { this.l = []; this.m = new Map(); }
  add(x, y, z, w = 1, h = 6.4) { const e = [x, y, z, w, y - h]; this.l.push(e); const i = Math.floor(x / 18), j = Math.floor(z / 18); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (i + a) * 10007 + j + b; let q = this.m.get(k); if (!q) this.m.set(k, q = []); q.push(e); } }
  at(x, y, z, nx = 0, ny = 1, nz = 0) { const q = this.m.get(Math.floor(x / 18) * 10007 + Math.floor(z / 18)); if (!q) return 0; let s = 0; for (let k = 0; k < q.length; k++) { const e = q[k], dx = e[0] - x, dy = e[1] - y, dz = e[2] - z, r2 = dx * dx + dy * dy + dz * dz; if (r2 > 324) continue; const r = Math.sqrt(r2) + 0.01, a = 1 - r2 / 324, c = clamp((dy / r - 0.15) / 0.6); s += e[3] * a * a * (0.22 + 0.78 * c * c * (3 - 2 * c)) * (0.35 + 0.65 * Math.max(0, (nx * dx + ny * dy + nz * dz) / r)); } return s; }
  ground(x, z) { const q = this.m.get(Math.floor(x / 18) * 10007 + Math.floor(z / 18)); if (!q) return 0; let s = 0; for (let k = 0; k < q.length; k++) { const e = q[k], dx = e[0] - x, dz = e[2] - z, h = e[1] - e[4], r2 = dx * dx + dz * dz + h * h; if (r2 > 324) continue; const a = 1 - r2 / 324, c = clamp((h / Math.sqrt(r2) - 0.15) / 0.6); s += e[3] * a * a * (0.22 + 0.78 * c * c * (3 - 2 * c)); } return Math.min(1, s * 1.3); }
}

export class Ctx {
  constructor(low) { this.low = low; this.nLamp = low ? 2 : 6; this.noise = shared('noise' + low, () => makeNoiseTex(low ? 256 : 512)); this.U = makeUniforms(this.noise, this.nLamp); this.common = (low ? '#define LOW\n' : '') + glslCommon(this.nLamp); this.disp = []; this.sfx = low ? 'L' : 'H'; this.field = new LampField();
    this.grad = shared('grad', () => { const g = new Uint8Array(64 * 4); for (let i = 0; i < 64; i++) { const x = i / 63 * 2 - 1, v = 0.24 + 0.36 * sstep(-0.12, 0.02, x) + 0.4 * sstep(0.34, 0.46, x); g[i * 4] = g[i * 4 + 1] = g[i * 4 + 2] = v * 255; g[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(g, 64, 1); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }); }
  // тун-материал с нашим туманом, снегом и светом фонарей. p: {vPars, vPos (вместо project_vertex), fPars, color, normal, out}
  toon(key, params, p = {}) {
    const m = new THREE.MeshToonMaterial({ gradientMap: this.grad, fog: false, ...params }), U = this.U, com = this.common;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, p.uniforms || {});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;attribute float aLm;varying float vLm;uniform float uTime,uWind;\n' + (p.vPars || ''))
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (p.vNorm || '') + `{vec3 wn=objectNormal;
#ifdef USE_INSTANCING
 wn=mat3(instanceMatrix)*wn;
#endif
 vWN=normalize(mat3(modelMatrix)*wn);}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (p.vBegin || ''))
        .replace('#include <project_vertex>', (p.vPos || '#include <project_vertex>') + `
{vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
 q=instanceMatrix*q;
#endif
 vWP=(modelMatrix*q).xyz;vLm=aLm;}` + (p.vEnd || ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;varying float vLm;\n' + com + (p.fPars || ''))
        .replace('#include <map_fragment>', p.map || '#include <map_fragment>')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 wN=normalize(vWN);float gEmit=0.;\n' + (p.color || ''))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (p.normal || ''))
        .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*(uLampCol*(vLm*uNightK*1.9)+uFlash*vec3(.5,.55,.75));\n${p.out || ''}\n#include <opaque_fragment>\ngl_FragColor.rgb=applyFog(gl_FragColor.rgb,vWP);`);
    };
    m.customProgramCacheKey = () => key + this.sfx; return m; // материалы не dispose: программы остаются в кэше и новая трасса не ждёт компиляции
  }
  shader(vs, fs, params = {}) { const { uniforms, ...rest } = params; const m = new THREE.ShaderMaterial({ uniforms: { ...this.U, ...(uniforms || {}) }, vertexShader: vs, fragmentShader: this.common + fs, ...rest }); return m; }
}
export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export const WHITE = [962 / 1024, 1 - 390 / 2048]; // белое место в атласе вывесок
// Копилка геометрии: складывает простые тела с цветом и свечением в один меш
const _v = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
export class Geo {
  constructor(field) { this.f = field; this.l = []; this.p = []; this.n = []; this.c = []; this.e = []; this.u = []; this.i = []; }
  add(g, m, col = '#ffffff', emit = 0, uvs = false) { const E = m.elements, lm = this.f ? Math.min(0.8, this.f.at(E[12], E[13], E[14]) * 0.5) : 0;
    const b = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv; _nm.getNormalMatrix(m); _c.set(col);
    for (let k = 0; k < P.count; k++) { _v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize(); this.n.push(_v.x, _v.y, _v.z); this.c.push(_c.r, _c.g, _c.b); this.e.push(emit); this.l.push(lm); this.u.push(uvs ? UV.getX(k) : WHITE[0], uvs ? UV.getY(k) : WHITE[1]); }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(b + k);
    return this;
  }
  build() { const g = new THREE.BufferGeometry(), f = (a, s) => new THREE.Float32BufferAttribute(a, s); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aEmit', f(this.e, 1)); g.setAttribute('aLm', f(this.l, 1)); g.setAttribute('uv', f(this.u, 2)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
export const PRIM = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cone: new THREE.CylinderGeometry(0, 1, 1, 10), post: new THREE.CylinderGeometry(1, 1, 1, 6), sph: new THREE.IcosahedronGeometry(1, 1), quad: new THREE.PlaneGeometry(1, 1) };
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
// система координат точки дороги: X — вправо, Y — вверх, Z — назад (лицом к едущему)
export const frame = (p, lat = 0, dy = 0) => new THREE.Matrix4().set(p.rx, 0, -p.fx, p.x + p.rx * lat, 0, 1, 0, p.y + dy, p.rz, 0, -p.fz, p.z + p.rz * lat, 0, 0, 0, 1);

// быстрый поиск ближайшей точки дороги
export function roadIndex(track) {
  const B = 24, m = new Map(); for (const p of track.pts) { const k = Math.floor(p.x / B) * 10007 + Math.floor(p.z / B); if (!m.has(k)) m.set(k, []); m.get(k).push(p); }
  return (x, z, R = 72) => { const c = Math.ceil(R / B), i = Math.floor(x / B), j = Math.floor(z / B); let b = R * R, bp = null; for (let a = -c; a <= c; a++) for (let e = -c; e <= c; e++) { const l = m.get((i + a) * 10007 + j + e); if (l) for (const p of l) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; bp = p; } } } return { d: Math.sqrt(b), p: bp }; };
}
