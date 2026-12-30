// Regras, moedas e física partilhadas. Sem DOM nem 3D, para poder correr em simulações.
var G = globalThis.G || (globalThis.G = {});
{
// ---- Tudo o que se afina facilmente está aqui ----
G.CFG = {
  players: 20,
  entry: 100,
  // cinco rondas: quantos entram e quantos passam
  stages: [[20, 14], [14, 9], [9, 5], [5, 3], [3, 1]],
  // provas que podem sair em cada ronda. Sorteia-se uma por ronda, sem repetir, e há sempre uma corrida
  pools: [
    ['race', 'hands', 'trains', 'coins'],
    ['kart', 'star', 'dodge', 'plate', 'coins', 'trains'],
    ['bomb', 'dodge', 'bump', 'plate', 'trains'],
    ['rope', 'bump', 'star', 'hands', 'bomb'],
    ['press', 'rope', 'bump', 'plate', 'hands'],
  ],
  vote: true,              // voto secreto antes da final
  betMax: 50,
  startCoins: 500,
  dailyBonus: 200,
  botSkill: { mean: 0.49, sd: 0.19, min: 0.05, max: 0.97 },
  searchSeconds: 7,
};

G.rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
G.gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());
G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
G.mod = (a, n) => ((a % n) + n) % n;

// ---- Moedas ----
// Aposta: { by, on, stake, alive }. Cada moeda vale tantas partes quantos os jogadores
// ainda em prova quando se apostou: acertar com 14 vivos é mais difícil do que com 3.
G.settleBets = (bets, winner) => {
  const total = bets.reduce((s, b) => s + b.stake, 0);
  const hits = winner == null ? [] : bets.filter(b => b.on === winner);
  if (!hits.length) return { total, refunded: true, pay: bets.map(b => ({ by: b.by, coins: b.stake })) };
  return { total, refunded: false, pay: G.shareOut(total, hits.map(b => ({ by: b.by, w: b.stake * b.alive }))) };
};
// Divide moedas inteiras sem perder nem criar nenhuma.
G.shareOut = (total, parts) => {
  const W = parts.reduce((s, p) => s + p.w, 0);
  const out = parts.map(p => { const x = total * p.w / W; return { by: p.by, coins: Math.floor(x), r: x - Math.floor(x) }; });
  let left = total - out.reduce((s, o) => s + o.coins, 0);
  for (const o of out.slice().sort((a, b) => b.r - a.r)) if (left-- > 0) o.coins++;
  return out.map(o => ({ by: o.by, coins: o.coins }));
};

// ---- Física dos bonecos (igual para toda a gente) ----
const P = G.PHYS = { speed: 7.2, accel: 40, air: 20, grav: 26, jump: 9.5, r: 0.42, coyote: 0.1, buffer: 0.13 };
G.body = (p, x, z) => ({ p, id: p.id, x, y: 0, z, vx: 0, vy: 0, vz: 0, face: 0, ground: true, air: 0, buf: 0, stun: 0, safe: 0, cd: 0, push: 0, land: 0, out: false, happy: false, px: x, py: 0, pz: z, pf: 0, ai: {} });
G.keep = c => { c.px = c.x; c.py = c.y; c.pz = c.z; c.pf = c.face; };
G.move = (c, inp, dt, floor, sx = 0, sz = 0, canJump = true) => {
  c.stun = Math.max(0, c.stun - dt); c.safe = Math.max(0, c.safe - dt);
  c.cd = Math.max(0, c.cd - dt); c.push = Math.max(0, c.push - dt); c.land = Math.max(0, c.land - dt);
  let mx = inp.mx || 0, mz = inp.mz || 0; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
  if (c.stun > 0) { mx = mz = 0; }
  const tx = mx * P.speed + sx, tz = mz * P.speed + sz;
  const a = (c.stun > 0 ? (c.ground ? 14 : 2) : c.ground ? P.accel : P.air) * dt;
  const dx = tx - c.vx, dz = tz - c.vz, d = Math.hypot(dx, dz);
  if (d <= a) { c.vx = tx; c.vz = tz; } else { c.vx += dx / d * a; c.vz += dz / d * a; }
  if (m > 0.15 && c.stun <= 0) { const f = Math.atan2(mx, -mz); let e = G.mod(f - c.face + Math.PI, 2 * Math.PI) - Math.PI; c.face += e * Math.min(1, dt * 14); }
  c.air = c.ground ? 0 : c.air + dt;
  c.buf = inp.hit && canJump ? P.buffer : Math.max(0, c.buf - dt);
  if (c.buf > 0 && c.stun <= 0 && (c.ground || (c.air < P.coyote && c.vy <= 0))) { c.vy = P.jump; c.ground = false; c.air = 1; c.buf = 0; c.jumped = true; }
  if (!c.ground) c.vy -= P.grav * dt;
  const ox = c.x, oz = c.z; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
  let f = floor(c.x, c.z);
  if (f > -99 && c.y < f - 0.4) { if (floor(ox, oz) < -99) { c.x = ox; c.z = oz; c.vx = c.vz = 0; } f = -999; } // parede do lado da plataforma
  if (f > -99 && c.y <= f + (c.ground ? 0.25 : 0) && c.vy <= 0.01) { if (!c.ground) c.land = 0.18; c.y = f; c.vy = 0; c.ground = true; } else if (c.ground) { c.ground = false; c.air = 0; }
};
G.separate = (cs) => {
  const D = P.r * 2;
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j]; if (a.out || b.out || Math.abs(a.y - b.y) > 1.3) continue;
    let dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 >= D * D) continue;
    let d = Math.sqrt(d2); if (d < 1e-4) { dx = 0.01 * (i - j); dz = 0.005; d = Math.hypot(dx, dz); }
    const k = (D - d) * .28 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; // são moles: enterram-se um no outro e fazem ricochete
    const nx = dx / d, nz = dz / d, u = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, j2 = (u > 0 ? u * .5 : 0) + (D - d) * .5; a.vx -= nx * j2; a.vz -= nz * j2; b.vx += nx * j2; b.vz += nz * j2; if (u > 3) { a.bump = Math.max(a.bump || 0, u); b.bump = Math.max(b.bump || 0, u); }
  }
};
G.knock = (c, vx, vy, vz, stun) => { if (c.safe > 0) return false; c.vx = vx; c.vy = vy; c.vz = vz; c.ground = false; c.air = 1; c.stun = stun; c.safe = stun + 0.45; c.hurt = true; return true; };

// Sorteio das provas. last: as da partida anterior, para a seguinte ser o mais diferente possível
G.draw = (r, last = []) => {
  let best = null, bs = 1e9; const { pools } = G.CFG;
  for (let i = 0, ok = 0; i < 200 && ok < 12; i++) {
    const o = []; for (const p of pools) { const f = p.filter(k => !o.includes(k)); o.push(f[Math.floor(r() * f.length)]); } if (!o.includes('race') && !o.includes('kart')) continue; ok++;
    const s = o.reduce((n, k, i) => n + (k === last[i] ? 2 : last.includes(k) ? 1 : 0), 0); if (s < bs) { bs = s; best = o; }
  }
  return best;
};

G.NAMES = ['Zeca', 'Faísca', 'Bolota', 'Tita', 'Mocho', 'Pipoca', 'Rufia', 'Nêspera', 'Quim', 'Trovão', 'Pastel', 'Lontra', 'Berlinde', 'Xavi', 'Caracol', 'Gina', 'Pantufa', 'Rolha', 'Tremoço', 'Kiko', 'Farófia', 'Vespa', 'Bisnaga', 'Dora', 'Pinhão', 'Turbo', 'Mel', 'Sardinha', 'Nico', 'Broa', 'Chispa', 'Lulu', 'Marreta', 'Figo', 'Pulga', 'Tomé'];
}
