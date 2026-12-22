#!/usr/bin/env python3
# Bruitages de Pas ma Soupe ! : couches de synthèse (impacts, souffles, explosions) et d'instruments enregistrés
# (banque MuseScore General, licence MIT), dans une petite salle. Tout est rangé bout à bout dans music/sfx.mp3 ;
# js/sfx-map.js donne le début et la durée de chaque variante. Usage : python3 tools/music/sfx.py
import os, sys, subprocess, tempfile, json
import numpy as np
from scipy.signal import butter, sosfilt, oaconvolve
import mido
sys.path.insert(0, os.path.dirname(__file__))
import compose as K
SR = 44100; R = np.random.default_rng(12)
def T(d): return np.arange(int(d * SR)) / SR
def env(t, a, k): return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t * k)
def flt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def nz(d): return R.standard_normal(int(d * SR)) * .5
def sweep(f0, f1, d, k=6.0, a=.002, curve=1.0, shape='sin'):  # balayage exponentiel
    t = T(d); p = (t / d) ** curve; f = f0 * (f1 / f0) ** p; ph = 2 * np.pi * np.cumsum(f) / SR
    w = np.sin(ph) if shape == 'sin' else np.tanh(3 * np.sin(ph)) if shape == 'fat' else 2 * ((ph / (2 * np.pi)) % 1) - 1
    return w * env(t, a, k)
def whoosh(d, f0, f1, pk=.45, q=.5):  # souffle dont la bande glisse de f0 à f1
    n = nz(d); t = T(d); B = 512; out = np.zeros(len(t)); win = np.hanning(B * 2)
    for i in range(0, len(t) - B * 2, B):
        f = f0 * (f1 / f0) ** (i / len(t)); out[i:i + B * 2] += flt(n[i:i + B * 2], 'band', [f * (1 - q * .5), min(20000, f * (1 + q))]) * win
    x = t / d; return out * np.where(x < pk, (x / pk) ** 2, ((1 - x) / (1 - pk)) ** 1.6) * 2.2
def clip(x, g): return np.tanh(x * g) / np.tanh(g)
def crack(d, f=3000, n=40, k=8):  # crépitement : grains de bruit
    out = np.zeros(int(d * SR)); L = int(.006 * SR)
    for i in range(n):
        p = int((R.random() ** 1.8) * (len(out) - L)); out[p:p + L] += flt(nz(.006), 'high', f) * np.exp(-np.arange(L) / L * 5) * (.4 + R.random()) * np.exp(-p / SR * k * .4)
    return out
def mix(*L, d=None):  # (signal, départ, volume)…
    n = max(int(o * SR) + len(x) for x, o, g in L); n = max(n, int((d or 0) * SR)); y = np.zeros(n)
    for x, o, g in L: i = int(o * SR); y[i:i + len(x)] += x * g
    return y
def room(x, wet=.18, tail=.5, size=.5):
    n = int(tail * SR); r = np.random.default_rng(3); h = r.standard_normal(n) * np.exp(-np.arange(n) / SR * (7 / tail)); h = flt(h, 'band', [250, 6500]); h[:int(.008 * size * SR)] = 0; h /= np.sqrt((h ** 2).sum())
    y = np.concatenate([x, np.zeros(n - 1)]); return y + oaconvolve(x, h) * wet * 1.6
# instruments : notes = [(départ, note, durée, vélocité)]. 1er passage : les demandes sont notées ; elles sont ensuite jouées
# en un seul rendu FluidSynth (une plage de temps par demande) ; 2e passage : les vrais sons.
_c, _q = {}, {}
def ins(notes, prog, d, tail=.6, drum=None):
    key = (tuple(notes), prog, d, tail, drum); n = int((d + tail) * SR)
    if key not in _c: _q[key] = n; return np.zeros(n)
    return _c[key]
def play_all():
    m = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000)); ev = []; at = .2; pos = {}
    for key, n in _q.items():
        notes, prog, d, tail, drum = key; c = 9 if drum is not None else 0; pos[key] = at
        ev.append((int((at - .05) * 960), 0, mido.Message('program_change', channel=c, program=drum if drum is not None else prog)))
        for a, nn, l, v in notes: ev += [(int((at + a) * 960), 2, mido.Message('note_on', channel=c, note=nn, velocity=v)), (int((at + a + l) * 960), 1, mido.Message('note_off', channel=c, note=nn, velocity=0))]
        for c2 in (0, 9): ev.append((int((at + d + tail + .02) * 960), 3, mido.Message('control_change', channel=c2, control=120, value=0)))  # silence avant la demande suivante
        at += d + tail + .15
    ev.sort(key=lambda e: e[:2]); last = 0
    for t, _, e in ev: tr.append(e.copy(time=t - last)); last = t
    with tempfile.TemporaryDirectory() as tmp:
        f = os.path.join(tmp, 'a.mid'); w = os.path.join(tmp, 'a.wav'); m.save(f)
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.6', '-R', '0', '-C', '0', '-r', str(SR), '-O', 's16', '-T', 'wav', '-F', w, K.SF, f], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        raw = open(w, 'rb').read(); i = raw.index(b'data') + 8; x = np.frombuffer(raw[i:i + (len(raw) - i) // 4 * 4], dtype='<i2').reshape(-1, 2).astype(np.float64).mean(1) / 32768
    for key, n in _q.items():
        a = int(pos[key] * SR); y = x[a:a + n].copy(); y = np.concatenate([y, np.zeros(n - len(y))]); f = int(.12 * SR); y[-f:] *= np.linspace(1, 0, f); _c[key] = y / (np.abs(y).max() + 1e-9)
def chord(ns, d, v, s=.0): return [(i * s, n, d, v) for i, n in enumerate(ns)]
def run_(ns, st, d, v): return [(i * st, n, d, min(127, v + i * 2)) for i, n in enumerate(ns)]

def thump(f0=170, f1=48, d=.22, k=16): return clip(sweep(f0, f1, d, k, .001, .45), 2.2)
def body(d, lo, hi, k): return flt(nz(d), 'band', [lo, hi]) * env(T(d), .001, k)
def hit(i): return room(mix((thump(210 + i * 22, 60, .14, 26), 0, .85), (body(.09, 700 + i * 160, 3600, 46), 0, 1.5), (ins([(0, 76 if i % 2 else 77, .1, 100)], 0, .1, .15, drum=48), 0, .3)), .1, .2)
def kill(i):  # « pouf » : bouchon, souffle, petit couinement montant ou descendant
    q = [(700, 1500), (1100, 480), (560, 1250), (950, 1700), (1250, 620)][i]
    return room(mix((thump(260, 70, .14, 22), 0, .7), (whoosh(.26, 900, 2600, .16), 0, .85), (sweep(q[0], q[1], .13, 16, .004), .012, .34), (body(.05, 1500, 6000, 70), 0, .7)), .14, .3)
def boom(d=1.0, s=1.0): return room(mix((clip(sweep(130 * s, 30, d * .8, 5, .001, .4), 3), 0, 1), (clip(flt(nz(d), 'low', 900 * s) * env(T(d), .002, 5.5), 4), 0, .85), (crack(d, 1800, 60), .03, .5), (body(.06, 1500, 7000, 60), 0, .8)), .22, .7)
def tinkle(ns, st=.05, p=K.GLK, v=88, d=.5): return ins(run_(ns, st, d, v), p, len(ns) * st + d, .5)
def gliss(a, b, d=.5, v=74): N = [n for n in range(a, b) if n % 12 in (0, 2, 4, 7, 9)]; return ins(run_(N, d / len(N), .5, v), K.HARP, d + .4, .6)
def glass(d=.5): return mix(*[(np.sin(2 * np.pi * f * T(d)) * env(T(d), .001, 9 + f / 900), R.random() * .05, .16) for f in (2217, 3140, 3951, 4710, 5920, 7040)], (crack(d, 5000, 70, 6), 0, .8))
def metal(f=520, d=.7, k=7): return sum(np.sin(2 * np.pi * f * r * T(d)) * env(T(d), .0008, k * (1 + i * .5)) / (1 + i * .6) for i, r in enumerate((1, 2.76, 5.4, 8.93, 4.07)))
def roar(d=1.6, f=62, v=7):  # rugissement : gorge (scie saturée, trois formants) et souffle
    t = T(d); w = f * (1 + .28 * np.sin(np.pi * np.minimum(1, t / d * 1.4))) * (1 + .05 * np.sin(2 * np.pi * v * t) + .04 * flt(nz(d), 'low', 30) * 6); ph = np.cumsum(w) / SR
    s = (2 * (ph % 1) - 1) + .7 * (2 * ((ph * .503) % 1) - 1) + nz(d) * .7; y = sum(flt(s, 'band', b) * g for b, g in (([90, 260], 1), ([380, 760], .8), ([1000, 1800], .35)))
    return clip(y * np.minimum(1, t / .09) * np.minimum(1, (d - t) / (d * .45)), 3.4)
def imp(): return ins([(0, 33, 1.2, 127), (0, 38, 1.2, 120)], K.TAI, 1.0, .9)
def brass(ns, d, v=112): return ins(chord(ns, d, v), K.BRS, d, .5)

def build():
    S = {}
    def A(n, *v, g=1.0): S[n] = [(x, g) for x in v]
    A('tap', *[room(mix((sweep(900 + i * 120, 620, .045, 60, .001), 0, .6), (body(.025, 2200, 7000, 150), 0, .5)), .06, .12) for i in range(2)], g=.34)
    A('pick', room(mix((tinkle([79, 84], .06, K.CEL, 92, .3), 0, .8), (body(.03, 2500, 7000, 120), 0, .4)), .15, .3), g=.5)
    A('hit', *[hit(i) for i in range(4)], g=.5)
    A('crit', *[room(mix((thump(230, 45, .3, 13), 0, 1), (body(.12, 900, 6500, 34), 0, 1.6), (metal(1180 + i * 180, .3, 16), 0, .22), (crack(.2, 4200, 26), .01, .7)), .18, .35) for i in range(3)], g=.72)
    A('kill', *[kill(i) for i in range(5)], g=.5)
    A('gem', tinkle([91], 0, K.GLK, 82, .3)[:int(.42 * SR)], tinkle([91], 0, K.CEL, 96, .3)[:int(.42 * SR)], g=.26)
    A('coin', room(mix((metal(1976, .16, 16), 0, .4), (metal(2637, .4, 9), .06, .55)), .12, .3), room(mix((metal(2093, .16, 16), 0, .4), (metal(2794, .4, 9), .06, .55)), .12, .3), g=.3)
    A('bonk', *[room(mix((thump(300 + i * 40, 90, .26, 14), 0, 1), (ins([(0, 77, .2, 127)], 0, .2, .3, drum=48), 0, .9), (sweep(430 + i * 40, 250, .2, 16, .001), 0, .6)), .16, .3) for i in range(2)], g=.8)
    A('swish', *[whoosh(.2 + i * .03, 700 + i * 120, 3800, .4) for i in range(3)], g=.5)
    A('zap', *[mix((clip(flt(sweep(2600, 260, .2, 12, .001, .6, 'saw') * (1 + .8 * np.sign(np.sin(2 * np.pi * (90 + i * 25) * T(.2)))), 'low', 6500), 2), 0, .4), (crack(.22, 3500, 50), 0, 1)) for i in range(3)], g=.42)
    A('pew', *[mix((sweep(1900 + i * 160, 420, .11, 20, .001, .5, 'fat'), 0, .35), (whoosh(.13, 3200, 1100, .15), 0, .6)) for i in range(3)], g=.3)
    A('thunder', *[room(mix((body(.05, 1500, 9000, 60), 0, 2), (crack(.5, 2400, 90, 7), 0, 1.5), (clip(flt(nz(1.1), 'low', 420) * env(T(1.1), .004, 3.6), 5), .02, .9), (sweep(90, 34, .8, 5, .003, .5), .02, .8)), .3, .8) for i in range(2)], g=.8)
    A('splat', *[room(mix((flt(nz(.22), 'low', 1500 + i * 300) * env(T(.22), .002, 17), 0, 1.6), (sweep(420, 130, .12, 20, .002, .5), .015, .8), (sweep(300, 900, .06, 30, .002), .07, .35)), .1, .2) for i in range(2)], g=.6)
    A('boom', boom(.9), boom(.8, 1.2), g=.85)
    A('freeze', room(mix((glass(.5), 0, 1), (tinkle([96, 100, 103, 108], .03, K.CEL, 78, .4), 0, .5), (whoosh(.4, 5200, 1800, .1), 0, .5)), .3, .6), g=.4)
    A('hurt', room(mix((thump(190, 42, .3, 11), 0, 1), (body(.12, 400, 2600, 28), 0, 1.4), (roar(.28, 150, 16), .01, .34)), .14, .3), room(mix((thump(210, 46, .3, 11), 0, 1), (body(.12, 500, 2900, 28), 0, 1.4), (roar(.24, 170, 18), .01, .34)), .14, .3), g=.82)
    A('block', room(mix((metal(620, .7, 7), 0, .5), (thump(240, 80, .16, 20), 0, .7), (body(.03, 3000, 9000, 110), 0, 1)), .22, .5), g=.6)
    A('heal', room(mix((gliss(72, 97, .32), 0, .7), (ins(chord([72, 76, 79], .7, 82), K.AAH, .7, .5), .03, .45)), .3, .7), g=.5)
    A('levelup', room(mix((ins([(0, 67, .1, 104), (.1, 72, .1, 108), (.2, 76, .1, 112), (.3, 79, .75, 120), (.3, 72, .75, 112), (.3, 76, .75, 112)], K.BRS, 1.1, .5), 0, .75), (gliss(67, 100, .42, 84), .05, .5), (tinkle([91, 96, 100, 103], .06, K.GLK, 84), .34, .4), (imp(), .29, .5)), .3, .9), g=.72)
    A('loot', room(mix((tinkle([79, 83, 86, 91], .055, K.GLK, 96), 0, .7), (gliss(74, 98, .26), 0, .5)), .28, .6), g=.5)
    A('lootPick', room(mix((tinkle([76, 81, 88], .06, K.CEL, 100), .02, .8), (body(.05, 800, 3500, 60), 0, .9)), .22, .5), g=.52)
    A('chest', room(mix((ins([(0, 77, .1, 110), (.09, 76, .1, 118)], 0, .2, .2, drum=48), 0, .7), (metal(300, .3, 14), .1, .2), (ins([(0, 60, .12, 96), (.12, 64, .12, 100), (.24, 67, .12, 106), (.36, 72, .7, 116), (.36, 76, .7, 110)], K.BRS, 1, .5), .2, .7), (gliss(72, 100, .4), .5, .55)), .3, .9), g=.7)
    A('chestShake', *[room(mix((body(.06, 300, 1800, 50), 0, 1.6), (ins([(0, 76, .1, 100), (.07, 77, .1, 90)], 0, .2, .2, drum=48), 0, .5), (metal(260 + i * 40, .14, 26), .01, .18)), .1, .2) for i in range(2)], g=.55)
    A('chestOpen', room(mix((imp(), 0, .8), (whoosh(.5, 500, 5200, .3), 0, .7), (brass([60, 67, 72, 76], .9), .08, .7), (gliss(67, 103, .5, 88), .1, .65), (tinkle([91, 95, 98, 103, 107], .07, K.GLK, 90), .35, .45)), .32, 1.0), g=.8)
    A('shrine', room(mix((ins(chord([60, 67, 72, 76], 1.3, 92), K.AAH, 1.3, .7), 0, .7), (tinkle([79, 84, 88, 91], .1, K.TUB, 70, 1), 0, .4), (gliss(72, 100, .7), .05, .35)), .4, 1.1), g=.6)
    A('evolve', room(mix((whoosh(1.0, 250, 6500, .92), 0, 1.1), (ins([(0, 41, 1.0, 90)], K.REVC, 1.0, .2), 0, .4), (imp(), .95, 1), (brass([55, 62, 67, 71, 74], 1.2, 120), .96, .85), (ins(chord([67, 71, 74, 79], 1.4, 110), K.AAH, 1.4, .6), .96, .6), (tinkle([91, 95, 98, 103], .07, K.GLK, 96), 1.0, .4)), .34, 1.2), g=.85)
    A('ult', room(mix((whoosh(.42, 300, 5200, .85), 0, 1), (imp(), .3, 1), (boom(.9), .3, .7), (brass([48, 55, 60, 63], .55, 124), .3, .7)), .28, .9), g=.9)
    A('honk', room(ins([(0, 50, .16, 112), (0, 57, .16, 108), (.2, 50, .3, 118), (.2, 57, .3, 112)], K.HRN, .6, .4), .25, .5), g=.6)
    A('alarm', room(mix((ins([(0, 57, .26, 116), (.3, 57, .26, 118), (.6, 64, .75, 124), (.6, 57, .75, 116)], K.HRN, 1.35, .5), 0, .85), (ins([(0, 33, .2, 110), (.3, 33, .2, 114), (.6, 33, .5, 127)], K.TAI, 1.2, .6), 0, .8)), .34, 1.0), g=.72)
    A('boss', room(mix((roar(1.7, 58), .12, 1), (imp(), 0, 1), (ins([(0, 49, 2, 112)], 0, 1.6, .8, drum=48), 0, .35), (brass([36, 43, 48], 1.4, 122), .02, .55)), .34, 1.2), g=.95)
    A('charge', room(mix((roar(.55, 74, 12), 0, .7), (whoosh(.6, 200, 1500, .85), 0, .8)), .14, .3), g=.6)
    A('stomp', room(mix((clip(sweep(105, 26, .6, 6, .001, .4), 3), 0, 1.1), (imp(), 0, .7), (flt(nz(.5), 'low', 700) * env(T(.5), .002, 9), 0, 1), (crack(.6, 900, 40), .04, .6)), .24, .7), g=.95)
    A('revive', room(mix((ins(chord([60, 64, 67, 72], 1.4, 108), K.AAH, 1.4, .6), .1, .7), (gliss(60, 103, .8, 84), 0, .7), (brass([60, 67, 72, 76], .8, 108), .7, .5)), .36, 1.1), g=.75)
    A('summon', room(mix((whoosh(1.1, 120, 1600, .9), 0, 1), (ins([(i * .12, 33, .2, 70 + i * 6) for i in range(9)], K.TAI, 1.2, .8), 0, .8), (ins(chord([36, 43, 49], 1.3, 116), K.AAH, 1.3, .6), .1, .6), (brass([36, 42], .6, 120), 1.05, .6)), .34, 1.0), g=.85)
    A('totem', room(mix((imp(), 0, .8), (ins([(.05, 53, .2, 108), (.26, 52, .5, 112)], K.HRN, .8, .5), 0, .7)), .28, .7), g=.7)
    A('portal', room(mix((whoosh(1.1, 300, 5000, .7), 0, .9), (ins(chord([67, 72, 76, 79], 1.1, 86), K.AAH, 1.1, .7), .1, .5), (tinkle([79, 84, 86, 91, 96], .09, K.CEL, 86), .25, .5)), .4, 1.1), g=.65)
    A('overtime', room(mix((ins([(0, 50, .2, 118), (.24, 51, .2, 120), (.48, 50, .2, 122), (.72, 51, .7, 127), (.72, 45, .7, 120)], K.BRS, 1.5, .5), 0, .85), (ins([(0, 33, .2, 110), (.24, 33, .2, 112), (.48, 33, .2, 116), (.72, 33, .6, 127)], K.TAI, 1.4, .7), 0, .9)), .3, .9), g=.78)
    A('forge', room(mix(*[(mix((metal(1050 + i * 60, .5, 9), 0, .5), (thump(260, 90, .1, 30), 0, .7), (crack(.2, 5000, 26), 0, .8)), i * .24, 1) for i in range(3)], (tinkle([84, 88, 91], .06, K.GLK, 92), .74, .5)), .26, .7), g=.65)
    A('gigaRoar', room(mix((roar(2.3, 46, 6), .05, 1.1), (roar(2.1, 70, 9), .1, .5), (imp(), 0, 1), (ins([(0, 57, 2.4, 124)], 0, 2, .9, drum=48), 0, .4), (brass([31, 38, 43], 2, 127), .05, .6)), .38, 1.5), g=1.0)
    A('gigaBonk', room(mix((clip(sweep(120, 24, .8, 5, .001, .4), 3.5), 0, 1.2), (ins([(0, 77, .2, 127)], 0, .2, .3, drum=48), 0, .9), (imp(), 0, 1), (boom(1.0, .8), .01, .8)), .3, .9), g=1.0)
    A('gigaBreak', room(mix((glass(.7), .02, 1.4), (metal(340, .9, 6), 0, .5), (boom(.8), 0, .7), (crack(.9, 3000, 90, 5), .05, 1.2)), .3, .8), g=.85)
    return S

if __name__ == '__main__':
    build(); play_all(); R = np.random.default_rng(12); S = build(); out = []; pos = .25; M = {}; PAD = .06; lead = np.zeros(int(.25 * SR)); lead[int(.05 * SR):int(.05 * SR) + 40] = .95; out.append(lead)  # clic de calage à 0,05 s (js/audio.js)
    for n, V in S.items():
        L = []
        for x, g in V:
            x = x / (np.abs(x).max() + 1e-9); e = np.abs(x); w = np.where(e > .004)[0]; x = x[:min(len(x), w[-1] + 1)]  # queue inaudible coupée
            f = min(len(x), int(.02 * SR)); x[-f:] *= np.linspace(1, 0, f); x = x * .92 * g; out += [x, np.zeros(int(PAD * SR))]
            L.append([round(pos, 4), round(len(x) / SR, 3)]); pos += (len(x) + int(PAD * SR)) / SR
        M[n] = L
    x = np.concatenate(out); f = os.path.join(K.OUT, 'sfx.mp3')
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', f], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
    open(os.path.join(K.ROOT, 'js', 'sfx-map.js'), 'w').write('// Généré par tools/music/sfx.py : [début, durée] (s) de chaque variante dans music/sfx.mp3\nexport const SFX_MAP = ' + json.dumps(M, separators=(',', ':')).replace('"', '') + ';\n')
    print('%d sons, %d variantes, %.1f s, %d Ko' % (len(M), sum(map(len, M.values())), len(x) / SR, os.path.getsize(f) // 1024))
