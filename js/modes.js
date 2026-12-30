// Mais sete provas. Mesmas regras das de rounds.js: step(dt, inputs) e, no fim, ranking (do melhor para o pior).
{
const { clamp, gauss, mod, keep, move, separate, knock, PHYS } = G, { NONE, TAU, rankBy, angle, shove, ringStart, meFirst } = G.kit;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), dirTo = (c, o) => Math.atan2(o.x - c.x, c.z - o.z);
// Base das provas em que se vai saindo até sobrarem q
class Elim {
  constructor(kind, ps, q, r) { this.kind = kind; this.q = q; this.r = r; this.t = 0; this.done = false; this.fell = []; this.ps = ps; }
  get live() { return this.cs.filter(c => !c.out); }
  // how: 'off' caiu, 'boom' foi pelos ares
  kill(c, how) { if (c.out || this.done) return false; c.out = c[how] = true; c.time = this.t; this.fell.push(c.id); if (this.cs.length - this.fell.length <= this.q) this.finish(); return true; }
  finish() { this.done = true; const l = this.live; l.forEach(c => c.happy = true); this.ranking = rankBy(l, c => this.score ? this.score(c) : 0).concat(this.fell.slice().reverse()); }
  sink(c, dt) { keep(c); if (c.off && c.y > -40) { c.vy -= 26 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.ground = false; } }
  inp(c, dt, inputs) { return this.done ? NONE : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE; }
}
const wall = (c, R) => { const d = Math.hypot(c.x, c.z); if (d > R) { c.x *= R / d; c.z *= R / d; } };
const post = (c, p) => { const dx = c.x - p.x, dz = c.z - p.z, q = Math.hypot(dx, dz), m = p.r + PHYS.r; if (q < m) { c.x = p.x + dx / (q || 1) * m; c.z = p.z + dz / (q || 1) * m; } };

// 6. Os ponteiros -------------------------------------------------------------
// Um relógio deitado. Salta-se por cima dos ponteiros, que aceleram e mudam de sentido, e as horas vão caindo.
class Hands extends Elim {
  constructor(ps, q, r) {
    super('hands', ps, q, r); this.R = 9.2; this.in = 3.3; this.cs = ringStart(meFirst(ps, r), 6.2); for (const c of this.cs) c.ai = { th: r() * 0.4, a: Math.atan2(c.z, c.x), d: 5.5 + r() * 1.5 };
    const s = r() < 0.5 ? 1 : -1; this.hands = [{ L: 8.9, a: -Math.PI / 2 + 0.26, w: 0, dir: s, base: 1.25, at: 0, big: true }, { L: 8.2, a: 1.2, w: 0, dir: -s, base: 0.85, at: 11 }]; for (const h of this.hands) h.pa = h.a;
    this.sec = Array(12).fill(0); this.nextSec = 12; this.nextTurn = 9 + r() * 4; this.turn = 0;
    this.floor = (x, z) => { const d = Math.hypot(x, z); if (d > this.R) return -999; return d < this.in || this.done || this.sec[this.hour(x, z)] >= 0 ? 0 : -999; };
  }
  hour(x, z) { return Math.floor(mod(Math.atan2(z, x), TAU) / TAU * 12); }
  speed(h) { return h.base * (1 + this.t * 0.017 + Math.max(0, this.t - 55) * 0.03); }
  // tempo até o ponteiro chegar
  tti(h, c) { if (Math.abs(h.w) < 0.1) return 9; const f = Math.atan2(c.z, c.x); return (h.w > 0 ? mod(f - h.a, TAU) : mod(h.a - f, TAU)) / Math.abs(h.w); }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r; a.th -= dt; let hit = false;
    if (a.th <= 0) { a.th = 0.7 + r() * 1.4; a.a = Math.atan2(c.z, c.x) + gauss(r) * 0.35; a.d = 4.2 + r() * 2.8; for (let i = 0; i < 14 && this.sec[Math.floor(mod(a.a, TAU) / TAU * 12)] !== 0; i++) a.a += (i % 2 ? 1 : -1) * i * 0.27; }
    const here = this.sec[this.hour(c.x, c.z)]; if (here !== 0 && a.w !== this.t && r() < dt * (3 + 9 * s)) a.th = Math.min(a.th, 0.02);
    for (const h of this.hands) if (this.t >= h.at) { const t = this.tti(h, c); if (t > 0.6) a['arm' + h.L] = 0.33 + gauss(r) * (0.025 + 0.13 * e); if (t < (a['arm' + h.L] ?? 0.33) && t > 0.02) hit = true; }
    const gx = Math.cos(a.a) * a.d - c.x, gz = Math.sin(a.a) * a.d - c.z, m = Math.hypot(gx, gz); if (m > 1.2 && c.ground) { const nx = c.x + gx / m * 1.1, nz = c.z + gz / m * 1.1; if (this.floor(nx, nz) < -99) hit = hit || r() < 0.3 + 0.6 * s; }
    const k = m > 0.5 ? Math.min(1, m * 0.8) / m : 0; return { mx: gx * k, mz: gz * k, hit: hit && c.ground };
  }
  step(dt, inputs) {
    this.t += dt; const r = this.r, T0 = this.t; for (const h of this.hands) h.pa = h.a;
    if (!this.done) {
      if (this.turn > 0) { this.turn -= dt; if (this.turn <= 0) { for (const h of this.hands) h.dir *= -1; this.nextTurn = T0 + 6 + r() * 6; this.turned = true; } } else if (T0 > this.nextTurn) { this.turn = 0.9; this.warnTurn = true; }
      for (const h of this.hands) { const want = T0 < h.at || T0 < 1 ? 0 : h.dir * this.speed(h) * (this.turn > 0 ? Math.max(0.12, this.turn / 0.9) : 1); h.w += clamp(want - h.w, -5 * dt, 5 * dt); h.a += h.w * dt; }
      if (T0 > this.nextSec) { const ok = this.sec.map((v, i) => i).filter(i => this.sec[i] === 0 && (this.sec[(i + 1) % 12] === 0 || this.sec[(i + 11) % 12] === 0)); if (this.sec.filter(v => v).length < 7 && ok.length) { this.sec[ok[Math.floor(r() * ok.length)]] = 1.5; this.crack = true; } this.nextSec = T0 + Math.max(3, 6.5 - T0 * 0.05); }
      this.sec.forEach((v, i) => { if (v > 0) { this.sec[i] = v - dt; if (this.sec[i] <= 0) { this.sec[i] = -1; this.dropped = i; } } });
    } else for (const h of this.hands) { h.w *= Math.exp(-dt * 3); h.a += h.w * dt; }
    for (const c of this.cs) {
      if (c.out) { this.sink(c, dt); continue; } keep(c); move(c, this.inp(c, dt, inputs), dt, this.floor); post(c, { x: 0, z: 0, r: 0.95 }); if (this.done) continue;
      const d = Math.hypot(c.x, c.z); for (const h of this.hands) if (T0 > h.at + 0.8 && Math.abs(h.w) > 0.2 && c.y < 0.62 && c.y > -0.6 && d < h.L + 0.3) { const x = c.x * Math.cos(h.a) + c.z * Math.sin(h.a), off = Math.abs(-c.x * Math.sin(h.a) + c.z * Math.cos(h.a)); if (x > 0 && off < 0.5) { const s = Math.sign(h.w), nx = c.x / d, nz = c.z / d; knock(c, -nz * s * 8 + nx * 5, 5, nx * s * 8 + nz * 5, 0.55); } }
      if (c.y < -1.6) this.kill(c, 'off');
    }
    separate(this.live); if (!this.done && this.t > 130) this.finish();
  }
}

// 7. Fora da linha --------------------------------------------------------------
// Cruzamento de linhas: acendem-se as que vão ter comboio e só sobra um quadrado, ou poucos, onde se pode estar.
const LN = 5, LW = 3.2, LH = LN * LW / 2;
class Trains extends Elim {
  constructor(ps, q, r) { super('trains', ps, q, r); this.H = LH; this.n = -1; this.waves = []; this.next = 1.6; this.cs = ringStart(meFirst(ps, r), 5.6); for (const c of this.cs) c.ai = { th: 0, gx: 0, gz: 0, wv: -1 }; this.floor = () => 0; }
  lane(i) { return (i - (LN - 1) / 2) * LW; }
  wave() {
    const r = this.r, n = ++this.n, warn = Math.max(0.8, 2.2 - n * 0.1), tot = Math.min(8, 2 + Math.floor(n * 0.5)), pick = (k) => G.shuffle([0, 1, 2, 3, 4], r).slice(0, k); let a = clamp(Math.round(tot / 2 + (r() - 0.5) * 2.4), Math.max(0, tot - 4), Math.min(4, tot));
    const L = [...pick(a).map(i => ({ ax: 0, i })), ...pick(tot - a).map(i => ({ ax: 1, i }))].map(l => ({ ...l, dir: r() < 0.5 ? 1 : -1, lag: r() * 0.12, col: Math.floor(r() * 4) }));
    this.waves.push({ n, L, warn, t: 0 }); this.fresh = true; this.next = warn + 1.25 - Math.min(0.55, n * 0.04);
  }
  // cabeça do comboio ao longo da linha (null: ainda não vem ou já passou)
  head(w, l, t = w.t) { const s = (t - w.warn - l.lag) * 44 - LH - 4; return s < -LH - 3.9 || s > LH + 24 ? null : s; }
  bad(w, x, z, pad = 0) { return w.L.some(l => Math.abs((l.ax ? x : z) - this.lane(l.i)) < LW / 2 + pad); }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r, w = this.waves[this.waves.length - 1]; a.th -= dt; let hit = false;
    if (w && a.wv !== w.n) { a.wv = w.n; a.react = 0.14 + 0.42 * e + Math.abs(gauss(r)) * 0.14 * (0.3 + e); a.go = false; }
    if (w && w.t < w.warn + 1) {
      if (w.t < a.react) return a.last || NONE;
      if (!a.go) { a.go = true; let bd = 1e9; const miss = r() < 0.05 * e; for (let i = 0; i < LN; i++) for (let j = 0; j < LN; j++) { const x = this.lane(i), z = this.lane(j); if (this.bad(w, x, z) && !miss) continue; const n = this.cs.filter(o => o !== c && !o.out && Math.abs(o.x - x) < 1.5 && Math.abs(o.z - z) < 1.5).length, d = Math.hypot(x - c.x, z - c.z) + n * 0.25 * s + r() * 1.6 * e; if (d < bd) { bd = d; a.gx = x + clamp(gauss(r) * 0.4, -0.8, 0.8); a.gz = z + clamp(gauss(r) * 0.4, -0.8, 0.8); } } }
      const calm = w.t > a.react + 0.25; if (calm && c.cd <= 0 && s > 0.3) for (const o of this.cs) if (o !== c && !o.out && dist(o, c) < 1.5 && Math.abs(angle(dirTo(c, o) - c.face)) < 0.7 && r() < 0.007 * s) hit = true;
    } else if (a.th <= 0) { a.th = 0.8 + r(); a.gx = gauss(r) * 2.4; a.gz = gauss(r) * 2.4; }
    return a.last = { mx: clamp((a.gx - c.x) * 1.9, -1, 1), mz: clamp((a.gz - c.z) * 1.9, -1, 1), hit };
  }
  step(dt, inputs) {
    this.t += dt; if (!this.done) { this.next -= dt; if (this.next <= 0) this.wave(); } for (const w of this.waves) { w.pt = w.t; w.t += dt; if (w.t >= w.warn && !w.gone) w.gone = this.horn = true; } this.waves = this.waves.filter(w => w.t < w.warn + 1.1);
    for (const c of this.cs) {
      if (c.out) { keep(c); continue; } keep(c); const inp = this.inp(c, dt, inputs); move(c, inp, dt, this.floor, 0, 0, false); if (!this.done && inp.hit && c.cd <= 0 && c.stun <= 0) shove(c, this.cs, 7.5); c.x = clamp(c.x, -LH, LH); c.z = clamp(c.z, -LH, LH);
      for (const w of this.waves) for (const l of w.L) { const h = this.head(w, l); if (h == null) continue; const u = (l.ax ? c.z : c.x) * l.dir, v = (l.ax ? c.x : c.z) - this.lane(l.i); if (Math.abs(v) < 1.42 && u < h + 0.3 && u > h - 17) { if (this.done) { c.vy = Math.max(c.vy, 7); c.ground = false; if (l.ax) c.x += Math.sign(v || 1) * 0.25; else c.z += Math.sign(v || 1) * 0.25; } else { const k = 15 * l.dir; c.vx = l.ax ? v * 4 : k; c.vz = l.ax ? k : v * 4; if (this.kill(c, 'ko')) this.smash = { x: c.x, z: c.z }; } break; } }
    }
    separate(this.live); if (!this.done && this.t > 120) this.finish();
  }
}

// 8. O prato -------------------------------------------------------------------
// Um prato em cima de um bico: inclina para onde houver mais peso. Bolas de ferro pioram tudo.
class Plate extends Elim {
  constructor(ps, q, r) { super('plate', ps, q, r); this.R = 8.8; this.tx = this.tz = this.ptx = this.ptz = 0; this.vx = this.vz = 0; this.balls = []; this.next = 4; this.cs = ringStart(meFirst(ps, r), 5); for (const c of this.cs) c.ai = { th: 0, ox: 0, oz: 0 }; this.w = r() * TAU; this.floor = (x, z) => Math.hypot(x, z) <= this.R ? -(this.tx * x + this.tz * z) : -999; }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r; a.th -= dt; if (a.th <= 0) { a.th = 0.12 + 0.3 * e + r() * 0.1; a.ox = gauss(r) * (0.5 + 1.8 * e); a.oz = gauss(r) * (0.5 + 1.8 * e); a.tx = this.tx; a.tz = this.tz; a.lazy = r() < 0.12 * e; }
    let gx = -(a.tx || 0) * (12 + 8 * s) + a.ox * 0.7, gz = -(a.tz || 0) * (12 + 8 * s) + a.oz * 0.7, hit = false; const g = Math.hypot(gx, gz), M = 4.6; if (g > M) { gx *= M / g; gz *= M / g; }
    for (const b of this.balls) { const d = dist(b, c); if (b.y < 5 && d < 3.4) { const k = (3.4 - d) * 2.2 * (0.3 + s); gx += (c.x - b.x) / (d || 1) * k; gz += (c.z - b.z) / (d || 1) * k; } }
    if (c.cd <= 0) for (const o of this.cs) if (o !== c && !o.out && dist(o, c) < 1.55 && Math.abs(angle(dirTo(c, o) - c.face)) < 0.7) { const out = (o.x * Math.sin(c.face) - o.z * Math.cos(c.face)) / this.R; if (out > 0.1 && r() < 0.05 + 0.12 * s) hit = true; }
    if (a.lazy && Math.hypot(c.x, c.z) < 5) return { mx: 0, mz: 0, hit }; return { mx: clamp((gx - c.x) * 0.9, -1, 1), mz: clamp((gz - c.z) * 0.9, -1, 1), hit };
  }
  step(dt, inputs) {
    this.t += dt; this.sl = 15 + Math.min(9, this.t * 0.16); this.ptx = this.tx; this.ptz = this.tz; const l = this.live, r = this.r, K = this.done ? 0 : 0.75 + this.t * 0.035 + Math.max(0, this.t - 35) * 0.06; let X = 0, Z = 0, W = 0;
    for (const c of l) { X += c.x; Z += c.z; W++; } for (const b of this.balls) if (b.on) { X += b.x * 1.6; Z += b.z * 1.6; W += 1; } W = Math.max(W, 2.5); this.w += dt * 0.5; const wob = Math.min(0.2, 0.03 + this.t * 0.004) * (this.done ? 0 : 1);
    let gx = X / W / this.R * K + Math.cos(this.w) * wob, gz = Z / W / this.R * K + Math.sin(this.w * 1.3) * wob; const g = Math.hypot(gx, gz), M = 0.4; if (g > M) { gx *= M / g; gz *= M / g; }
    this.vx += ((gx - this.tx) * 9 - this.vx * 4.2) * dt; this.vz += ((gz - this.tz) * 9 - this.vz * 4.2) * dt; this.tx += this.vx * dt; this.tz += this.vz * dt;
    if (!this.done && this.t > this.next && this.balls.length < 3) { const a = r() * TAU, d = r() * 4.5; this.balls.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: 16, vx: 0, vy: 0, vz: 0, r: 0.85, on: false, id: this.bn = (this.bn || 0) + 1 }); this.next = this.t + Math.max(2.6, 6.5 - this.t * 0.08); this.fresh = true; }
    for (const b of this.balls) { keep(b); const f = this.floor(b.x, b.z); if (!b.on && !b.off) { b.vy -= 16 * dt; b.y += b.vy * dt; if (b.y <= f + b.r) { b.y = f + b.r; b.on = true; b.hit = true; const d = Math.hypot(b.x, b.z); this.vx += b.x / 9 * 0.5; this.vz += b.z / 9 * 0.5; for (const c of l) { const q = dist(b, c); if (q < 1.7) knock(c, (c.x - b.x) / (q || 1) * 8, 5, (c.z - b.z) / (q || 1) * 8, 0.5); } } continue; }
      if (b.on) { b.vx += (this.tx * 13 - b.vx * 0.25) * dt; b.vz += (this.tz * 13 - b.vz * 0.25) * dt; b.x += b.vx * dt; b.z += b.vz * dt; if (f < -99) { b.on = false; b.off = true; b.vy = 0; } else b.y = f + b.r; for (const c of l) { const q = dist(b, c), v = Math.hypot(b.vx, b.vz); if (q < b.r + PHYS.r && Math.abs(c.y - f) < 1.3) { if (v > 1.4) knock(c, b.vx * 1.1 + (c.x - b.x) / (q || 1) * 5, 3.5, b.vz * 1.1 + (c.z - b.z) / (q || 1) * 5, 0.4); else { c.x = b.x + (c.x - b.x) / (q || 1) * (b.r + PHYS.r); c.z = b.z + (c.z - b.z) / (q || 1) * (b.r + PHYS.r); } } } }
      else { b.vy -= 24 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } }
    this.balls = this.balls.filter(b => b.y > -30);
    for (const c of this.cs) { if (c.out) { this.sink(c, dt); continue; } keep(c); const inp = this.inp(c, dt, inputs); move(c, inp, dt, this.floor, this.done ? 0 : this.tx * this.sl, this.done ? 0 : this.tz * this.sl, false); if (!this.done && inp.hit && c.cd <= 0 && c.stun <= 0) shove(c, this.cs, 7, 1.1); if (this.done) wall(c, this.R - 0.3); if (c.y < -4.2 - (Math.hypot(c.x, c.z) < this.R ? 9 : 0)) this.kill(c, 'off'); }
    separate(this.live); if (!this.done && this.t > 130) this.finish();
  }
}

// 9. Choque frontal -----------------------------------------------------------
// Carrinhos de choque numa pista sem paredes que encolhe. Quem cai, sai.
class Bump extends Elim {
  constructor(ps, q, r) { super('bump', ps, q, r); this.R0 = this.R = Math.round(8.6 + Math.min(4.6, ps.length * 0.4)); this.warn = 0; this.every = 34 / (this.R0 - 3); this.next = 5; this.cs = ringStart(meFirst(ps, r), this.R * 0.68); for (const c of this.cs) { c.ai = { th: r() * 0.3, go: r() * 0.3 + 0.4 * (1 - c.p.skill), gx: 0, gz: 0 }; c.hits = 0; } this.floor = (x, z) => Math.hypot(x, z) <= this.R ? 0 : -999; }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r; if (this.t < a.go) return NONE; a.th -= dt; if (a.th > 0) return { mx: a.gx, mz: a.gz };
    a.th = 0.07 + 0.2 * e; const px = c.x + c.vx * (0.25 + 0.4 * s), pz = c.z + c.vz * (0.25 + 0.4 * s), pd = Math.hypot(px, pz), lim = this.R - (this.warn > 0 && this.warn < 0.6 + s ? 1 : 0) - 1.7 - 0.8 * s - gauss(r) * e * 0.9; let gx, gz, hit = false;
    let b = null, bd = 1e9; for (const o of this.cs) if (o !== c && !o.out) { const d = dist(o, c), rim = Math.hypot(o.x, o.z) / this.R, me = Math.hypot(c.x, c.z) / this.R, v = d - (rim - me) * 5 * s - (o.id === a.aim ? 1 : 0); if (v < bd) { bd = v; b = o; } }
    if (pd > lim) { gx = -c.x; gz = -c.z; const d = Math.hypot(c.x, c.z); hit = c.cd <= 0 && d > this.R - 1.3 && Math.cos(dirTo(c, { x: 0, z: 0 }) - c.face) > 0.8 && r() < 0.5 * s; }
    else if (b) { a.aim = b.id; const d = dist(b, c), k = clamp(d / 12, 0, 0.5) * s; gx = b.x + b.vx * k - c.x + gauss(r) * e * 1.6; gz = b.z + b.vz * k - c.z + gauss(r) * e * 1.6; const out = (gx * b.x + gz * b.z) / ((Math.hypot(gx, gz) || 1) * (Math.hypot(b.x, b.z) || 1)); hit = c.cd <= 0 && d < 5 && Math.abs(angle(Math.atan2(gx, -gz) - c.face)) < 0.3 && out > -0.2 && Math.hypot(c.x, c.z) < this.R - 2 && r() < 0.25 + 0.4 * s; if (out < -0.5 && s > 0.4) { gx += -b.z * 0.4; gz += b.x * 0.4; } } else { gx = -c.x; gz = -c.z; }
    const m = Math.hypot(gx, gz) || 1; a.gx = gx / m; a.gz = gz / m; return { mx: a.gx, mz: a.gz, hit };
  }
  step(dt, inputs) {
    this.t += dt; if (!this.done && this.R > 3) { if (this.warn > 0) { this.warn -= dt; if (this.warn <= 0) { this.R--; this.fell0 = true; this.next = this.t + this.every - 1.6; } } else if (this.t > this.next) { this.warn = 1.6; this.fresh = true; } } const l = this.live;
    for (const c of this.cs) {
      if (c.out) { this.sink(c, dt); continue; } keep(c); const i = this.inp(c, dt, inputs); let mx = i.mx || 0, mz = i.mz || 0; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; } c.cd = Math.max(0, c.cd - dt); c.stun = 0; c.shk = Math.max(0, (c.shk || 0) - dt); c.dash = 0; c.jet = Math.max(0, (c.jet || 0) - dt);
      if (m > 0.15) { const e = angle(Math.atan2(mx, -mz) - c.face); c.face += e * Math.min(1, dt * 9); c.st = clamp(e, -1, 1); } else c.st = 0; const g = c.shk > 0 ? 0.25 : 1; c.vx += mx * 24 * g * dt; c.vz += mz * 24 * g * dt;
      if (i.hit && c.cd <= 0 && !this.done) { c.cd = c.cdMax = 2.2; c.jet = 0.42; c.shk = 0; c.dashed = true; const f = m > 0.15 ? Math.atan2(mx, -mz) : c.face; c.vx = Math.sin(f) * 13; c.vz = -Math.cos(f) * 13; } const drag = this.done ? 4 : c.jet > 0 ? 0.8 : 2.7; c.vx *= Math.exp(-dt * drag); c.vz *= Math.exp(-dt * drag); c.x += c.vx * dt; c.z += c.vz * dt; c.v = Math.hypot(c.vx, c.vz);
      if (this.done) wall(c, this.R - 0.5); else if (Math.hypot(c.x, c.z) > this.R + 0.25) { c.vy = 1; this.kill(c, 'off'); }
    }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.out || b.out) continue; const d = dist(a, b), D = 1.86; if (d >= D) continue; const nx = (b.x - a.x) / (d || 1), nz = (b.z - a.z) / (d || 1), o = (D - d) / 2, u = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; if (u <= 0) continue;
      const k = u * 0.82 + 1, pa = b.jet > 0 && !(a.jet > 0) ? 1.3 : a.jet > 0 && !(b.jet > 0) ? 0.35 : 1, pb = 2 - pa > 1 ? (a.jet > 0 ? 1.3 : 1) : 0.35; a.vx -= nx * k * pa; a.vz -= nz * k * pa; b.vx += nx * k * pb; b.vz += nz * k * pb; if (u > 3) { a.bump = Math.max(a.bump || 0, u * 0.7); b.bump = Math.max(b.bump || 0, u * 0.7); if (pa > 1) a.shk = 0.22; if (pb > 1) b.shk = 0.22; if (u > 6) this.clash = { x: a.x + nx, z: a.z + nz, u, a: a.id, b: b.id }; } if (a.jet > 0) a.jet = 0.02; if (b.jet > 0) b.jet = 0.02; }
    if (!this.done && this.t > 120) this.finish();
  }
  score(c) { return Math.hypot(c.x, c.z); }
}

// 10. Bola quente ----------------------------------------------------------------
// Jogo do mata. Apanha-se a bola ao passar, atira-se em frente, e quem a guarda demasiado tempo queima-se.
class Dodge extends Elim {
  constructor(ps, q, r) {
    super('dodge', ps, q, r); this.R = 11.4; this.cs = ringStart(meFirst(ps, r), 9.6); for (const c of this.cs) { c.ai = { th: r() * 0.2, wx: 0, wz: 0, hold: 0 }; c.ball = null; c.kills = 0; c.im = 0; c.hp = 3; }
    this.posts = [0, 1, 2].map(i => ({ x: Math.cos(i * TAU / 3 + 0.5) * 4.9, z: Math.sin(i * TAU / 3 + 0.5) * 4.9, r: 0.85 })); const n = Math.max(2, Math.ceil(ps.length * 0.36)); this.balls = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, d = n < 3 ? 1.5 : 2.4; return this.mk(Math.cos(a) * d, Math.sin(a) * d, 0.34); }); this.more = 20; this.floor = () => 0;
  }
  mk(x, z, y) { return { id: this.bn = (this.bn || 0) + 1, x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, st: 0, heat: 0, by: null, r: 0.34, cool: this.t ? 0 : 1.2 }; } // st: 0 no chão, 1 na mão, 2 a voar
  aim(c, f) { let b = null, bs = 0.62; for (const o of this.cs) if (o !== c && !o.out) { const d = dist(o, c), a = Math.abs(angle(dirTo(c, o) - f)); if (d < 15 && a + d * 0.014 < bs) { bs = a + d * 0.014; b = o; } } return b; }
  throw(c, err = 0) {
    const b = c.ball; let f = c.face; const o = this.aim(c, f), v = 19 + Math.min(6, this.t * 0.08); if (o) { const k = dist(o, c) / v * 0.8; f = dirTo(c, { x: o.x + o.vx * k, z: o.z + o.vz * k }); } f += err; c.face = f; c.ball = null; b.st = 2; b.by = c.id; b.heat = 0; b.age = 0; b.x = c.x + Math.sin(f) * 0.6; b.z = c.z - Math.cos(f) * 0.6; b.y = 1; b.vx = Math.sin(f) * v; b.vz = -Math.cos(f) * v; b.vy = 1.2; c.cd = c.cdMax = 0.5; c.push = 0.28; c.threw = true;
  }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r; a.th -= dt; a.dodge = Math.max(0, (a.dodge || 0) - dt); if (a.dodge > 0) return { mx: a.dx, mz: a.dz };
    // desviar-se: cada bola que vem é uma decisão
    for (const b of this.balls) if (b.st === 2 && b.by !== c.id) { const v = Math.hypot(b.vx, b.vz) || 1, dx = c.x - b.x, dz = c.z - b.z, al = (dx * b.vx + dz * b.vz) / v, sd = (dx * -b.vz + dz * b.vx) / v; if (al > 0 && al < v * (0.16 + 0.34 * s) && Math.abs(sd) < 1.05 && a.saw !== b.id + '/' + b.by + '/' + b.n) { a.saw = b.id + '/' + b.by + '/' + b.n; if (r() < 0.3 + 0.62 * s) { const g = (sd || r() - 0.5) > 0 ? 1 : -1; a.dx = -b.vz / v * g; a.dz = b.vx / v * g; a.dodge = 0.34; return { mx: a.dx, mz: a.dz, hit: !c.ball && c.cd <= 0 && r() < 0.35 + 0.6 * s }; } } }
    if (a.th > 0) return { mx: a.mx || 0, mz: a.mz || 0 }; a.th = 0.08 + 0.18 * e; let gx = 0, gz = 0, hit = false;
    if (c.ball) { let b = null, bd = 1e9; for (const o of this.cs) if (o !== c && !o.out) { const d = dist(o, c); if (d < bd) { bd = d; b = o; } } if (b) { gx = b.x - c.x; gz = b.z - c.z; if (bd < 3.4) { gx *= 0.2; gz *= 0.2; } const see = !this.posts.some(p => { const L = bd || 1, u = ((p.x - c.x) * (b.x - c.x) + (p.z - c.z) * (b.z - c.z)) / L; return u > 0 && u < L && Math.abs((p.x - c.x) * (b.z - c.z) - (p.z - c.z) * (b.x - c.x)) / L < p.r + 0.2; }); if ((bd < 4 + 4 * r() || c.ball.heat > 2.6 + s) && see && Math.abs(angle(dirTo(c, b) - c.face)) < 0.35 && c.cd <= 0) { a.err = gauss(r) * (0.03 + 0.17 * e); hit = true; } } }
    else { let b = null, bd = 1e9; for (const o of this.balls) if (o.st === 0) { const d = dist(o, c) + (this.cs.some(q => q !== c && !q.out && dist(q, o) + 0.8 < dist(o, c)) ? 3 * s : 0); if (d < bd) { bd = d; b = o; } } const th = this.cs.filter(o => o.ball && o !== c && dist(o, c) < 5.5); if (b && bd < 9) { gx = b.x - c.x; gz = b.z - c.z; } else { a.hold -= a.th; if (a.hold <= 0) { a.hold = 0.8 + r(); const k = r() * TAU, d = 4 + r() * 4.5; a.wx = Math.cos(k) * d; a.wz = Math.sin(k) * d; } gx = a.wx - c.x; gz = a.wz - c.z; } for (const o of th) { const d = dist(o, c); gx += (c.x - o.x) / d * 3 * s; gz += (c.z - o.z) / d * 3 * s; } }
    for (const p of this.posts) { const d = dist(p, c); if (d < p.r + 1.1) { gx += (c.x - p.x) / d * 1.6 - (c.z - p.z) * 0.6; gz += (c.z - p.z) / d * 1.6 + (c.x - p.x) * 0.6; } } const m = Math.hypot(gx, gz); if (m > 1) { gx /= m; gz /= m; } a.mx = gx; a.mz = gz; return { mx: gx, mz: gz, hit };
  }
  step(dt, inputs) {
    this.t += dt; const r = this.r; if (!this.done && this.t > this.more && this.balls.length < 9) { this.more = this.t + 7; const a = r() * TAU, d = r() * 5; const b = this.mk(Math.cos(a) * d, Math.sin(a) * d, 10); this.balls.push(b); }
    for (const c of this.cs) {
      if (c.out) { keep(c); continue; } keep(c); const inp = this.inp(c, dt, inputs); c.dash = Math.max(0, (c.dash || 0) - dt); c.im = Math.max(0, c.im - dt);
      if (inp.hit && c.cd <= 0 && c.stun <= 0 && !this.done) { if (c.ball) this.throw(c, c.p.bot ? c.ai.err || 0 : 0); else { c.dash = 0.2; c.cd = c.cdMax = 1.7; const m = Math.hypot(inp.mx || 0, inp.mz || 0); c.dx = m > 0.2 ? inp.mx / m : Math.sin(c.face); c.dz = m > 0.2 ? inp.mz / m : -Math.cos(c.face); c.dashed = true; } }
      move(c, inp, dt, this.floor, 0, 0, false); if (c.dash > 0 && c.stun <= 0) { c.vx = c.dx * 13; c.vz = c.dz * 13; } wall(c, this.R); for (const p of this.posts) post(c, p);
      if (c.ball) { const b = c.ball; b.heat += dt; if (b.heat > 4.5 && !this.done) { c.ball = null; b.st = 0; b.heat = 0; b.cool = 1.2; b.vx = -Math.sin(c.face) * 3; b.vz = Math.cos(c.face) * 3; b.vy = 4; knock(c, Math.sin(c.face) * -3, 5, Math.cos(c.face) * 3, 0.9); c.burnt = true; c.cd = 1; } }
    }
    for (const b of this.balls) {
      keep(b); b.cool = Math.max(0, (b.cool || 0) - dt); if (b.st === 1) { const c = this.cs.find(c => c.ball === b); if (c) { b.x = c.x; b.y = c.y + 1.75; b.z = c.z; continue; } b.st = 0; }
      b.vy -= (b.st === 2 ? 3.4 : 22) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.5 : 0; if (b.st === 2) this.dead(b); } if (b.st === 0 && b.y <= b.r + 0.02) { const k = Math.exp(-dt * 1.8); b.vx *= k; b.vz *= k; }
      const d = Math.hypot(b.x, b.z); if (d > this.R) { const nx = b.x / d, nz = b.z / d, u = b.vx * nx + b.vz * nz; b.x = nx * this.R; b.z = nz * this.R; if (u > 0) { b.vx -= nx * u * 1.6; b.vz -= nz * u * 1.6; } if (b.st === 2) this.dead(b); }
      for (const p of this.posts) { const q = dist(b, p); if (q < p.r + b.r) { const nx = (b.x - p.x) / q, nz = (b.z - p.z) / q, u = b.vx * nx + b.vz * nz; b.x = p.x + nx * (p.r + b.r); b.z = p.z + nz * (p.r + b.r); if (u < 0) { b.vx -= nx * u * 1.6; b.vz -= nz * u * 1.6; } if (b.st === 2) this.dead(b); } }
      if (this.done) continue;
      if (b.st === 2) { for (const o of this.cs) if (!o.out && o.id !== b.by && !(o.im > 0) && dist(o, b) < PHYS.r + b.r + 0.02 && b.y < o.y + 1.7) { o.vx = b.vx * 0.55; o.vz = b.vz * 0.55; if (o.ball) { o.ball.st = 0; o.ball.vy = 3; o.ball = null; } const k = this.cs.find(c => c.id === b.by); o.hp--; if (o.hp > 0) { o.safe = 0; knock(o, b.vx * 0.4, 4.5, b.vz * 0.4, 0.7); o.im = 1.8; o.lostHp = true; if (k) k.tagd = o.id; } else if (this.kill(o, 'ko')) { if (k) { k.kills++; k.got = o.id; } this.smash = { x: o.x, z: o.z }; } b.vx *= -0.25; b.vz *= -0.25; b.vy = 4; this.dead(b); break; } }
      else if (b.cool <= 0 && b.y < 1.2) for (const c of this.cs) if (!c.out && !c.ball && c.stun <= 0 && c.cd < 1.5 && dist(c, b) < 0.95) { c.ball = b; b.st = 1; b.heat = 0; c.cd = c.cdMax = 0.55; b.n = (b.n || 0) + 1; c.took = true; break; }
    }
    separate(this.live); if (!this.done && this.t > 120) this.finish();
  }
  dead(b) { b.st = 0; b.cool = 0.25; b.vx *= 0.6; b.vz *= 0.6; }
  score(c) { return -c.hp * 10 - c.kills; }
}

// 11. Mãos leves -----------------------------------------------------------------
// Chovem moedas. Empurrar alguém faz-lhe cair parte das que tem. No fim do tempo, os mais pobres saem.
class Coins {
  constructor(ps, q, r) { this.kind = 'coins'; this.q = q; this.r = r; this.t = 0; this.done = false; this.dur = 40; this.R = 11.4; this.L = []; this.cn = 0; this.rain = 0; this.bag = 9; this.cs = ringStart(meFirst(ps, r), 9); for (const c of this.cs) { c.n = 0; c.last = 0; c.ai = { th: 0, gx: 0, gz: 0 }; } this.floor = () => 0; for (let i = 0; i < 22 + ps.length; i++) this.spawn(1, 0.25); }
  spawn(v, y = 9, x, z, vx = 0, vz = 0, vy = 0) { const a = this.r() * TAU, d = Math.sqrt(this.r()) * (v > 1 ? 6 : this.R - 1); if (x == null) { x = Math.cos(a) * d; z = Math.sin(a) * d; } const o = { id: ++this.cn, x, y, z, px: x, py: y, pz: z, vx, vy, vz, v, wait: vy ? 0.45 : 0 }; this.L.push(o); return o; }
  pos(c) { return 1 + this.cs.reduce((n, o) => n + (o.n > c.n || o.n === c.n && o.last < c.last ? 1 : 0), 0); }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r; a.th -= dt; let hit = false;
    if (a.th <= 0 || !this.L.includes(a.goal)) { if (a.goal && !this.L.includes(a.goal) && a.th > 0 && !(a.wait > 0)) a.wait = r() * 0.55 * e; a.goal = null; a.th = 0.7 + r() * 0.5; let b = null, bv = 1e9; for (const o of this.L) { const d = dist(o, c) + Math.max(0, o.y - 1) * 0.5 + r() * 4 * e, rival = this.cs.some(q => q !== c && dist(q, o) + 0.5 < d) ? 3 * s : 0, v = (d + rival + 0.8) / (o.v > 1 ? 3 : 1); if (v < bv) { bv = v; b = o; } } a.goal = b; }
    if (a.wait > 0) { a.wait -= dt; return NONE; } const g = a.goal || { x: 0, z: 0 }; let gx = g.x - c.x, gz = g.z - c.z;
    if (c.cd <= 0) for (const o of this.cs) if (o !== c) { const d = dist(o, c); if (d < 1.6 && o.n > 1 && o.stun <= 0 && Math.abs(angle(dirTo(c, o) - c.face)) < 0.8 && r() < 0.02 + 0.09 * s) hit = true; }
    const m = Math.hypot(gx, gz) || 1; return { mx: gx / m, mz: gz / m, hit };
  }
  step(dt, inputs) {
    this.t += dt; const r = this.r, left = this.dur - this.t;
    if (!this.done) { this.rain -= dt; if (this.rain <= 0 && this.t > 1.5) { this.rain = (left < 10 ? 0.55 : 1) * 2.9 / this.cs.length * (0.6 + r() * 0.8); if (this.L.length < 80) this.spawn(1); } if (this.t > this.bag && left > 3) { this.bag = this.t + 8.5; this.spawn(5, 12); this.fresh = true; } }
    for (const o of this.L) { keep(o); o.wait = Math.max(0, o.wait - dt); if (o.y > 0.4 || o.vy > 0) { o.vy -= 20 * dt; o.y += o.vy * dt; o.x += o.vx * dt; o.z += o.vz * dt; wall(o, this.R - 0.3); if (o.y < 0.4 && o.vy < 0) { o.y = 0.4; o.vy = o.vy < -4 ? -o.vy * 0.35 : 0; o.vx *= 0.5; o.vz *= 0.5; } } }
    for (const c of this.cs) {
      keep(c); const inp = this.done ? NONE : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE; move(c, inp, dt, this.floor, 0, 0, false); wall(c, this.R); if (this.done) continue;
      if (inp.hit && c.cd <= 0 && c.stun <= 0) shove(c, this.cs, 6.5, 1.1, o => { const k = Math.min(6, Math.ceil(o.n * 0.35)); o.n -= k; if (k) { o.lost = k; c.stole = o.id; } for (let i = 0; i < k; i++) { const a = r() * TAU, v = 2 + r() * 2.5; this.spawn(1, 1.2, o.x, o.z, Math.cos(a) * v, Math.sin(a) * v, 6 + r() * 2); } });
      if (c.stun <= 0) this.L = this.L.filter(o => { if (o.wait <= 0 && o.y < 1.7 && Math.hypot(o.x - c.x, o.z - c.z) < (o.v > 1 ? 1.05 : 0.85)) { c.n += o.v; c.last = this.t; c.got = o.v; return false; } return true; });
    }
    separate(this.cs);
    if (!this.done && left <= 0) { this.done = true; this.ranking = this.cs.slice().sort((a, b) => b.n - a.n || a.last - b.last).map(c => c.id); this.ranking.forEach((id, i) => { const c = this.cs.find(c => c.id === id); if (i < this.q) c.happy = true; else c.out = c.poor = true; }); }
  }
}

// 12. Corda bamba ------------------------------------------------------------------
// Cada um na sua corda, a andar sozinho. Só se corrige o equilíbrio, contra o vento, e cada vez custa mais.
class Rope extends Elim {
  constructor(ps, q, r) {
    super('rope', ps, q, r); const o = G.shuffle(ps, r), h = o.findIndex(p => !p.bot), mid = Math.floor(o.length / 2); if (h >= 0) [o[h], o[mid]] = [o[mid], o[h]];
    this.gap = 3; this.cs = o.map((p, i) => { const c = G.body(p, (i - (o.length - 1) / 2) * this.gap, 0); c.a = c.pa = 0; c.w = 0; c.ai = { buf: [], n: 0 }; c.form = clamp(p.skill + gauss(r) * 0.2, 0.05, 0.95); return c; }); this.wind = 0; this.next = 5; this.g = null; this.floor = () => 0;
  }
  k() { return 2.6 + this.t * 0.085 + Math.max(0, this.t - 45) * 0.16; }
  think(c, dt) { const s = c.form, e = 1 - s, a = c.ai; a.buf.push(c.a + gauss(this.r) * 0.012 * (1 + 3 * e), c.w); const d = Math.round((0.12 + 0.13 * e) * 60) * 2; a.n = a.n * 0.96 + gauss(this.r) * 0.11 * (0.35 + e); if (a.buf.length > 60) a.buf.splice(0, 2); if (a.buf.length <= d) return NONE; const i = a.buf.length - 2 - d; return { mx: clamp(-(a.buf[i] * 2.5 + a.buf[i + 1] * 0.95) + a.n, -1, 1), mz: 0 }; }
  step(dt, inputs) {
    this.t += dt; const r = this.r, K = this.k(); if (!this.done && this.t > this.next) { this.g = { s: r() < 0.5 ? 1 : -1, warn: 0.9, t: 0, dur: 0.8 + r() * 0.7, f: 1.5 + Math.min(3.4, this.t * 0.055) }; this.next = this.t + Math.max(2.4, 5 - this.t * 0.045) + r(); this.gust = this.g.s; }
    let f = 0; if (this.g) { this.g.t += dt; if (this.g.t > this.g.warn) { f = this.g.s * this.g.f; if (this.g.t > this.g.warn + this.g.dur) this.g = null; } } this.wind += (f - this.wind) * Math.min(1, dt * 5);
    for (const c of this.cs) {
      c.pa = c.a; if (c.out) { this.sink(c, dt); continue; } keep(c); if (this.done) { c.a *= Math.exp(-dt * 4); c.w = 0; c.vz *= Math.exp(-dt * 3); c.z += c.vz * dt; continue; }
      const u = clamp(this.inp(c, dt, inputs).mx || 0, -1, 1); c.st = u; if (this.t < 0.8) continue; const kick = Math.sin(this.t * 1.7 + c.id * 2.1) * 0.35 + Math.sin(this.t * 0.9 + c.id) * 0.35; c.w += (K * Math.sin(c.a) + u * (4.4 + K * 0.42) + this.wind + kick - c.w * 0.9) * dt; c.a += c.w * dt; c.vz = -2.1; c.vx = 0; c.z += c.vz * dt; c.face = c.pf = 0;
      if (Math.abs(c.a) > 1.05) { const s = Math.sign(c.a); c.vx = s * 3; c.vy = -1; this.kill(c, 'off'); }
    }
    if (!this.done && this.t > 75) this.finish();
  }
  score(c) { return Math.abs(c.a); }
}
Object.assign(G.ROUNDS, { hands: Hands, trains: Trains, plate: Plate, bump: Bump, dodge: Dodge, coins: Coins, rope: Rope });
}
