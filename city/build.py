# Ville : bâtiments fournis, détourés (/tmp/bld/*.png), teintés selon leur profondeur, placés
# comme dans « Construction-Ville ». Produit assets/ville/*.webp, js/layers/city-layout.js
# et un aperçu du cadrage final (/tmp/city_preview.png).
import json, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC = '/tmp/bld/'
OUT = '/home/claude/site/assets/ville/'
rng = np.random.default_rng(3)

# rampes de teinte (ombre, milieu, lumière) par plan ; haze = mélange vers la brume ; lit = fenêtres allumées
LAYERS = {
  'far':     dict(ramp=[(120, 92, 48), (178, 142, 80), (236, 204, 138)], haze=0.42, lit=0.0, below=0.10, f=0.42, vy=0.35, base=3700, wbase=2350, res=900),
  'back':    dict(ramp=[(48, 36, 20), (140, 106, 56), (246, 212, 140)], haze=0.12, lit=0.0, below=0.22, f=0.58, vy=0.25, base=3700, wbase=3000, res=1300),
  'mid':     dict(ramp=[(28, 21, 12), (98, 74, 40), (206, 166, 96)], haze=0.0, lit=0.1, below=0.18, f=0.8, vy=0.12, base=3700, wbase=2750, res=1100),
  'near':    dict(ramp=[(10, 8, 5), (36, 28, 17), (104, 81, 47)], haze=0.0, lit=0.0, below=0.0, f=1.25, vy=0.0, base=3700, res=1400),
  'nearest': dict(ramp=[(6, 5, 3), (22, 18, 11), (72, 56, 33)], haze=0.0, lit=0.0, below=0.0, f=1.6, vy=0.0, base=3700, res=1400),
}
HAZE = (238, 196, 116)
# placements dans le cadrage final : (id, image, plan, centre x, sommet y, retourné)
# la ville couvre toute la largeur, même dans les cadrages les plus larges (x de -3200 à 5200)
P = [
  ('far9', 'troisq', 'far', -2600, 1230, 0), ('far1', 'gris', 'far', -1700, 1070, 0), ('far2', 'troisq', 'far', -720, 1130, 1),
  ('far3', 'epure', 'far', -230, 1010, 0), ('far4', 'troisq', 'far', 330, 1270, 0), ('far5', 'epure', 'far', 1720, 1230, 1),
  ('far6', 'gris', 'far', 2250, 1050, 1), ('far7', 'troisq', 'far', 2780, 1150, 1), ('far8', 'epure', 'far', 3700, 1110, 0),
  ('far10', 'gris', 'far', 4500, 1190, 1), ('far11', 'epure', 'far', -3400, 1150, 1), ('far12', 'troisq', 'far', 5300, 1130, 0),
  ('dome', 'dome', 'back', 1000, 400, 0),
  ('back1', 'charbon', 'back', -2300, 1250, 0), ('back2', 'charbon', 'back', 4300, 1250, 1),
  ('mid1', 'deco', 'mid', -380, 1000, 0), ('mid2', 'epure', 'mid', 420, 1130, 0), ('mid3', 'troisq', 'mid', 1610, 1060, 1),
  ('mid4', 'charbon', 'mid', 2330, 1150, 0), ('mid5', 'etagee', 'mid', 1000, 1700, 0), ('mid6', 'gris', 'mid', 3300, 1050, 0),
  ('mid7', 'charbon', 'mid', -1500, 1200, 1), ('mid8', 'deco', 'mid', 4300, 1050, 1), ('mid9', 'troisq', 'mid', -2900, 1050, 0),
  ('mid10', 'epure', 'mid', 5100, 900, 1),
  ('near1', 'fusain', 'near', -850, 720, 0), ('near2', 'deco', 'near', 2950, 760, 1),
  ('near3', 'deco', 'near', -2700, 800, 0), ('near4', 'fusain', 'near', 4700, 760, 1),
  ('nst1', 'beton', 'nearest', -1250, 1150, 0), ('nst2', 'beton', 'nearest', 3250, 1250, 1),
  ('nst3', 'bloc', 'nearest', -3300, 2300, 0), ('nst4', 'bloc', 'nearest', 5300, 2350, 1),
]
ORDER = ['far', 'back', 'mid', 'near', 'nearest']

def tint(im, L, flip):
    a = np.asarray(im).astype(float) / 255
    rgb, al = a[:, :, :3], a[:, :, 3]
    lum = rgb @ [0.3, 0.59, 0.11]
    lum = np.clip((lum - 0.12) / 0.8, 0, 1)
    r = np.array(L['ramp'], float) / 255
    t = lum[..., None]
    col = np.where(t < 0.5, r[0] + (r[1] - r[0]) * (t / 0.5), r[1] + (r[2] - r[1]) * ((t - 0.5) / 0.5))
    h = lum.shape[0]
    # lumière qui monte d'en bas (la ville éclaire ses façades)
    yy = (np.arange(h) / h)[:, None, None]
    col = col * (1 + L['below'] * (yy - 0.45) * 2)
    # fenêtres allumées : creux sombres, une partie s'allume
    if L['lit'] > 0:
        dark = lum < 0.2
        lab, n = nd.label(dark)
        if n:
            on = rng.random(n + 1) < L['lit']; on[0] = False
            sizes = nd.sum(dark, lab, range(n + 1))
            on &= (sizes > 6) & (sizes < 0.002 * dark.size)
            m = on[lab]
            glow = np.array([1.0, 0.8, 0.45]) * (0.75 + 0.25 * rng.random((n + 1, 1)))[lab]
            col = np.where(m[..., None], glow, col)
    col = col * (1 - L['haze']) + np.array(HAZE) / 255 * L['haze']
    out = np.dstack([np.clip(col, 0, 1), al])
    img = Image.fromarray((out * 255).astype(np.uint8))
    return img.transpose(Image.FLIP_LEFT_RIGHT) if flip else img

def build(write=True):
    items = []
    for pid, src, layer, cx, top, flip in P:
        L = LAYERS[layer]
        im = Image.open(SRC + src + '.png').convert('RGBA')
        hw = L['base'] - top
        wb = L['base'] if pid == 'dome' else L.get('wbase', L['base'])
        ww = (wb - top) * im.size[0] / im.size[1]   # plans étirés jusqu'à la dalle : largeur d'origine
        res = min(L['res'], im.size[1])
        im = im.resize((max(2, round(im.size[0] * res / im.size[1])), res), Image.LANCZOS)
        t = tint(im, L, flip)
        if write: t.save(OUT + pid + '.webp', quality=82, method=6)
        items.append(dict(id=pid, layer=layer, x=round(cx - ww / 2), y=top, w=round(ww), h=hw, img=t))
    return items

def preview(items, path='/tmp/city_preview.png'):
    X0, Y0, WW, HH = -1045, -100, 4090, 2300
    S = 1280 / WW
    c = Image.new('RGB', (1280, 720))
    sky = np.zeros((720, 1280, 3))
    yy = np.linspace(0, 1, 720)[:, None]
    top, bot = np.array([150, 112, 55]), np.array([246, 205, 125])
    sky[:] = (top + (bot - top) * yy ** 0.8)[:, None, :] if False else (top + (bot - top) * yy ** 0.8)[:, None, :].repeat(1280, 1)
    c = Image.fromarray(sky.astype(np.uint8)).convert('RGBA')
    for lay in ORDER:
        for it in items:
            if it['layer'] != lay: continue
            w, h = max(1, round(it['w'] * S)), max(1, round(it['h'] * S))
            im = it['img'].resize((w, h), Image.LANCZOS)
            c.alpha_composite(im, (round((it['x'] - X0) * S), round((it['y'] - Y0) * S))) if (it['x'] - X0) * S > -w else None
        # brume au pied du plan
        b = LAYERS[lay]['base']
        if lay in ('far', 'back', 'mid'):
            g = np.zeros((720, 1280, 4)); y1 = (b - Y0) * S; y0 = y1 - 600 * S
            ys = np.arange(720)[:, None]
            k = np.clip((ys - y0) / max(1, (y1 - y0)), 0, 1) ** 1.4
            g[..., :3] = HAZE; g[..., 3] = (k * 235)[:, :]
            c.alpha_composite(Image.fromarray(g.astype(np.uint8)))
    c.convert('RGB').save(path)

if __name__ == '__main__':
    import os; os.makedirs(OUT, exist_ok=True)
    items = build(write='--write' in sys.argv)
    preview(items)
    if '--write' in sys.argv:
        js = [{k: v for k, v in it.items() if k != 'img'} for it in items]
        meta = {k: dict(f=v['f'], vy=v['vy'], base=v['base']) for k, v in LAYERS.items()}
        open('/home/claude/site/js/layers/city-layout.js', 'w').write(
            '// Généré par city/build.py : placement des bâtiments dans le cadrage final (unités du monde SVG).\n'
            'export const LAYERS = ' + json.dumps(meta) + ';\n'
            'export const ORDER = ' + json.dumps(ORDER) + ';\n'
            'export const BUILDINGS = ' + json.dumps(js, indent=0).replace('\n', '') + ';\n')
