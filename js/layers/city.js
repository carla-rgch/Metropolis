// Calque « ville », rendu dans un canvas 2D : les bâtiments fournis (assets/ville/*.webp, détourés
// et teintés selon leur profondeur par city/build.py), placés comme dans la composition de
// référence : la tour à coupole au centre, derrière et plus haute que les autres ; les plus proches
// beaucoup plus gros et plus sombres ; tous posés sur la dalle. Lumière pré-calculée
// (city/lights.py), floue comme de la fumée : rayons derrière la coupole, projecteurs qui partent
// de plusieurs toits (jamais devant), brume au sol. Les immeubles sortent de terre lourdement, par
// à-coups, dans un nuage de poussière : d'abord les plus proches, puis de plus en plus loin, la
// coupole en dernier. Parallaxe entre les plans ; dans le cadrage final, la composition est exacte.
//
// (Avant : un SVG d'une centaine d'images, re-rastérisé en entier à chaque image pendant les
// mouvements de caméra → saccades et tuiles pas encore dessinées. Le canvas redessine tout, vite.)
import { rng, seg } from '../svg.js';
import { LAYERS, ORDER, BUILDINGS } from './city-layout.js';

export const SLAB_Y = 3700;
export const CITY_FINAL = { cx: 1000, cy: 1040 };   // centre du cadrage final (la parallaxe y est nulle)
const HAZE = [238, 196, 116];
const DOME = { x: 1000, y: 250 };                    // sommet de la coupole : source des rayons

const SPOTS = [
  { band: 'far', x: -230, y: 1050, a: -14, amp: 16, ph: 0, s: 0.5 }, { band: 'far', x: 2250, y: 1090, a: 12, amp: 18, ph: 2.1, s: 0.45 },
  { band: 'far', x: -2600, y: 1270, a: -24, amp: 12, ph: 4.2, s: 0.5 }, { band: 'far', x: 4500, y: 1230, a: 22, amp: 14, ph: 1.3, s: 0.45 },
  { band: 'mid', x: 2330, y: 1200, a: 18, amp: 14, ph: 3.3, s: 0.9 }, { band: 'mid', x: -1500, y: 1250, a: -20, amp: 15, ph: 5.2, s: 0.9 },
  { band: 'near', x: -150, y: SLAB_Y, a: -10, amp: 9, ph: 0.7, s: 2.2, pool: 1 }, { band: 'near', x: 2150, y: SLAB_Y, a: 12, amp: 10, ph: 2.6, s: 2.2, pool: 1 },
  { band: 'nearest', x: -2100, y: SLAB_Y, a: -18, amp: 8, ph: 4.4, s: 3, pool: 1 }, { band: 'nearest', x: 4100, y: SLAB_Y, a: 20, amp: 8, ph: 1.9, s: 3, pool: 1 },
];
// viaducs : d'un immeuble à l'autre, train qui roule derrière les immeubles qu'ils relient
const VIADUCTS = [
  { id: 'v1', band: 'far', x0: -1500, x1: -620, y: 2000, k: 0.55, sp: -240, at: 0.6 },
  { id: 'v2', band: 'far', x0: 2620, x1: 3300, y: 1900, k: 0.55, sp: -260, at: 0.6 },
  { id: 'v3', band: 'back', x0: 60, x1: 1960, y: 1520, k: 0.7, sp: -300, at: 0.6 },
];
const TIMING = { nearest: [0.447, 0.505], near: [0.47, 0.53], mid: [0.5, 0.57], far: [0.535, 0.6], back: [0.55, 0.6] };
const AIRSHIP_SPEED = 60;   // unités du monde par seconde

/** Toutes les images de la ville (pour le préchargement). */
export function cityImages(base = 'assets/ville/') {
  const names = new Set(['rayons', 'halo', 'projecteur', 'poussiere', 'dirigeable', 'route']);
  for (const b of BUILDINGS) names.add(b.id);
  for (const v of VIADUCTS) { const t = v.band === 'back' ? 'mid' : v.band; names.add(`train-${t}`); names.add(`viaduc-${t}`); }
  return [...names].map((n) => base + n + '.webp');
}

export function buildCity(canvas, base = 'assets/ville/') {
  const g = canvas.getContext('2d');
  const rand = rng(1927);
  const cache = new Map();
  const im = (name) => {
    let i = cache.get(name);
    if (!i) { i = new Image(); i.decoding = 'async'; i.src = base + name + '.webp'; cache.set(name, i); }
    return i;
  };
  const ok = (i) => i.complete && i.naturalWidth > 0;

  const bands = ORDER.map((id) => ({ id, ...LAYERS[id], items: [], spots: [], viaducts: [] }));
  const byId = Object.fromEntries(bands.map((b) => [b.id, b]));
  for (const id of ORDER) {
    const B = byId[id];
    for (const b of BUILDINGS.filter((x) => x.layer === id)) {
      const puffs = [0, 1, 2, 3, 4, 5].map((k) => {
        const sz = b.w * (1.0 + 0.45 * rand());
        return { x: b.x + b.w * (-0.1 + 1.2 * (k + rand() * 0.5) / 6), sz, k };
      });
      const [t0, t1] = b.id === 'dome' ? [0.578, 0.636] : TIMING[id];
      const a = b.id === 'dome' ? t0 : t0 + rand() * (t1 - t0 - 0.04);
      B.items.push({ ...b, img: im(b.id), puffs, a, b: b.id === 'dome' ? t1 : a + 0.035 + rand() * 0.012, last: -1 });
    }
    for (const sp of SPOTS.filter((x) => x.band === id)) B.spots.push(sp);
    for (const v of VIADUCTS.filter((x) => x.band === id)) {
      const tint = id === 'back' ? 'mid' : id;
      B.viaducts.push({ ...v, train: im(`train-${tint}`), deck: im(`viaduc-${tint}`), L: 1600 * v.k });
    }
  }
  const IMG = { rays: im('rayons'), halo: im('halo'), spot: im('projecteur'), dust: im('poussiere'), zep: im('dirigeable'), route: im('route') };

  let W = 2, H = 2, dpr = 1;
  const api = {
    // envoie les images à la carte graphique pendant l'écran de chargement
    warm() {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.004;
      for (const i of cache.values()) if (ok(i)) g.drawImage(i, 0, 0, 2, 2);
      g.restore();
    },
    onRise: null,   // (plan, x) : un immeuble commence à sortir de terre (bruitage)
    resize(cssW, cssH, quality = 1) {
      let d = Math.min(window.devicePixelRatio || 1, 2);
      const cap = 2.4e6 * quality * quality;
      if (cssW * cssH * d * d > cap) d = Math.sqrt(cap / (cssW * cssH));
      const w = Math.max(2, Math.round(cssW * d)), h = Math.max(2, Math.round(cssH * d));
      dpr = d;
      if (w !== W || h !== H) { W = w; H = h; canvas.width = w; canvas.height = h; }
    },
    /**
     * q : progression ; time : s ; cam : { z, cx, cy } (px CSS par unité monde, centre) ;
     * sky : [sky0, sky1, sky2, sky3, t4] couleurs rgb de la palette courante ; draw : faux = logique seule
     */
    update(q, time, cam, sky, draw = true) {
      // sortie de terre (et bruitage), même quand rien n'est dessiné
      for (const B of bands) for (const it of B.items) {
        const k = seg(q, it.a, it.b);
        if (k !== it.last) {
          if (it.last <= 0 && k > 0 && it.last !== -1 && api.onRise) api.onRise(B.id, it.x + it.w / 2);
          it.last = k;
        }
      }
      if (!draw) return;
      const z = cam.z * dpr, tx = W / 2 - cam.cx * z, ty = H / 2 - cam.cy * z;
      const world = () => g.setTransform(z, 0, 0, z, tx, ty);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      // ciel (s'arrête à la dalle : en dessous, on voit encore la tête pendant le raccord)
      world();
      const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
      const sg = g.createLinearGradient(0, -2600, 0, 6400);
      sg.addColorStop(0, rgb(sky[3])); sg.addColorStop(0.3, rgb(sky[3])); sg.addColorStop(0.43, rgb(sky[2]));
      sg.addColorStop(0.6, rgb(sky[1])); sg.addColorStop(0.76, rgb(sky[0])); sg.addColorStop(1, rgb(sky[0]));
      g.fillStyle = sg;
      // seulement la partie visible
      const vx0 = -tx / z, vx1 = (W - tx) / z, vy0 = -ty / z, vy1 = (H - ty) / z;
      const skyBot = Math.min(vy1, SLAB_Y + 10);
      if (skyBot > vy0) g.fillRect(vx0, vy0, vx1 - vx0, skyBot - vy0);
      if (vy0 > SLAB_Y + 400) return;   // rien de la ville à l'écran

      // tout ce qui suit reste au-dessus de la dalle
      g.save();
      g.beginPath(); g.rect(vx0, vy0, vx1 - vx0, Math.max(0, SLAB_Y - vy0)); g.clip();
      const lr = seg(q, 0.6, 0.7), sl = seg(q, 0.6, 0.72);
      for (const B of bands) {
        const dx = (cam.cx - CITY_FINAL.cx) * (1 - B.f), dy = Math.max(0, (cam.cy - CITY_FINAL.cy) * (1 - B.f) * B.vy);
        const bt = () => g.setTransform(z, 0, 0, z, tx + dx * z, ty + dy * z);
        bt();
        if (B.id === 'back' && lr > 0) {
          g.globalAlpha = lr * 0.9;
          if (ok(IMG.rays)) g.drawImage(IMG.rays, DOME.x - 4400, DOME.y + 350 - 4950, 8800, 4950);
          g.globalAlpha = lr * 0.7;
          if (ok(IMG.halo)) g.drawImage(IMG.halo, DOME.x - 1000, DOME.y + 80 - 1000, 2000, 2000);
        }
        if (sl > 0 && ok(IMG.spot)) for (const sp of B.spots) {
          g.globalAlpha = sl * (sp.pool ? 0.55 : 0.8);
          g.translate(sp.x, sp.y); g.rotate(((sp.a + Math.sin(time * 0.18 + sp.ph) * sp.amp) * Math.PI) / 180);
          g.drawImage(IMG.spot, -520 * sp.s, -5600 * sp.s, 1040 * sp.s, 5600 * sp.s);
          bt();
          if (sp.pool && ok(IMG.halo)) {
            g.globalAlpha = sl * 0.45;
            g.drawImage(IMG.halo, sp.x - 1500 * sp.s, sp.y - 1900 * sp.s, 3000 * sp.s, 2600 * sp.s);
          }
        }
        // immeubles : rien n'apparaît sous leur pied
        g.save();
        g.beginPath(); g.rect(-9000, -9000, 20000, 9000 + B.base + 2); g.clip();
        for (const it of B.items) {
          const k = it.last;
          if (k > 0 && ok(it.img)) {
            // lourd : par à-coups (vitesse jamais nulle, mais quatre efforts)
            const e = k >= 1 ? 1 : k - Math.sin(k * Math.PI * 8) / (Math.PI * 8) * 0.85;
            g.globalAlpha = 1;
            g.drawImage(it.img, it.x, it.y + (1 - e) * it.h, it.w, it.h);
          }
          // poussière : pendant la sortie de terre et un peu après, puis se dissipe
          const env = k <= 0 ? 0 : k < 1 ? Math.min(1, k * 5) : Math.max(0, 1 - (q - it.b) * 25);
          if (env > 0 && ok(IMG.dust)) for (const pf of it.puffs) {
            const ph = (time * 0.07 + pf.k / 6) % 1;
            const sc = 0.8 + ph * 1.2, s = pf.sz * sc;
            const a = env * 0.95 * Math.sin(Math.PI * Math.min(1, ph * 1.3)) ** 0.7;
            if (a <= 0.005) continue;
            g.globalAlpha = a;
            const x = pf.x + Math.sin(time * 0.3 + pf.k) * pf.sz * 0.12, y = B.base - pf.sz * 0.1 - ph * pf.sz * 0.45;
            g.drawImage(IMG.dust, x - s / 2, y - s / 2, s, s);
          }
        }
        g.restore();
        // voies ferrées aériennes, avec leur train
        for (const v of B.viaducts) {
          const o = seg(q, v.at, v.at + 0.025);
          if (o <= 0) continue;
          g.globalAlpha = o;
          const th = 107 * v.k, dh = 84 * v.k;
          const span = v.x1 - v.x0 + v.L, x = v.x1 - (((time * -v.sp) % (span + 800)) + (span + 800)) % (span + 800);
          if (ok(v.train)) {
            g.save(); g.beginPath(); g.rect(v.x0, v.y - 400, v.x1 - v.x0, 600); g.clip();
            g.drawImage(v.train, x, v.y - th + 4 * v.k, v.L, th);
            g.restore();
          }
          if (ok(v.deck)) g.drawImage(v.deck, v.x0, v.y, v.x1 - v.x0, dh);
        }
        // brume au ras du sol, devant les plans lointains
        if (B.id === 'far' || B.id === 'back') {
          const hz = g.createLinearGradient(0, 2500, 0, SLAB_Y);
          hz.addColorStop(0, rgb(HAZE, 0)); hz.addColorStop(1, rgb(HAZE, B.id === 'far' ? 0.5 : 0.3));
          g.globalAlpha = 1; g.fillStyle = hz;
          g.fillRect(vx0 - dx - 10, 2500, vx1 - vx0 + 20, SLAB_Y - 2500);
        }
        // dirigeable, entre les tours lointaines et la coupole
        if (B.id === 'far') {
          const fly = seg(q, 0.52, 0.58) * (1 - seg(q, 0.78, 0.82));
          if (fly > 0 && ok(IMG.zep)) {
            const adx = (cam.cx - CITY_FINAL.cx) * 0.5, ady = Math.max(0, (cam.cy - CITY_FINAL.cy) * 0.5 * 0.3);
            const zx = ((time * AIRSHIP_SPEED) % 7600) - 3000;
            g.setTransform(-z, 0, 0, z, tx + (adx + zx) * z, ty + (ady + 150 + Math.sin(time * 0.2) * 20) * z);   // le nez vers la droite
            g.globalAlpha = fly;
            g.drawImage(IMG.zep, -600, -120, 1200, 239);
          }
        }
        // la lumière monte d'en bas, entre les tours proches
        if (B.id === 'mid') {
          bt();
          const gl = g.createRadialGradient(1000, 2900, 0, 1000, 2900, 2600);
          gl.addColorStop(0, 'rgba(255,227,166,.55)'); gl.addColorStop(1, 'rgba(255,227,166,0)');
          g.globalAlpha = 1; g.fillStyle = gl; g.fillRect(-2000, 300, 6000, 3400);
        }
      }
      g.restore();
      // la route qui sépare la ville de la salle des machines
      world();
      g.globalAlpha = 1;
      const RW = 2400, RH = 344 * 1.15;
      if (ok(IMG.route)) {
        const x0 = Math.floor((vx0 + 9600) / (RW - 1)) * (RW - 1) - 9600;
        for (let x = x0; x < vx1; x += RW - 1) g.drawImage(IMG.route, x, SLAB_Y - 6, RW, RH);
      }
      // lueur de la ville au-dessus de la dalle (on la devine avant qu'elle ne surgisse)
      const t4 = sky[4];
      const glow = g.createLinearGradient(0, SLAB_Y - 700, 0, SLAB_Y);
      glow.addColorStop(0, rgb(t4, 0)); glow.addColorStop(1, rgb(t4, 0.22));
      g.fillStyle = glow; g.fillRect(vx0, SLAB_Y - 700, vx1 - vx0, 700);
      g.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
  return api;
}
