# Route (dalle à arcades) et viaduc aérien avec son train, d'après les images fournies.
#   route.webp       : un tronçon qui se répète sans couture (nombre entier d'arcades), sombre
#   viaduc-<plan>.webp, train-<plan>.webp : tablier et train séparés (le train roule), teintés par plan
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = '/home/claude/site/assets/ville/'

def cut(path, thr=232):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(float)
    rgb, A = a[:, :, :3], a[:, :, 3]
    white = (rgb.min(2) > thr) | (A < 100)
    lab, n = nd.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(border))
    fg = nd.binary_opening(fg, iterations=1)
    al = nd.gaussian_filter(nd.binary_erosion(fg).astype(float), 0.7)
    return rgb, al

def tint(rgb, ramp, haze=0.0):
    lum = np.clip(((rgb @ [0.3, 0.59, 0.11]) / 255 - 0.08) / 0.85, 0, 1)
    r = np.array(ramp, float) / 255
    t = lum[..., None]
    col = np.where(t < 0.5, r[0] + (r[1] - r[0]) * t / 0.5, r[1] + (r[2] - r[1]) * (t - 0.5) / 0.5)
    return col * (1 - haze) + np.array([238, 196, 116]) / 255 * haze

def save(col, al, box, name, width):
    y0, y1, x0, x1 = box
    out = np.dstack([np.clip(col, 0, 1), al])[y0:y1, x0:x1]
    im = Image.fromarray((out * 255).astype(np.uint8))
    im = im.resize((width, max(1, round(im.size[1] * width / im.size[0]))), Image.LANCZOS)
    im.save(OUT + name, quality=84, method=6)
    return im.size

# --- route : période des arcades par autocorrélation ---
rgb, al = cut('/mnt/user-data/uploads/fdb75d0d-image.png')
row = (rgb[640, :, :].mean(1) * al[640]).astype(float)
row -= row.mean()
ac = np.correlate(row, row, 'full')[len(row) - 1:]
lag = int(np.argmax(ac[100:260]) + 100)
x0 = 400; n = int(2600 // lag); x1 = x0 + n * lag
col = tint(rgb, [(10, 8, 5), (40, 31, 19), (112, 88, 52)])
print('route', 'periode', lag, save(col, al, (556, 900, x0, x1), 'route.webp', 2400))

# --- viaduc : tablier (sans le train) et train ---
rgb, al = cut('/mnt/user-data/uploads/84a79987-image.png')
RAMPS = {'mid': ([(28, 21, 12), (98, 74, 40), (206, 166, 96)], 0.0), 'near': ([(10, 8, 5), (36, 28, 17), (104, 81, 47)], 0.0),
         'far': ([(120, 92, 48), (178, 142, 80), (236, 204, 138)], 0.35)}
for k, (ramp, hz) in RAMPS.items():
    col = tint(rgb, ramp, hz)
    print('viaduc', k, save(col, al, (462, 575, 33, 2468), f'viaduc-{k}.webp', 1800))
    al_t = al.copy(); al_t[458:, :] = 0                       # le train seul (au-dessus des rails)
    print('train', k, save(col, al_t, (316, 466, 150, 2390), f'train-{k}.webp', 1600))
