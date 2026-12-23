// Картинки для меню гаража: каждый вариант снимается с настоящей модели, по одной за несколько кадров.
import * as THREE from 'three';
const W = 200, H = 130;
// ключ: [поворот, наклон, расстояние, точка] — откуда снимать
const VIEW = { type: [0.62 + Math.PI, 0.2, 5.6, [0, 0.55, 0]], livery: [Math.PI * 0.62, 0.2, 5.6, [0, 0.6, 0]], kit: [0.7 + Math.PI, 0.1, 4.9, [0.1, 0.45, -0.7]], wing: [0.72, 0.24, 4.6, [0, 0.85, 1.1]], wheel: [Math.PI * 0.56, 0.05, 1.75, null] };
export function createThumbs(renderer, createCar, CB) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 60), hem = new THREE.HemisphereLight('#ffffff', '#7a6ca8', 2.2), sun = new THREE.DirectionalLight('#fff3e0', 2.4); sun.position.set(-3, 6, -4); scene.add(hem, sun);
  const done = new Map(), want = []; let car = null, tick = 0; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x2 = cv.getContext('2d');
  const id = (k, v, c) => (k === 'lever' ? `lever:${v}` : k === 'cabin' ? `cabin:${v}:${c.type}` : k === 'type' ? `type:${v}:${c.paint}` : `${k}:${v}:${c.type}:${c.paint}:${k === 'wheel' ? c.rim : c.accent}`);
  function shoot(k, v, c) {
    let g = null, tmp = false; const from = (yaw, pit, d, p) => { cam.position.set(p[0] + Math.sin(yaw) * Math.cos(pit) * d, p[1] + Math.sin(pit) * d, p[2] + Math.cos(yaw) * Math.cos(pit) * d); cam.lookAt(...p); }; cam.fov = 30;
    if (k === 'lever') { g = CB.leverModel(v); tmp = true; if (v === 'stock') from(0.9, 0.35, 0.62, [0, 0.1, 0.09]); else if (v === 'katana' || v === 'hydro') from(0.5, 0.2, 0.75, [0, g.userData.y - 0.09, 0]); else from(v === 'piston' ? 0.7 : 0.25, 0.16, 0.36, [0, g.userData.y - 0.012, 0]); }
    else { const base = { type: c.type, paint: c.paint, accent: c.accent, livery: 'none', kit: 'stock', wing: 'none', wheel: 'eight', rim: c.rim, neon: 'none', lights: 'warm', flame: 'orange', neonfx: 'steady', [k]: v }; if (!car) car = createCar(base, { texSize: 512, groundAt: () => 0 }); else car.setConfig(base);
      if (k === 'cabin') { g = CB.buildCabin({ type: c.type, cabin: v, lever: 'stock' }, car.shape, true); tmp = true; const q = g.userData.view; cam.fov = 62; cam.position.set(-0.12, q.eye[1] + 0.02, q.eye[2] + 0.12); cam.lookAt(0.06, q.at[1] - 0.1, q.at[2] + 0.1); }
      else { g = car.group; car.update(0.016, { night: 0, speed: 0 }); const q = VIEW[k], S = car.shape.S; from(q[0], q[1], q[2], q[3] || [S.W, 0.33, S.zF]); } }
    cam.updateProjectionMatrix(); scene.add(g); const pr = renderer.getPixelRatio(), w = W * 2 / pr, h = H * 2 / pr, auto = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(null); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); scene.background = BG; renderer.render(scene, cam);
    const el = renderer.domElement; x2.imageSmoothingQuality = 'high'; x2.drawImage(el, 0, el.height - H * 2, W * 2, H * 2, 0, 0, W, H); renderer.setScissorTest(false); renderer.autoClear = auto; const sz = renderer.getSize(new THREE.Vector2()); renderer.setViewport(0, 0, sz.x, sz.y); g.removeFromParent(); if (tmp) CB.freeCabin(g);
    return cv.toDataURL('image/webp', 0.86);
  }
  const BG = new THREE.Color('#5b4a94');
  return {
    fill(root, c) { want.length = 0; root.querySelectorAll('img[data-th]').forEach((e) => { const [k, v] = e.dataset.th.split(':'), q = id(k, v, c); if (done.has(q)) e.src = done.get(q); else want.push([e, k, v, { ...c }, q]); }); },
    step() { if (!want.length || ++tick % 3) return; const [e, k, v, c, q] = want.shift(); if (!e.isConnected) return; try { done.set(q, shoot(k, v, c)); e.src = done.get(q); } catch (err) { console.warn('thumb', k, v, err); } },
    get left() { return want.length; },
  };
}
