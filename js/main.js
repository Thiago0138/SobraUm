{
const C = G.CFG, $ = i => document.getElementById(i), ui = $('ui'), over = $('over'), nf = n => n.toLocaleString('pt-PT', { useGrouping: 'always' }), coins = n => `<i class="coin"></i>${nf(n)}`;
const wait = ms => new Promise(r => setTimeout(r, ms)), ORDER = ['race', 'kart', 'light', 'star', 'bomb', 'brake', 'press'], IN = C.entrants, RUN = { race: 1, kart: 1 };
const MOVE = '<span><kbd>WASD</kbd>ou setas para correr</span>';
const INFO = {
  race: { name: 'Foge do rolo', what: 'Corre até à meta por cima de portas, varas, buracos e pistões. Atrás vem um rolo que esmaga quem ficar para trás.', pass: 'Passam os primeiros a chegar', act: 'Saltar', keys: MOVE + '<span><kbd>Espaço</kbd>saltar</span>', touch: 'Manípulo para correr, botão para saltar.', move: true },
  kart: { name: 'Corda ao máximo', what: 'Três voltas, e no fim de cada uma saem os últimos. Derrapa para ganhares turbo. Com turbo, bate nos outros e fá-los rodopiar.', pass: 'Passam os primeiros a acabar', act: 'Derrapar', keys: '<span><kbd>A</kbd><kbd>D</kbd>ou setas para virar</span><span><kbd>S</kbd>travar</span><span><kbd>Espaço</kbd>segura para derrapar</span>', touch: 'Manípulo para virar, segura o botão para derrapar. Acelera sozinho.', move: true },
  light: { name: 'Dentro da luz', what: 'Às escuras ficas sem energia. A luz foge, encolhe e às vezes apaga-se. Corre atrás dela.', pass: 'Saem os primeiros a ficar sem energia', act: 'Empurrar', keys: MOVE + '<span><kbd>Espaço</kbd>empurrar</span>', touch: 'Manípulo para correr, botão para empurrar.', move: true },
  star: { name: 'Salta a estrela', what: 'Carrega assim que a estrela saltar da caixa. Se sair a lua ou o cato, não toques.', pass: 'Conta a média de 3 tentativas', act: 'Já!', keys: '<span><kbd>Espaço</kbd>ou clique</span>', touch: 'Toca em qualquer sítio.' },
  bomb: { name: 'Bomba às costas', what: 'Toca em alguém para passares a bomba. Se não a tens, foge. O pavio acelera e ninguém sabe quando acaba.', pass: 'Sai quem a tiver quando rebenta', act: 'Arrancar', keys: MOVE + '<span><kbd>Espaço</kbd>arranque</span>', touch: 'Manípulo para correr, botão para um arranque.', move: true },
  brake: { name: 'Trava na borda', what: 'O carrinho arranca sozinho. Trava o mais perto da borda que conseguires, sem cair.', pass: 'Conta a melhor de 3 tentativas', act: 'Travar', keys: '<span><kbd>Espaço</kbd>ou clique para travar</span>', touch: 'Toca para travar.' },
  press: { name: 'A prensa', what: 'A prensa vai cair. Só te salvas debaixo de um buraco, e há cada vez menos.', pass: 'Fica um. Leva o jackpot todo', act: 'Empurrar', keys: MOVE + '<span><kbd>Espaço</kbd>empurrar</span>', touch: 'Manípulo para correr, botão para empurrar.', move: true },
};
const NEED = { games: ['partida', 'partidas'], finals: ['final jogada', 'finais jogadas'], wins: ['vitória', 'vitórias'] };

// ---- Carteira (guardada só neste browser) ----
const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const W = { coins: C.startCoins, fit: { c: 'mar', p: 'pelo', h: 'none' }, games: 0, finals: 0, wins: 0, splits: 0, best: 0, bonus: '', pending: false };
try { Object.assign(W, JSON.parse(localStorage.getItem('sobraum.v1') || '{}')); } catch {}
const save = () => { try { localStorage.setItem('sobraum.v1', JSON.stringify(W)); } catch {} };
const owns = s => !s.need || W[s.need[0]] >= s.need[1], KINDS = ['c', 'p', 'h'], item = (k, id) => G.FIT[k].find(x => x.id === id && owns(x)) || G.FIT[k][0], skin = () => G.look(Object.fromEntries(KINDS.map(k => [k, item(k, (W.fit || {})[k]).id]))), prog = s => `${Math.min(W[s.need[0]], s.need[1])} de ${s.need[1]} ${NEED[s.need[0]][s.need[1] === 1 ? 0 : 1]}`;
const ALL = KINDS.flatMap(k => G.FIT[k].map(x => ({ ...x, k }))), wear = x => G.look({ ...W.fit, [x.k]: x.id }), WHAT = { c: 'Cor', p: 'Pele', h: 'Chapéu' };
const O = { first: false, shake: !matchMedia('(prefers-reduced-motion:reduce)').matches, fps: false }; try { Object.assign(O, JSON.parse(localStorage.getItem('sobraum.opt') || '{}')); } catch {}
const saveO = () => { try { localStorage.setItem('sobraum.opt', JSON.stringify(O)); } catch {} st.first = O.first; st.calm = !O.shake; $('fps').hidden = !O.fps; };

G.debug = { auto: 0, fast: false, speed: 1 }; const st = new G.Stage($('c')); saveO(); let hold = 0, slow = 0, lobby = null, m = null, view = null, S = null, mode = 'menu', speed = 1, acc = 0, free = false, token = 0, stake = 20, pick = null, specName = null, paused = false, onBack = null;
const bind = on => { for (const k in on) { const e = $(k); if (e) e.addEventListener('click', on[k]); } }, show = (html, on = {}, back = null) => { ui.innerHTML = html; onBack = back; bind(on); };
const say = (t, ms = 900, cls = '') => { const e = $('say'); e.textContent = t; e.className = cls; void e.offsetWidth; e.classList.add('v'); clearTimeout(say.t); if (ms) say.t = setTimeout(() => e.classList.remove('v'), ms); };
const mkLobby = () => { lobby = new G.Lobby(st); view = S = null; };
const touch = matchMedia('(pointer:coarse)').matches; let usedTouch = touch; document.body.classList.toggle('tch', touch);

// ---- Retratos ----
const pf = (look, cls = '') => `<img class="pf ${cls}" style="${G.pic(look)}" alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">`;

// ---- Menu ----
const nextSkin = () => ALL.filter(s => !owns(s)).sort((a, b) => W[b.need[0]] / b.need[1] - W[a.need[0]] / a.need[1] || a.need[1] - b.need[1])[0];
function home() {
  token++; mode = 'menu'; m = null; $('hud').hidden = true; closeOver(); if (!lobby || lobby.items.length || lobby.happy) mkLobby(); lobby.side = false; lobby.home = true; lobby.em = null; lobby.setCoins(2000); if (!lobby.me || lobby.me.look !== skin()) lobby.hero(skin()); const poor = W.coins < C.entry, bonus = W.bonus !== day(), nx = nextSkin();
  show(`<section class="home"><div class="logo">Sobra<br>Um</div><div class="purse">${bonus ? `<button id="bonus">Bónus diário <span class="gold">+${C.dailyBonus}</span></button>` : ''}<div class="pill" title="As tuas moedas">${coins(W.coins)}</div></div>
  <nav class="nav"><button class="play" id="play"><b>${poor ? 'Treinar grátis' : 'Jogar'}</b><small>${poor ? 'Sem moedas para a entrada. O treino não paga nem dá prémio.' : `Entrada ${C.entry}. Jackpot ${nf(C.entry * C.players)}.`}</small></button><button id="skins">Personalizar</button><button id="test">Testar provas</button><button id="help">Como se joga</button><button id="opts">Definições</button></nav>
  ${nx ? `<div class="who"><div class="next">${pf(wear(nx))}<b>${WHAT[nx.k]} ${nx.name}</b><small>A seguir: ${prog(nx)}</small></div><div class="bar"><i style="width:${Math.min(100, W[nx.need[0]] / nx.need[1] * 100)}%"></i></div></div>` : ''}
  <div class="foot">${W.games ? `${W.games} ${W.games === 1 ? 'partida' : 'partidas'}, ${W.wins} ${W.wins === 1 ? 'vitória' : 'vitórias'}, melhor lugar ${W.best}.º. ` : ''}Moedas fictícias, sem dinheiro real.</div></section>`,
  { play: () => search(poor), bonus: () => { W.coins += C.dailyBonus; W.bonus = day(); save(); G.snd.coin(); setTimeout(() => G.snd.coin(), 90); home(); }, skins: () => skins(), test, help, opts: () => options() });
}
const EMO = [['run', 'Correr'], ['jump', 'Saltar'], ['push', 'Empurrar'], ['dance', 'Festejar'], ['fear', 'Assustar'], ['hit', 'Cair']], VOX = { jump: 'hop', dance: 'yay', fear: 'eek', hit: 'ow', push: 'hop' };
const emote = k => { lobby.emote(k); const sp = lobby.me.look.sp; if (VOX[k]) G.snd.voice(VOX[k], sp); if (k === 'hit') G.snd.hit(); if (k === 'push') G.snd.shove(); };
// O teu Sobra: cor, pele e chapéu, cada um à parte. O que já é teu fica logo vestido; o resto dá para ver e testar
let tab = 'c', see = null;
function skins() {
  see = see || { ...W.fit }; const look = G.look(see), miss = KINDS.map(k => ({ k, ...G.FIT[k].find(x => x.id === see[k]) })).filter(x => !owns(x)); lobby.side = 'zoom'; lobby.home = false; if (lobby.me.look !== look) { lobby.hero(look); G.snd.boing(0.3); } const top = ui.querySelector('.scroll')?.scrollTop || 0, old = !!ui.querySelector('.sheet'), out = () => { see = null; home(); };
  show(`<section class="panel sheet ${old ? 'still' : ''}"><div class="head"><h2>O teu Sobra</h2><button id="back" class="txt">Voltar</button></div>
  <div class="scroll" style="display:grid;gap:14px;align-content:start">${seg('tb', KINDS.map(k => WHAT[k]), KINDS.indexOf(tab))}<div class="grid">${G.FIT[tab].map(x => `<button id="s_${x.id}" class="sk ${x.id === see[tab] ? 'sel' : ''} ${owns(x) ? '' : 'lock'}">${pf(G.look({ ...see, [tab]: x.id }))}<b>${x.name}</b>${owns(x) ? '' : `<small>${prog(x)}</small>`}</button>`).join('')}</div></div>
  <div style="display:grid;gap:12px"><div class="acts">${EMO.map(([k, n]) => `<button id="e_${k}">${n}</button>`).join('')}</div><div class="row"><small>${miss.length ? `Por desbloquear: ${miss.map(x => `${WHAT[x.k].toLowerCase()} ${x.name} (${prog(x)})`).join(', ')}.` : 'Só muda o aspeto. Todos correm o mesmo.'}</small><button class="cta" id="try">Testar numa prova</button></div></div></section>`,
  { back: out, try: () => { T.look = look; see = null; test(); }, ...Object.fromEntries(KINDS.map((k, i) => ['tb' + i, () => { tab = k; skins(); }])), ...Object.fromEntries(EMO.map(([k]) => ['e_' + k, () => emote(k)])), ...Object.fromEntries(G.FIT[tab].map(x => ['s_' + x.id, () => { see = { ...see, [tab]: x.id }; if (owns(x)) { W.fit = { ...W.fit, [tab]: x.id }; save(); } skins(); }])) }, out); const q = ui.querySelector('.scroll'); q.scrollTop = top; q.style.touchAction = 'pan-y';
}
function help() {
  lobby.side = true;
  show(`<section class="panel sheet"><div class="head"><h2>Como se joga</h2><button id="back" class="txt">Voltar</button></div><div class="scroll" style="display:grid;gap:22px;align-content:start"><p class="dim">Cada partida tem 5 provas. As duas primeiras são sorteadas e há sempre pelo menos uma corrida.</p><ul class="how">${ORDER.map(k => `<li><span class="n">${IN[k]} → ${C.passes[k]}</span><h3>${INFO[k].name}</h3><span class="dim">${INFO[k].what}</span></li>`).join('')}</ul>
  <div><h3>O pote</h3><p class="dim">Os 20 pagam ${C.entry} moedas. Antes da final, os 3 votam em segredo. Se todos quiserem dividir, o pote reparte-se. Basta um querer jogar para haver final. Dividir não conta como vitória.</p></div>
  <div><h3>As apostas</h3><p class="dim">Quem sai pode apostar até ${C.betMax} moedas em quem vai ganhar. Esse dinheiro vai para um pote à parte e reparte-se por quem acertar. Quem aposta mais cedo recebe uma parte maior.</p></div></div></section>`, { back: home }, home);
}

// ---- Definições (no menu e na pausa) ----
const seg = (id, opts, on) => `<span class="seg">${opts.map((o, i) => `<button id="${id}${i}" class="${i === on ? 'sel' : ''}">${o}</button>`).join('')}</span>`;
function options(back) {
  const inside = !!back, el = inside ? over : ui, old = !!el.querySelector('.set'), full = document.fullscreenElement, G0 = ['Auto', 'Máximos', 'Altos', 'Médios', 'Leves'], again = () => options(back), sl = (id, v) => `<span class="sl"><input type="range" id="${id}" min="0" max="100" value="${Math.round(v * 100)}" style="--v:${v * 100}%"><output>${Math.round(v * 100)}</output></span>`; if (!inside && lobby) lobby.side = true;
  const html = `<section class="panel opt ${inside ? '' : 'side'} ${old ? 'still' : ''}"><div class="head"><h2>Definições</h2><button id="oBack" class="txt">Voltar</button></div><div class="set">
  <label for="vM">Música</label>${sl('vM', G.snd.vol.music)}<label for="vS">Efeitos</label>${sl('vS', G.snd.vol.sfx)}<span>Som</span>${seg('mu', ['Ligado', 'Desligado'], +G.snd.muted)}
  <span>Gráficos</span>${seg('gq', G0, st.auto ? 0 : st.q + 1)}<span>Câmara</span>${seg('cm', ['Atrás', 'Nos olhos'], +O.first)}<span>Abanar a câmara</span>${seg('sh', ['Sim', 'Não'], +!O.shake)}<span>Mostrar FPS</span>${seg('fp', ['Não', 'Sim'], +O.fps)}${document.fullscreenEnabled ? `<span>Ecrã inteiro</span>${seg('fs', ['Não', 'Sim'], +!!full)}` : ''}</div></section>`;
  const on = { oBack: back || home, mu0: () => { G.snd.muted && G.snd.toggle(); again(); }, mu1: () => { G.snd.muted || G.snd.toggle(); again(); }, cm0: () => { O.first = false; st.camSet = false; saveO(); again(); }, cm1: () => { O.first = true; st.camSet = false; saveO(); again(); }, sh0: () => { O.shake = true; saveO(); again(); }, sh1: () => { O.shake = false; saveO(); again(); }, fp0: () => { O.fps = false; saveO(); again(); }, fp1: () => { O.fps = true; saveO(); again(); }, fs0: () => full && document.exitFullscreen().then(again), fs1: () => document.documentElement.requestFullscreen().then(again).catch(() => {}) }; G0.forEach((_, i) => on['gq' + i] = () => { i ? st.setQ(i - 1, false) : st.setQ(1, true); again(); });
  if (inside) { over.innerHTML = html; over.hidden = false; bind(on); over.back = back; } else show(html, on, home); for (const [id, k] of [['vM', 'music'], ['vS', 'sfx']]) $(id).addEventListener('input', e => { const v = +e.target.value; e.target.style.setProperty('--v', v + '%'); e.target.nextElementSibling.value = v; G.snd.setVol(k, v / 100); if (k === 'sfx') G.snd.play('click', { gap: 0.12 }); });
}

// ---- Pausa ----
const closeOver = () => { over.hidden = true; over.innerHTML = ''; over.back = null; if (paused) { paused = false; G.snd.muffle(false); } };
function pause() {
  if (!S || mode !== 'play' || G.debug.nopause) return; paused = true; G.snd.muffle(true); const inn = inGame();
  over.innerHTML = `<section class="panel pause"><h2>Pausa</h2><div class="stack"><button class="cta" id="pGo">Continuar</button>${m.test ? '<button id="pRe">Recomeçar a prova</button>' : ''}<button id="pOp">Definições</button><button id="pOut">${m.test ? 'Escolher outra prova' : inn && !free ? `Desistir e perder a entrada (${C.entry})` : 'Sair para o menu'}</button></div></section>`; over.hidden = false; over.back = closeOver;
  bind({ pGo: closeOver, pRe: () => { closeOver(); runTest(); }, pOp: () => options(pause), pOut: () => { closeOver(); if (m.test) { mkLobby(); return test(); } if (W.pending) { W.pending = false; W.games++; save(); } home(); } }); $('pGo').focus({ preventScroll: true });
}

// ---- Modo de teste: uma prova de cada vez, com qualquer personagem ----
const T = { k: 'race', solo: false, lvl: 1, look: null };
function test() {
  token++; mode = 'menu'; m = null; $('hud').hidden = true; if (!lobby || lobby.items.length || lobby.happy) mkLobby(); lobby.side = true; lobby.home = true; lobby.setCoins(0); const sk = T.look || skin(), top = ui.querySelector('.games')?.parentNode.scrollTop || 0; if (!lobby.me || lobby.me.look !== sk) lobby.hero(sk); const old = !!ui.querySelector('.games'), bs = T.solo && T.k === 'bomb';
  show(`<section class="panel sheet ${old ? 'still' : ''}"><div class="head"><h2>Testar provas</h2><button id="back" class="txt">Voltar</button></div><div class="scroll" style="display:grid;gap:18px;align-content:start">
  <div class="games">${ORDER.map(k => `<button id="t_${k}" class="${T.k === k ? 'sel' : ''}"><b>${INFO[k].name}</b><span class="dim num">${IN[k]} → ${C.passes[k]}</span>${T.k === k ? `<small>${INFO[k].what}</small>` : ''}</button>`).join('')}</div>
  <div class="set"><span>Adversários</span>${seg('so', ['Com bots', 'Sozinho'], +T.solo)}${T.solo && !bs ? '' : `<span>Nível dos bots</span>${seg('lv', ['Fácil', 'Normal', 'Difícil'], T.lvl)}`}</div>${bs ? '<small>A bomba precisa de um alvo, por isso jogas contra um bot.</small>' : ''}</div>
  <div class="row"><small>Não gasta nem dá moedas.</small><button id="fit" class="txt">Mudar o aspeto</button><button class="cta" id="go">Começar</button></div></section>`,
  { back: () => { T.look = null; home(); }, fit: () => { T.look = null; skins(); }, go: runTest, so0: () => { T.solo = false; test(); }, so1: () => { T.solo = true; test(); }, ...Object.fromEntries([0, 1, 2].map(i => ['lv' + i, () => { T.lvl = i; test(); }])), ...Object.fromEntries(ORDER.map(k => ['t_' + k, () => { T.k = k; test(); }])) }, home); ui.querySelector('.scroll').scrollTop = top;
}
function runTest() {
  const k = T.k, r = G.rng(G.debug.seed ?? (Math.random() * 1e9 | 0)), n = T.solo ? (k === 'bomb' ? 2 : 1) : IN[k], q = T.solo ? (k === 'light' || k === 'press' ? 0 : 1) : C.passes[k], bots = G.makeBots(n - 1, r); const mix = r() * 90 | 0; bots.forEach(b => { b.look = G.botSkin(b.id + mix); if (T.lvl !== 1) b.skill = T.lvl ? 0.8 + r() * 0.15 : 0.12 + r() * 0.2; }); free = true;
  const me = { id: 0, name: 'Tu', bot: false, skill: 0.5, pos: [], look: T.look || skin(), ...(G.debug.auto ? { bot: true, skill: G.debug.auto } : {}) }, players = [me, ...bots];
  m = { test: true, players, alive: players.map(p => p.id), pot: 0, bets: [], i: ORDER.indexOf(k), kind: k, p: id => players[id], needsVote: () => false, start: () => new G.ROUNDS[k](players, q, r) }; intro();
}
function testEnd() {
  const k = S.kind, c = S.cs.find(c => c.id === 0), pos = S.ranking.indexOf(0) + 1, n = S.cs.length, solo = n === 1, big = k === 'light' ? `${S.t.toFixed(1).replace('.', ',')} s` : k === 'press' ? `${S.n} ${S.n === 1 ? 'prensa' : 'prensas'}` : RUN[k] && !c.fin ? 'Não chegaste' : scoreOf(k, 0), what = { light: 'na luz até ficares sem energia', press: 'aguentadas até seres esmagado', star: 'de média', brake: 'da borda, na melhor tentativa', bomb: '', race: c.fin ? 'até à meta' : 'o rolo apanhou-te', kart: c.out ? 'ficaste sem corda na volta ' + (Math.max(0, c.lap) + 1) : 'nas três voltas' }[k], key = k + (T.solo ? 'S' : '');
  show(`<section class="panel ${solo ? '' : 'wide'}"><h2>${solo ? INFO[k].name : `${pos}.º em ${n}`}</h2>${solo ? `<div><div class="big gold">${big}</div><p class="dim">${what}</p></div>` : `<p class="dim">${INFO[k].name}. ${pos <= S.q ? 'Numa partida, tinhas passado.' : 'Numa partida, tinhas saído aqui.'}</p>${board(k)}`}<div class="row"><button id="tp">Outra prova</button><button id="tn" class="txt">Prova seguinte</button><button class="cta" id="tr">Repetir</button></div></section>`, { tp: () => { mkLobby(); test(); }, tn: () => { T.k = ORDER[(ORDER.indexOf(k) + 1) % ORDER.length]; runTest(); }, tr: runTest }, () => { mkLobby(); test(); });
}

// ---- Pesquisa de sala ----
async function search(training) {
  const my = ++token; free = training; if (!free) { W.coins -= C.entry; W.pending = true; save(); } mode = 'menu'; if (!lobby) mkLobby(); lobby.happy = false; lobby.side = true; lobby.home = true; lobby.fill = 0; lobby.rest.forEach(c => c.h = 0);
  m = new G.Match({ look: skin(), ...(G.debug.auto ? { bot: true, skill: G.debug.auto } : {}) }, G.debug.seed ?? (Math.random() * 1e9 | 0)); const mix = m.r() * 90 | 0; m.players.forEach(p => { if (p.id) p.look = G.botSkin(p.id + mix); }); // todos diferentes
  const stop = () => { if (my !== token) return; if (!free) { W.coins += C.entry; W.pending = false; save(); } mkLobby(); home(); };
  show(`<section class="panel side"><h2 id="sT">À procura de sala</h2><div class="row"><span class="big num" id="sN">1</span><span class="dim">de 20 jogadores</span><span class="pill end"><i class="coin"></i><span id="sP">${C.entry}</span></span></div><div class="seats">${m.players.map(p => `<span id="q${p.id}">${p.id ? '' : pf(p.look)}</span>`).join('')}</div><div class="row"><small>Nesta versão, os outros 19 são bots.</small><button id="cx" class="end">Cancelar</button></div></section>`, { cx: stop }, stop);
  lobby.setCoins(C.entry);
  for (let i = 1; i < 20; i++) { await wait(C.searchSeconds * 1000 / 19 * (0.5 + Math.random()) * (G.debug.fast ? 0.05 : 1)); if (my !== token) return; lobby.join(m.players[i].look, i - 1); lobby.setCoins((i + 1) * C.entry); $('q' + i).innerHTML = pf(m.players[i].look); $('sN').textContent = i + 1; $('sP').textContent = nf((i + 1) * C.entry); G.snd.join(i); if (i % 3 === 0) G.snd.coin(0.5); }
  $('sT').textContent = 'Sala cheia'; $("cx").hidden = true; onBack = null; G.snd.full(); await wait(G.debug.fast ? 300 : 1600); if (my === token) intro();
}

// ---- Rondas ----
const inGame = () => m.alive.includes(0), ARW = '<svg viewBox="0 0 26 16"><path d="M1 8h22M16 1.5 23 8l-7 6.5"/></svg>';
function intro() {
  if (m.needsVote()) return inGame() ? vote() : (m.vote(), voteResult());
  const k = m.kind, I = INFO[k]; S = m.start(); lobby = null; view = new G.RoundView(st, S, m.players); mode = 'hold'; acc = 0; speed = inGame() ? 1 : speed; $('hud').hidden = true; was = {}; G.snd.title();
  const my = ++token, go = () => { if (my !== token) return; ui.innerHTML = ''; count(); }, n = S.cs.length, alone = m.test && T.solo;
  show(`<section class="panel intro">${m.test ? '' : `<div class="steps" aria-label="Prova ${m.i + 1} de 5">${m.order.map((_, i) => `<i class="${i < m.i ? 'd' : i === m.i ? 'n' : ''}"></i>`).join('')}</div>`}<h2>${I.name}</h2><p>${I.what}</p>${alone ? `<p class="dim">${{ light: 'Sozinho: vê quanto tempo aguentas.', press: 'Sozinho: vê quantas prensas aguentas.', bomb: 'Um contra um.', star: 'Sozinho: três tentativas.', brake: 'Sozinho: três tentativas.', race: 'Sozinho contra o rolo e o relógio.', kart: 'Sozinho contra o relógio.' }[k]}</p>` : `<div class="flow"><span>${n}</span>${ARW}<span class="gold">${S.q}</span><small class="dim">${I.pass}</small></div>`}${inGame() ? `<div class="keys">${usedTouch ? I.touch : I.keys}</div>` : ''}<div class="row"><button class="cta" id="ok">${inGame() ? 'Pronto' : 'Ver'}</button></div></section>`, { ok: go });
  if (!inGame()) setTimeout(go, 2600);
}
async function count() {
  const my = ++token, I = INFO[S.kind]; $('hud').hidden = false; $('hName').textContent = I.name; $('hPotW').hidden = !!m.test; $('hPot').textContent = nf(m.pot); $('chips').innerHTML = ''; $('chips')._h = null; $('pips')._h = null; $('say').className = ''; const me = inGame();
  $('joy').hidden = !(me && I.move && usedTouch); $('act').hidden = !(me && usedTouch); $('act').textContent = $('dashT').textContent = I.act; $('spec').hidden = me; $('bFast').classList.toggle('sel', speed > 1); specName = null; hud();
  for (const n of [3, 2, 1]) { say(n, 0); G.snd.count(); await wait(G.debug.fast ? 60 : 650); if (my !== token) return; }
  say(S.kind === 'star' ? 'Atenção…' : 'Já!', 600, 'good'); G.snd.go(); mode = 'play'; hitQ = false;
}
const sec = t => t.toFixed(1).replace('.', ',') + ' s';
const runInfo = (me, n) => { const lap = S.kind === 'kart' ? `Volta ${G.clamp((me || focus()).lap + 1, 1, S.laps)} de ${S.laps}, ` : ''; return me && me.out ? `${S.fin.length} já chegaram` : me && me.fin ? `Chegaste em ${me.fin}.º` : n === 1 ? lap + sec(S.t) : lap + (me ? `${S.pos(me)}.º, ` : '') + (cutNow() ? `saem ${cutNow()}` : `passam ${S.q}`); };
// quantos saem no fim desta volta, e até que lugar se está a salvo
const cutNow = () => { if (S.kind !== 'kart') return 0; const l = (S.cs.find(c => c.id === 0) || focus()).lap; return l < S.laps - 1 ? S.cuts[Math.max(0, l)] : 0; };
const safePos = () => S.kind === 'kart' ? S.safe(S.cs.find(c => c.id === 0) || focus()) : S.q;
function hud() {
  const me = S.cs.find(c => c.id === 0), n = S.cs.length, k = S.kind, tries = k === 'star' || k === 'brake', left = n - (S.fell || []).length; let t = RUN[k] ? runInfo(me, n) : tries ? `Tentativa ${Math.min(3, S.n + 1)} de 3${k === 'brake' ? ', ' + ['lento', 'médio', 'rápido'][[13, 16, 19].indexOf(S.V)] : ''}` : n === 1 ? (k === 'press' ? `Prensa ${Math.max(1, S.n + 1)}` : `${Math.floor(S.t)} s`) : `${left} em jogo, passam ${S.q}`;
  if ($('hInfo').textContent !== t) $('hInfo').textContent = t; const at = RUN[k] && me && !me.out ? S.pos(me) - 1 : 0, h0 = at + '/' + n + '/' + left + '/' + (me && me.out) + '/' + S.n + '/' + safePos(); if ($('pips')._h !== h0) { $('pips')._h = h0; const mine = me && !me.out, sq = safePos(); $('pips').innerHTML = tries ? [0, 1, 2].map(i => `<i class="${i < S.n ? '' : i === S.n ? 'me' : 'x'}"></i>`).join('') : n === 1 ? '' : Array.from({ length: n }, (_, i) => (i === sq ? '<i class="cutp"></i>' : '') + `<i class="${i >= left ? 'x' : i === at && mine ? 'me' : ''}"></i>`).join(''); }
  if (me && tries) { const h = me.res.map(r => k === 'star' ? (r >= 1000 ? '<span class="bad">Falhou</span>' : `<span>${r} ms</span>`) : r > 90 ? '<span class="bad">Caíste</span>' : `<span>${r.toFixed(2).replace('.', ',')} m</span>`).join(''); if ($('chips')._h !== h) $('chips').innerHTML = $('chips')._h = h; }
  const live = me && !me.out && !S.done; $('act').classList.toggle('cd', !!(live && me.cd > 0));
  $('cord').hidden = !(live && k === 'light'); if (live && k === 'light') { $('cordF').style.transform = `scaleX(${me.w.toFixed(3)})`; $('cord').classList.toggle('low', me.w < 0.35); }
  $('dash').hidden = !(live && INFO[k].move && k !== 'race' && !(RUN[k] && me.fin) && (!usedTouch || k === 'kart')); if (live && INFO[k].move) $('dashF').style.transform = `scaleX(${k === 'kart' ? (me.boost > 0 ? 1 : Math.min(1, me.ch / 1.15)).toFixed(2) : me.cdMax ? 1 - me.cd / me.cdMax : 1})`; if (k === 'kart') $('dash').classList.toggle('full', !!live && (me.boost > 0 || me.ch > 1.15));
  $('map').hidden = k !== 'kart'; if (k === 'kart') drawMap(me && !me.out ? me : focus()); $('hInfo').classList.toggle('bad', k === 'kart' && !!live && !me.fin && n > 1 && S.pos(me) > safePos());
  if (!me) { const c = focus(); if (c && specName !== c.id) { specName = c.id; $('specT').textContent = 'A ver ' + m.p(c.id).name; } }
}
// Mapa da pista, no canto
const drawMap = f => {
  const cv = $('map'), x = cv.getContext('2d'), { S: P, N } = S.tr, Z = cv.width; let mp = S.tr.map; if (!mp) { const a = P.map(p => p.x), b = P.map(p => p.z), x0 = Math.min(...a), x1 = Math.max(...a), z0 = Math.min(...b), z1 = Math.max(...b), k = (Z - 44) / Math.max(x1 - x0, z1 - z0); mp = S.tr.map = { k, x: Z / 2 - (x0 + x1) / 2 * k, y: Z / 2 - (z0 + z1) / 2 * k }; mp.path = [0, 1].map(up => { const q = new Path2D(); let on = false; for (let i = 0; i <= N; i++) { const s = P[i % N]; if (up && s.y < 5 || s.gap) { on = false; continue; } q[on ? 'lineTo' : 'moveTo'](s.x * k + mp.x, s.z * k + mp.y); on = true; } return q; }); }
  x.clearRect(0, 0, Z, Z); x.lineJoin = x.lineCap = 'round'; for (const q of mp.path) { x.strokeStyle = 'rgba(14,10,18,.75)'; x.lineWidth = 17; x.stroke(q); x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineWidth = 9; x.stroke(q); }
  const s = P[0]; x.strokeStyle = '#ff5147'; x.lineWidth = 6; x.beginPath(); x.moveTo((s.x - 11) * mp.k + mp.x, s.z * mp.k + mp.y); x.lineTo((s.x + 11) * mp.k + mp.x, s.z * mp.k + mp.y); x.stroke();
  for (const c of S.cs.slice().sort((a, b) => (a === f) - (b === f))) { if (c.out) continue; const me = c === f; x.beginPath(); x.arc(c.x * mp.k + mp.x, c.z * mp.k + mp.y, me ? 12 : 7.5, 0, 7); x.fillStyle = me ? '#ffd21f' : '#' + st.toys[c.id].look.a.toString(16).padStart(6, '0'); x.fill(); x.lineWidth = me ? 4 : 2.5; x.strokeStyle = '#17130a'; x.stroke(); }
};
const focus = () => S.cs.find(c => c.id === 0 && !(c.cut && S.t - c.outT > 2.4)) || S.cs.find(c => c.id === pick && !c.out && !c.fall) || (S.bombs && S.bombs[0] && S.cs.find(c => c.id === S.bombs[0].on)) || (RUN[S.kind] && S.cs.filter(c => !c.out && !c.fin).sort((a, b) => S.prog(b) - S.prog(a))[S.q - 1 - S.fin.length]) || S.cs.find(c => !c.out && !c.fall) || S.cs[0];

const arrive = (c, me) => { if (!c.fin || c.arr) return; c.arr = 1; if (c === me) { say(c.fin + '.º lugar!', 1600, 'good'); G.snd.ok(); G.snd.voice('yay', sp2(c)); st.burst(c.x, c.y + 2, c.z, GOLD, 60, 7, { flat: 1, size: 0.17, life: 1.8, g: 9 }); $('joy').hidden = $('act').hidden = true; if (!S.done) later(1800, () => { if (mode === 'play') speed = 2.5; }); } else if (Math.hypot(c.x - st.look.x, c.z - st.look.z) < 30) { st.burst(c.x, c.y + 2, c.z, GOLD, 14, 5, { flat: 1, size: 0.13, life: 1.2, g: 9 }); G.snd.any('coin', 3, { v: 0.16, gap: 0.2 }); } };
// Reage ao que aconteceu na simulação: som, partículas, câmara, avisos
let was = {};
const GOLD = [0xffd21f, 0xffffff, 0xff5147, 0x3aa8ff, 0x56e39f];
function gone(c, me) { // alguém saiu
  const y = st.toys[c.id]; if (y.arrow) y.arrow.visible = y.ring.visible = false;
  if (c === me) { G.snd.bad(); G.snd.voice('aw', y.look.sp); $('joy').hidden = $('act').hidden = true; if (!S.done) later(1500, () => { if (mode === 'play') speed = 2.5; }); } else { G.snd.out(); G.snd.voice('aw', y.look.sp, c); } if (st.excite) st.excite.value = 1;
}
const sp2 = c => st.toys[c.id].look.sp, later = (ms, f) => { const s = S; setTimeout(() => s === S && f(), ms); };
function events() {
  const me = S.cs.find(c => c.id === 0), f = focus();
  for (const c of S.cs) { const sp = st.toys[c.id].look.sp; if (c.bumped) { G.snd.bump(c.bumped, c); c.bumped = 0; }
    const near = c === me || Math.hypot(c.x - f.x, c.z - f.z) < 9;
    if (c.hurt) { c.hurt = false; if (near) { if (c === me) st.burst(c.x, c.y + 0.8, c.z, 0xffc070, 9, 4.5, { glow: 5, size: 0.06, life: 0.4 }); G.snd.hit(c); if (c === me) G.snd.voice('ow', sp, c); } if (c === me) { st.shake = Math.max(st.shake, 0.75); hold = 0.05; } }
    if (c.shove) { c.shove = false; if (near) { G.snd.shove(c); st.puff(c.x, c.z, 4, 2.4, 0.26); } if (c === me) st.kick = 2; }
    if (c.dashed) { c.dashed = false; if (near) { G.snd.dash(c); st.puff(c.x, c.z, 7, 1.6, 0.34); } if (c === me) st.kick = 7; }
    if (c.land > 0.15 && !c.lnd) st.puff(c.x, c.z, 5, 2, 0.28); c.lnd = c.land > 0;
    if (c.fresh) { c.fresh = false; if (S.kind === 'kart') { c.fresh0 = true; continue; } if (c === me) S.kind === 'star' ? (c.burn ? (say('Cedo demais!', 1000, 'warn'), G.snd.fake(), G.snd.voice('ow', sp), st.shake = 0.8) : (say(c.now + ' ms', 1000, c.now < 260 ? 'good' : ''), G.snd.good())) : G.snd.brake(c); }
    if (c.out && !c.seen) { c.seen = true; c.outT = S.t;
      if (c.dead) { G.snd.sleep(c); st.tag(c.id, null); if (c === me) say('Ficaste sem energia', 1500, 'warn'); gone(c, me); }
      if (c.boom) { st.fling(c.id, c.vx * 0.5 + (Math.random() - 0.5) * 5, 13, c.vz * 0.5 + (Math.random() - 0.5) * 5, true); if (c === me) say('Rebentaste!', 1500, 'warn'); gone(c, me); }
      if (c.cut) { st.fling(c.id, c.vx * 0.4 + (Math.random() - 0.5) * 8, 15, c.vz * 0.4 + (Math.random() - 0.5) * 8); if (near || c === me) { G.snd.boing(0.8, c); st.puff(c.x, c.z, 10, 2.4, 0.7, 0x6a6670, c.y + 0.9); } if (c === me) say('Ficaste sem corda!', 1600, 'warn'); gone(c, me); }
      if (c.flat) { G.snd.splat(c); st.toys[c.id].squash(); st.tag(c.id, null); const g = st.toys[c.id].g; g.position.y = 0; if (c === me) say('Esmagado!', 1500, 'warn'); gone(c, me); } }
  }
  if (S.kind === 'race') { for (const c of S.cs) { const near = Math.hypot(c.x - f.x, c.z - f.z) < 9; if (c.jumped) { c.jumped = false; if (near) { G.snd.any('boing', 4, { v: c === me ? 0.2 : 0.05, p: c, gap: 0.12 }); st.puff(c.x, c.z, 3, 1.6, 0.24); } } if (c.squish) { c.squish = false; st.toys[c.id].sp.sq.v -= 16; if (c === me) { G.snd.splat(c); st.shake = 1; } } if (c.falls !== (c.fl0 || 0)) { c.fl0 = c.falls; if (near || c === me) G.snd.fall(c); if (c === me) say('Caíste!', 800, 'warn'); } arrive(c, me); }
    const d = me && !me.out && !me.fin ? -me.z - S.rd : 99; if (d < 7 && !was.rl) { was.rl = 1; say('O rolo!', 800, 'warn'); G.snd.warn(3); } else if (d > 12) was.rl = 0; }
  if (S.kind === 'kart') { for (const c of S.cs) { const near = Math.hypot(c.x - f.x, c.z - f.z) < 12, y = c.y + 0.25; if (c.turbo) { if (near) { G.snd.turbo(c); st.burst(c.x - Math.sin(c.face), y, c.z + Math.cos(c.face), c.turbo > 1 ? 0xff5a20 : 0x40c8ff, 16, 4, { glow: 8, size: 0.09, life: 0.4 }); } if (c === me) st.kick = 8; c.turbo = 0; } if (c.fresh0) { c.fresh0 = false; if (near) G.snd.turbo(c); if (c === me) st.kick = 7; } if (c.ram != null) { const v = c.ram; c.ram = null; if (c === me) { say(m.p(v).name + ' a rodopiar!', 900, 'good'); st.kick = 5; G.snd.good(); } } if (c.by != null) { const w = c.by; c.by = null; if (c === me) say(m.p(w).name + ' abalroou-te!', 900, 'warn'); } if (c.wall) { if (c === me && c.wall > 5) st.shake = Math.max(st.shake, 0.45); if (near) st.burst(c.x, y, c.z, 0xffc070, 6, 3, { glow: 6, size: 0.05, life: 0.3 }); c.wall = 0; } if (c.falls !== (c.fl0 || 0) && c.falls) { c.fl0 = c.falls; if (near) G.snd.fall(c); if (c === me) { say('Fora da pista!', 900, 'warn'); G.snd.voice('eek', sp2(c)); } } if (c.lapped) { c.lapped = false; if (c === me && c.lap > 0 && c.lap < S.laps) { G.snd.good(); say(c.lap === S.laps - 1 ? 'Última volta!' : 'Volta ' + (c.lap + 1), 1100, 'good'); } } arrive(c, me); }
    if (me && !me.out && !me.fin && S.cs.length > 1 && cutNow() && S.pos(me) > S.safe(me) && G.mod(me.d, S.tr.N) > S.tr.N * 0.72 && was.zone !== me.lap) { was.zone = me.lap; say('Estás na zona de saída!', 1300, 'warn'); G.snd.warn(2); } }
  if (S.bang) { const { x, z } = S.bang; S.bang = null; G.snd.boom(S.cs.length > 1 ? { x, z } : null); st.flash = 1; st.shake = 1.5; st.kick = 9; hold = 0.09; slow = 0.55; st.burst(x, 0.9, z, [0xff7a20, 0xffd070, 0xff3a10], 70, 11, { glow: 9, size: 0.11, life: 0.8, up: 9 }); st.burst(x, 0.9, z, 0x2a2024, 26, 9, { size: 0.2, life: 1.4 }); st.puff(x, z, 26, 5.5, 1.3, 0x6a5148, 0.6); }
  if (S.kind === 'light') { if (S.blackout) { S.blackout = false; G.snd.off(); st.shake = 0.35; if (me && !me.out) say('Às escuras!', 900, 'warn'); } if (was.dk && !(S.dark > 0)) G.snd.on(); was.dk = S.dark > 0; if (S.split && !was.sp) { was.sp = 1; say('Duas luzes', 1100); G.snd.on(); } }
  if (S.kind === 'bomb') { if (S.fresh) { S.fresh = false; const mine = S.bombs.some(b => b.on === 0); say(mine ? 'Tens a bomba!' : me && !me.out ? 'Foge!' : 'Nova bomba', 1100, mine ? 'warn' : ''); mine ? G.snd.pass(true) : G.snd.warn(0); if (mine) st.shake = 0.7; } for (const b of S.bombs) { if (b.passed) { const [a, c] = b.passed; b.passed = null; const q = S.cs.find(o => o.id === c); st.burst(q.x, 1, q.z, 0xffa040, 14, 5, { glow: 6, size: 0.06, life: 0.4 }); if (c === 0 || a === 0) G.snd.pass(c === 0); else G.snd.bump(8, q); if (c === 0) { say('Tens a bomba!', 900, 'warn'); st.shake = 0.8; st.kick = 5; } else if (a === 0) say('Passaste-a!', 800, 'good'); } b.bt = (b.bt || 0) + (2 + (1 - b.f / b.max) ** 2 * 9) / 60; const n = Math.floor(b.bt); if (b.tk !== n) { b.tk = n; const h = S.cs.find(o => o.id === b.on), d = Math.hypot(h.x - f.x, h.z - f.z), v = b.on === f.id ? 0.75 : 0.4 * Math.max(0, 1 - d / 7); if (v > 0.04) G.snd.tock(1 - b.f / b.max, v); } } }
  if (S.kind === 'press') { if (S.fresh) { S.fresh = false; G.snd.warn(S.n); if (me && !me.out && S.n < 2) say('Para o buraco!', 800); else if (S.holes.length < S.cs.filter(c => !c.out).length) say(S.holes.length === 1 ? 'Só um lugar!' : 'Falta um lugar!', 900); } if (S.jumped) { S.jumped = false; G.snd.jump(); say('Mudou!', 500, 'warn'); st.shake = 0.4; }
    if (S.hitFloor) { S.hitFloor = false; G.snd.slam(); st.shake = 1.7; st.kick = -6; hold = 0.1; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; st.puff(Math.cos(a) * 8.3, Math.sin(a) * 8.3, 1, 3.4, 1.1, 0xb8a48c, 0.3); } st.burst(0, 0.3, 0, 0xffb050, 50, 14, { glow: 8, size: 0.07, life: 0.6, up: 4 }); if (me && !me.out && !S.done) G.snd.voice('hop', st.toys[0].look.sp); if (S.lucky) { S.lucky = false; say('Por um triz!', 1200, 'good'); } } }
  if (S.kind === 'star') { if (was.up !== S.up) { was.up = S.up; if (S.up) { S.up === 'star' ? G.snd.star() : G.snd.fake(); st.kick = 6; st.shake = 0.45; st.burst(0, 4.4, -7, S.up === 'star' ? [0xffc445, 0xfff0b0] : [0x8f99ad, 0xc8281e], 46, 7, { flat: 1, size: 0.17, life: 1.5, glow: S.up === 'star' ? 2.5 : 1, g: 9 }); } } if (was.open !== S.open) { was.open = S.open; if (!S.open && !S.done || S.done) { for (const c of S.cs) st.tag(c.id, S.done ? null : c.now >= 1000 ? 'X' : String(c.now), 2.2, c.now >= 1000 ? '#ff8a80' : undefined); if (me && me.late) say('Tarde de mais', 1000); } else for (const c of S.cs) st.tag(c.id, null); } if (S.done && !was.end) { was.end = 1; S.cs.forEach((c, i) => c.drop && later(150 + i * 60, () => { st.fling(c.id, (Math.random() - 0.5) * 7, 15, 4 + Math.random() * 5); G.snd.boing(0.8, c); G.snd.voice('ow', st.toys[c.id].look.sp, c); })); S.cs.forEach(c => { if (c.drop) { c.drop = false; } }); } }
  if (S.kind === 'brake') { for (const c of S.cs) if (c.fall && !c.fl) { c.fl = true; G.snd.fall(c); if (c === me) { G.snd.voice('eek', sp2(c)); st.shake = 0.9; } } else if (!c.fall) c.fl = false; if (was.ph !== S.phase + S.n) { was.ph = S.phase + S.n; for (const c of S.cs) st.tag(c.id, S.phase === 'show' && !c.fall ? c.dist.toFixed(2).replace('.', ',') + ' m' : c.id && S.n < 3 && S.phase !== 'show' ? m.p(c.id).name : null, 2.35); if (S.phase === 'show' && me) { const ok = S.cs.filter(c => !c.fall).sort((a, b) => a.dist - b.dist)[0] === me; say(me.fall ? 'Caíste!' : ok && S.cs.length > 1 ? 'O mais perto!' : me.dist.toFixed(2).replace('.', ',') + ' m', 1500, me.fall ? 'warn' : ok ? 'good' : ''); me.fall ? G.snd.out() : G.snd.good(); if (ok) st.burst(me.x, 2, me.z, GOLD, 40, 6, { flat: 1, size: 0.16, life: 1.4, g: 10 }); } } }
}
// Quão apertado está para o jogador, de 0 a 1: comanda música, batimento, cor e câmara
function tension() {
  if (!S || mode !== 'play') return 0; const c = S.cs.find(c => c.id === 0) || focus(); if (!c || c.out) return 0.25; const k = c.id === 0 ? 1 : 0.5; if (RUN[S.kind]) { if (c.fin) return 0.1; const p = S.pos(c), n = S.cs.length, left = S.q - S.fin.length, r = S.kind === 'race' ? Math.max(0, 1 - (-c.z - S.rd - 2) / 11) : 0; return k * G.clamp(Math.max(r, 0.25 + (n > 1 && p > safePos() ? 0.4 : p > safePos() - 3 ? 0.22 : 0) + (left < 4 ? 0.15 : 0)), 0, 1); }
  if (S.kind === 'light') return k * (c.lit ? 0.18 + 0.3 * (1 - c.w) : 0.45 + 0.55 * (1 - c.w)); if (S.kind === 'bomb') { const b = S.bombs.find(b => b.on === c.id); if (b) return k * (0.6 + 0.4 * (1 - b.f / b.max)); const d = Math.min(9, ...S.bombs.map(b => { const h = S.cs.find(o => o.id === b.on); return Math.hypot(h.x - c.x, h.z - c.z); })); return S.bombs.length ? k * (0.25 + 0.4 * (1 - d / 9)) : 0.15; }
  if (S.kind === 'press') return S.state === 'show' ? k * (0.4 + 0.6 * (1 - S.clock / S.dur) * (S.holes.some(h => Math.hypot(h.x - c.x, h.z - c.z) < h.s) ? 0.4 : 1)) : 0.35; if (S.kind === 'star') return S.open && !S.up ? 0.2 + (S.sus || 0) * 0.4 : 0.15; return c.v > 3 && !c.stop ? 0.25 + 0.45 * Math.min(1, c.d / S.D) : 0.15;
}
async function ended() {
  const my = ++token, k = S.kind; mode = 'after'; const me = S.cs.find(c => c.id === 0), out = m.test ? S.ranking.slice(S.q) : m.finish(); $('joy').hidden = $('act').hidden = $('spec').hidden = true; speed = 1; G.snd.quiet(); const passed = me && !out.includes(0);
  $('cord').hidden = $('dash').hidden = true; if (me) { if (passed || !me.seen) say(passed ? (m.over ? 'Ganhaste!' : m.test && S.cs.length === 1 ? 'Feito!' : 'Passaste!') : 'Eliminado', 1800, passed ? 'good' : 'warn'); passed ? (G.snd.ok(), G.snd.voice('yay', st.toys[0].look.sp)) : G.snd.bad(); if (passed) st.burst(me.x, 2.2, me.z, GOLD, 60, 7, { flat: 1, size: 0.17, life: 1.8, g: 9 }); } else say(m.over ? m.p(m.over.winners[0]).name + ' ganhou!' : 'Passam ' + m.alive.length, 1700);
  await wait(G.debug.fast ? 300 : 2500); if (my !== token) return; was = {}; $('hud').hidden = true; if (m.test) return testEnd();
  if (m.over) return end(); if (me && !passed) return bet(k); after(k, me);
}
const scoreOf = (k, id) => { const c = S.cs.find(c => c.id === id); if (RUN[k]) return c.fin ? sec(c.time) : c.out ? (c.cut ? 'sem corda' : 'esmagado') : k === 'kart' ? `a ${Math.max(1, Math.round(S.laps * S.tr.N - c.d))} m` : `a ${Math.max(1, Math.round(S.goal + c.z))} m`; if (k === 'light') return c.out ? 'sem energia' : Math.round(c.w * 100) + '%'; if (k === 'bomb') return c.out ? 'rebentou' : c.held.toFixed(1).replace('.', ',') + ' s'; if (k === 'press') return c.out ? 'esmagado' : 'inteiro'; if (k === 'star') return S.avg(c) + ' ms'; if (k === 'brake') return S.best(c) > 90 ? 'caiu' : S.best(c).toFixed(2).replace('.', ',') + ' m'; return ''; };
const board = k => `<ul class="list">${S.ranking.map((id, i) => `${i === S.q ? '<li class="cut">Eliminados</li>' : ''}<li class="${id === 0 ? 'me' : ''} ${i >= S.q ? 'out' : ''}"><i>${i + 1}</i>${pf(m.p(id).look, i >= S.q ? 'out' : '')}<span>${m.p(id).name}</span><em>${scoreOf(k, id)}</em></li>`).join('')}</ul>`;
function after(k, me) {
  const my = token, next = () => { if (my === token) intro(); }, pos = S.ranking.indexOf(0) + 1;
  show(`<section class="panel wide"><div class="head"><h2>${me ? `Passaste em ${pos}.º` : `Restam ${m.alive.length}`}</h2><span class="pill">${coins(m.pot)}</span></div>${board(k)}<div class="row">${me ? '' : '<button id="sk">Ver resultado já</button>'}<button class="cta" id="nx">${m.i === m.order.length - 1 ? 'Ir a votos' : 'Próxima prova'}</button></div></section>`, { nx: next, sk: skip });
  if (!me) setTimeout(next, 5000);
}
function skip() { token++; m.playOut(); $('hud').hidden = true; end(); }

// ---- Aposta de quem saiu ----
function bet(k) {
  const max = free ? 0 : Math.min(C.betMax, Math.floor(W.coins / 10) * 10), opts = [10, 20, 30, 40, 50].filter(v => v <= max); if (stake > max) stake = max; pick = null; let drawn = 0;
  const cont = () => { token++; intro(); };
  const draw = () => { const a = [...m.alive].sort((x, y) => avg(x) - avg(y)), tot = m.bets.reduce((s, b) => s + b.stake, 0), top = ui.querySelector('.panel')?.scrollTop || 0;
    show(`<section class="panel wide ${pick != null || drawn++ ? 'still' : ''}"><h2>Ficaste em ${m.places[0]}.º lugar</h2>${opts.length ? `<p class="dim">Aposta em quem vai ganhar. O pote das apostas tem ${coins(tot)} e reparte-se por quem acertar.</p><div class="pick">${a.map(id => `<button id="b${id}" class="${pick === id ? 'sel' : ''}">${pf(m.p(id).look)}<b>${m.p(id).name}</b><small>Lugares: ${m.p(id).pos.map(p => p + '.º').join(', ')}</small></button>`).join('')}</div>
    <div class="row"><span class="seg">${opts.map(v => `<button id="v${v}" class="${v === stake ? 'sel' : ''}">${v}</button>`).join('')}</span><span class="dim">${pick != null ? `Se acertares, recebes cerca de <b class="gold">${nf(m.estimate(pick, stake))}</b>. Muda com as próximas apostas.` : 'Escolhe um jogador.'}</span></div>` : `<p class="dim">${free ? 'No treino não há apostas.' : 'Não tens moedas para apostar.'}</p>`}
    <details><summary>Resultados da prova</summary>${board(k)}</details><div class="row"><button id="no">${opts.length ? 'Ver sem apostar' : 'Ver o resto'}</button><button id="sk" class="txt">Sair com o resultado</button>${opts.length ? `<button class="cta" id="yes" ${pick == null ? 'disabled' : ''}>Apostar ${stake}</button>` : ''}</div></section>`,
    { ...Object.fromEntries(a.map(id => ['b' + id, () => { pick = id; draw(); }])), ...Object.fromEntries(opts.map(v => ['v' + v, () => { stake = v; draw(); }])), no: () => { pick = null; cont(); }, sk: () => { pick = null; skip(); }, yes: () => { if (m.bet(0, pick, stake)) { W.coins -= stake; save(); G.snd.coin(); } cont(); } }); ui.querySelector('.panel').scrollTop = top; };
  const avg = id => m.p(id).pos.reduce((s, p) => s + p, 0) / m.p(id).pos.length; draw();
}

// ---- Voto secreto ----
function vote() {
  mode = 'after'; $('hud').hidden = true; const o = m.alive.filter(i => i).map(i => m.p(i).name), v = x => { m.vote(x); voteResult(); };
  show(`<section class="panel wide"><h2>Voto secreto</h2><div class="trio">${m.alive.map(id => `<div>${pf(m.p(id).look)}${m.p(id).name}</div>`).join('')}</div><p class="dim">Ficaste tu, ${o[0]} e ${o[1]}. Só há divisão se os três votarem em dividir. Basta um querer jogar para haver final.</p><div class="votes"><button class="d" id="vd"><b>Dividir</b>${nf(Math.floor(m.pot / 3))} moedas para cada um</button><button class="p" id="vp"><b>Jogar</b>${nf(m.pot)} moedas para um só</button></div></section>`, { vd: () => v(true), vp: () => v(false) });
}
function voteResult() {
  token++; const my = token, split = !!m.over; lobby = null; show(`<section class="panel"><h2>${split ? 'Dividiram o pote' : 'Vai haver final'}</h2><div class="trio">${m.alive.map(id => `<div>${pf(m.p(id).look)}${m.p(id).name}<span class="${m.votes[id] ? 'dim' : 'gold'}">${m.votes[id] ? 'Dividir' : 'Jogar'}</span></div>`).join('')}</div><div class="row"><button class="cta" id="ok">${split ? 'Ver prémio' : 'Para a final'}</button></div></section>`, { ok: () => my === token && (split ? end() : intro()) });
  split ? G.snd.ok() : G.snd.title(); if (!m.votes || !m.alive.includes(0)) setTimeout(() => { if (my === token) split ? end() : intro(); }, 3500);
}

// ---- Fim ----
function end() {
  token++; mode = 'menu'; $('hud').hidden = true; const o = m.over, me = o.winners.includes(0), solo = me && !o.split, c = m.coinsFor(0), my = m.bets.find(b => b.by === 0), had = ALL.filter(owns), place = m.places[0];
  if (!free) { W.coins += c.prize + c.bets; W.pending = false; W.games++; if (me || place <= 3) W.finals += o.split ? 0 : 1; if (solo) W.wins++; if (me && o.split) W.splits++; W.best = W.best ? Math.min(W.best, solo ? 1 : o.split && me ? 3 : place) : solo ? 1 : o.split && me ? 3 : place; save(); }
  const fresh = ALL.filter(s => owns(s) && !had.includes(s)), w = m.p(o.winners[0]);
  mkLobby(); lobby.side = true; lobby.setCoins(2000); lobby.fill = me ? 0 : 200; const h = lobby.hero(me ? skin() : w.look); lobby.happy = true; if (me) { G.snd.win(); G.snd.voice('yay', skin().sp); for (let i = 0; i < 4; i++) setTimeout(() => lobby && st.burst((i % 2 ? 2.5 : -2.5), 3, 0, GOLD, 70, 8, { flat: 1, size: 0.18, life: 2.4, g: 8 }), i * 450); }
  const net = free ? 0 : c.prize + c.bets - C.entry - (my ? my.stake : 0), sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + nf(Math.abs(n));
  const order = m.players.map(p => p.id).sort((a, b) => m.places[a] - m.places[b]);
  if (fresh.length) setTimeout(() => G.snd.unlock(), me ? 2600 : 900);
  show(`<section class="panel side"><h2>${solo ? 'O jackpot é teu!' : me ? 'Dividiram o jackpot' : o.split ? 'Os três finalistas dividiram o pote' : w.name + ' levou o jackpot'}</h2>${me ? '' : `<p class="dim">Ficaste em ${place}.º lugar.</p>`}
  ${free ? '<p class="dim">Foi um treino, por isso não houve moedas em jogo.</p>' : `<div class="led"><span>Entrada</span><b>${sg(-C.entry)}</b>${c.prize ? `<span>${solo ? 'Jackpot' : 'A tua parte'}</span><b class="gold">${sg(c.prize)}</b>` : ''}${my ? `<span>Aposta em ${m.p(my.on).name}</span><b>${sg(-my.stake)}</b><span>${o.bets.refunded ? 'Aposta devolvida (ninguém acertou ou houve divisão)' : c.bets ? 'Acertaste' : 'Não acertaste'}</span><b>${c.bets ? sg(c.bets) : '0'}</b>` : ''}<span class="t">Nesta partida</span><b class="t ${net > 0 ? 'gold' : ''}">${sg(net)}</b><span class="dim">Tens agora</span><b>${coins(W.coins)}</b></div>`}
  ${fresh.map(s => `<div class="new">${pf(wear(s))}<b>${s.name}</b><small>Desbloqueaste: ${WHAT[s.k].toLowerCase()}</small></div>`).join('')}
  <details><summary>Classificação dos 20</summary><ul class="list">${order.map(id => `<li class="${id ? '' : 'me'}"><i>${m.places[id]}</i>${pf(m.p(id).look)}<span>${m.p(id).name}</span></li>`).join('')}</ul></details>
  <div class="row"><button id="mn">Menu</button><button class="cta" id="ag">Jogar outra vez</button></div></section>`, { mn: home, ag: () => { home(); search(W.coins < C.entry); } }); pick = null;
}

// ---- Controlos ----
const K = {}; let hitQ = false, joy = [0, 0], joyId = null, heldId = null;
const hit = e => { if (mode !== 'play' || !S || paused) return; if (e.pointerId != null) heldId = e.pointerId; if (S.kind === 'star') { if (inGame()) S.press(0, S.up === 'star' ? (S.shown ? Math.max(0, e.timeStamp - S.shown) : 0) : undefined); } else hitQ = true; };
const nav = d => { const root = over.hidden ? ui : over, L = [...root.querySelectorAll('button:not(:disabled),summary,input')].filter(e => e.offsetParent), a = document.activeElement; if (!L.length) return; if (!L.includes(a)) { (root.querySelector('.play,.cta:not(:disabled)') || L[0]).focus(); return; } const c = e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, [x, y] = c(a); let best = null, bd = 1e9; for (const e of L) if (e !== a) { const [u, v] = c(e), f = (u - x) * d[0] + (v - y) * d[1], s = Math.abs((u - x) * d[1]) + Math.abs((v - y) * d[0]); if (f > 4 && f + s * 2.2 < bd) { bd = f + s * 2.2; best = e; } } if (best) best.focus(); };
const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => { const k = e.code, menu = paused || !!ui.innerHTML; if (k === 'Escape' && !e.repeat) { if (!over.hidden && over.back) over.back(); else if (mode === 'play') pause(); else if (onBack) onBack(); return; }
  if (menu && DIR[k] && !(e.target.type === 'range' && DIR[k][0])) { e.preventDefault(); return nav(DIR[k]); } if (!menu && (k === 'Space' || DIR[k])) e.preventDefault(); if (e.repeat) return; if (!paused) K[k] = 1;
  if (k === 'Enter' && menu && document.activeElement === document.body) { const b = (over.hidden ? ui : over).querySelector('.play,.cta:not(:disabled)'); if (b) b.click(); } if (paused) return; if (k === 'Space') hit(e); if (k === 'KeyP') pause(); if (k === 'KeyC') cam(); if (k === 'KeyM') G.snd.toggle(); });
addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; joy = [0, 0]; hitQ = false; heldId = null; });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !usedTouch) { usedTouch = true; document.body.classList.add('tch'); if (S && mode === 'play' && inGame()) { $('act').hidden = false; $('joy').hidden = !INFO[S.kind].move; } } });
const J = $('joy'), jm = e => { const b = J.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / R, y = (e.clientY - b.top - R) / R; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } joy = d < 0.15 ? [0, 0] : [x, y]; J.firstElementChild.style.transform = `translate(${x * R * 0.7}px,${y * R * 0.7}px)`; }, ju = e => { if (e.pointerId !== joyId) return; joyId = null; joy = [0, 0]; J.firstElementChild.style.transform = ''; };
const js = e => { joyId = e.pointerId; jm(e); };
J.addEventListener('pointerdown', js); $('c').addEventListener('pointerdown', e => { const left = e.clientX < innerWidth * 0.45; if (e.pointerType === 'touch' && S && INFO[S.kind].move) { if (left && joyId == null) js(e); else if (!left) hit(e); } else hit(e); });
addEventListener('pointermove', e => { if (e.pointerId === joyId) jm(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { ju(e); if (e.pointerId === heldId) heldId = null; });
$('act').addEventListener('pointerdown', e => { e.preventDefault(); hit(e); }); addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });
const cam = () => { O.first = !O.first; saveO(); st.camSet = false; }; $('bPause').addEventListener('click', e => { e.currentTarget.blur(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
for (const el of [ui, over]) { el.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && e.pointerType === 'mouse' && !b.disabled && b !== el.hov) G.snd.hover(); el.hov = b; }); el.addEventListener('click', e => { const b = e.target.closest('button,summary'); if (b) /^(back|oBack|no|cx|mn|pOut)$/.test(b.id) ? G.snd.back() : G.snd.click(); }, true); }
let spinId = null, spinX = 0; $('c').addEventListener('pointerdown', e => { if (lobby && lobby.me) { spinId = e.pointerId; spinX = e.clientX; lobby.held = true; } }); addEventListener('pointermove', e => { if (e.pointerId === spinId && lobby) { const d = e.clientX - spinX; spinX = e.clientX; lobby.spin = (lobby.spin || 0) + d * 0.011; lobby.sv = d * 0.35; if (lobby.me) lobby.me.sp.hz.v -= d * 0.02; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === spinId) { spinId = null; if (lobby) lobby.held = false; } });
$('bFast').addEventListener('click', e => { speed = speed > 1 ? 1 : 3; e.currentTarget.classList.toggle('sel', speed > 1); }); $('bSkip').addEventListener('click', skip);
const read = () => { let mx = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0) + joy[0], mz = (K.ArrowDown || K.KeyS ? 1 : 0) - (K.ArrowUp || K.KeyW ? 1 : 0) + joy[1]; return { mx, mz, hit: hitQ, hold: !!K.Space || heldId != null }; };

// ---- Ciclo: simulação a 60 passos por segundo, desenho à taxa do ecrã ----
let last = performance.now(), fn = 0, ft = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last; last = now; const dt = Math.min(0.1, Math.max(0, raw / 1000)); if (!document.hidden && !paused) st.quality(raw); if (O.fps) { fn++; ft += raw; if (ft > 500) { $('fps').textContent = Math.round(fn * 1000 / ft) + ' FPS'; $('fps').hidden = false; fn = ft = 0; } }
  if (lobby) { lobby.update(dt); G.snd.mood(0.05, 'lobby'); }
  else if (S && view && !paused) {
    slow = Math.max(0, slow - dt); if (hold > 0) hold -= dt; else if (mode === 'play' || mode === 'after') { acc += dt * (slow > 0 ? 0.4 : 1) * (mode === 'play' ? speed * (G.debug.speed || 1) : 1); let n = 0; while (acc >= 1 / 60) { acc -= 1 / 60; if (++n > 60) { acc = 0; break; } S.step(1 / 60, mode === 'play' && inGame() ? { 0: read() } : {}); hitQ = false; events(); if (mode === 'play' && S.done) { ended(); break; } } }
    view.update(Math.min(1, acc * 60), hold > 0 ? 0 : dt * (slow > 0 ? 0.4 : 1), focus(), mode === 'hold' && !!ui.innerHTML); const tn = tension(); st.danger += ((tn > 0.55 ? (tn - 0.55) * 2.2 : 0) - st.danger) * Math.min(1, dt * 5); G.snd.ear.x = st.look.x; G.snd.ear.z = st.look.z; G.snd.mood(mode === 'play' ? tn : 0.1, S.kind); if (S.kind === 'brake') { const f = focus(); G.snd.roll(mode === 'play' && !f.fall ? f.v || 0 : 0); } if (S.kind === 'kart') { const f = focus(), on = mode === 'play' && !f.fall; G.snd.loop('motor', on ? 0.13 + f.v * 0.006 : 0, 0.6 + f.v / 21 * 0.85 + (f.boost > 0 ? 0.25 : 0)); G.snd.loop('skid', on && f.dr ? 0.16 : 0, 0.8 + f.v / 50); } if (S.kind === 'race') { const f = focus(), d = -f.z - S.rd; G.snd.loop('roll', mode === 'play' && !S.done ? 0.32 * Math.max(0, 1 - d / 22) : 0, 0.42); } if (!$('hud').hidden) hud();
  }
  st.draw(dt); if (S && S.up === 'star' && !S.shown) S.shown = performance.now();
}
Object.assign(G.debug, { state: () => ({ mode, m, S, W, st, speed, lobby }), W, home, skip, test: (k, solo, fit) => { Object.assign(T, { k, solo, look: fit ? G.look(fit) : null }); runTest(); }, T });
// ---- Arranque: tudo o que é pesado faz-se aqui, atrás da barra, aos bocados. Depois disso nada compila a meio do jogo ----
const cover = $('cover'), breathe = () => new Promise(r => setTimeout(r, 0));
async function warm() {
  const kinds = ['lobby', ...ORDER], total = G.SPECIES.length + kinds.length * 3 + 2; let n = 0; const step = async (w = 1) => { n += w; $('load').style.transform = `scaleX(${Math.min(1, n / total)})`; await breathe(); };
  const im = new Image(); im.src = 'img/retratos.webp'; const pic = im.decode().catch(() => {}); for (const k of G.SPECIES) { G.species(k); await step(); } for (const k of ['wood', 'iron', 'steel', 'paint', 'cloth', 'asphalt']) { G.gfx.tex[k]; await breathe(); } await step();
  const ps = [skin(), ...Array.from({ length: 19 }, (_, i) => G.botSkin(i))].map((look, id) => ({ id, look, name: 'A', bot: true, skill: 0.5, pos: [] }));
  for (const k of [...ORDER, 'lobby']) { let R = null; if (k === 'lobby') mkLobby(), lobby.hero(skin()); else { R = new G.ROUNDS[k](ps.slice(0, IN[k]), 1, G.rng(1)); view = new G.RoundView(st, R, ps); } if (k === 'kart') for (let i = 0, seen = { [R.tr.id]: 1 }; i < 40 && Object.keys(seen).length < 4; i++) { const Q = new G.ROUNDS.kart(ps.slice(0, 1), 1, G.rng(i)); if (!seen[Q.tr.id]) { seen[Q.tr.id] = 1; new G.RoundView(st, Q, ps); await breathe(); } } if (k === 'kart') view = new G.RoundView(st, R, ps); await step(); if (R) await st.compiled(); await step(); for (let i = 0; i < 3; i++) { if (R) view.update(0, 0.016, R.cs[0], false); else lobby.update(0.016); for (const l of st.lights) l.shadow.needsUpdate = true; st.draw(0.016); await breathe(); } if (k === 'press') { view = new G.RoundView(st, R, ps); view.update(0, 0.016, R.cs[0], false); for (const l of st.lights) l.shadow.needsUpdate = true; st.draw(0.016); /* a 1.ª imagem de um cenário novo usa outra variante do shader de sombra */ } await step(); } view = null; await Promise.race([pic, wait(1500)]); await step();
}
let started = false; const start = d => { if (started) return; started = true; if (W.pending) { if (d && d.mid) W.coins += C.entry; W.pending = false; save(); } warm().catch(() => {}).then(() => { home(); last = performance.now(); requestAnimationFrame(frame); requestAnimationFrame(() => { cover.classList.add('go'); setTimeout(() => cover.remove(), 400); }); G.snd.load(); }); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ mid: W.pending }));
Promise.race([document.fonts ? document.fonts.load('800 40px Archivo').catch(() => {}) : 0, wait(1800)]).then(() => { if (hot && hot.ready) { hot.ready(start); setTimeout(() => start(hot.data), 1500); } else start(hot && hot.data); });
}
