// Uma partida: 20 jogadores, pote, apostas, voto e final.
{
const C = G.CFG;
G.makeBots = (n, r) => { const names = G.shuffle(G.NAMES, r), b = C.botSkill; return Array.from({ length: n }, (_, i) => ({ id: i + 1, name: names[i], bot: true, skill: G.clamp(b.mean + G.gauss(r) * b.sd, b.min, b.max), pos: [] })); };
G.Match = class {
  constructor(me, seed, last) {
    this.r = G.rng(seed); this.order = C.order || G.draw(this.r, last); this.players = [{ id: 0, name: 'Tu', bot: false, skill: 0.5, pos: [], ...me }, ...G.makeBots(C.players - 1, this.r)];
    this.pot = C.players * C.entry; this.alive = this.players.map(p => p.id); this.places = {}; this.bets = []; this.i = 0; this.over = null; this.round = null;
  }
  p(id) { return this.players[id]; }
  get kind() { return this.order[this.i]; }
  start() { this.passes = C.stages[C.stages.length - this.order.length + this.i][1]; return this.round = new G.ROUNDS[this.kind](this.alive.map(i => this.p(i)), this.passes, this.r); }
  finish() {
    const rk = this.round.ranking, q = this.passes; rk.forEach((id, i) => this.p(id).pos.push(i + 1));
    const out = rk.slice(q); out.forEach((id, i) => this.places[id] = q + i + 1); this.alive = rk.slice(0, q); this.i++;
    if (this.kind) for (const id of out) if (this.p(id).bot) this.botBet(id); // os eliminados apostam entre rondas
    if (!this.kind) { this.places[this.alive[0]] = 1; this.settle(this.alive); }
    return out;
  }
  botBet(id) {
    const w = this.alive.map(i => { const q = this.p(i).pos; return 1 / (1.5 + q.reduce((a, b) => a + b, 0) / q.length); }); let x = this.r() * w.reduce((a, b) => a + b, 0), k = 0; while (k < w.length - 1 && (x -= w[k]) > 0) k++;
    this.bet(id, this.alive[k], 10 * (1 + Math.floor(this.r() * 5)));
  }
  bet(by, on, stake) {
    if (this.over || this.alive.includes(by) || !this.alive.includes(on) || this.bets.some(b => b.by === by) || !(stake > 0 && stake <= C.betMax) || stake % 1) return false;
    this.bets.push({ by, on, stake, alive: this.alive.length }); return true;
  }
  estimate(on, stake) { const n = this.alive.length, all = this.bets.concat({ by: -1, on, stake, alive: n }); return G.settleBets(all, on).pay.find(p => p.by === -1).coins; }
  needsVote() { return C.vote && this.i === this.order.length - 1 && !this.votes; }
  vote(mine) { // true = dividir. Basta um querer jogar para haver final.
    this.votes = {}; for (const id of this.alive) { const p = this.p(id); this.votes[id] = p.bot ? this.r() < 0.85 - 0.45 * p.skill : !!mine; }
    if (this.alive.every(id => this.votes[id])) { this.alive.forEach(id => this.places[id] = 1); this.settle(this.alive); return true; } return false;
  }
  settle(ws) {
    const prize = ws.length === 1 ? [{ by: ws[0], coins: this.pot }] : G.shareOut(this.pot, ws.map(by => ({ by, w: 1 })));
    this.over = { winners: ws, split: ws.length > 1, prize, bets: G.settleBets(this.bets, ws.length === 1 ? ws[0] : null) };
  }
  coinsFor(id) { const f = l => l.filter(p => p.by === id).reduce((s, p) => s + p.coins, 0); return { prize: f(this.over.prize), bets: f(this.over.bets.pay) }; }
  // Resolve o resto sem desenhar, com as mesmas regras e a mesma física.
  playOut(mine = true) {
    while (!this.over) {
      if (this.needsVote() && this.vote(mine)) break;
      if (!this.round || this.round.done) this.start();
      let n = 0; while (!this.round.done && n++ < 60 * 200) this.round.step(1 / 60, {});
      if (!this.round.done) throw Error('ronda sem fim: ' + this.round.kind);
      this.finish();
    } return this.over;
  }
};
}
