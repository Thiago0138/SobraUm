// Os bonecos de corda: modelo, cara, movimento e o que acontece quando se partem.
{
const T = THREE, X = G.gfx, F = X.fin, { at, cyl, sph, tor, lathe } = X, lerp = (a, b, k) => a + (b - a) * k;
// Só aparência: nada aqui muda a velocidade nem a força.
G.SKINS = [
  { id: 'lata', name: 'Lata', need: null, body: 0xc8281e, trim: 0xffc445, skin: 0xf2b98a, hat: 'cap', hc: 0x1f3f9e },
  { id: 'menta', name: 'Hortelã', need: null, body: 0x1d8f7a, trim: 0xf3e6cb, skin: 0x8f5532, hat: 'none', hc: 0x2a1710 },
  { id: 'funil', name: 'Funil', need: ['games', 3], body: 0x8d97a8, trim: 0xc8281e, skin: 0xc3ccd8, hat: 'cone', hc: 0xaab4c4, metal: 1 },
  { id: 'helice', name: 'Hélice', need: ['finals', 1], body: 0xf0a818, trim: 0x1f3f9e, skin: 0x6d3f25, hat: 'prop', hc: 0xc8281e },
  { id: 'chefe', name: 'Chefe', need: ['wins', 1], body: 0xf3ede2, trim: 0x15131a, skin: 0xf2b98a, hat: 'chef', hc: 0xffffff },
  { id: 'antena', name: 'Antena', need: ['wins', 5], body: 0x2b2646, trim: 0x3fd8bb, skin: 0x3fbfa8, hat: 'ant', hc: 0xff6a3d },
  { id: 'mago', name: 'Mago', need: ['wins', 15], body: 0x44279c, trim: 0xffc445, skin: 0x8f5532, hat: 'wiz', hc: 0x44279c },
  { id: 'rei', name: 'Rei da Corda', need: ['wins', 40], body: 0xffc445, trim: 0xc8281e, skin: 0xffd479, hat: 'crown', hc: 0xffc445, metal: 1 },
];
const BODY = [0xc8281e, 0x1d8f7a, 0xf0a818, 0xe0628a, 0x5b3bb8, 0xeee6d6, 0x2b2646, 0xe8661c, 0x5f9e2e, 0x2f86c4], SK = [0xf2b98a, 0xd08e58, 0x8f5532, 0x6d3f25], HATS = ['none', 'cap', 'cone', 'none', 'cap', 'ant', 'none', 'prop'];
G.botSkin = id => ({ body: BODY[id * 7 % 10], trim: BODY[(id * 3 + 4) % 10] === BODY[id * 7 % 10] ? 0x15131a : BODY[(id * 3 + 4) % 10], skin: SK[id * 5 % 4], hat: HATS[id * 3 % 8], hc: BODY[(id * 9 + 2) % 10] });

const hat = s => { const g = F.gloss, h = g(s.hc), t = g(s.trim), hair = [0x2a1710, 0.9, 0]; switch (s.hat) {
  case 'cap': return [[new T.SphereGeometry(0.412, 32, 12, 0, 6.3, 0, 1.25), h, at(0, 0.05, 0)], [cyl(0.3, 0.31, 0.045, 32), h, at(0, 0.17, -0.27, 1, 1, 1.1, 0.12)], [sph(0.05), t, at(0, 0.46, 0)], [tor(0.4, 0.022), t, at(0, 0.18, 0, 1, 1, 1, Math.PI / 2)]];
  case 'cone': return [[lathe([[0.42, 0], [0.36, 0.06], [0.1, 0.42], [0.06, 0.62], [0, 0.62]]), F.metal(s.hc, 0.35), at(0, 0.16, 0)], [tor(0.42, 0.03), t, at(0, 0.17, 0, 1, 1, 1, Math.PI / 2)]];
  case 'prop': return [[new T.SphereGeometry(0.412, 32, 12, 0, 6.3, 0, 1.2), h, at(0, 0.05, 0)], [cyl(0.022, 0.022, 0.2, 10), F.steel, at(0, 0.55, 0)], ...[0, 1, 2].map(i => [new T.SphereGeometry(0.16, 12, 8), F.gold, at(Math.cos(i * 2.09) * 0.17, 0.64, Math.sin(i * 2.09) * 0.17, 1, 0.12, 0.4, 0.2, -i * 2.09)])];
  case 'chef': return [[cyl(0.33, 0.31, 0.26, 32), [s.hc, 0.8, 0], at(0, 0.35, 0)], ...[0, 1, 2, 3, 4].map(i => [sph(0.19), [s.hc, 0.8, 0], at(Math.cos(i * 1.257) * 0.17, 0.56, Math.sin(i * 1.257) * 0.17)]), [sph(0.2), [s.hc, 0.8, 0], at(0, 0.66, 0)]];
  case 'ant': return [[tor(0.4, 0.035), F.steel, at(0, 0.02, 0, 1, 1, 1, 0, 0, 0)], [cyl(0.018, 0.018, 0.34, 10), F.steel, at(0, 0.54, 0)], [sph(0.085), F.glow(s.hc, 3), at(0, 0.75, 0)]];
  case 'wiz': return [[lathe([[0, 0.02], [0.62, 0.03], [0.62, 0], [0.4, 0.05], [0.3, 0.32], [0.16, 0.62], [0.02, 0.92], [0, 0.92]]), [s.hc, 0.8, 0], at(0, 0.16, 0, 1, 1, 1, 0.12)], [cyl(0.355, 0.385, 0.09, 32), F.gold, at(0, 0.27, 0.02, 1, 1, 1, 0.12)]];
  case 'crown': return [[new T.CylinderGeometry(0.37, 0.33, 0.2, 32, 1, true), F.gold, at(0, 0.33, 0)], [tor(0.335, 0.03), F.gold, at(0, 0.24, 0, 1, 1, 1, 1.571)], ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => { const x = Math.cos(i * 0.898 - 1.571) * 0.355, z = Math.sin(i * 0.898 - 1.571) * 0.355; return [[cyl(0, 0.085, 0.2, 4), F.gold, at(x, 0.5, z)], [sph(0.035), F.gloss(0xc8281e), at(x, 0.62, z)]]; })];
  default: return [[new T.SphereGeometry(0.405, 32, 12, 0, 6.3, 0, 1.12), hair, at(0, 0.05, 0.02)], [sph(0.1), hair, at(0, 0.44, -0.06, 1, 0.7, 1)]]; } };

const HEAD = 1.2;
const V = new T.Vector3(), Qn = new T.Quaternion();
G.Toy = class Toy {
  constructor(s) {
    this.look = s; const m = this.mat = X.toyMat(), b = s.metal ? F.metal(s.body, 0.32) : F.gloss(s.body), t = F.gloss(s.trim), k = s.metal ? F.metal(s.skin, 0.4) : [s.skin, 0.42, 0]; this.g = new T.Group(); this.i = new T.Group(); this.g.add(this.i);
    const M = (l, x = 0, y = 0, z = 0, p = this.i) => { const o = X.mesh(l, m, true, 1.4); o.position.set(x, y, z); p.add(o); return o; };
    this.body = M([[lathe([[0, -0.3], [0.33, -0.3], [0.37, -0.25], [0.375, -0.16], [0.33, 0], [0.3, 0.14], [0.27, 0.24], [0.18, 0.31], [0, 0.33]]), b], [tor(0.362, 0.04), t, at(0, -0.17, 0, 1, 1, 1, 1.571)], [X.box(0.15, 0.12, 0.05, 0.02), F.brass, at(0, -0.17, -0.38)], [sph(0.035, 12, 8), F.brass, at(0, 0.0, -0.33)], [sph(0.035, 12, 8), F.brass, at(0, 0.13, -0.3)], [tor(0.19, 0.045), t, at(0, 0.3, 0, 1, 1, 1, 1.571)], [cyl(0.09, 0.09, 0.06, 20), F.brass, at(0, 0.02, 0.33, 1, 1, 1, 1.571)], ...[-1, 1].map(q => [sph(0.105, 16, 12), F.brass, at(q * 0.3, 0.17, 0)])], 0, 0.66);
    this.head = new T.Group(); this.head.position.y = HEAD - 0.2; this.i.add(this.head); const hd = new T.Group(); hd.position.y = 0.24; this.head.add(hd); this.hd = hd;
    this.skull = M([[sph(0.395, 28, 18), k, at(0, 0, 0, 1, 0.94, 0.97)], [tor(0.394, 0.008, 4, 32), [0x5b3a28, 0.7, 0], at(0, 0, 0.02, 1, 0.94, 0.97)], [sph(0.062, 16, 12), F.gloss(0xd8412c), at(0, -0.055, -0.4)], ...[-1, 1].flatMap(q => [[sph(0.075, 14, 10), [0xe0644c, 0.7, 0], at(q * 0.23, -0.12, -0.285, 1, 0.8, 0.3, 0, q * -0.68)], [sph(0.07, 14, 10), F.brass, at(q * 0.39, -0.02, 0)]]), ...hat(s)], 0, 0, 0, hd);
    this.eyes = new T.Group(); hd.add(this.eyes); this.eyes.position.set(0, 0.075, -0.335); M([-1, 1].map(q => [sph(0.098, 16, 10), F.gloss(0xfff9ee), at(q * 0.135, 0, 0.015, 0.95, 1.15, 0.55, 0, q * -0.32)]), 0, 0, 0, this.eyes); this.pup = M([-1, 1].flatMap(q => [[sph(0.052, 12, 8), F.gloss(0x0d0b12), at(q * 0.13, 0, -0.036, 1, 1.15, 0.5)], [sph(0.016, 8, 6), F.glow(0xffffff, 1.5), at(q * 0.13 + 0.02, 0.024, -0.062)]]), 0, 0, 0, this.eyes);
    this.brow = M([-1, 1].map(q => [X.box(0.15, 0.034, 0.04, 0.016), [0x2a1710, 0.8, 0], at(q * 0.135, 0, 0, 1, 1, 1, 0, q * -0.3, q * -0.12)]), 0, 0.215, -0.355, hd); this.mouth = M([[new T.TorusGeometry(0.1, 0.019, 6, 14, Math.PI), [0x3a1512, 0.8, 0], at(0, 0.04, 0, 1, 1, 0.8, -0.35, 0, Math.PI)]], 0, -0.185, -0.335, hd); this.oh = M([[sph(0.07, 16, 12), [0x2a0d0c, 0.9, 0], at(0, 0, 0, 0.9, 1.1, 0.35)]], 0, -0.215, -0.325, hd); this.mouth.scale.set(1, 0.7, 1); [this.brow, this.mouth, this.oh, this.pup].forEach(o => o.castShadow = false);
    this.key = M([[cyl(0.036, 0.036, 0.24, 14), F.brass, at(0, 0, 0.1, 1, 1, 1, 1.571)], ...[-1, 1].map(q => [tor(0.115, 0.036, 8, 18), F.brass, at(q * 0.135, 0, 0.25, 1, 0.85, 1)]), [sph(0.06, 14, 10), F.brass, at(0, 0, 0.25)]], 0, 0.69, 0.33);
    const leg = x => M([[cyl(0.085, 0.095, 0.24, 18), t, at(0, -0.1, 0)], [sph(0.15, 16, 10), F.gloss(0x241c22), at(0, -0.27, -0.055, 0.95, 0.72, 1.4)], [cyl(0.13, 0.14, 0.05, 20), [0x0f0c10, 0.9, 0], at(0, -0.345, -0.05, 1, 1, 1.45)], [tor(0.105, 0.022, 8, 20), F.brass, at(0, -0.19, 0, 1, 1, 1, 1.571)]], x, 0.4), arm = x => M([[cyl(0.062, 0.075, 0.28, 18), b, at(0, -0.15, 0)], [tor(0.082, 0.026, 8, 20), t, at(0, -0.28, 0, 1, 1, 1, 1.571)], [sph(0.112, 14, 10), F.gloss(0xf7ecd8), at(0, -0.37, 0)], [sph(0.05, 12, 8), F.gloss(0xf7ecd8), at(Math.sign(x) * -0.05, -0.36, -0.09)]], x, 0.83);
    this.L = leg(-0.16); this.R = leg(0.16); this.A = arm(-0.36); this.B = arm(0.36); this.ph = Math.random() * 6; this.sq = 1; this.vs = 0; this.lx = this.lz = 0; this.bl = Math.random() * 3; this.tx = 0; this.tz = 0; this.o = {};
    const bl = this.blob = new T.Mesh(new T.CircleGeometry(0.5, 20), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.4, depthWrite: false })); bl.rotation.x = -1.571; bl.position.y = 0.02; bl.visible = false; this.g.add(bl);
  }
  // c: corpo da simulação; k: fração entre dois passos, para ficar liso a qualquer taxa de imagens
  set(c, k, dt, t, fear = 0) {
    if (this.broken) return; this.g.position.set(lerp(c.px, c.x, k), lerp(c.py, c.y, k), lerp(c.pz, c.z, k)); const df = G.mod(c.face - c.pf + Math.PI, 2 * Math.PI) - Math.PI; this.g.rotation.y = -(c.pf + df * k);
    const o = this.o; if (dt > 0) { const f = c.face, ax = (c.vx - (this.pvx || 0)) / Math.max(dt, 0.008), az = (c.vz - (this.pvz || 0)) / Math.max(dt, 0.008); this.pvx = c.vx; this.pvz = c.vz; const fw = ax * Math.sin(f) - az * Math.cos(f), sd = ax * Math.cos(f) + az * Math.sin(f); this.tx = lerp(this.tx, G.clamp(-fw * 0.012, -0.32, 0.32), 1 - Math.exp(-dt * 9)); this.tz = lerp(this.tz, G.clamp(-sd * 0.012, -0.3, 0.3), 1 - Math.exp(-dt * 9)); }
    o.v = Math.hypot(c.vx, c.vz); o.air = !c.ground; o.vy = c.vy; o.stun = c.stun; o.push = c.push; o.land = c.land; o.happy = c.happy; o.dead = c.dead; o.dash = c.dash; o.fear = fear; o.w = c.w; this.pose(o, dt, t);
  }
  pose(o, dt, t) {
    if (this.broken) return; const i = this.i, run = Math.min(1, o.v / 6), fear = o.fear || 0, E = 1 - Math.exp(-dt * 16); this.ph += dt * (o.v * 2.15); const s = Math.sin(this.ph), c2 = Math.cos(this.ph);
    if (o.dead) { this.die = Math.min(1, (this.die || 0) + dt * 1.6); const d = this.die, k = d * d * (3 - 2 * d); i.rotation.set(0.42 * k, 0, 0.06 * k); i.position.y = -0.05 * k; this.head.rotation.x = -0.55 * k; this.A.rotation.set(-0.5 * k, 0, -0.05); this.B.rotation.set(-0.5 * k, 0, 0.05); this.L.rotation.x = this.R.rotation.x = -0.42 * k; this.eyes.scale.y = 1 - 0.85 * k; this.brow.position.y = 0.215 - 0.05 * k; this.mat.uDim.value = 1 - 0.72 * k; this.mouth.visible = true; this.mouth.scale.set(0.8, 0.12, 1); this.oh.visible = false; return; }
    const br = Math.sin(t * 2.4 + this.bl * 9), shiver = fear * (0.5 + 0.5 * Math.sin(t * 47 + this.bl * 7)) * 0.045; let al = s * 1.05 * run, ar = -al, za = 0.16 + run * 0.12, bx = -0.2 * run, by = Math.abs(c2) * 0.085 * run + br * 0.006, rz = s * 0.075 * run, ry = s * 0.12 * run, lx = -s * 1.15 * run, rx = -lx, hx = 0;
    if (fear > 0.4 && run < 0.4) { al = ar = 2.1; za = -0.35; bx = 0.08; hx = 0.1; }
    if (o.air) { lx = 0.7; rx = -0.8; za = 1.7 + Math.sin(t * 22) * 0.35; al = ar = -0.2; bx = G.clamp((o.vy || 0) * 0.03, -0.3, 0.3); }
    if (o.dash > 0) { bx = -0.75; al = ar = -1.1; za = 0.35; lx = 1; rx = 0.5; }
    if (o.happy) { const j = Math.abs(Math.sin(t * 6.5 + this.bl)); by = j * 0.5; za = 2.65 + Math.sin(t * 15) * 0.22; al = ar = 0; ry = Math.sin(t * 3 + this.bl) * 0.5; lx = j * 0.5; rx = -j * 0.4; }
    if (o.push > 0) { const q = Math.sin(Math.min(1, (0.28 - o.push) / 0.14) * 1.571); al = ar = 1.62 * q; za = -0.04; bx = -0.42 * q; }
    if (o.stun > 0) { rz = Math.sin(t * 24) * 0.42; bx = 0.45; za = 1.9; al = Math.sin(t * 19) * 0.8; ar = -al; hx = 0.35; }
    this.A.rotation.x = lerp(this.A.rotation.x, al, E); this.B.rotation.x = lerp(this.B.rotation.x, ar, E); this.A.rotation.z = lerp(this.A.rotation.z, -za, E); this.B.rotation.z = lerp(this.B.rotation.z, za, E); this.L.rotation.x = lerp(this.L.rotation.x, lx, E); this.R.rotation.x = lerp(this.R.rotation.x, rx, E);
    i.rotation.x = lerp(i.rotation.x, bx + (this.tx || 0), E); i.rotation.z = lerp(i.rotation.z, rz + (this.tz || 0), E); i.rotation.y = lerp(i.rotation.y, ry, E); i.position.set(shiver * Math.sin(t * 61), by, 0);
    // esticar e achatar com mola
    const goal = o.land > 0 ? 0.76 : o.air ? 1.1 : o.dash > 0 ? 0.9 : 1; this.vs += (goal - this.sq) * dt * 420; this.vs *= Math.exp(-dt * 15); this.sq = G.clamp(this.sq + this.vs * dt, 0.6, 1.35); const w = 1 / Math.sqrt(this.sq); i.scale.set(w, this.sq, w);
    this.head.rotation.x = lerp(this.head.rotation.x, hx - bx * 0.65 + br * 0.02, E * 0.6); this.head.rotation.z = lerp(this.head.rotation.z, -rz * 1.3 - (this.tz || 0) * 0.6, E * 0.5); this.head.rotation.y = lerp(this.head.rotation.y, (o.turn || 0) + (run < 0.2 ? Math.sin(t * (0.7 + fear * 3) + this.bl * 5) * (0.25 + fear * 0.3) : -ry), E * 0.35);
    this.bl -= dt; if (this.bl < -0.13) this.bl = 1.2 + Math.random() * 3.2 * (1 - fear * 0.6); const open = this.bl < 0 ? 0.08 : o.stun > 0 ? 0.3 : 1 + fear * 0.35; this.eyes.scale.set(1 + fear * 0.12, lerp(this.eyes.scale.y, open, 1 - Math.exp(-dt * 40)), 1); this.pup.scale.set(1 - fear * 0.1, 1 - fear * 0.25, 1 + fear * 0.25); this.pup.position.x = Math.sin(t * 1.3 + this.bl) * 0.012;
    this.brow.position.y = 0.215 + fear * 0.06 + (o.happy ? 0.05 : 0); this.brow.rotation.x = 0; const scared = fear > 0.45 || o.air || o.stun > 0; this.oh.visible = !!(scared || o.happy); this.mouth.visible = !this.oh.visible; this.oh.scale.setScalar(o.happy ? 1.25 : 0.7 + fear * 0.5);
    const w01 = o.w == null ? 1 : o.w; this.key.rotation.z += dt * (1.2 + o.v * 1.2) * (0.15 + w01 * 0.85); this.mat.uDim.value = lerp(this.mat.uDim.value, o.dim ?? 1, E);
  }
  squash() { this.flat = true; this.i.scale.set(1.7, 0.06, 1.7); this.i.position.set(0, 0.02, 0); this.i.rotation.set(0, 0, 0); this.eyes.scale.set(1.2, 1.2, 1); this.broken = true; }
  // parte-se em peças que saltam e rolam pelo chão
  shatter(scene, v = 7, up = 7) {
    if (this.broken) return []; this.broken = true; this.g.updateMatrixWorld(true); const P = [];
    const c = this.g.position; for (const [o, r] of [[this.head, 0.34], [this.body, 0.32], [this.key, 0.12], [this.L, 0.15], [this.R, 0.15], [this.A, 0.12], [this.B, 0.12]]) { scene.attach(o); if (o === this.head) o.children[0].position.y = 0; const a = Math.random() * 6.28, k = v * (0.4 + Math.random()); P.push({ o, r, v: new T.Vector3((o.position.x - c.x) * 6 + Math.cos(a) * k, up * (0.6 + Math.random() * 0.7), (o.position.z - c.z) * 6 + Math.sin(a) * k), w: new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(24) }); }
    for (let i = 0; i < 3; i++) { const o = X.mesh([[tor(0.09, 0.02, 6, 16), F.steel], [tor(0.09, 0.02, 6, 16), F.steel, at(0, 0, 0.05)], [tor(0.09, 0.02, 6, 16), F.steel, at(0, 0, 0.1)]]); if (i) { o.geometry.dispose(); o.geometry = X.gear(0.13 + i * 0.03, 9, 0.04); const n = o.geometry.attributes.position.count; const f = F.brass, col = new T.Color(f[0]), ca = new Float32Array(n * 3), mr = new Float32Array(n * 3); for (let j = 0; j < n; j++) { ca.set([col.r, col.g, col.b], j * 3); mr.set([f[1], f[2], 0], j * 3); } o.geometry.setAttribute('color', new T.BufferAttribute(ca, 3)); o.geometry.setAttribute('mr', new T.BufferAttribute(mr, 3)); } o.position.copy(c).y += 0.7; scene.add(o); const a = Math.random() * 6.28; P.push({ o, r: 0.08, v: new T.Vector3(Math.cos(a) * v, up * 1.2, Math.sin(a) * v), w: new T.Vector3(9, 14, 5) }); }
    this.g.visible = false; return P;
  }
};
G.stepParts = (P, dt, floor) => { for (const p of P) { if (p.rest) continue; const o = p.o; p.v.y -= 24 * dt; o.position.addScaledVector(p.v, dt); const w = p.w.length(); if (w > 0.01) { Qn.setFromAxisAngle(V.copy(p.w).divideScalar(w), w * dt); o.quaternion.premultiply(Qn); } const y = floor(o.position.x, o.position.z) + p.r; if (o.position.y < y && o.position.y > y - 1.5) { o.position.y = y; if (Math.abs(p.v.y) > 2) { p.v.y *= -0.45; p.hit = Math.abs(p.v.y); } else p.v.y = 0; p.v.x *= 0.72; p.v.z *= 0.72; p.w.set(p.v.z / p.r, p.w.y * 0.5, -p.v.x / p.r); if (p.v.lengthSq() < 0.02) p.rest = true; } else if (o.position.y < -40) { o.visible = false; p.rest = true; } } };
}
