// ZezalGames 3D world: hero Z + rope swing, three living game worlds, a Z finale.
// Clean studio lighting with soft shadows, rendered directly at screen resolution. No glow, bloom or film effects.
const ZGL = window.ZGL || { set() {}, msg() {}, done() {} };
const root = document.documentElement;
let THREE, RoomEnvironment, RoundedBoxGeometry;

try {
  ZGL.msg('Loading 3D engine');
  const m = await Promise.all([
    import('three'),
    import('three/addons/environments/RoomEnvironment.js'),
    import('three/addons/geometries/RoundedBoxGeometry.js'),
  ]);
  THREE = m[0]; RoomEnvironment = m[1].RoomEnvironment; RoundedBoxGeometry = m[2].RoundedBoxGeometry;
  ZGL.set(30);
  await main();
} catch (e) {
  root.classList.add('nogl');
  console.warn('3D scene unavailable', e);
  ZGL.done();
}

async function main() {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let PR = Math.min(devicePixelRatio, lite ? 1.75 : 2); const PR_MIN = 1;
  renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07060f);
  scene.fog = new THREE.Fog(0x07060f, 24, 78);
  const cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 240);
  const T = Math.tan(17 * Math.PI / 180);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const hemi = new THREE.HemisphereLight(0xd8d4ff, 0x120c22, 0.5); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff4ea, 2.3); key.position.set(6, 9, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 4; scene.add(key, key.target);
  const setShadowBox = (r) => { const c = key.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r * 4 + 30; c.updateProjectionMatrix(); }; setShadowBox(9);
  const rim = new THREE.DirectionalLight(0x9b8cff, 0.9); rim.position.set(-7, 3, -6); scene.add(rim);
  const MOOD = [
    { bg: 0x0a0910, sky: 0xd8d4ff, rim: 0x9b8cff },
    { bg: 0x070b1e, sky: 0xc8dcff, rim: 0x8fd8ff },
    { bg: 0x0c0816, sky: 0xffd6e8, rim: 0xb59cff },
    { bg: 0x06111c, sky: 0xcfe6ff, rim: 0x8fe8d0 },
    { bg: 0x0a0910, sky: 0xe6dcff, rim: 0xffd890 },
  ].map(m => ({ bg: new THREE.Color(m.bg), sky: new THREE.Color(m.sky), rim: new THREE.Color(m.rim) }));

  const rnd = (a, b) => a + Math.random() * (b - a);
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const neon = (hex, k = 1) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.15, emissive: hex, emissiveIntensity: Math.min(0.55, 0.3 * k), envMapIntensity: 0.6 });
  const sstep = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
  const wrap = (v, lo, hi) => { const r = hi - lo; return ((v - lo) % r + r) % r + lo; };
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ctex = (c, px) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (px) t.magFilter = THREE.NearestFilter; return t; };
  function irid(color, o = {}) {
    return new THREE.MeshPhysicalMaterial({ color, roughness: o.r ?? 0.3, metalness: o.m ?? 0.1, clearcoat: 0.7, clearcoatRoughness: 0.22, envMapIntensity: o.env ?? 0.6, vertexColors: !!o.vc });
  }


  // ---------- assets ----------
  const manager = new THREE.LoadingManager();
  manager.onProgress = (u, l, t) => ZGL.set(30 + 50 * l / t);
  const imgL = new THREE.ImageLoader(manager); const IM = {};
  const names = ['td-1.jpg', 'zl-1.jpg', 'zl-2.jpg', 'zl-3.jpg', 'hw-1.jpg', 'hw-2.jpg', 'hw-3.jpg'];
  ZGL.msg('Loading screens');
  await Promise.all(names.map(n => new Promise(r => imgL.load('hd/' + n, im => { IM[n] = im; r(); }, undefined, () => r()))));
  ZGL.msg('Loading type');
  try { await Promise.race([Promise.all(['800 60px Unbounded', '600 30px "JetBrains Mono"', '64px "Lilita One"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* optional */ }
  ZGL.set(84); ZGL.msg('Building worlds');

  // ---------- shared looks ----------
  const glowTex = (() => { const c = mkCanvas(128, 128), x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const shaftTex = (() => { const c = mkCanvas(64, 256), x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 256); x.globalCompositeOperation = 'destination-in'; const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 256); return new THREE.CanvasTexture(c); })();
  const beamTex = (() => { const c = mkCanvas(256, 64), x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 64); x.globalCompositeOperation = 'destination-in'; const h = x.createLinearGradient(0, 0, 0, 64); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 256, 64); return new THREE.CanvasTexture(c); })();
  const rayTex = (() => { const c = mkCanvas(512, 512), x = c.getContext('2d'); x.translate(256, 256); for (let i = 0; i < 56; i++) { const a = i / 56 * Math.PI * 2 + Math.random() * 0.05, w = rnd(0.01, 0.045); x.fillStyle = `rgba(255,255,255,${rnd(0.15, 0.6)})`; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 256, a - w, a + w); x.closePath(); x.fill(); } x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(256, 256, 0, 256, 256, 256); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); return new THREE.CanvasTexture(c); })();
  const addMat = (map, color, op) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const hiddenSprite = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial()); s.visible = false; return s; };
  const hiddenMesh = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial()); m.visible = false; return m; };
  const glowOld = (color, size, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; };
  const glow = () => hiddenSprite(); const shaft = () => hiddenMesh(); const rays = () => hiddenMesh();
  const shaftOld = (color, w, h, op) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), addMat(shaftTex, color, op));
  const raysOld = (color, size, op) => new THREE.Mesh(new THREE.PlaneGeometry(size, size), addMat(rayTex, color, op));
  function dust() { const p = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial()); p.visible = false; return p; }
  function dustOld(n, sx, sy, sz, color, size) {
    const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = rnd(-sx, sx); p[i * 3 + 1] = rnd(-sy, sy); p[i * 3 + 2] = rnd(-sz, sz * 0.4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color, size: size * 1.6, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; return pts;
  }
  const holoMats = [];
  const holoFrag = `uniform sampler2D map;uniform float uT;uniform vec3 uTint;uniform float uFade;varying vec2 vUv;
void main(){vec2 uv=vUv;float e=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
vec3 c=texture2D(map,uv).rgb*(.965+.035*sin(uv.y*140.-uT*3.))*1.05;
float sweep=smoothstep(.08,0.,abs(fract(uv.y-uT*.08)-.5))*.08;
c+=uTint*(smoothstep(.03,0.,e)*1.2+.03+sweep);
gl_FragColor=vec4(c*uFade,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texOf = (n) => { const im = IM[n]; if (!im) return null; const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; if (n.startsWith('zl')) { t.magFilter = THREE.NearestFilter; } t.needsUpdate = true; return t; };
  const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0x15131d, roughness: 0.35, metalness: 0.3, clearcoat: 0.6, envMapIntensity: 0.6 });
  function holo(name, w) {
    const im = IM[name]; const h = im ? w * im.height / im.width : w * 0.56;
    const mat = new THREE.MeshBasicMaterial({ map: texOf(name), toneMapped: false });
    const g = new THREE.Group(); const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); scr.position.z = 0.051; g.add(scr);
    const pad = Math.min(w, h) * 0.05; const frame = new THREE.Mesh(new THREE.BoxGeometry(w + pad, h + pad, 0.1), bezelMat); frame.castShadow = true; g.add(frame);
    g.userData = { mat, h }; return g;
  }


  const iri = new THREE.MeshPhysicalMaterial({ color: 0xeceaf4, roughness: 0.34, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.22, envMapIntensity: 0.55 });
  const cube = new RoundedBoxGeometry(0.92, 0.92, 0.92, 3, 0.1);
  const o = new THREE.Object3D();
  const C = [V3(0, 0, 0), V3(0, 0, -100), V3(0, 0, -200), V3(0, 0, -300), V3(0, 0, -400)];

  // ---------- rope-swing pieces (hero + cave) ----------
  const padGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 6); padGeo.rotateX(Math.PI / 2);
  const padInGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.16, 6); padInGeo.rotateX(Math.PI / 2);
  const padOn = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.2 }), padOff = new THREE.MeshStandardMaterial({ color: 0x8d88a6, roughness: 0.4, metalness: 0.4 }), padInMat = new THREE.MeshPhysicalMaterial({ color: 0x24212f, roughness: 0.4, metalness: 0.2, clearcoat: 0.6 });
  function makePad() { const g = new THREE.Group(); const out = new THREE.Mesh(padGeo, padOff); const inn = new THREE.Mesh(padInGeo, padInMat); inn.position.z = 0.02; g.add(out, inn); g.userData.out = out; return g; }
  const ballGeo = new THREE.SphereGeometry(0.45, 32, 24), eyeGeo = new THREE.SphereGeometry(0.13, 16, 12), pupGeo = new THREE.SphereGeometry(0.065, 12, 10);
  const ballMat = new THREE.MeshPhysicalMaterial({ color: 0xff6b9d, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15, envMapIntensity: 0.7 });
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff }), eyeB = new THREE.MeshBasicMaterial({ color: 0x12081a });
  function makeBall() {
    const g = new THREE.Group(); g.add(new THREE.Mesh(ballGeo, ballMat)); const pupils = [];
    [-0.15, 0.15].forEach(x => { const e = new THREE.Mesh(eyeGeo, eyeW); e.position.set(x, 0.1, 0.36); const p = new THREE.Mesh(pupGeo, eyeB); p.position.set(x, 0.1, 0.47); g.add(e, p); pupils.push(p); });
    const halo = glow(0xff6b9d, 2.2, 0.35); g.add(halo); g.userData.pupils = pupils; return g;
  }
  const ropeGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 8); ropeGeo.translate(0, 0.5, 0);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xf4f2fa, roughness: 0.5 });
  const UP = V3(0, 1, 0), tv = V3();
  function setRope(rope, a, b) { tv.subVectors(b, a); const len = tv.length(); rope.position.copy(a); rope.scale.set(1, Math.max(0.01, len), 1); rope.quaternion.setFromUnitVectors(UP, tv.normalize()); rope.visible = true; }
  function makeTrail(n, col) {
    const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, size: 0.42, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; pts.userData = { n, pos, cl, c: new THREE.Color(col).multiplyScalar(1.5), hist: [] }; return pts;
  }
  function pushTrail(tr, p) {
    const u = tr.userData; const q = u.hist.length >= u.n ? u.hist.pop() : [0, 0, 0]; q[0] = p.x; q[1] = p.y; q[2] = p.z; u.hist.unshift(q);
    for (let i = 0; i < u.n; i++) { const r = u.hist[Math.min(i, u.hist.length - 1)]; u.pos[i * 3] = r[0]; u.pos[i * 3 + 1] = r[1]; u.pos[i * 3 + 2] = r[2]; const f = (1 - i / u.n) * 0.9; u.cl[i * 3] = u.c.r * f; u.cl[i * 3 + 1] = u.c.g * f; u.cl[i * 3 + 2] = u.c.b * f; }
    tr.geometry.attributes.position.needsUpdate = true; tr.geometry.attributes.color.needsUpdate = true;
  }
  class Swinger {
    constructor(pads, b) { this.pads = pads; this.b = b; this.p = new THREE.Vector2(b.x0 + 1, b.y1 - 1); this.v = new THREE.Vector2(6, 0); this.att = -1; this.L = 2; this.onRelease = null; }
    attach(i) { const a = this.pads[i]; this.att = i; this.L = THREE.MathUtils.clamp(this.p.distanceTo(a), 1.2, 7.5); }
    nearest() { let best = -1, bd = 1e9; this.pads.forEach((a, i) => { const d = this.p.distanceTo(a) + (a.y < this.p.y ? 8 : 0); if (d < bd) { bd = d; best = i; } }); return best; }
    angle() { const a = this.pads[this.att]; return Math.atan2(this.p.y - a.y, this.p.x - a.x); }
    release() { if (this.att < 0) return; const ang = this.angle(); const perfect = ang > -1.31 && ang < -0.61 && this.v.x > 0; this.att = -1; this.v.multiplyScalar(perfect ? 1.16 : 1.06); if (this.onRelease) this.onRelease(perfect); }
    ai() {
      if (this.att >= 0) { const a = this.pads[this.att]; if (this.v.x > 1.5 && this.p.x > a.x + this.L * 0.45) this.release(); return; }
      if (this.v.y < 1.5) { let best = -1, bd = 7.5; this.pads.forEach((a, i) => { const dx = a.x - this.p.x, dy = a.y - this.p.y; if (dx > 0.6 && dy > 0.8) { const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = i; } } }); if (best >= 0) this.attach(best); }
    }
    step(dt) {
      const n = 3, h = dt / n;
      for (let s = 0; s < n; s++) {
        this.v.y += -18 * h; if (this.att < 0) this.v.multiplyScalar(1 - 0.08 * h);
        this.p.addScaledVector(this.v, h);
        if (this.att >= 0) { const a = this.pads[this.att]; const dx = this.p.x - a.x, dy = this.p.y - a.y, len = Math.hypot(dx, dy); if (len > this.L) { const nx = dx / len, ny = dy / len; this.p.set(a.x + nx * this.L, a.y + ny * this.L); const vr = this.v.x * nx + this.v.y * ny; if (vr > 0) { this.v.x -= nx * vr; this.v.y -= ny * vr; } } }
      }
      const b = this.b;
      if (this.p.x > b.x1) { this.att = -1; this.p.x = b.x0; }
      if (this.p.x < b.x0 - 1 || this.p.y < b.y0) { this.att = -1; this.p.set(b.rx ?? b.x0 + 0.5, b.ry ?? b.y1 - 0.5); this.v.set(7, 0); }
      if (this.p.y > b.y1 + 1 && this.v.y > 0) this.v.y *= -0.3;
      const sp = this.v.length(); if (sp > 22) this.v.multiplyScalar(22 / sp);
    }
  }
  function syncRig(rig, sw, z) {
    const p3 = rig.p3 || (rig.p3 = V3()); p3.set(sw.p.x, sw.p.y, z); rig.ball.position.copy(p3);
    const vn = rig.vn || (rig.vn = new THREE.Vector2()); vn.copy(sw.v).normalize();
    rig.ball.userData.pupils.forEach(pp => { pp.position.x = (pp.position.x > 0 ? 0.15 : -0.15) + vn.x * 0.035; pp.position.y = 0.1 + vn.y * 0.035; });
    const sq = Math.min(0.18, sw.v.length() * 0.01); rig.ball.scale.set(1 + sq, 1 - sq * 0.6, 1);
    rig.pads.forEach((pd, i) => { pd.userData.out.material = i === sw.att ? padOn : padOff; });
    if (sw.att >= 0) { const a = sw.pads[sw.att]; const a3 = rig.a3 || (rig.a3 = V3()); a3.set(a.x, a.y, z); setRope(rig.rope, a3, p3); } else rig.rope.visible = false;
    pushTrail(rig.trail, p3);
  }

  // ---------- HERO ----------
  const hero = new THREE.Group(); scene.add(hero);
  const zGroup = new THREE.Group(); hero.add(zGroup);
  const PAT = ['#######', '....##.', '...##..', '..##...', '.##....', '##.....', '#######'];
  const home = []; for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (PAT[r][c] === '#') for (const z of [-0.5, 0.5]) home.push(V3(c - 3, 3 - r, z));
  const NZ = home.length;
  const zMesh = new THREE.InstancedMesh(cube, iri, NZ); zMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); zMesh.frustumCulled = false; zGroup.add(zMesh);
  const scat = home.map(() => V3().randomDirection().multiplyScalar(rnd(9, 17)));
  const spinV = home.map(() => V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)));
  const delay = home.map(h => (h.y + 3) / 6 * 0.5 + Math.random() * 0.35);
  const disp = home.map(() => V3()), dvel = home.map(() => V3());
  const zBack = glow(0x7b5cff, 16, 0.3); zBack.position.z = -3; zGroup.add(zBack);
  const ringN = lite ? 22 : 40, ringMesh = new THREE.InstancedMesh(cube, iri, ringN); ringMesh.frustumCulled = false;
  const ringG = new THREE.Group(); ringG.add(ringMesh); ringG.rotation.set(1.1, 0, 0.3); zGroup.add(ringG);
  for (let i = 0; i < ringN; i++) { const a = i / ringN * Math.PI * 2, r = rnd(5, 5.8); o.position.set(Math.cos(a) * r, Math.sin(a) * r, rnd(-0.3, 0.3)); o.rotation.set(rnd(0, 6), rnd(0, 6), 0); o.scale.setScalar(rnd(0.12, 0.3)); o.updateMatrix(); ringMesh.setMatrixAt(i, o.matrix); }
  const heroDust = dust(lite ? 50 : 90, 18, 9, 6, 0xb9a6ff, 0.16); hero.add(heroDust);

  const ND = lite ? 80 : 170;
  const dMesh = new THREE.InstancedMesh(cube, iri, ND); dMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dMesh.frustumCulled = false; scene.add(dMesh);
  const deb = Array.from({ length: ND }, () => ({ p: V3(rnd(-26, 26), rnd(-15, 15), rnd(-440, 14)), s: rnd(0.1, 0.45), v: rnd(0.1, 0.4), r: V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)) }));

  const game = new THREE.Group(); hero.add(game);
  const heroRig = { pads: [0, 1, 2, 3, 4].map(() => makePad()), ball: makeBall(), rope: new THREE.Mesh(ropeGeo, ropeMat), trail: makeTrail(26, 0xff6b9d) };
  heroRig.pads.forEach(p => game.add(p)); game.add(heroRig.ball, heroRig.rope, heroRig.trail);
  const heroPadPos = heroRig.pads.map(() => new THREE.Vector2());
  const heroSw = new Swinger(heroPadPos, { x0: -10, x1: 10, y0: -8, y1: 6 });
  let halfW = 10, halfH = 7;
  function layoutHero() {
    const asp = innerWidth / innerHeight; halfH = 24 * T; halfW = halfH * asp; const wide = innerWidth > 900;
    const N = wide ? [[-0.12, 0.6], [0.16, 0.72], [0.42, 0.62], [0.68, 0.74], [0.94, 0.62]] : [[-0.78, 0.8], [-0.3, 0.88], [0.18, 0.8], [0.66, 0.88], [1.2, 0.84]];
    heroRig.pads.forEach((p, i) => { heroPadPos[i].set(N[i][0] * halfW, N[i][1] * halfH); p.position.set(heroPadPos[i].x, heroPadPos[i].y, 0); p.scale.setScalar(wide ? 1 : 0.7); });
    heroSw.b = { x0: -halfW - 0.6, x1: halfW + 0.6, y0: -halfH - 1.5, y1: halfH - 0.4 };
    zGroup.position.set(wide ? 5.2 : 1.75, wide ? -0.4 : -(halfH - 1.25), 0); zGroup.scale.setScalar(wide ? 1 : 0.38);
  }
  const heroEl = document.getElementById('top'), grabBtn = document.getElementById('grab');
  let userHold = false, idle = 99;
  const grabDown = () => { userHold = true; idle = 0; const i = heroSw.nearest(); if (i >= 0) heroSw.attach(i); grabBtn.classList.add('on'); };
  const grabUp = () => { if (!userHold) return; userHold = false; heroSw.release(); grabBtn.classList.remove('on'); };
  heroEl.addEventListener('pointerdown', e => { if (e.target.closest('a') || (e.target.closest('button') && !grabBtn.contains(e.target))) return; grabDown(); });
  addEventListener('pointerup', grabUp); addEventListener('pointercancel', grabUp);
  grabBtn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); grabDown(); } });
  grabBtn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') grabUp(); });

  // ---------- WORLD 1: Tetherdash, a running cave ----------
  const cave = new THREE.Group(); cave.position.copy(C[1]); scene.add(cave);
  const SPD = 3.2, TAU = Math.PI * 2;
  function rockGeo() {
    const g = new THREE.PlaneGeometry(80, 26, 100, 26); const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, Math.sin(x * TAU / 16) * 0.7 + Math.sin(x * TAU / 8 + y * 0.7) * 0.45 + Math.sin(x * TAU * 3 / 16 + y * 1.3) * 0.3 + Math.sin(y * 2.1) * 0.15); }
    g.computeVertexNormals(); return g;
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1a2260, roughness: 0.9, flatShading: true, envMapIntensity: 0.5 });
  const ceil = new THREE.Mesh(rockGeo(), rockMat); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 6.6, -3);
  const flr = new THREE.Mesh(rockGeo(), rockMat); flr.rotation.x = -Math.PI / 2; flr.position.set(0, -6.6, -3); cave.add(ceil, flr);
  const coneGeo = new THREE.ConeGeometry(0.42, 2.6, 6, 1); coneGeo.translate(0, 1.3, 0);
  const NC = lite ? 50 : 100, NG = Math.round(NC * 0.32);
  const crysDim = new THREE.InstancedMesh(coneGeo, irid(0xffffff, { r: 0.3, m: 0.25, env: 0.55, k: 0.45, hue: 0.55 }), NC);
  const crysGlow = new THREE.InstancedMesh(coneGeo, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.05, clearcoat: 1, envMapIntensity: 0.9 }), NG);
  crysDim.frustumCulled = crysGlow.frustumCulled = false; crysDim.instanceMatrix.setUsage(THREE.DynamicDrawUsage); crysGlow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.Color(); const crys = [];
  function addCrystal(mesh, i, glowOn) {
    const top = Math.random() < 0.5, front = Math.random() < 0.16, z = front ? rnd(2, 6) : rnd(-12, -1), s = front ? rnd(0.4, 0.9) : rnd(0.5, 1.7);
    crys.push({ mesh, i, x0: rnd(-30, 30), y: top ? 6.3 : -6.3, z, rx: top ? Math.PI : 0, ry: rnd(0, 6), rz: rnd(-0.25, 0.25), s, sy: s * rnd(0.7, 1.6), par: z < -6 ? 0.6 : z > 1 ? 1.35 : 1 });
    if (glowOn) col.set(Math.random() < 0.6 ? 0x9fe9ff : 0xc6b4ff); else col.setHSL(rnd(0.6, 0.74), 0.6, rnd(0.3, 0.46));
    mesh.setColorAt(i, col);
  }
  for (let i = 0; i < NC; i++) addCrystal(crysDim, i, false);
  for (let i = 0; i < NG; i++) addCrystal(crysGlow, i, true);
  cave.add(crysDim, crysGlow);
  const shafts = Array.from({ length: lite ? 4 : 7 }, (_, i) => { const m = shaft(i % 2 ? 0x9b7bff : 0x7af0ff, rnd(1.2, 2.4), 13, rnd(0.1, 0.2)); m.userData = { x0: rnd(-24, 24), z: rnd(-8, -1) }; m.rotation.z = 0.28; cave.add(m); return m; });
  const caveDust = dust(lite ? 60 : 120, 22, 6, 8, 0x7af0ff, 0.14); cave.add(caveDust);
  const tdScreen = holo('td-1.jpg', 8.4); tdScreen.position.set(4.2, -0.4, -8); tdScreen.rotation.y = -0.22; cave.add(tdScreen);
  const caveRig = { pads: Array.from({ length: 8 }, () => makePad()), ball: makeBall(), rope: new THREE.Mesh(ropeGeo, ropeMat), trail: makeTrail(34, 0xff6b9d) };
  const cavePadPos = caveRig.pads.map((p, i) => { const v = new THREE.Vector2(-16 + i * 4.4, rnd(2.4, 3.9)); p.position.set(v.x, v.y, 0); cave.add(p); return v; });
  cave.add(caveRig.ball, caveRig.rope, caveRig.trail);
  const caveSw = new Swinger(cavePadPos, { x0: -18, x1: 18, y0: -5.8, y1: 5.5, rx: -7, ry: 4 });
  const arcMesh = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.06, 24, 1, -1.31, 0.7), new THREE.MeshStandardMaterial({ color: 0xffd84d, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide })); arcMesh.visible = false; cave.add(arcMesh); let arcL = 1;
  const perfC = mkCanvas(512, 160), pxc = perfC.getContext('2d'); pxc.font = '120px "Lilita One", sans-serif'; pxc.textAlign = 'center'; pxc.textBaseline = 'middle'; pxc.lineWidth = 14; pxc.strokeStyle = '#2a1206'; pxc.strokeText('PERFECT!', 256, 84); pxc.fillStyle = '#ffd84d'; pxc.fillText('PERFECT!', 256, 84);
  const perfect = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(perfC), transparent: true, depthWrite: false, opacity: 0 })); perfect.scale.set(2.5, 0.78, 1); cave.add(perfect);
  const burst = glow(0xffd84d, 1, 0); cave.add(burst);
  let perfT = 9;
  caveSw.onRelease = (pf) => { if (!pf) return; perfT = 0; perfect.position.set(caveSw.p.x, caveSw.p.y + 1.3, 0.5); burst.position.set(caveSw.p.x, caveSw.p.y, 0.3); };
  const coinGeo = new THREE.TorusGeometry(0.26, 0.09, 10, 24), goldMat = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.28, emissive: 0x6a4500, emissiveIntensity: 0.8 });
  const coins = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(coinGeo, goldMat); m.position.set(-16 + i * 2.2, rnd(-1.4, 1.6), 0); m.userData.pop = 0; cave.add(m); return m; });
  const NW = lite ? 40 : 70, wallMat = new THREE.MeshStandardMaterial({ color: 0x5a2a30, roughness: 0.85, metalness: 0.05, emissive: 0x2a0608, emissiveIntensity: 0.6 });
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), wallMat, NW); wall.frustumCulled = false; wall.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const wallB = Array.from({ length: NW }, () => ({ dx: rnd(-0.9, 0.5), y: rnd(-6.5, 6.5), z: rnd(-1.5, 1.5), s: rnd(0.5, 1.3), v: rnd(0.5, 3), r: rnd(0, 6) }));
  const wallG = new THREE.Group(); wallG.add(wall); const wallGlow = glow(0xff3b2f, 9, 0.3); wallG.add(wallGlow); const wallShaft = shaft(0xff5533, 2.6, 13, 0.22); wallShaft.position.x = 0.4; wallG.add(wallShaft); cave.add(wallG);
  let wallX = -12;

  // ---------- WORLD 2: Zel neon city ----------
  const city = new THREE.Group(); city.position.copy(C[2]); scene.add(city);
  const GR = -3;
  const rc = mkCanvas(1024, 1024), rx = rc.getContext('2d');
  rx.fillStyle = '#0d0b16'; rx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i <= 4; i++) { const p = i * 256; rx.fillStyle = '#1d1a2c'; rx.fillRect(p - 32, 0, 64, 1024); rx.fillRect(0, p - 32, 1024, 64); }
  rx.strokeStyle = '#ffc94a99'; rx.lineWidth = 3; rx.setLineDash([18, 18]);
  for (let i = 0; i <= 4; i++) { const p = i * 256; rx.beginPath(); rx.moveTo(p, 0); rx.lineTo(p, 1024); rx.moveTo(0, p); rx.lineTo(1024, p); rx.stroke(); }
  rx.setLineDash([]); rx.strokeStyle = '#3a3456'; rx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) { const p = i * 256; [p - 32, p + 32].forEach(q => { rx.beginPath(); rx.moveTo(q, 0); rx.lineTo(q, 1024); rx.moveTo(0, q); rx.lineTo(1024, q); rx.stroke(); }); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.MeshStandardMaterial({ map: ctex(rc), roughness: 0.42, metalness: 0.3, envMapIntensity: 0.35 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = GR; city.add(ground);
  const wc = mkCanvas(128, 512), wx = wc.getContext('2d'); wx.fillStyle = '#000'; wx.fillRect(0, 0, 128, 512);
  for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++) if (Math.random() < 0.42) { wx.fillStyle = ['#ffd27a', '#9fe8ff', '#ff9fce', '#ffe9b0'][(Math.random() * 4) | 0]; wx.globalAlpha = rnd(0.55, 1); wx.fillRect(10 + c * 29, 12 + r * 31, 16, 15); } wx.globalAlpha = 1;
  const bMat = new THREE.MeshStandardMaterial({ color: 0x1a1430, roughness: 0.7, metalness: 0.15, envMapIntensity: 0.4, emissive: 0xffffff, emissiveMap: ctex(wc), emissiveIntensity: 1.25 });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
  const lots = [];
  for (const sx of [-23, -11.5, 0, 11.5]) for (const sz of [-23, -11.5, 0, 11.5]) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    if (Math.random() < (lite ? 0.45 : 0.15)) continue;
    const x = sx + 2.89 + a * 2.7, z = sz + 2.89 + b * 2.7, center = Math.abs(x) < 12 && Math.abs(z) < 12;
    lots.push({ x, z, h: 1.2 + Math.pow(Math.random(), 1.7) * 7.5 + (center ? 2 : 0) });
  }
  const bMesh = new THREE.InstancedMesh(boxGeo, bMat, lots.length);
  lots.forEach((l, i) => { o.position.set(l.x, GR, l.z); o.rotation.set(0, 0, 0); o.scale.set(2.2, l.h, 2.2); o.updateMatrix(); bMesh.setMatrixAt(i, o.matrix); });
  city.add(bMesh);
  const signCols = [0xff6b9d, 0x7af0ff, 0xffc94a, 0x9b7bff];
  const signs = lots.filter(l => l.h > 3.2).slice(0, lite ? 12 : 26).map((l, i) => {
    const vert = i % 3 === 0; const s = new THREE.Mesh(new THREE.BoxGeometry(vert ? 0.06 : 1.5, vert ? 1.5 : 0.36, vert ? 0.4 : 0.06), neon(signCols[i % 4], 1.5));
    s.position.set(vert ? l.x + 1.13 : l.x, GR + rnd(1.2, l.h - 0.6), vert ? l.z : l.z + 1.13); city.add(s); return s;
  });
  const lampPos = []; for (const line of [-11.5, 0, 11.5]) for (let q = -22; q <= 22; q += (lite ? 5.5 : 3.7)) for (const off of [-1.75, 1.75]) { lampPos.push([q, line + off]); lampPos.push([line + off, q]); }
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8), neon(0xffc94a, 1.5), lampPos.length);
  lampPos.forEach((p, i) => { o.position.set(p[0], GR + 0.9, p[1]); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); lamps.setMatrixAt(i, o.matrix); }); city.add(lamps);
  const carBody = new THREE.BoxGeometry(1.05, 0.34, 0.52), cabinG = new THREE.BoxGeometry(0.55, 0.26, 0.46), lightG = new THREE.BoxGeometry(0.06, 0.08, 0.12), sirenG = new THREE.BoxGeometry(0.14, 0.08, 0.16);
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0b0a14, roughness: 0.2, metalness: 0.6 }), headM = neon(0xfff2c8, 2.8), tailM = neon(0xff3355, 2.4);
  const beamGeo = new THREE.PlaneGeometry(2.6, 1.1); beamGeo.rotateX(-Math.PI / 2); beamGeo.translate(1.85, 0.04, 0);
  const beamMat = addMat(beamTex, 0xffe9c0, 0.18); beamMat.visible = false;
  function makeCar(c, police) {
    const g = new THREE.Group(); const b = new THREE.Mesh(carBody, new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.55 })); b.position.y = 0.23;
    const cb = new THREE.Mesh(cabinG, cabinMat); cb.position.set(-0.05, 0.53, 0); g.add(b, cb, new THREE.Mesh(beamGeo, beamMat));
    [-0.15, 0.15].forEach(z => { const h = new THREE.Mesh(lightG, headM); h.position.set(0.53, 0.26, z); const t = new THREE.Mesh(lightG, tailM); t.position.set(-0.53, 0.26, z); g.add(h, t); });
    if (police) {
      const r = new THREE.Mesh(sirenG, neon(0xff2244, 1.8)), bl = new THREE.Mesh(sirenG, neon(0x2a6bff, 1.8)); r.position.set(-0.05, 0.7, -0.1); bl.position.set(-0.05, 0.7, 0.1);
      const gr = glow(0xff2244, 4, 0.45), gb = glow(0x2a6bff, 4, 0.45); gr.position.set(0, 0.8, -0.3); gb.position.set(0, 0.8, 0.3); g.add(r, bl, gr, gb); g.userData.siren = [r, bl, gr, gb];
    }
    return g;
  }
  const roads = [-11.5, 0, 11.5]; const cars = [];
  const addCar = (axis, line, dir, pos, speed, c, police) => { const g = makeCar(c, police); city.add(g); const car = { g, axis, line, dir, pos, speed }; cars.push(car); return car; };
  addCar('x', 0, 1, -6, 7.5, 0xffc94a, false); addCar('x', 0, 1, -8.6, 7.5, 0xe8ecff, true);
  const carCols = [0xff6b9d, 0x7af0ff, 0x9b7bff, 0x3b3f5c, 0xffffff, 0xff9f43, 0x26a68e];
  for (let i = 0; i < (lite ? 5 : 9); i++) addCar(i % 2 ? 'x' : 'z', roads[i % 3], i % 4 < 2 ? 1 : -1, rnd(-22, 22), rnd(3.5, 6), carCols[i % carCols.length], false);
  const zc = mkCanvas(256, 256), zx = zc.getContext('2d');
  const zg = zx.createRadialGradient(110, 100, 10, 128, 128, 128); zg.addColorStop(0, '#ffe7a0'); zg.addColorStop(0.7, '#ffc94a'); zg.addColorStop(1, '#c98a1c');
  zx.fillStyle = zg; zx.fillRect(0, 0, 256, 256); zx.strokeStyle = '#a8701a'; zx.lineWidth = 10; zx.beginPath(); zx.arc(128, 128, 112, 0, 7); zx.stroke();
  zx.fillStyle = '#8a5a10'; zx.font = '800 150px Unbounded, sans-serif'; zx.textAlign = 'center'; zx.textBaseline = 'middle'; zx.fillText('Z', 128, 136);
  const coinSide = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.25, emissive: 0x5a3a00, emissiveIntensity: 0.3 });
  const coinCap = new THREE.MeshStandardMaterial({ map: ctex(zc), metalness: 0.85, roughness: 0.3, emissive: 0x3a2500, emissiveIntensity: 0.5 });
  const bigCoin = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.24, 64), [coinSide, coinCap, coinCap]); bigCoin.rotation.x = Math.PI / 2;
  const coinG = new THREE.Group(); coinG.add(bigCoin, glow(0xffc94a, 6, 0.3)); coinG.position.set(0, 6, 0); city.add(coinG);
  const NR = lite ? 450 : 1100, rainPos = new Float32Array(NR * 3);
  for (let i = 0; i < NR; i++) { rainPos[i * 3] = rnd(-22, 22); rainPos[i * 3 + 1] = rnd(GR, 14); rainPos[i * 3 + 2] = rnd(-22, 22); }
  const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainU = { value: 0 }; const rainMat = new THREE.PointsMaterial({ color: 0x9fc4ff, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false });
  rainMat.onBeforeCompile = sh => { sh.uniforms.uT = rainU; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); transformed.y = mod(position.y - uT * 16.0 + 3.0, 17.0) - 3.0;'); };
  const rain = new THREE.Points(rainG, rainMat); rain.frustumCulled = false; city.add(rain);
  const tall = lots.slice().sort((a, b) => b.h - a.h);
  const billNames = ['zl-2.jpg', 'zl-1.jpg', 'zl-3.jpg'];
  const billLots = []; [l => l.x < -2 && l.z < 4, l => l.x > 2 && l.z < -2, l => l.z > 3].forEach(f => { const l = tall.find(q => f(q) && !billLots.includes(q)); if (l) billLots.push(l); });
  const bills = billLots.map((l, i) => {
    const s = holo(billNames[i], 4.6); s.position.set(l.x, GR + l.h + 1.6, l.z); s.rotation.y = 0.62; city.add(s);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.5, metalness: 0.6 })); pole.position.set(l.x, GR + l.h + 0.3, l.z); city.add(pole); return s;
  });
  const billTex = billNames.map(texOf);
  const lights = tall.slice(0, 3).map((l, i) => { const g = new THREE.Group(); const cg = new THREE.ConeGeometry(1.5, 18, 24, 1, true); cg.rotateX(Math.PI); cg.translate(0, 9, 0);
    g.add(new THREE.Mesh(cg, addMat(shaftTex, i === 1 ? 0xffc0e0 : 0xa8c4ff, 0.08))); g.position.set(l.x + 0.6, GR + l.h, l.z + 0.6); city.add(g); return g; });
  const fogs = Array.from({ length: lite ? 4 : 8 }, () => { const s = glow(0x9b7bff, rnd(10, 16), 0.1); s.position.set(rnd(-16, 16), GR + 0.8, rnd(-16, 16)); city.add(s); return s; });

  // ---------- WORLD 3: Hwelth leaf clock ----------
  const clock = new THREE.Group(); clock.position.copy(C[3]); scene.add(clock);
  const ARC = Math.PI * 1.62;
  const ringGeo = new THREE.TorusGeometry(3, 0.38, 28, 160, ARC);
  { const pa = ringGeo.attributes.position, cols = new Float32Array(pa.count * 3), c1 = new THREE.Color(0x2f80ed), c2 = new THREE.Color(0x26a68e), cc = new THREE.Color();
    for (let i = 0; i < pa.count; i++) { let a = Math.atan2(pa.getY(i), pa.getX(i)); if (a < 0) a += TAU; cc.copy(c1).lerp(c2, Math.min(1, a / ARC)); cols.set([cc.r, cc.g, cc.b], i * 3); }
    ringGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); }
  const ring = new THREE.Mesh(ringGeo, irid(0xffffff, { vc: true, r: 0.22, m: 0.3, env: 0.6, k: 0.35, hue: 0.5 }));
  const ringG2 = new THREE.Group(); ringG2.add(ring); ringG2.rotation.z = 0.44 * Math.PI;
  const capGeo = new THREE.SphereGeometry(0.38, 24, 16);
  const cap1 = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x2f80ed, roughness: 0.22, metalness: 0.3, envMapIntensity: 0.6 })); cap1.position.set(3, 0, 0);
  const cap2 = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x26a68e, roughness: 0.22, metalness: 0.3, envMapIntensity: 0.6 })); cap2.position.set(3 * Math.cos(ARC), 3 * Math.sin(ARC), 0);
  ringG2.add(cap1, cap2); clock.add(ringG2);
  const handMat = new THREE.MeshStandardMaterial({ color: 0x2f80ed, roughness: 0.25, metalness: 0.3, envMapIntensity: 0.6, emissive: 0x0a2a66, emissiveIntensity: 0.4 });
  const minG = new THREE.BoxGeometry(0.26, 2.3, 0.2); minG.translate(0, 1.15, 0.25); const hourG = new THREE.BoxGeometry(0.3, 1.45, 0.22); hourG.translate(0, 0.72, 0.2);
  const minute = new THREE.Mesh(minG, handMat), hour = new THREE.Mesh(hourG, handMat); hour.rotation.z = 0.95;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), handMat); hub.position.z = 0.25; clock.add(minute, hour, hub);
  const ls = new THREE.Shape(); ls.moveTo(0, 0); ls.bezierCurveTo(0.15, 0.9, 0.9, 1.8, 2.1, 2.2); ls.bezierCurveTo(1.9, 1.0, 1.1, 0.2, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(ls, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 24 }); leafGeo.translate(0, 0, -0.11);
  const leafG = new THREE.Group(); leafG.add(new THREE.Mesh(leafGeo, irid(0x26a68e, { r: 0.25, m: 0.2, env: 0.6, k: 0.3, hue: 0.3 }))); leafG.position.set(1.9, 1.9, 0); leafG.scale.setScalar(1.1); clock.add(leafG);
  class Circle extends THREE.Curve { constructor(r) { super(); this.r = r; } getPoint(t, tg = new THREE.Vector3()) { const a = Math.PI / 2 - t * TAU; return tg.set(Math.cos(a) * this.r, Math.sin(a) * this.r, 0); } }
  const fastCurve = new Circle(4.0);
  const fastGeo = new THREE.TubeGeometry(fastCurve, 200, 0.1, 10, false);
  const fastMat = new THREE.MeshPhysicalMaterial({ color: 0x3fd9b4, roughness: 0.25, metalness: 0.2, clearcoat: 0.8, envMapIntensity: 0.7 }); const fastRing = new THREE.Mesh(fastGeo, fastMat); clock.add(fastRing);
  const fastTrack = new THREE.Mesh(new THREE.TubeGeometry(fastCurve, 200, 0.03, 6, false), new THREE.MeshBasicMaterial({ color: 0x1b3a4a })); clock.add(fastTrack);
  const fastHead = glow(0x9bfff0, 1.6, 0.9); clock.add(fastHead);
  const halo1 = new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.05, 12, 220), new THREE.MeshStandardMaterial({ color: 0xc8d4e8, metalness: 0.9, roughness: 0.25 })); clock.add(halo1);
  const ND2 = 60, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshStandardMaterial({ color: 0x8fe8d0, roughness: 0.35, metalness: 0.2 }), ND2);
  for (let i = 0; i < ND2; i++) { const a = i / ND2 * TAU; o.position.set(Math.cos(a) * 4.55, Math.sin(a) * 4.55, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(i % 6 === 0 ? 1.8 : 1); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); }
  const dotsG = new THREE.Group(); dotsG.add(dots); clock.add(dotsG);
  const clockRays = rays(0x6fb8ff, 22, 0.2); clockRays.position.z = -2.5; clock.add(clockRays);
  const dropMat = new THREE.MeshStandardMaterial({ color: 0x5b9bf2, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.8, emissive: 0x0d2a66, emissiveIntensity: 0.6, envMapIntensity: 0.9 });
  const dropGeo = new THREE.SphereGeometry(1, 20, 14);
  const drops = Array.from({ length: lite ? 12 : 20 }, () => { const m = new THREE.Mesh(dropGeo, dropMat); m.scale.setScalar(rnd(0.12, 0.3)); m.userData = { a: rnd(0, 6.28), r: rnd(6.2, 9), y: rnd(-3.5, 3.5), z: rnd(-3, 2), sp: rnd(0.05, 0.18) }; clock.add(m); return m; });
  const phones = ['hw-1.jpg', 'hw-2.jpg', 'hw-3.jpg'].map((n, i) => { const s = holo(n, 1.9); s.userData.a = i / 3 * TAU; clock.add(s); return s; });
  const clockDust = dust(lite ? 40 : 80, 12, 8, 6, 0x9bd8ff, 0.12); clock.add(clockDust);

  // ---------- FINALE: the Z rebuilds behind "Say hello" ----------
  const fin = new THREE.Group(); fin.position.copy(C[4]); scene.add(fin);
  const finZ = new THREE.Group(); fin.add(finZ);
  const fMesh = new THREE.InstancedMesh(cube, iri, NZ); fMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fMesh.frustumCulled = false; finZ.add(fMesh);
  const fScat = home.map(() => V3().randomDirection().multiplyScalar(rnd(12, 24)));
  const finRays = rays(0xffc94a, 30, 0.14); finRays.position.z = -4; fin.add(finRays);
  const finRays2 = rays(0x7b5cff, 26, 0.18); finRays2.position.z = -4.2; fin.add(finRays2);
  const finGlow = glow(0x9b7bff, 20, 0.32); finGlow.position.z = -3; fin.add(finGlow);
  const finDust = dust(lite ? 50 : 90, 16, 10, 8, 0xffd9a0, 0.14); fin.add(finDust);

  // ---------- camera stations ----------
  const n3 = (x, y, z) => V3(x, y, z).normalize();
  const ST = [
    { look: V3(0, 0, 0), dir: n3(0, 0, 1), fixed: 24, d: [0, 0], m: [0, 0] },
    { look: V3(0, 0, -100), dir: n3(0, 0.04, 1), fitW: 20, fitH: 10, cap: 1.7, d: [0.2, 0], m: [0, 0.2] },
    { look: V3(0, -1.5, -200), dir: n3(10, 14, 14), fitW: 30, fitH: 15, cap: 1.5, d: [0.2, 0], m: [0, 0.22], orbit: 0.35 },
    { look: V3(0, 0, -300), dir: n3(0, 0.02, 1), fitW: 17, fitH: 13.5, cap: 1.6, d: [0.2, 0], m: [0, 0.2] },
    { look: V3(0, 0, -400), dir: n3(0, 0.05, 1), fitW: 17, fitH: 11, cap: 1.6, d: [0.22, 0], m: [0, 0.3] },
  ];
  const yawV = V3();
  function stationPos(s, asp, time) {
    let dist = s.fixed;
    if (!dist) { const dh = s.fitH / 2 / T; dist = Math.max(dh, Math.min(s.fitW / 2 / (T * asp), dh * s.cap)); }
    const out = s._o || (s._o = V3()); yawV.copy(s.dir); if (s.orbit && !RM) yawV.applyAxisAngle(UP, Math.sin(time * 0.12) * s.orbit);
    return out.copy(s.look).addScaledVector(yawV, dist);
  }
  const secIds = ['top', 'ch-td', 'ch-zl', 'ch-hw', 'contact'], plate = [0.06, 0.45, 0.45, 0.45, 1];
  let anchors = [];
  const measure = () => { anchors = secIds.map(id => { const el = document.getElementById(id); return el ? el.getBoundingClientRect().top + scrollY : 0; }); };
  measure(); new ResizeObserver(measure).observe(document.body);
  function track() {
    const y = scrollY; let i = 0; for (let k = 0; k < anchors.length; k++) if (y >= anchors[k] - 1) i = k;
    if (i >= anchors.length - 1) return { i: anchors.length - 1, g: 0 };
    const f = (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]); const pl = plate[i];
    return { i, g: f <= pl ? 0 : sstep((f - pl) / (1 - pl)) };
  }

  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(PR); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); layoutHero(); measure();
  }
  addEventListener('resize', resize); resize();

  // ---------- pointer + intro ----------
  const ray = new THREE.Raycaster();
  const pNdc = new THREE.Vector2(9, 9); let pointerT = -99, mx = 0, my = 0, smx = 0, smy = 0;
  addEventListener('pointermove', e => { pNdc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); pointerT = performance.now(); mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  const plane0 = new THREE.Plane(V3(0, 0, 1), 0), hit = V3();
  let introT = Infinity;
  const startIntro = () => { if (introT === Infinity) introT = performance.now() / 1000; };
  if (window.ZGready) startIntro(); addEventListener('zg:ready', startIntro);

  // soft shadows
  lights.forEach(g => { g.visible = false; });
  const cast = (ob, recv) => ob.traverse(c => { if (c.isMesh) { c.castShadow = true; if (recv) c.receiveShadow = true; } });
  [zMesh, fMesh].forEach(m => { m.castShadow = m.receiveShadow = true; }); ringMesh.castShadow = true;
  [heroRig.ball, caveRig.ball, tdScreen, wall, coinG, minute, hour, hub, leafG].forEach(o2 => cast(o2));
  heroRig.pads.concat(caveRig.pads).forEach(p => cast(p)); coins.forEach(c => cast(c)); bills.forEach(b2 => cast(b2)); phones.forEach(p => cast(p));
  crysDim.castShadow = crysGlow.castShadow = true; flr.receiveShadow = true; crysDim.receiveShadow = true;
  bMesh.castShadow = bMesh.receiveShadow = true; ground.receiveShadow = true; cars.forEach(c => cast(c.g)); cast(ringG2, true);
  const SHADOW_BOX = [9, 17, 26, 11, 9]; let shadowSt = -1;
  ZGL.set(95); ZGL.msg('Warming up');
  renderer.compile(scene, cam);
  scene.traverse(ob => { const ms = Array.isArray(ob.material) ? ob.material : ob.material ? [ob.material] : []; ms.forEach(m => { ['map', 'emissiveMap'].forEach(k => { if (m[k]) renderer.initTexture(m[k]); }); if (m.uniforms && m.uniforms.map && m.uniforms.map.value) renderer.initTexture(m.uniforms.map.value); }); });
  billTex.forEach(t => t && renderer.initTexture(t));
  ZGL.done();

  // ---------- loop ----------
  const camPos = V3(0, 0, 24), camLook = V3(), tgtPos = V3(), tgtLook = V3(), prevPos = V3(0, 0, 24);
  const shift = new THREE.Vector2(), tShift = new THREE.Vector2();
  const camEl = document.getElementById('cam');
  let last = performance.now(), time = 0, caAmt = 0, frameN = 0, first = true, ema = 1 / 60, warm = 0, lastAdj = 0, speedS = 0, billT = 0, billK = 0;
  const moodBg = new THREE.Color(0x07060f), moodTmp = new THREE.Color();
  const cLocal = V3(), bLocal = V3(), tmp = V3();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!RM) time += dt; frameN++;
    const asp = innerWidth / innerHeight, narrow = asp < 0.9;
    const tr = track(); const a = ST[tr.i], b = ST[Math.min(tr.i + 1, ST.length - 1)];
    tgtPos.lerpVectors(stationPos(a, asp, time), stationPos(b, asp, time), tr.g); tgtLook.lerpVectors(a.look, b.look, tr.g);
    const arc = Math.sin(tr.g * Math.PI); tgtPos.y += arc * 4; tgtPos.x += arc * (tr.i % 2 ? 2.5 : -2.5);
    const sa = narrow ? a.m : a.d, sb = narrow ? b.m : b.d; tShift.set(sa[0] + (sb[0] - sa[0]) * tr.g, sa[1] + (sb[1] - sa[1]) * tr.g);
    smx = damp(smx, mx, 3, dt); smy = damp(smy, my, 3, dt);
    tgtPos.x += smx * 0.9; tgtPos.y -= smy * 0.6;
    if (first) { camPos.copy(tgtPos); camLook.copy(tgtLook); shift.copy(tShift); first = false; }
    camPos.x = damp(camPos.x, tgtPos.x, 4, dt); camPos.y = damp(camPos.y, tgtPos.y, 4, dt); camPos.z = damp(camPos.z, tgtPos.z, 4, dt);
    camLook.x = damp(camLook.x, tgtLook.x, 4, dt); camLook.y = damp(camLook.y, tgtLook.y, 4, dt); camLook.z = damp(camLook.z, tgtLook.z, 4, dt);
    shift.x = damp(shift.x, tShift.x, 5, dt); shift.y = damp(shift.y, tShift.y, 5, dt);
    cam.position.copy(camPos); cam.lookAt(camLook);
    const W = innerWidth, H = innerHeight; cam.setViewOffset(W, H, -shift.x * W, shift.y * H, W, H);
    const dist = camPos.distanceTo(camLook); scene.fog.near = dist * 0.85; scene.fog.far = dist + 42;
    { const ns = tr.g < 0.5 ? tr.i : Math.min(tr.i + 1, ST.length - 1); if (ns !== shadowSt) { shadowSt = ns; setShadowBox(SHADOW_BOX[ns]); }
      key.target.position.copy(ST[ns].look); if (ns === 0) key.target.position.x = zGroup.position.x * 0.5; key.position.copy(key.target.position).add(tv.set(8, 14, 10)); }
    { const ma = MOOD[tr.i], mb = MOOD[Math.min(tr.i + 1, MOOD.length - 1)]; const kk = 1 - Math.exp(-4 * dt);
      moodBg.lerpColors(ma.bg, mb.bg, tr.g); scene.background.lerp(moodBg, kk); scene.fog.color.copy(scene.background);
      moodTmp.lerpColors(ma.sky, mb.sky, tr.g); hemi.color.lerp(moodTmp, kk); moodTmp.lerpColors(ma.rim, mb.rim, tr.g); rim.color.lerp(moodTmp, kk); }
    const speed = camPos.distanceTo(prevPos) / Math.max(dt, 0.001); prevPos.copy(camPos);
    speedS = damp(speedS, speed, 6, dt);
    ema = ema * 0.94 + dt * 0.06; warm += dt;
    if (warm > 2.5 && now - lastAdj > 1600 && ema > 1 / 44) {
      lastAdj = now;
      if (PR > PR_MIN + 0.01) { PR = Math.max(PR_MIN, PR - 0.25); renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight, false); }
    }
    if (frameN % 4 === 0) camEl.textContent = 'CAM Z ' + (camPos.z >= 0 ? '+' : '') + camPos.z.toFixed(1);

    const cz = camPos.z;
    hero.visible = cz > -55; cave.visible = Math.abs(cz + 90) < 80; city.visible = Math.abs(cz + 190) < 85; clock.visible = Math.abs(cz + 290) < 80; fin.visible = cz < -320;

    // hero
    if (hero.visible) {
      const sc = tr.i === 0 ? tr.g : 1; const nowS = now / 1000;
      if (now - pointerT < 1500) { ray.setFromCamera(pNdc, cam); if (ray.ray.intersectPlane(plane0, hit)) { cLocal.copy(hit); zGroup.worldToLocal(cLocal); } } else cLocal.set(999, 999, 999);
      if (!RM) { idle += dt; if (!userHold && idle > 3.5) heroSw.ai(); heroSw.step(dt); }
      syncRig(heroRig, heroSw, 0);
      bLocal.set(heroSw.p.x, heroSw.p.y, 0); zGroup.worldToLocal(bLocal);
      const bs = heroSw.v.length();
      zGroup.rotation.y = -0.35 + smx * 0.7 + Math.sin(time * 0.4) * 0.12; zGroup.rotation.x = smy * 0.4 + Math.cos(time * 0.3) * 0.06;
      ringG.rotation.z = time * 0.25; heroDust.rotation.y = time * 0.02;
      for (let i = 0; i < NZ; i++) {
        const intro = RM ? 1 : Math.min(1, Math.max(0, (nowS - introT - delay[i]) / 1.4)); const ie = 1 - Math.pow(1 - intro, 3);
        const k = Math.min(1, (1 - ie) + sc * 1.15);
        if (k < 0.2) {
          tmp.copy(home[i]).add(disp[i]);
          const dc = tmp.distanceTo(cLocal); if (dc < 2.4) dvel[i].addScaledVector(tv.subVectors(tmp, cLocal).normalize(), (2.4 - dc) * 22 * dt);
          const db = tmp.distanceTo(bLocal); if (db < 1.4) dvel[i].addScaledVector(tv.subVectors(tmp, bLocal).normalize(), (3 + bs * 0.9) * dt * 12);
        }
        dvel[i].addScaledVector(disp[i], -30 * dt); dvel[i].multiplyScalar(Math.exp(-4.5 * dt)); disp[i].addScaledVector(dvel[i], dt);
        o.position.copy(home[i]).add(disp[i]).lerp(scat[i], k); o.position.y += Math.sin(time * 1.3 + i) * 0.04;
        const sp = spinV[i], dl = disp[i].length() * 1.6;
        o.rotation.set(sp.x * (k * 4 + time * k + dl), sp.y * (k * 4 + time * k + dl), sp.z * (k * 3 + dl)); o.scale.setScalar(1 - k * 0.25); o.updateMatrix(); zMesh.setMatrixAt(i, o.matrix);
      }
      zMesh.instanceMatrix.needsUpdate = true;
    }
    // debris
    for (let j = 0; j < ND; j++) { const d = deb[j]; let y = d.p.y + (time * d.v) % 30; if (y > 15) y -= 30; o.position.set(d.p.x, y, d.p.z); const r = d.r; o.rotation.set(r.x * time * 0.4, r.y * time * 0.4, r.z * time * 0.3); o.scale.setScalar(d.s); o.updateMatrix(); dMesh.setMatrixAt(j, o.matrix); }
    dMesh.instanceMatrix.needsUpdate = true;

    // cave: everything runs left like the game
    if (cave.visible) {
      const run = RM ? 0 : time * SPD;
      ceil.position.x = flr.position.x = -(run % 16);
      for (const c of crys) { o.position.set(wrap(c.x0 - run * c.par, -30, 30), c.y, c.z); o.rotation.set(c.rx, c.ry, c.rz); o.scale.set(c.s, c.sy, c.s); o.updateMatrix(); c.mesh.setMatrixAt(c.i, o.matrix); }
      crysDim.instanceMatrix.needsUpdate = true; crysGlow.instanceMatrix.needsUpdate = true;
      shafts.forEach(m => { m.position.set(wrap(m.userData.x0 - run * 0.7, -26, 26), 1, m.userData.z); });
      if (!RM) {
        cavePadPos.forEach((p, i) => { p.x -= SPD * dt; if (p.x < -18) { if (caveSw.att === i) caveSw.att = -1; p.x += 8 * 4.4; p.y = rnd(2.4, 3.9); } caveRig.pads[i].position.set(p.x, p.y, 0); });
        caveSw.ai(); caveSw.step(dt);
      }
      syncRig(caveRig, caveSw, 0);
      if (caveSw.att >= 0) { const pd = cavePadPos[caveSw.att]; arcMesh.visible = true; arcMesh.position.set(pd.x, pd.y, 0); if (Math.abs(arcL - caveSw.L) > 0.01) { arcL = caveSw.L; arcMesh.geometry.dispose(); arcMesh.geometry = new THREE.RingGeometry(arcL - 0.07, arcL + 0.07, 24, 1, -1.31, 0.7); } } else arcMesh.visible = false;
      perfT += dt; const pf = perfT < 0.9 ? 1 - perfT / 0.9 : 0;
      perfect.material.opacity = pf; perfect.position.y += dt * 0.8; perfect.scale.set(2.5 * (1 + (1 - pf) * 0.2), 0.78 * (1 + (1 - pf) * 0.2), 1);
      burst.material.opacity = pf * 0.9; burst.scale.setScalar(1 + (1 - pf) * 5);
      coins.forEach((c, i) => {
        if (!RM) c.position.x -= SPD * dt;
        if (c.position.x < -18) { c.position.x += 35.2; c.position.y = rnd(-1.4, 1.6); c.userData.pop = 0; c.visible = true; c.scale.setScalar(1); }
        if (c.userData.pop === 0 && c.position.distanceTo(caveRig.ball.position) < 0.9) c.userData.pop = 0.001;
        if (c.userData.pop > 0) { c.userData.pop += dt * 3; c.scale.setScalar(1 + c.userData.pop * 2); if (c.userData.pop > 1) c.visible = false; }
        c.rotation.y = time * 2 + i;
      });
      wallX = damp(wallX, Math.max(-16, caveSw.p.x - 7), 1.2, dt); wallG.position.x = wallX;
      for (let i = 0; i < NW; i++) { const w = wallB[i]; let y = w.y - (RM ? 0 : (time * w.v) % 13); if (y < -6.5) y += 13; o.position.set(w.dx + Math.sin(time * 9 + i) * 0.04, y, w.z); o.rotation.set(w.r + time * w.v * 0.5, w.r, 0); o.scale.setScalar(w.s); o.updateMatrix(); wall.setMatrixAt(i, o.matrix); }
      wall.instanceMatrix.needsUpdate = true; wallGlow.material.opacity = 0.28 + Math.sin(time * 2) * 0.04;
      tdScreen.position.y = -0.4 + Math.sin(time * 0.8) * 0.15; caveDust.position.x = -(run * 0.4 % 10);
    }
    // city
    if (city.visible) {
      cars.forEach(c => {
        if (!RM) { c.pos += c.speed * c.dir * dt; if (c.pos > 23) c.pos -= 46; if (c.pos < -23) c.pos += 46; }
        const off = 0.6 * c.dir;
        if (c.axis === 'x') { c.g.position.set(c.pos, GR, c.line + off); c.g.rotation.y = c.dir > 0 ? 0 : Math.PI; }
        else { c.g.position.set(c.line - off, GR, c.pos); c.g.rotation.y = c.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
        const s = c.g.userData.siren; if (s) { const ph = 0.5 + 0.5 * Math.sin(time * 7); s[2].material.opacity = 0.45 * ph; s[3].material.opacity = 0.45 * (1 - ph); s[0].scale.setScalar(0.7 + 0.5 * ph); s[1].scale.setScalar(0.7 + 0.5 * (1 - ph)); }
      });
      coinG.rotation.y = time * 0.8; coinG.position.y = 6 + Math.sin(time * 1.2) * 0.3; rainU.value = time;
      billT += dt; if (billT > 4.5) { billT = 0; billK++; bills.forEach((s, i) => { const t = billTex[(i + billK) % billTex.length]; if (t) s.userData.mat.map = t; }); }
      const fade = billT < 0.25 ? billT / 0.25 : 1; bills.forEach(s => { s.userData.mat.color.setScalar(0.35 + 0.65 * fade); });
    }
    // clock
    if (clock.visible) {
      minute.rotation.z = -0.75 - time * 0.25; hour.rotation.z = 0.95 - time * 0.02;
      leafG.rotation.z = Math.sin(time * 1.1) * 0.06; dotsG.rotation.z = -time * 0.15; clock.rotation.y = Math.sin(time * 0.35) * 0.14 + smx * 0.25;
      clockRays.rotation.z = time * 0.05;
      const cyc = (time % 8) / 8, prog = RM ? 0.7 : Math.min(1, cyc / 0.85);
      fastGeo.setDrawRange(0, Math.floor(prog * 200) * 8 * 6); fastCurve.getPoint(prog, tmp); fastHead.position.copy(tmp); fastHead.material.opacity = cyc > 0.9 ? (1 - cyc) * 9 : 0.9;
      phones.forEach((s, i) => { const ang = s.userData.a + time * 0.14; s.position.set(Math.cos(ang) * 6.2, Math.sin(ang * 1.3 + i) * 1.2, Math.sin(ang) * 2.6 - 0.5); tmp.copy(camPos).sub(clock.position); s.lookAt(tmp); });
      drops.forEach(m => { const u = m.userData; const ang = u.a + time * u.sp; m.position.set(Math.cos(ang) * u.r, u.y + Math.sin(time + u.a) * 0.3, u.z + Math.sin(ang) * 1.5); });
      clockDust.rotation.z = time * 0.03;
    }
    // finale
    if (fin.visible) {
      const dz = Math.abs(cz - stationPos(ST[4], asp, time).z); const k = 1 - sstep(1 - dz / 40); finZ.scale.setScalar(narrow ? 0.62 : 1);
      finZ.rotation.y = -0.3 + smx * 0.8 + Math.sin(time * 0.4) * 0.15; finZ.rotation.x = smy * 0.4;
      for (let i = 0; i < NZ; i++) { const kk = Math.min(1, Math.max(0, k * 1.3 - delay[i] * 0.4)); o.position.copy(home[i]).lerp(fScat[i], kk); o.position.y += Math.sin(time * 1.3 + i) * 0.05; const sp = spinV[i]; o.rotation.set(sp.x * kk * 5, sp.y * kk * 5, sp.z * kk * 4); o.scale.setScalar(1 - kk * 0.3); o.updateMatrix(); fMesh.setMatrixAt(i, o.matrix); }
      fMesh.instanceMatrix.needsUpdate = true;
      finRays.rotation.z = time * 0.04; finRays2.rotation.z = -time * 0.03; finRays.material.opacity = 0.14 * (1 - k); finRays2.material.opacity = 0.18 * (1 - k); finDust.rotation.y = time * 0.03;
    }
    renderer.render(scene, cam);
    raf = requestAnimationFrame(frame);
  }
  let raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } });
}
