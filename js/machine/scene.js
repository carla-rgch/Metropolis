// Partie 1 du storyboard, rendue en canvas, en un seul plan continu (dézoom, sans coupe) :
//  1. noir ; dès qu'on fait défiler, la phrase s'écrit à la plume (lettrage d'après le titre de
//     l'affiche), seule sur le noir ; elle s'efface avant que la machinerie ne s'éclaire.
//  1b. pause sur la machinerie en gros plan : les rouages se mettent en marche, puis on recule.
//  2. machinerie en plans de profondeur (js/machine/layout.js) : la caméra recule et traverse des
//     roues, pistons, tuyaux et vannes de tailles très différentes (parallaxe). Proches = sombres,
//     lointains = plus clairs ; roues géantes du fond à peine perceptibles. Les vannes fument.
//  3. la caméra recule à travers la tête-machine (plan devant toute la machinerie) : sa gueule se
//     referme sur les rouages, qui ne bougent pas ; l'ombre les gagne.
//  4. la caméra descend l'escalier de la tête, puis recule lentement entre les rangées de mains :
//     les plus proches dans la pénombre, les plus lointaines floues.
//  5. elle remonte au-dessus de la tête (on voit encore les yeux), marque une pause pour le texte
//     des figurants, et la dalle de la ville descend dans le cadre (raccord avec les calques SVG).
import { Engine, loadImages, clamp, lerp, ease, seg, hash, rng } from './engine.js';
import { monotone } from '../svg.js';
import { drawGear, drawPiston, drawPipe, drawValve, drawBackWall, drawTank, HANDS, WHEEL } from './parts.js';
import { LAYERS, HERO, DM } from './layout.js';
import { layout as letterLayout, draw as drawLetters } from '../lettering.js';

// ---- Intertitre : seul sur le noir, en surimpression ----
const LINES = ['Échec critique et commercial,', 'c’est pourtant le film', 'le plus cher de son époque'];
const LETTERS = letterLayout(LINES, { leading: 1.62 });
const HERO_C = { x: HERO.x, y: HERO.y };
const HOLE_ANG = -Math.PI / 2;               // l'ajour du haut (image non tournée)

// ---- Tête-machine : plan devant toute la machinerie ; la caméra le traverse en reculant ----
const DH = 1.55;
const HK = 13.685;                           // unités monde par pixel de l'image (1800 × 1400)
const GC = { x: -60, y: 0 };                 // point du monde au centre de la gueule
const HEAD = { w: 1800 * HK, h: 1400 * HK, x: GC.x - 900 * HK, y: GC.y - 560 * HK };
const himg = (ix, iy) => ({ x: HEAD.x + ix * HK, y: HEAD.y + iy * HK });
const FLOOR = HEAD.y + 1396 * HK;
const STAIRS = himg(903, 1396);
// ouverture de la gueule (transparente au-dessus de l'escalier, qui s'y perd en fondu)
const MOUTH = { x0: himg(725, 0).x, x1: himg(1076, 0).x, y0: himg(0, 414).y, y1: himg(0, 842).y };
const MOUTH_C = himg(900, 600);
const MOUTH_R = 175 * HK;
const Z = FLOOR / 1266;                      // la salle (mur, cuves) à l'échelle de la tête
const DB = DH + 3;                           // mur du fond

// ---- Rangées de mains, sur le sol, de part et d'autre de l'allée qui mène à l'escalier ----
// Elles forment une allée en perspective : les plus lointaines juste à côté des pattes de la
// créature, les plus proches en très gros plan, au bord du cadre. Position latérale réglée en
// fraction de la demi-largeur de l'écran dans le plan final (caméra à C_END, 16:9).
const HA = 7600;                             // hauteur de l'image des bras + levier (unités monde)
const C_END = 3 - 1 / 0.031;                 // caméra quand on voit toute la créature (KEYS u 0.8 → 0.86)
// 5 rangées de chaque côté, à intervalles réguliers ; sur le sol, chaque côté suit une ligne
// droite (décalage latéral linéaire en profondeur) : à l'écran, les mains sont bien alignées.
const ROWS = [1.0, -3.25, -7.5, -11.75, -16];
const OFF_FAR = 0.57 * 960 * (1.0 - C_END), OFF_NEAR = 0.75 * 960 * (-16 - C_END);
const ARMS = [];
ROWS.forEach((d, i) => {
  const off = lerp(OFF_FAR, OFF_NEAR, (1.0 - d) / 17);
  for (const side of [-1, 1]) ARMS.push({ d, x: STAIRS.x + side * off, side, ph: i * 0.12 });
});
// Dalle de la ville (au-dessus de la tête) : sa position à l'écran guide les calques SVG.
const SLAB = -20500;
const LOW_LAYERS = new Set(['K2', 'K1', 'F1', 'F2']);
const ROOM_GEARS = 0.5, ROOM_DARK = 0.7, ROOM_LIGHT = 0.06;   // fond de la salle : sombre, rouages géants à peine visibles

// ---- Rythme : u (avancement du récit dans la partie 1) → v (« temps » de la mise en scène) ----
// Toutes les étapes ci-dessous sont exprimées en v ; WARP fixe combien de défilement (en vh)
// chaque étape consomme, pour régler les pauses sans tout recaler.
const WARP_VH = [
  [0.1, 250],    // ouverture (titre, 1927, Fritz Lang), puis l'intertitre sur le noir (le temps de le lire)
  [0.3, 300],    // la machinerie s'éclaire dans l'ajour du rouage héros ; on en sort et on recule
  [0.36, 150],   // PAUSE : les rouages se mettent en marche
  [0.54, 300],   // dézoom à travers les plans, jusqu'à la gueule
  [0.58, 120],   // la gueule se referme, noir : on sort de la bouche
  [0.8, 420],    // l'escalier (plan large), puis on recule entre les mains
  [0.86, 160],   // PAUSE : toute la créature
  [0.92, 60],    // remontée au-dessus de la tête
  [0.98, 230],   // PAUSE : « 1 000 figurants… »
  [1.0, 40],     // la dalle de la ville descend
];
export const PART1_VH = WARP_VH.reduce((a, [, h]) => a + h, 0);
const WARP = (() => {
  const out = [[0, 0]]; let acc = 0;
  for (const [v, h] of WARP_VH) { acc += h; out.push([acc / PART1_VH, v]); }
  return out;
})();
export function warp(u) {
  u = clamp(u);
  for (let i = 1; i < WARP.length; i++) {
    const [u1, v1] = WARP[i], [u0, v0] = WARP[i - 1];
    if (u <= u1) return v0 + (v1 - v0) * (u - u0) / (u1 - u0);
  }
  return 1;
}
export function unwarp(v) {
  v = clamp(v);
  for (let i = 1; i < WARP.length; i++) {
    const [u1, v1] = WARP[i], [u0, v0] = WARP[i - 1];
    if (v <= v1) return u0 + (u1 - u0) * (v - v0) / (v1 - v0);
  }
  return 1;
}

// ---- Caméra : s = échelle du plan principal ; oy = décentrement vertical (fraction de H) ----
// hole : la caméra est dans l'ajour (le trou entre deux bras) du rouage héros et le suit.
// Interpolation monotone (js/svg.js) : mouvement continu, sans arrêt aux clés ; seules les
// clés quasi égales font une pause.
const KEYS = [
  { u: 0.0, s: 26, hole: 1, oy: 0 },
  { u: 0.11, s: 22, hole: 1, oy: 0 },
  // on recule à travers l'ajour : ses bords entrent dans le cadre, puis tout le rouage…
  { u: 0.17, s: 5.2, hole: 1, oy: 0 },
  { u: 0.22, s: 1.5, x: HERO_C.x + 30, y: HERO_C.y + 40, oy: 0 },
  // … jusqu'au plan large des engrenages, où l'on s'arrête : les rouages se mettent en marche
  { u: 0.3, s: 0.64, x: HERO_C.x - 50, y: HERO_C.y + 100, oy: 0 },
  { u: 0.36, s: 0.615, x: HERO_C.x - 45, y: HERO_C.y + 96, oy: 0 },
  // dézoom à travers les plans, puis la gueule se referme
  { u: 0.45, s: 0.47, x: -60, y: 120, oy: 0 },
  { u: 0.54, s: 0.36, x: GC.x, y: 150, oy: 0 },
  // on sort de la gueule : on est au-dessus de l'escalier, qui arrive par le bas pendant qu'on
  // le descend en reculant
  { u: 0.585, s: 0.2, x: GC.x, y: -900, oy: 0 },
  { u: 0.66, s: 0.1, x: STAIRS.x, y: 3600, oy: 0.03 },
  { u: 0.73, s: 0.058, x: STAIRS.x, y: 4500, oy: 0.06 },
  // toute la créature, vue d'un peu plus haut (le sol s'étend devant elle) : pause
  { u: 0.8, s: 0.032, x: GC.x, y: 4450, oy: 0.07 },
  { u: 0.86, s: 0.031, x: GC.x, y: 4540, oy: 0.069 },
  // remontée au-dessus de la tête : pause pour lire le texte des figurants
  { u: 0.92, s: 0.044, x: GC.x, y: -11700, oy: 0 },
  { u: 0.98, s: 0.0435, x: GC.x, y: -12500, oy: 0 },
  { u: 1.0, s: 0.043, x: GC.x, y: -19500, oy: 0 },
];
const KU = KEYS.map((k) => k.u), KLS = KEYS.map((k) => Math.log(k.s)), KOY = KEYS.map((k) => k.oy);

export async function createMachine(canvas, base = 'assets/') {
  const img = await loadImages({
    g1: base + 'rouages/g1.webp', g2: base + 'rouages/g2.webp', g3: base + 'rouages/g3.webp', g4: base + 'rouages/g4.webp',
    hands: base + 'hands.webp', head: base + 'tete-machine.webp', plate: base + 'fond-machine.webp', wheel: base + 'hands-wheel.webp',
    floor: base + 'sol-beton.webp', rai: base + 'rai.webp', pupil: base + 'pupille.webp', headShadow: base + 'tete-ombre.webp', headHalo: base + 'tete-halo.webp',
  });
  let E = new Engine(canvas, img);
  // la salle (mur, rouages géants, cuves, sol, fumée) est rendue en plus basse définition puis
  // agrandie : elle est sombre et lointaine, et c'est elle qui coûtait le plus pendant le recul
  const ER = new Engine(document.createElement('canvas'), img), ROOM_F = 0.6;
  // tête : l'éclairage est cuit dans l'image ; version réduite pour le flou de près
  const headLo = (() => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 700;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img.head, 0, 0, 900, 700);
    return c;
  })();
  // pupilles assombries comme le reste de la tête
  const pupilDark = (() => {
    const im = img.pupil, c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(0, 0, c.width, c.height);
    return c;
  })();
  // ce qui est transparent dans la gueule (le noir du tunnel) : on y efface la salle
  const MM = { x0: 700, y0: 370, x1: 1100, y1: 880 };          // en px de l'image de référence 1800 × 1400
  const mouthMask = (() => {
    const k = (img.head.naturalWidth || img.head.width) / 1800;
    const sx = Math.round(MM.x0 * k), sy = Math.round(MM.y0 * k), w = Math.round((MM.x1 - MM.x0) * k), h = Math.round((MM.y1 - MM.y0) * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(img.head, sx, sy, w, h, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h);
    for (let i = 3; i < d.data.length; i += 4) { d.data[i] = 255 - d.data[i]; d.data[i - 1] = d.data[i - 2] = d.data[i - 3] = 0; }
    g.putImageData(d, 0, 0);
    return c;
  })();

  // --- mains : bras + levier, demi-roue ancrée dans le sol ; silhouettes noires pour la pénombre ---
  const silOf = (im) => {
    const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#050505'; g.fillRect(0, 0, c.width, c.height);
    return c;
  };
  const armSil = silOf(img.hands), wheelSil = silOf(img.wheel);
  // volutes de fumée : bruit fractal dans un disque flou (4 variantes)
  const puffs = [0, 1, 2, 3].map((k) => {
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), im = g.createImageData(N, N);
    const R = rng(91 + k * 17);
    const grids = [4, 8, 16, 32].map((n) => Array.from({ length: (n + 1) * (n + 1) }, () => R()));
    const val = (x, y) => {
      let v = 0, a = 0.5;
      [4, 8, 16, 32].forEach((n, o) => {
        const gx = x * n, gy = y * n, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
        const G = grids[o], at = (i, j) => G[Math.min(n, j) * (n + 1) + Math.min(n, i)];
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        v += a * lerp(lerp(at(ix, iy), at(ix + 1, iy), sx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), sx), sy);
        a *= 0.5;
      });
      return v / 0.9375;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x / N - 0.5, dy = y / N - 0.5, r = Math.hypot(dx, dy) * 2;
      const fall = Math.max(0, 1 - r) ** 1.6;
      const n = val(x / N, y / N);
      const a = Math.max(0, Math.min(1, (n - 0.38) * 2.4)) * fall;
      const i = (y * N + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 225; im.data[i + 3] = a * 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  });
  // pénombre sur les bouts coupés des bras (côté extérieur de l'image) : ombre en dégradé
  const armEnds = (() => {
    const c = document.createElement('canvas'); c.width = armSil.width; c.height = armSil.height;
    const g = c.getContext('2d'); g.drawImage(armSil, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, 0, c.width * 0.5, 0);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.3, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    return c;
  })();

  const drift = (t) => ({
    x: Math.sin(t * 0.31) * 6 + Math.sin(t * 0.83 + 1) * 2.5,
    y: Math.sin(t * 0.27 + 2) * 5 + Math.sin(t * 0.71) * 2,
    r: Math.sin(t * 0.19 + 0.5) * 0.0035,
  });

  // regard de la tête-machine : les pupilles suivent le pointeur (ou errent doucement)
  const EYES = [{ c: [693, 192], ball: [697, 189, 44, 31] }, { c: [1113, 191], ball: [1112, 188, 44, 31] }];
  let pointer = null, look = { x: 0, y: 0 }, lookT = 0;
  // centre de l'ajour du rouage héros (il tourne avec la roue)
  let heroAng = 0;
  const holeC = () => {
    const r = HERO.S * 0.49, a = heroAng + HOLE_ANG;
    return { x: HERO.x + Math.cos(a) * r, y: HERO.y + Math.sin(a) * r };
  };
    function camera(u, t) {
    const s = Math.exp(monotone(KU, KLS, u));
    const hc = holeC();
    const xs = KEYS.map((k) => (k.hole ? hc.x : k.x)), ys = KEYS.map((k) => (k.hole ? hc.y : k.y));
    const dr = drift(t), damp = clamp(1 - s / 4) * (1 - seg(u, 0.5, 0.6) * 0.8);
    E.cam.c = DM - 1 / s;
    E.cam.x = monotone(KU, xs, u) + dr.x * damp;
    E.cam.y = monotone(KU, ys, u) + dr.y * damp;
    E.cam.oy = monotone(KU, KOY, u) * E.H;
    E.cam.roll = dr.r * damp + seg(u, 0.1, 0.17) * (1 - seg(u, 0.2, 0.3)) * 0.045;
    return s;
  }

  const lightFrom = (lx, ly) => {
    const dx = lx - E.W / 2, dy = ly - E.H / 2, n = Math.hypot(dx, dy) || 1;
    return { ux: dx / n, uy: dy / n, lx, ly };
  };

  // Rais de lumière volumétriques (texture assets/rai.webp, chargés de poussière). Ils font partie
  // de la composition : placés dans le monde, juste devant le plan principal (derrière les
  // avant-plans), ils reculent avec la machinerie, à la même échelle, sans changer.
  const SHAFTS = [[-0.3, 1500, 0.55], [0, 2100, 1], [0.27, 1300, 0.5]];
  const SHAFT_SRC = { x: HERO_C.x - 2600, y: HERO_C.y - 3400 }, SHAFT_L = 9500, SHAFT_A = Math.atan2(3400, 2900);
  function beams(dst, t, power, clipRect) {
    if (power <= 0.01) return;
    dst.save();
    if (clipRect) { dst.setTransform(1, 0, 0, 1, 0, 0); dst.beginPath(); dst.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h); dst.clip(); }
    const s = E.project(dst, DM - 0.05);
    dst.globalCompositeOperation = 'screen';
    SHAFTS.forEach(([o, w, k], i) => {
      const a = SHAFT_A + o * 0.55;
      dst.save();
      dst.translate(SHAFT_SRC.x, SHAFT_SRC.y); dst.rotate(a - Math.PI / 2);
      dst.globalAlpha = Math.min(1, power * k * 0.75);
      dst.drawImage(img.rai, -w / 2, 0, w, SHAFT_L);
      // poussières qui scintillent dans le rai
      for (let n = 0; n < 18; n++) {
        const along = ((hash(n * 7 + i * 131) + t * 0.004 * (0.5 + hash(n))) % 0.8) + 0.12;
        const side = (hash(n * 13 + i) - 0.5) * w * 0.5 * along;
        const sz = (6 + hash(n * 3 + i) * 10) / Math.max(0.2, s / E.K);
        dst.globalAlpha = power * k * 0.6 * (0.4 + 0.6 * Math.sin(t * 1.3 + n * 2.1) ** 2);
        dst.drawImage(E.soft, side - sz, along * SHAFT_L - sz, sz * 2, sz * 2);
      }
      dst.restore();
    });
    dst.restore();
  }

  // Fumée des vannes : bouffées intermittentes, claires et un peu transparentes.
  function smoke(dst, L, outs, t, alpha) {
    if (alpha <= 0.01 || !outs.length) return;
    E.project(dst, L.d);
    dst.globalCompositeOperation = 'screen';
    const life = 3.6, dt = 0.16;
    outs.forEach((o, vi) => {
      const V = o.v, per = 5 + hash(vi * 31 + L.d * 10) * 4, ph = hash(vi * 17 + 3 + L.d * 7) * per;
      const env = (tb) => {   // fenêtre d'émission : 3 s toutes les « per » secondes
        const k = ((tb + ph) % per) / 3;
        return k < 1 ? Math.sin(Math.PI * k) ** 0.6 : 0;
      };
      const i1 = Math.floor(t / dt), i0 = Math.floor((t - life) / dt);
      for (let i = i0; i <= i1; i++) {
        const tb = i * dt, a = (t - tb) / life;
        if (a < 0 || a > 1) continue;
        const e = env(tb);
        if (e <= 0) continue;
        const r = V.r, sw = Math.sin(tb * 2.7 + a * 3.5) * a * r * 2.2 + Math.sin(a * 6 + i) * a * r * 0.4;
        const x = o.x + sw + a * r * 1.6, y = o.y - a * r * 9 - (hash(i) - 0.5) * r * 0.4;
        const sz = r * (0.4 + a * 4.2);
        dst.globalAlpha = alpha * e * 0.3 * Math.sin(Math.PI * Math.min(1, a * 1.15)) ** 0.7;
        dst.drawImage(E.soft, x - sz, y - sz, sz * 2, sz * 2);
      }
    });
    dst.globalAlpha = 1; dst.globalCompositeOperation = 'source-over';
    dst.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Un plan de machinerie : tuyaux, vannes, roues, pistons, puis lumière et brume selon la profondeur.
  function machineLayer(g, L, key, alpha, omega, t, u, extraDark, clipRect) {
    const near = L.d - E.cam.c;
    if (near < 0.03) return;
    const s = E.scale(L.d);
    const { c, g: l } = E.layer(1);
    E.project(l, L.d);
    for (const P of L.pipes) drawPipe(E, l, P, s);
    const outs = L.valves.map((v) => ({ v, ...drawValve(E, l, v, s, alpha * 0.15) }));
    for (const G of Object.values(L.train)) drawGear(E, l, G, G.th0 + G.ratio * alpha, omega * G.ratio, s);
    for (const P of L.pistons) {
      const G = L.train[P.g];
      drawPiston(E, l, P, G.th0 + G.ratio * alpha, s);
    }
    const dark = clamp(L.dark + extraDark);
    if (L.id === 'K2' || L.id === 'F2') {
      l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-atop';
      l.fillStyle = L.id === 'K2' ? `rgba(52,50,47,${L.fog})` : `rgba(4,4,4,${dark})`; l.fillRect(0, 0, E.W, E.H);
    } else {
      E.shade(c, { ...key, bevel: 2, rim: 0.42 * (1 - dark * 0.7), shd: 0.55, hi: 0.13 * (1 - dark), lo: 0.66, dark: clamp(dark + 0.08) });
      if (L.fog > 0) {
        l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-atop';
        l.fillStyle = `rgba(150,147,140,${L.fog * (1 - extraDark)})`; l.fillRect(0, 0, E.W, E.H);
      }
    }
    l.globalCompositeOperation = 'source-over';
    if (clipRect) {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      g.beginPath(); g.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h); g.clip();
    }
    const blur = L.blur ? clamp((s / E.K - 1.2) / 3) : 0;
    E.compose(g, c, {
      alpha: L.alpha,
      blur: blur > 0.02, blurMix: blur,
      shadow: L.id === 'K2' ? undefined : { a: 0.6, blur: 26, dx: -key.ux * 22, dy: -key.uy * 22 },
    });
    smoke(g, L, outs, t, (1 - dark * 0.6) * (1 - extraDark * 0.5) * seg(u, 0.1, 0.25));
    if (clipRect) g.restore();
  }

  // Sol : vieux béton carrelé, sombre et abîmé (assets/sol-beton.webp, 4 × 4 carreaux), projeté
  // en perspective ligne par ligne (chaque ligne d'écran = une profondeur) ; lumière autour de la
  // créature, pénombre vers l'objectif, brume au pied du mur.
  const TEXW = 4 * 2900, ZS = 2400;            // monde couvert par la texture ; unités monde par unité de profondeur
  let floorPat = null, floorPatLo = null;
  function floor(g, alpha, glow) {
    const far = E.toScreen(0, FLOOR, DB);
    if (far.y >= E.H || alpha <= 0) return;
    const W = E.W, H = E.H, hy = H / 2 + (E.cam.oy || 0);
    if (!floorPat) {
      floorPat = g.createPattern(img.floor, 'repeat');
      const lo = document.createElement('canvas'); lo.width = lo.height = 256;
      lo.getContext('2d').drawImage(img.floor, 0, 0, 256, 256);
      floorPatLo = g.createPattern(lo, 'repeat');
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = alpha;
    const h = FLOOR - E.cam.y, wpt = TEXW / img.floor.width;
    const rowH = Math.max(2, Math.round(E.dpr * 1.5));
    for (let y = Math.max(0, Math.floor(far.y)); y < H; y += rowH) {
      const dy = y + rowH / 2 - hy;
      if (dy <= 0) continue;
      const D = h * E.K / dy;
      if (D < 0.35) break;
      const sc = E.K / D;                       // px écran par unité monde à cette profondeur
      const minify = 1 / (wpt * sc);            // texels par pixel
      const pat = minify > 2.2 ? floorPatLo : floorPat;
      const k = pat === floorPatLo ? 4 : 1;     // texture basse définition : texels 4 fois plus grands
      const v = ((E.cam.c + D) * ZS) / (wpt * k);
      pat.setTransform(new DOMMatrix([wpt * k * sc, 0, 0, rowH, W / 2 - (E.cam.x - GC.x) * sc, y - v * rowH]));
      g.fillStyle = pat;
      g.fillRect(0, y, W, rowH);
    }
    // lumière : une flaque sourde autour de la créature, le reste dans la pénombre
    const c0 = E.toScreen(STAIRS.x, FLOOR, DH);
    const R = Math.max(W, H) * 0.75;
    g.save();
    g.beginPath(); g.rect(0, far.y, W, H - far.y); g.clip();      // seulement le sol : le mur garde la même lumière
    g.translate(c0.x, c0.y); g.scale(1, 0.32);
    const lg = g.createRadialGradient(0, 0, 0, 0, 0, R);
    lg.addColorStop(0, `rgba(0,0,0,${0.05 - glow * 0.05})`); lg.addColorStop(0.45, 'rgba(0,0,0,.45)'); lg.addColorStop(1, 'rgba(0,0,0,.82)');
    g.fillStyle = lg; g.fillRect(-W * 2, -H * 6, W * 4, H * 12);
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
    // ombre portée de la créature
    const c = E.toScreen(STAIRS.x, FLOOR, DH), rx = HEAD.w * 0.56 * c.s;
    g.globalAlpha = alpha;
    g.translate(c.x, c.y); g.scale(1, 0.09);
    const sh = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    sh.addColorStop(0, 'rgba(0,0,0,.7)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // brume au fond (le sol se perd vers le mur) et pénombre vers l'objectif
    const fade = g.createLinearGradient(0, far.y, 0, H);
    fade.addColorStop(0, 'rgba(10,10,10,.55)'); fade.addColorStop(0.12, 'rgba(10,10,10,0)');
    fade.addColorStop(0.55, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,.6)');
    g.fillStyle = fade; g.fillRect(0, far.y, W, H - far.y);
    g.globalAlpha = 1;
  }

  // Fumée légère qui s'échappe des deux côtés de la créature (derrière elle) pendant le dézoom
  function creatureSmoke(g, t, alpha) {
    if (alpha <= 0.01 || E.cam.c >= DH) return;
    const d = DH + 0.5, sc = E.scale(d);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const life = 11, dt = 0.45;
    for (const side of [-1, 1]) {
      const src = { x: GC.x + side * HEAD.w * 0.34, y: HEAD.y + HEAD.h * 0.5 };
      const i1 = Math.floor(t / dt), i0 = Math.floor((t - life) / dt);
      for (let i = i0; i <= i1; i++) {
        const tb = i * dt, a = (t - tb) / life;
        if (a < 0 || a > 1) continue;
        const h = hash(i * 7.3 + side * 13), h2 = hash(i * 3.1 + side * 5);
        // la fumée s'échappe, monte et dérive vers l'extérieur en s'élargissant
        const x = src.x + side * (a * 7000 + h * 1500) + Math.sin(tb * 1.3 + a * 3) * 900 * a;
        const y = src.y - a * 13000 - h2 * 1200;
        const r = (1400 + a * 6500) * (0.75 + h * 0.5);
        const p = E.toScreen(x, y, d), rr = r * sc;
        if (p.x + rr < 0 || p.x - rr > E.W || p.y + rr < 0) continue;
        g.save();
        g.translate(p.x, p.y); g.rotate(h * 6.28 + a * side * 0.8);
        g.globalAlpha = alpha * 0.2 * Math.sin(Math.PI * a) ** 1.5;
        g.drawImage(puffs[i & 3], -rr, -rr, rr * 2, rr * 2);
        g.restore();
      }
    }
    g.globalAlpha = 1;
  }

  // Intertitre : seul sur le noir, en surimpression (rien ne passe devant) ; la phrase s'écrit
  // dès qu'on commence à faire défiler, puis s'efface avant que la machinerie ne s'éclaire.
  let tw0 = null, seenAt = -1;
  function intertitle(g, u, t, still) {
    const a = seg(u, 0.024, 0.04) * (1 - seg(u, 0.084, 0.1));   // après l'ouverture (titre du film)
    if (a <= 0.003) { if (u < 0.024 && t - seenAt > 0.4) tw0 = null; return; }
    seenAt = t;
    if (tw0 === null) tw0 = t;
    const tw = still ? 1e9 : t - tw0 - 0.15;
    const fs = Math.min(E.H * 0.06, (E.W * 0.78) / LETTERS.width);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = a;
    g.shadowColor = 'rgba(255,246,225,.35)'; g.shadowBlur = fs * 0.3;
    drawLetters(g, LETTERS, {
      cx: E.W / 2, cy: E.H / 2, size: fs, fill: '#efe9da',
      reveal: still ? null : (i) => clamp((tw - i * 0.015) / 0.16),
    });
    g.shadowBlur = 0; g.shadowColor = 'transparent'; g.globalAlpha = 1;
  }

  // Rangées de mains : demi-roue ancrée dans le sol (l'autre moitié est sous le sol), levier qui
  // pivote autour de son moyeu ; la caméra recule au milieu des rangées.
  // Les plus proches sont les plus sombres, les plus lointaines les plus claires.
  function arms(g, u, t, alpha, show) {
    if (show <= 0) return;
    const list = [];
    for (const A of ARMS) {
      const dd = A.d - E.cam.c;
      if (dd < 0.6) continue;
      const hub = E.toScreen(A.x, FLOOR, A.d), h = HA * hub.s;
      if (hub.x < -h * 1.2 || hub.x > E.W + h * 1.2 || hub.y - h > E.H || hub.y < -h * 0.3) continue;
      list.push({ A, p: hub, h, dd });
    }
    list.sort((a, b) => b.dd - a.dd);                      // du plus loin au plus proche
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const { A, p, h, dd } of list) {
      const lev = 0.3 * Math.sin(t * 1.5 + alpha * 0.2 + A.ph);   // leviers amples, presque synchrones
      const dark = clamp(1 - (dd - 3) / 24) * 0.5;             // proches très sombres, lointaines claires
      const fade = show * clamp((dd - 0.6) / 0.8);
      const kk = h / HANDS.h, flip = A.side > 0;
      const put = (im, sil, info, rot, ends) => {
        g.save();
        g.translate(p.x, p.y); if (rot) g.rotate(flip ? -rot : rot); if (flip) g.scale(-1, 1);
        g.globalAlpha = fade;
        g.drawImage(im, -info.px * kk, -info.py * kk, info.w * kk, info.h * kk);
        if (dark > 0.01) { g.globalAlpha = fade * dark; g.drawImage(sil, -info.px * kk, -info.py * kk, info.w * kk, info.h * kk); }
        if (ends) { g.globalAlpha = fade * (0.55 + 0.45 * dark); g.drawImage(ends, -info.px * kk, -info.py * kk, info.w * kk, info.h * kk); }
        g.restore();
      };
      put(img.hands, armSil, HANDS, lev, armEnds);   // bras et levier ; bouts des bras dans la pénombre
      put(img.wheel, wheelSil, WHEEL, 0);       // demi-roue fixe, posée dans le sol
    }
  }

  // Salle : mur du fond, engrenages géants, cuves, sol, fumée. Dessinée avec le moteur courant
  // (E = moteur basse définition pendant l'appel) ; le noir du tunnel de la gueule y est effacé.
  function drawRoom(g, room, glow, alpha, t, smokeA) {
    const W = E.W, H = E.H;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'copy';
    g.fillStyle = '#010101'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    const key = lightFrom(W * 0.08, -H * 0.35);
    const s = E.project(g, DB);
    g.globalAlpha = room;
    g.save(); g.scale(Z, Z);
    drawBackWall(E, g, -9000, -12000, 9000, FLOOR / Z + 10, s * Z);
    g.restore();
    // engrenages géants contre le mur du fond, à peine visibles dans la pénombre
    E.project(g, DB - 0.15);
    for (const [k, x, y, r, sp] of [['g1', -17000, -5000, 9500, 1], ['g3', 17500, -2500, 11000, -0.8], ['g2', 1500, -15500, 8000, 1.3], ['g4', -6500, -17500, 5200, -1.7], ['g3', 9000, -16000, 6000, 1.1]]) {
      g.save(); g.translate(GC.x + x, y); g.rotate(alpha * 0.08 * sp + x * 0.001);
      g.globalAlpha = room * ROOM_GEARS;
      g.drawImage(img[k], -r, -r, r * 2, r * 2);
      g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = room * ROOM_DARK; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); // pénombre
    // lumière sourde sur le mur, derrière la tête
    {
      const c = E.toScreen(GC.x, HEAD.y + HEAD.h * 0.3, DB), R = Math.max(W, H) * 0.7;
      const lg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, R);
      lg.addColorStop(0, `rgba(150,146,138,${ROOM_LIGHT})`); lg.addColorStop(1, 'rgba(150,146,138,0)');
      g.globalAlpha = room; g.globalCompositeOperation = 'screen'; g.fillStyle = lg; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
    // le haut de la salle se perd dans le noir (vers la ville)
    const top = E.toScreen(0, HEAD.y - 4000, DB).y;
    const fade = g.createLinearGradient(0, top - H * 0.6, 0, top + H * 0.2);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 1; g.fillStyle = fade; g.fillRect(0, 0, W, Math.max(0, top + H * 0.2));
    const { c, g: l } = E.layer(2);
    const s2 = E.project(l, DH + 1);
    l.globalAlpha = room;
    l.save(); l.scale(Z, Z);
    for (const [x, r] of [[-3300, 330], [-2600, 300], [2600, 300], [3300, 330]]) drawTank(E, l, x, -1500, FLOOR / Z + 2, r, s2 * Z);
    l.restore();
    l.globalAlpha = 1;
    E.shade(c, { ...key, bevel: 1.8, rim: 0.25, shd: 0.55, hi: 0.06, lo: 0.85, dark: 0.45 });
    E.compose(g, c, { shadow: { a: 0.6, blur: 30, dx: 0, dy: 24 } });
    floor(g, room, glow);
    creatureSmoke(g, t, smokeA);
    // rien de la salle ne se voit à travers la gueule : le tunnel reste noir
    E.project(g, DH);
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
    const m0 = himg(MM.x0, MM.y0);
    g.drawImage(mouthMask, m0.x, m0.y, (MM.x1 - MM.x0) * HK, (MM.y1 - MM.y0) * HK);
    g.globalCompositeOperation = 'source-over';
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  function render(u, t, alpha, omega, still = false) {
    const g = E.g, W = E.W, H = E.H;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    E.cam.jx = E.cam.jy = 0;
    heroAng = HERO.th0 + HERO.ratio * alpha;
    camera(u, t);
    const expo = seg(u, 0.1, 0.15);          // la machinerie s'éclaire une fois le texte effacé
    const key = lightFrom(W * 0.08, -H * 0.35);
    // dès que la gueule apparaît dans le cadre, la machinerie sombre vite dans l'ombre
    const mouthW = E.cam.c < DH ? (MOUTH.x1 - MOUTH.x0) * E.scale(DH) / W : 99;
    const close = Math.max(clamp((1.3 - mouthW) / 0.45), seg(u, 0.53, 0.57));
    const room = seg(u, 0.545, 0.585);          // mur, sol, cuves
    const glow = seg(u, 0.58, 0.7) * 0.6;    // lueur sourde au fond de la gueule
    const headIn = E.cam.c < DH - 0.02;
    const sH = E.scale(DH);
    const mouth = E.toScreen(MOUTH_C.x, MOUTH_C.y, DH);

    // ----- fond -----
    g.fillStyle = '#010101'; g.fillRect(0, 0, W, H);

    // ----- salle : mur du fond, cuves, sol, fumée (basse définition) -----
    const smokeA = seg(u, 0.6, 0.68) * (1 - seg(u, 0.88, 0.92));
    const roomDrawn = room > 0 && headIn;
    if (roomDrawn) {
      ER.resizeTo(Math.max(2, Math.round(W * ROOM_F)), Math.max(2, Math.round(H * ROOM_F)), E.K * ROOM_F, E.dpr * ROOM_F);
      Object.assign(ER.cam, E.cam, { oy: (E.cam.oy || 0) * ROOM_F, jx: (E.cam.jx || 0) * ROOM_F, jy: (E.cam.jy || 0) * ROOM_F });
      const E0 = E; E = ER;
      try { drawRoom(ER.g, room, glow, alpha, t, smokeA); } finally { E = E0; }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(ER.cv, 0, 0, ER.W, ER.H, 0, 0, W, H);
    }

    // ----- machinerie (derrière la tête : vue par la gueule une fois la tête traversée) -----
    let clip = null;
    if (headIn) {
      const a = E.toScreen(MOUTH.x0, MOUTH.y0, DH), b = E.toScreen(MOUTH.x1, MOUTH.y1, DH);
      clip = { x: a.x - 4, y: a.y - 4, w: b.x - a.x + 8, h: b.y - a.y + 8 };
    }
    if (expo > 0) {
      // plaque du fond (relief d'engrenages), très loin
      if (clip) { g.save(); g.beginPath(); g.rect(clip.x, clip.y, clip.w, clip.h); g.clip(); }
      E.project(g, 8);
      g.globalAlpha = expo * 0.28 * (1 - close);
      const pw = 17000, ph = pw * 2000 / 3000;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img.plate, GC.x - pw / 2, GC.y - ph / 2 + 400, pw, ph);
      g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (clip) g.restore();
    }
    const extra = close;
    const lit = expo > 0 && close < 0.995;
    // plans lointains (brume) et tout premier plan (flou, sombre) : rendus en plus basse
    // définition puis agrandis — invisibles à l'œil, mais beaucoup moins de pixels à calculer
    const layerAt = (L) => {
      const xd = clamp(extra + (1 - expo) * 0.9);
      if (!LOW_LAYERS.has(L.id)) { machineLayer(g, L, key, alpha, omega, t, u, xd, clip); return; }
      const F = ROOM_F;
      ER.resizeTo(Math.max(2, Math.round(W * F)), Math.max(2, Math.round(H * F)), E.K * F, E.dpr * F);
      Object.assign(ER.cam, E.cam, { oy: (E.cam.oy || 0) * F, jx: (E.cam.jx || 0) * F, jy: (E.cam.jy || 0) * F });
      const lg = ER.g;
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over';
      lg.clearRect(0, 0, ER.W, ER.H);
      const E0 = E; E = ER;
      try {
        const k2 = lightFrom(ER.W * 0.08, -ER.H * 0.35);
        const c2 = clip && { x: clip.x * F, y: clip.y * F, w: clip.w * F, h: clip.h * F };
        machineLayer(lg, L, k2, alpha, omega, t, u, xd, c2);
      } finally { E = E0; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.drawImage(ER.cv, 0, 0, ER.W, ER.H, 0, 0, W, H);
    };
    for (const L of LAYERS) {
      if (L.d < DM || !lit) continue;
      layerAt(L);
    }
    beams(g, t, expo * (1 - close), clip);
    for (const L of LAYERS) if (L.d < DM && lit) layerAt(L);

    // fumée des deux côtés de la créature (derrière la tête), pendant le recul
    if (!roomDrawn) creatureSmoke(g, t, smokeA);

    // ----- la tête : la caméra la traverse en reculant, sa gueule se referme sur les rouages -----
    if (headIn) {
      const a = E.toScreen(HEAD.x, HEAD.y, DH), b = E.toScreen(HEAD.x + HEAD.w, HEAD.y + HEAD.h, DH);
      const onScreen = b.x > 0 && a.x < W && b.y > 0 && a.y < H;
      // dessinée dès qu'on a traversé son plan : les dents et le cadre de la gueule entrent par les
      // bords de l'écran pendant le recul (jamais d'apparition d'un coup)
      if (onScreen) {
        E.project(g, DH);
        g.imageSmoothingQuality = 'medium';
        // pénombre autour de la créature : le fond s'assombrit tout autour d'elle (mieux incrustée)
        {
          const hx = HEAD.w * 90 / 270, hy = HEAD.h * 90 / 210;
          g.globalAlpha = 0.85 * room;
          g.drawImage(img.headHalo, HEAD.x - hx, HEAD.y - hy, HEAD.w + 2 * hx, HEAD.h + 2 * hy);
        }
        // ombre portée sur le mur (silhouette floue pré-calculée)
        const px = HEAD.w * 24 / 270, py = HEAD.h * 24 / 210;
        g.globalAlpha = 0.6;
        g.drawImage(img.headShadow, HEAD.x - px, HEAD.y - py + (14 * E.dpr) / sH, HEAD.w + 2 * px, HEAD.h + 2 * py);
        g.globalAlpha = 1;
        g.drawImage(img.head, HEAD.x, HEAD.y, HEAD.w, HEAD.h);
        // pupilles mobiles, dans le blanc des yeux
        const eye0 = E.toScreen(himg(903, 190).x, himg(903, 190).y, DH);
        let tx = Math.sin(t * 0.37) * 0.35, ty = Math.sin(t * 0.23 + 1) * 0.2;
        if (pointer) { tx = clamp((pointer.x * E.dpr - eye0.x) / (W * 0.45), -1, 1); ty = clamp((pointer.y * E.dpr - eye0.y) / (H * 0.45), -1, 1); }
        const dtl = Math.min(0.1, Math.max(0, t - lookT)); lookT = t;
        look.x += (tx - look.x) * Math.min(1, dtl * 4); look.y += (ty - look.y) * Math.min(1, dtl * 4);
        for (const e of EYES) {
          const [bx, by, rx, ry] = e.ball, b = himg(bx, by);
          g.save();
          g.beginPath(); g.ellipse(b.x, b.y, rx * HK, ry * HK, 0, 0, Math.PI * 2); g.clip();
          const p = himg(e.c[0] + look.x * 14 - 31, e.c[1] + look.y * 8 - 31);
          g.drawImage(pupilDark, p.x, p.y, 62 * HK, 62 * HK);
          g.restore();
        }
        // si près de l'objectif, la tête est floue
        const blur = clamp((sH / E.K - 0.9) / 2.5);
        if (blur > 0.02) { g.globalAlpha = blur; g.drawImage(headLo, HEAD.x, HEAD.y, HEAD.w, HEAD.h); g.globalAlpha = 1; }
        g.setTransform(1, 0, 0, 1, 0, 0);
      }
      if (glow > 0) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'lighter';
        const rr = MOUTH_R * sH * 1.3;
        g.globalAlpha = 0.24 * glow * (0.9 + 0.1 * Math.sin(t * 2.3));
        g.drawImage(E.soft, mouth.x - rr, mouth.y - rr * 0.8, rr * 2, rr * 2);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
    }

    // ----- les mains : n'apparaissent qu'une fois la créature révélée -----
    arms(g, u, t, alpha, seg(u, 0.59, 0.66));

    // ----- intertitre, par-dessus tout -----
    // en montant vers la dalle de la ville, la salle s'éteint en fondu au noir (rien ne disparaît d'un coup)
    const out = seg(u, 0.962, 0.996);
    if (out > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = out; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    intertitle(g, u, t, still);

  }

  return {
    engine: E,
    // position de la dalle de la ville à l'écran (px CSS) pour la progression u (sans rendu)
    slab(u, t) { camera(u, t); return E.toScreen(GC.x, SLAB, DH).y / E.dpr; },
    // position du pointeur (px CSS dans le canvas) ; null = pas de pointeur
    setPointer(x, y) { pointer = x === null ? null : { x, y }; },
    resize: (w, h, q) => E.resize(w, h, q),
    render,
    // envoie toutes les images à la carte graphique pendant l'écran de chargement (sinon la
    // première apparition de la tête, des mains, du sol… provoque un à-coup)
    warm() {
      const all = [...Object.values(img), headLo, pupilDark, armSil, wheelSil, armEnds, ...puffs];
      ER.resizeTo(Math.max(2, Math.round(E.W * ROOM_F)), Math.max(2, Math.round(E.H * ROOM_F)), E.K * ROOM_F, E.dpr * ROOM_F);
      for (const eng of [E, ER]) {
        const g = eng.g;
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.004;
        for (const im of all) { try { g.drawImage(im, 0, 0, 2, 2); } catch (e) { /* image absente */ } }
        g.restore();
      }
    },
  };
}
