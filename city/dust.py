# Poussière des immeubles qui sortent de terre : volute de fog sombre (assets/ville/poussiere.webp)
import numpy as np
from PIL import Image
from scipy import ndimage as nd
rng = np.random.default_rng(21)
H = W = 256
yy, xx = np.mgrid[0:H, 0:W]
r = np.hypot(xx - W / 2, (yy - H / 2) * 1.15) / (W / 2)
out = np.zeros((H, W))
for k, s in enumerate([24, 10, 4]):
    x = nd.gaussian_filter(rng.standard_normal((H, W)), s); out += x / x.std() * 0.5 ** k
n = (out - out.min()) / (out.max() - out.min())
a = np.clip((n - 0.25) * 1.9, 0, 1) * np.clip(1 - r, 0, 1) ** 1.1
a = nd.gaussian_filter(a, 1.5) * 0.95
rgb = np.broadcast_to(np.array([70, 55, 36]), a.shape + (3,))
Image.fromarray(np.dstack([rgb, np.clip(a, 0, 1) * 255]).astype(np.uint8)).save('/home/claude/site/assets/ville/poussiere.webp', quality=82, method=6)
