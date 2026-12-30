// Desenha os retratos para img/retratos.webp: 60 combinações de cor e pele e, à parte, os chapéus (células 61 a 66).
// NODE_PATH=<onde está o playwright> node tools/portraits.js
const { open } = require('../tests/play.js'), fs = require('fs'), path = require('path');
const page = () => {
  const T = THREE, X = G.gfx, gl = G.stage.r, S = 144, size = S * 2;
  const portrait = (look, hat) => {
    const s = new T.Scene(), t = new G.Toy(look); if (t.fur) t.lod(0); t.blob.visible = false; if (hat) { t.i.traverse(o => { if (o.isMesh && o !== t.hat) o.visible = false; }); } else if (t.hat) t.hat.visible = false;
    s.environment = Object.values(G.stage.envs)[0] || null; s.environmentIntensity = .8; const l = new T.DirectionalLight(0xfff0dc, 3); l.position.set(-3, 5, -5); const r = new T.DirectionalLight(0x9fd0ff, 2.2); r.position.set(4, 3, 4); s.add(new T.HemisphereLight(0xffffff, 0x8a7468, 1.2), l, r, t.g);
    t.stepPose({ v: 0, happy: 0, fear: 0 }, .016, 1, true); t.U.uSm.value = .9; t.U.uOpen.value = .95; t.U.uLook.value.set(0, 0); s.updateMatrixWorld(true);
    const cam = new T.PerspectiveCamera(26, 1, .1, 20); cam.position.set(-.75, 1.4, -4.1); cam.lookAt(0, 1.24, 0); const rt = new T.WebGLRenderTarget(size, size, { type: T.HalfFloatType, samples: 4 }); gl.setClearColor(0, 0); gl.setRenderTarget(rt); gl.clear(); gl.render(s, cam); const px = new Uint16Array(size * size * 4); gl.readRenderTargetPixels(rt, 0, 0, size, size, px); gl.setRenderTarget(null);
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size), h = T.DataUtils.fromHalfFloat, tm = v => { v = Math.max(0, v) * .95; v = v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14); return 255 * Math.pow(Math.min(1, v), 1 / 2.2); };
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const a = ((size - 1 - j) * size + i) * 4, o = (j * size + i) * 4, al = Math.min(1, h(px[a + 3])), d = al > 0 ? 1 / al : 0; for (let q = 0; q < 3; q++) im.data[o + q] = tm(h(px[a + q]) * d); im.data[o + 3] = al * 255; } x.putImageData(im, 0, 0); rt.dispose(); t.dispose(); return c; };
  const a = document.createElement('canvas'); a.width = a.height = S * 10; const x = a.getContext('2d'), F = G.FIT, put = (c, i) => x.drawImage(c, i % 10 * S, Math.floor(i / 10) * S, S, S);
  F.c.forEach((c, i) => F.p.forEach((p, j) => put(portrait(G.look({ c: c.id, p: p.id })), i * 5 + j))); F.h.forEach((h, i) => i && put(portrait(G.look({ h: h.id }), true), 60 + i)); return a.toDataURL('image/webp', .86); };
(async () => { const g = await open({ viewport: { width: 200, height: 120 } }); await g.p.evaluate(() => { G.debug.lock = true; }); const u = await g.p.evaluate(page); fs.writeFileSync(path.join(__dirname, '../img/retratos.webp'), Buffer.from(u.split(',')[1], 'base64')); console.log(g.errs, u.length); await g.close(); })();
