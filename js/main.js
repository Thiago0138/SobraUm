{
const C = G.CFG, $ = i => document.getElementById(i), ui = $('ui'), nf = n => n.toLocaleString('pt-PT', { useGrouping: 'always' }), coins = n => `<i class="coin"></i> ${nf(n)}`;
const hex = n => '#' + n.toString(16).padStart(6, '0'), wait = ms => new Promise(r => setTimeout(r, ms));
const INFO = {
  light: { name: 'Dentro da luz', what: 'Às escuras a tua corda gasta-se. Fica dentro da luz: ela foge, encolhe, muda de ideias e às vezes apaga-se. Quando voltar a acender, corre.', pass: 'Os 6 primeiros a ficar sem corda saem.', act: 'Empurra', keys: 'Setas ou WASD para correr, Espaço para empurrar em frente.', touch: 'Manípulo para correr, botão para empurrar.', move: true },
  star: { name: 'Salta a estrela', what: 'A caixa vai abrir. Carrega assim que saltar a estrela. Se sair a lua ou o cato, não toques: queimas a tentativa.', pass: '3 tentativas. Passam as 9 melhores médias.', act: 'Já!', keys: 'Espaço ou clique.', touch: 'Toca em qualquer sítio.' },
  bomb: { name: 'Bomba às costas', what: 'Se tens a bomba, toca em alguém para a passar. Se não tens, foge. Ninguém sabe ao certo quando rebenta, mas o tiquetaque acelera.', pass: 'Quem a tiver quando rebenta, sai. Passam 5.', act: 'Arranca', keys: 'Setas ou WASD para correr, Espaço para um arranque.', touch: 'Manípulo para correr, botão para um arranque.', move: true },
  brake: { name: 'Trava na borda', what: 'O carrinho arranca sozinho. Trava para parares o mais perto possível da borda, sem caíres. Cada tentativa tem uma velocidade diferente.', pass: '3 tentativas, conta a melhor. Passam 3.', act: 'Trava', keys: 'Espaço ou clique para travar.', touch: 'Toca para travar.' },
  press: { name: 'A prensa', what: 'A prensa vai cair. Só te salvas debaixo de um buraco. São cada vez menos, mais pequenos, e começam a mexer-se.', pass: 'O último inteiro leva o jackpot todo.', act: 'Empurra', keys: 'Setas ou WASD para correr, Espaço para empurrar em frente.', touch: 'Manípulo para correr, botão para empurrar.', move: true },
};
const NEED = { games: ['partida', 'partidas'], finals: ['final jogada', 'finais jogadas'], wins: ['vitória', 'vitórias'] };

// ---- Carteira (guardada só neste browser) ----
const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const W = { coins: C.startCoins, skin: 'lata', games: 0, finals: 0, wins: 0, splits: 0, best: 0, bonus: '', pending: false };
try { Object.assign(W, JSON.parse(localStorage.getItem('sobraum.v1') || '{}')); } catch {}
const save = () => { try { localStorage.setItem('sobraum.v1', JSON.stringify(W)); } catch {} };
const owns = s => !s.need || W[s.need[0]] >= s.need[1], skin = () => { const s = G.SKINS.find(s => s.id === W.skin); return s && owns(s) ? s : G.SKINS[0]; };

G.debug = { auto: 0, fast: false, speed: 1 }; const st = new G.Stage($('c')); let hold = 0, slow = 0, lobby = null, m = null, view = null, S = null, mode = 'menu', speed = 1, acc = 0, free = false, token = 0, stake = 20, pick = null, specName = null;
const show = (html, on = {}) => { ui.innerHTML = html; for (const k in on) { const e = $(k); if (e) e.addEventListener('click', on[k]); } };
const say = (t, ms = 900) => { const e = $('say'); e.textContent = t; e.classList.add('v'); clearTimeout(say.t); if (ms) say.t = setTimeout(() => e.classList.remove('v'), ms); };
const mkLobby = () => { lobby = new G.Lobby(st); view = S = null; };
const touch = matchMedia('(pointer:coarse)').matches; let usedTouch = touch;

// ---- Menu ----
function home() {
  token++; mode = 'menu'; m = null; $('hud').hidden = true; mkLobby(); lobby.setCoins(2000); lobby.hero(skin()); const poor = W.coins < C.entry, bonus = W.bonus !== day();
  show(`<section class="home"><div class="top"><div><h1>Sobra Um</h1><p>Entram 20, sai um com o jackpot.</p></div><div class="purse">${coins(W.coins)}</div></div>
  <div class="dock"><button class="go" id="play">${poor ? 'Treinar grátis' : 'Pesquisar'}</button>${bonus ? `<button id="bonus">Bónus diário: ${coins(C.dailyBonus)}</button>` : ''}<button id="skins">Bonecos</button><button id="help">Como se joga</button>
  <button id="gfx">Gráficos: ${st.auto ? 'Auto' : ['Máximos', 'Altos', 'Médios', 'Leves'][st.q]}</button><small>${poor ? 'Não tens moedas para a entrada. O treino não paga nem dá prémio.' : `Entrada: ${C.entry} moedas. Jackpot: ${nf(C.entry * C.players)}.`} ${W.games ? `${W.games} ${W.games === 1 ? 'partida' : 'partidas'}, ${W.wins} ${W.wins === 1 ? 'vitória' : 'vitórias'}, melhor lugar ${W.best}.º.` : 'Moedas fictícias, sem dinheiro real.'}</small></div></section>`,
  { play: () => search(poor), bonus: () => { W.coins += C.dailyBonus; W.bonus = day(); save(); G.snd.coin(); home(); }, skins, help, gfx: () => { const n = st.auto ? 0 : st.q + 1; n > 3 ? st.setQ(1, true) : st.setQ(n, false); $('gfx').textContent = 'Gráficos: ' + (st.auto ? 'Auto' : ['Máximos', 'Altos', 'Médios', 'Leves'][st.q]); } });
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
  show(`<section class="card intro"><h2>${I.name}</h2><p>${I.what}</p><p><b>${I.pass}</b></p>${inGame() ? `<p class="keys">${usedTouch ? I.touch : I.keys}</p>` : ''}<div class="row"><button class="go" id="ok">${inGame() ? 'Estou pronto' : 'Ver'}</button></div></section>`, { ok: go });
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
  if (S.kind === 'star') t = `Tentativa ${Math.min(3, S.n + 1)} de 3`;
  else if (S.kind === 'brake') t = `Tentativa ${Math.min(3, S.n + 1)} de 3 · ${['Lento', 'Médio', 'Rápido'][[13, 16, 19].indexOf(S.V)]}`;
  else if (S.kind === 'light') t = `Com corda: ${n - S.fell.length} · Passam ${S.q}`;
  else if (S.kind === 'bomb') t = `Em jogo: ${n - S.fell.length} · Passam ${S.q}`;
  else t = `Inteiros: ${n - S.fell.length} · Prensa ${Math.max(1, S.n + 1)}`;
  if ($('hInfo').textContent !== t) $('hInfo').textContent = t;
  if (me && (S.kind === 'star' || S.kind === 'brake')) { const h = me.res.map(r => S.kind === 'star' ? (r >= 1000 ? '<span class="bad">Queimada</span>' : `<span>${r} ms</span>`) : r > 90 ? '<span class="bad">Caíste</span>' : `<span>${r.toFixed(2).replace('.', ',')} m</span>`).join(''); if ($('chips')._h !== h || !$('chips').innerHTML) $('chips').innerHTML = $('chips')._h = h; }
  const live = me && !me.out && !S.done; $('act').classList.toggle('cd', !!(live && me.cd > 0));
  $('cord').hidden = !(live && S.kind === 'light'); if (live && S.kind === 'light') { $('cordF').style.transform = `scaleX(${me.w.toFixed(3)})`; $('cord').classList.toggle('low', me.w < 0.35); }
  $('dash').hidden = !(live && INFO[S.kind].move && !usedTouch); if (live && INFO[S.kind].move) $('dashF').style.transform = `scaleX(${me.cdMax ? 1 - me.cd / me.cdMax : 1})`;
  if (!me) { const c = focus(); if (c && specName !== c.id) { specName = c.id; $('specT').textContent = 'A ver: ' + m.p(c.id).name; } }
}
const focus = () => S.cs.find(c => c.id === 0) || S.cs.find(c => c.id === pick && !c.out && !c.fall) || (S.bombs && S.bombs[0] && S.cs.find(c => c.id === S.bombs[0].on)) || S.cs.find(c => !c.out && !c.fall) || S.cs[0];

// Reage ao que aconteceu na simulação: som, partículas, câmara, avisos
let was = {};
const GOLD = [0xffc445, 0xfff1d6, 0xc8281e, 0x2f86c4];
function gone(c, me) { // alguém saiu
  const y = st.toys[c.id]; if (y.arrow) y.arrow.visible = y.ring.visible = false;
  if (c === me) { G.snd.bad(); $('joy').hidden = $('act').hidden = true; if (!S.done) later(1500, () => { if (mode === 'play') speed = 2.5; }); } else G.snd.out(); if (st.excite) st.excite.value = 1;
}
const later = (ms, f) => { const s = S; setTimeout(() => s === S && f(), ms); };
function events() {
  const me = S.cs.find(c => c.id === 0), f = focus();
  for (const c of S.cs) {
    const near = c === me || Math.hypot(c.x - f.x, c.z - f.z) < 9;
    if (c.hurt) { c.hurt = false; if (near) { st.burst(c.x, c.y + 0.8, c.z, 0xffc070, 9, 4.5, { glow: 5, size: 0.06, life: 0.4 }); G.snd.hit(); } if (c === me) { st.shake = Math.max(st.shake, 0.75); hold = 0.05; } }
    if (c.shove) { c.shove = false; if (near) { G.snd.shove(); st.puff(c.x, c.z, 4, 2.4, 0.26); } if (c === me) st.kick = 2; }
    if (c.dashed) { c.dashed = false; if (near) { G.snd.dash(); st.puff(c.x, c.z, 7, 1.6, 0.34); } if (c === me) st.kick = 7; }
    if (c.land > 0.15 && !c.lnd) st.puff(c.x, c.z, 5, 2, 0.28); c.lnd = c.land > 0;
    if (c.fresh) { c.fresh = false; if (c === me) S.kind === 'star' ? (c.burn ? (say('Queimaste!', 1000), G.snd.bad(), st.shake = 0.8) : (say(c.now + ' ms', 1000), G.snd.ok())) : G.snd.brake(); }
    if (c.out && !c.seen) { c.seen = true;
      if (c.dead) { G.snd.unwind(); st.tag(c.id, null); if (c === me) say('Ficaste sem corda', 1500); gone(c, me); }
      if (c.boom) { st.fling(c.id, c.vx * 0.5 + (Math.random() - 0.5) * 5, 13, c.vz * 0.5 + (Math.random() - 0.5) * 5, true); if (c === me) say('Rebentaste!', 1500); gone(c, me); }
      if (c.flat) { st.toys[c.id].squash(); st.tag(c.id, null); const g = st.toys[c.id].g; g.position.y = 0; if (c === me) say('Esmagado!', 1500); gone(c, me); } }
  }
  if (S.bang) { const { x, z } = S.bang; S.bang = null; G.snd.boom(); st.flash = 1; st.shake = 1.5; st.kick = 9; hold = 0.09; slow = 0.55; st.burst(x, 0.9, z, [0xff7a20, 0xffd070, 0xff3a10], 70, 11, { glow: 9, size: 0.11, life: 0.8, up: 9 }); st.burst(x, 0.9, z, 0x2a2024, 26, 9, { size: 0.2, life: 1.4 }); st.puff(x, z, 26, 5.5, 1.3, 0x6a5148, 0.6); }
  if (S.kind === 'light') { if (S.blackout) { S.blackout = false; G.snd.off(); st.shake = 0.35; if (me && !me.out) say('Às escuras!', 900); } if (was.dk && !(S.dark > 0)) G.snd.on(); was.dk = S.dark > 0; if (S.split && !was.sp) { was.sp = 1; say('Duas luzes', 1100); G.snd.on(); } }
  if (S.kind === 'bomb') { if (S.fresh) { S.fresh = false; const mine = S.bombs.some(b => b.on === 0); say(mine ? 'Tens a bomba!' : me && !me.out ? 'Foge!' : 'Nova bomba', 1100); G.snd.fake(); if (mine) st.shake = 0.7; } for (const b of S.bombs) { if (b.passed) { const [a, c] = b.passed; b.passed = null; const q = S.cs.find(o => o.id === c); st.burst(q.x, 1, q.z, 0xffa040, 14, 5, { glow: 6, size: 0.06, life: 0.4 }); G.snd.pass(c === 0); if (c === 0) { say('Tens a bomba!', 900); st.shake = 0.8; st.kick = 5; } else if (a === 0) say('Passaste-a!', 800); } const n = Math.floor(st.t * (2 + (1 - b.f / b.max) ** 2 * 15)); if (b.tk !== n) { b.tk = n; G.snd.tock(b.on === 0, 1 - b.f / b.max); } } }
  if (S.kind === 'press') { if (S.fresh) { S.fresh = false; G.snd.alarm(S.n); if (me && !me.out && S.n < 2) say('Para o buraco!', 800); else if (S.holes.length < S.cs.filter(c => !c.out).length) say(S.holes.length === 1 ? 'Só um lugar!' : 'Falta um lugar!', 900); } if (S.jumped) { S.jumped = false; G.snd.fake(); say('Mudou!', 500); st.shake = 0.4; }
    if (S.hitFloor) { S.hitFloor = false; G.snd.slam(); st.shake = 1.7; st.kick = -6; hold = 0.1; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; st.puff(Math.cos(a) * 8.3, Math.sin(a) * 8.3, 1, 3.4, 1.1, 0xb8a48c, 0.3); } st.burst(0, 0.3, 0, 0xffb050, 50, 14, { glow: 8, size: 0.07, life: 0.6, up: 4 }); if (S.lucky) { S.lucky = false; say('Por um triz!', 1200); } } }
  if (S.kind === 'star') { if (was.up !== S.up) { was.up = S.up; if (S.up) { S.up === 'star' ? G.snd.star() : G.snd.fake(); st.kick = 6; st.shake = 0.45; st.burst(0, 4.4, -7, S.up === 'star' ? [0xffc445, 0xfff0b0] : [0x8f99ad, 0xc8281e], 46, 7, { flat: 1, size: 0.17, life: 1.5, glow: S.up === 'star' ? 2.5 : 1, g: 9 }); } } if (was.open !== S.open) { was.open = S.open; if (!S.open && !S.done || S.done) { for (const c of S.cs) st.tag(c.id, S.done ? null : c.now >= 1000 ? 'X' : String(c.now), 2.2, c.now >= 1000 ? '#ff8d78' : undefined); if (me && me.late) say('Tarde de mais', 1000); } else for (const c of S.cs) st.tag(c.id, null); } if (S.done && !was.end) { was.end = 1; S.cs.forEach((c, i) => c.drop && later(150 + i * 60, () => { st.fling(c.id, (Math.random() - 0.5) * 7, 15, 4 + Math.random() * 5); G.snd.hit(); })); S.cs.forEach(c => { if (c.drop) { c.drop = false; } }); } }
  if (S.kind === 'brake') { for (const c of S.cs) if (c.fall && !c.fl) { c.fl = true; if (c === me) { G.snd.fall(); st.shake = 0.9; } } else if (!c.fall) c.fl = false; if (was.ph !== S.phase + S.n) { was.ph = S.phase + S.n; for (const c of S.cs) st.tag(c.id, S.phase === 'show' && !c.fall ? c.dist.toFixed(2).replace('.', ',') + ' m' : c.id && S.n < 3 && S.phase !== 'show' ? m.p(c.id).name : null, 2.35); if (S.phase === 'show' && me) { const ok = S.cs.filter(c => !c.fall).sort((a, b) => a.dist - b.dist)[0] === me; say(me.fall ? 'Caíste!' : ok ? 'O mais perto!' : me.dist.toFixed(2).replace('.', ',') + ' m', 1500); me.fall ? G.snd.bad() : G.snd.ok(); if (ok) st.burst(me.x, 2, me.z, GOLD, 40, 6, { flat: 1, size: 0.16, life: 1.4, g: 10 }); } } }
}
// Quão apertado está para o jogador, de 0 a 1: comanda música, batimento, cor e câmara
function tension() {
  if (!S || mode !== 'play') return 0; const c = S.cs.find(c => c.id === 0) || focus(); if (!c || c.out) return 0.25; const k = c.id === 0 ? 1 : 0.5;
  if (S.kind === 'light') return k * (c.lit ? 0.18 + 0.3 * (1 - c.w) : 0.45 + 0.55 * (1 - c.w)); if (S.kind === 'bomb') { const b = S.bombs.find(b => b.on === c.id); if (b) return k * (0.6 + 0.4 * (1 - b.f / b.max)); const d = Math.min(9, ...S.bombs.map(b => { const h = S.cs.find(o => o.id === b.on); return Math.hypot(h.x - c.x, h.z - c.z); })); return S.bombs.length ? k * (0.25 + 0.4 * (1 - d / 9)) : 0.15; }
  if (S.kind === 'press') return S.state === 'show' ? k * (0.4 + 0.6 * (1 - S.clock / S.dur) * (S.holes.some(h => Math.hypot(h.x - c.x, h.z - c.z) < h.s) ? 0.4 : 1)) : 0.35; if (S.kind === 'star') return S.open && !S.up ? 0.2 + (S.sus || 0) * 0.4 : 0.15; return c.v > 3 && !c.stop ? 0.25 + 0.45 * Math.min(1, c.d / S.D) : 0.15;
}
async function ended() {
  const my = ++token, k = S.kind; mode = 'after'; const me = S.cs.find(c => c.id === 0), out = m.finish(); $('joy').hidden = $('act').hidden = $('spec').hidden = true; speed = 1; const passed = me && !out.includes(0);
  $('cord').hidden = $('dash').hidden = true; if (me) { if (passed || !me.seen) say(passed ? (m.over ? 'Ganhaste!' : 'Passaste!') : 'Foste eliminado', 1800); passed ? G.snd.ok() : 0; if (passed) st.burst(me.x, 2.2, me.z, GOLD, 60, 7, { flat: 1, size: 0.17, life: 1.8, g: 9 }); } else say(m.over ? m.p(m.over.winners[0]).name + ' ganhou!' : 'Passam ' + m.alive.length, 1700);
  await wait(G.debug.fast ? 300 : 2500); if (my !== token) return; was = {}; $('hud').hidden = true;
  if (m.over) return end(); if (me && !passed) return bet(k); after(k, me);
}
const scoreOf = (k, id) => { const c = S.cs.find(c => c.id === id); if (k === 'light') return c.out ? 'sem corda' : Math.round(c.w * 100) + '% de corda'; if (k === 'bomb') return c.out ? 'rebentou' : c.held.toFixed(1).replace('.', ',') + ' s com ela'; if (k === 'press') return c.out ? 'esmagado' : 'inteiro'; if (k === 'star') return S.avg(c) + ' ms'; if (k === 'brake') return S.best(c) > 90 ? 'caiu' : S.best(c).toFixed(2).replace('.', ',') + ' m'; return ''; };
const board = k => `<ul class="list">${S.ranking.map((id, i) => `<li class="${id === 0 ? 'me' : i >= S.q ? 'out' : ''}"><i class="dot" style="background:${hex(m.p(id).look.body)}"></i><span>${i + 1}. ${m.p(id).name}</span><em>${scoreOf(k, id)}</em></li>`).join('')}</ul>`;
function after(k, me) {
  const my = token, next = () => { if (my === token) intro(); }, pos = S.ranking.indexOf(0) + 1;
  show(`<section class="card wide"><h2>${me ? `Passaste em ${pos}.º` : `Restam ${m.alive.length}`}</h2>${board(k)}<div class="row"><span class="purse" style="background:#fff">Pote ${coins(m.pot)}</span>${me ? '' : '<button id="sk">Ver resultado já</button>'}<button class="go" id="nx">${m.i === C.order.length - 1 ? 'Ir a votos' : 'Próxima prova'}</button></div></section>`, { nx: next, sk: skip });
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
  mkLobby(); lobby.side = true; lobby.setCoins(2000); lobby.fill = me ? 0 : 200; const h = lobby.hero(me ? skin() : w.look); lobby.happy = true; if (me) { G.snd.win(); for (let i = 0; i < 4; i++) setTimeout(() => lobby && st.burst((i % 2 ? 2.5 : -2.5), 3, 0, GOLD, 70, 8, { flat: 1, size: 0.18, life: 2.4, g: 8 }), i * 450); }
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
  if (lobby) { lobby.update(dt); G.snd.mood(0.05, 'lobby'); }
  else if (S && view) {
    slow = Math.max(0, slow - dt); if (hold > 0) hold -= dt; else if (mode === 'play' || mode === 'after') { acc += dt * (slow > 0 ? 0.4 : 1) * (mode === 'play' ? speed * (G.debug.speed || 1) : 1); let n = 0; while (acc >= 1 / 60) { acc -= 1 / 60; if (++n > 60) { acc = 0; break; } S.step(1 / 60, mode === 'play' && inGame() ? { 0: read() } : {}); hitQ = false; events(); if (mode === 'play' && S.done) { ended(); break; } } }
    view.update(Math.min(1, acc * 60), hold > 0 ? 0 : dt * (slow > 0 ? 0.4 : 1), focus(), mode === 'hold' && !!ui.innerHTML); const tn = tension(); st.danger += ((tn > 0.55 ? (tn - 0.55) * 2.2 : 0) - st.danger) * Math.min(1, dt * 5); G.snd.mood(mode === 'play' ? tn : 0.1, S.kind); if (!$('hud').hidden) hud();
  }
  st.draw(dt); if (S && S.up === 'star' && !S.shown) S.shown = performance.now();
}
Object.assign(G.debug, { state: () => ({ mode, m, S, W, st, speed, lobby }), W, home, skip });
let started = false; const start = d => { if (started) return; started = true; if (W.pending) { if (d && d.mid) W.coins += C.entry; W.pending = false; save(); } home(); requestAnimationFrame(frame); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ mid: W.pending }));
Promise.race([document.fonts ? document.fonts.load("40px 'Bowlby One'").catch(() => {}) : 0, wait(1800)]).then(() => { if (hot && hot.ready) { hot.ready(start); setTimeout(() => start(hot.data), 1500); } else start(hot && hot.data); });
}
