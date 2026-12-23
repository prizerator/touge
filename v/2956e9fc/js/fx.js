// Дым из-под колёс, искры, следы шин.
import * as THREE from 'three';
function puffTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const blobs = [[64, 66, 34], [40, 72, 22], [88, 74, 23], [52, 46, 22], [78, 48, 21]];
  g.fillStyle = '#a9b0cc'; for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y + 4, r + 2, 0, 7); g.fill(); }
  g.fillStyle = '#ffffff'; for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x - 3, y - 5, r * 0.86, 0, 7); g.fill(); }
  const im = g.getImageData(0, 0, 128, 128); for (let i = 0; i < im.data.length; i += 4) { const x = (i / 4) % 128 - 64, y = (i / 4 / 128 | 0) - 64, r = Math.hypot(x, y) / 62; im.data[i + 3] *= Math.max(0, Math.min(1, (1 - r) * 3.2)); } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
class Pool {
  constructor(scene, n, mat) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.a = new Float32Array(n * 4); this.c = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.s0 = new Float32Array(n); this.gr = new Float32Array(n); this.op = new Float32Array(n);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aD', new THREE.BufferAttribute(this.a, 4)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 3));
    this.m = new THREE.Points(g, mat); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  add(x, y, z, vx, vy, vz, life, size, grow, op, r, g, b) { const i = this.i = (this.i + 1) % this.n, j = i * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.life[i] = this.max[i] = life; this.s0[i] = size; this.gr[i] = grow; this.op[i] = op; this.c[j] = r; this.c[j + 1] = g; this.c[j + 2] = b; this.a[i * 4 + 2] = Math.random() * 6.28; }
  update(dt, grav, drag) {
    for (let i = 0; i < this.n; i++) { const k = i * 4; if (this.life[i] <= 0) { this.a[k] = 0; continue; } this.life[i] -= dt; const j = i * 3, q = 1 - drag * dt; this.v[j] *= q; this.v[j + 1] = this.v[j + 1] * q - grav * dt; this.v[j + 2] *= q; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; const t = 1 - this.life[i] / this.max[i]; this.a[k] = this.s0[i] + this.gr[i] * Math.sqrt(t); this.a[k + 1] = this.op[i] * (1 - t) * Math.min(1, t * 9) * (this.hard ? 1 + t : 1); this.a[k + 2] += dt * 0.5; }
    for (const n of ['position', 'aD', 'aC']) this.g.attributes[n].needsUpdate = true; if (this.g.attributes.aV) this.g.attributes.aV.needsUpdate = true;
  }
}
// искра — светящийся штрих вдоль полёта
const VK = `attribute vec4 aD; attribute vec3 aC,aV; varying vec4 vD; varying vec3 vC; varying vec2 vR; uniform float uH; void main(){ vC=aC; vec4 p=modelViewMatrix*vec4(position,1.), q=modelViewMatrix*vec4(position-aV*.035,1.); gl_Position=projectionMatrix*p; vec2 d=(p.xy/max(.3,-p.z)-q.xy/max(.3,-q.z)); float k=uH*projectionMatrix[1][1]*.5, w=max(1.6,aD.x*k*.28/max(.3,-p.z)), l=length(d)*k; float s=min(160.,l+w*2.); vR=vec2(w/s,l/s); vD=vec4(d.x,-d.y,aD.y,step(.001,aD.x)); gl_PointSize=aD.x>0.?s:0.; }`;
const VS = `attribute vec4 aD; attribute vec3 aC; varying vec4 vD; varying vec3 vC; uniform float uH; void main(){ vD=aD; vC=aC; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; vec4 q=projectionMatrix*(p+vec4(0.,0.,min(aD.x*.55,-p.z*.5),0.)); gl_Position.z=q.z/q.w*gl_Position.w; gl_PointSize=min(700., aD.x*uH*projectionMatrix[1][1]*.5/max(.3,-p.z)); }`;
export class FX {
  constructor(scene) {
    this.scene = scene; this.uH = { value: 800 };
    this.smoke = new Pool(scene, 1500, new THREE.ShaderMaterial({ uniforms: { t: { value: puffTex() }, uH: this.uH }, transparent: true, depthWrite: false, vertexShader: VS, fragmentShader: `uniform sampler2D t; varying vec4 vD; varying vec3 vC; void main(){ vec2 q=gl_PointCoord-.5; float c=cos(vD.z), s=sin(vD.z); vec4 x=texture2D(t, mat2(c,-s,s,c)*q+.5); float a=x.a*vD.y; if(a<.01) discard; gl_FragColor=vec4(x.rgb*vC,a);\n#include <colorspace_fragment>\n }` }));
    this.spark = new Pool(scene, 520, new THREE.ShaderMaterial({ uniforms: { uH: this.uH }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VK, fragmentShader: `varying vec4 vD; varying vec3 vC; varying vec2 vR; void main(){ vec2 q=gl_PointCoord-.5, d=normalize(vD.xy+1e-6); float a=clamp(dot(q,d),-vR.y*.5,vR.y*.5), r=length(q-d*a)/max(vR.x,.001); if(r>1.) discard; float t=vR.y>.01?a/vR.y+.5:1.; gl_FragColor=vec4(mix(vC*vec3(1.,.55,.3),vC*1.5+.25,t*(1.-r*.6)),vD.z*(1.-r*r)*(.25+.75*t)); }` })); this.spark.g.setAttribute('aV', new THREE.BufferAttribute(this.spark.v, 3));
    const N = this.N = 2400, g = this.sg = new THREE.BufferGeometry(); this.sp = new Float32Array(N * 12); this.sa = new Float32Array(N * 4); this.si = 0;
    const ix = new Uint32Array(N * 6); for (let i = 0; i < N; i++) ix.set([0, 1, 2, 2, 1, 3].map((q) => q + i * 4), i * 6);
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.sa, 1));
    this.skid = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: `attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying float v; void main(){ gl_FragColor=vec4(.02,.02,.035,v); }` })); this.skid.frustumCulled = false; this.skid.renderOrder = 2; scene.add(this.skid);
    this.tint = [1, 1, 1];
  }
  clear() { this.sa.fill(0); this.sp.fill(0); this.sg.attributes.a.needsUpdate = this.sg.attributes.position.needsUpdate = true; this.smoke.life.fill(0); this.spark.life.fill(0); }
  // o — машина (своя или чужая), st — её личное состояние следов
  car(dt, o, st, wet, biome) {
    const S = Math.sin(o.yaw), C = Math.cos(o.yaw), v = o.speed, dm = o.dmg; st.acc = (st.acc || 0) + dt; const slip = o.grounded ? o.slip : 0;
    for (const w of [0, 1]) {
      const sx = w ? 0.74 : -0.74, px = o.x + C * sx - S * 1.25, pz = o.z + S * sx + C * 1.25, py = o.y + 0.03, L = st[w] || (st[w] = { on: false });
      if (slip > 0.22 && v > 3) {
        if (!L.on) { L.on = true; L.x = px; L.y = py; L.z = pz; L.a = 0; }
        const dx = px - L.x, dz = pz - L.z, l = Math.hypot(dx, dz);
        if (l > 6) L.on = false; else if (l > 0.55) {
          const hx = -dz / l * 0.11, hz = dx / l * 0.11, a = Math.min(0.62, slip * 0.7) * (1 - wet * 0.6), q = this.si = (this.si + 1) % this.N;
          const ox = L.hx ?? hx, oz = L.hz ?? hz; this.sp.set([L.x + ox, L.y, L.z + oz, L.x - ox, L.y, L.z - oz, px + hx, py, pz + hz, px - hx, py, pz - hz], q * 12); this.sa[q * 4] = this.sa[q * 4 + 1] = L.a; this.sa[q * 4 + 2] = this.sa[q * 4 + 3] = a;
          const A = this.sg.attributes; A.position.addUpdateRange(q * 12, 12); A.a.addUpdateRange(q * 4, 4); A.position.needsUpdate = A.a.needsUpdate = true;
          L.x = px; L.y = py; L.z = pz; L.a = a; L.hx = hx; L.hz = hz;
        }
      } else { L.on = false; L.hx = undefined; }
    }
    while (st.acc > 0.022) {
      st.acc -= 0.022; const t = this.tint, R = Math.random;
      if (slip > 0.3 && v > 4) for (const sx of [-0.74, 0.74]) { const w = wet > 0.4 ? 0.55 : 1, sn = biome === 'snow'; this.smoke.add(o.x + C * sx - S * 1.35 + (R() - 0.5) * 0.3, o.y + 0.2, o.z + S * sx + C * 1.35 + (R() - 0.5) * 0.3, o.vx * 0.32 + (R() - 0.5) * 1.6, 0.5 + R() * 0.9, o.vz * 0.32 + (R() - 0.5) * 1.6, (sn ? 0.8 : 1.1) + R() * 0.7 * w, 0.35, (1.7 + R() * 1.2) * w, slip * 0.34 * w, t[0], t[1], t[2]); st.puff = (st.puff || 0) + slip * Math.min(1, v / 14); if (st.puff > 2.6) { st.puff = 0; const q = st.side = -(st.side || 1); this.smoke.add(o.x + C * 0.8 * q - S * 1.7, o.y + 0.32, o.z + S * 0.8 * q + C * 1.7, o.vx * 0.22 + C * q * 1.7 + (R() - 0.5), 0.9 + R() * 1.1, o.vz * 0.22 + S * q * 1.7 + (R() - 0.5), 1 + R() * 0.7, 0.55, (2 + R() * 1.3) * w, 0.8 * w, t[0], t[1], t[2]); } } // крупные клубы, как в мультике
      const d = Math.max(dm.f, (dm.f + dm.r + dm.l + dm.rt) / 3); if (d > 0.5 && R() < (d - 0.4) * 0.9) { const g = 0.55 - d * 0.42; this.smoke.add(o.x + S * 1.6, o.y + 0.85, o.z - C * 1.6, o.vx * 0.6 + (R() - 0.5), 1.4 + R(), o.vz * 0.6 + (R() - 0.5), 1.2, 0.3, 1.5, 0.5, g, g, g); }
      if (o.tumble && this.near && R() < 0.35 && this.near(o)) this.smoke.add(o.x, o.y - 0.4, o.z, (R() - 0.5) * 4, R() * 2, (R() - 0.5) * 4, 1.1, 0.6, 2.2, 0.4, 0.72 * t[0], 0.62 * t[1], 0.5 * t[2]);
    }
  }
  sparks(x, y, z, vx, vz, n) { const R = Math.random; for (let i = 0; i < n; i++) this.spark.add(x + (R() - 0.5) * 0.6, y + R() * 0.5, z + (R() - 0.5) * 0.6, vx * 0.5 + (R() - 0.5) * 7, 1 + R() * 4.5, vz * 0.5 + (R() - 0.5) * 7, 0.25 + R() * 0.45, 0.1 + R() * 0.09, 0, 1, 1, 0.62 + R() * 0.3, 0.25); }
  // сноп вдоль скольжения: от стены или чужого борта; n — сколько штрихов, (nx, nz) — от чего отлетает
  grind(x, y, z, vx, vz, nx, nz, n) { const R = Math.random; for (let i = 0; i < n; i++) { const b = R(), k = 0.25 + R() * 0.55, w = R(); this.spark.add(x + (R() - 0.5) * 0.5, y + (R() - 0.3) * 0.35, z + (R() - 0.5) * 0.5, vx * k + nx * (1 + R() * 4) + (R() - 0.5) * 3, 1.2 + R() * 5.5, vz * k + nz * (1 + R() * 4) + (R() - 0.5) * 3, 0.28 + R() * 0.5, 0.13 + b * 0.12, 0, 1, 1, 0.62 + w * 0.35, 0.2 + w * 0.45); } }
  update(dt, h) { this.uH.value = h; this.smoke.update(dt, -0.15, 1.5); this.spark.update(dt, 12, 0.6); }
}
