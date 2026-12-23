// Последний штрих кадра: мягкое свечение яркого, лучи и блик солнца, цвет под время суток, виньетка. Без библиотек.
import * as THREE from 'three';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
// тон: тени, света, контраст, насыщенность, сила свечения, порог
const GRADE = {
  day: { sh: [0.985, 1.0, 1.025], hi: [1.015, 1.008, 0.985], con: 0.07, sat: 1.07, bloom: 0.30, th: 1.0 },
  sunset: { sh: [0.99, 0.965, 1.05], hi: [1.035, 1.0, 0.965], con: 0.09, sat: 1.07, bloom: 0.42, th: 0.96 },
  dawn: { sh: [0.98, 0.995, 1.04], hi: [1.03, 1.005, 0.975], con: 0.06, sat: 1.06, bloom: 0.42, th: 0.97 },
  night: { sh: [0.96, 0.98, 1.08], hi: [1.03, 1.0, 0.98], con: 0.10, sat: 1.10, bloom: 0.62, th: 0.86 },
};

// скорость: кадр смазан от точки схода к краям, своя машина и дорога перед ней остаются чёткими
const RB = `vec3 radial(){vec2 d=u-vec2(.5,.56),q=(u-vec2(.5,.36))*vec2(asp*.85,1.);float k=smoothstep(.16,.62,length(q))*rb;vec2 e=d*k*.24;float n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 c=vec3(0.);for(int i=0;i<10;i++)c+=min(ok(texture2D(t,u-e*((float(i)+n)/10.)).rgb),4.);return c*.1;}`;

export function createPost(renderer, { quality = 'high' } = {}) {
  let low = quality === 'low', W = 0, H = 0, grade = GRADE.sunset, wk = 1, rt = null, br = [], bl = [];
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const mk = (fs, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'varying vec2 u;' + fs, depthTest: false, depthWrite: false, toneMapped: false });
  const T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() });
  // яркое: в четверть размера, 4 билинейные выборки
  const mBright = mk(`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 ok(vec3 c){return vec3(c.r>=0.&&c.r<1e3?c.r:0.,c.g>=0.&&c.g<1e3?c.g:0.,c.b>=0.&&c.b<1e3?c.b:0.);}void main(){vec3 c=min(ok(texture2D(t,u+px*vec2(-1.,-1.)).rgb),3.)+min(ok(texture2D(t,u+px*vec2(1.,-1.)).rgb),3.)+min(ok(texture2D(t,u+px*vec2(-1.,1.)).rgb),3.)+min(ok(texture2D(t,u+px*vec2(1.,1.)).rgb),3.);c*=.25;float m=max(c.r,max(c.g,c.b));float k=max(m-th,0.);k=k*k/(k+.18);gl_FragColor=vec4(c*k/max(m,1e-3),1.);}`, { t: T(), px: V2(), th: { value: 1 } });
  const mBlur = mk(`uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;c+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`, { t: T(), d: V2() });
  // лучи: радиальное размытие яркого от солнца
  const mRays = mk(`uniform sampler2D t;uniform vec2 s;uniform float asp;void main(){vec2 d=(s-u)*.062;vec2 p=u;float n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));p+=d*n;vec3 c=vec3(0.);float w=1.;for(int i=0;i<14;i++){c+=texture2D(t,p).rgb*w*step(0.,p.y)*step(p.y,1.);p+=d;w*=.93;}vec2 q=(u-s)*vec2(asp,1.);gl_FragColor=vec4(c/9.*exp(-dot(q,q)*1.1),1.);}`, { t: T(), s: V2(), asp: { value: 1 } });
  const mOut = mk(`uniform sampler2D t,b0,b1,b2,ry;uniform vec3 sh,hi,sc;uniform float con,sat,bl,rk,fk,asp,tm;uniform vec2 s;uniform float rb;
vec3 ok(vec3 c){return vec3(c.r>=0.&&c.r<1e3?c.r:0.,c.g>=0.&&c.g<1e3?c.g:0.,c.b>=0.&&c.b<1e3?c.b:0.);}
float ring(vec2 p,float r,float w){float d=length(p);return smoothstep(w,0.,abs(d-r));}
${RB}
void main(){vec3 c=rb>.01?radial():texture2D(t,u).rgb;/* битый пиксель (NaN) берём у соседа */if(!(c.r+c.g+c.b>=0.&&c.r+c.g+c.b<1e4)){vec2 e=1.5/vec2(textureSize(t,0));c=max(ok(texture2D(t,u+e).rgb),ok(texture2D(t,u-e).rgb));}vec3 b=texture2D(b0,u).rgb*.55+texture2D(b1,u).rgb*.75+texture2D(b2,u).rgb*.9;c+=b*bl;
 if(rk>0.)c+=texture2D(ry,u).rgb*rk*sc;
 if(fk>.003){vec2 a=vec2(asp,1.),v=(vec2(.5)-s);vec3 f=vec3(0.);vec2 p1=(u-(s+v*.62))*a,p2=(u-(s+v*1.25))*a,p3=(u-(s+v*1.62))*a,p4=(u-(s+v*2.1))*a;f+=vec3(.9,.55,.3)*smoothstep(.045,.03,length(p1))*.10;f+=vec3(.4,.8,.7)*smoothstep(.028,.02,length(p2))*.12;f+=vec3(.6,.5,1.)*smoothstep(.085,.06,length(p3))*.07;f+=vec3(1.,.6,.5)*ring(p4,.13,.018)*.08;vec2 q=(u-s)*a;f+=sc*exp(-abs(q.y)*95.)*exp(-abs(q.x)*3.2)*.22;c+=f*fk;}
 float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);vec3 x=clamp(c,0.,1.);x=mix(x,x*x*(3.-2.*x),con*2.);x*=mix(sh,hi,smoothstep(.1,.8,l));
 vec2 q=(u-.5)*vec2(.92,1.);float vg=smoothstep(.36,.86,length(q));x*=1.-vg*.34;x+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;gl_FragColor=vec4(x,1.);}`, { t: T(), b0: T(), b1: T(), b2: T(), ry: T(), sh: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3() }, sc: { value: new THREE.Color(1, 1, 1) }, con: { value: 0 }, sat: { value: 1 }, bl: { value: 0.5 }, rk: { value: 0 }, fk: { value: 0 }, asp: { value: 1 }, tm: { value: 0 }, rb: { value: 0 }, s: V2() });
  // без пост-обработки (телефон): готовый кадр копируется и смазывается к краям одним проходом
  const mFast = mk(`uniform sampler2D t;uniform float rb,asp;vec3 ok(vec3 c){return c;}${RB}void main(){gl_FragColor=vec4(radial(),1.);}`, { t: T(), rb: { value: 0 }, asp: { value: 1 } }); let shot = null; const sz = new THREE.Vector2(); let bk = 0;
  const small = (w, h) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  let rays = null; const free = () => { rt?.dispose(); rays?.dispose(); for (const a of [...br, ...bl]) a.dispose(); rt = rays = null; br = []; bl = []; };
  function build() {
    free(); if (low || !W) return;
    // сцена пишется уже в sRGB (как на экран), чтобы прозрачность выглядела так же, как без пост-обработки; 16 бит хранят «ярче белого»
    rt = new THREE.WebGLRenderTarget(W, H, { samples: document.body.classList.contains('touch') ? 2 : 4, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); rt.texture.colorSpace = THREE.SRGBColorSpace; rt.isXRRenderTarget = true;
    for (const k of [4, 8, 16]) { br.push(small(W / k, H / k)); bl.push(small(W / k, H / k)); } rays = small(W / 8, H / 8);
  }
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
  const sp = new THREE.Vector3(), cd = new THREE.Vector3(); let vis = 0;
  const api = {
    get low() { return low; },
    setQuality(q) { low = q === 'low'; build(); },
    setSize(w, h, pr = 1) { const a = Math.max(1, Math.floor(w * pr)), b = Math.max(1, Math.floor(h * pr)); if (a === W && b === H) return; W = a; H = b; build(); },
    setMood(time, weather) { grade = GRADE[time] || GRADE.day; wk = weather === 'clear' ? 1 : 0.8; const u = mOut.uniforms; u.sh.value.fromArray(grade.sh); u.hi.value.fromArray(grade.hi); u.con.value = grade.con; u.sat.value = grade.sat * (weather === 'clear' ? 1 : 0.98); u.bl.value = grade.bloom * wk; mBright.uniforms.th.value = grade.th; },
    render(scene, camera, dt = 0.016) {
      bk += ((api.blur || 0) - bk) * Math.min(1, dt * 5);
      if (low) { renderer.setRenderTarget(null); renderer.render(scene, camera); if (bk > 0.03) { renderer.getDrawingBufferSize(sz); if (!shot || shot.image.width !== sz.x || shot.image.height !== sz.y) { shot?.dispose(); shot = new THREE.FramebufferTexture(sz.x, sz.y); shot.minFilter = shot.magFilter = THREE.LinearFilter; } renderer.copyFramebufferToTexture(shot); mFast.uniforms.t.value = shot; mFast.uniforms.rb.value = bk; mFast.uniforms.asp.value = sz.x / sz.y; const a = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; quad.material = mFast; renderer.render(qs, qc); renderer.shadowMap.autoUpdate = a; } return; }
      if (!rt) { const s = renderer.getDrawingBufferSize(new THREE.Vector2()); api.setSize(s.x, s.y, 1); }
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      mBright.uniforms.t.value = rt.texture; mBright.uniforms.px.value.set(1 / W, 1 / H); pass(mBright, br[0]); let src = br[0];
      for (let k = 0; k < 3; k++) { const w = br[k].width, h = br[k].height; mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(1 / w, 0); pass(mBlur, bl[k]); mBlur.uniforms.t.value = bl[k].texture; mBlur.uniforms.d.value.set(0, 1 / h); if (k === 0) { pass(mBlur, br[0]); } else pass(mBlur, br[k]); src = br[k]; }
      // солнце на экране
      const D = scene.userData, o = mOut.uniforms; let on = 0; if (D.sunDir && D.sunK > 0) { camera.getWorldDirection(cd); if (cd.dot(D.sunDir) > 0.15) { sp.copy(D.sunDir).multiplyScalar(1000).add(cd.setFromMatrixPosition(camera.matrixWorld)).project(camera); const x = Math.abs(sp.x), y = Math.abs(sp.y); on = D.sunK * Math.max(0, 1 - Math.max(0, Math.max(x, y) - 0.95) * 2.2); } }
      vis += (on - vis) * Math.min(1, dt * 6); o.rk.value = 0; o.fk.value = 0;
      if (vis > 0.01) { const x = sp.x * 0.5 + 0.5, y = sp.y * 0.5 + 0.5; mRays.uniforms.t.value = br[1].texture; mRays.uniforms.s.value.set(x, y); mRays.uniforms.asp.value = W / H; pass(mRays, rays); o.ry.value = rays.texture; o.s.value.set(x, y); o.sc.value.copy(D.sunCol); o.rk.value = 0.85 * vis; o.fk.value = 0.5 * vis; }
      o.rb.value = bk; o.asp.value = W / H; o.t.value = rt.texture; o.b0.value = br[0].texture; o.b1.value = br[1].texture; o.b2.value = br[2].texture; pass(mOut, null); renderer.shadowMap.autoUpdate = auto;
    },
    dispose() { free(); shot?.dispose(); mFast.dispose(); quad.geometry.dispose(); for (const m of [mBright, mBlur, mRays, mOut]) m.dispose(); },
  };
  api.setMood('sunset', 'clear'); return api;
}
