// Sons feitos na hora, sem ficheiros.
{
let ac, out, muted = false; try { muted = localStorage.getItem('sobraum.mute') === '1'; } catch {}
const wake = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch {} };
addEventListener('pointerdown', wake); addEventListener('keydown', wake);
const tone = (f, d, { to = f, type = 'triangle', v = 0.3, at = 0 } = {}) => { if (!ac || muted) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02); };
G.snd = {
  jump: () => tone(300, 0.16, { to: 640, v: 0.2 }), hit: () => { tone(170, 0.22, { to: 60, type: 'square', v: 0.22 }); tone(900, 0.07, { to: 300, v: 0.15 }); }, shove: () => tone(240, 0.12, { to: 130, type: 'sawtooth', v: 0.14 }),
  tick: () => tone(660, 0.1, { v: 0.25 }), go: () => { tone(880, 0.3, { v: 0.3 }); tone(1320, 0.3, { v: 0.18 }); }, fake: () => tone(330, 0.16, { to: 260, v: 0.25 }), star: () => { tone(1046, 0.2, { v: 0.3 }); tone(1568, 0.25, { v: 0.2 }); },
  brake: () => tone(1400, 0.35, { to: 500, type: 'sawtooth', v: 0.07 }), coin: () => { tone(1180, 0.07, { v: 0.12 }); tone(1770, 0.14, { v: 0.12, at: 0.06 }); },
  ok: () => [523, 659, 784].forEach((f, i) => tone(f, 0.22, { v: 0.25, at: i * 0.1 })), bad: () => [392, 330, 262].forEach((f, i) => tone(f, 0.26, { v: 0.22, at: i * 0.14 })), win: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, { v: 0.28, at: i * 0.12 })),
  get muted() { return muted; }, toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.5; try { localStorage.setItem('sobraum.mute', muted ? '1' : '0'); } catch {} return muted; },
};
}
