# Musique de fond originale « à la Metropolis » (orchestre post-romantique, machines).
# Deux pistes de même tempo, même grille et même durée, qui bouclent et se fondent l'une dans
# l'autre selon le défilement :
#   A « machines » : ostinato des contrebasses et violoncelles, timbales, fracas métalliques,
#     jets de vapeur, cuivres graves qui citent le Dies irae (plain-chant, domaine public) ;
#   B « ville » : mêmes basses, cordes en trémolo, harpe, fanfare des cors et trompettes.
# Rendu : GeneralUser GS (SoundFont libre) via tinysoundfont + réverbération synthétique.
import sys, numpy as np, tinysoundfont as tsf
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
SF = sys.argv[1] if len(sys.argv) > 1 else '/tmp/sf/gu/GeneralUser-GS.sf2'
BPM = 72
BEAT = 60 / BPM
BAR = 4 * BEAT
NBARS = 24
LOOP = NBARS * BAR
TAIL = 2 * BAR
rng = np.random.default_rng(7)

# grille : 2 mesures par accord
CHORDS = [  # nom, fondamentale grave, notes de l'accord (classes de hauteur)
    ('Dm', 38, [2, 5, 9]),
    ('Bb', 34, [10, 2, 5]),
    ('Gm', 31, [7, 10, 2]),
    ('A', 33, [9, 1, 4]),
]
def chord_at(bar): return CHORDS[(bar // 2) % 4]

def voice(pcs, lo, hi):
    """toutes les notes de l'accord entre lo et hi"""
    return [n for n in range(lo, hi + 1) if n % 12 in pcs]

class Score:
    def __init__(self):
        self.ev = []           # (t, kind, chan, a, b)
        self.prog = {}
    def program(self, ch, prog, bank=0): self.prog[ch] = (prog, bank)
    def note(self, ch, n, t, dur, vel):
        vel = int(max(1, min(127, vel)))
        self.ev.append((t, 1, ch, n, vel)); self.ev.append((t + dur, 0, ch, n, 0))
    def cc(self, ch, t, num, val): self.ev.append((t, 2, ch, num, int(val)))

def render(score, seconds, gain=-6):
    s = tsf.Synth(gain=gain, samplerate=SR)
    sid = s.sfload(SF)
    for ch, (p, bank) in score.prog.items():
        s.program_select(ch, sid, bank, p)
    ev = sorted(score.ev, key=lambda e: (e[0], e[1]))
    out = np.zeros((int(seconds * SR), 2), np.float32)
    pos = 0
    for t, kind, ch, a, b in ev + [(seconds, -1, 0, 0, 0)]:
        i = min(int(t * SR), len(out))
        if i > pos:
            buf = np.frombuffer(s.generate(i - pos), dtype=np.float32).reshape(-1, 2)
            out[pos:i] = buf; pos = i
        if kind == 1: s.noteon(ch, a, b)
        elif kind == 0: s.noteoff(ch, a)
        elif kind == 2: s.control_change(ch, a, b)
    return out

# ---------- sons de machine synthétisés ----------
def clank(dur=1.2, f0=None):
    n = int(dur * SR); t = np.arange(n) / SR
    f0 = f0 or rng.uniform(180, 260)
    ratios = [1, 2.76, 5.40, 8.93, 13.34, 3.9]
    y = sum(np.sin(2 * np.pi * f0 * r * t + rng.uniform(0, 6)) * np.exp(-t * (6 + 5 * k)) / (1 + 0.6 * k)
            for k, r in enumerate(ratios))
    hit = rng.standard_normal(n) * np.exp(-t * 90) * 0.6
    y = (y + hit) * 0.25
    return np.stack([y * rng.uniform(.8, 1), y * rng.uniform(.8, 1)], 1)

def steam(dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR
    x = rng.standard_normal((n, 2))
    sos = butter(2, [1800, 9000], 'bandpass', fs=SR, output='sos')
    x = sosfilt(sos, x, axis=0)
    env = np.minimum(1, t / 0.08) * np.exp(-t * 1.6)
    return x * env[:, None] * 0.22

def thud(dur=0.9):   # piston / marteau-pilon : coup grave
    n = int(dur * SR); t = np.arange(n) / SR
    f = 55 * np.exp(-t * 4) + 38
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) + rng.standard_normal(n) * np.exp(-t * 60) * 0.2
    return np.stack([y, y], 1) * 0.5

def place(buf, snd, t, g=1.0, pan=0.0):
    i = int(t * SR); j = min(len(buf), i + len(snd))
    if i >= len(buf): return
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:j, 0] += snd[:j - i, 0] * g * l * 1.41
    buf[i:j, 1] += snd[:j - i, 1] * g * r * 1.41

# ---------- partitions ----------
def common(sc, bright):
    """basses et ostinato communs aux deux pistes (même grille)"""
    sc.program(0, 43)  # contrebasses
    sc.program(1, 42)  # violoncelles
    sc.program(2, 47)  # timbales
    for b in range(NBARS):
        name, root, pcs = chord_at(b % NBARS)
        t0 = b * BAR
        cres = 0.75 + 0.25 * ((b % 8) / 7)
        # contrebasses : noires (A) ou blanches (B)
        if not bright:
            for k in range(4):
                sc.note(0, root, t0 + k * BEAT, BEAT * 0.62, (92 if k == 0 else 74) * cres)
        else:
            for k in (0, 2):
                sc.note(0, root, t0 + k * BEAT, BEAT * 1.7, 78 * cres)
        # violoncelles : ostinato de croches, moteur de la machine
        r = root + 12
        third = 4 if name == 'A' else 3
        pat = [0, 7, 12, 7, third, 7, 12, 7 + 8] if not bright else [0, 7, 12, 15 if third == 3 else 16, 12, 7, 12, 7]
        for k, iv in enumerate(pat):
            v = (78 if k % 2 == 0 else 62) * cres * (0.8 if bright else 1)
            sc.note(1, r + iv, t0 + k * BEAT / 2, BEAT * 0.42, v)
        # timbales
        tim = root if root >= 36 else root + 12
        if not bright or b % 2 == 0:
            sc.note(2, tim, t0, BEAT * 0.9, 100 * cres if not bright else 80)
            if not bright: sc.note(2, tim - 5 if tim - 5 >= 36 else tim + 7, t0 + 2 * BEAT, BEAT * 0.9, 76 * cres)
        if b % 8 == 7:  # roulement avant chaque reprise
            for k in range(8):
                sc.note(2, tim, t0 + 3 * BEAT + k * BEAT / 8, BEAT / 8, 50 + k * 8)

def track_machine():
    sc = Score()
    common(sc, False)
    sc.program(3, 60)   # cors
    sc.program(4, 57)   # trombones
    sc.program(5, 58)   # tuba
    sc.program(6, 49)   # cordes lentes (altos)
    sc.program(7, 70)   # bassons
    for b in range(NBARS):
        name, root, pcs = chord_at(b % NBARS)
        t0 = b * BAR
        if b % 2 == 0:
            # cors : accord tenu, sourd
            if b >= 4:
                for n in voice(pcs, 50, 62)[:3]: sc.note(3, n, t0, 2 * BAR - 0.1, 58)
            # altos : nappe grave, à partir de la mesure 13
            if b >= 12:
                for n in voice(pcs, 55, 67)[:3]: sc.note(6, n, t0, 2 * BAR - 0.05, 50)
        # bassons : doublure de la basse à l'octave
        sc.note(7, root + 12, t0, BAR * 0.9, 55)
    # Dies irae (plain-chant) aux trombones et tuba, mesures 9-10 et 17-18 (accord de ré mineur)
    DI = [53, 52, 53, 50, 52, 48, 50, 50]   # fa mi fa ré mi do ré ré
    for start, oct_, vel in ((8, 0, 92), (16, 0, 100)):
        for k, n in enumerate(DI):
            d = BEAT * (1.9 if k == 7 else 0.95)
            sc.note(4, n + oct_, start * BAR + k * BEAT, d, vel)
            sc.note(5, n - 12, start * BAR + k * BEAT, d, vel - 12)
            if start == 16: sc.note(3, n + 12, start * BAR + k * BEAT, d, vel - 20)
    audio = render(sc, LOOP + TAIL, gain=-4)
    # machines : fracas sur les contretemps, coups de pilon, jets de vapeur
    for b in range(NBARS):
        t0 = b * BAR
        if b >= 2:
            place(audio, clank(), t0 + 1.5 * BEAT, 0.33, -0.5)
            place(audio, clank(f0=150 + (b % 3) * 20), t0 + 3.5 * BEAT, 0.28, 0.5)
        place(audio, thud(), t0, 0.55, 0)
        place(audio, thud(), t0 + 2 * BEAT, 0.4, 0)
        if b % 4 == 3: place(audio, steam(), t0 + 2.5 * BEAT, 0.6, rng.uniform(-.7, .7))
    return audio

def track_city():
    sc = Score()
    common(sc, True)
    sc.program(3, 60)   # cors
    sc.program(4, 56)   # trompettes
    sc.program(5, 44)   # cordes en trémolo
    sc.program(6, 46)   # harpe
    sc.program(7, 9)    # glockenspiel
    sc.program(8, 48)   # cordes (violons)
    # fanfare : un motif par accord (2 mesures) ; durées en temps
    MOTIF = {
        'Dm': [(69, 1), (74, 1.5), (72, .5), (69, 2), (65, 2)],
        'Bb': [(70, 1), (74, 1.5), (77, .5), (77, 2), (74, 2)],
        'Gm': [(67, 1), (70, 1.5), (74, .5), (79, 3), (77, 1)],
        'A':  [(76, 1), (73, 1), (69, 1), (64, 1), (69, 4)],
    }
    for b in range(NBARS):
        name, root, pcs = chord_at(b % NBARS)
        t0 = b * BAR
        bb = b % NBARS
        if b % 2 == 0:
            # trémolos aigus
            for n in voice(pcs, 74, 86)[:3]: sc.note(5, n, t0, 2 * BAR - 0.05, 52 + 6 * ((bb // 8)))
            # violons : nappe médium
            for n in voice(pcs, 62, 74)[:3]: sc.note(8, n, t0, 2 * BAR - 0.05, 56)
            # glockenspiel
            top = voice(pcs, 79, 91)[-1]
            sc.note(7, top, t0, BEAT, 52); sc.note(7, top - 12 if top - 12 >= 72 else top, t0 + 2.5 * BEAT, BEAT, 40)
            # fanfare : cors seuls au 1er tour, cors + trompettes ensuite
            t = t0
            for n, d in MOTIF[name]:
                if bb >= 8: sc.note(3, n - 12, t, d * BEAT * 0.95, 82)
                if bb >= 16: sc.note(4, n, t, d * BEAT * 0.92, 78)
                if bb < 8: sc.note(3, n - 12, t, d * BEAT * 0.95, 60)
                t += d * BEAT
        # harpe : arpèges montants en croches
        arp = voice(pcs, 50, 86)
        for k in range(8):
            sc.note(6, arp[(k * 2 + (b % 2) * 3) % len(arp)], t0 + k * BEAT / 2, BEAT * 1.5, 58 - (k % 2) * 8)
    sc.program(9, 0, 128)   # percussions : cymbale suspendue
    for b in (8, 16):
        sc.note(9, 49, b * BAR, BAR, 70)
    return render(sc, LOOP + TAIL, gain=-5)

# ---------- salle : réverbération synthétique, boucle sans couture ----------
def reverb(x, rt=2.4, wet=0.28, pre=0.02):
    n = int(rt * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-t * 6.9 / rt)[:, None]
    sos = butter(1, 5200, 'lowpass', fs=SR, output='sos')
    ir = sosfilt(sos, ir, axis=0)
    ir[:int(pre * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(0))
    y = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1)
    return x * (1 - wet) + y * wet * 1.6

def finish(x):
    x = reverb(x)
    n = int(LOOP * SR)
    y = x[:n].copy()
    y[:len(x) - n] += x[n:]           # la queue de fin retombe sur le début : boucle continue
    # couleur « vieux film » discrète : léger passe-bande
    sos = butter(1, [45, 11000], 'bandpass', fs=SR, output='sos')
    y = sosfilt(sos, y, axis=0)
    return y

if __name__ == '__main__':
    import soundfile as sf
    A = finish(track_machine()); B = finish(track_city())
    # même niveau perçu (RMS), crête commune
    ra, rb = np.sqrt((A ** 2).mean()), np.sqrt((B ** 2).mean())
    B *= ra / rb
    peak = max(np.abs(A).max(), np.abs(B).max())
    A *= 0.89 / peak; B *= 0.89 / peak
    sf.write('/tmp/music_machine.wav', A, SR); sf.write('/tmp/music_city.wav', B, SR)
    print('loop', LOOP, 's', 'rms', ra, rb)
