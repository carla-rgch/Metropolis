# Rai de lumière de la salle des machines (volumétrique, volutes de poussière) : source en haut.
import numpy as np
from PIL import Image
from scipy import ndimage as nd
rng = np.random.default_rng(8)
H, W = 1200, 300
yy, xx = np.mgrid[0:H, 0:W]
t = yy / H
half = 10 + t * (W / 2 - 18)
cone = np.exp(-((xx - W / 2) / half) ** 2 * 1.8)
def fbm(sig):
    out = np.zeros((H, W))
    for k, s in enumerate(sig):
        x = nd.gaussian_filter(rng.standard_normal((H, W)), s); out += x / x.std() * 0.5 ** k
    return (out - out.min()) / (out.max() - out.min())
smoke = fbm([40, 14, 5])
streak = nd.gaussian_filter(rng.standard_normal((1, W)).repeat(H, 0), (0, 3))
streak = (streak - streak.min()) / (streak.max() - streak.min())
a = cone * (0.35 + 0.9 * smoke) * (0.7 + 0.5 * streak) * np.clip(t * 8, 0, 1) * (1 - t) ** 0.9
a = nd.gaussian_filter(a, 2)
a = a / a.max() * 0.8
rgb = np.broadcast_to(np.array([255, 246, 228]), a.shape + (3,))
Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8)).save('/home/claude/site/assets/rai.webp', quality=80, method=6)
