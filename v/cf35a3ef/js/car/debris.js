import * as THREE from 'three';
// Физика отлетевших кусков: отскок и качение по groundAt, жизнь ~10 с, не больше 14 на машину и 32 на всех.
const ALL = [], G = 9.8, LIFE = 10, MAX = 14, MAX_ALL = 32;
const n = new THREE.Vector3(), a = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
export class Debris {
  constructor(groundAt) { this.groundAt = groundAt; this.list = []; }
  // o — Object3D (центр в центре куска) или null для колеса; half — полуразмеры
  add({ o, half, v, spin, wheel = null, plane = null, onEnd = null }) {
    while (this.list.length >= MAX) this.kill(0); while (ALL.length >= MAX_ALL) ALL[0].owner.kill(ALL[0].owner.list.indexOf(ALL[0]));
    const p = { owner: this, o, half, v, w: spin, wheel, plane, onEnd, t: 0, ang: 0, lean: 0, still: 0 }; this.list.push(p); ALL.push(p); return p;
  }
  kill(i) { const p = this.list[i]; if (!p) return; this.list.splice(i, 1); ALL.splice(ALL.indexOf(p), 1); p.onEnd(p); }
  clear() { while (this.list.length) this.kill(this.list.length - 1); }
  ground(p, x, z) { // высота и нормаль
    if (this.groundAt) { const e = .7, h = this.groundAt(x, z), hx = this.groundAt(x + e, z), hz = this.groundAt(x, z + e); if (Number.isFinite(h + hx + hz)) { n.set(-(hx - h) / e, 1, -(hz - h) / e).normalize(); return h; } }
    const c = p.plane; n.copy(c.n); return c.p.y - ((x - c.p.x) * n.x + (z - c.p.z) * n.z) / Math.max(.2, n.y);
  }
  step(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i], o = p.o, v = p.v; p.t += dt;
      v.y -= G * dt; o.position.addScaledVector(v, dt);
      const g = this.ground(p, o.position.x, o.position.z); let sup;
      if (p.wheel) sup = p.lean > 1.2 ? .11 : .31; else { sup = 0; for (let k = 0; k < 3; k++) sup += Math.abs(a.copy(AX[k]).applyQuaternion(o.quaternion).dot(n)) * p.half.getComponent(k); sup *= .8; }
      const d = (o.position.y - g) * n.y;
      if (d < sup) { o.position.addScaledVector(n, sup - d); const vn = v.dot(n); if (vn < 0) v.addScaledVector(n, -vn * (vn < -1.5 ? (p.wheel ? 1.55 : 1.35) : 1)); const sp = v.length();
        if (p.wheel) { v.multiplyScalar(Math.exp(-dt * (p.lean > 1.2 ? 2.5 : .12))); if (sp < 1.3) p.lean = Math.min(1.5, p.lean + dt * 3); }
        else { v.multiplyScalar(Math.exp(-dt * (n.y < .85 ? .35 : 1.5))); w.crossVectors(n, v).multiplyScalar(1 / Math.max(sup, .16)); p.w.lerp(w, 1 - Math.exp(-dt * 9)); p.w.clampLength(0, 16);
          if (sp < 1.6) { let k = p.half.x < p.half.y ? (p.half.x < p.half.z ? 0 : 2) : (p.half.y < p.half.z ? 1 : 2); a.copy(AX[k]).applyQuaternion(o.quaternion); if (a.dot(n) < 0) a.negate(); q.setFromUnitVectors(a, n); w.set(q.x, q.y, q.z).multiplyScalar(6); p.w.lerp(w, 1 - Math.exp(-dt * 10)); } } }
      if (p.wheel) { const h = Math.hypot(v.x, v.z); if (h > .3) p.yaw = Math.atan2(-v.x, -v.z); p.ang -= h / .31 * dt; o.quaternion.setFromAxisAngle(AX[1], p.yaw || 0); q.setFromAxisAngle(AX[2], p.lean + Math.sin(p.t * 7) * .1); o.quaternion.multiply(q); q.setFromAxisAngle(X, p.ang); o.quaternion.multiply(q); }
      else { const l = p.w.length(); if (l > .001) o.quaternion.premultiply(q.setFromAxisAngle(a.copy(p.w).multiplyScalar(1 / l), l * dt)).normalize(); }
      const k = Math.min(1, (LIFE - p.t) / .6); o.scale.setScalar(Math.max(.001, k)); if (k <= 0) this.kill(i); }
  }
}
