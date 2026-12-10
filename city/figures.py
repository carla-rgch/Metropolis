# Maria et le robot (images fournies, même pose, même cadrage) : détourés avec le même cadre,
# teintés à l'ocre de la ville (aucun blanc), contre-jour chaud sur les bords, bas plus sombre.
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC = {'maria': '/mnt/user-data/uploads/e1323267-image.png', 'robot': '/mnt/user-data/uploads/381258d3-image.png'}   # Maria.png, Robot.png
OUT = '/home/claude/site/assets/'
masks, rgbs = {}, {}
for k, p in SRC.items():
    a = np.asarray(Image.open(p).convert('RGBA')).astype(float)
    rgb, A = a[:, :, :3], a[:, :, 3]
    white = (rgb.min(2) > 236) | (A < 100)
    lab, n = nd.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = nd.binary_fill_holes(~np.isin(lab, list(border)))
    fg = nd.binary_opening(fg, iterations=2)
    lab2, n2 = nd.label(fg); sizes = nd.sum(fg, lab2, range(1, n2 + 1)); fg = lab2 == (np.argmax(sizes) + 1)
    # rien n'est retiré à l'intérieur de la silhouette : les reflets blancs du métal restent
    masks[k], rgbs[k] = fg, rgb
box = np.logical_or(masks['maria'], masks['robot'])
ys, xs = np.where(box); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
print('box', x0, x1, y0, y1, 'h', y1 - y0)
ramp = np.array([(16, 11, 6), (118, 86, 42), (226, 186, 112)]) / 255
for k in SRC:
    fg = masks[k][y0:y1, x0:x1]; rgb = rgbs[k][y0:y1, x0:x1]
    al = nd.gaussian_filter(nd.binary_erosion(fg, iterations=1).astype(float), 0.9)
    lum = np.clip(((rgb @ [0.3, 0.59, 0.11]) / 255 - 0.06) / 0.9, 0, 1) ** 1.1
    t = lum[..., None]
    col = np.where(t < 0.5, ramp[0] + (ramp[1] - ramp[0]) * t / 0.5, ramp[1] + (ramp[2] - ramp[1]) * (t - 0.5) / 0.5)
    h = fg.shape[0]
    yy = (np.arange(h) / h)[:, None, None]
    col = col * (1.05 - 0.4 * np.clip((yy - 0.15) / 0.5, 0, 1))          # le bas dans l'ombre de la ville          # le bas dans l'ombre de la ville
    dist = nd.distance_transform_edt(fg)
    rim = np.exp(-dist / 7)[..., None] * (1 - np.clip((yy - 0.1) / 0.6, 0, 1)) * 0.35
    col = col + rim * np.array([1.0, 0.82, 0.5])                          # contre-jour (les rayons derrière)
    out = np.dstack([np.clip(col, 0, 0.93), al])
    im = Image.fromarray((out * 255).astype(np.uint8))
    im = im.resize((round(im.size[0] * 2200 / im.size[1]), 2200), Image.LANCZOS)
    im.save(OUT + k + '.webp', quality=86, method=6)
    print(k, im.size)
