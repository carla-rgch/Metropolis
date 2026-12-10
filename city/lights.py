# Lumières de la ville, pré-calculées (rendu « volumétrique » : flou et volutes de fumée) :
#   rayons.webp    : faisceau de rayons qui partent d'un point (derrière la coupole)
#   projecteur.webp: un projecteur (cône qui s'élargit vers le haut)
#   halo.webp      : halo doux
#   dirigeable.webp: le dirigeable fourni, détouré et teinté
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = '/home/claude/site/assets/ville/'
rng = np.random.default_rng(4)
COL = np.array([255, 232, 178])

def fbm(h, w, sigmas, wrap=False):
    out = np.zeros((h, w))
    for k, s in enumerate(sigmas):
        x = nd.gaussian_filter(rng.standard_normal((h, w)), s, mode='wrap' if wrap else 'reflect')
        out += x / (x.std() + 1e-9) * 0.5 ** k
    return (out - out.min()) / (out.max() - out.min())

def save(alpha, name, col=COL):
    a = np.clip(alpha, 0, 1)
    rgb = np.broadcast_to(col, a.shape + (3,))
    Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8)).save(OUT + name, quality=80, method=6)

import sys
ONLY_DUST = 'dust' in sys.argv
if ONLY_DUST:
    pass
# --- rayons : source en bas au centre, vers le haut, en éventail ---
H, W = 900, 1600
yy, xx = np.mgrid[0:H, 0:W]
sx, sy = W / 2, H
ang = np.arctan2(sy - yy, xx - sx)                     # 0 .. pi
r = np.hypot(xx - sx, yy - sy) / H
rays = np.zeros((H, W))
for k in range(22):
    a0 = rng.uniform(0.12, np.pi - 0.12); wdt = rng.uniform(0.012, 0.05); amp = rng.uniform(0.4, 1)
    rays += amp * np.exp(-((ang - a0) / wdt) ** 2)
rays = nd.gaussian_filter(rays, 6)
smoke = fbm(H, W, [60, 25, 9])
alpha = rays * (0.55 + 0.75 * smoke) * np.exp(-r * 1.25) * np.clip(r * 6, 0, 1)
alpha += np.exp(-(r / 0.16) ** 2) * 0.9                # cœur lumineux
alpha = nd.gaussian_filter(alpha, 3)
save(alpha / alpha.max() * 0.85, 'rayons.webp')

# --- projecteur : cône vertical, source en bas ---
H, W = 1400, 360
yy, xx = np.mgrid[0:H, 0:W]
t = 1 - yy / H                                         # 0 en bas, 1 en haut
half = 6 + t * (W / 2 - 20)
cone = np.exp(-((xx - W / 2) / half) ** 2 * 2.2)
smoke = fbm(H, W, [30, 12, 5])
alpha = cone * (0.5 + 0.8 * smoke) * (1 - t) ** 0.8 * (0.35 + 0.65 * np.exp(-t * 2.2))
alpha = nd.gaussian_filter(alpha, 2.5)
save(alpha / alpha.max() * 0.75, 'projecteur.webp')

# --- halo ---
H = W = 400
yy, xx = np.mgrid[0:H, 0:W]
r = np.hypot(xx - W / 2, yy - H / 2) / (W / 2)
save(np.exp(-(r / 0.45) ** 2) * 0.9, 'halo.webp')

# --- dirigeable ---
im = Image.open('/mnt/user-data/uploads/03dc062d-image.png').convert('RGBA')
a = np.asarray(im).astype(float)
rgb, A = a[:, :, :3], a[:, :, 3]
white = (rgb.min(2) > 232) | (A < 100)
lab, n = nd.label(white)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
fg = ~np.isin(lab, list(border))
fg = nd.binary_opening(fg, iterations=1)
lab2, n2 = nd.label(fg); sizes = nd.sum(fg, lab2, range(1, n2 + 1))
keep = np.isin(lab2, [i + 1 for i, s_ in enumerate(sizes) if s_ > 200])
al = nd.gaussian_filter(nd.binary_erosion(keep).astype(float), 0.8)
lum = np.clip(((rgb @ [0.3, 0.59, 0.11]) / 255 - 0.1) / 0.8, 0, 1)
ramp = np.array([(46, 34, 18), (120, 92, 50), (222, 186, 120)]) / 255
t = lum[..., None]
col = np.where(t < 0.5, ramp[0] + (ramp[1] - ramp[0]) * t / 0.5, ramp[1] + (ramp[2] - ramp[1]) * (t - 0.5) / 0.5)
col = col * 0.82 + np.array([238, 196, 116]) / 255 * 0.18       # un peu de brume
ys, xs = np.where(al > 0.02)
out = np.dstack([col, al])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
img = img.resize((1400, round(img.size[1] * 1400 / img.size[0])), Image.LANCZOS)
img.save(OUT + 'dirigeable.webp', quality=84, method=6)
print('dirigeable', img.size)

# --- poussière : volute de fumée ocre (immeubles qui sortent de terre) ---
H = W = 256
yy, xx = np.mgrid[0:H, 0:W]
r = np.hypot(xx - W / 2, yy - H / 2) / (W / 2)
n = fbm(H, W, [22, 9, 4])
a = np.clip((n - 0.3) * 1.8, 0, 1) * np.clip(1 - r, 0, 1) ** 1.3
save(nd.gaussian_filter(a, 1.5) * 0.9, 'poussiere.webp', np.array([214, 180, 122]))
