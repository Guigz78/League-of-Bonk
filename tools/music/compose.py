#!/usr/bin/env python3
# Bande-son de Pas ma Soupe ! : écrite ici (thème commun décliné par monde), jouée par des instruments enregistrés
# (banque MuseScore General, licence MIT) avec FluidSynth, puis mixée (salle, compression) et encodée en mp3 dans music/.
# Chaque morceau de combat a deux couches jouées ensemble par le jeu (js/music.js) : le morceau, et ses grosses
# percussions (« -p ») dont le volume suit l'intensité du combat.
# Besoin : apt install fluidsynth musescore-general-soundfont ffmpeg ; pip install numpy scipy mido
# Usage : python3 tools/music/compose.py [morceau…]
import os, sys, subprocess, tempfile
import numpy as np
from scipy.signal import oaconvolve, butter, sosfilt
import mido

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'music'); SF = '/usr/share/sounds/sf3/MuseScore_General_Full.sf3'
SR = 44100; TPB = 480; MARGIN = 0.25
MODES = {'maj': [0, 2, 4, 5, 7, 9, 11], 'min': [0, 2, 3, 5, 7, 8, 10], 'dor': [0, 2, 3, 5, 7, 9, 10], 'mix': [0, 2, 4, 5, 7, 9, 10],
         'lyd': [0, 2, 4, 6, 7, 9, 11], 'phr': [0, 1, 3, 5, 7, 8, 10], 'har': [0, 2, 3, 5, 7, 8, 11]}
# General MIDI (n° - 1)
CEL, GLK, MBOX, MAR, XYL, TUB, NYL, CBP, VLN, VCL, CB, TREM, PIZ, HARP, TIMP, STR, SSTR, AAH, OOH, TPT, TBN, TUBA, HRN, BRS, OBO, BSN, CLR, PIC, FLU, PAN, SHAK, KAL, FID, TAI, TOM, WPAD, EBAS, SBAS, DGTR, PNO, REVC, HPS = \
  8, 9, 10, 12, 13, 14, 24, 32, 40, 42, 43, 44, 45, 46, 47, 48, 49, 52, 53, 56, 57, 58, 60, 61, 68, 70, 71, 72, 73, 75, 77, 108, 110, 116, 117, 89, 33, 38, 30, 0, 119, 6

class Song:
    def __init__(s, bpm, root, mode, bars, seed=1):
        s.bpm, s.root, s.mode, s.bars = bpm, root, MODES[mode], bars
        s.notes = {}   # (groupe, programme, pan) -> [(début, durée, note, vélocité)]
        s.r = np.random.default_rng(seed)
    def deg(s, d, o=0):  # degré de la gamme (1 = tonique ; 8 = octave) -> note MIDI
        d -= 1; return s.root + 12 * o + 12 * (d // 7) + s.mode[d % 7]
    def add(s, g, prog, t, d, n, v, pan=64):
        if t >= s.bars * 4: return
        s.notes.setdefault((g, prog, pan), []).append((t, d, int(n), int(max(1, min(127, v)))))
    def chord(s, c, o=0):  # accord : degré seul (triade) ou (degré, notes ajoutées)
        if isinstance(c, tuple): d, ex = c[0], c[1:]
        else: d, ex = c, ()
        return [s.deg(d, o), s.deg(d + 2, o), s.deg(d + 4, o)] + [s.deg(d + e - 1, o) for e in ex]
    # mélodie : [(degré | None, durée)…]
    def mel(s, g, prog, bar, line, o=0, v=88, pan=64, leg=0.96, dbl=None):
        t = bar * 4
        for d, l in line:
            if d is not None:
                acc = 7 if abs(t % 4) < 1e-6 else 3 if abs(t % 2) < 1e-6 else 0
                s.add(g, prog, t, l * leg, s.deg(d, o), v + acc + s.r.integers(-4, 5), pan)
                if dbl is not None: s.add(g, dbl[0], t, l * leg, s.deg(d, o + dbl[1]), v + dbl[2] + acc, dbl[3] if len(dbl) > 3 else pan)
            t += l
    # nappe tenue : prog = [(accord, temps)…] à partir de la mesure bar
    def pad(s, g, prog, bar, ch, o=0, v=62, pan=64, spread=True):
        t = bar * 4
        for c, l in ch:
            N = s.chord(c, o)
            if spread: N = [N[0] - 12, N[0], N[1], N[2]]
            for n in N: s.add(g, prog, t, l * 1.02, n, v + s.r.integers(-3, 4), pan)
            t += l
    # motif rythmique sur les notes de l'accord : pat = [(position en croches/2, indice de note, durée, accent)…] sur 4 temps
    def arp(s, g, prog, bar, ch, pat, o=0, v=66, pan=64, every=4):
        t = bar * 4
        for c, l in ch:
            N = s.chord(c, o); N = N + [n + 12 for n in N]
            k = 0
            while k < l - 1e-6:
                for p, i, d, a in pat:
                    if k + p < l - 1e-6: s.add(g, prog, t + k + p, d, N[i % len(N)] - (12 if i < 0 else 0), v + a + s.r.integers(-4, 5), pan)
                k += every
            t += l
    def bass(s, g, prog, bar, ch, pat, o=-2, v=84, pan=64):
        t = bar * 4
        for c, l in ch:
            c0 = c[0] if isinstance(c, tuple) else c; r = s.deg(c0, o)
            while r < 28: r += 12
            k = 0
            while k < l - 1e-6:
                for p, i, d, a in pat:
                    if k + p < l - 1e-6: s.add(g, prog, t + k + p, d, r + i, v + a + s.r.integers(-3, 4), pan)
                k += 4
            t += l
    # batterie (canal 10) : lignes « x...X... » par double-croche ; X = accent, o = doux
    def drum(s, g, bar, n, lines, kit=0, v=86):
        for note, pat in lines:
            for b in range(n):
                for i, ch in enumerate(pat.replace(' ', '')):
                    if ch == '.': continue
                    L = len(pat.replace(' ', '')); t = (bar + b) * 4 + i * (4 * (L // 16) / L if L > 16 else 4 / L)
                    if L > 16: # motif sur plusieurs mesures
                        nb = L // 16
                        if b % nb: continue
                        t = (bar + b) * 4 + i / 4
                    s.add(g, ('D', kit), t, 0.24, note, v + {'X': 22, 'x': 0, 'o': -26}[ch] + s.r.integers(-5, 6))

GAIN = {'str': 1.0, 'brs': 0.95, 'wnd': 0.95, 'plk': 0.95, 'cho': 0.8, 'bas': 1.0, 'prc': 0.95, 'lead': 1.15, 'syn': 0.7, 'P': 1.0}
WET = {'str': 0.34, 'brs': 0.36, 'wnd': 0.34, 'plk': 0.3, 'cho': 0.48, 'bas': 0.1, 'prc': 0.24, 'lead': 0.28, 'syn': 0.25, 'P': 0.3}

def ir(sec=2.1, seed=7):  # salle de concert de synthèse : premières réflexions puis queue diffuse qui s'assombrit
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; out = []
    for c in range(2):
        x = r.standard_normal(n) * np.exp(-t * 3.1)
        lo = sosfilt(butter(2, 1800, 'low', fs=SR, output='sos'), x); mid = sosfilt(butter(2, [300, 7000], 'band', fs=SR, output='sos'), x)
        y = lo * 0.9 + mid * np.exp(-t * 3.5) * 0.7
        y[:int(0.018 * SR)] *= 0
        for k in range(9): y[int((0.011 + 0.0075 * k + r.random() * 0.006) * SR)] += (0.75 ** k) * (1 if r.random() > .4 else -1) * 3
        y = sosfilt(butter(1, 180, 'high', fs=SR, output='sos'), y); out.append(y / np.sqrt((y ** 2).sum()))
    return np.stack(out, 1)
IR = ir()

def render_group(song, keys, passes, tmp, name):
    mid = mido.MidiFile(ticks_per_beat=TPB); L = song.bars * 4; ch = 0; r = np.random.default_rng(5)
    tr0 = mido.MidiTrack(); tr0.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(song.bpm))); mid.tracks.append(tr0)
    for key in keys:
        g, prog, pan = key; tr = mido.MidiTrack(); mid.tracks.append(tr)
        if isinstance(prog, tuple): c = 9; p = prog[1]
        else:
            if ch == 9: ch += 1
            c = ch; ch += 1; p = prog
        ev = [(0, 0, mido.Message('program_change', channel=c, program=p)), (0, 0, mido.Message('control_change', channel=c, control=10, value=pan)),
              (0, 0, mido.Message('control_change', channel=c, control=91, value=0)), (0, 0, mido.Message('control_change', channel=c, control=93, value=0)), (0, 0, mido.Message('control_change', channel=c, control=7, value=104))]
        for k in range(passes):
            for t, d, n, v in song.notes[key]:
                if k == 2 and t >= 1.5: continue
                j = 0 if c == 9 else r.normal(0, 0.006) * song.bpm / 60
                a = max(0, (t + k * L + j)); ev.append((int(a * TPB), 2, mido.Message('note_on', channel=c, note=n, velocity=v)))
                ev.append((int((a + max(0.05, d)) * TPB), 1, mido.Message('note_off', channel=c, note=n, velocity=0)))
        ev.sort(key=lambda e: (e[0], e[1])); last = 0
        for t, _, m in ev: tr.append(m.copy(time=t - last)); last = t
    f = os.path.join(tmp, name + '.mid'); w = f[:-3] + 'wav'; mid.save(f)
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.45', '-R', '0', '-C', '0', '-r', str(SR), '-O', 's16', '-T', 'wav', '-F', w, SF, f], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    raw = open(w, 'rb').read(); i = raw.index(b'data') + 8
    return np.frombuffer(raw[i:i + (len(raw) - i) // 4 * 4], dtype='<i2').reshape(-1, 2).astype(np.float32) / 32768

def comp(x, thr=-16, ratio=2.4, at=0.012, rel=0.18):  # compresseur de bus (enveloppe par blocs)
    B = 256; n = len(x) // B + 1; e = np.zeros(n); m = np.abs(x).max(1)
    for i in range(n): b = m[i * B:(i + 1) * B]; e[i] = b.max() if len(b) else 0
    g = np.zeros(n); s = 0
    ka, kr = np.exp(-B / SR / at), np.exp(-B / SR / rel)
    for i in range(n): k = ka if e[i] > s else kr; s = k * s + (1 - k) * e[i]; db = 20 * np.log10(s + 1e-6); g[i] = -(db - thr) * (1 - 1 / ratio) if db > thr else 0
    G = 10 ** (np.interp(np.arange(len(x)), np.arange(n) * B + B / 2, g) / 20); return x * G[:, None]

def finish(x, file, target, mono=False, br='104k'):
    rms = np.sqrt((x ** 2).mean()) + 1e-9; x = x * (10 ** (target / 20) / rms)
    x = np.tanh(x * 1.05) / 1.05; pk = np.abs(x).max()
    if pk > 0.93: x = x * 0.93 / pk
    raw = (x * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', *(['-ac', '1'] if mono else []), '-c:a', 'libmp3lame', '-b:a', br, '-map_metadata', '-1', file], input=raw, check=True)
    return float(20 * np.log10(np.sqrt((x ** 2).mean()))), float(pk)

def render(name, song, loop=True):
    os.makedirs(OUT, exist_ok=True); L = song.bars * 4 * 60 / song.bpm; info = {}
    with tempfile.TemporaryDirectory() as tmp:
        buses = {}
        groups = {}
        for k in song.notes: groups.setdefault(k[0], []).append(k)
        for g, keys in groups.items():
            x = render_group(song, keys, 3 if loop else 1, tmp, g.replace('/', '_')); n = int((L * (2 if loop else 1) + (0.6 if loop else 3.2)) * SR)
            x = np.vstack([x, np.zeros((max(0, n - len(x)), 2), np.float32)])[:n]
            wet = np.stack([oaconvolve(x[:, c], IR[:, c])[:n] for c in range(2)], 1).astype(np.float32)
            y = x * GAIN[g] + wet * WET[g] * 1.9 * GAIN[g]
            if g not in ('bas', 'prc', 'P'): y = np.stack([sosfilt(butter(1, 110, 'high', fs=SR, output='sos'), y[:, c]) for c in range(2)], 1)
            buses['P' if g == 'P' else 'M'] = buses.get('P' if g == 'P' else 'M', 0) + y
        for b, x in buses.items():
            x = comp(x)
            if loop:
                a = int((L - MARGIN) * SR); x = x[a:a + int((L + 2 * MARGIN) * SR)].copy()
                # raccord sans clic : à partir de la fin de boucle, fondu (0,1 s) vers une copie exacte du début ; le jeu peut
                # boucler n'importe où entre 0,1 et 0,5 s (certains décodeurs mp3 ajoutent un petit silence au début)
                n = int(round(L * SR)); f = int(.1 * SR); k = np.linspace(0, np.pi / 2, f)[:, None]; m = len(x) - n
                x[n:n + f] = x[n:n + f] * np.cos(k) + x[:f] * np.sin(k); x[n + f:] = x[f:m]
            f = os.path.join(OUT, name + ('-p' if b == 'P' else '') + '.mp3')
            info[b] = finish(x, f, -17.5 if b == 'M' else -19, mono=b == 'P', br='104k' if b == 'M' else '64k')
    print(name, 'boucle %.3f s' % L, {k: '%.1f dB, crête %.2f' % v for k, v in info.items()}, flush=True)
    return round(L, 5)

# ---------- Thème du jeu (en degrés de gamme : il change de couleur avec le mode de chaque monde) ----------
TH_A = [(1, 1), (5, 1.5), (6, .5), (5, 1), (3, 1), (4, .5), (3, .5), (2, 2), (1, 1), (5, 1.5), (6, .5), (8, 1), (7, 1), (6, .5), (5, .5), (5, 2),
        (6, 1.5), (5, .5), (4, 1), (6, 1), (5, 1.5), (4, .5), (3, 1), (1, 1), (2, 1), (3, .5), (4, .5), (5, 1), (2, 1), (1, 3), (None, 1)]
CH_A = [(1, 4), (6, 2), (5, 2), (1, 4), (5, 4), (4, 4), (1, 4), (2, 2), (5, 2), (1, 4)]
CH_Am = [(1, 4), (6, 2), (7, 2), (1, 4), (3, 4), (4, 4), (1, 4), (4, 2), (7, 2), (1, 4)]
TH_B = [(8, 2), (7, 1), (6, 1), (5, 3), (3, 1), (6, 2), (5, 1), (4, 1), (3, 3), (5, 1), (8, 1.5), (9, .5), (10, 1), (8, 1), (9, 1.5), (8, .5), (7, 1), (5, 1), (6, 1), (7, 1), (8, 1), (4, 1), (5, 4)]
CH_B = [(4, 4), (1, 4), (2, 4), (1, 4), (6, 4), (5, 4), (4, 4), (5, 4)]
CH_Bm = [(6, 4), (1, 4), (4, 4), (1, 4), (6, 4), (7, 4), (4, 4), (7, 4)]
OST = [(i * .5, [0, 2, 1, 2, 3, 2, 1, 2][i], .3, 10 if i % 4 == 0 else 0) for i in range(8)]                       # croches
OST16 = [(i * .25, [0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 0, 1, 2][i], .16, 16 if i % 4 == 0 else 2 if i % 2 == 0 else -8) for i in range(16)]
HARP8 = [(i * .5, i, .9, 6 if i == 0 else 0) for i in range(8)]
SK, SN, HH, OH, TB, SHK, CR, RD, CLP, BLK, LT, MT, HT = 36, 38, 42, 46, 54, 70, 49, 51, 39, 76, 41, 45, 48
def taiko(s, bar, n, pat, g='P', v=100):  # gros tambours : x grave, X très grave accentué, o médium doux
    for b in range(n):
        for i, c in enumerate(pat):
            if c == '.': continue
            t = (bar + b) * 4 + i * 4 / len(pat); s.add(g, TAI, t, .5, {'X': 33, 'x': 38, 'o': 45}[c], v + {'X': 22, 'x': 2, 'o': -22}[c] + s.r.integers(-5, 6), {'X': 64, 'x': 50, 'o': 80}[c])
def timp(s, bar, seq, g='P', v=92):
    t = bar * 4
    for d, l in seq:
        if d is not None: s.add(g, TIMP, t, l, s.deg(d, -2) if s.deg(d, -2) >= 36 else s.deg(d, -1), v)
        t += l

def menu():  # accueil : aube, harpe et cordes, cor qui énonce le thème
    s = Song(88, 62, 'maj', 24, 3)
    for b, C in ((0, CH_A), (8, CH_B), (16, CH_A)):
        s.pad('str', SSTR, b, C, 0, 56); s.arp('plk', HARP, b, C, HARP8, 0, 58, 48); s.bass('bas', VCL, b, C, [(0, 0, 3.9, 0)], -1, 62, 74)
        s.pad('cho', OOH, b, C, 0, 34 if b < 16 else 50, spread=False)
    s.mel('lead', HRN, 0, TH_A, 0, 74, 54); s.mel('lead', FLU, 8, TH_B, 1, 72, 74, dbl=(CLR, 0, -12, 54))
    s.mel('lead', HRN, 16, TH_A, 0, 84, 54, dbl=(VLN, 1, -14, 76))
    for b in range(16, 24): s.add('plk', GLK, b * 4 + 3, 1, s.deg(5 if b % 2 else 8, 2), 44, 90)
    timp(s, 15, [(5, 1), (5, 1), (5, .5), (5, .5), (5, .5), (5, .5)], 'prc', 48); s.drum('prc', 16, 1, [(CR, 'x...............')], 48, 60)
    return s
def zone0():  # Vallée des Gobelins : danse d'aventure, violon folk et flûte
    s = Song(124, 55, 'mix', 24, 11); C = [(1, 4), (7, 4), (4, 4), (1, 4), (1, 4), (7, 4), (4, 2), (5, 2), (1, 4)]
    A = [(5, .5), (6, .5), (8, 1), (8, .5), (9, .5), (10, 1), (9, .5), (8, .5), (7, 1), (4, .5), (5, .5), (7, 1), (6, .5), (8, .5), (6, .5), (5, .5), (4, 1), (6, 1), (5, 1.5), (3, .5), (5, 2),
         (5, .5), (6, .5), (8, 1), (8, .5), (9, .5), (10, 1), (11, .5), (10, .5), (9, 1), (7, .5), (8, .5), (9, 1), (10, .5), (9, .5), (8, 1), (7, .5), (6, .5), (5, 1), (8, 3), (None, 1)]
    for b, K in ((0, C), (8, CH_B), (16, CH_A)):
        s.arp('str', PIZ, b, K, OST, 0, 74, 46); s.bass('bas', CBP, b, K, [(0, 0, .9, 8), (1.5, 0, .4, -8), (2, 7, .9, 0), (3, 12, .5, -6)], -2, 88)
        s.arp('plk', NYL, b, K, [(0, 0, .4, 4), (.5, 1, .3, -6), (.75, 2, .3, -10), (1, 3, .4, 0), (1.5, 1, .3, -6), (2, 0, .4, 4), (2.5, 2, .3, -6), (3, 3, .4, 0), (3.5, 1, .3, -8)], 0, 58, 84)
        if b: s.pad('str', STR, b, K, 0, 50)
    s.mel('lead', FID, 0, A, 0, 86, 58); s.mel('lead', FLU, 8, TH_B, 1, 82, 72, dbl=(OBO, 0, -10, 50)); s.mel('lead', FID, 16, TH_A, 1, 92, 54, dbl=(HRN, -1, -10, 46))
    s.drum('prc', 0, 24, [(TB, 'o.x.o.X.o.x.o.X.'), (SHK, 'x.o.x.o.x.o.x.oo')], 0, 58)
    s.drum('P', 0, 24, [(SK, 'X.....x.X...x...'), (SN, '....X..o....X.oo'), (HT, '..............x.')], 0, 84); taiko(s, 0, 24, 'X..x..x.X..x.oo.'); s.drum('P', 0, 24, [(CR, 'x' + '.' * 63)], 48, 62)
    return s
def zone1():  # Jungle : marimba, kalimba, flûte de pan
    s = Song(116, 52, 'dor', 24, 21); C = [(1, 8), (4, 8), (1, 8), (7, 4), (4, 4)]; D = [(6, 4), (4, 4), (1, 8), (6, 4), (4, 4), (7, 4), (5, 4)]
    A = [(None, 1), (5, .5), (7, .5), (8, 1.5), (7, .5), (5, 1), (4, .5), (3, .5), (4, 2), (None, 1), (4, .5), (5, .5), (6, 1.5), (8, .5), (6, 1), (5, .5), (4, .5), (5, 2),
         (None, 1), (8, .5), (9, .5), (10, 1.5), (9, .5), (8, 1), (7, .5), (5, .5), (7, 2), (4, 1), (6, 1), (5, .5), (4, .5), (3, .5), (2, .5), (1, 4)]
    M = [(0, 0, .3, 12), (.75, 2, .2, 0), (1, 1, .2, -4), (1.5, 3, .3, 6), (2, 2, .2, -4), (2.75, 1, .2, 0), (3, 3, .3, 4), (3.5, 2, .2, -6)]
    for b, K in ((0, C), (8, D), (16, C)):
        s.arp('plk', MAR, b, K, M, 0, 84, 48); s.arp('plk', KAL, b, K, [(0.5, 3, .3, 0), (1.25, 4, .2, -8), (2.5, 5, .3, 0), (3.25, 4, .2, -8)], 1, 62, 86)
        s.bass('bas', CBP, b, K, [(0, 0, .7, 8), (.75, 0, .3, -10), (1.5, 7, .6, 0), (2.5, 12, .4, -4), (3, 7, .8, -2)], -1, 90)
        if b: s.pad('str', STR, b, K, 0, 46)
    s.mel('lead', PAN, 0, A, 1, 88, 60); s.mel('lead', SHAK, 8, TH_B, 1, 78, 70, dbl=(CLR, 0, -8, 46)); s.mel('lead', PAN, 16, A, 1, 92, 58, dbl=(MAR, 0, -12, 78)); s.pad('cho', AAH, 16, C, 0, 44, spread=False)
    s.drum('prc', 0, 24, [(SHK, 'xoxoXoxoxoxoXoxo'), (BLK, '..x..x....x.x...'), (77, 'x.......x..x....')], 0, 56)
    s.drum('P', 0, 24, [(SK, 'X..x..x.X..x....'), (LT, '....x..x..X...x.'), (HT, '..x...x.....x.xo'), (62, 'x.o.x.o.x.oox.o.')], 0, 82); taiko(s, 0, 24, 'X.....x.X..x..x.')
    return s
def zone2():  # Rivière : harpe, célesta, clarinette, mesure qui coule
    s = Song(118, 62, 'lyd', 24, 31); C = [(1, 4), (2, 4), (1, 4), (6, 4), (4, 4), (1, 4), (2, 4), (5, 4)]
    A = [(5, 2), (3, .5), (4, .5), (5, 1), (6, 3), (4, 1), (5, 1), (8, 1.5), (7, .5), (5, 1), (6, 4), (8, 2), (9, 1), (8, 1), (7, 1), (5, 1), (3, 2), (4, 1), (6, 1), (9, 1), (8, 1), (7, 4)]
    F = [(i * .25, [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 4, 5, 4, 2, 1][i], .5, 8 if i % 8 == 0 else 0) for i in range(16)]
    for b, K in ((0, C), (8, CH_B), (16, C)):
        s.arp('plk', HARP, b, K, F, 0, 60, 44); s.arp('plk', CEL, b, K, [(1, 4, .5, 0), (2.5, 5, .5, -6), (3.5, 3, .5, -8)], 1, 50, 88); s.pad('str', STR, b, K, 0, 48)
        s.bass('bas', CB if b < 8 else CBP, b, K, [(0, 0, 1.4, 6), (1.5, 7, .5, -6), (2, 12, 1.2, 0), (3.5, 7, .4, -8)], -2, 86)
    s.mel('lead', CLR, 0, A, 0, 82, 56, dbl=(FLU, 1, -14, 76)); s.mel('lead', VLN, 8, TH_B, 1, 78, 60, dbl=(VCL, -1, -6, 78)); s.mel('lead', FLU, 16, A, 1, 88, 58, dbl=(HRN, 0, -8, 46))
    s.drum('prc', 0, 24, [(SHK, 'o.x.o.x.o.x.o.x.'), (RD, 'x...o...x...o.o.')], 0, 46)
    s.drum('P', 0, 24, [(SK, 'X...x.....x.x...'), (SN, '....X.......X..o'), (HH, 'x.o.x.o.x.o.x.oo')], 0, 78); taiko(s, 0, 24, 'X...o.x...X.o.x.', v=94)
    return s
def zone3():  # Pics Gelés : cloches, chœur, cordes en trémolo
    s = Song(112, 59, 'min', 24, 41); C = [(1, 4), (6, 4), (3, 4), (7, 4), (1, 4), (4, 4), (6, 4), (5, 4)]
    A = [(8, 1.5), (7, .5), (5, 2), (6, 1.5), (5, .5), (3, 2), (5, 1.5), (3, .5), (7, 1), (5, 1), (4, 3), (5, 1), (8, 1.5), (9, .5), (10, 2), (11, 1), (10, 1), (8, 1), (6, 1), (8, 1.5), (7, .5), (6, 1), (5, 1), (5, 4)]
    for b, K, m in ((0, C, 0), (8, CH_Bm, 1), (16, CH_Am, 2)):
        s.arp('plk', MBOX, b, K, OST, 1, 58, 86); s.arp('plk', HARP, b, K, HARP8, 0, 52, 40); s.pad('str', TREM, b, K, 0, 50); s.pad('cho', AAH, b, K, 0, 42 + 8 * m, spread=False)
        s.bass('bas', CB, b, K, [(0, 0, 1.9, 6), (2, 0, .9, -4), (3, 7, .9, -6)], -1, 86)
    s.mel('lead', GLK, 0, A, 1, 74, 60, dbl=(VLN, 0, 0, 52)); s.mel('lead', HRN, 8, TH_B, 0, 86, 56, dbl=(CEL, 1, -22, 84)); s.mel('lead', VLN, 16, TH_A, 1, 88, 60, dbl=(GLK, 1, -20, 82))
    s.drum('prc', 0, 24, [(83, 'x.x.x.x.x.x.x.x.'), (81, 'x...............')], 0, 50)
    s.drum('P', 0, 24, [(SK, 'X.......x.x.....'), (SN, '....x.......X.o.')], 48, 86); taiko(s, 0, 24, 'X..o..x.X..o.xoo'); timp(s, 7, [(5, 1), (5, 1), (5, 1), (5, .5), (5, .5)]); timp(s, 23, [(5, 1), (5, 1), (5, .5), (5, .5), (5, .5), (5, .5)])
    return s
def zone4():  # Marais Hanté : basson sournois, clavecin, voix lointaines
    s = Song(108, 60, 'har', 24, 51); C = [(1, 4), (4, 4), (1, 4), (5, 4), (1, 4), (6, 4), (4, 2), (5, 2), (1, 4)]
    A = [(1, .5), (None, .5), (3, .5), (None, .5), (5, 1), (4, .5), (3, .5), (4, .5), (None, .5), (6, .5), (None, .5), (8, 1.5), (7, .5), (5, .5), (None, .5), (3, .5), (None, .5), (4, .5), (3, .5), (1, 1), (2, 1), (4, 1), (7, 2),
         (8, .5), (None, .5), (10, .5), (None, .5), (9, 1), (8, .5), (7, .5), (8, 1), (6, 1), (3, 1), (6, 1), (4, .5), (3, .5), (2, 1), (7, 1), (5, 1), (1, 3), (None, 1)]
    for b, K, m in ((0, C, 0), (8, CH_Bm, 1), (16, C, 1)):
        s.arp('plk', HPS, b, K, [(0, 0, .4, 6), (1, 1, .3, -4), (1.5, 2, .3, -8), (2, 0, .4, 2), (3, 2, .3, -4), (3.5, 1, .3, -8)], 0, 56, 82); s.arp('str', PIZ, b, K, [(1, 3, .3, 0), (3, 3, .3, 0)], 0, 72, 44)
        s.bass('bas', CB, b, K, [(0, 0, .8, 8), (2, 7, .8, -2)], -2, 90); s.pad('cho', OOH, b, K, 0, 52, spread=False)
        if m: s.pad('str', TREM, b, K, 0, 44)
    s.mel('lead', BSN, 0, A, -1, 94, 56); s.mel('lead', OBO, 8, TH_B, 0, 80, 68, dbl=(MBOX, 1, -16, 88)); s.mel('lead', CLR, 16, A, 0, 86, 60, dbl=(BSN, -1, 4, 46))
    s.drum('prc', 0, 24, [(BLK, 'x..o..x...x.o...'), (SHK, '..o...o...o...oo')], 0, 48)
    s.drum('P', 0, 24, [(SK, 'X.....x...X.....'), (SN, '....x..o....X...'), (LT, '........x.....xx')], 48, 84); taiko(s, 0, 24, 'X..x....X.x...o.')
    return s
def zone5():  # Néant : chœur, cuivres graves, pulsation
    s = Song(122, 54, 'phr', 24, 61); C = [(1, 8), (2, 8), (1, 8), (7, 4), (2, 4)]; D = [(6, 4), (7, 4), (1, 8), (6, 4), (7, 4), (2, 8)]
    A = [(1, 2), (5, 1), (4, 1), (3, 3), (2, 1), (2, 2), (6, 1), (5, 1), (4, 3), (3, 1), (5, 2), (8, 1), (7, 1), (6, 2), (5, 1), (3, 1), (4, 1), (3, 1), (2, 1), (4, 1), (1, 4)]
    for b, K, m in ((0, C, 0), (8, D, 1), (16, C, 2)):
        s.arp('str', STR, b, K, OST16, 0, 60, 46); s.pad('syn', WPAD, b, K, 0, 58); s.pad('cho', AAH, b, K, 0, 56 + 8 * m, spread=False); s.bass('bas', SBAS, b, K, [(i * .5, 0 if i % 4 else 0, .4, 10 if i % 4 == 0 else -4) for i in range(8)], -2, 82)
        s.bass('brs', TBN, b, K, [(0, 0, 1.8, 6), (3, 0, .8, -8)], -1, 74, 74)
    s.mel('lead', HRN, 0, A, 0, 90, 56, dbl=(TREM, 1, -14, 80)); s.mel('lead', BRS, 8, TH_B, 0, 82, 60, dbl=(TUB, 1, -30, 80)); s.mel('lead', TPT, 16, A, 1, 78, 60, dbl=(HRN, 0, 4, 46))
    for b in range(0, 24, 4): s.add('plk', TUB, b * 4, 4, s.deg(1, 0), 66, 84)
    s.drum('prc', 0, 24, [(HH, 'x.x.x.x.x.x.x.xo')], 0, 46)
    s.drum('P', 0, 24, [(SK, 'X...x...X...x.x.'), (SN, '....X.......X...'), (HT, '..............oo')], 16, 86); taiko(s, 0, 24, 'X..x..X...x.X.xx')
    return s
def boss():  # boss : orchestre complet, ostinato de cordes, cuivres
    s = Song(144, 62, 'min', 24, 71); C = [(1, 8), (6, 4), (7, 4), (1, 8), (4, 4), (5, 4)]
    A = [(1, 1), (5, 1.5), (6, .5), (5, 1), (3, 1), (4, .5), (3, .5), (1, 2), (6, 1), (8, 1.5), (7, .5), (6, 1), (7, 1), (9, 1), (7, 2), (8, 1), (5, 1.5), (6, .5), (8, 1), (10, 1), (9, .5), (8, .5), (5, 2), (8, 1), (6, 1), (4, 1), (6, 1), (5, 4)]
    for b, K, m in ((0, C, 0), (8, CH_Bm, 1), (16, C, 2)):
        s.arp('str', STR, b, K, OST16, 0, 78, 46); s.arp('str', VCL, b, K, OST16, -1, 80, 80); s.bass('bas', CB, b, K, [(0, 0, .4, 14), (.5, 0, .3, 0), (1.5, 0, .3, 4), (2, 0, .4, 8), (3, 0, .3, 0), (3.5, 7, .3, 0)], -2, 98)
        s.pad('cho', AAH, b, K, 0, 58 + 10 * m, spread=False); s.bass('brs', TUBA, b, K, [(0, 0, .8, 8), (1.5, 0, .4, 0), (3, 0, .8, 0)], -1, 86, 60)
        s.arp('brs', BRS, b, K, [(0, 0, .3, 10), (0, 1, .3, 10), (0, 2, .3, 10), (1.5, 0, .2, 0), (1.5, 1, .2, 0), (1.5, 2, .2, 0)], 0, 74, 72)
    s.mel('lead', HRN, 0, A, 0, 104, 50, dbl=(TBN, -1, -8, 76)); s.mel('lead', TPT, 8, TH_B, 0, 96, 60, dbl=(HRN, 0, 0, 44)); s.mel('lead', TPT, 16, A, 1, 90, 62, dbl=(HRN, 0, 12, 46))
    s.drum('prc', 0, 24, [(SK, 'X.....x.X.....x.'), (SN, 'o.oox.ooo.oox.xx')], 48, 72); s.drum('prc', 0, 24, [(CR, 'X' + '.' * 127)], 48, 74)
    s.drum('P', 0, 24, [(SK, 'X..x..x.X..x..xx'), (SN, '....X..x....X.xX'), (HT, '......x.......x.')], 16, 88); taiko(s, 0, 24, 'X..x..X.x.X.x.xx', v=106); timp(s, 0, [(1, 1), (1, 1), (5, 1), (1, 1)] * 24, v=88)
    return s
def giga():  # Gorgoth : le même combat en plus énorme, guitares et chœurs
    s = Song(156, 60, 'har', 24, 99); C = [(1, 8), (6, 4), (5, 4), (1, 8), (4, 4), (5, 4)]; D = [(6, 4), (3, 4), (4, 4), (1, 4), (6, 4), (7, 4), (4, 4), (5, 4)]
    A = [(1, .5), (1, .5), (5, 1.5), (6, .5), (5, 1), (4, .5), (3, .5), (2, .5), (3, .5), (1, 2), (6, .5), (6, .5), (8, 1.5), (9, .5), (8, 1), (7, 1), (9, 1), (5, 2), (8, .5), (8, .5), (12, 1.5), (13, .5), (12, 1), (11, .5), (10, .5), (9, .5), (10, .5), (8, 2), (11, 1), (10, 1), (8, 1), (6, 1), (7, 2), (5, 2)]
    for b, K, m in ((0, C, 0), (8, D, 1), (16, C, 2)):
        s.arp('str', STR, b, K, OST16, 0, 84, 44); s.arp('str', VCL, b, K, OST16, -1, 84, 82); s.bass('bas', EBAS, b, K, [(i * .5, 0, .42, 12 if i % 4 == 0 else 0) for i in range(8)], -2, 92)
        s.bass('syn', DGTR, b, K, [(0, 0, .4, 8), (0, 7, .4, 4), (.5, 0, .2, -4), (.75, 0, .2, -6), (1.5, 0, .4, 0), (1.5, 7, .4, 0), (2, 0, .4, 6), (2, 7, .4, 4), (3, 0, .3, 0), (3.5, 0, .3, 0)], -1, 70, 54)
        s.pad('cho', AAH, b, K, 0, 74 + 8 * m); s.arp('cho', AAH, b, K, [(0, 3, .6, 24), (0, 4, .6, 24), (2, 3, .6, 18), (2, 5, .6, 18)], 0, 76, 76); s.bass('brs', TUBA, b, K, [(0, 0, .8, 8), (2, 0, .8, 4)], -1, 90, 60)
    s.mel('lead', BRS, 0, A, 0, 104, 56, dbl=(TBN, -1, -4, 78)); s.mel('lead', TPT, 8, TH_B, 0, 100, 60, dbl=(HRN, 0, 4, 44)); s.mel('lead', TPT, 16, A, 0, 104, 62, dbl=(HRN, 0, 6, 46))
    s.drum('prc', 0, 24, [(SK, 'X.x.X.x.X.x.X.xx'), (SN, '....X.......X..x'), (RD, 'x.x.x.x.x.x.x.x.')], 16, 78); s.drum('prc', 0, 24, [(CR, 'X' + '.' * 63)], 16, 76)
    s.drum('P', 0, 24, [(LT, 'x..x..x.x..x..xx'), (HT, '......xx......xo')], 48, 88); taiko(s, 0, 24, 'X.xxX.x.X.xxX.xX', v=108); timp(s, 0, [(1, 1), (1, .5), (1, .5), (5, 1), (1, 1)] * 24, v=92)
    return s
def victory():
    s = Song(112, 62, 'maj', 4, 5); L = [(5, .33), (5, .33), (5, .34), (8, 1.5), (7, .25), (8, .25), (9, 1), (10, 4)]
    s.mel('brs', TPT, 0, L, 0, 104, 58, dbl=(HRN, 0, 4, 44)); s.mel('brs', TBN, 0, [(1, 1), (6, 2), (7, 1), (8, 4)], -1, 94, 76); s.pad('str', STR, 0, [(1, 1), (4, 2), (5, 1), (1, 5)], 0, 86); s.pad('cho', AAH, 1, [(1, 5)], 0, 84)
    for i in range(12): s.add('plk', HARP, 4 + i * .12, 1.5, s.deg([1, 3, 5][i % 3], i // 3), 76, 40 + i * 4)
    s.add('plk', GLK, 4, 3, s.deg(8, 1), 80, 84); timp(s, 0, [(5, 1), (1, 1), (4, 1), (5, 1), (1, 2)], 'prc', 104); s.drum('prc', 1, 1, [(CR, 'X...............')], 48, 92)
    return s
def defeat():
    s = Song(76, 60, 'min', 4, 6); s.mel('lead', VCL, 0, [(5, 1), (4, .5), (3, .5), (2, 1), (1, 1), (6, 1), (5, 4)], 0, 84, 60, dbl=(HRN, 0, -20, 48)); s.pad('str', SSTR, 0, [(1, 2), (4, 2), (6, 1), (5, 3), (1, 3)], 0, 66); s.pad('cho', OOH, 0, [(1, 2), (4, 2), (6, 1), (5, 3)], 0, 54)
    s.add('plk', TUB, 0, 6, s.deg(1, -1), 70, 64); s.add('plk', TUB, 5, 6, s.deg(5, -1), 58, 64)
    return s

def check(song):
    lead = [n for k, v in song.notes.items() if k[0] == 'lead' for n in v if n[1] >= .9]; held = [n for k, v in song.notes.items() if k[0] in ('str', 'cho', 'syn') for n in v if n[1] >= 1.5]
    bad = 0; tot = 0
    for t, d, n, _ in lead:
        H = {h[2] % 12 for h in held if h[0] <= t + .05 < h[0] + h[1] - .1}
        if not H: continue
        tot += 1; bad += any((n - h) % 12 in (1, 11) for h in H) and n % 12 not in H
    return bad, tot
SONGS = dict(menu=menu, zone0=zone0, zone1=zone1, zone2=zone2, zone3=zone3, zone4=zone4, zone5=zone5, boss=boss, giga=giga)
ONCE = dict(victory=victory, defeat=defeat)
if __name__ == '__main__':
    want = sys.argv[1:] or [*SONGS, *ONCE]; os.makedirs(OUT, exist_ok=True)
    if want == ['check']:
        for w, f in SONGS.items(): print(w, 'frottements %d / %d' % check(f()))
        sys.exit()
    for w in want: render(w, (SONGS.get(w) or ONCE[w])(), w in SONGS)
