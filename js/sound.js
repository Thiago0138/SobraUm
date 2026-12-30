// Som: tudo pré-calculado em tools/audio.py. Aqui só se escolhe, posiciona, mistura e abafa.
{
let ctx = null, out, sfx, mus, ui, lp, dk, raw = {}, map = null, buf = null, off = 0, loops = null, live = 0, muffled = false, lps = {}, beatAt = 0, kindNow = '', cache = {};
const { clamp } = G, V = { music: 0.6, sfx: 0.8 }, last = {}, rnd = n => Math.random() * n | 0, now = () => ctx.currentTime;
const bytes = b => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
const lag = (b, at) => { const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * 0.4 | 0); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.3) return i / b.sampleRate - at; return 0; };
const need = f => new Promise(r => { const s = document.createElement('script'); s.src = 'audio/' + f; s.onload = r; s.onerror = r; document.head.append(s); });
G.sfxData = d => { raw.sfx = d; if (ctx) decodeSfx(); }; G.musicData = d => { raw.music = d; if (ctx) decodeMusic(); };
const decodeSfx = async () => { const d = raw.sfx; if (!d || buf) return; raw.sfx = null; try { const b = await ctx.decodeAudioData(bytes(d.mp3)); off = lag(b, d.at); map = d.map; buf = b; } catch {} };
const decodeMusic = async () => { const d = raw.music; if (!d || loops) return; raw.music = null; const o = {}; try { for (const k in d.loops) { const L = d.loops[k], b = await ctx.decodeAudioData(bytes(L.mp3)), s = L.s + lag(b, d.at); o[k] = { b, s, e: s + L.d }; } } catch { return; } const t = now() + 0.1; for (const k in o) { const L = o[k], n = ctx.createBufferSource(); L.g = ctx.createGain(); L.g.gain.value = 0; n.buffer = L.b; n.loop = true; n.loopStart = L.s; n.loopEnd = L.e; n.connect(L.g).connect(lp); n.start(t, L.s); L.n = n; } loops = o; };
const boot = () => { if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A({ latencyHint: 'interactive' });
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.16; const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
  out = g(muted ? 0 : 0.9); sfx = g(V.sfx); ui = g(V.sfx * 0.8); mus = g(V.music); dk = g(1); lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.3; lp.connect(dk).connect(mus).connect(out); sfx.connect(out); ui.connect(out); out.connect(lim).connect(ctx.destination); decodeSfx(); decodeMusic(); };
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, boot, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
let muted = false; try { muted = localStorage.getItem('sobraum.mute') === '1'; Object.assign(V, JSON.parse(localStorage.getItem('sobraum.vol') || '{}')); } catch {}
const S = G.snd = {
  ear: { x: 0, z: 0 }, log: null,
  // v volume, r velocidade, p posição no mundo, gap intervalo mínimo entre repetições, bus, at atraso
  play(k, { v = 1, r = 1, p = null, gap = 0.03, bus = sfx, at = 0, key = k } = {}) {
    if (S.log) S.log.push(k); if (!buf || ctx.state !== 'running' || !map[k] || live > 26) return; const t = now(); if (t - (last[key] || -9) < gap) return; let pan = 0;
    if (p) { const dx = p.x - S.ear.x, dz = p.z - S.ear.z, d = Math.hypot(dx, dz); v *= 1 / (1 + (d / 5.5) ** 2); pan = clamp(dx / 9, -0.7, 0.7); if (v < 0.02) return; } last[key] = t;
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buf; n.playbackRate.value = r; g.gain.value = v; n.connect(g); if (pan && ctx.createStereoPanner) { const q = ctx.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(bus); } else g.connect(bus);
    live++; n.onended = () => { live--; g.disconnect(); }; n.start(t + at, map[k][0] + off, map[k][1]);
  },
  any(k, n, o = {}) { let i = rnd(n); if (i === last['#' + k]) i = (i + 1) % n; last['#' + k] = i; S.play(k + i, { r: 0.94 + Math.random() * 0.12, key: k, ...o }); },
  duck(a = 0.45, d = 0.7) { if (!ctx) return; const t = now(), g = dk.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(a, t + 0.03); g.linearRampToValueAtTime(1, t + d); },
  // corpos
  step: (v, p) => S.any('step', 6, { v: v * 0.5, p, gap: 0.05 }), bump: (u, p) => u > 4 && S.any('bump', 4, { v: clamp((u - 3) / 40, 0.03, 0.16), p, gap: 0.22, key: 'toque' }), hit: p => S.any('hit', 3, { v: 0.3, p, gap: 0.2, key: 'toque' }), shove: p => S.any('shove', 3, { v: 0.26, p, gap: 0.18 }), dash: p => S.any('dash', 2, { v: 0.55, p, gap: 0.1 }), boing: (k, p) => S.any('boing', 4, { v: 0.25 + 0.45 * k, p, gap: 0.1 }), splat: p => S.play('splat', { v: 0.8, p }),
  // voz: uma só criatura, um pouco mais grave ou aguda conforme a pele; nunca duas ao mesmo tempo
  voice(k, sp, p) { const n = { yay: 3, ow: 3, eek: 2, aw: 2, hop: 2 }[k], t = { pelo: 0.96, riscas: 0.9, malhas: 1.04, geleia: 1.14, metal: 0.78 }[sp] || 1; S.any(k, n, { v: k === 'ow' ? 0.16 : 0.34, r: t * (0.96 + Math.random() * 0.08), p, gap: k === 'ow' ? 1.6 : 0.6, key: 'voz' }); },
  // provas
  boom: p => { S.play('boom', { p }); S.duck(0.15, 1.6); }, slam: () => { S.play('slam'); S.duck(0.2, 1.3); }, warn: n => S.play(n > 2 ? 'warn2' : 'warn', { v: 0.7, r: 1 + Math.min(6, n) * 0.03 }), jump: () => S.play('jump', { v: 0.8 }), tock: (k, v) => S.play('tock' + (last.tk = 1 - (last.tk || 0)), { v, r: 0.9 + k * 0.45, gap: 0.05 }),
  pass: mine => { S.play(mine ? 'get' : 'give', { v: 0.8 }); if (mine) S.duck(0.4, 0.6); }, off: () => { S.play('off'); S.duck(0.1, 1.2); }, on: () => S.play('on', { v: 0.8 }), sleep: p => S.play('sleep', { v: 0.7, p }), out: () => S.play('out', { v: 0.6, gap: 0.25 }), fall: p => S.play('fall', { v: 0.7, p, gap: 0.2 }), star: () => S.play('star'), fake: () => S.play('fake', { v: 0.9 }), brake: p => S.play('brake', { v: 0.6, p, gap: 0.1 }),
  // sons contínuos (rolar, motor, derrapar): v volume 0-1, r velocidade
  loop(k, v, r = 1) { if (!buf || ctx.state !== 'running' || !map[k]) return; let L = lps[k]; if (!L) { if (v <= 0) return; L = lps[k] = { n: ctx.createBufferSource(), g: ctx.createGain() }; const n = L.n; L.g.gain.value = 0; n.buffer = buf; n.loop = true; n.loopStart = map[k][0] + off + 0.1; n.loopEnd = map[k][0] + off + map[k][1] - 0.1; n.connect(L.g).connect(sfx); n.start(0, n.loopStart); } L.g.gain.setTargetAtTime(muffled ? 0 : clamp(v, 0, 1), now(), 0.06); L.n.playbackRate.setTargetAtTime(r, now(), 0.06); },
  quiet() { for (const k in lps) lps[k].g.gain.setTargetAtTime(0, now(), 0.05); },
  roll(v) { S.loop('roll', clamp(v / 16, 0, 1) * 0.5, 0.55 + clamp(v / 19, 0, 1.2) * 0.75); }, turbo: p => S.play('turbo', { v: 0.5, p, gap: 0.12 }),
  // interface
  hover: () => S.play('hover', { v: 0.5, bus: ui, gap: 0.04 }), click: () => S.play('click', { bus: ui }), back: () => S.play('back', { bus: ui }), coin: (v = 1) => S.any('coin', 3, { v: v * 0.7, bus: ui }), join: i => S.play('join' + (i % 8), { v: 0.6, bus: ui }), full: () => { S.play('full', { bus: ui }); S.duck(0.4, 1.6); }, title: () => { S.play('title', { v: 0.8 }); S.duck(0.4, 1.2); }, count: () => S.play('count', { v: 0.8 }), go: () => S.play('go', { v: 0.9 }), ok: () => { S.play('ok', { v: 0.85 }); S.duck(0.45, 1.2); }, good: () => S.play('good', { v: 0.7 }), bad: () => { S.play('bad', { v: 0.85 }); S.duck(0.3, 1.8); }, win: () => { S.play('win'); S.duck(0.12, 3.4); }, unlock: () => S.play('unlock', { bus: ui }),
  // música: no menu um tema; nas provas uma base calma e uma camada tensa que entra com o perigo
  mood(k, kind) {
    if (!loops) return; const t = now(), menu = kind === 'lobby', set = (n, v, s = 0.5) => { const g = loops[n].g.gain; if (Math.abs((loops[n].v ?? -1) - v) > 0.015) { loops[n].v = v; g.setTargetAtTime(v, t, s); } }; if (menu !== kindNow) { kindNow = menu; for (const n in loops) loops[n].v = -1; }
    set('lobby', menu ? 0.62 : 0, menu ? 0.6 : 0.25); set('calm', menu ? 0 : 0.5, 0.5); set('tense', menu ? 0 : clamp((k - 0.22) * 1.05, 0, 0.62), 0.35);
    if (!menu && k > 0.74 && t > beatAt && !muffled) { beatAt = t + 0.86 - k * 0.3; S.play('beat', { v: (k - 0.6) * 1.5 }); }
  },
  muffle(on) { muffled = on; if (ctx) lp.frequency.setTargetAtTime(on ? 420 : 18000, now(), 0.12); if (on) S.quiet(); },
  vol: V, setVol(k, v) { V[k] = clamp(v, 0, 1); if (ctx) { const t = now(); mus.gain.setTargetAtTime(V.music, t, 0.03); sfx.gain.setTargetAtTime(V.sfx, t, 0.03); ui.gain.setTargetAtTime(V.sfx * 0.8, t, 0.03); } try { localStorage.setItem('sobraum.vol', JSON.stringify({ music: V.music, sfx: V.sfx })); } catch {} },
  get muted() { return muted; }, toggle() { muted = !muted; if (out) out.gain.setTargetAtTime(muted ? 0 : 0.9, now(), 0.03); try { localStorage.setItem('sobraum.mute', muted ? '1' : '0'); } catch {} return muted; },
  load: () => need('sfx.js').then(() => need('music.js')), get ready() { return { sfx: !!buf, music: !!loops, off, state: ctx && ctx.state, loops: loops && Object.fromEntries(Object.entries(loops).map(([k, l]) => [k, +l.g.gain.value.toFixed(2)])) }; },
};
}
