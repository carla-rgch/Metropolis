# Rouages : couronnes dentées refaites avec un même profil de dent pour les quatre roues
# fournies (même module dans le monde : toutes les roues s'engrènent proprement). Le corps
# (rayons, moyeu, jante) reste l'image fournie ; les dents sont texturées avec la jante.
# Écrit assets/rouages/g*.webp et affiche les mesures à reporter dans js/machine/parts.js (GEARS).
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC = 'rouages-origine/'      # images d'origine (fournies, 800 px) ; lancer depuis city/
OUT = '/home/claude/site/assets/rouages/'
SPEC = {   # dents (on en ajoute à la petite roue : 12 dents pointues → 16 dents normales), pied d'origine
  'g1': (59, 0.885), 'g2': (48, 0.9062), 'g3': (39, 0.8875), 'g4': (16, 0.7538),
}
N = 800; H = N / 2; SS = 4
for k, (T, root0) in SPEC.items():
    a = np.asarray(Image.open(SRC + k + '.webp').convert('RGBA')).astype(np.float32)
    Rp = 0.99 * H / (1 + 2 / T); m = 2 * Rp / T          # rayon primitif, module (px)
    rt, rr = Rp + m, Rp - 1.25 * m                        # tête, pied
    cp = 2 * np.pi * Rp / T                               # pas circulaire
    # couverture des dents (sur-échantillonnée)
    n = N * SS
    yy, xx = (np.mgrid[0:n, 0:n] + 0.5) / SS - H
    r = np.hypot(xx, yy); th = np.arctan2(yy, xx)
    step = 2 * np.pi / T
    phi = (th + step / 2) % step - step / 2               # angle à la dent la plus proche
    half = np.interp(r, [rr, rt], [0.6 * cp / 2, 0.28 * cp / 2])     # flancs droits
    tooth = (r <= rt) & (np.abs(phi) * r <= half)
    rkeep = min(root0 * H, rr) - 1.5
    ring = (r >= rkeep) & ((r <= rr) | tooth)
    cov = ring.reshape(N, SS, N, SS).mean((1, 3))
    # texture : la jante d'origine, prolongée radialement
    y1, x1 = np.mgrid[0:N, 0:N] + 0.5 - H
    R1 = np.hypot(x1, y1); TH = np.arctan2(y1, x1)
    r0 = root0 * H - 8                                    # texture repliée dans une bande de la jante
    rs = np.where(R1 < r0, R1, r0 - np.abs(((R1 - r0) % 56) - 28) - 2)
    sx, sy = H + rs * np.cos(TH) - 0.5, H + rs * np.sin(TH) - 0.5
    tex = np.dstack([nd.map_coordinates(a[:, :, c], [sy, sx], order=1) for c in range(3)])
    # arêtes des dents un peu plus sombres (comme les dents peintes)
    edge = nd.gaussian_filter(cov, 1.6)
    shade = 1 - 0.35 * np.clip((1 - edge) * 2.2, 0, 1) * (cov > 0.5)
    inner = R1 < rkeep
    rgb = np.where(inner[..., None], a[:, :, :3], tex * shade[..., None])
    al = np.where(inner, a[:, :, 3], 0) / 255
    al = np.maximum(al, cov)
    # raccord doux entre le corps d'origine et la nouvelle couronne
    w = np.clip((R1 - (rkeep - 3)) / 3, 0, 1)[..., None]
    body = a[:, :, :3]
    rgb = np.where((R1 < rkeep + 1)[..., None] & (a[:, :, 3:] > 128), body * (1 - w) + rgb * w, rgb)
    out = np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8)
    Image.fromarray(out).save(OUT + k + '.webp', quality=88, method=6)
    print(f"  {k}: {{ T: {T}, p: 0, pitch: {Rp / H:.4f}, tip: {rt / H:.4f}, root: {rr / H:.4f} }}")
