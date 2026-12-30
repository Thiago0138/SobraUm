{
const C = G.CFG, $ = i => document.getElementById(i), ui = $('ui'), nf = n => n.toLocaleString('pt-PT', { useGrouping: 'always' }), coins = n => `<i class="coin"></i> ${nf(n)}`;
const hex = n => '#' + n.toString(16).padStart(6, '0'), wait = ms => new Promise(r => setTimeout(r, ms));
const INFO = {
  race: { name: 'Corrida', what: 'Chega à meta antes dos outros. Se caíres, voltas ao início desse troço.', pass: 'Passam os 14 primeiros.', act: 'Salta', keys: 'Setas ou WASD para correr, Espaço para saltar.', touch: 'Manípulo para correr, botão para saltar.', move: true },
  star: { name: 'Salta a estrela', what: 'Carrega assim que a estrela saltar da caixa. Se sair a lua ou o cato, não toques: queimas a tentativa.', pass: '3 tentativas. Passam as 9 melhores médias.', act: 'Já!', keys: 'Espaço ou clique.', touch: 'Toca em qualquer sítio.' },
  bridge: { name: 'Ponte bamba', what: 'A ponte inclina cada vez mais e vai perdendo tábuas nas pontas. Contraria a inclinação e empurra quem estiver perto da borda.', pass: 'Passam os últimos 5 em pé.', act: 'Empurra', keys: 'Setas ou WASD para andar, Espaço para empurrar em frente.', touch: 'Manípulo para andar, botão para empurrar.', move: true },
  brake: { name: 'Trava na borda', what: 'O carrinho arranca sozinho. Trava para parares o mais perto possível da borda, sem caíres. Cada tentativa tem uma velocidade diferente.', pass: '3 tentativas, conta a melhor. Passam 3.', act: 'Trava', keys: 'Espaço ou clique para travar.', touch: 'Toca para travar.' },
  final: { name: 'A final', what: 'Salta por cima do braço. Ele acelera, muda de sentido, e a arena vai encolhendo.', pass: 'O último em pé leva o jackpot todo.', act: 'Salta', keys: 'Setas ou WASD para andar, Espaço para saltar.', touch: 'Manípulo para andar, botão para saltar.', move: true },
};
const NEED = { games: ['partida', 'partidas'], finals: ['final jogada', 'finais jogadas'], wins: ['vitória', 'vitórias'] };

// ---- Carteira (guardada só neste browser) ----
const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const W = { coins: C.startCoins, skin: 'lata', games: 0, finals: 0, wins: 0, splits: 0, best: 0, bonus: '', pending: false };
try { Object.assign(W, JSON.parse(localStorage.getItem('sobraum.v1') || '{}')); } catch {}
const save = () => { try { localStorage.setItem('sobraum.v1', JSON.stringify(W)); } catch {} };
const owns = s => !s.need || W[s.need[0]] >= s.need[1], skin = () => { const s = G.SKINS.find(s => s.id === W.skin); return s && owns(s) ? s : G.SKINS[0]; };

const st = new G.Stage($('c')); let lobby = null, m = null, view = null, S = null, mode = 'menu', speed = 1, acc = 0, free = false, token = 0, stake = 20, pick = null, specName = null;
const show = (html, on = {}) => { ui.innerHTML = html; for (const k in on) { const e = $(k); if (e) e.addEventListener('click', on[k]); } };
const say = (t, ms = 900) => { const e = $('say'); e.textContent = t; e.classList.add('v'); clearTimeout(say.t); if (ms) say.t = setTimeout(() => e.classList.remove('v'), ms); };
const mkLobby = () => { lobby = new G.Lobby(st); view = S = null; };
const touch = matchMedia('(pointer:coarse)').matches; let usedTouch = touch;

// ---- Menu ----
function home() {
  token++; mode = 'menu'; m = null; $('hud').hidden = true; mkLobby(); lobby.setCoins(1300); lobby.hero(skin()); const poor = W.coins < C.entry, bonus = W.bonus !== day();
  show(`<section class="home"><div class="top"><div><h1>Sobra Um</h1><p>Entram 20, sai um com o jackpot.</p></div><div class="purse">${coins(W.coins)}</div></div>
  <div class="dock"><button class="go" id="play">${poor ? 'Treinar grátis' : 'Pesquisar'}</button>${bonus ? `<button id="bonus">Bónus diário: ${coins(C.dailyBonus)}</button>` : ''}<button id="skins">Bonecos</button><button id="help">Como se joga</button>
  <small>${poor ? 'Não tens moedas para a entrada. O treino não paga nem dá prémio.' : `Entrada: ${C.entry} moedas. Jackpot: ${nf(C.entry * C.players)}.`} ${W.games ? `${W.games} ${W.games === 1 ? 'partida' : 'partidas'}, ${W.wins} ${W.wins === 1 ? 'vitória' : 'vitórias'}, melhor lugar ${W.best}.º.` : 'Moedas fictícias, sem dinheiro real.'}</small></div></section>`,
  { play: () => search(poor), bonus: () => { W.coins += C.dailyBonus; W.bonus = day(); save(); G.snd.coin(); home(); }, skins, help });
}
function skins() {
  lobby.side = true;
  show(`<section class="card low side"><h2>Bonecos</h2><p class="soft">Só mudam o aspeto. Nenhum corre mais nem salta mais.</p><div class="skins">${G.SKINS.map(s => { const o = owns(s); return `<button id="s_${s.id}" class="${skin().id === s.id ? 'sel' : ''}" ${o ? '' : 'disabled'}><span class="sw">${[s.body, s.trim, s.hc].map(c => `<i style="background:${hex(c)}"></i>`).join('')}</span>${s.name}<small>${o ? (skin().id === s.id ? 'Escolhido' : 'Desbloqueado') : `${Math.min(W[s.need[0]], s.need[1])} de ${s.need[1]} ${NEED[s.need[0]][s.need[1] === 1 ? 0 : 1]}`}</small></button>`; }).join('')}</div><div class="row foot"><button class="go" id="back">Voltar</button></div></section>`,
  { back: home, ...Object.fromEntries(G.SKINS.filter(owns).map(s => ['s_' + s.id, () => { W.skin = s.id; save(); lobby.hero(s); G.snd.ok(); skins(); }])) });
}
function help() {
  show(`<section class="card wide"><h2>Como se joga</h2><ul class="list" style="grid-template-columns:1fr">${C.order.map((k, i) => `<li style="white-space:normal;display:block"><b>${INFO[k].name}</b> (${[20, 14, 9, 5, 3][i]} → ${C.passes[k]}). ${INFO[k].what}</li>`).join('')}</ul>
  <p><b>Pote:</b> os 20 pagam ${C.entry} moedas, bots incluídos. Antes da final, os 3 votam em segredo. Se todos quiserem dividir, o pote reparte-se. Basta um querer jogar para haver final. Dividir não conta como vitória.</p>
  <p><b>Apostas:</b> quem sai pode apostar até ${C.betMax} moedas em quem vai ganhar. Esse dinheiro vai para um pote à parte, repartido por quem acertar. Apostar mais cedo vale uma parte maior, porque é mais difícil acertar.</p><div class="row foot"><button class="go" id="back">Percebi</button></div></section>`, { back: home });
}

// ---- Pesquisa de sala ----
async function search(training) {
  const my = ++token; free = training; if (!free) { W.coins -= C.entry; W.pending = true; save(); } mode = 'menu'; lobby.happy = false; lobby.side = true; lobby.setCoins(0); lobby.fill = 0; lobby.rest.forEach(c => c.h = 0);
  m = new G.Match({ look: skin(), ...(G.debug.auto ? { bot: true, skill: G.debug.auto } : {}) }, G.debug.seed ?? (Math.random() * 1e9 | 0)); m.players.forEach(p => { if (p.id) p.look = G.botSkin(p.id + (m.r() * 90 | 0)); });
  show(`<section class="card low side"><h2 id="sT">À procura de sala…</h2><p class="big"><span id="sN">1</span> de 20</p><p class="soft" id="sI">Pote: <b id="sP">${C.entry}</b> moedas. Nesta versão, os outros 19 são bots.</p></section>`);
  lobby.setCoins(C.entry);
  for (let i = 1; i < 20; i++) { await wait(C.searchSeconds * 1000 / 19 * (0.5 + Math.random()) * (G.debug.fast ? 0.05 : 1)); if (my !== token) return; lobby.join(m.players[i].look, i - 1); lobby.setCoins((i + 1) * C.entry); $('sN').textContent = i + 1; $('sP').textContent = nf((i + 1) * C.entry); G.snd.coin(); }
  $('sT').textContent = 'Sala cheia!'; await wait(1500); if (my === token) intro();
}

// ---- Rondas ----
const inGame = () => m.alive.includes(0);
function intro() {
  if (m.needsVote()) return inGame() ? vote() : (m.vote(), voteResult());
  const k = m.kind, I = INFO[k]; S = m.start(); lobby = null; view = new G.RoundView(st, S, m.players); mode = 'hold'; acc = 0; speed = inGame() ? 1 : speed; $('hud').hidden = true;
  const my = ++token, go = () => { if (my !== token) return; ui.innerHTML = ''; count(); };
  show(`<section class="card"><h2>${I.name}</h2><p>${I.what}</p><p><b>${I.pass}</b></p>${inGame() ? `<p class="keys">${usedTouch ? I.touch : I.keys}</p>` : ''}<div class="row"><button class="go" id="ok">${inGame() ? 'Estou pronto' : 'Ver'}</button></div></section>`, { ok: go });
  if (!inGame()) setTimeout(go, 2200);
}
async function count() {
  const my = ++token, I = INFO[S.kind]; $('hud').hidden = false; $('hName').textContent = I.name; $('hPot').textContent = nf(m.pot); $('chips').innerHTML = ''; $('say').classList.remove('v'); const me = inGame();
  $('joy').hidden = !(me && I.move && usedTouch); $('act').hidden = !(me && usedTouch); $('act').textContent = I.act; $('spec').hidden = me; $('bFast').classList.toggle('sel', speed > 1); specName = null; hud();
  for (const n of [3, 2, 1]) { say(n, 0); G.snd.tick(); await wait(G.debug.fast ? 60 : 650); if (my !== token) return; }
  say(S.kind === 'star' ? 'Atenção…' : 'Já!', 600); G.snd.go(); mode = 'play'; hitQ = false;
}
function hud() {
  const me = S.cs.find(c => c.id === 0), n = S.cs.length; let t = '';
  if (S.kind === 'race') { const pos = me ? (me.fin || 1 + S.cs.filter(c => c.fin || c.z < me.z).length) : 0; t = `${me ? pos + '.º de ' + n + ' · ' : ''}Na meta: ${S.fin.length} de ${S.q}`; }
  else if (S.kind === 'star') t = `Tentativa ${Math.min(3, S.n + 1)} de 3`;
  else if (S.kind === 'brake') t = `Tentativa ${Math.min(3, S.n + 1)} de 3 · ${['Lento', 'Médio', 'Rápido'][[13, 16, 19].indexOf(S.V)]}`;
  else t = `Em pé: ${n - S.fell.length} · Passam ${S.q}`;
  if (S.kind === 'final') t = `Em pé: ${n - S.fell.length}`;
  if ($('hInfo').textContent !== t) $('hInfo').textContent = t;
  if (me && (S.kind === 'star' || S.kind === 'brake')) { const h = me.res.map(r => S.kind === 'star' ? (r >= 1000 ? '<span class="bad">Queimada</span>' : `<span>${r} ms</span>`) : r > 90 ? '<span class="bad">Caíste</span>' : `<span>${r.toFixed(2).replace('.', ',')} m</span>`).join(''); if ($('chips')._h !== h || !$('chips').innerHTML) $('chips').innerHTML = $('chips')._h = h; }
  if (me && S.kind === 'bridge') $('act').classList.toggle('cd', me.cd > 0); else $('act').classList.remove('cd');
  if (!me) { const c = focus(); if (c && specName !== c.id) { specName = c.id; $('specT').textContent = 'A ver: ' + m.p(c.id).name; } }
}
const focus = () => S.cs.find(c => c.id === 0) || S.cs.find(c => c.id === pick && !c.out && !c.fin) || (S.kind === 'race' ? S.cs.filter(c => !c.fin && !(c.back > 0)).sort((a, b) => a.z - b.z)[Math.max(0, S.q - S.fin.length - 1)] : S.cs.find(c => !c.out)) || S.cs[0];

// Reage ao que aconteceu na simulação: som, partículas, avisos
let was = {};
function events() {
  const me = S.cs.find(c => c.id === 0), f = focus();
  for (const c of S.cs) {
    const near = c === me || Math.hypot(c.x - f.x, c.z - f.z) < 12;
    if (c.jumped) { c.jumped = false; if (c === me) G.snd.jump(); }
    if (c.hurt) { c.hurt = false; if (near) { st.burst(c.x, c.y + 0.8, c.z, [0xffc21a, 0xfff1d6], 8, 3.5); G.snd.hit(); } if (c === me) st.shake = 1; }
    if (c.shove) { c.shove = false; if (near) G.snd.shove(); }
    if (c.fresh) { c.fresh = false; if (c === me) S.kind === 'star' ? (c.burn ? (say('Queimaste!', 1000), G.snd.bad()) : (say(c.now + ' ms', 1000), G.snd.ok())) : G.snd.brake(); }
  }
  if (S.kind === 'star') { if (was.up !== S.up) { was.up = S.up; if (S.up) S.up === 'star' ? G.snd.star() : G.snd.fake(); } if (was.open !== S.open) { was.open = S.open; if (!S.open && !S.done || S.done) { for (const c of S.cs) st.tag(c.id, S.done ? null : c.now >= 1000 ? 'X' : String(c.now), 1.95); if (me && me.late) say('Tarde de mais', 1000); } else for (const c of S.cs) st.tag(c.id, null); } }
  if (S.kind === 'brake' && was.ph !== S.phase + S.n) { was.ph = S.phase + S.n; for (const c of S.cs) st.tag(c.id, S.phase === 'show' && !c.fall ? c.dist.toFixed(2).replace('.', ',') + ' m' : c.id && S.n < 3 && S.phase !== 'show' ? m.p(c.id).name : null, 2.05); if (S.phase === 'show' && me) { const ok = S.cs.filter(c => !c.fall).sort((a, b) => a.dist - b.dist)[0] === me; say(me.fall ? 'Caíste!' : ok ? 'O mais perto!' : me.dist.toFixed(2).replace('.', ',') + ' m', 1500); me.fall ? G.snd.bad() : G.snd.ok(); } }
  if (me && S.kind === 'race' && me.fin && !was.fin) { was.fin = 1; if (me.fin <= S.q) { say(me.fin + '.º na meta!', 1600); G.snd.ok(); st.burst(me.x, 2, me.z, [0xffc21a, 0xe8402c, 0x2f55e6, 0xfff1d6], 40, 6); } }
  if (me && me.out && !was.out && (S.kind === 'bridge' || S.kind === 'final')) { was.out = 1; say('Caíste!', 1500); G.snd.bad(); $('joy').hidden = $('act').hidden = true; if (!S.done) speed = 2; }
}
async function ended() {
  const my = ++token, k = S.kind; mode = 'after'; const me = S.cs.find(c => c.id === 0), out = m.finish(); $('joy').hidden = $('act').hidden = $('spec').hidden = true; speed = 1; const passed = me && !out.includes(0);
  if (me) { say(passed ? (m.over ? 'Ganhaste!' : 'Passaste!') : 'Foste eliminado', 1800); passed ? G.snd.ok() : G.snd.bad(); } else say(m.over ? m.p(m.over.winners[0]).name + ' ganhou!' : 'Passam ' + m.alive.length, 1700);
  await wait(G.debug.fast ? 300 : 2100); if (my !== token) return; was = {}; $('hud').hidden = true;
  if (m.over) return end(); if (me && !passed) return bet(k); after(k, me);
}
const scoreOf = (k, id) => { const c = S.cs.find(c => c.id === id); if (k === 'race') return c.fin ? c.time.toFixed(1).replace('.', ',') + ' s' : 'fora'; if (k === 'star') return S.avg(c) + ' ms'; if (k === 'brake') return S.best(c) > 90 ? 'caiu' : S.best(c).toFixed(2).replace('.', ',') + ' m'; return c.out ? 'caiu' : 'em pé'; };
const board = k => `<ul class="list">${S.ranking.map((id, i) => `<li class="${id === 0 ? 'me' : i >= S.q ? 'out' : ''}"><i class="dot" style="background:${hex(m.p(id).look.body)}"></i><span>${i + 1}. ${m.p(id).name}</span><em>${scoreOf(k, id)}</em></li>`).join('')}</ul>`;
function after(k, me) {
  const my = token, next = () => { if (my === token) intro(); }, pos = S.ranking.indexOf(0) + 1;
  show(`<section class="card wide"><h2>${me ? `Passaste em ${pos}.º` : `Restam ${m.alive.length}`}</h2>${board(k)}<div class="row"><span class="purse" style="background:#fff">Pote ${coins(m.pot)}</span>${me ? '' : '<button id="sk">Ver resultado já</button>'}<button class="go" id="nx">${m.kind === 'final' ? 'Ir a votos' : 'Próxima prova'}</button></div></section>`, { nx: next, sk: skip });
  if (!me) setTimeout(next, 4000);
}
function skip() { token++; m.playOut(); $('hud').hidden = true; end(); }

// ---- Aposta de quem saiu ----
function bet(k) {
  const max = free ? 0 : Math.min(C.betMax, Math.floor(W.coins / 10) * 10), opts = [10, 20, 30, 40, 50].filter(v => v <= max); if (stake > max) stake = max; pick = null;
  const cont = () => { token++; intro(); };
  const draw = () => { const a = [...m.alive].sort((x, y) => avg(x) - avg(y)), tot = m.bets.reduce((s, b) => s + b.stake, 0), top = ui.querySelector('.card')?.scrollTop || 0;
    show(`<section class="card wide"><h2>Ficaste em ${m.places[0]}.º lugar</h2>${opts.length ? `<p>Aposta em quem vai ganhar. O pote das apostas tem ${coins(tot)} e reparte-se por quem acertar.</p><div class="pick">${a.map(id => `<button id="b${id}" class="${pick === id ? 'sel' : ''}"><i class="dot" style="background:${hex(m.p(id).look.body)}"></i>${m.p(id).name}<small>Lugares: ${m.p(id).pos.map(p => p + '.º').join(', ')}</small></button>`).join('')}</div>
    <div class="row"><span class="seg">${opts.map(v => `<button id="v${v}" class="${v === stake ? 'sel' : ''}">${v}</button>`).join('')}</span><span class="soft">${pick != null ? `Se acertares, recebes cerca de <b>${nf(m.estimate(pick, stake))}</b> (muda com as próximas apostas)` : 'Escolhe um jogador'}</span></div>` : `<p>${free ? 'No treino não há apostas.' : 'Não tens moedas para apostar.'}</p>`}
    <details><summary>Resultados da prova</summary>${board(k)}</details><div class="row foot"><button id="no">${opts.length ? 'Ver sem apostar' : 'Ver o resto'}</button><button id="sk">Sair com o resultado</button>${opts.length ? `<button class="go" id="yes" ${pick == null ? 'disabled' : ''}>Apostar ${stake}</button>` : ''}</div></section>`,
    { ...Object.fromEntries(a.map(id => ['b' + id, () => { pick = id; draw(); }])), ...Object.fromEntries(opts.map(v => ['v' + v, () => { stake = v; draw(); }])), no: () => { pick = null; cont(); }, sk: () => { pick = null; skip(); }, yes: () => { if (m.bet(0, pick, stake)) { W.coins -= stake; save(); G.snd.coin(); } cont(); } }); ui.querySelector('.card').scrollTop = top; };
  const avg = id => m.p(id).pos.reduce((s, p) => s + p, 0) / m.p(id).pos.length; draw();
}

// ---- Voto secreto ----
function vote() {
  mode = 'after'; $('hud').hidden = true; const o = m.alive.filter(i => i).map(i => m.p(i).name), v = x => { m.vote(x); voteResult(); };
  show(`<section class="card"><h2>Voto secreto</h2><p>Ficaste tu, ${o[0]} e ${o[1]}. Só há divisão se os três votarem em dividir. Basta um querer jogar para haver final.</p><div class="votes"><button class="d" id="vd"><b>Dividir</b>${nf(Math.floor(m.pot / 3))} moedas para cada um</button><button class="p" id="vp"><b>Jogar</b>${nf(m.pot)} moedas para um só</button></div></section>`, { vd: () => v(true), vp: () => v(false) });
}
function voteResult() {
  token++; const my = token, split = !!m.over; lobby = null; show(`<section class="card"><h2>${split ? 'Dividiram o pote' : 'Vai haver final'}</h2><ul class="list" style="grid-template-columns:1fr">${m.alive.map(id => `<li class="${id ? '' : 'me'}"><i class="dot" style="background:${hex(m.p(id).look.body)}"></i><span>${m.p(id).name}</span><em>${m.votes[id] ? 'Dividir' : 'Jogar'}</em></li>`).join('')}</ul><div class="row"><button class="go" id="ok">${split ? 'Ver prémio' : 'Para a final'}</button></div></section>`, { ok: () => my === token && (split ? end() : intro()) });
  split ? G.snd.ok() : G.snd.go(); if (!m.votes || !m.alive.includes(0)) setTimeout(() => { if (my === token) split ? end() : intro(); }, 3500);
}

// ---- Fim ----
function end() {
  token++; mode = 'menu'; $('hud').hidden = true; const o = m.over, me = o.winners.includes(0), solo = me && !o.split, c = m.coinsFor(0), my = m.bets.find(b => b.by === 0), had = G.SKINS.filter(owns).map(s => s.id), place = m.places[0];
  if (!free) { W.coins += c.prize + c.bets; W.pending = false; W.games++; if (me || place <= 3) W.finals += o.split ? 0 : 1; if (solo) W.wins++; if (me && o.split) W.splits++; W.best = W.best ? Math.min(W.best, solo ? 1 : o.split && me ? 3 : place) : solo ? 1 : o.split && me ? 3 : place; save(); }
  const fresh = G.SKINS.filter(s => owns(s) && !had.includes(s.id)), w = m.p(o.winners[0]);
  mkLobby(); lobby.side = true; lobby.setCoins(2000); lobby.fill = me ? 0 : 200; const h = lobby.hero(me ? skin() : w.look); lobby.happy = true; if (me) { G.snd.win(); for (let i = 0; i < 4; i++) setTimeout(() => lobby && st.burst((i % 2 ? 2.5 : -2.5), 3, 0, [0xffc21a, 0xe8402c, 0x2f55e6, 0xfff1d6], 45, 7), i * 450); }
  const net = free ? 0 : c.prize + c.bets - C.entry - (my ? my.stake : 0), sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + nf(Math.abs(n));
  const order = m.players.map(p => p.id).sort((a, b) => m.places[a] - m.places[b]);
  show(`<section class="card low side"><h2>${solo ? 'O jackpot é teu!' : me ? 'Dividiram o jackpot' : o.split ? 'Os três finalistas dividiram o pote' : w.name + ' levou o jackpot'}</h2>${me ? '' : `<p>Ficaste em ${place}.º lugar.</p>`}
  ${free ? `<p>Foi um treino, por isso não houve moedas em jogo.</p>` : `<div class="ledger"><span>Entrada</span><b>${sg(-C.entry)}</b>${c.prize ? `<span>${solo ? 'Jackpot' : 'A tua parte'}</span><b>${sg(c.prize)}</b>` : ''}${my ? `<span>Aposta em ${m.p(my.on).name}</span><b>${sg(-my.stake)}</b><span>${o.bets.refunded ? 'Aposta devolvida (ninguém acertou ou houve divisão)' : c.bets ? 'Acertaste' : 'Não acertaste'}</span><b>${c.bets ? sg(c.bets) : '0'}</b>` : ''}<span class="t">Nesta partida</span><b class="t">${sg(net)}</b><span>Tens agora</span><b>${nf(W.coins)}</b></div>`}
  ${fresh.length ? `<p class="keys">Novo boneco: ${fresh.map(s => s.name).join(', ')}</p>` : ''}
  <details><summary>Classificação dos 20</summary><ul class="list">${order.map(id => `<li class="${id ? '' : 'me'}"><i class="dot" style="background:${hex(m.p(id).look.body)}"></i><span>${m.places[id]}. ${m.p(id).name}</span></li>`).join('')}</ul></details>
  <div class="row"><button id="mn">Menu</button><button class="go" id="ag">Jogar outra vez</button></div></section>`, { mn: home, ag: () => { home(); search(W.coins < C.entry); } }); pick = null;
}

// ---- Controlos ----
const K = {}; let hitQ = false, joy = [0, 0], joyId = null;
const hit = e => { if (mode !== 'play' || !S) return; if (S.kind === 'star') { if (inGame()) S.press(0, S.up === 'star' ? (S.shown ? Math.max(0, e.timeStamp - S.shown) : 0) : undefined); } else hitQ = true; };
addEventListener('keydown', e => { const k = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && (mode === 'play' || mode === 'hold' && !ui.innerHTML)) e.preventDefault(); if (e.repeat) return; K[k] = 1; if (k === 'Enter' && mode !== 'play' && document.activeElement === document.body) { const b = ui.querySelector('.go:not(:disabled)'); if (b) b.click(); } if (k === 'Space') hit(e); if (k === 'KeyC') cam(); if (k === 'KeyM') mute(); });
addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; joy = [0, 0]; hitQ = false; });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !usedTouch) { usedTouch = true; if (S && mode === 'play' && inGame()) { $('act').hidden = false; $('joy').hidden = !INFO[S.kind].move; } } });
const J = $('joy'), jm = e => { const b = J.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / R, y = (e.clientY - b.top - R) / R; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } joy = d < 0.15 ? [0, 0] : [x, y]; J.firstElementChild.style.transform = `translate(${x * R * 0.7}px,${y * R * 0.7}px)`; }, ju = e => { if (e.pointerId !== joyId) return; joyId = null; joy = [0, 0]; J.firstElementChild.style.transform = ''; };
const js = e => { joyId = e.pointerId; jm(e); };
J.addEventListener('pointerdown', js); $('c').addEventListener('pointerdown', e => { const left = e.clientX < innerWidth * 0.45; if (e.pointerType === 'touch' && S && INFO[S.kind].move) { if (left && joyId == null) js(e); else if (!left) hit(e); } else hit(e); });
addEventListener('pointermove', e => { if (e.pointerId === joyId) jm(e); }); addEventListener('pointerup', ju); addEventListener('pointercancel', ju);
$('act').addEventListener('pointerdown', e => { e.preventDefault(); hit(e); }); addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });
const cam = () => { st.first = !st.first; st.camSet = false; }, mute = () => $('bMute').classList.toggle('off', G.snd.toggle());
$('bCam').addEventListener('click', e => { cam(); e.currentTarget.blur(); }); $('bMute').addEventListener('click', e => { mute(); e.currentTarget.blur(); }); $('bMute').classList.toggle('off', G.snd.muted);
$('bFast').addEventListener('click', e => { speed = speed > 1 ? 1 : 3; e.currentTarget.classList.toggle('sel', speed > 1); }); $('bSkip').addEventListener('click', skip);
const read = () => { let mx = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0) + joy[0], mz = (K.ArrowDown || K.KeyS ? 1 : 0) - (K.ArrowUp || K.KeyW ? 1 : 0) + joy[1]; return { mx, mz, hit: hitQ }; };

// ---- Ciclo: simulação a 60 passos por segundo, desenho à taxa do ecrã ----
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last; last = now; const dt = Math.min(0.1, Math.max(0, raw / 1000)); if (!document.hidden) st.quality(raw);
  if (lobby) lobby.update(dt);
  else if (S && view) {
    if (mode === 'play' || mode === 'after') { acc += dt * (mode === 'play' ? speed * (G.debug.speed || 1) : 1); let n = 0; while (acc >= 1 / 60) { acc -= 1 / 60; if (++n > 60) { acc = 0; break; } S.step(1 / 60, mode === 'play' && inGame() ? { 0: read() } : {}); hitQ = false; events(); if (mode === 'play' && S.done) { ended(); break; } } }
    view.update(Math.min(1, acc * 60), dt, focus()); if (!$('hud').hidden) hud();
  }
  st.draw(dt); if (S && S.up === 'star' && !S.shown) S.shown = performance.now();
}
G.debug = { auto: 0, fast: false, speed: 1, state: () => ({ mode, m, S, W, st, speed }), W, home, skip };
let started = false; const start = d => { if (started) return; started = true; if (W.pending) { if (d && d.mid) W.coins += C.entry; W.pending = false; save(); } home(); requestAnimationFrame(frame); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ mid: W.pending }));
Promise.race([document.fonts ? document.fonts.load("40px 'Bowlby One'").catch(() => {}) : 0, wait(1800)]).then(() => { if (hot && hot.ready) { hot.ready(start); setTimeout(() => start(hot.data), 1500); } else start(hot && hot.data); });
}
