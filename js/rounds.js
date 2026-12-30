// As sete provas. Cada uma é uma simulação pura: step(dt, inputs) e, no fim, ranking (do melhor para o pior).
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
// 6. Corrida a pé -----------------------------------------------------------
// Pista de obstáculos com um rolo compressor atrás: quem se atrasa muito é esmagado.
const SECTIONS = {
  walls: (d, r) => ({ len: 27, floors: [[-7, 7, 0, 27]], obs: [6, 13, 20].map((o, i) => ({ k: 'wall', d: d + o, w: 3.6, a: 3.1, s: 1.15 + 0.2 * i + r() * 0.2, f: r() * 6.28, two: true })) }),
  sweep: (d, r) => { const s = r() < 0.5 ? 1 : -1; return { len: 31, floors: [[-7, 7, 0, 31]], obs: [8.5, 22.5].map((o, i) => ({ k: 'sweep', d: d + o, x: 0, R: 6.7, w: (1.5 + 0.25 * i) * (i ? -s : s), a: r() * 3 })) }; },
  gaps: () => ({ len: 29, floors: [[-7, 7, 0, 6], [-6, 6, 9.3, 14], [-5, 5, 17.6, 22], [-7, 7, 25.6, 29]], obs: [] }),
  balls: (d, r) => ({ len: 28, floors: [[-7, 7, 0, 3], [-4.2, 4.2, 3, 25], [-7, 7, 25, 28]], obs: [7.5, 14, 20.5].map((o, i) => ({ k: 'ball', d: d + o, a: 4.4, s: 1.7 + 0.2 * i, f: r() * 6.28, r: 1.1 })) }),
  stomp: (d, r) => ({ len: 29, floors: [[-7, 7, 0, 29]], obs: [6.5, 14, 21.5].map((o, i) => ({ k: 'stomp', d: d + o, p: 2.5 - 0.2 * i, f: r() * 2 })) }),
  planks: () => ({ len: 24, floors: [[-7, 7, 0, 3.5], ...[-4.6, 0, 4.6].map(x => [x - 0.95, x + 0.95, 3.5, 20]), [-7, 7, 20, 24]], obs: [] }),
};
const form = (p, r) => p.bot ? clamp(p.skill + gauss(r) * 0.2, 0.02, 0.98) : p.skill; // a forma do dia: ninguém corre sempre igual
const X4 = [-5.25, -1.75, 1.75, 5.25];
class Race {
  constructor(ps, q, r) {
    this.kind = 'race'; this.q = q; this.r = r; this.t = 0; this.done = false; this.fin = []; this.fell = []; this.rd = -13; this.prd = -13;
    const kinds = G.shuffle(['walls', 'sweep', 'gaps', 'balls', 'planks', 'stomp'], r);
    this.floors = [[-7, 7, -26, 12]]; this.obs = []; this.gaps = []; this.secs = []; let d = 12;
    for (const k of kinds) {
      const s = SECTIONS[k](d, r); this.secs.push({ k, d0: d, d1: d + s.len });
      s.floors.forEach((f, i) => { this.floors.push([f[0], f[1], f[2] + d, f[3] + d]); if (k === 'gaps' && i) this.gaps.push([s.floors[i - 1][3] + d, f[2] + d]); });
      this.obs.push(...s.obs); d += s.len;
    }
    this.goal = d + 10; this.floors.push([-7, 7, d, d + 24]);
    const spots = G.shuffle(ps, r); const h = spots.findIndex(p => !p.bot); const me = Math.min(4, spots.length - 1); if (h >= 0) [spots[h], spots[me]] = [spots[me], spots[h]];
    this.cs = spots.map((p, i) => body(p, (i % 10 - 4.5) * 1.3, i < 10 ? 0 : 1.6));
    this.cs.forEach(c => { c.sk = form(c.p, r); c.cp = 0; c.back = 0; c.ai = { lane: c.x, th: r() * 0.2, slow: 0, go: Math.max(0.02, 0.28 - 0.18 * c.p.skill + gauss(r) * 0.06) }; });
    this.floor = (x, z) => { const D = -z; for (const f of this.floors) if (D >= f[2] && D <= f[3] && x >= f[0] - 0.12 && x <= f[1] + 0.12) return 0; return -999; };
  }
  wallX(o, t) { const s = Math.sin(o.f + t * o.s) * o.a; return [-3.7 + s, 3.7 + s]; }
  // pistões: 4 por fila, de cada vez descem dois. Devolve 0 em cima e 1 em baixo
  stomp(o, i, t) { const p = G.mod((t + o.f + (i % 2) * o.p / 2) / o.p, 1); return p < 0.62 ? 0 : p < 0.68 ? (p - 0.62) / 0.06 : p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2; }
  ballX(o, t) { return Math.sin(o.f + t * o.s) * o.a; }
  think(c, dt) {
    const a = c.ai, s = c.sk, r = this.r, D = -c.z, e = 1 - s;
    if (this.t < a.go) return NONE;
    if (D > this.goal + 2) return { mx: 0, mz: D < this.goal + 4 + (c.id % 5) ? -0.6 : 0 };
    let mz = -1, hit = false; a.th -= dt;
    const sec = this.secs.find(q => D + 3 >= q.d0 && D < q.d1), key = sec ? sec.d0 + '/' + c.falls : '-';
    if (a.key !== key) { a.key = key; a.err = gauss(r) * (0.05 + 0.3 * e); a.lane = sec && sec.k === 'planks' ? [-4.6, 0, 4.6].sort((p, q) => Math.abs(p - c.x) - Math.abs(q - c.x))[r() < 0.72 ? 0 : 1] : clamp(c.x + gauss(r) * 2, -5, 5); a.w = r() * 6; }
    if (sec && sec.k === 'balls') a.lane = clamp(a.lane, -2.4, 2.4);
    if (sec && sec.k === 'gaps') a.lane = clamp(a.lane, -4, 4);
    let gx = a.lane, wob = Math.sin(this.t * 2.1 + a.w) * e * (sec && sec.k === 'planks' ? 0.85 : 0.5);
    const n = this.obs.find(o => o.d > D - 0.6 && o.d - D < 9);
    if (n && n.k === 'wall') {
      const near = n.d - D;
      if (a.th <= 0) {
        a.th = 0.1 + 0.25 * e; const xs = this.wallX(n, this.t + Math.max(0, near - 1) / PHYS.speed + a.err); let best = 1e9;
        for (let x = -6.3; x <= 6.3; x += 0.7) { const cl = Math.min(...xs.map(b => Math.abs(b - x))); const cost = Math.abs(x - c.x) + (cl < n.w / 2 + 0.55 ? 40 : 0); if (cost < best) { best = cost; a.gx = x; } }
      }
      gx = a.gx ?? gx; if (near < 1.9 && near > 0 && Math.abs(gx - c.x) > 0.9) mz = -0.25;
    } else if (n && n.k === 'ball') {
      const near = n.d - D; if (near > 0.9 && near < 3.4) { const bx = this.ballX(n, this.t + near / PHYS.speed + a.err); if (Math.abs(bx - c.x) < 1.75 && a.slow < 1.4) { mz = near < 2.2 ? 0 : -0.5; a.slow += dt; } } else a.slow = 0;
    }
    else if (n && n.k === 'stomp') { const near = n.d - D; if (near > 0.5) { if (a.stk !== n.d) { a.stk = n.d; a.serr = gauss(r) * (0.03 + 0.3 * e); } const i = clamp(Math.floor((c.x + 7) / 3.5), 0, 3); gx = X4[i]; const T0 = this.t + (near - 1.6) / PHYS.speed + a.serr, bad = [0, 0.16, 0.32, 0.46].some(q => this.stomp(n, i, T0 + q) > 0.02); if (near < 3.4 && bad) mz = near < 2.4 ? 0.1 : -0.15; } }
    for (const o of this.obs) if (o.k === 'sweep' && Math.abs(o.d - D) < 8.4) {
      const x = c.x - o.x, z = c.z + o.d, R = Math.hypot(x, z);
      if (R < 2.2) gx = x >= 0 ? 3 : -3; else if (Math.abs(c.x) < 2 && D < o.d) gx = c.x >= 0 ? 3 : -3;
      if (R < o.R + 0.7) { const tti = this.tti(o, x, z); if (tti > 0.5) a.arm = 0.36 + gauss(r) * (0.02 + 0.13 * e); if (tti < (a.arm ?? 0.36) && tti > 0.02) hit = true; }
    }
    for (const g of this.gaps) { const k = g[0] - D; if (k > -1 && k < 5) { if (a.gap !== g[0] + '/' + c.falls) { a.gap = g[0] + '/' + c.falls; a.at = 0.75 + gauss(r) * (0.15 + 0.75 * e); } if (k < a.at) hit = true; } }
    return { mx: clamp((gx + wob - c.x) * 1.6, -1, 1), mz, hit: hit && c.ground || hit && c.air < 0.1 };
  }
  tti(o, x, z) { const f = Math.atan2(z, x), A = o.a + o.w * this.t; return (o.w > 0 ? mod(f - A, Math.PI) : mod(A - f, Math.PI)) / Math.abs(o.w); }
  // recomeça no último sítio seguro, mas nunca debaixo do rolo
  back(c) { let d = Math.max(c.cp, this.rd + 6.5), x = clamp(c.lx || 0, -4, 4); for (let i = 0; i < 60 && this.floor(x, -d) < -99; i++) { if (this.floor(0, -d) > -99) { x = 0; break; } d += 0.4; } c.x = x; c.z = -d; c.y = 2.2; c.vx = c.vy = c.vz = 0; c.stun = 0; c.safe = 0.9; c.ground = false; keep(c); }
  pos(c) { const p = this.prog(c); return 1 + this.cs.reduce((n, o) => n + (this.prog(o) > p ? 1 : 0), 0); }
  prog(c) { return c.fin ? 1e4 - c.fin : c.out ? -1e4 + this.fell.indexOf(c.id) : -c.z; }
  step(dt, inputs) {
    this.t += dt; this.prd = this.rd; if (this.t > 2 && !this.done && this.rd < this.goal - 4) this.rd += Math.min(6.3, 4.3 + this.t * 0.07) * dt;
    for (const c of this.cs) {
      keep(c); c.falls = c.falls || 0;
if (c.out) continue; if (c.back > 0) { c.back -= dt; if (c.back <= 0) this.back(c); continue; }
      const inp = c.fin ? this.think(c, dt) : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE;
      move(c, inp, dt, this.floor);
      if (c.fin && c.z < -this.goal - 1.5) c.happy = true;
      if (c.y < -9) { c.falls++; c.back = 0.35; c.lx = c.x; continue; }
      const D = -c.z; if (!c.fin && D < this.rd + 0.3) { c.out = c.flat = true; c.y = 0; this.fell.push(c.id); continue; }
      for (const s of this.secs) if (c.ground && D > s.d0 + 0.5 && s.d0 + 0.5 > c.cp) c.cp = s.d0 + 0.5;
      for (const o of this.obs) this.hit(c, o, D, dt);
      if (!c.fin && D >= this.goal) { c.fin = this.fin.length + 1; c.time = this.t; this.fin.push(c.id); }
    }
    separate(this.cs);
if (!this.done && (this.fin.length >= this.q || this.cs.length - this.fell.length <= this.q && this.cs.length > this.q || !this.cs.some(c => !c.fin && !c.out) || this.t > 100)) { this.done = true; const rest = this.cs.filter(c => !c.fin && !c.out).sort((a, b) => a.z - b.z).map(c => c.id); this.ranking = this.fin.concat(rest, this.fell.slice().reverse()); this.ranking.forEach((id, i) => { const c = this.cs.find(c => c.id === id); if (i < this.q && !c.out) c.happy = true; }); }
  }
  hit(c, o, D, dt) {
    if (Math.abs(o.d - D) > 8) return;
    if (o.k === 'wall') {
      if (c.y > 2.6) return; const xs = this.wallX(o, this.t), v = Math.cos(o.f + this.t * o.s) * o.a * o.s, hw = o.w / 2 + PHYS.r, hd = 0.5 + PHYS.r;
      for (const x of xs) { const dx = c.x - x, dz = c.z + o.d; if (Math.abs(dx) < hw && Math.abs(dz) < hd) { const px = hw - Math.abs(dx), pz = hd - Math.abs(dz); if (px < pz) { c.x += Math.sign(dx) * px; c.vx = Math.sign(dx) * Math.max(0, v * Math.sign(dx)); } else { c.z += Math.sign(dz) * pz; c.vz = 0; c.x += v * dt * 0.5; } } }
    } else if (o.k === 'sweep') {
      const x = c.x - o.x, z = c.z + o.d, R = Math.hypot(x, z);
      if (R < 0.7 + PHYS.r) { const k = (0.7 + PHYS.r) / (R || 0.01); c.x = o.x + x * k; c.z = -o.d + z * k; }
      if (c.y < 0.55 && R < o.R + 0.3) { const A = o.a + o.w * this.t, off = Math.abs(-x * Math.sin(A) + z * Math.cos(A)); if (off < 0.5) { const s = Math.sign(o.w), tx = -z / R * s, tz = x / R * s; knock(c, tx * 8.5, 4.5, tz * 8.5, 0.55); } }
    } else if (o.k === 'stomp') {
      if (Math.abs(o.d - D) > 1.6 + PHYS.r * 0.5 || c.y > 1.5) return; const i = clamp(Math.floor((c.x + 7) / 3.5), 0, 3), h = this.stomp(o, i, this.t), h0 = this.stomp(o, i, this.t - dt); if (Math.abs(c.x - X4[i]) < 1.6 && h > 0.7 && h >= h0 && c.stun <= 0) { if (knock(c, (c.x - X4[i]) * 2, 7, 7.5, 0.75)) c.squish = true; }
    } else if (o.k === 'ball') {
      const bx = this.ballX(o, this.t), dx = c.x - bx, dz = c.z + o.d; if (c.y < 2 && Math.hypot(dx, dz) < o.r + PHYS.r * 0.75) { const v = Math.cos(o.f + this.t * o.s) * o.a * o.s; knock(c, Math.sign(v || 1) * 9, 4.5, dz > 0 ? 3 : -1, 0.5); }
    }
  }
}

// 7. Corrida de carros --------------------------------------------------------
// Aceleram sozinhos. Vira-se, trava-se e derrapa-se: quanto mais longa a derrapagem, maior o turbo.
// No fim de cada volta saem os últimos, e quem vem com turbo faz rodopiar quem não vem.
// pts: [x, z, altura]. open: troços sem parede. gap: salto [onde, metros]. Os números inteiros são os pontos da lista.
const TRACKS = [
  { name: 'Oito', pts: [[0, 40, 0], [0, 6, 0], [0, -32, 0], [12, -58, 0], [40, -68, 1.5], [62, -50, 4.8], [52, -24, 8], [20, -13, 10], [-14, -13, 10], [-46, -22, 8.2], [-72, -14, 4.5], [-80, 12, 1.2], [-62, 32, 0], [-52, 56, 0], [-54, 84, 0], [-28, 98, 0], [-4, 80, 0]], open: [[9.2, 10.4]], gap: [8.25, 9], balls: [[2.3, 1.2], [12.7, 1.5]], pads: [[0.7, -3.6], [4.9, 2], [7.5, 0], [11.6, 3], [15.7, -3]] },
  { name: 'Caracol', pts: [[0, 44, 0], [0, 6, 0], [6, -34, 0], [32, -58, 1.4], [66, -54, 4.6], [82, -28, 7.4], [66, -4, 8], [38, 6, 7], [32, 30, 5], [54, 46, 2.6], [82, 56, 0.8], [86, 86, 0], [58, 102, 0], [24, 96, 0], [4, 76, 0]], open: [[3.7, 4.9]], gap: [6.5, 9], balls: [[1.7, 1.3], [10.3, 1.5]], pads: [[0.6, 3.4], [3.3, -2], [6.05, 0], [8.7, 2.5], [12.4, -3]] },
];
const HW = 7.6;
const makeTrack = (def, flip) => {
  const P = def.pts.map(p => [p[0] * flip, p[1], p[2]]), n = P.length, raw = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n; i++) for (let j = 0; j < 40; j++) { const q = [-1, 0, 1, 2].map(k => P[mod(i + k, n)]), t = j / 40; raw.push([0, 1, 2].map(k => cr(q[0][k], q[1][k], q[2][k], q[3][k], t)).concat(i + t)); }
  let L = 0; const cum = raw.map((p, i) => { const b = raw[(i + 1) % raw.length], l = L; L += Math.hypot(b[0] - p[0], b[1] - p[1]); return l; }), N = Math.round(L), S = []; let k = 0;
  for (let i = 0; i < N; i++) { const d = i * L / N; while (k < raw.length - 1 && cum[k + 1] <= d) k++; const a = raw[k], b = raw[(k + 1) % raw.length], t = (d - cum[k]) / (((k + 1 < raw.length ? cum[k + 1] : L) - cum[k]) || 1), m = a[3] + t / 40; S.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: Math.max(0, a[2] + (b[2] - a[2]) * t), m }); }
  const idx = m => S.findIndex(s => s.m >= m), at = i => S[mod(i, N)], [gm, gl] = def.gap, g0 = idx(gm);
  // rampa antes do salto: sobe 1,5 m em 10 m, e a pista recomeça um pouco mais abaixo
  for (let i = 0; i <= 10; i++) at(g0 - 10 + i).y += 1.5 * (i / 10) ** 2; for (let i = 1; i < gl; i++) at(g0 + i).gap = true; for (let i = 0; i < 12; i++) at(g0 + gl + i).y -= 0.5 * (1 - i / 12) ** 2;
  S.forEach((s, i) => { const a = at(i - 1), b = at(i + 1), l = Math.hypot(b.x - a.x, b.z - a.z); s.tx = (b.x - a.x) / l; s.tz = (b.z - a.z) / l; s.nx = -s.tz; s.nz = s.tx; s.dy = b.gap ? s.y - a.y : a.gap ? b.y - s.y : (b.y - a.y) / l; s.h = Math.atan2(s.tx, -s.tz); s.open = def.open.some(o => s.m >= o[0] && s.m <= o[1]); });
  S.forEach((s, i) => { s.k = angle(at(i + 3).h - at(i - 3).h) / 6; });
  // curvas inclinadas para dentro; planas na partida e no salto
  const flat = i => clamp(Math.min(Math.abs(mod(i - g0 - gl / 2 + N / 2, N) - N / 2) / 14 - 1, Math.abs(mod(i + N / 2, N) - N / 2) / 12 - 1), 0, 1);
  S.forEach((s, i) => { let b = 0; for (let j = -9; j <= 9; j++) b += at(i + j).k; s.b = -clamp(b / 19 * 3.4, -0.17, 0.17) * flat(i); });
  return { S, N, name: def.name, gap: [g0, gl], balls: def.balls.map(([m, w], i) => ({ i: idx(m), w, f: i * 2 })), pads: def.pads.map(([m, o]) => ({ i: idx(m), o: o * flip })) };
};
const MADE = [], track = i => MADE[i] || (MADE[i] = Object.assign(makeTrack(TRACKS[i >> 1], i & 1 ? -1 : 1), { id: i }));
class Kart {
  constructor(ps, q, r) {
    this.kind = 'kart'; this.q = q; this.r = r; this.t = 0; this.done = false; this.fin = []; this.fell = []; this.laps = 3; this.hw = HW; this.tr = track(r() * 4 | 0); const { S, N } = this.tr, E = Math.max(0, ps.length - q), e = Math.round(E * 0.4); this.cuts = [e, e, E - 2 * e];
    const o = G.shuffle(ps, r), h = o.findIndex(p => !p.bot), me = Math.min(o.length - 1, 8); if (h >= 0) [o[h], o[me]] = [o[me], o[h]];
    this.cs = o.map((p, i) => { const row = Math.floor(i / 4), k = N - 6 - row * 4 - (i % 4), s = S[k], l = (i % 4 - 1.5) * 3.1, c = body(p, s.x + s.nx * l, s.z + s.nz * l); c.sk = form(p, r); c.y = c.py = s.y; c.face = c.pf = s.h; c.i = k; c.d = k - N; c.v = 0; c.ch = 0; c.boost = 0; c.spin = 0; c.lap = 0; c.dr = 0; c.lat = l; c.pitch = c.roll = 0; c.ai = { lane: l * 0.9, th: r() * 0.5, go: Math.max(0.02, 0.3 - 0.2 * p.skill + gauss(r) * 0.06), e: 0 }; return c; });
  }
  floor(x, z) { return 0; }
  ballAt(b, t) { const s = this.tr.S[b.i], o = Math.sin(b.f + t * b.w) * (HW - 1.9); return { x: s.x + s.nx * o, z: s.z + s.nz * o, y: s.y + s.b * o, o, v: Math.cos(b.f + t * b.w) }; }
  prog(c) { return c.fin ? 1e5 - c.fin : c.out ? -1e5 + this.fell.indexOf(c.id) : c.d; }
  pos(c) { const p = this.prog(c); return 1 + this.cs.reduce((n, o) => n + (this.prog(o) > p ? 1 : 0), 0); }
  // até que lugar se passa esta volta
  safe(c) { let n = this.cs.length; for (let i = 0; i <= Math.min(c.lap, 2); i++) n -= this.cuts[i]; return n; }
  think(c, dt) {
    const a = c.ai, s = c.sk, e = 1 - s, r = this.r, { S, N } = this.tr; if (this.t < a.go) return { idle: true }; a.th -= dt; const M = HW - 1.7;
    if (a.th <= 0) { a.th = 0.5 + r() * 0.8; a.lane = clamp(a.lane * 0.7 + gauss(r) * 2.4, -M, M); a.e = gauss(r) * 0.15 * e; const o = this.cs.find(o => o !== c && !o.out && G.mod(o.i - c.i, N) < 9 && Math.abs(o.lat - c.lat) < 1.6 && o.v < c.v - 0.6); if (o) { const l = o.lat > 0 ? o.lat - 3.2 : o.lat + 3.2; a.lane = clamp(l, -M, M); a.th = 0.9; } }
    let lane = a.lane; const n = S[G.mod(c.i + 13, N)], cut = clamp(n.k * 40, -1, 1) * (1.6 + 3 * s); lane += cut; for (const p of this.tr.pads) { const d = G.mod(p.i - c.i, N); if (d < 24 && Math.abs(p.o - c.lat) < 2 + 3 * s) lane = p.o; } for (const b of this.tr.balls) { const d = G.mod(b.i - c.i, N); if (d < 24 && d > 0) { const bo = this.ballAt(b, this.t + d / 21 + a.e * 2).o; lane = bo > 0 ? -4 : 4; } }
    const jump = G.mod(this.tr.gap[0] - c.i, N) < 16; lane = clamp(lane, -M, M); if (jump) lane = clamp(lane, -4, 4);
    const q = S[G.mod(c.i + Math.round(5 + c.v * 0.36), N)], tx = q.x + q.nx * lane - c.x, tz = q.z + q.nz * lane - c.z, err = angle(Math.atan2(tx, -tz) - c.face) + a.e, far = S[G.mod(c.i + 9, N)], sharp = Math.abs(far.k);
    let hold = !!c.dr; if (!c.dr) { if (sharp > 0.036 && Math.abs(err) > 0.13 && !jump && a.dk !== Math.floor(c.d / 25)) { a.dk = Math.floor(c.d / 25); if (r() < 0.25 + 0.75 * s) hold = true; } } else if (jump || Math.abs(far.k) < 0.02 && c.ch > 0.5 || Math.sign(err) !== c.dr && Math.abs(err) > 0.22) hold = false;
    const slow = Math.abs(err) > 0.85 || c.v > 18.6 + 2.6 * s && r() < e * 0.5; return { mx: clamp(err * 2.8, -1, 1), mz: Math.abs(err) > 1.2 && c.v > 9 ? 1 : 0, lift: slow, hold };
  }
  step(dt, inputs) {
    this.t += dt; const { S, N, gap } = this.tr, live = this.cs.filter(c => !c.out), W = this.hw;
    for (const c of this.cs) if (c.out) { keep(c); const s = S[c.i]; c.v *= Math.exp(-dt * 1.6); c.vx = s.tx * c.v; c.vz = s.tz * c.v; c.boost = c.dr = 0; } // sem corda: o carro fica onde está
    for (const c of live) {
      keep(c); c.stun = 0; c.bump = c.bump || 0;
      if (c.back > 0) { c.back -= dt; if (c.back <= 0) { let i = c.i; const g = mod(i - gap[0] + 4, N); if (g < gap[1] + 8) i = mod(gap[0] + gap[1] + 4, N); c.d += mod(i - c.i, N); c.i = i; const s = S[i]; c.x = s.x; c.z = s.z; c.y = s.y + 1.2; c.vx = c.vz = c.vy = 0; c.v = 0; c.face = s.h; c.dr = c.ch = 0; c.ground = false; c.fall = false; c.spin = 0; c.safe = 1.2; keep(c); } continue; }
      const inp = this.done && !c.fin ? { idle: true } : c.fin || c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE; this.drive(c, inp, dt);
      const s0 = c.i; let b = 1e9, bi = c.i; for (let j = -5; j <= 8; j++) { const k = mod(c.i + j, N), s = S[k], d = (s.x - c.x) ** 2 + (s.z - c.z) ** 2; if (d < b) { b = d; bi = k; } } c.i = bi; c.d += mod(bi - s0 + N / 2, N) - N / 2;
      const s = S[c.i], lat = c.lat = (c.x - s.x) * s.nx + (c.z - s.z) * s.nz, along = (c.x - s.x) * s.tx + (c.z - s.z) * s.tz, fy = s.y + s.dy * along + s.b * lat, dh = angle(c.face - s.h), ch = Math.cos(dh), sh = Math.sin(dh);
      if (!c.fall && Math.abs(lat) > W - 0.95 && !s.open) { const sg = Math.sign(lat), o = Math.abs(lat) - (W - 0.95); c.x -= s.nx * sg * o; c.z -= s.nz * sg * o; const vn = (c.vx * s.nx + c.vz * s.nz) * sg; if (vn > 0) { c.vx -= s.nx * sg * vn * 1.3; c.vz -= s.nz * sg * vn * 1.3; if (vn > 3) { c.bump = Math.max(c.bump, vn * 0.6); c.vx *= 0.87; c.vz *= 0.87; c.wall = vn; } } }
      if (s.open && Math.abs(lat) > W + 0.2 || s.gap && c.y < fy - 2.2 || !s.gap && !c.ground && c.y < fy - 1.3) c.fall = true;
      if (c.fall) { c.ground = false; c.vy -= 24 * dt; c.y += c.vy * dt; if (c.y < s.y - 10) { c.back = 0.45; c.falls = (c.falls || 0) + 1; } continue; }
      c.vy -= 24 * dt; c.y += c.vy * dt;
      if (!s.gap && c.y <= fy + (c.ground ? 0.25 : 0)) { if (!c.ground && c.vy < -3.5) { c.land = 0.2; c.landed = -c.vy; } c.y = fy; c.vy = (s.dy * ch + s.b * sh) * c.v; c.ground = true; } else c.ground = false;
      const kp = Math.min(1, dt * (c.ground ? 16 : 3)); c.pitch += ((c.ground ? s.dy * ch + s.b * sh : clamp(c.vy * 0.03, -0.3, 0.2)) - c.pitch) * kp; c.roll += ((c.ground ? s.b * ch - s.dy * sh : 0) - c.roll) * kp;
      for (const p of this.tr.pads) if (c.ground && Math.abs(mod(c.i - p.i + N / 2, N) - N / 2) < 2.5 && Math.abs(lat - p.o) < 1.9 && c.boost < 0.75) { c.boost = 0.95; c.fresh = true; }
      if (c.spin <= 0 && c.safe <= 0) for (const q of this.tr.balls) { const o = this.ballAt(q, this.t); if (Math.hypot(c.x - o.x, c.z - o.z) < 2.3 && Math.abs(c.y - o.y) < 2.4) { c.spin = 0.9; c.safe = 2; c.hurt = true; c.vx = c.vx * 0.3 + s.nx * o.v * 6; c.vz = c.vz * 0.3 + s.nz * o.v * 6; c.dr = c.ch = c.boost = 0; } }
      const lap = Math.floor(c.d / N); if (lap > c.lap) { c.lap = lap; c.lapped = true; if (lap >= this.laps && !c.fin) { this.fin.push(c.id); c.fin = this.fin.length; c.time = this.t; c.happy = true; } }
    }
    // corte: quando passam os que têm lugar, os que faltam ficam sem corda
    if (!this.done) for (let l = 1; l < this.laps; l++) if (this.cuts[l - 1] && this.cutAt !== l && !(this.cutAt > l)) { const ok = live.filter(c => c.lap >= l || c.fin).length; if (ok >= live.length - this.cuts[l - 1]) { this.cutAt = l; const rest = live.filter(c => c.lap < l && !c.fin).sort((a, b) => a.d - b.d); this.cutN = rest.length; for (const c of rest) { c.out = c.cut = true; this.fell.push(c.id); } } break; }
    // carros: cada um são dois círculos, à frente e atrás, para não se atravessarem
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j]; if (a.out || b.out || a.fall || b.fall || a.back > 0 || b.back > 0 || Math.abs(a.y - b.y) > 1.5 || Math.hypot(a.x - b.x, a.z - b.z) > 3.4) continue; const D = 1.78; let m = D, nx = 0, nz = 0; const af = [Math.sin(a.face), -Math.cos(a.face)], bf = [Math.sin(b.face), -Math.cos(b.face)];
      for (const p of [-0.72, 0.72]) for (const q of [-0.72, 0.72]) { const dx = b.x + bf[0] * q - a.x - af[0] * p, dz = b.z + bf[1] * q - a.z - af[1] * p, d = Math.hypot(dx, dz) || 0.01; if (d < m) { m = d; nx = dx / d; nz = dz / d; } } if (m >= D) continue;
      const o = (D - m) / 2, u = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; if (u <= 0) continue; const k = u * 0.72; a.vx -= nx * k; a.vz -= nz * k; b.vx += nx * k; b.vz += nz * k; if (u > 2) { a.bump = Math.max(a.bump, u * 0.7); b.bump = Math.max(b.bump, u * 0.7); }
      const A = a.boost > 0, B = b.boost > 0; if (A !== B && u > 2.5) { const w = A ? a : b, l = A ? b : a, g = A ? 1 : -1; if (l.safe <= 0 && l.spin <= 0) { l.spin = 0.55; l.safe = 2; l.hurt = true; l.dr = l.ch = 0; l.vx += nx * g * 4; l.vz += nz * g * 4; l.by = w.id; w.ram = l.id; } }
    }
    if (!this.done && (this.fin.length >= this.q || this.t > 150)) { this.done = true; this.ranking = this.fin.concat(live.filter(c => !c.fin && !c.out).sort((a, b) => b.d - a.d).map(c => c.id), this.fell.slice().reverse()); this.ranking.forEach((id, i) => { const c = this.cs.find(c => c.id === id); c.happy = i < this.q; }); }
  }
  drive(c, inp, dt) {
    c.boost = Math.max(0, c.boost - dt); c.spin = Math.max(0, c.spin - dt); c.safe = Math.max(0, c.safe - dt); c.land = Math.max(0, c.land - dt); const st = c.spin > 0 ? 0 : clamp(inp.mx || 0, -1, 1), fx = Math.sin(c.face), fz = -Math.cos(c.face); let u = c.vx * fx + c.vz * fz, l = -c.vx * fz + c.vz * fx; c.st = (c.st || 0) + (st - (c.st || 0)) * Math.min(1, dt * 9);
    if (inp.hold && !c.dr && Math.abs(st) > 0.25 && u > 8 && c.ground && c.spin <= 0) { c.dr = Math.sign(st); c.ch = 0; c.drifted = true; }
    if (c.dr && (!inp.hold || u < 6 || c.spin > 0)) { if (c.ch > 0.45 && c.spin <= 0) { c.boost = Math.max(c.boost, c.ch > 1.15 ? 1.5 : 0.7); c.turbo = c.ch > 1.15 ? 2 : 1; } c.dr = 0; c.ch = 0; }
    if (c.dr && c.ground) c.ch = Math.min(1.6, c.ch + dt * (0.75 + 0.35 * st * c.dr));
    let rate = c.dr ? c.dr * 1.5 + st * 0.9 : st * 1.42; rate *= clamp(u / 9, -1, 1); c.face += rate * dt * (c.ground ? 1 : 0.4); c.yaw = rate;
    let near = false; for (const o of this.cs) if (o !== c && !o.fall && !o.out) { const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, s = Math.abs(-dx * fz + dz * fx); if (f > 1.8 && f < 12 && s < 1.4) { near = true; break; } } c.draft = clamp((c.draft || 0) + (near && u > 12 ? dt * 1.2 : -dt * 1.1), 0, 1);
    const idle = inp.idle || c.spin > 0, brake = (inp.mz || 0) > 0.5, vm = idle ? 0 : brake ? (u > 1 ? 0 : -4) : 21 * (inp.lift ? 0.9 : 1) + (c.boost > 0 ? 7 : 0) + c.draft * 2.6 - (c.dr ? 1.2 : 0) - Math.abs(st) * 0.5, acc = brake ? 28 : idle ? 10 : u > vm ? 9 : c.boost > 0 ? 32 : u < 11 ? 17 : 9;
    if (c.ground) { u += clamp(vm - u, -acc * dt, acc * dt); l *= Math.exp(-dt * (c.dr ? 2.4 : c.spin > 0 ? 2 : 9)); }
    const vx = fx * u - fz * l, vz = fz * u + fx * l; c.vx = vx; c.vz = vz; c.v = Math.hypot(vx, vz); c.x += vx * dt; c.z += vz * dt; // a velocidade lateral vem de a frente ter virado e o corpo não
  }
}
G.ROUNDS = { race: Race, kart: Kart, light: Light, star: Star, bomb: Bomb, brake: Brake, press: Press };
}
