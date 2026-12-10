# Sol de la salle des machines : vieux béton carrelé, sombre et abîmé (texture qui se répète).
# 4 × 4 carreaux ; joints ébréchés, fissures, taches, éclats. Écrit assets/sol-beton.webp.
import numpy as np
from PIL import Image
from scipy import ndimage as nd
N, T = 1024, 256
rng = np.random.default_rng(11)
def pn(sigma, amp):
    x = nd.gaussian_filter(rng.standard_normal((N, N)), sigma, mode='wrap')
    return x / x.std() * amp
lum = 50 + pn(70, 9) + pn(18, 6) + pn(3, 3) + rng.standard_normal((N, N)) * 3
yy, xx = np.mgrid[0:N, 0:N]
tx, ty = xx // T, yy // T
# ton propre à chaque carreau, quelques-uns plus sombres
tone = rng.normal(0, 6, (4, 4)); tone[rng.random((4, 4)) < 0.25] -= 12
lum += tone[ty, tx]
# usure : plus clair au centre des carreaux (passage), bords encrassés
fx, fy = (xx % T) / T - 0.5, (yy % T) / T - 0.5
lum -= (np.maximum(abs(fx), abs(fy)) > 0.42) * 6
# taches (huile, eau), qui se répètent
stain = nd.gaussian_filter((rng.random((N, N)) < 0.00012).astype(float), 1, mode='wrap')
stain = nd.gaussian_filter(nd.grey_dilation(stain, size=(1, 1)), 40, mode='wrap')
stain = stain / stain.max()
lum *= 1 - 0.45 * np.clip(stain * 1.6 + pn(30, 0.25) * stain, 0, 1)
# joints, ébréchés
edge = np.minimum(np.minimum(xx % T, T - xx % T), np.minimum(yy % T, T - yy % T))
chips = pn(4, 1) + pn(14, 1.2)
grout = edge < 4 + np.clip(chips, 0, None) * 2.2
lum[grout] = 18 + rng.random(grout.sum()) * 8
# éclats : morceaux de carreau manquants
for _ in range(10):
    cx, cy = rng.integers(0, N, 2); r = rng.uniform(10, 34)
    d = np.hypot(((xx - cx + N // 2) % N) - N // 2, ((yy - cy + N // 2) % N) - N // 2)
    m = d < r * (1 + 0.35 * pn(5, 1))
    lum[m] = lum[m] * 0.55 + 6
# fissures : marches aléatoires, sombres avec un liseré clair
crack = np.zeros((N, N))
for _ in range(14):
    x, y = rng.uniform(0, N, 2); a = rng.uniform(0, 2 * np.pi)
    for _ in range(int(rng.uniform(80, 320))):
        a += rng.normal(0, 0.35); x = (x + np.cos(a) * 2) % N; y = (y + np.sin(a) * 2) % N
        crack[int(y), int(x)] = 1
        if rng.random() < 0.01:
            b = a + rng.choice([-1, 1]) * rng.uniform(0.6, 1.2); bx, by = x, y
            for _ in range(int(rng.uniform(15, 60))):
                b += rng.normal(0, 0.3); bx = (bx + np.cos(b) * 2) % N; by = (by + np.sin(b) * 2) % N
                crack[int(by), int(bx)] = 1
cr = nd.grey_dilation(crack, size=(2, 2))
lum = np.where(cr > 0, lum * 0.35, lum)
lum += np.roll(np.roll(cr, 1, 0), 1, 1) * (1 - cr) * 10
lum = np.clip(lum, 4, 120)
rgb = np.dstack([lum * 1.03, lum, lum * 0.94])
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save('/home/claude/site/assets/sol-beton.webp', quality=84, method=6)
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((512, 512)).save('/tmp/sol.png')
