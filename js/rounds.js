// As cinco provas. Cada uma é uma simulação pura: step(dt, inputs) e, no fim, ranking (do melhor para o pior).
{
const { clamp, gauss, mod, body, keep, move, separate, knock, PHYS } = G;
const NONE = {}, TAU = Math.PI * 2;
const rankBy = (cs, f) => cs.slice().sort((a, b) => f(a) - f(b)).map(c => c.id);
const angle = a => mod(a + Math.PI, TAU) - Math.PI;
// Empurrão em frente: curto, com espera, e só apanha quem estiver mesmo à frente
const shove = (c, cs, pow, cd = 1) => {
  c.cd = cd; c.cdMax = cd; c.push = 0.28; c.shove = true; const fx = Math.sin(c.face), fz = -Math.cos(c.face); c.vx += fx * 2.5; c.vz += fz * 2.5; let n = 0;
  for (const o of cs) if (o !== c && !o.out) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d < 1.75 && (dx * fx + dz * fz) / (d || 1) > 0.45 && knock(o, fx * pow, 2.6, fz * pow, 0.32)) n++; }
  return n;
};
const ringStart = (o, R) => o.map((p, i) => { const k = Math.PI / 2 + i * TAU / o.length, c = body(p, Math.cos(k) * R, Math.sin(k) * R); c.face = c.pf = Math.atan2(-c.x, c.z); return c; });
const meFirst = (ps, r) => { const o = G.shuffle(ps, r), h = o.findIndex(p => !p.bot); if (h > 0) [o[h], o[0]] = [o[0], o[h]]; return o; };

// 1. Dentro da luz ------------------------------------------------------------
// Às escuras a corda gasta-se. Só a luz a segura, e a luz foge, encolhe e apaga-se.
class Light {
  constructor(ps, q, r) {
    this.kind = 'light'; this.q = q; this.r = r; this.t = 0; this.done = false; this.R = 12.5; this.fell = [];
    this.cs = ringStart(meFirst(ps, r), 7.2);
    for (const c of this.cs) { c.w = 1; c.ai = { th: 0, ox: 0, oz: 0, at: r() * 0.4, seen: [] }; }
    this.L = [{ x: 0, z: 0, tx: 0, tz: 0, r: 5.6, on: 1, v: 0, w: 1.5 }, { x: 0, z: 0, tx: 0, tz: 0, r: 0, on: 0, v: 0, w: 0 }];
    for (const l of this.L) { l.px = l.x; l.pz = l.z; l.pr = l.r; } this.hist = []; this.dark = 0; this.nextDark = 15 + r() * 3; this.split = false; this.floor = (x, z) => Math.hypot(x, z) <= this.R + 1 ? 0 : -999;
  }
  size() { return Math.max(1.55, 5.6 - this.t * 0.082); }
  spot(from, min, max) { const r = this.r; for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (this.R - 2.4), x = Math.cos(a) * d, z = Math.sin(a) * d, k = Math.hypot(x - from.x, z - from.z); if (k >= min && k <= max) return [x, z]; } return [-from.x * 0.6, -from.z * 0.6]; }
  lit(c) { return this.L.some(l => l.on > 0.5 && Math.hypot(c.x - l.x, c.z - l.z) < l.r); }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, r = this.r, e = 1 - s; a.th -= dt;
    const old = this.hist[Math.max(0, this.hist.length - 1 - Math.floor((0.1 + 0.42 * e) * 60))]; if (!old) return NONE;
    if (a.th <= 0) { a.th = 0.5 + r() * 0.9; const k = 0.25 + 0.5 * e; a.ox = gauss(r) * k; a.oz = gauss(r) * k; a.lazy = r() < 0.05 + 0.13 * e ? 0.35 + r() * 0.4 : 0; }
    a.lazy = Math.max(0, (a.lazy || 0) - dt); if (a.lazy) return NONE;
    let b = null, bd = 1e9; for (const l of old) if (l.on > (s > 0.45 ? 0.05 : 0.3)) { const n = this.cs.reduce((k, o) => k + (!o.out && o !== c && Math.hypot(o.x - l.x, o.z - l.z) < l.r ? 1 : 0), 0), d = Math.hypot(l.x - c.x, l.z - c.z) + Math.max(0, n - l.r * l.r * 2.2) * 0.9 * s; if (d < bd) { bd = d; b = l; } }
    if (!b) return { mx: -c.x * 0.08, mz: -c.z * 0.08 };
    const lead = 0.35 * s, k = b.r * 0.45; let gx = b.x + b.vx * lead + a.ox * k, gz = b.z + b.vz * lead + a.oz * k, hit = false;
    let mx = (gx - c.x) * 1.7, mz = (gz - c.z) * 1.7;
    if (c.cd <= 0) for (const o of this.cs) if (o !== c && !o.out) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d < 1.5 && Math.abs(angle(Math.atan2(dx, -dz) - c.face)) < 0.7 && r() < 0.012 + 0.03 * s + (b.r < 3 ? 0.03 : 0)) { hit = true; break; } }
    return { mx: clamp(mx, -1, 1), mz: clamp(mz, -1, 1), hit };
  }
  step(dt, inputs) {
    this.t += dt; const r = this.r, R = this.size();
    for (const l of this.L) { l.px = l.x; l.pz = l.z; l.pr = l.r; }
    if (!this.done) {
      if (!this.split && this.t > 24) { this.split = true; const l = this.L[1]; l.x = l.px = this.L[0].x; l.z = l.pz = this.L[0].z; l.on = 1; l.r = R * 0.8; l.w = 0; }
      if (this.dark > 0) { this.dark -= dt; if (this.dark <= 0) this.nextDark = this.t + 7 + r() * 4; }
      else if (this.t > this.nextDark) { this.dark = 1.5; this.blackout = true; for (const l of this.L) if (l.on) { [l.x, l.z] = this.spot(l, 6, 13); l.px = l.x; l.pz = l.z; l.tx = l.x; l.tz = l.z; l.w = 1.2; l.v = 0; } }
      this.L.forEach((l, i) => {
        if (i && !this.split) return; l.on = this.dark > 0 ? (this.dark > 0.75 ? 0 : 0.22) : Math.min(1, Math.max(l.on, 0.3) + dt * 6); // antes de acender vê-se um brilho fraco
        l.r += ((this.split ? R * 0.8 : R) - l.r) * Math.min(1, dt * 1.5); if (this.dark > 0) { l.vx = l.vz = 0; return; }
        l.w -= dt; const dx = l.tx - l.x, dz = l.tz - l.z, d = Math.hypot(dx, dz), vm = Math.min(6.3, 2.9 + this.t * 0.055);
        if (l.w <= 0 && d < 0.4) { [l.tx, l.tz] = this.spot(l, 3, 11); l.w = r() < 0.35 ? 0 : 0.3 + r() * 0.8; if (r() < 0.25) l.fake = 0.35 + r() * 0.4; }
        if (l.fake > 0) { l.fake -= dt; if (l.fake <= 0) [l.tx, l.tz] = this.spot(l, 3, 9); } // muda de ideias a meio
        const want = l.w > 0 && d < 0.4 ? 0 : Math.min(vm, d * 3); l.v += clamp(want - l.v, -14 * dt, 9 * dt); l.vx = d > 0.01 ? dx / d * l.v : 0; l.vz = d > 0.01 ? dz / d * l.v : 0; l.x += l.vx * dt; l.z += l.vz * dt;
      });
    }
    this.hist.push(this.L.map(l => ({ x: l.x, z: l.z, r: l.r, on: l.on, vx: l.vx || 0, vz: l.vz || 0 }))); if (this.hist.length > 60) this.hist.shift();
    const drain = 1 / Math.max(3.6, 7.5 - this.t * 0.055);
    for (const c of this.cs) {
      keep(c); if (c.out) { move(c, NONE, dt, this.floor); continue; }
      const inp = this.done ? NONE : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE; move(c, inp, dt, this.floor, 0, 0, false); const d = Math.hypot(c.x, c.z); if (d > this.R) { c.x *= this.R / d; c.z *= this.R / d; }
      if (this.done) continue; if (inp.hit && c.cd <= 0 && c.stun <= 0) shove(c, this.cs, 6.4);
      c.lit = this.lit(c); if (this.t > 1.5) c.w = clamp(c.w + (c.lit ? 0.055 : -drain) * dt, 0, 1);
      if (c.w <= 0) { c.out = c.dead = true; this.fell.push(c.id); if (this.cs.length - this.fell.length <= this.q) break; }
    }
    separate(this.cs);
    if (!this.done && (this.cs.length - this.fell.length <= this.q || this.t > 90)) { this.done = true; const live = this.cs.filter(c => !c.out).sort((a, b) => b.w - a.w); live.slice(this.q).forEach(c => c.out = c.dead = true); live.slice(0, this.q).forEach(c => c.happy = true); this.ranking = live.map(c => c.id).concat(this.fell.slice().reverse()); }
  }
}

// 2. A estrela (reflexos) ---------------------------------------------------
class Star {
  constructor(ps, q, r) {
    this.kind = 'star'; this.q = q; this.r = r; this.t = 0; this.done = false; this.tries = 3; this.n = -1; this.up = null; this.upT = 0; this.wait = 1.2;
    const o = G.shuffle(ps, r), h = o.findIndex(p => !p.bot), mid = Math.floor(o.length / 2); if (h >= 0) [o[h], o[mid]] = [o[mid], o[h]];
    this.cs = o.map((p, i) => { const c = body(p, (i - (o.length - 1) / 2) * 1.35, 0); c.z = c.pz = Math.abs(c.x) * -0.12; c.res = []; c.now = null; return c; });
    this.next();
  }
  next() {
    this.n++; this.gap = 0; if (this.n >= this.tries) return this.end();
    const r = this.r; this.seq = []; const fakes = this.n === 0 ? (r() < 0.6 ? 1 : 0) : Math.floor(r() * 3); for (let i = 0; i < fakes; i++) this.seq.push(r() < 0.5 ? 'moon' : 'cactus'); this.seq.push('star');
    this.wait = 1 + r() * 1.9; this.up = null; this.open = true;
    for (const c of this.cs) { c.now = null; c.show = 0; }
  }
  pop() {
    this.up = this.seq.shift(); this.upT = 0; this.shown = null;
    for (const c of this.cs) if (c.p.bot && c.now == null) {
      const s = c.p.skill, r = this.r;
      if (this.up === 'star') c.ai.at = (Math.max(170, 485 - 195 * s + gauss(r) * 48 + (r() < 0.05 ? 180 : 0))) / 1000;
      else c.ai.at = r() < 0.015 + 0.13 * (1 - s) ? 0.25 + r() * 0.25 : 9;
    }
  }
  // ms: tempo medido pelo ecrã, para ninguém perder por causa de imagens por segundo
  press(id, ms) {
    const c = this.cs.find(c => c.id === id); if (!c || this.done || !this.open || c.now != null) return;
    if (this.up !== 'star') { c.now = 1000; c.burn = true; } else { ms = ms ?? this.upT * 1000; c.burn = ms < 100; c.now = c.burn ? 1000 : Math.min(1000, Math.round(ms)); }
    c.show = 1; c.push = 0.25; c.fresh = true;
  }
  step(dt, inputs) {
    this.t += dt; for (const c of this.cs) { keep(c); c.push = Math.max(0, c.push - dt); if (c.drop) { c.vy -= 26 * dt; c.y += c.vy * dt; } }
    if (this.done) return;
    for (const id in inputs) if (inputs[id].hit) this.press(+id, inputs[id].ms);
    if (!this.open) { this.gap -= dt; if (this.gap <= 0) this.next(); return; }
    if (this.up) {
      this.upT += dt; for (const c of this.cs) if (c.p.bot && c.now == null && this.upT >= c.ai.at) this.press(c.id, c.ai.at * 1000);
      const star = this.up === 'star';
      if (star && (this.upT > 1 || this.cs.every(c => c.now != null) && this.upT > 0.7)) { for (const c of this.cs) { if (c.now == null) { c.now = 1000; c.late = true; } else c.late = false; c.res.push(c.now); } this.open = false; this.gap = 1.7; this.up = null; }
      else if (!star && this.upT > 0.8) { this.up = null; this.wait = 0.6 + this.r() * 1.5; }
    } else { this.wait -= dt; if (this.wait <= 0) this.pop(); }
  }
  avg(c) { return c.res.length ? Math.round(c.res.reduce((a, b) => a + b, 0) / c.res.length) : 0; }
  end() { this.done = true; this.open = false; this.cs.forEach(c => c.tie = this.r()); this.ranking = rankBy(this.cs, c => c.res.reduce((a, b) => a + b, 0) + c.tie * 0.5); this.ranking.forEach((id, i) => { const c = this.cs.find(c => c.id === id); if (i >= this.q) { c.drop = true; c.out = true; } else c.happy = true; }); }
}

// 3. Bomba às costas -------------------------------------------------------------
// Quem tem a bomba quando ela rebenta, sai. Passa-se com um toque.
class Bomb {
  constructor(ps, q, r) {
    this.kind = 'bomb'; this.q = q; this.r = r; this.t = 0; this.done = false; this.R = 9.5; this.fell = []; this.bombs = []; this.wait = 1.4;
    this.cs = ringStart(meFirst(ps, r), 6); for (const c of this.cs) { c.held = 0; c.im = 0; c.ai = { th: r() * 0.1, dx: 0, dz: 0 }; }
    this.posts = [0, 1, 2, 3].map(i => ({ x: Math.cos(i * Math.PI / 2 + 0.785) * 4.6, z: Math.sin(i * Math.PI / 2 + 0.785) * 4.6, r: 0.95 })); this.floor = () => 0;
  }
  arm() {
    const need = this.cs.length - this.fell.length - this.q, n = need >= 3 ? 2 : 1, live = G.shuffle(this.cs.filter(c => !c.out), this.r);
    this.bombs = live.slice(0, n).map((c, i) => { const f = 9.5 + this.r() * 4.5 + i * 1.2; return { on: c.id, f, max: f, tag: 1.1, last: null }; }); this.fresh = true; for (const c of this.cs) c.im = 0;
  }
  bombOf(c) { return this.bombs.find(b => b.on === c.id); }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r, mine = this.bombOf(c); a.th -= dt; a.hold = Math.max(0, (a.hold || 0) - dt);
    if (a.th > 0) return { mx: a.dx, mz: a.dz };
    a.th = 0.06 + 0.16 * e; const live = this.cs.filter(o => !o.out && o !== c); let gx = 0, gz = 0, hit = false;
    if (mine) {
      if (!live.length) return NONE; let b = null, bd = 1e9; for (const o of live) if (!this.bombOf(o)) { const d = Math.hypot(o.x - c.x, o.z - c.z) + (o.im > 0 ? 6 : 0) - (o.stun > 0 ? 2 : 0) + (o.id === a.aim ? -0.8 : 0); if (d < bd) { bd = d; b = o; } }
      if (!b) return NONE; a.aim = b.id; const d = Math.hypot(b.x - c.x, b.z - c.z), k = clamp(d / 9, 0, 0.55) * (0.3 + 0.7 * s); gx = b.x + b.vx * k - c.x + gauss(r) * e * 0.8; gz = b.z + b.vz * k - c.z + gauss(r) * e * 0.8;
      hit = c.cd <= 0 && d < 3.1 && Math.abs(angle(Math.atan2(gx, -gz) - c.face)) < 0.35 && r() < 0.35 + 0.5 * s;
    } else {
      const hs = this.bombs.map(b => this.cs.find(o => o.id === b.on)).filter(Boolean), near = Math.min(99, ...hs.map(h => Math.hypot(h.x - c.x, h.z - c.z)));
      if (near > 6.5 + 2 * s) { if (a.hold <= 0) { a.hold = 0.7 + r(); const k = r() * TAU; a.wx = Math.cos(k) * 5.5; a.wz = Math.sin(k) * 5.5; } gx = (a.wx - c.x) * 0.4; gz = (a.wz - c.z) * 0.4; }
      else { let best = -1e9; const off = r() * 0.4; for (let i = 0; i < 14; i++) { const k = i * TAU / 14 + off, x = c.x + Math.cos(k) * 2.4, z = c.z + Math.sin(k) * 2.4; let v = gauss(r) * e * 1.7; for (const h of hs) v += Math.min(8, Math.hypot(x - h.x - h.vx * 0.25 * s, z - h.z - h.vz * 0.25 * s)); const d = Math.hypot(x, z); if (d > this.R - 0.8) v -= (d - this.R + 0.8) * 4; for (const p of this.posts) { const q = Math.hypot(x - p.x, z - p.z); if (q < p.r + 0.6) v -= 3; } v += (Math.cos(k) * a.dx + Math.sin(k) * a.dz) * 0.5; if (v > best) { best = v; gx = Math.cos(k); gz = Math.sin(k); } }
        hit = c.cd <= 0 && near < 2.3 && r() < 0.15 + 0.6 * s; }
    }
    const m = Math.hypot(gx, gz); if (m > 1) { gx /= m; gz /= m; } a.dx = gx; a.dz = gz; return { mx: gx, mz: gz, hit };
  }
  step(dt, inputs) {
    this.t += dt;
    if (!this.done && !this.bombs.length) { this.wait -= dt; if (this.wait <= 0) this.arm(); }
    for (const c of this.cs) {
      keep(c); if (c.out) continue; const inp = this.done ? NONE : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE, mine = this.bombOf(c); c.im = Math.max(0, c.im - dt); c.dash = Math.max(0, (c.dash || 0) - dt); c.bomb = !!mine; if (mine) c.held += dt;
      if (inp.hit && c.cd <= 0 && c.stun <= 0 && !this.done) { c.dash = 0.2; c.cdMax = c.cd = mine ? 1.25 : 1.9; const m = Math.hypot(inp.mx || 0, inp.mz || 0); c.dx = m > 0.2 ? inp.mx / m : Math.sin(c.face); c.dz = m > 0.2 ? inp.mz / m : -Math.cos(c.face); c.dashed = true; }
      move(c, inp, dt, this.floor, 0, 0, false); if (c.dash > 0 && c.stun <= 0) { c.vx = c.dx * 14; c.vz = c.dz * 14; } else if (mine && c.stun <= 0) { c.x += c.vx * 0.1 * dt; c.z += c.vz * 0.1 * dt; }
      const d = Math.hypot(c.x, c.z); if (d > this.R) { c.x *= this.R / d; c.z *= this.R / d; }
      for (const p of this.posts) { const dx = c.x - p.x, dz = c.z - p.z, q = Math.hypot(dx, dz), m = p.r + PHYS.r; if (q < m) { c.x = p.x + dx / (q || 1) * m; c.z = p.z + dz / (q || 1) * m; } }
    }
    if (!this.done) for (const b of this.bombs) {
      b.tag = Math.max(0, b.tag - dt); b.f -= dt; const h = this.cs.find(c => c.id === b.on);
      if (b.tag <= 0 && h.stun <= 0) for (const o of this.cs) if (o !== h && !o.out && o.im <= 0 && !this.bombOf(o) && Math.hypot(o.x - h.x, o.z - h.z) < (h.dash > 0 ? 1.3 : 1.05)) { b.on = o.id; b.tag = 0.45; b.passed = [h.id, o.id]; h.im = 1.5; const d = Math.hypot(o.x - h.x, o.z - h.z) || 1; o.dash = 0; o.vx = (o.x - h.x) / d * 3; o.vz = (o.z - h.z) / d * 3; o.stun = 0.5; if (b.f < 1.6) b.f = 1.6; break; } // quem recebe tem sempre tempo de reagir
      if (b.f <= 0) this.blow(b);
    }
    this.bombs = this.bombs.filter(b => !b.gone); if (!this.done && !this.bombs.length && this.wait <= 0) this.wait = 2.1;
    separate(this.cs); if (!this.done && this.cs.length - this.fell.length <= this.q) this.finish();
  }
  blow(b) { b.gone = true; const h = this.cs.find(c => c.id === b.on); h.out = h.boom = true; h.bomb = false; this.fell.push(h.id); this.bang = { x: h.x, z: h.z }; for (const o of this.cs) if (o !== h && !o.out) { const dx = o.x - h.x, dz = o.z - h.z, d = Math.hypot(dx, dz) || 1; if (d < 3.6) knock(o, dx / d * 9, 5, dz / d * 9, 0.6); } }
  finish() { this.done = true; this.bombs = []; const live = this.cs.filter(c => !c.out); live.forEach(c => { c.happy = true; c.bomb = false; }); this.ranking = rankBy(live, c => c.held).concat(this.fell.slice().reverse()); }
}

// 4. Travar na borda ----------------------------------------------------------
class Brake {
  constructor(ps, q, r) {
    this.kind = 'brake'; this.q = q; this.r = r; this.t = 0; this.done = false; this.tries = 3; this.n = -1; this.dec = 13; this.speeds = G.shuffle([13, 16, 19], r); this.D = 46;
    const o = G.shuffle(ps, r), h = o.findIndex(p => !p.bot), mid = Math.floor(o.length / 2); if (h >= 0) [o[h], o[mid]] = [o[mid], o[h]];
    this.cs = o.map((p, i) => { const c = body(p, (i - (o.length - 1) / 2) * 3.4, 0); c.res = []; return c; }); this.next();
  }
  next() { this.n++; if (this.n >= this.tries) return this.end(); this.V = this.speeds[this.n]; this.clock = -1.1; this.phase = 'run'; for (const c of this.cs) { c.x = c.px = c.x; c.d = 0; c.v = 0; c.y = c.vy = 0; c.stop = false; c.brk = false; c.fall = false; c.dist = null; c.out = false; c.z = 0; keep(c); if (c.p.bot) { const s = c.p.skill, sd = 0.035 + 0.1 * (1 - s) - 0.012 * this.n; c.ai.off = gauss(this.r) * sd - sd * (0.55 + 0.35 * this.r()); } } }
  step(dt, inputs) {
    this.t += dt; for (const c of this.cs) keep(c); if (this.done) return;
    this.clock += dt; if (this.phase === 'show') { if (this.clock > 2) this.next(); else for (const c of this.cs) this.roll(c, dt); return; }
    if (this.clock < 0) return;
    for (const c of this.cs) {
      if (!c.brk && !c.stop && !c.fall) { const bot = c.p.bot; const need = this.D - c.v * c.v / (2 * this.dec); if (bot ? c.d >= need + c.ai.off * this.V && c.v > 4 : inputs[c.id] && inputs[c.id].hit && this.clock > 0.25) { c.brk = true; c.fresh = true; } }
      this.roll(c, dt);
    }
    if (this.cs.every(c => c.stop || c.fall)) { for (const c of this.cs) c.res.push(c.fall ? 99 : c.dist); this.phase = 'show'; this.clock = 0; }
  }
  roll(c, dt) {
    if (c.fall) { c.vy -= 24 * dt; c.y += c.vy * dt; c.d += c.v * dt; c.z = -c.d; return; }
    if (c.stop) return;
    if (c.brk) { c.v = Math.max(0, c.v - this.dec * dt); if (c.v === 0) { c.stop = true; c.dist = Math.max(0, this.D - c.d); } } else c.v = Math.min(this.V, c.v + 11 * dt);
    c.d += c.v * dt; c.z = -c.d; if (c.d > this.D) { c.fall = true; c.stop = false; c.hurt = true; }
  }
  best(c) { return Math.min(99, ...c.res); }
  end() { this.done = true; this.ranking = rankBy(this.cs, c => { const s = c.res.slice().sort((a, b) => a - b); return s[0] * 1e4 + s[1] * 10 + s[2] * 0.01 + this.r() * 1e-6; }); this.ranking.forEach((id, i) => { const c = this.cs.find(c => c.id === id); if (i < this.q) c.happy = true; else c.out = true; }); }
}

// 5. A prensa ----------------------------------------------------------------------
// A prensa cai de poucos em poucos segundos. Só os buracos salvam, e são cada vez menos.
class Press {
  constructor(ps, q, r) {
    this.kind = 'press'; this.q = q; this.r = r; this.t = 0; this.done = false; this.R = 8; this.fell = []; this.n = -1; this.h = this.ph = 1; this.state = 'rest'; this.clock = 1.2; this.holes = [];
    this.cs = ringStart(meFirst(ps, r), 3); for (const c of this.cs) c.ai = { th: 0, ox: 0, oz: 0 }; this.floor = () => 0;
  }
  aim() {
    const r = this.r, live = this.cs.filter(c => !c.out).length, n = ++this.n; this.state = 'show'; this.clock = this.dur = Math.max(1.2, 2.5 - n * 0.27); this.fresh = true;
    const count = n < 3 ? live : n < 5 ? Math.max(1, live - (n === 3 ? 1 : 0)) : 1, s = Math.max(0.3, 0.92 - n * 0.09), cx = this.cs.filter(c => !c.out).reduce((a, c) => a + c.x / live, 0), cz = this.cs.filter(c => !c.out).reduce((a, c) => a + c.z / live, 0); this.holes = [];
    for (let i = 0; i < count; i++) { let x, z, k = 0; do { const a = r() * TAU, d = Math.sqrt(r()) * 6; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (k++ < 60 && (this.holes.some(h => Math.hypot(h.x - x, h.z - z) < 3) || Math.hypot(x - cx, z - cz) < Math.min(6, (this.dur - 0.2) * 5.6) || Math.hypot(x - cx, z - cz) > (this.dur - 0.2) * 7.6)); const a = r() * TAU, v = n < 3 ? 0 : 0.8 + 0.25 * n; this.holes.push({ x, z, px: x, pz: z, s, vx: Math.cos(a) * v, vz: Math.sin(a) * v }); }
    this.jump = n >= 4 && r() < 0.5 ? this.dur * 0.52 : 0; // a certa altura o buraco pode saltar de sítio
    for (const c of this.cs) c.safeIn = null, c.ai.react = 0.12 + 0.85 * (1 - c.p.skill) + Math.abs(gauss(r)) * 0.08;
  }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r; a.th -= dt; if (a.th <= 0) { a.th = 0.3 + r() * 0.5; a.ox = gauss(r) * 0.25 * e; a.oz = gauss(r) * 0.25 * e; }
    if (this.state !== 'show') return this.state === 'drop' ? a.last || NONE : { mx: -c.x * 0.12 + a.ox, mz: -c.z * 0.12 + a.oz };
    if (this.dur - this.clock < a.react) return a.last = NONE; let b = null, bd = 1e9; for (const h of this.holes) { const rival = this.cs.some(o => o !== c && !o.out && Math.hypot(o.x - h.x, o.z - h.z) + 0.6 < Math.hypot(c.x - h.x, c.z - h.z)); const d = Math.hypot(h.x - c.x, h.z - c.z) + (rival && this.holes.length > 1 ? 2.5 * s : 0) - (a.goal === h ? 1 : 0); if (d < bd) { bd = d; b = h; } }
    a.goal = b; const gx = b.x + b.vx * 0.2 * s + a.ox - c.x, gz = b.z + b.vz * 0.2 * s + a.oz - c.z; let hit = false;
    if (c.cd <= 0) for (const o of this.cs) if (o !== c && !o.out) { const dx = o.x - c.x, dz = o.z - c.z; if (Math.hypot(dx, dz) < 1.55 && Math.abs(angle(Math.atan2(dx, -dz) - c.face)) < 0.8 && r() < (this.clock < 0.9 ? 0.1 : 0.03) * (0.15 + 1.5 * s)) hit = true; }
    return a.last = { mx: clamp(gx * 2.2, -1, 1), mz: clamp(gz * 2.2, -1, 1), hit };
  }
  step(dt, inputs) {
    this.t += dt; this.ph = this.h; this.clock -= dt; for (const h of this.holes) { h.px = h.x; h.pz = h.z; }
    if (this.state === 'show') { for (const h of this.holes) { h.x += h.vx * dt; h.z += h.vz * dt; const d = Math.hypot(h.x, h.z); if (d > 6.2) { const nx = h.x / d, nz = h.z / d, k = 2 * (h.vx * nx + h.vz * nz); if (k > 0) { h.vx -= k * nx; h.vz -= k * nz; } } }
      if (this.jump && this.clock < this.jump) { this.jump = 0; this.jumped = true; const h = this.holes[0], a = Math.atan2(-h.z, -h.x) + (this.r() - 0.5) * 1.6, d = 2.6 + this.r() * 1.2; h.x = h.px = h.x + Math.cos(a) * d; h.z = h.pz = h.z + Math.sin(a) * d; for (const c of this.cs) c.ai.react = this.dur - this.clock + 0.12 + 0.3 * (1 - c.p.skill); }
      if (this.clock <= 0) { this.state = 'drop'; this.clock = 0.2; } }
    else if (this.state === 'drop') { this.h = Math.max(0, this.clock / 0.2) ** 0.7; if (this.clock <= 0) this.slam(); }
    else if (this.state === 'down') { if (this.clock <= 0) { this.state = 'rest'; this.clock = 1.5; } }
    else { this.h = Math.min(1, this.h + dt * 1.3); if (this.clock <= 0 && !this.done) this.aim(); }
    for (const c of this.cs) { keep(c); if (c.out) continue; const inp = this.done ? NONE : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE; move(c, inp, dt, this.floor, 0, 0, false); if (inp.hit && c.cd <= 0 && c.stun <= 0 && !this.done && this.state !== 'down') shove(c, this.cs, 7);
      const d = Math.hypot(c.x, c.z); if (d > this.R - 0.4) { c.x *= (this.R - 0.4) / d; c.z *= (this.R - 0.4) / d; }
      if (this.h < 0.2 && c.safeIn) { const h = c.safeIn, dx = c.x - h.x, dz = c.z - h.z, q = Math.hypot(dx, dz); if (q > h.s) { c.x = h.x + dx / q * h.s; c.z = h.z + dz / q * h.s; } } }
    separate(this.cs);
  }
  slam() {
    this.h = 0; this.state = 'down'; this.clock = 0.75; this.hitFloor = true; const live = this.cs.filter(c => !c.out), gap = c => { let b = 1e9; for (const h of this.holes) { const d = Math.hypot(c.x - h.x, c.z - h.z) - h.s; if (d < b) { b = d; c.near = h; } } return b; };
    live.forEach(c => { c.gap = gap(c); c.safeIn = c.gap <= 0.12 ? c.near : null; }); let dead = live.filter(c => !c.safeIn).sort((a, b) => b.gap - a.gap);
    if (dead.length === live.length || live.length - dead.length < this.q) { const saved = live.slice().sort((a, b) => a.gap - b.gap).slice(0, this.q); saved.forEach(c => { c.safeIn = c.near; c.x = c.near.x; c.z = c.near.z; }); this.lucky = saved.length > 0; dead = dead.filter(c => !saved.includes(c)); } // se ninguém chega, salva-se quem ficou mais perto
    for (const c of dead) { c.out = c.flat = true; this.fell.push(c.id); }
    const left = this.cs.filter(c => !c.out); if (left.length <= this.q) { this.done = true; left.forEach(c => c.happy = true); this.ranking = left.map(c => c.id).concat(this.fell.slice().reverse()); }
  }
}
G.ROUNDS = { light: Light, star: Star, bomb: Bomb, brake: Brake, press: Press };
}
