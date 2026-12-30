#!/usr/bin/env python3
"""Faz todos os sons e a música do jogo, de raiz, por síntese (sem samples de terceiros).
Uso: python3 tools/audio.py   (precisa de numpy, scipy e ffmpeg) -> audio/sfx.js, audio/music.js"""
import base64, json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
SR = 44100; R = np.random.default_rng(7); ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.environ.get('TMPDIR_AUDIO', '/tmp/audio'); os.makedirs(OUT, exist_ok=True); os.makedirs(ROOT + '/audio', exist_ok=True)
n_ = lambda d: int(d * SR); T = lambda d: np.arange(n_(d)) / SR; mt = lambda m: 440 * 2 ** ((m - 69) / 12)
def flt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'lp', fs=SR, output='sos'), x)
    return x
def env(d, a=.002, k=6., rel=.01):  # ataque suave e queda exponencial
    t = T(d); e = np.minimum(1, t / a) * np.exp(-t * k); r = n_(rel); e[-r:] *= np.linspace(1, 0, r) ** 2; return e
def sweep(d, f0, f1, k=8.): t = T(d); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * k)) / SR)
noise = lambda d: R.standard_normal(n_(d))
def add(*xs):  # (som, atraso, ganho)
    L = max(n_(a) + len(x) for x, a, g in xs); o = np.zeros(L)
    for x, a, g in xs: i = n_(a); o[i:i + len(x)] += x * g
    return o
def svf(x, f, q=2., m='bp'):  # filtro variável no tempo
    f = np.broadcast_to(f, x.shape); g = np.tan(np.pi * np.minimum(f, SR * .45) / SR); k = 1 / q; a = b = 0.; o = np.empty_like(x)
    for i in range(len(x)):
        gi = g[i]; v0 = x[i]; a1 = 1 / (1 + gi * (gi + k)); v3 = v0 - b; v1 = a1 * a + gi * a1 * v3; v2 = b + gi * a1 * a + gi * gi * a1 * v3; a = 2 * v1 - a; b = 2 * v2 - b; o[i] = v1 * k if m == 'bp' else v2
    return o
def ir(d, hi, lo=150, pre=.008, seed=1): r = np.random.default_rng(seed); t = T(d); x = r.standard_normal((2, len(t))) * np.exp(-t * 6.2 / d) * np.minimum(1, t / .004); x = np.array([flt(flt(c, lo, hi), None, hi * 1.6) for c in x]); return np.pad(x / np.sqrt((x ** 2).sum(1, keepdims=True)), ((0, 0), (n_(pre), 0)))
ROOM, HALL = ir(.45, 4200), ir(1.9, 3400, 120, .018, 2)
def wet(x, amt=.2, h=ROOM[0]): w = fftconvolve(x, h); o = np.pad(x, (0, len(w) - len(x))) + w * amt; return o
def modal(d, f, parts, a=.001): t = T(d); return sum(g * np.sin(2 * np.pi * f * r * t + p) * np.exp(-t * k) for r, g, k, p in parts) * np.minimum(1, t / a)
def marimba(m, d=.9, v=1.): f = mt(m); q = (f / 260) ** .5; return modal(d, f, [(1, 1, 5.5 * q, 0), (3.93, .28 * v, 16 * q, .3), (9.3, .07 * v, 45, 0)], .002) * env(d, .0015, .1) + flt(noise(d), 300, 1800) * env(d, .001, 160) * .07 * v
def wood(f, d=.16, k=34): return modal(d, f, [(1, 1, k, 0), (2.57, .35, k * 1.7, .4), (4.9, .1, k * 2.6, 0)], .0012) * env(d, .001, .1)
def bell(m, d=1.4, k=3.2): f = mt(m); return modal(d, f, [(1, 1, k, 0), (2.0, .35, k * 1.6, 0), (2.98, .22, k * 2.2, .5), (5.4, .06, k * 5, 0)], .0012) * env(d, .001, .1, .05)
def ep(m, d=1.2, v=1.): t = T(d); f = mt(m); return np.sin(2 * np.pi * f * t + (.9 * v * np.exp(-t * 5) + .12) * np.sin(2 * np.pi * f * t) + .13 * v * np.exp(-t * 22) * np.sin(2 * np.pi * f * 13.98 * t)) * env(d, .003, 2.1, .08) * (1 + .12 * np.sin(2 * np.pi * 4.6 * t))
def pluck(m, d=.7, br=.5):  # corda dedilhada
    f = mt(m); p = SR / f; N = int(p); fr = p - N; b = flt(noise(.05), None, 1500 + 5500 * br)[:N + 1]; x = np.zeros(n_(d)); x[:len(b)] = b - b.mean(); a = np.zeros(N + 3); a[0] = 1; g = .5 * np.exp(-3.2 / (f * .9)); a[N] = -g * (1 - fr); a[N + 1] = -g; a[N + 2] = -g * fr; y = lfilter([1], a, x); return y / (np.abs(y).max() + 1e-9) * env(d, .001, .5, .06)
def saw(f, d): ph = np.cumsum(np.broadcast_to(f, n_(d))) / SR; o = np.zeros(n_(d)); top = int(min(40, 9000 / np.max(f))); return sum(np.sin(2 * np.pi * k * ph) / k for k in range(1, top + 1))
def padst(ms, d, cut=900, a=.4, r=.5):
    o = np.zeros((2, n_(d))); t = T(d); e = np.minimum(1, t / a) * np.minimum(1, (d - t) / r)
    for m in ms:
        for i, c in enumerate((-.06, .0, .07)): x = saw(mt(m + c) * (1 + .0012 * np.sin(2 * np.pi * (.4 + .13 * i) * t + m)), d); o[0] += x * (1, .7, .35)[i]; o[1] += x * (.35, .7, 1)[i]
    return np.array([flt(c, 90, cut) for c in o]) * e / (len(ms) * 2)
soft = lambda x, k=1.5: np.tanh(x * k) / np.tanh(k)
def tilt(x, lo=.5, hi=1.): return x - lo * flt(x, None, 140, 1) + hi * flt(x, 480, None, 1)  # menos graves, mais presença: tem de se ouvir num telemóvel
def norm(x, p): return x / (np.abs(x).max() + 1e-9) * p
def tail(x, th=.0035): i = np.nonzero(np.abs(x) > th)[0]; x = x[:i[-1] + 1].copy(); r = min(len(x), n_(.02)); x[-r:] *= np.linspace(1, 0, r); return x
# voz de criatura: impulsos com altura desenhada, passados por formantes de vogal
VOW = {'a': (850, 1500, 2900), 'o': (520, 980, 2700), 'u': (380, 820, 2500), 'e': (560, 2000, 2900), 'i': (330, 2500, 3300)}
def voice(d, pitch, v0, v1, br=.05):
    t = np.linspace(0, 1, n_(d)); f = np.interp(t, np.linspace(0, 1, len(pitch)), pitch) * (1 + .012 * np.sin(2 * np.pi * 7 * t * d)); x = saw(f, d); x = flt(x, None, 3000) + noise(d) * br; o = np.zeros_like(x); a, b = VOW[v0], VOW[v1]; mix = np.clip(t * 1.6 - .25, 0, 1)
    for i, g in enumerate((1, .55, .14)): o += svf(x, (a[i] + (b[i] - a[i]) * mix) * 1.12, 5.) * g
    e = np.minimum(1, T(d) / .022) * np.minimum(1, (d - T(d)) / (d * .45)) ** 1.3; return flt(o * e, 180, 4200)

def sfx():
    S = {}
    def put(k, x, p, amt=.12, h=ROOM[0]): S[k] = tail(norm(wet(tilt(x) if k != 'beat' else x, amt, h), p))
    # corpos moles: tudo abafado, sem agudos
    for i in range(6): f = 118 + 11 * i; put(f'step{i}', add((sweep(.09, f * 1.5, f * .75, 45) * env(.09, .003, 42), 0, 1), (flt(noise(.07), 250, 900 + 90 * i) * env(.07, .004, 60), .002, .32)), .5, .06)
    for i in range(4): f = 128 - 9 * i; put(f'bump{i}', add((sweep(.13, f * 1.35, f * .75, 30) * env(.13, .009, 26), 0, 1), (flt(noise(.1), 140, 420) * env(.1, .01, 40), 0, .3)), .42, .04)
    for i in range(3): put(f'hit{i}', add((sweep(.2, 150 - 12 * i, 66, 20) * env(.2, .008, 17), 0, 1), (flt(noise(.14), 120, 460) * env(.14, .012, 28), 0, .35)), .5, .07)
    for i in range(3): t = T(.22); put(f'shove{i}', add((flt(noise(.22), 160, 620 + 60 * i) * np.sin(np.pi * t / .22) ** 2, 0, .7), (sweep(.18, 140 + 12 * i, 88, 14) * env(.18, .02, 17), .03, .5)), .34, .04)
    for i in range(2): t = T(.42); put(f'dash{i}', add((svf(noise(.42), 300 + 1700 * np.exp(-((t - .1) / .13) ** 2), .9) * np.minimum(1, t / .05) * np.exp(-t * 7), 0, 1), (sweep(.3, 120, 240 + 30 * i, 6) * env(.3, .03, 11), 0, .3)), .62, .1)
    for i, f in enumerate((185, 220, 262, 311)): t = T(.55); w = np.exp(-t * 6); fr = f * (1 + .55 * np.exp(-t * 16)) * (1 + .13 * w * np.sin(2 * np.pi * (15 + 2 * i) * t)); put(f'boing{i}', add((flt(np.sin(2 * np.pi * np.cumsum(fr) / SR) + .22 * np.sin(4 * np.pi * np.cumsum(fr) / SR), None, 1600) * env(.55, .006, 8.5), 0, 1), (sweep(.1, 160, 70, 30) * env(.1, .002, 30), 0, .7)), .62, .12)
    t = T(.5); put('splat', add((sweep(.3, 170, 48, 18) * env(.3, .002, 11), 0, 1.2), (svf(noise(.4), 1500 * np.exp(-T(.4) * 7) + 260, 2.4) * env(.4, .004, 9) * (1 + .7 * np.sin(2 * np.pi * 31 * T(.4))), .01, 1.3), *[(sweep(.05, 700 - 60 * j, 1100, 40) * env(.05, .006, 60), .12 + .045 * j, .12) for j in range(4)]), .85, .16)
    # vozes: curtas, graves o suficiente para não chiar
    V = {'yay0': (.34, (430, 620, 700, 640), 'e', 'a'), 'yay1': (.3, (380, 520, 690, 720), 'u', 'i'), 'yay2': (.42, (460, 600, 560, 700, 660), 'i', 'e'), 'ow0': (.26, (640, 520, 360), 'a', 'o'), 'ow1': (.22, (560, 600, 400), 'a', 'u'), 'ow2': (.3, (700, 480, 390, 330), 'e', 'o'), 'eek0': (.24, (520, 740, 700), 'o', 'i'), 'eek1': (.3, (480, 690, 760, 640), 'u', 'e'), 'aw0': (.55, (430, 410, 330, 250), 'a', 'o'), 'aw1': (.5, (380, 390, 300, 235), 'o', 'u'), 'hop0': (.13, (420, 560), 'o', 'a'), 'hop1': (.12, (480, 640), 'u', 'e')}
    for k, (d, p, a, b) in V.items(): put(k, voice(d, p, a, b), .6, .1)
    # provas
    d = 2.4; t = T(d); b = add((sweep(1.6, 145, 29, 7) * env(1.6, .002, 2.6), 0, 1.5), (flt(noise(.35), 60, 5200) * env(.35, .001, 17), 0, 1.1), (flt(noise(d), 40, 520) * env(d, .01, 3.0), .02, 2.2), (flt(noise(d), 200, 1500) * env(d, .03, 5), .03, .5), *[(flt(noise(.05), 500, 2600) * env(.05, .001, 80), .25 + R.random() * 1.1, .16 * R.random()) for _ in range(26)]); put('boom', soft(b, 1.8), .98, .4, HALL[0])
    f = 74; m = modal(2., f, [(1, 1, 2.6, 0), (1.52, .6, 3.4, .5), (2.27, .5, 4.5, 1), (3.41, .32, 6.5, 0), (4.8, .16, 10, 0), (6.7, .07, 15, 0)], .002); put('slam', soft(add((sweep(1.2, 120, 31, 11) * env(1.2, .002, 3.6), 0, 1.6), (m, 0, .5), (flt(noise(.3), 80, 2600) * env(.3, .001, 20), 0, 1.), (flt(noise(1.6), 120, 900) * env(1.6, .05, 3.4), .05, .45)), 1.7), .98, .35, HALL[0])
    put('warn', add((marimba(50, .9), 0, 1), (marimba(57, .9), .11, .9), (sweep(.7, 70, 105, 3) * env(.7, .08, 3.5), 0, .5)), .75, .25, HALL[0]); put('warn2', add((marimba(50, .7), 0, 1), (marimba(56, .7), .09, 1), (marimba(62, .8), .18, .8), (sweep(.7, 80, 130, 3) * env(.7, .06, 3.5), 0, .5)), .8, .25, HALL[0])
    put('jump', add((wood(330, .2, 24), 0, 1), (wood(247, .25, 20), .08, 1), (svf(noise(.3), 500 + 1500 * T(.3) / .3, 1.2) * env(.3, .05, 8), 0, .35)), .75, .2)
    put('tock0', wood(410, .12, 48) + flt(noise(.12), 800, 2400) * env(.12, .001, 150) * .1, .5, .08); put('tock1', wood(330, .13, 44) + flt(noise(.13), 700, 2000) * env(.13, .001, 150) * .1, .5, .08)
    put('get', soft(add((sweep(.6, 130, 55, 9) * env(.6, .002, 6), 0, 1.3), (flt(saw(mt(50), .5), 120, 700) * env(.5, .008, 7), 0, .4), (flt(saw(mt(51), .5), 120, 700) * env(.5, .008, 7), 0, .3), (marimba(74, .3), .02, .3), (marimba(75, .3), .1, .3)), 1.3), .85, .2, HALL[0])
    put('give', add((svf(noise(.3), 600 + 1500 * T(.3) / .3, 1) * np.sin(np.pi * T(.3) / .3) ** 2, 0, .5), (marimba(67, .6), .05, .9), (marimba(74, .8), .14, 1)), .7, .2, HALL[0])
    put('off', add((wood(150, .2, 26), 0, 1), (flt(noise(.05), 300, 2500) * env(.05, .001, 90), 0, .5), (sweep(1., 210, 42, 3.2) * env(1., .01, 3.2), .03, .8)), .85, .35, HALL[0]); put('on', add((wood(210, .2, 30), 0, .9), (flt(noise(.05), 400, 3000) * env(.05, .001, 90), 0, .4), (ep(62, 1.1, .4), .04, .35), (ep(69, 1.1, .4), .06, .3), (ep(76, 1.1, .3), .08, .2)), .7, .3, HALL[0])
    t = T(1.0); g = 330 * np.exp(-t * 1.5); put('sleep', add((flt(np.sin(2 * np.pi * np.cumsum(g) / SR) * (1 + .4 * np.sin(2 * np.pi * np.cumsum(9 * np.exp(-t * 2)) / SR)), None, 900) * env(1., .02, 3.4), 0, 1), (sweep(.2, 110, 55, 20) * env(.2, .003, 16), .62, .7)), .6, .2)
    put('out', add((sweep(.5, 130, 62, 12) * env(.5, .002, 7.5), 0, 1), (marimba(58, .6), .02, .35), (marimba(53, .7), .13, .35)), .6, .28, HALL[0])
    t = T(1.05); f = 820 * np.exp(-t * 1.35) * (1 + .025 * np.sin(2 * np.pi * 8 * t)); put('fall', flt(np.sin(2 * np.pi * np.cumsum(f) / SR) + .15 * np.sin(4 * np.pi * np.cumsum(f) / SR), None, 2200) * env(1.05, .03, 2.4, .2), .45, .3, HALL[0])
    put('star', add(*[(bell(m, 1.3, 3.4), .0 if j < 3 else .05 * (j - 2), g) for j, (m, g) in enumerate(((74, 1), (78, .8), (81, .8), (86, .5), (90, .35)))], (sweep(.12, 220, 90, 30) * env(.12, .001, 26), 0, .8)), .85, .25, HALL[0]); put('fake', add((wood(196, .3, 17), 0, 1), (wood(185, .3, 17), .0, .6), (sweep(.35, 150, 80, 10) * env(.35, .002, 10), 0, .8)), .85, .2)
    t = T(.62); put('brake', add((svf(noise(.62), 1050 * np.exp(-t * 1.1) + 200, 2.2) * np.minimum(1, t / .03) * np.exp(-t * 4) * (1 + .35 * np.sin(2 * np.pi * np.cumsum(46 * np.exp(-t * 1.6)) / SR)), 0, 1), (sweep(.3, 120, 70, 9) * env(.3, .01, 10), 0, .35)), .55, .15)
    for i in range(3): f = 2350 * (1 + .07 * i); put(f'coin{i}', add((modal(.35, f, [(1, 1, 17, 0), (1.483, .7, 22, .6), (2.31, .22, 34, 0)], .0015), 0, 1), (modal(.3, f * 1.12, [(1, 1, 20, 0), (1.483, .5, 26, .6)], .0015), .045, .55)), .4, .1)
    put('beat', add((sweep(.18, 78, 44, 16) * env(.18, .008, 16), 0, 1), (sweep(.2, 66, 40, 16) * env(.2, .01, 15), .21, .72)), .9, 0)
    # interface: dedos em madeira e feltro
    put('hover', wood(880, .05, 95) + flt(noise(.05), 900, 2600) * env(.05, .002, 140) * .1, .22, .03); put('click', add((wood(523, .1, 52), 0, 1), (sweep(.07, 300, 150, 40) * env(.07, .002, 48), 0, .6)), .5, .05); put('back', add((wood(440, .1, 52), 0, 1), (wood(349, .12, 46), .05, .8)), .45, .05)
    for i, m in enumerate((60, 62, 65, 67, 69, 72, 74, 77)): put(f'join{i}', add((sweep(.09, mt(m) * .7, mt(m), 60) * env(.09, .004, 34), 0, .7), (marimba(m, .4), .015, .7)), .45, .08)
    put('full', add((sweep(.8, 110, 41, 9) * env(.8, .003, 4), 0, 1.1), *[(marimba(m, 1.2), .0 + .055 * j, .6) for j, m in enumerate((53, 60, 65, 69, 72))], *[(ep(m, 1.8, .5), .06, .25) for m in (65, 69, 72, 76)]), .85, .3, HALL[0])
    put('count', add((sweep(.5, 105, 73, 14) * env(.5, .003, 6.5), 0, 1), (wood(293, .15, 34), 0, .35)), .75, .25, HALL[0]); put('go', add((sweep(.8, 150, 49, 9) * env(.8, .003, 4.2), 0, 1.1), *[(marimba(m, .9), 0, .45) for m in (62, 69, 74, 77)], (flt(noise(.9), 1200, 5500) * env(.9, .004, 5.5), 0, .1)), .9, .3, HALL[0])
    put('title', add((sweep(1.4, 90, 36, 6) * env(1.4, .003, 2.6), 0, 1.2), (flt(noise(1.2), 80, 700) * env(1.2, .01, 4), 0, .5), *[(ep(m, 2., .3), .04, .16) for m in (50, 57, 62, 65)]), .85, .4, HALL[0])
    put('ok', add(*[(marimba(m, 1.), .085 * j, .8) for j, m in enumerate((65, 69, 72, 77))], *[(ep(m, 1.4, .5), .25, .2) for m in (65, 69, 72)]), .75, .25, HALL[0]); put('good', add((marimba(72, .7), 0, .8), (marimba(79, .8), .08, .9)), .6, .2, HALL[0])
    put('bad', add((sweep(.9, 95, 44, 6) * env(.9, .004, 3.6), 0, .8), *[(ep(m, 1.6, .5), .2 * j, .6) for j, m in enumerate((62, 58, 53))], *[(marimba(m, .9), .2 * j, .4) for j, m in enumerate((62, 58, 53))]), .7, .3, HALL[0])
    seq = [(0, 65), (.12, 69), (.24, 72), (.36, 77), (.6, 74), (.72, 77), (.84, 81), (1.08, 84)]; put('win', add((sweep(1., 120, 43, 7) * env(1., .003, 3.4), 0, .8), (sweep(1.2, 120, 43, 7) * env(1.2, .003, 3), 1.08, 1.), *[(marimba(m, 1.2), a, .6) for a, m in seq], *[(bell(m, 2., 2.2), a, .2) for a, m in seq], *[(ep(m, 2.6, .6), 1.08, .25) for m in (53, 60, 65, 69, 72, 76)], (flt(noise(2.4), 1500, 6000) * env(2.4, .01, 2.4), 1.08, .1), (flt(noise(1.1), 900, 4000) * (T(1.1) / 1.1) ** 3, 0, .1)), .9, .35, HALL[0])
    put('unlock', add(*[(bell(m, 1.4, 3), .07 * j, .5) for j, m in enumerate((77, 81, 84, 88, 93))], (ep(65, 1.6, .5), 0, .35)), .6, .3, HALL[0])
    # rolamento do carrinho (ciclo)
    L = 2.0; x = noise(L + .5); r = flt(x, 50, 260) * 1.6 + flt(x, 260, 900) * .25; r = r + add((np.zeros(len(r)), 0, 0), *[(wood(120 + 25 * (j % 2), .1, 50), .25 * j, 1.0) for j in range(10)])[:len(r)]; N = n_(L); xf = n_(.4); body = r[:N].copy(); w = np.linspace(0, 1, xf); body[:xf] = body[:xf] * np.sqrt(w) + r[N:N + xf] * np.sqrt(1 - w); S['roll'] = np.concatenate([body[-n_(.1):], body, body[:n_(.1)]]); S['roll'] = norm(S['roll'], .6)
    # corridas: motor de corda, pneus a derrapar, turbo
    N = SR; t = np.arange(N) / SR; m = sum(g * np.sin(2 * np.pi * f * t + p) for f, g, p in ((84, 1, 0), (168, .55, .4), (252, .3, 1), (336, .16, 2), (42, .5, .3))) * (1 + .3 * np.sin(2 * np.pi * 21 * t)); m = np.tile(m, 2) + flt(np.tile(R.standard_normal(N), 2), 200, 700) * .22; m = m[N:]; S['motor'] = norm(np.concatenate([m[-n_(.1):], m, m[:n_(.1)]]), .5)
    L = 1.2; x = noise(L + .3); r = flt(x, 260, 900) + .3 * svf(x, 720 + 60 * np.sin(2 * np.pi * 5 * T(L + .3)), 3.); N = n_(L); xf = n_(.25); b2 = r[:N].copy(); w = np.linspace(0, 1, xf); b2[:xf] = b2[:xf] * np.sqrt(w) + r[N:N + xf] * np.sqrt(1 - w); S['skid'] = norm(np.concatenate([b2[-n_(.1):], b2, b2[:n_(.1)]]), .4)
    t = T(.7); put('turbo', add((svf(noise(.7), 260 + 1100 * np.minimum(1, t / .22), 1.) * np.minimum(1, t / .05) * np.exp(-t * 4.5), 0, 1), (sweep(.5, 95, 210, 5) * env(.5, .02, 6), 0, .7)), .6, .12)
    return S

def mix(bars, bpm):
    beat = 60 / bpm; N = round(bars * 4 * beat * SR); bus = np.zeros((2, N)); send = np.zeros((2, N))
    def put(x, at, g=1., pan=0., rv=.15):  # o fim dá a volta ao início, para o ciclo não ter costura
        x = np.asarray(x); st = x if x.ndim == 2 else np.array([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)]) * 1.2; i = np.arange(st.shape[1]) + round(at * beat * SR)
        for c in (0, 1): np.add.at(bus[c], i % N, st[c] * g); np.add.at(send[c], i % N, st[c] * g * rv)
    def out(p, hall=1.):
        w = np.array([np.real(np.fft.ifft(np.fft.fft(send[c]) * np.fft.fft(np.pad(HALL[c], (0, N - HALL.shape[1]))))) for c in (0, 1)]); o = bus + w * hall; o = np.array([tilt(np.tile(c, 2), .72, 1.7)[N:] for c in o]); o = np.tanh(o / (np.abs(o).max()) * 1.25); return o / np.abs(o).max() * p
    return put, out
def kick(v=1.): return sweep(.3, 120, 46, 26) * env(.3, .002, 11) * v
def brush(d=.16): return flt(noise(d), 900, 5200) * env(d, .004, 24)
def shaker(d=.07): return flt(noise(d), 3500, 8500) * env(d, .012, 48)
def snap(): return add((flt(noise(.09), 900, 3200) * env(.09, .001, 50), 0, 1), (flt(noise(.09), 900, 2600) * env(.09, .001, 50), .012, .6))
def bass(m, d): t = T(d); f = mt(m); return soft((np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + .12 * np.sin(6 * np.pi * f * t) * np.exp(-t * 12)) * env(d, .006, 1.6, .05), 1.2)
def lobby():
    put, out = mix(16, 94); sw = .07; at = lambda b, s: b * 4 + s / 4 + (sw if s % 2 else 0)
    CH = [(41, (57, 60, 64, 67)), (38, (57, 60, 65, 69)), (34, (58, 62, 65, 69)), (36, (58, 62, 65, 70)), (41, (57, 60, 64, 67)), (45, (55, 60, 64, 67)), (34, (57, 62, 65, 69)), (36, (58, 60, 65, 67))]
    M1 = [(0, 72), (3, 69), (6, 72), (8, 76), (11, 74), (14, 72)], [(0, 69), (3, 65), (6, 69), (10, 72)], [(0, 74), (3, 70), (6, 74), (8, 77), (11, 76), (14, 74)], [(0, 72), (6, 70), (10, 67)], [(0, 72), (3, 69), (6, 72), (8, 79), (11, 77), (14, 76)], [(0, 76), (3, 72), (6, 67), (10, 72)], [(2, 74), (4, 77), (6, 81), (10, 79), (12, 77)], [(0, 79), (4, 76), (8, 72)]
    for b in range(16):
        root, ch = CH[b % 8]
        for s, o, g in ((0, 0, 1), (6, 0, .7), (8, 12, .55), (11, 7, .6), (14, 0, .65)): put(bass(root + o, .42 if s else .6), at(b, s), .55 * g, 0, .03)
        for s in (3, 7, 10, 15) if b % 2 else (3, 6, 11): 
            for j, m in enumerate(ch): put(ep(m, .55, .6), at(b, s) + .004 * j, .11, -.35 + .2 * j, .3)
        put(padst(ch, 4 * 60 / 94 + .5, 700), at(b, 0), .1, 0, .4)
        for s in (0, 7, 10): put(kick(), at(b, s), .6 if s != 7 else .35, 0, .02)
        for s in (4, 12): put(snap(), at(b, s), .3, .1, .25); put(brush(), at(b, s), .12, -.1, .2)
        for s in range(16): put(shaker(), at(b, s), (.055, .02, .038, .024)[s % 4] * (.85 + .3 * R.random()), .4, .1)
        if b >= 4 or b % 4 == 3:
            for s, m in M1[b % 8]: put(marimba(m, .9), at(b, s), .26, .25, .35); b >= 12 and put(bell(m + 12, 1., 5), at(b, s), .035, -.4, .6)
        if b in (7, 15): [put(wood(300 - 25 * j, .15, 28), at(b, 12 + j), .16, -.5 + .3 * j, .3) for j in range(4)]
    return out(.8, .9)
def tension():
    B = 8; bpm = 112; pa, oa = mix(B, bpm); pb, ob = mix(B, bpm); root = [38, 38, 34, 34, 31, 31, 33, 33]; ch = [(62, 65, 69), (62, 65, 69), (62, 65, 70), (62, 65, 70), (62, 67, 70), (62, 67, 70), (61, 64, 69), (61, 64, 67)]
    for b in range(B):
        for s in range(8): pa(bass(root[b] + (12 if s in (3, 6) else 0), .19), b * 4 + s / 2, .5 * (1 if s % 4 == 0 else .62), 0, .04)
        pa(kick(), b * 4, .7, 0, .1); pa(kick(), b * 4 + .5, .32, 0, .1); pa(kick(), b * 4 + 2, .5, 0, .1); pa(padst([m - 12 for m in ch[b]], 4 * 60 / bpm + .5, 420), b * 4, .22, 0, .5)
        for s in (2, 6, 10, 14): pa(shaker(), b * 4 + s / 4, .05, .35, .15)
        if b % 2: pa(wood(247, .25, 18), b * 4 + 3, .1, -.4, .8); pa(wood(220, .25, 18), b * 4 + 3.5, .08, .4, .8)
        for s in range(16): m = ch[b][(0, 1, 2, 1, 0, 2, 1, 2)[s % 8]] + (12 if s % 8 == 5 else 0); pb(pluck(m, .32, .35), b * 4 + s / 4, .2 * (1 if s % 4 == 0 else .6), -.3 if s % 2 else .3, .2); s % 4 == 2 and pb(marimba(m, .5), b * 4 + s / 4, .16, .1, .3)
        for s, f in ((0, 80), (3, 95), (6, 80), (8, 105), (11, 95), (13, 85), (14, 78)): pb(add((sweep(.28, f * 1.5, f, 18) * env(.28, .003, 12), 0, 1), (flt(noise(.1), 150, 900) * env(.1, .003, 40), 0, .25)), b * 4 + s / 4, .34, (f - 90) / 30, .22)
        for s in range(8): pb(shaker(), b * 4 + s / 2, .06, -.3, .1)
        pb(padst(ch[b], 4 * 60 / bpm + .4, 1100 + 120 * b, .8), b * 4, .13, 0, .5)
        for s in ((0, 6) if b % 2 == 0 else (0, 10)): [pb(flt(saw(mt(m - 12), .22), 150, 1300) * env(.22, .012, 9), b * 4 + s / 4, .035, 0, .5) for m in ch[b]]
    return oa(.8), ob(.72)

MARK = .05  # estalido de sincronização: diz ao jogo quanto atraso o descodificador acrescentou
def mark(x): i = n_(MARK); x[..., i:i + 6] = .95; return x
def enc(x, name, br):
    x = np.atleast_2d(x); raw = f'{OUT}/{name}.f32'; x.T.astype('<f4').tofile(raw); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', raw, '-c:a', 'libmp3lame', '-b:a', br, f'{OUT}/{name}.mp3'], check=True); d = open(f'{OUT}/{name}.mp3', 'rb').read(); print(name, round(x.shape[1] / SR, 1), 's', len(d) // 1024, 'KB'); return base64.b64encode(d).decode()
def loop(x): e = n_(.12); y = np.concatenate([np.zeros((2, n_(.2))), x[:, -e:], x, x[:, :e * 2]], 1); return mark(y), round((n_(.2) + e) / SR, 6), round(x.shape[1] / SR, 6)
if __name__ == '__main__':
    what = sys.argv[1:] or ['sfx', 'music']
    if 'sfx' in what:
        S = sfx(); pos = .2; M = {}; parts = [np.zeros(n_(.2))]
        for k, x in S.items(): M[k] = [round(pos, 5), round(len(x) / SR, 5)]; parts += [x, np.zeros(n_(.06))]; pos += (len(x) + n_(.06)) / SR
        np.save(OUT + '/sfx.npy', S, allow_pickle=True); x = mark(np.concatenate(parts)); open(ROOT + '/audio/sfx.js', 'w').write('G.sfxData(' + json.dumps({'at': MARK, 'map': M, 'mp3': enc(x, 'sfx', '96k')}, separators=(',', ':')) + ');\n')
    if 'music' in what:
        a, b = tension(); o = {}
        for k, x, br in (('lobby', lobby(), '112k'), ('calm', a, '96k'), ('tense', b, '112k')): y, s, d = loop(x); o[k] = {'s': s, 'd': d, 'mp3': enc(y, k, br)}
        open(ROOT + '/audio/music.js', 'w').write('G.musicData(' + json.dumps({'at': MARK, 'loops': o}, separators=(',', ':')) + ');\n')
