# Titre « Metropolis » : la typo vectorielle fournie, avec la matière du titre de l'affiche
# (gouache beige doré mate, arêtes claires) cernée de sombre. Écrit assets/titre-metropolis.webp.
from PIL import Image
import numpy as np
from scipy import ndimage as nd
import sys

v = Image.open(sys.argv[1]).convert('L')
v = v.resize((v.size[0] * 2, v.size[1] * 2), Image.LANCZOS)
a = np.array(v).astype(float)
mask = np.pad(np.clip((150 - a) / 60, 0, 1), 50)
H, W = mask.shape
rng = np.random.default_rng(5)

def noise(scale, octaves=4):
    out = np.zeros((H, W))
    for o in range(octaves):
        s = scale / (2 ** o)
        small = rng.random((int(H / s) + 3, int(W / s) + 3))
        up = np.array(Image.fromarray((small * 255).astype(np.uint8)).resize((W + int(s) * 2, H + int(s) * 2), Image.BICUBIC)).astype(float) / 255
        out += up[:H, :W] / (2 ** o)
    return out / (2 - 2 ** (1 - octaves))

# matière de l'affiche : gouache beige doré mat (teintes mesurées sur l'affiche), légères
# variations, grain du papier, arêtes claires là où la lumière accroche
n = noise(140); n2 = noise(30)
fine = rng.random((H, W))
inside = mask > 0.5
dist = nd.distance_transform_edt(inside)
lo, mid, hi, light = np.array([162, 108, 38]), np.array([198, 142, 56]), np.array([224, 172, 82]), np.array([255, 218, 134])
v = np.clip(n * 0.7 + n2 * 0.3, 0, 1)[..., None]
col = np.where(v < 0.5, lo + (mid - lo) * v / 0.5, mid + (hi - mid) * (v - 0.5) / 0.5)
col = col * (0.93 + 0.1 * fine[..., None])
gy, gx = np.gradient(nd.gaussian_filter(np.minimum(dist, 8), 1.5))
facing = np.clip((-gx * 0.8 - gy) * 1.4, 0, 1)[..., None]     # arêtes tournées vers le haut-gauche
edge = np.exp(-dist / 3.5)[..., None]
col = col + (light - col) * facing * edge * 0.85
# salissures : taches sombres, piqûres, traînées
dirt = noise(45)
spots = (rng.random((H, W)) < 0.004).astype(float)
spots = nd.gaussian_filter(nd.grey_dilation(spots, size=(3, 3)), 1.2)
streaks = nd.gaussian_filter(rng.standard_normal((H, W)), (14, 1.2))
grime = np.clip((dirt - 0.58) * 2.6, 0, 1) * 0.55 + np.clip(spots * 3, 0, 1) * 0.6 + np.clip(streaks * 2.5 - 1.2, 0, 1) * 0.25
grime = np.clip(grime, 0, 0.85)[..., None]
col = col * (1 - grime) + np.array([62, 40, 18]) * grime
col = np.clip(col * 1.05, 0, 255)
outline = nd.binary_dilation(inside, iterations=6) & ~inside
o_al = nd.gaussian_filter((outline | inside).astype(float), 1.8)
rgb = np.where(inside[..., None], col, np.array([20, 14, 8]))
alpha = np.clip(np.maximum(mask, o_al * 0.97), 0, 1)
out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
ys, xs = np.where(alpha > 0.02)
out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
im = Image.fromarray(out)
im = im.resize((1600, round(im.size[1] * 1600 / im.size[0])), Image.LANCZOS)
im.save(sys.argv[2], quality=90, method=6)
print(im.size)
