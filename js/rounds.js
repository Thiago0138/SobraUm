// As cinco provas. Cada uma é uma simulação pura: step(dt, inputs) e, no fim, ranking (do melhor para o pior).
{
const { clamp, gauss, mod, body, keep, move, separate, knock, PHYS } = G;
const NONE = {};
const rankBy = (cs, f) => cs.slice().sort((a, b) => f(a) - f(b)).map(c => c.id);

// 1. Corrida ---------------------------------------------------------------
const SECTIONS = {
  walls: (d, r) => ({ len: 27, floors: [[-7, 7, 0, 27]], obs: [6, 13, 20].map((o, i) => ({ k: 'wall', d: d + o, w: 3.6, a: 3.1, s: 1.15 + 0.2 * i + r() * 0.2, f: r() * 6.28, two: true })) }),
  sweep: (d, r) => { const s = r() < 0.5 ? 1 : -1; return { len: 31, floors: [[-7, 7, 0, 31]], obs: [8.5, 22.5].map((o, i) => ({ k: 'sweep', d: d + o, x: 0, R: 6.7, w: (1.5 + 0.25 * i) * (i ? -s : s), a: r() * 3 })) }; },
  gaps: () => ({ len: 29, floors: [[-7, 7, 0, 6], [-6, 6, 9.3, 14], [-5, 5, 17.6, 22], [-7, 7, 25.6, 29]], obs: [] }),
  balls: (d, r) => ({ len: 28, floors: [[-7, 7, 0, 3], [-4.2, 4.2, 3, 25], [-7, 7, 25, 28]], obs: [7.5, 14, 20.5].map((o, i) => ({ k: 'ball', d: d + o, a: 4.4, s: 1.7 + 0.2 * i, f: r() * 6.28, r: 1.1 })) }),
  planks: () => ({ len: 24, floors: [[-7, 7, 0, 3.5], ...[-4.6, 0, 4.6].map(x => [x - 0.95, x + 0.95, 3.5, 20]), [-7, 7, 20, 24]], obs: [] }),
};
class Race {
  constructor(ps, q, r) {
    this.kind = 'race'; this.q = q; this.r = r; this.t = 0; this.done = false; this.fin = [];
    const kinds = G.shuffle(['walls', 'sweep', 'gaps', 'balls', 'planks'], r); kinds.push(kinds[Math.floor(r() * 4)]);
    this.floors = [[-7, 7, -8, 16]]; this.obs = []; this.gaps = []; this.secs = []; let d = 16;
    for (const k of kinds) {
      const s = SECTIONS[k](d, r); this.secs.push({ k, d0: d, d1: d + s.len });
      s.floors.forEach((f, i) => { this.floors.push([f[0], f[1], f[2] + d, f[3] + d]); if (k === 'gaps' && i) this.gaps.push([s.floors[i - 1][3] + d, f[2] + d]); });
      this.obs.push(...s.obs); d += s.len;
    }
    this.goal = d + 10; this.floors.push([-7, 7, d, d + 24]);
    const spots = G.shuffle(ps, r); const h = spots.findIndex(p => !p.bot); if (h >= 0) [spots[h], spots[4]] = [spots[4], spots[h]];
    this.cs = spots.map((p, i) => body(p, (i % 10 - 4.5) * 1.3, i < 10 ? 0 : 1.6));
    this.cs.forEach(c => { c.cp = 0; c.back = 0; c.ai = { lane: c.x, th: r() * 0.2, slow: 0, go: Math.max(0.02, 0.28 - 0.18 * c.p.skill + gauss(r) * 0.06) }; });
    this.floor = (x, z) => { const D = -z; for (const f of this.floors) if (D >= f[2] && D <= f[3] && x >= f[0] - 0.12 && x <= f[1] + 0.12) return 0; return -999; };
  }
  wallX(o, t) { const s = Math.sin(o.f + t * o.s) * o.a; return [-3.7 + s, 3.7 + s]; }
  ballX(o, t) { return Math.sin(o.f + t * o.s) * o.a; }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, r = this.r, D = -c.z, e = 1 - s;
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
    for (const o of this.obs) if (o.k === 'sweep' && Math.abs(o.d - D) < 8.4) {
      const x = c.x - o.x, z = c.z + o.d, R = Math.hypot(x, z);
      if (R < 2.2) gx = x >= 0 ? 3 : -3; else if (Math.abs(c.x) < 2 && D < o.d) gx = c.x >= 0 ? 3 : -3;
      if (R < o.R + 0.7) { const tti = this.tti(o, x, z); if (tti > 0.5) a.arm = 0.36 + gauss(r) * (0.02 + 0.13 * e); if (tti < (a.arm ?? 0.36) && tti > 0.02) hit = true; }
    }
    for (const g of this.gaps) { const k = g[0] - D; if (k > -1 && k < 5) { if (a.gap !== g[0] + '/' + c.falls) { a.gap = g[0] + '/' + c.falls; a.at = 0.75 + gauss(r) * (0.15 + 0.75 * e); } if (k < a.at) hit = true; } }
    return { mx: clamp((gx + wob - c.x) * 1.6, -1, 1), mz, hit: hit && c.ground || hit && c.air < 0.1 };
  }
  tti(o, x, z) { const f = Math.atan2(z, x), A = o.a + o.w * this.t; return (o.w > 0 ? mod(f - A, Math.PI) : mod(A - f, Math.PI)) / Math.abs(o.w); }
  step(dt, inputs) {
    this.t += dt;
    for (const c of this.cs) {
      keep(c); c.falls = c.falls || 0;
      if (c.back > 0) { c.back -= dt; if (c.back <= 0) { c.x = clamp(c.lx || 0, -4, 4); if (c.cp > 0 && this.floor(c.x, -c.cp) < -99) c.x = 0; c.z = -c.cp; c.y = 2.2; c.vx = c.vy = c.vz = 0; c.stun = 0; c.safe = 0.9; c.ground = false; keep(c); } continue; }
      const inp = c.fin ? this.think(c, dt) : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE;
      move(c, inp, dt, this.floor);
      if (c.fin && c.z < -this.goal - 1.5) c.happy = true;
      if (c.y < -9) { c.falls++; c.back = 0.35; c.lx = c.x; continue; }
      const D = -c.z; if (c.z > 7) { c.z = 7; c.vz = 0; }
      for (const s of this.secs) if (c.ground && D > s.d0 + 0.5 && s.d0 + 0.5 > c.cp) c.cp = s.d0 + 0.5;
      for (const o of this.obs) this.hit(c, o, D, dt);
      if (!c.fin && D >= this.goal) { c.fin = this.fin.length + 1; c.time = this.t; this.fin.push(c.id); }
    }
    separate(this.cs);
    if (!this.done && (this.fin.length >= this.q || this.t > 100)) { this.done = true; const rest = this.cs.filter(c => !c.fin); this.ranking = this.fin.concat(rankBy(rest, c => c.z)); }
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
    } else if (o.k === 'ball') {
      const bx = this.ballX(o, this.t), dx = c.x - bx, dz = c.z + o.d; if (c.y < 2 && Math.hypot(dx, dz) < o.r + PHYS.r * 0.75) { const v = Math.cos(o.f + this.t * o.s) * o.a * o.s; knock(c, Math.sign(v || 1) * 9, 4.5, dz > 0 ? 3 : -1, 0.5); }
    }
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

// 3. Ponte bamba (equilíbrio e empurrões) -------------------------------------
class Bridge {
  constructor(ps, q, r) {
    this.kind = 'bridge'; this.q = q; this.r = r; this.t = 0; this.done = false; this.W = 3.3; this.L = 12; this.tilt = this.ptilt = 0; this.f = [r() * 6.28, r() * 6.28]; this.fell = []; this.hist = [];
    this.half = 12; this.warn = 0; this.nextDrop = 13;
    const o = G.shuffle(ps, r), n = o.length; this.cs = o.map((p, i) => { const c = body(p, (i % 2 ? 1 : -1) * 1.1, (i - (n - 1) / 2) * 2.1); c.ai = { th: 0, gx: 0, gz: c.z, aim: 0 }; return c; });
    this.floor = (x, z) => Math.abs(z) <= this.half && Math.abs(x) <= this.W ? -x * Math.sin(this.tilt) : -999;
  }
  amp() { return Math.min(0.42, 0.07 + this.t * 0.0062); }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, r = this.r, e = 1 - s; a.th -= dt; a.aim -= dt;
    const lag = Math.floor((0.05 + 0.3 * e) * 60), T = this.hist[Math.max(0, this.hist.length - 1 - lag)] || 0;
    if (a.th <= 0) { a.th = 0.35 + r() * 0.8; a.gx = gauss(r) * (0.25 + 0.75 * e); const lim = Math.max(0.6, this.half - 1.7); a.gz = clamp(c.z * 0.85 + gauss(r) * 1.6, -lim, lim); a.lapse = r() < 0.03 + 0.1 * e ? 0.4 + r() * 0.4 : 0; }
    a.lapse = Math.max(0, (a.lapse || 0) - dt); if (a.lapse > 0) return NONE;
    const lim = this.half - (this.warn > 0 ? 2.6 : 0.5); if (Math.abs(c.z) > lim) a.gz = Math.sign(c.z) * (lim - 1);
    let mx = (a.gx - c.x) * 1.5 - T * 2.15 * (0.75 + 0.25 * s), mz = (a.gz - c.z) * 1.2, hit = false;
    if (c.cd <= 0 && a.aim <= 0) {
      let b = null, bd = 1.75; for (const o of this.cs) if (o !== c && !o.out && o.y > -0.5) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < bd) { bd = d; b = o; } }
      if (b) { const wx = b.x - c.x, wz = b.z - c.z, risk = Math.abs(b.x) + 0.5 * Math.sign(b.x * wx); if (risk > 1.1 + 0.6 * r()) { mx = wx * 1.6; mz = wz * 1.6; const f = Math.atan2(wx, -wz), er = Math.abs(mod(f - c.face + Math.PI, 6.2832) - Math.PI); if (er < 0.7) { hit = r() < 0.12 + 0.2 * s; if (hit) a.aim = 0.8 + r() * 2.2 * (1.3 - s); } } }
    }
    return { mx: clamp(mx, -1, 1), mz: clamp(mz, -1, 1), hit };
  }
  step(dt, inputs) {
    this.t += dt; this.ptilt = this.tilt; this.phalf = this.half;
    const A = this.done ? 0.05 : this.amp(); this.tilt += ((Math.sin(this.f[0] + this.t * 1.25) * 0.72 + Math.sin(this.f[1] + this.t * 2.05) * 0.38) * A - this.tilt) * Math.min(1, dt * 5); this.hist.push(this.tilt);
    if (!this.done && this.half > 2.1) { if (this.warn > 0) { this.warn -= dt; if (this.warn <= 0) { this.half -= 2; this.nextDrop = this.t + 3.6; } } else if (this.t > this.nextDrop) this.warn = 1.6; }
    for (const c of this.cs) {
      keep(c); if (c.gone) continue;
      const inp = this.done ? NONE : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE;
      move(c, inp, dt, this.floor, c.ground ? this.tilt * 15.5 : 0, 0, false);
      if (inp.hit && c.cd <= 0 && c.stun <= 0 && c.y > -0.8 && !this.done) {
        c.cd = 1.15; c.push = 0.28; c.shove = true; const fx = Math.sin(c.face), fz = -Math.cos(c.face);
        for (const o of this.cs) if (o !== c && !o.out) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d < 1.8 && (dx * fx + dz * fz) / (d || 1) > 0.45) knock(o, fx * 6.6, 2.4, fz * 6.6, 0.3); }
      }
      if (!this.done && !c.out && c.y < -2.2) { c.out = true; this.fell.push(c.id); if (this.cs.length - this.fell.length <= this.q) this.finish(); }
      if (c.y < -40) c.gone = true;
    }
    separate(this.cs);
    if (!this.done && this.t > 75) { const live = this.cs.filter(c => !c.out).sort((a, b) => Math.abs(b.x) - Math.abs(a.x)); while (this.cs.length - this.fell.length > this.q) { const c = live.shift(); c.out = true; this.fell.push(c.id); } this.finish(); }
  }
  finish() { this.done = true; const live = this.cs.filter(c => !c.out); live.forEach(c => c.happy = true); this.ranking = rankBy(live, c => Math.abs(c.x)).concat(this.fell.slice().reverse()); }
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

// 5. Final: o braço ------------------------------------------------------------
class Final {
  constructor(ps, q, r) {
    this.kind = 'final'; this.q = q; this.r = r; this.t = 0; this.done = false; this.R = 6.6; this.arm = 6.4; this.a = this.pa = Math.floor(r() * 3) * Math.PI / 3; this.dir = r() < 0.5 ? 1 : -1; this.w = 0; this.flip = 11 + r() * 4; this.fell = []; this.drops = [17, 30]; this.warn = 0;
    this.cs = ps.map(p => { const c = body(p, 0, 0); c.ai = { arm: 0.36 }; return c; });
    // lugares repartidos por igual, com a pessoa mais perto da câmara
    let n = 1; for (const c of this.cs) { const k = Math.PI / 2 + (!c.p.bot ? 0 : (this.cs.some(o => !o.p.bot) ? n++ : n++ - 1)) * 2 * Math.PI / this.cs.length; c.x = c.px = Math.cos(k) * 3.4; c.z = c.pz = Math.sin(k) * 3.4; c.face = Math.atan2(-c.x, c.z); }
    this.floor = (x, z) => Math.hypot(x, z) <= this.R ? 0 : -999;
  }
  tti(x, z) { const f = Math.atan2(z, x); return (this.w > 0 ? mod(f - this.a, Math.PI) : mod(this.a - f, Math.PI)) / Math.max(0.3, Math.abs(this.w)); }
  think(c, dt) {
    const a = c.ai, s = c.p.skill, e = 1 - s, r = this.r, R = Math.hypot(c.x, c.z) || 0.1; let hit = false;
    const T = this.tti(c.x, c.z); if (T > 0.42 && c.ground) a.arm = 0.36 + gauss(r) * (0.022 + 0.05 * e + 0.0007 * this.t);
    if (T < a.arm && T > 0.02) hit = true;
    const want = 3.1, lim = this.warn > 0 ? this.R - 2.2 : this.R - 1, goal = Math.min(want, lim), k = (goal - R) * 1.2, sp = Math.sin(this.t * 0.7 + c.id) * 0.22;
    return { mx: clamp(c.x / R * k - c.z / R * sp, -1, 1), mz: clamp(c.z / R * k + c.x / R * sp, -1, 1), hit: hit && c.ground };
  }
  step(dt, inputs) {
    this.t += dt; this.pa = this.a;
    if (this.t > this.flip) { this.dir *= -1; this.flip = this.t + 8 + this.r() * 5; }
    const goal = this.done || this.t < 1 ? 0 : this.dir * (1.45 + this.t * 0.056); this.w += clamp(goal - this.w, -5 * dt, 5 * dt); this.a += this.w * dt;
    if (this.warn > 0) { this.warn -= dt; if (this.warn <= 0) this.R -= 1.3; } else if (this.drops.length && this.t > this.drops[0]) { this.drops.shift(); this.warn = 2; }
    for (const c of this.cs) {
      keep(c); if (c.gone) continue; const inp = this.done ? NONE : c.p.bot ? this.think(c, dt) : inputs[c.id] || NONE;
      move(c, inp, dt, this.floor); const R = Math.hypot(c.x, c.z);
      if (R < 0.85 + PHYS.r && c.y > -1) { const k = (0.85 + PHYS.r) / (R || 0.01); c.x *= k; c.z *= k; }
      if (!this.done && c.y < 0.5 && c.y > -0.5 && R < this.arm + 0.3) { const off = Math.abs(-c.x * Math.sin(this.a) + c.z * Math.cos(this.a)); if (off < 0.45 && Math.abs(this.w) > 0.4) { const s = Math.sign(this.w), v = 8.5 + Math.abs(this.w); knock(c, -c.z / R * s * v + c.x / R * 3.5, 5, c.x / R * s * v + c.z / R * 3.5, 0.8); } }
      if (!this.done && !c.out && c.y < -2) { c.out = true; this.fell.push(c.id); if (this.cs.length - this.fell.length <= this.q) { this.done = true; const live = this.cs.filter(c => !c.out); live.forEach(c => c.happy = true); this.ranking = live.map(c => c.id).concat(this.fell.slice().reverse()); } }
      if (c.y < -40) c.gone = true;
    }
    separate(this.cs);
  }
}
G.ROUNDS = { race: Race, star: Star, bridge: Bridge, brake: Brake, final: Final };
}
