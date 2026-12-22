// Бонусы на дороге: коробки с едой, лапша в соседа, ускорение, лужа бульона, дорожные работы с конусами.
import * as THREE from 'three';
import { Geo, PRIM as B, M4 } from './world/util.js';
export const ITEMS = { noodle: 'Noodles', nitro: 'Nitro', broth: 'Hot broth' }, KIND = ['noodle', 'nitro', 'broth'];
const mat = (o = {}) => new THREE.MeshToonMaterial({ vertexColors: true, ...o }), Z = new THREE.Matrix4().makeScale(0, 0, 0), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P3 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), MM = new THREE.Matrix4();
const at = (x, y, z, rx, ry, rz) => MM.compose(P3.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S1);
const boxGeo = () => { const g = new Geo(), t = new THREE.CylinderGeometry(0.62, 0.44, 0.72, 4, 1).rotateY(Math.PI / 4); g.add(t, M4(0, 0, 0), '#fff4dc'); g.add(t, M4(0, -0.1, 0, 1.03, 0.36, 1.03), '#ff2e4c'); for (const a of [0, Math.PI]) g.add(B.box, M4(0, 0.42, Math.cos(a) * 0.2, 0.8, 0.05, 0.46, Math.cos(a) * 0.45), '#fffaf0'); g.add(new THREE.TorusGeometry(0.3, 0.025, 5, 14, Math.PI), M4(0, 0.42, 0), '#8a8f9c'); for (const s of [-1, 1]) g.add(B.post, M4(s * 0.1, 0.62, 0.1, 0.03, 0.75, 0.03, 0.35, 0, s * 0.2), '#d8742a'); return g.build(); };
const bowlGeo = () => { const g = new Geo(); g.add(new THREE.CylinderGeometry(0.42, 0.22, 0.3, 12), M4(0, 0, 0), '#e0283c'); g.add(new THREE.CylinderGeometry(0.39, 0.39, 0.05, 12), M4(0, 0.15, 0), '#ffd98a'); for (let i = 0; i < 6; i++) g.add(new THREE.TorusGeometry(0.1 + i * 0.045, 0.03, 4, 12), M4(0, 0.19, 0, 1, 1, 1, 1.4 + i * 0.05, i), '#ffe9a8'); g.add(B.cyl, M4(0.14, 0.22, 0.1, 0.1, 0.03, 0.1), '#ffffff'); g.add(B.cyl, M4(0.14, 0.24, 0.1, 0.05, 0.03, 0.05), '#ff7fa6'); return g.build(); };
const coneGeo = () => { const g = new Geo(); g.add(B.box, M4(0, 0.03, 0, 0.46, 0.06, 0.46), '#c8380f'); g.add(new THREE.CylinderGeometry(0.045, 0.18, 0.72, 10), M4(0, 0.4, 0), '#ff5a14'); for (const [y, r] of [[0.36, 0.142], [0.55, 0.104]]) g.add(new THREE.CylinderGeometry(r - 0.022, r, 0.12, 10), M4(0, y, 0), '#ffffff'); return g.build(); };
const boardGeo = () => { const g = new Geo(); for (const s of [-1, 1]) { g.add(B.box, M4(s * 0.8, 0.5, 0, 0.07, 1, 0.07), '#e8e4da'); g.add(B.box, M4(s * 0.8, 0.04, 0, 0.1, 0.08, 0.7), '#5a5a66'); } for (const y of [0.45, 0.82]) for (let i = 0; i < 8; i++) g.add(B.box, M4(-0.88 + i * 0.25, y, 0.05, 0.25, 0.24, 0.05), i % 2 ? '#1a1626' : '#ffc91f'); return g.build(); };
const digGeo = () => { const g = new Geo(), y = '#ffb31a', k = '#2a2636'; for (const s of [-1, 1]) { g.add(B.box, M4(s * 0.62, 0.28, 0, 0.36, 0.5, 2.1), k); for (const z of [-0.95, 0.95]) g.add(B.cyl, M4(s * 0.62, 0.28, z, 0.27, 0.37, 0.27, 0, 0, Math.PI / 2), '#4a4658'); } g.add(B.box, M4(0, 0.78, 0.15, 1.5, 0.5, 1.7), y); g.add(B.box, M4(-0.3, 1.45, 0.1, 0.8, 0.95, 0.95), y); g.add(B.box, M4(-0.3, 1.52, 0.1, 0.84, 0.55, 0.8), '#a8dcec'); g.add(B.box, M4(-0.3, 1.97, 0.1, 0.95, 0.1, 1.1), '#fff4dc'); g.add(B.box, M4(0.35, 1.5, -1.0, 0.2, 0.24, 1.9, 0.7), y); g.add(B.box, M4(0.35, 1.55, -2.1, 0.17, 0.2, 1.5, -0.95), y); g.add(B.box, M4(0.35, 0.8, -2.55, 0.62, 0.45, 0.45, 0.4), k); for (const q of [[1.5, 0.3, 1.9, 0.8], [1.9, 0.25, 1.2, 0.6], [-1.3, 0.22, 2.1, 0.55]]) g.add(B.sph, M4(q[0], q[1] * 0.4, q[2], q[3], q[1] * 1.6, q[3]), '#7a5a44'); return g.build(); };
const brothGeo = () => { const g = new Geo(), R = [[0, 0, 1.5], [0.9, 0.5, 0.9], [-0.8, 0.8, 0.85], [0.3, -1.1, 0.8], [-1, -0.6, 0.7]]; for (const [x, z, r] of R) g.add(B.cyl, M4(x, 0, z, r, 0.02, r), '#b8641a'); for (const [x, z, r] of R) g.add(B.cyl, M4(x, 0.012, z, r * 0.8, 0.02, r * 0.8), '#f0a038'); for (let i = 0; i < 7; i++) g.add(new THREE.TorusGeometry(0.28 + (i % 3) * 0.12, 0.045, 4, 12, 3.6), M4(Math.sin(i * 2.4) * 0.8, 0.035, Math.cos(i * 1.9) * 0.8, 1, 1, 1, Math.PI / 2, 0, i), '#ffe9a8'); g.add(B.cyl, M4(0.4, 0.04, 0.3, 0.2, 0.03, 0.2), '#ffffff'); g.add(B.cyl, M4(0.4, 0.055, 0.3, 0.09, 0.03, 0.09), '#ff7fa6'); return g.build(); };
function signTex(sd) { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#ffc91f'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#1a1626'; g.lineWidth = 12; g.strokeRect(10, 10, 236, 236); g.fillStyle = '#1a1626'; g.textAlign = 'center'; g.font = '58px Dela'; g.fillText('工事中', 128, 82); g.font = '600 34px Kanit'; g.fillText('ROAD WORK', 128, 124); g.save(); g.translate(128, 186); g.scale(-sd, 1); g.beginPath(); g.moveTo(-70, -14); g.lineTo(10, -14); g.lineTo(10, -42); g.lineTo(74, 0); g.lineTo(10, 42); g.lineTo(10, 14); g.lineTo(-70, 14); g.fill(); g.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let G = null; const geos = () => (G ||= { box: boxGeo(), bowl: bowlGeo(), cone: coneGeo(), board: boardGeo(), dig: digGeo(), broth: brothGeo() });

export class Items {
  // hit(r, kind): что делать, когда попали в свою машину; fx: искры и брызги
  constructor(scene, track) {
    const g = geos(), T = track, inst = (geo, n, m = mat()) => { const q = new THREE.InstancedMesh(geo, m, Math.max(1, n)); q.count = n; q.frustumCulled = false; q.castShadow = true; q.receiveShadow = true; scene.add(q); return q; };
    this.track = T; this.scene = scene; this.t = 0; this.flying = []; this.spills = []; this.cones = []; this.boards = []; this.digs = [];
    for (const w of T.works) {
      const put = (L, i, lat, yaw = 0) => { const p = T.pts[i], x = p.x + p.rx * lat, z = p.z + p.rz * lat; L.push({ x0: x, y0: p.y, z0: z, ry: -p.th + yaw, i }); }, hw = T.pts[w.i0].hw;
      for (let k = 0; k <= 5; k++) put(this.cones, w.i0 - 6 + k, w.sd * (hw - 0.4 - k / 5 * (hw - 1.1))); for (let i = w.i0; i <= w.i1; i += 2) put(this.cones, i, w.sd * 0.7); for (let k = 1; k <= 3; k++) put(this.cones, w.i1 + k, w.sd * (0.7 + k * 1.4));
      put(this.boards, w.i0 + 1, w.sd * 2); put(this.boards, w.i0 + 1, w.sd * 4.1); put(this.digs, w.i0 + 7, w.sd * 3.4);
      const p = T.pts[Math.max(0, w.i0 - 30)], l = w.sd * (p.hw + 0.75), s = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: signTex(w.sd), side: THREE.DoubleSide })), post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2, 0.1), new THREE.MeshToonMaterial({ color: '#8a8f9c' })); face.position.set(0, 1.9, 0.07); post.position.y = 1; s.add(face, post); s.position.set(p.x + p.rx * l, T.heightAt(p.x + p.rx * l, p.z + p.rz * l), p.z + p.rz * l); s.rotation.y = -p.th; scene.add(s); (this.signs ||= []).push(face);
    }
    this.mCone = inst(g.cone, this.cones.length); this.mBoard = inst(g.board, this.boards.length); this.mDig = inst(g.dig, this.digs.length);
    this.mLamp = inst(new THREE.SphereGeometry(0.11, 8, 6), this.boards.length, new THREE.MeshBasicMaterial({ color: '#ffb02e' })); this.mLamp.castShadow = false;
    this.mBox = inst(g.box, T.boxes.length, mat({ emissive: '#5a4636' })); this.mRing = inst(new THREE.RingGeometry(0.75, 0.95, 28).rotateX(-Math.PI / 2), T.boxes.length, new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.75, depthWrite: false })); this.mRing.castShadow = false;
    this.mBowl = inst(g.bowl, 4); this.mSpill = inst(g.broth, 8); this.mSpill.castShadow = false; this.reset();
  }
  reset() {
    this.flying.length = 0; this.spills.length = 0; this.off = this.track.boxes.map(() => 0);
    for (const L of [this.cones, this.boards]) for (const o of L) Object.assign(o, { x: o.x0, y: o.y0, z: o.z0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, wx: 0, wz: 0, hit: false, still: true });
    this.digs.forEach((o, i) => this.mDig.setMatrixAt(i, at(o.x0, o.y0, o.z0, 0, o.ry, 0))); this.mDig.instanceMatrix.needsUpdate = true; this.dirty = true;
  }
  take(i) { if (this.off[i] > 0) return false; this.off[i] = 9; return true; }
  // кого видно для броска: ближайший впереди, иначе ближайший сзади
  target(r, racers) { let b = null, bd = 1e9; for (const q of racers) { if (q === r || !q.o || q.fin || q.o.tumble) continue; const d = q.o.s - r.o.s, k = d > -3 ? Math.max(0, d) : -d * 2 + 60; if (d < 150 && d > -50 && k < bd) { bd = k; b = q; } } return b; }
  throw(from, to) { if (this.flying.length > 3) this.flying.shift(); this.flying.push({ from, to, x: from.o.x, y: from.o.y + 1.5, z: from.o.z, t: 0, T: Math.min(1.15, 0.55 + Math.hypot(to.o.x - from.o.x, to.o.z - from.o.z) / 110) }); }
  spill(x, z, by) { if (this.spills.length > 7) this.spills.shift(); this.spills.push({ x, z, y: this.track.heightAt(x, z) + 0.03, t: 0, by }); }
  update(dt, racers, cb) {
    const T = this.track; this.t += dt; const t = this.t;
    // коробки
    T.boxes.forEach((b, i) => { if (this.off[i] > 0) this.off[i] = Math.max(0, this.off[i] - dt); const on = this.off[i] <= 0; this.mBox.setMatrixAt(i, on ? at(b.x, b.y + 0.95 + Math.sin(t * 2.4 + i) * 0.12, b.z, 0, t * 1.6 + i, 0.12) : Z); this.mRing.setMatrixAt(i, on ? at(b.x, b.y + 0.05, b.z, 0, 0, 0) : Z); if (on) for (const r of racers) if (r.car && !r.fin && !r.item && !r.car.tumble && (r.car.x - b.x) ** 2 + (r.car.z - b.z) ** 2 < 4.4) { if (this.take(i)) cb.pick(r, i); break; } });
    this.mBox.instanceMatrix.needsUpdate = this.mRing.instanceMatrix.needsUpdate = true;
    // конусы и барьеры: разлетаются, машина чуть теряет ход
    let ch = this.dirty; const near = (o) => { for (const r of racers) { const c = r.o; if (!c || c.x === undefined || c.tumble) continue; const dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > 9) continue; const S = Math.sin(c.yaw), C = Math.cos(c.yaw), f = dx * S - dz * C, w = dx * C + dz * S; if (Math.abs(f) < 2.2 && Math.abs(w) < (o.wide || 1.05)) return r; } return null; };
    for (const [L, M, big] of [[this.cones, this.mCone, 0], [this.boards, this.mBoard, 1]]) L.forEach((o, i) => {
      o.wide = big ? 1.75 : 1.05;
      if (!o.hit) { const r = near(o); if (r && Math.hypot(r.o.vx, r.o.vz) > 1.5) { const c = r.o, v = Math.hypot(c.vx, c.vz); o.hit = true; o.still = false; o.vx = c.vx * 0.85 + (Math.random() - 0.5) * 4; o.vz = c.vz * 0.85 + (Math.random() - 0.5) * 4; o.vy = 2 + Math.min(4, v * 0.12); o.wx = (Math.random() - 0.5) * 14; o.wz = (Math.random() - 0.5) * 14; cb.knock(r, big, v); } }
      if (!o.still) { ch = true; o.vy -= 12 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rx += o.wx * dt; o.rz += o.wz * dt; const h = T.heightAt(o.x, o.z) + 0.12; if (o.y < h) { o.y = h; o.vy = Math.abs(o.vy) * 0.35; const q = 0.62; o.vx *= q; o.vz *= q; o.wx *= q; o.wz *= q; if (Math.hypot(o.vx, o.vz) < 0.4 && o.vy < 0.6) { o.still = true; o.rx = Math.PI / 2; o.rz = 0; } } }
      if (ch || !o.still) { M.setMatrixAt(i, at(o.x, o.y, o.z, o.rx, o.ry, o.rz)); M.instanceMatrix.needsUpdate = true; }
      if (big) { const on = Math.sin(t * 7 + i * 2) > 0 && !o.hit; this.mLamp.setMatrixAt(i, on ? at(o.x, o.y + 1.12, o.z, 0, 0, 0) : Z); this.mLamp.instanceMatrix.needsUpdate = true; }
    }); this.dirty = false;
    // экскаватор — твёрдый: мягко выталкивает
    for (const o of this.digs) for (const r of racers) { const c = r.car; if (!c || c.tumble) continue; const dx = c.x - o.x0, dz = c.z - o.z0, d = Math.hypot(dx, dz) || 1, R = 2.35; if (d < R && Math.abs(c.y - o.y0) < 2) { const nx = dx / d, nz = dz / d, vn = c.vx * nx + c.vz * nz; const k = Math.min(R - d, 0.12); c.x += nx * k; c.z += nz * k; if (vn < 0) { c.vx -= nx * vn * 1.05; c.vz -= nz * vn * 1.05; c.vx *= 0.9; c.vz *= 0.9; c.hitT = 1.5; if (vn < -2) { c.hurt('f', Math.min(0.2, -vn * 0.012)); cb.knock(r, 2, -vn); } } } }
    // лапша в полёте
    for (let i = 0; i < 4; i++) { const f = this.flying[i]; if (!f) { this.mBowl.setMatrixAt(i, Z); continue; } f.t += dt; const k = Math.min(1, f.t / f.T), o = f.to.o; this.mBowl.setMatrixAt(i, at(f.x + (o.x - f.x) * k, f.y + (o.y + 1.1 - f.y) * k + Math.sin(k * Math.PI) * 3.2, f.z + (o.z - f.z) * k, f.t * 9, f.t * 4, 0)); if (k >= 1) { this.flying.splice(i, 1); i--; cb.splat(f.to, f.from); } } this.mBowl.instanceMatrix.needsUpdate = true;
    // бульон на дороге
    for (let i = this.spills.length - 1; i >= 0; i--) { const s = this.spills[i]; s.t += dt; if (s.t > 28) { this.spills.splice(i, 1); continue; } for (const r of racers) if (r.car && !r.car.tumble && !(r === s.by && s.t < 1.5) && r.car.slick <= 0 && (r.car.x - s.x) ** 2 + (r.car.z - s.z) ** 2 < 4.5 && r.car.speed > 5) cb.slip(r); }
    for (let i = 0; i < 8; i++) { const s = this.spills[i]; if (s) { const q = Math.min(1, s.t * 4) * Math.min(1, (28 - s.t) * 0.7); at(s.x, s.y, s.z, 0, i, 0).scale(P3.set(q, 1, q)); this.mSpill.setMatrixAt(i, MM); } else this.mSpill.setMatrixAt(i, Z); } this.mSpill.instanceMatrix.needsUpdate = true;
  }
}
