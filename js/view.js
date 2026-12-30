// Tudo o que é 3D: bonecos de corda, cenários das provas e câmara.
{
const T = THREE, { clamp, mod } = G, lerp = (a, b, k) => a + (b - a) * k;
const COL = { blue: 0x2f55e6, blue2: 0x4a70f5, deep: 0x1b2f8f, cream: 0xfff1d6, red: 0xe8402c, gold: 0xffc21a, wood: 0xc9783e, wood2: 0xb56733, ink: 0x1c1a2b, mint: 0x35b5a0 };

// Bonecos: só aparência, nunca mexem na velocidade nem no salto.
G.SKINS = [
  { id: 'lata', name: 'Lata', need: null, body: 0xe8402c, trim: 0xffc21a, skin: 0xffcf9f, hat: 'cap', hc: 0x2f55e6 },
  { id: 'menta', name: 'Hortelã', need: null, body: 0x35b5a0, trim: 0xfff1d6, skin: 0xb87548, hat: 'none', hc: 0x4a2b1b },
  { id: 'funil', name: 'Funil', need: ['games', 3], body: 0x8f99ad, trim: 0xe8402c, skin: 0xd5dbe6, hat: 'cone', hc: 0xb9c2d3 },
  { id: 'helice', name: 'Hélice', need: ['finals', 1], body: 0xffc21a, trim: 0x2f55e6, skin: 0x8a5533, hat: 'prop', hc: 0xe8402c },
  { id: 'chefe', name: 'Chefe', need: ['wins', 1], body: 0xffffff, trim: 0x1c1a2b, skin: 0xffcf9f, hat: 'chef', hc: 0xffffff },
  { id: 'antena', name: 'Antena', need: ['wins', 5], body: 0x3a3558, trim: 0x59e0c5, skin: 0x59e0c5, hat: 'ant', hc: 0xff7a59 },
  { id: 'mago', name: 'Mago', need: ['wins', 15], body: 0x5a3fc0, trim: 0xffc21a, skin: 0xb87548, hat: 'wiz', hc: 0x5a3fc0 },
  { id: 'rei', name: 'Rei da Corda', need: ['wins', 40], body: 0xffc21a, trim: 0xe8402c, skin: 0xffe08a, hat: 'crown', hc: 0xffc21a },
];
const BODY = [0xe8402c, 0x35b5a0, 0xffc21a, 0xff8fb0, 0x7a56d8, 0xf5f0e6, 0x3a3558, 0xff8a3c, 0x7cc04a, 0x59b7e8], SK = [0xffcf9f, 0xe5a673, 0xb87548, 0x8a5533], HATS = ['none', 'cap', 'cone', 'none', 'cap', 'ant', 'none', 'prop'];
G.botSkin = id => ({ body: BODY[id * 7 % 10], trim: BODY[(id * 3 + 4) % 10] === BODY[id * 7 % 10] ? 0x1c1a2b : BODY[(id * 3 + 4) % 10], skin: SK[id * 5 % 4], hat: HATS[id * 3 % 8], hc: BODY[(id * 9 + 2) % 10] });

// Junta geometrias numa só malha com cor por vértice: menos chamadas, mais fluidez.
const M4 = (x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
const merge = list => {
  const P = [], N = [], C = [], c = new T.Color();
  for (const [g0, col, m] of list) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); P.push(g.attributes.position.array); N.push(g.attributes.normal.array); c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } C.push(a); }
  const cat = l => { const o = new Float32Array(l.reduce((s, a) => s + a.length, 0)); let k = 0; for (const a of l) { o.set(a, k); k += a.length; } return new T.BufferAttribute(o, 3); };
  const g = new T.BufferGeometry(); g.setAttribute('position', cat(P)); g.setAttribute('normal', cat(N)); g.setAttribute('color', cat(C)); return g;
};
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 18) => new T.CylinderGeometry(a, b, h, n), sph = (r, a = 18, b = 12) => new T.SphereGeometry(r, a, b), tor = (r, t, a = 6, b = 16) => new T.TorusGeometry(r, t, a, b);
const tin = new T.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: 0x444444 }), flat = new T.MeshLambertMaterial({ vertexColors: true });
const mesh = (list, mat = flat, cast = true) => { const m = new T.Mesh(merge(list), mat); m.castShadow = cast; m.receiveShadow = true; return m; };

const hatParts = (s) => { const h = s.hc, y = 1.5; switch (s.hat) {
  case 'cap': return [[new T.SphereGeometry(0.39, 18, 8, 0, 6.3, 0, 1.22), h, M4(0, 1.23, 0)], [cyl(0.27, 0.27, 0.05), h, M4(0, 1.37, -0.26, 1, 1, 1.1)]];
  case 'cone': return [[cyl(0.03, 0.4, 0.5), h, M4(0, y + 0.14, 0)], [cyl(0.42, 0.42, 0.05), s.trim, M4(0, y - 0.1, 0)]];
  case 'prop': return [[new T.SphereGeometry(0.385, 18, 8, 0, 6.3, 0, 1.4), h, M4(0, 1.24, 0)], [cyl(0.025, 0.025, 0.2), COL.ink, M4(0, y + 0.2, 0)], [box(0.62, 0.03, 0.1), COL.gold, M4(0, y + 0.3, 0)]];
  case 'chef': return [[cyl(0.3, 0.27, 0.28), h, M4(0, y + 0.08, 0)], [sph(0.23), h, M4(0.13, y + 0.3, 0)], [sph(0.23), h, M4(-0.13, y + 0.3, 0.05)], [sph(0.22), h, M4(0, y + 0.32, -0.1)]];
  case 'ant': return [[cyl(0.02, 0.02, 0.35), COL.ink, M4(0, y + 0.18, 0)], [sph(0.09), h, M4(0, y + 0.38, 0)]];
  case 'wiz': return [[cyl(0.5, 0.5, 0.05), h, M4(0, y - 0.07, 0)], [cyl(0.02, 0.32, 0.72), h, M4(0, y + 0.28, 0.05, 1, 1, 1, 0.14)], [cyl(0.33, 0.34, 0.08), s.trim, M4(0, y, 0)]];
  case 'crown': return [[new T.CylinderGeometry(0.32, 0.28, 0.2, 18, 1, true), h, M4(0, y + 0.05, 0)], ...[0, 1, 2, 3, 4, 5].map(i => [cyl(0, 0.08, 0.2, 4), h, M4(Math.cos(i * 1.047) * 0.3, y + 0.22, Math.sin(i * 1.047) * 0.3)]), [sph(0.07), COL.red, M4(0, y + 0.06, -0.31)]];
  default: return [[new T.SphereGeometry(0.385, 18, 8, 0, 6.3, 0, 1.15), h, M4(0, 1.23, 0.03)]]; } };

class Toy {
  constructor(s) {
    this.g = new T.Group(); this.i = new T.Group(); this.g.add(this.i);
    this.body = mesh([[cyl(0.27, 0.35, 0.5), s.body, M4(0, 0.63, 0)], [sph(0.27, 18, 8), s.body, M4(0, 0.87, 0, 1, 0.4, 1)], [cyl(0.357, 0.36, 0.09), s.trim, M4(0, 0.43, 0)], [box(0.09, 0.09, 0.05), s.trim, M4(0, 0.72, -0.3)], [sph(0.37), s.skin, M4(0, 1.22, 0, 1, 0.95, 0.97)], [sph(0.055, 8, 8), COL.ink, M4(-0.13, 1.25, -0.335, 1, 1.35, 0.6)], [sph(0.055, 8, 8), COL.ink, M4(0.13, 1.25, -0.335, 1, 1.35, 0.6)], [sph(0.06, 8, 8), COL.red, M4(0, 1.15, -0.37, 1, 0.8, 0.8)], ...hatParts(s)], tin);
    this.key = mesh([[cyl(0.035, 0.035, 0.24, 8), COL.gold, M4(0, 0, 0.1, 1, 1, 1, Math.PI / 2)], [tor(0.12, 0.04), COL.gold, M4(-0.14, 0, 0.24)], [tor(0.12, 0.04), COL.gold, M4(0.14, 0, 0.24)]], tin); this.key.position.set(0, 0.7, 0.3);
    const leg = x => { const m = mesh([[cyl(0.1, 0.1, 0.26, 10), s.trim, M4(0, -0.12, 0)], [sph(0.15, 10, 8), COL.ink, M4(0, -0.27, -0.05, 1, 0.75, 1.35)]], tin); m.position.set(x, 0.39, 0); return m; };
    const arm = x => { const m = mesh([[cyl(0.075, 0.085, 0.34, 10), s.body, M4(0, -0.15, 0)], [sph(0.115, 10, 8), 0xfff6e6, M4(0, -0.36, 0)]], tin); m.position.set(x, 0.86, 0); return m; };
    this.L = leg(-0.16); this.R = leg(0.16); this.A = arm(-0.35); this.B = arm(0.35); this.i.add(this.body, this.key, this.L, this.R, this.A, this.B); this.ph = Math.random() * 6; this.sq = 0;
  }
  // c: corpo da simulação; k: fração entre dois passos, para movimento liso a qualquer taxa de imagens
  set(c, k, dt, t) {
    this.g.position.set(lerp(c.px, c.x, k), lerp(c.py, c.y, k), lerp(c.pz, c.z, k));
    const df = mod(c.face - c.pf + Math.PI, 2 * Math.PI) - Math.PI; this.g.rotation.y = -(c.pf + df * k);
    this.pose({ v: Math.hypot(c.vx, c.vz), air: !c.ground, stun: c.stun, push: c.push, land: c.land, happy: c.happy }, dt, t);
  }
  pose(o, dt, t) {
    const run = Math.min(1, o.v / 6); this.ph += dt * (4 + o.v * 1.9); const s = Math.sin(this.ph), i = this.i;
    let ay = s * 0.9 * run, az = 0.12, bx = -0.14 * run, by = 0, rz = Math.sin(this.ph) * 0.07 * run + (run < 0.1 ? Math.sin(t * 2 + this.ph * 0.02) * 0.02 : 0), ar = -ay, al = ay;
    this.L.rotation.x = -s * 1.05 * run; this.R.rotation.x = s * 1.05 * run; by = Math.abs(Math.cos(this.ph)) * 0.07 * run;
    if (o.air) { this.L.rotation.x = 0.5; this.R.rotation.x = -0.6; az = 1.5; al = ar = -0.3; bx = -0.05; }
    if (o.happy) { by = Math.abs(Math.sin(t * 7 + this.ph * 0.01)) * 0.35; az = 2.6 + Math.sin(t * 14) * 0.2; al = ar = 0; }
    if (o.push > 0) { al = ar = 1.55; az = 0; bx = -0.28; }
    if (o.stun > 0) { rz = Math.sin(t * 26) * 0.35; bx = 0.5; az = 1.9; }
    const e = Math.min(1, dt * 18); this.A.rotation.x = lerp(this.A.rotation.x, al, e); this.B.rotation.x = lerp(this.B.rotation.x, ar, e); this.A.rotation.z = lerp(this.A.rotation.z, -az, e); this.B.rotation.z = lerp(this.B.rotation.z, az, e);
    i.rotation.x = lerp(i.rotation.x, bx, e); i.rotation.z = lerp(i.rotation.z, rz, e); i.position.y = by;
    const q = o.land > 0 ? 1 - o.land * 1.3 : o.air ? 1.06 : 1; this.sq = lerp(this.sq || 1, q, e); i.scale.set(2 - this.sq, this.sq, 2 - this.sq); this.key.rotation.z += dt * (1.5 + o.v * 1.6);
  }
}
G.Toy = Toy;

const FONT = "'Bowlby One', 'Arial Black', sans-serif";
const label = (txt, { size = 60, fg = '#1c1a2b', bg = '#fff1d6', h = 0.5 } = {}) => {
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = size + 'px ' + FONT; const w = Math.ceil(x.measureText(txt).width) + size; c.width = w; c.height = size * 1.7; x.font = size + 'px ' + FONT;
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, w - 4, c.height - 4, size * 0.5); x.fill(); } x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, c.height * 0.54);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(h * w / c.height, h, 1); s.renderOrder = 5; return s;
};
const checker = (w, d, a, b, s = 2) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), h = v => '#' + v.toString(16).padStart(6, '0'); x.fillStyle = h(a); x.fillRect(0, 0, 64, 64); x.fillStyle = h(b); x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / s / 2, d / s / 2); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; return t; };
const slab = (x0, x1, z0, z1, a = COL.blue, b = COL.blue2, side = COL.cream, h = 1.1) => {
  const w = x1 - x0, d = z1 - z0, g = new T.Group(), top = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: checker(w, d, a, b) })); top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true;
  const s = mesh([[box(w, 0.35, d), side, M4(0, -0.18, 0)], [box(w - 0.3, h, d - 0.3), COL.red, M4(0, -0.35 - h / 2, 0)]], flat, false); g.add(top, s); g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); return g;
};
const stripe = (len, r, n, a = COL.red, b = COL.cream) => Array.from({ length: n }, (_, i) => [cyl(r, r, len / n, 14), i % 2 ? a : b, M4(-len / 2 + (i + 0.5) * len / n, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2)]);

// ---- Palco ----
G.Stage = class {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.q = 0; this.acc = 0; this.n = 0;
    this.cam = new T.PerspectiveCamera(55, 1, 0.1, 420); this.look = new T.Vector3(); this.pos = new T.Vector3(0, 5, 9); this.first = false; this.shake = 0; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.t = 0; this.size(); addEventListener('resize', () => this.size()); this.clear();
  }
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, [2, 1.4, 1, 0.75][this.q])); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 72 : 52; this.cam.updateProjectionMatrix(); this.tall = w < h; }
  quality(ms) { // baixa a resolução, e depois as sombras, se o aparelho não acompanhar
    if (ms > 200) return; this.acc += ms; if (++this.n < 80) return; const a = this.acc / this.n; this.acc = this.n = 0; if (a > 21 && this.q < 3) { this.q++; if (this.q >= 2) { this.sun.castShadow = false; } this.size(); }
  }
  clear() {
    if (this.s) this.s.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m && m !== tin && m !== flat) { m.map && m.map.dispose(); m.dispose(); } });
    const s = this.s = new T.Scene(); s.background = null; s.fog = new T.Fog(0xffcf94, 45, 170); this.toys = {}; this.parts = [];
    const sky = new T.Mesh(new T.SphereGeometry(300, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;void main(){vec3 a=vec3(1.,.84,.6),b=vec3(1.,.55,.33),c=vec3(.93,.36,.3),d=vec3(1.,.72,.45);vec3 k=h>0.?mix(a,b,smoothstep(0.,.38,h)):mix(a,d,smoothstep(0.,-.5,h));k=mix(k,c,smoothstep(.4,1.,h));gl_FragColor=vec4(k,1.);}' })); this.sky = sky; s.add(sky);
    s.add(new T.HemisphereLight(0xfff2dd, 0xd9825a, 1.9)); const l = this.sun = new T.DirectionalLight(0xfff0d0, 2.3); l.position.set(9, 18, 8); l.castShadow = this.q < 2; l.shadow.mapSize.set(1024, 1024); const c = l.shadow.camera; c.left = -14; c.right = 14; c.top = 16; c.bottom = -16; c.near = 1; c.far = 50; l.shadow.bias = -0.002; l.shadow.normalBias = 0.03; s.add(l, l.target);
    // brinquedos gigantes ao longe
    const r = G.rng(7), far = []; for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 45 + r() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d - 60, y = -26 + r() * 10, k = 5 + r() * 9, col = [0xf7a35c, 0xf28d52, 0xffc987, 0xe97a4c][i % 4]; if (Math.abs(x) < 22) continue; const w = i % 3; far.push([w === 0 ? box(k, k, k) : w === 1 ? cyl(k * 0.5, k * 0.5, k * 1.6, 14) : sph(k * 0.7, 14, 10), col, M4(x, y, z, 1, 1, 1, 0, a, i % 2 * 0.2)]); }
    s.add(mesh(far, flat, false)); this.camSet = false;
  }
  toy(p) { const t = new Toy(p.look); this.toys[p.id] = t; this.s.add(t.g); return t; }
  mark(id) { const t = this.toys[id]; if (!t) return; const m = mesh([[cyl(0.24, 0, 0.36, 4), COL.gold, M4(0, 2.25, 0)]], new T.MeshBasicMaterial({ vertexColors: true }), false), r = new T.Mesh(new T.RingGeometry(0.5, 0.64, 28), new T.MeshBasicMaterial({ color: COL.gold, transparent: true, opacity: 0.9, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.03; t.g.add(m, r); t.arrow = m; t.ring = r; }
  tag(id, txt, y = 2.05) { const t = this.toys[id]; if (!t) return; if (t.tag) t.g.remove(t.tag); t.tag = txt == null ? null : label(txt, { h: 0.36 }); if (t.tag) { t.tag.position.y = y; t.g.add(t.tag); } }
  burst(x, y, z, col, n = 14, v = 5) {
    if (this.calm) n = Math.ceil(n / 3); const g = this.pg || (this.pg = box(0.16, 0.16, 0.16)); for (let i = 0; i < n && this.parts.length < 260; i++) { const m = new T.Mesh(g.clone(), new T.MeshLambertMaterial({ color: Array.isArray(col) ? col[i % col.length] : col })); m.position.set(x, y, z); m.v = [(Math.random() - 0.5) * v * 2, Math.random() * v + v * 0.4, (Math.random() - 0.5) * v * 2]; m.l = 0.7 + Math.random() * 0.9; this.s.add(m); this.parts.push(m); }
  }
  aim(px, py, pz, lx, ly, lz, dt, k = 7) { const e = this.camSet ? 1 - Math.exp(-dt * k) : 1; this.camSet = true; this.pos.lerp(new T.Vector3(px, py, pz), e); this.look.lerp(new T.Vector3(lx, ly, lz), e); }
  draw(dt) {
    this.t += dt; for (let i = this.parts.length; i--;) { const m = this.parts[i]; m.l -= dt; m.v[1] -= 14 * dt; m.position.x += m.v[0] * dt; m.position.y += m.v[1] * dt; m.position.z += m.v[2] * dt; m.rotation.x += dt * 7; m.rotation.y += dt * 5; if (m.l <= 0) { this.s.remove(m); m.geometry.dispose(); m.material.dispose(); this.parts.splice(i, 1); } }
    this.shake = Math.max(0, this.shake - dt * 2); const s = this.calm ? 0 : this.shake * 0.25; this.cam.position.copy(this.pos); this.cam.position.x += Math.sin(this.t * 61) * s; this.cam.position.y += Math.sin(this.t * 53) * s; this.cam.lookAt(this.look); this.sky.position.copy(this.cam.position);
    this.sun.position.set(this.look.x + 9, 18, this.look.z + 10); this.sun.target.position.set(this.look.x, 0, this.look.z + 1); this.r.render(this.s, this.cam);
  }
};

// ---- Átrio: o frasco do jackpot ----
G.Lobby = class {
  constructor(st) {
    this.st = st; st.clear(); const s = st.s; this.t = 0; this.items = [];
    const disc = mesh([[cyl(9, 9, 0.5, 48), COL.blue, M4(0, -0.25, 0)], [cyl(9.25, 9.25, 0.3, 48), COL.cream, M4(0, -0.45, 0)], [cyl(8.6, 5, 2.4, 32), COL.red, M4(0, -1.8, 0)], [cyl(2.5, 2.6, 0.5, 36), COL.cream, M4(0, 0.25, -3)], [cyl(2.1, 2.1, 0.12, 36), COL.gold, M4(0, 0.55, -3)]], flat, false); s.add(disc);
    const glass = new T.Mesh(new T.LatheGeometry([[1.5, 0], [1.75, 0.25], [1.8, 1.2], [1.75, 2.8], [1.35, 3.35], [1.3, 3.7]].map(p => new T.Vector2(...p)), 32), new T.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, shininess: 120, side: T.DoubleSide, depthWrite: false })); glass.position.set(0, 0.6, -3); glass.renderOrder = 3; s.add(glass);
    const rim = mesh([[tor(1.32, 0.12, 8, 32), COL.red, M4(0, 4.3, -3, 1, 1, 1, Math.PI / 2)]]); s.add(rim);
    this.N = 200; this.coins = new T.InstancedMesh(cyl(0.3, 0.3, 0.09, 14), new T.MeshPhongMaterial({ color: COL.gold, shininess: 90, specular: 0x886622, emissive: 0x5a3500 }), this.N); this.coins.castShadow = true; s.add(this.coins); const r = G.rng(3);
    this.rest = Array.from({ length: this.N }, (_, i) => { const lay = Math.floor(i / 15), a = i * 2.4, q = Math.sqrt(r()) * 1.35; return { x: Math.cos(a) * q, y: 0.72 + lay * 0.2 + r() * 0.1, z: -3 + Math.sin(a) * q, rx: r() * 0.7 - 0.35, rz: r() * 0.7 - 0.35, h: 0 }; }); this.fill = 0; this.want = 0;
  }
  setCoins(n) { this.want = clamp(Math.round(n / 10), 0, this.N); }
  hero(look) { if (this.me) this.st.s.remove(this.me.g); const t = this.me = new Toy(look); t.g.scale.setScalar(1.5); t.g.position.set(0, 0, 1.6); t.g.rotation.y = Math.PI - 0.35; this.st.s.add(t.g); return t; }
  join(look, i) { const t = new Toy(look), a = -0.15 + (i + 0.5) / 20 * (Math.PI + 0.3), R = i % 2 ? 6.2 : 7.4; t.g.position.set(Math.cos(a) * R, 7, -Math.sin(a) * R * 0.75 - 0.6); t.g.rotation.y = Math.atan2(-t.g.position.x, -(t.g.position.z - 8)) + Math.PI; t.vy = 0; this.st.s.add(t.g); this.items.push(t); }
  update(dt) {
    this.t += dt; const o = this._o || (this._o = new T.Object3D()); if (this.fill < this.want) this.fill = Math.min(this.want, this.fill + dt * 70);
    this.rest.forEach((c, i) => { if (i < this.fill) c.h = Math.min(1, c.h + dt * 2.2); const k = 1 - c.h; o.position.set(c.x * (1 - k * 0.6), c.y + k * k * 6, c.z); o.rotation.set(c.rx + k * 5, i, c.rz); o.scale.setScalar(i < this.fill ? 1 : 0.0001); o.updateMatrix(); this.coins.setMatrixAt(i, o.matrix); }); this.coins.instanceMatrix.needsUpdate = true;
    for (const t of this.items) { const air = t.g.position.y > 0; if (air) { t.vy -= 22 * dt; t.g.position.y = Math.max(0, t.g.position.y + t.vy * dt); if (t.g.position.y === 0) t.l = 0.2; } t.l = Math.max(0, (t.l || 0) - dt); t.pose({ v: 0, air, stun: 0, push: 0, land: t.l, happy: this.party && t.win }, dt, this.t); }
    if (this.me) { this.me.g.rotation.y = Math.PI - 0.35 + Math.sin(this.t * 0.8) * 0.3; this.me.pose({ v: 0, stun: 0, push: 0, land: 0, happy: this.happy }, dt, this.t); }
    const tall = this.st.tall, z = this.close ? 6.5 : tall ? 15 : 11.5; if (this.side) this.st.aim(tall ? 0 : 1.8, tall ? 4 : 3.6, tall ? 14 : 10.5, tall ? 0 : 2.9, tall ? -2.8 : 1.7, -1, dt, 3); else this.st.aim(this.close ? 0 : Math.sin(this.t * 0.25) * 0.8, this.close ? 2.2 : tall ? 5.4 : 4.2, z, tall || this.close ? 0 : -2.6, this.close ? (tall ? 0.4 : 1.2) : tall ? 0.6 : 1.7, -1, dt, 3);
  }
};

// ---- Cenários das provas ----
const track = (st, m) => (st.s.add(m), m);
const VIEW = {
  race(st, S) {
    for (const f of S.floors) track(st, slab(f[0], f[1], -f[3], -f[2], ...(f[1] - f[0] < 3 ? [COL.gold, 0xffd04a] : f[1] - f[0] < 10 ? [COL.mint, 0x46c6b1] : [])));
    const ob = S.obs.map(o => {
      if (o.k === 'wall') return [0, 1].map(() => { const m = track(st, mesh([[box(o.w, 2.2, 1), COL.red, M4(0, 1.1, 0)], [box(o.w + 0.1, 0.35, 1.1), COL.cream, M4(0, 1.9, 0)], [box(o.w + 0.1, 0.35, 1.1), COL.cream, M4(0, 0.5, 0)]])); m.position.z = -o.d; return m; });
      if (o.k === 'sweep') { const g = track(st, new T.Group()); const b = mesh(stripe(o.R * 2, 0.22, 12)); b.position.y = 0.42; g.add(b, mesh([[cyl(0.55, 0.7, 1.3), COL.gold, M4(0, 0.65, 0)], [sph(0.5), COL.red, M4(0, 1.4, 0)]])); g.position.set(o.x, 0, -o.d); return g; }
      const g = track(st, new T.Group()); g.add(mesh([[sph(o.r, 22, 16), COL.red, M4(0, -9, 0)], [tor(o.r, 0.13, 8, 26), COL.cream, M4(0, -9, 0, 1, 1, 1, Math.PI / 2)], [cyl(0.09, 0.09, 8, 8), COL.ink, M4(0, -4, 0)]])); g.position.set(0, 10.2, -o.d);
      track(st, mesh([[cyl(0.22, 0.28, 11.4, 10), COL.cream, M4(-6.3, 4.6, -o.d)], [cyl(0.22, 0.28, 11.4, 10), COL.cream, M4(6.3, 4.6, -o.d)], [cyl(0.2, 0.2, 12.8, 10), COL.red, M4(0, 10.2, -o.d, 1, 1, 1, 0, 0, Math.PI / 2)]])); return g;
    });
    const arch = mesh([[cyl(0.4, 0.4, 6, 12), COL.cream, M4(-6.8, 3, -S.goal)], [cyl(0.4, 0.4, 6, 12), COL.cream, M4(6.8, 3, -S.goal)], ...Array.from({ length: 14 }, (_, i) => [box(1, 1.3, 0.5), i % 2 ? COL.ink : COL.gold, M4(-6.5 + i, 6, -S.goal)]), ...Array.from({ length: 28 }, (_, i) => [box(1, 0.02, 0.5), (i + (i > 13)) % 2 ? COL.ink : 0xffffff, M4(-6.5 + i % 14, 0.02, -S.goal - (i > 13 ? 0.5 : 0))])]); track(st, arch); const l = label('META', { h: 1.5, bg: '#e8402c', fg: '#fff1d6' }); l.material.depthTest = true; l.position.set(0, 7.6, -S.goal); track(st, l);
    return (k, dt, t, f) => { S.obs.forEach((o, i) => { if (o.k === 'wall') { const xs = S.wallX(o, t); ob[i].forEach((m, j) => m.position.x = xs[j]); } else if (o.k === 'sweep') ob[i].rotation.y = -(o.a + o.w * t); else ob[i].rotation.z = Math.asin(clamp(S.ballX(o, t) / 9, -1, 1)); });
      if (st.first && f.me) st.aim(f.x, f.y + 1.35, f.z - 0.1, f.x, f.y + 0.7, f.z - 6, dt, 24); else st.aim(f.x * 0.8, Math.max(-1, f.y) * 0.35 + (st.tall ? 6.6 : 4.9), f.z + (st.tall ? 9.6 : 8.2), f.x * 0.72, 0.6, f.z - 5, dt, 9); };
  },
  star(st, S) {
    track(st, slab(-13, 13, -14, 4)); const bx = track(st, new T.Group()); bx.position.set(0, 0, -8);
    bx.add(mesh([[box(4.6, 3, 4), COL.red, M4(0, 1.5, 0)], ...[-1, 1].flatMap(a => [-1, 1].map(b => [box(0.35, 3.1, 0.35), COL.gold, M4(a * 2.2, 1.5, b * 1.9)])), [box(4.8, 0.3, 4.2), COL.gold, M4(0, 0.15, 0)], [tor(0.8, 0.16, 8, 24), COL.cream, M4(0, 1.6, 2.05)], [sph(0.4), COL.gold, M4(0, 1.6, 2)]]));
    const lid = mesh([[box(4.8, 0.3, 4.2), COL.gold, M4(0, 0.15, 2.1)]]); lid.position.set(0, 3, -2.1); bx.add(lid); const pop = new T.Group(); bx.add(pop); pop.position.y = 3;
    const spring = mesh(Array.from({ length: 6 }, (_, i) => [tor(0.45, 0.1, 6, 16), i % 2 ? COL.cream : COL.ink, M4(0, -1.6 + i * 0.35, 0, 1, 1, 1, Math.PI / 2 + 0.15)])); pop.add(spring);
    const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.75 : 1.65; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const eg = new T.ExtrudeGeometry(sh, { depth: 0.4, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 2 });
    const eyes = (z, y = 0) => [[sph(0.13, 8, 8), COL.ink, M4(-0.32, y, z)], [sph(0.13, 8, 8), COL.ink, M4(0.32, y, z)]];
    const things = { star: mesh([[eg, COL.gold, M4(0, 1.8, 0)], ...eyes(0.56, 1.9)], tin), cactus: mesh([[cyl(0.6, 0.65, 2.2), 0x4f9e45, M4(0, 1.4, 0)], [sph(0.6), 0x4f9e45, M4(0, 2.5, 0)], [cyl(0.24, 0.24, 1), 0x4f9e45, M4(-1, 1.9, 0)], [cyl(0.24, 0.24, 0.8), 0x4f9e45, M4(1, 1.5, 0)], [cyl(0.2, 0.2, 2, 10), 0x4f9e45, M4(0, 1.4, 0, 1, 1, 1, 0, 0, 1.57)], ...eyes(0.58, 2)], tin), moon: mesh([[sph(1.35, 22, 16), 0xf3ead8, M4(0, 1.7, 0)], [sph(0.3), 0xcfc3b0, M4(0.6, 2.4, 0.95)], [sph(0.22), 0xcfc3b0, M4(-0.8, 1.3, 0.95)], ...eyes(1.28, 1.8)], tin) };
    for (const q in things) pop.add(things[q]); let y = -3.6;
    S.cs.forEach(c => track(st, mesh([[cyl(0.6, 0.6, 0.06, 24), c.id ? COL.cream : COL.gold, M4(c.x, 0.03, c.z)]], flat, false)));
    return (k, dt, t, f) => { const up = S.up; for (const q in things) if (up) things[q].visible = q === up; y = up ? lerp(y, 0.2, Math.min(1, dt * 45)) : lerp(y, -3.6, Math.min(1, dt * 14)); pop.position.y = 3 + y; pop.scale.setScalar(clamp(1 + y / 4, 0.1, 1)); pop.visible = y > -3.3; lid.rotation.x = lerp(lid.rotation.x, up ? -2 : 0, Math.min(1, dt * 30)); bx.rotation.z = !up && S.open && S.wait < 0.7 ? Math.sin(t * 40) * 0.012 : 0;
      st.aim(st.first ? f.x : f.x * 0.6, st.first ? 1.5 : 4.2, st.first ? f.z - 0.2 : st.tall ? 9.5 : 7, 0, 2.6, -7, dt, 6); };
  },
  bridge(st, S) {
    const g = track(st, new T.Group()), segs = []; for (let i = 0; i < 12; i++) { const z = -11 + i * 2; const m = mesh([...[0, 1, 2].map(j => [box(6.6, 0.3, 0.62), (i + j) % 2 ? COL.wood : COL.wood2, M4(0, -0.15, -0.66 + j * 0.66)]), [box(0.3, 0.4, 2), COL.cream, M4(-3.3, -0.3, 0)], [box(0.3, 0.4, 2), COL.cream, M4(3.3, -0.3, 0)]]); m.position.z = z; m.vy = 0; g.add(m); segs.push(m); }
    const mid = mesh([[cyl(0.7, 0.7, 27, 18), COL.red, M4(0, -1.1, 0, 1, 1, 1, Math.PI / 2)], [cyl(1.2, 1.2, 0.6, 24), COL.gold, M4(0, -1.1, 13.4, 1, 1, 1, Math.PI / 2)], [cyl(1.2, 1.2, 0.6, 24), COL.gold, M4(0, -1.1, -13.4, 1, 1, 1, Math.PI / 2)]]); g.add(mid);
    return (k, dt, t, f) => { g.rotation.z = -lerp(S.ptilt, S.tilt, k); for (const m of segs) { const a = Math.abs(m.position.z); if (a > S.half) { m.vy -= 20 * dt; m.position.y += m.vy * dt; m.visible = m.position.y > -50; } else m.position.x = S.warn > 0 && a > S.half - 2 ? Math.sin(t * 50) * 0.07 : 0; }
      if (st.first && f.me) st.aim(f.x, f.y + 1.4, f.z, f.x, f.y + 0.9, f.z - 6, dt, 24); else st.aim(f.x * 0.45, st.tall ? 8 : 6.2, f.z + (st.tall ? 9.5 : 8.4), f.x * 0.5, -0.4, f.z - 2.8, dt, 6); };
  },
  brake(st, S) {
    const n = S.cs.length; for (const c of S.cs) { track(st, slab(c.x - 1.45, c.x + 1.45, -S.D, 6, ...(c.id ? [] : [COL.gold, 0xffd04a]))); track(st, mesh([0, 1, 2, 3, 4, 5].map(i => [box(0.48, 0.03, 0.9), i % 2 ? COL.ink : COL.cream, M4(c.x - 1.2 + i * 0.48, 0.02, -S.D + 0.45)]), flat, false)); for (const d of [10, 20, 30]) track(st, mesh([[box(2.9, 0.03, 0.14), COL.cream, M4(c.x, 0.02, -d)]], flat, false)); }
    const carts = S.cs.map(c => { const m = track(st, mesh([[box(1.3, 0.35, 1.9), COL.red, M4(0, 0.4, 0.55)], [box(1.4, 0.12, 2), COL.cream, M4(0, 0.6, 0.55)], ...[-1, 1].flatMap(a => [0, 1.1].map(z => [cyl(0.28, 0.28, 0.18, 14), COL.ink, M4(a * 0.68, 0.28, z, 1, 1, 1, 0, 0, 1.57)]))])); return m; });
    return (k, dt, t, f) => { S.cs.forEach((c, i) => { const z = lerp(c.pz, c.z, k), y = lerp(c.py, c.y, k), to = st.toys[c.id]; carts[i].position.set(c.x, y, z); carts[i].rotation.x = c.fall ? -Math.min(1.2, -y * 0.25) : c.brk && !c.stop ? -0.05 : 0; if (to) to.g.position.y = y + 0.62; });
      if (st.first && f.me) st.aim(f.x, f.y + 2, f.z, f.x, f.y + 1.3, f.z - 6, dt, 24); else st.aim(f.x * 0.9 + 0.8, st.tall ? 6.6 : 5, Math.max(f.z, -S.D) + (st.tall ? 9.5 : 7.6), f.x, 0.4, Math.max(f.z, -S.D) - 5.5, dt, 12); };
  },
  final(st, S) {
    const ring = (a, b, c1, c2) => { const L = []; for (let i = 0; i < 24; i++) { const s = new T.Shape(), k = i * Math.PI / 12, e = k + Math.PI / 12; s.moveTo(Math.cos(k) * a, Math.sin(k) * a); s.lineTo(Math.cos(k) * b, Math.sin(k) * b); s.lineTo(Math.cos(e) * b, Math.sin(e) * b); s.lineTo(Math.cos(e) * a, Math.sin(e) * a); L.push([new T.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false }), i % 2 ? c1 : c2, M4(0, -0.5, 0, 1, 1, 1, -Math.PI / 2)]); } return track(st, mesh(L, flat, false)); };
    const rs = [ring(0, 4, COL.blue, COL.blue2), ring(4, 5.3, COL.cream, 0xffe2b0), ring(5.3, 6.6, COL.red, 0xf2583f)]; track(st, mesh([[cyl(3.6, 1.4, 5, 24), COL.red, M4(0, -3, 0)]], flat, false)); const vy = [0, 0, 0];
    const arm = track(st, new T.Group()), b = mesh(stripe(S.arm * 2, 0.24, 12, COL.ink, COL.gold)); b.position.y = 0.38; arm.add(b); track(st, mesh([[cyl(0.6, 0.85, 1.5), COL.gold, M4(0, 0.75, 0)], [cyl(0.95, 0.7, 0.9, 20), COL.cream, M4(0, 1.95, 0)], ...[0, 1, 2, 3, 4, 5, 6].map(i => [cyl(0.28, 0.28, 0.08, 12), COL.gold, M4(Math.cos(i * 2.4) * 0.45, 2.45 + i * 0.05, Math.sin(i * 2.4) * 0.45, 1, 1, 1, 0.3 * (i % 3 - 1))])]));
    return (k, dt, t, f) => { arm.rotation.y = -lerp(S.pa, S.a, k); [1, 2].forEach(i => { const o = [0, 5.3, 6.6][i]; if (S.R < o - 0.05) { vy[i] -= 20 * dt; rs[i].position.y += vy[i] * dt; rs[i].visible = rs[i].position.y > -50; } else rs[i].position.x = S.warn > 0 && S.R < o + 0.05 ? Math.sin(t * 50) * 0.07 : 0; });
      if (st.first && f.me) st.aim(f.x, f.y + 1.4, f.z, f.x, f.y + 0.9, f.z - 6, dt, 24); else st.aim(f.x * 0.25, st.tall ? 11.5 : 8, st.tall ? 13 : 10.5 + f.z * 0.2, f.x * 0.2, -0.3, st.tall ? 0 : 0.6, dt, 5); };
  },
};
G.RoundView = class {
  constructor(st, S, players) { this.st = st; this.S = S; st.clear(); for (const c of S.cs) st.toy(players[c.id]); this.up = VIEW[S.kind](st, S); st.mark(0); if (S.cs.length <= 9) S.cs.forEach(c => c.id && st.tag(c.id, players[c.id].name)); }
  update(k, dt, focus) {
    const S = this.S, st = this.st, t = S.t - (1 - k) / 60;
    for (const c of S.cs) { const o = st.toys[c.id]; o.set(c, k, dt, t); if (S.kind === 'bridge' && c.ground) o.g.rotation.z = -S.tilt * 0.7; o.g.visible = !(c.back > 0) && !(st.first && c.id === focus.id && !c.id) && !(c.safe > 0 && c.stun <= 0 && c.y >= 0 && Math.sin(t * 40) > 0.5); if (o.arrow) { o.arrow.position.y = Math.sin(t * 5) * 0.1; o.ring.visible = c.ground; } }
    const c = focus, me = c.id === 0; this.up(k, dt, t, { x: lerp(c.px, c.x, k), y: lerp(c.py, c.y, k), z: lerp(c.pz, c.z, k), me });
  }
};
}
