// Fotografa provas a decorrer. node tools/provas.js <prova,prova> [segundos] [largura] [altura]  -> $OUT/<prova>.png
// Com "folha" junta as 12 imagens em img/provas.webp, pela ordem de ORDER em js/main.js.
const { open } = require('../tests/play.js'), fs = require('fs'), path = require('path');
const [, , ks, sec = '8', w = '640', h = '400'] = process.argv, ORDER = ['race', 'kart', 'hands', 'trains', 'plate', 'bump', 'dodge', 'coins', 'rope', 'bomb', 'star', 'press'], OUT = process.env.OUT || '/tmp/shots';
(async () => {
  if (ks === 'folha') { const g = await open({ warm: [] }); const u = await g.p.evaluate(async L => { const c = document.createElement('canvas'); c.width = 1280; c.height = 600; const x = c.getContext('2d'); for (let i = 0; i < L.length; i++) { const im = new Image(); im.src = L[i]; await im.decode(); x.drawImage(im, i % 4 * 320, (i >> 2) * 200, 320, 200); } return c.toDataURL('image/webp', 0.82); }, ORDER.map(k => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, k + '.png'), 'base64'))); fs.writeFileSync(path.join(__dirname, '../img/provas.webp'), Buffer.from(u.split(',')[1], 'base64')); console.log(u.length); return g.close(); }
  const L = ks.split(','), g = await open({ viewport: { width: +w, height: +h }, warm: [L[0]] }), { p } = g;
  for (const k of L) { await p.evaluate(k => { G.debug.fast = true; G.debug.lock = true; G.debug.auto = 0.8; G.debug.seed = 11; G.debug.test(k, false); }, k); await p.waitForSelector('#ok'); await p.waitForTimeout(700); if (process.env.INTRO) await g.shot(k + '-intro'); await p.click('#ok'); await p.waitForFunction(() => G.debug.state().mode === 'play', null, { timeout: 60000 });
    // avança a simulação sem desenhar e depois deixa correr um pouco, para as molas assentarem
    const r = await p.evaluate(async s => { const { S } = G.debug.state(); while (S.t < s - 0.6 && !S.done) S.step(1 / 60, {}); const t = S.t; for (let i = 0; i < 200 && S.t < t + 0.6 && !S.done; i++) await new Promise(r => setTimeout(r, 40)); if (!window.__hud) document.getElementById('hud').style.opacity = 0; for (const x of Object.values(G.stage.toys)) { if (x.arrow) x.arrow.visible = false; } G.debug.state().st.draw(0); return [S.kind, S.t.toFixed(1), S.done, S.cs.filter(c => c.out).length]; }, +sec);
    await g.shot(k); await p.evaluate(() => { document.getElementById('hud').style.opacity = 1; }); console.log(...r); }
  if (g.errs.length) console.log(g.errs); await g.close();
})().catch(e => { console.log('FALHOU', e.message.slice(0, 600)); process.exit(1); });
