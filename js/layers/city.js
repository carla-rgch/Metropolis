// Calque « ville » : les bâtiments fournis (assets/ville/*.webp, détourés et teintés selon leur
// profondeur par city/build.py), placés comme dans la composition de référence : la tour à
// coupole au centre, derrière et plus haute que les autres ; les plus proches beaucoup plus gros
// et plus sombres ; tous posés sur la dalle. Lumière pré-calculée (city/lights.py), floue comme
// de la fumée : rayons derrière la coupole, projecteurs qui partent de plusieurs toits (jamais
// devant), brume au sol. Les immeubles sortent de terre lourdement, par à-coups, en tremblant
// dans un nuage de poussière : d'abord les plus proches, puis de plus en plus loin, la coupole en
// dernier. Parallaxe entre les plans ; dans le cadrage final, la composition est exacte.
import { el, r1, rng, seg } from '../svg.js';
import { LAYERS, ORDER, BUILDINGS } from './city-layout.js';

export const SLAB_Y = 3700;
export const CITY_FINAL = { cx: 1000, cy: 1040 };   // centre du cadrage final (la parallaxe y est nulle)
const HAZE = 'rgb(238,196,116)';
const DOME = { x: 1000, y: 250 };                    // sommet de la coupole : source des rayons


export function buildCity(world, defs, base = 'assets/ville/') {
  const rand = rng(1927);
  // rien de la ville (ni sa brume) ne passe sous la dalle : en dessous, c'est la salle des machines
  const ground = el('clipPath', { id: 'groundClip', clipPathUnits: 'userSpaceOnUse' }, defs);
  el('rect', { x: -9000, y: -9000, width: 20000, height: 9000 + SLAB_Y }, ground);
  const back = el('g', { id: 'layer-city', 'clip-path': 'url(#groundClip)' }, world);
  const items = [];   // { g, a, b, h, last }
  const bands = [];   // { g, f, vy }

  const img = (parent, name, x, y, w, h, extra = {}) => el('image', { href: base + name, x, y, width: w, height: h, preserveAspectRatio: 'none', ...extra }, parent);
  // projecteurs : depuis des toits de plans lointains, toujours derrière les immeubles de leur plan
  // s : taille (perspective) ; les plus grands partent du sol, devant les immeubles du fond, et
  // éclairent leurs façades (lueur au pied du faisceau)
  const SPOTS = [
    { band: 'far', x: -230, y: 1050, a: -14, amp: 16, ph: 0, s: 0.5 }, { band: 'far', x: 2250, y: 1090, a: 12, amp: 18, ph: 2.1, s: 0.45 },
    { band: 'far', x: -2600, y: 1270, a: -24, amp: 12, ph: 4.2, s: 0.5 }, { band: 'far', x: 4500, y: 1230, a: 22, amp: 14, ph: 1.3, s: 0.45 },
    { band: 'mid', x: 2330, y: 1200, a: 18, amp: 14, ph: 3.3, s: 0.9 }, { band: 'mid', x: -1500, y: 1250, a: -20, amp: 15, ph: 5.2, s: 0.9 },
    { band: 'near', x: -150, y: SLAB_Y, a: -10, amp: 9, ph: 0.7, s: 2.2, pool: 1 }, { band: 'near', x: 2150, y: SLAB_Y, a: 12, amp: 10, ph: 2.6, s: 2.2, pool: 1 },
    { band: 'nearest', x: -2100, y: SLAB_Y, a: -18, amp: 8, ph: 4.4, s: 3, pool: 1 }, { band: 'nearest', x: 4100, y: SLAB_Y, a: 20, amp: 8, ph: 1.9, s: 3, pool: 1 },
  ];
  const spots = [];
  // viaducs : d'un immeuble à l'autre (tablier étiré entre x0 et x1, à la hauteur y), train qui roule
  // toujours derrière les immeubles qu'ils relient (plan plus lointain) : on ne voit le train que
  // dans les trouées, comme s'il passait derrière ; à l'échelle des immeubles
  const VIADUCTS = [
    { id: 'v1', band: 'far', x0: -1500, x1: -620, y: 2000, k: 0.55, sp: -240, at: 0.6 },
    { id: 'v2', band: 'far', x0: 2620, x1: 3300, y: 1900, k: 0.55, sp: -260, at: 0.6 },
    { id: 'v3', band: 'back', x0: 60, x1: 1960, y: 1520, k: 0.7, sp: -300, at: 0.6 },   // de mid2 à mid3 : les deux bouts cachés
  ];
  const viaducts = [];
  let rays = null, halo = null;

  // --- Plans de profondeur ---
  const band = (id, f, vy) => {
    const g = el('g', { id }, back);
    bands.push({ g, f, vy });
    return g;
  };
  // d'abord le premier plan (le plus sombre), puis de plus en plus loin ; la coupole en tout dernier
  const timing = { nearest: [0.447, 0.505], near: [0.47, 0.53], mid: [0.5, 0.57], far: [0.535, 0.6], back: [0.55, 0.6] };
  let zep = null;
  for (const id of ORDER) {
    const L = LAYERS[id];
    const g = band(`city-${id}`, L.f, L.vy);
    // les immeubles sortent du sol de leur plan : rien n'apparaît sous leur pied
    const clip = el('clipPath', { id: `clip-${id}`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: -9000, y: -9000, width: 20000, height: 9000 + L.base + 2 }, clip);
    if (id === 'back') {
      rays = el('g', { opacity: 0 }, g);
      img(rays, 'rayons.webp', DOME.x - 4400, DOME.y + 350 - 4950, 8800, 4950);
      halo = img(g, 'halo.webp', DOME.x - 1000, DOME.y + 80 - 1000, 2000, 2000, { opacity: 0 });
    }
    for (const sp of SPOTS.filter((x) => x.band === id)) {
      const sg = el('g', { opacity: 0 }, g);
      img(sg, 'projecteur.webp', -520 * sp.s, -5600 * sp.s, 1040 * sp.s, 5600 * sp.s);
      // lueur sur les façades autour du pied du faisceau
      const pool = sp.pool ? img(g, 'halo.webp', sp.x - 1500 * sp.s, sp.y - 1900 * sp.s, 3000 * sp.s, 2600 * sp.s, { opacity: 0 }) : null;
      spots.push({ ...sp, g: sg, pool });
    }
    const inner = el('g', { 'clip-path': `url(#clip-${id})` }, g);
    for (const b of BUILDINGS.filter((x) => x.layer === id)) {
      const w = el('g', { style: 'visibility:hidden' }, inner);
      img(w, b.id + '.webp', b.x, b.y, b.w, b.h);
      // volutes de poussière soulevées au pied (comme de la fumée)
      const puffs = [0, 1, 2, 3, 4, 5].map((k) => {
        const sz = b.w * (1.0 + 0.45 * rand());
        const p = img(inner, 'poussiere.webp', -sz / 2, -sz / 2, sz, sz, { opacity: 0, style: 'display:none' });
        return { el: p, x: b.x + b.w * (-0.1 + 1.2 * (k + rand() * 0.5) / 6), sz, k };
      });
      const [t0, t1] = b.id === 'dome' ? [0.578, 0.636] : timing[id];
      const a = b.id === 'dome' ? t0 : t0 + rand() * (t1 - t0 - 0.04);
      items.push({ g: w, puffs, dust: false, base: L.base, layer: id, cx: b.x + b.w / 2, a, b: b.id === 'dome' ? t1 : a + 0.035 + rand() * 0.012, h: b.h, ph: rand() * 6, last: -1 });
    }
    // voies ferrées aériennes d'un immeuble à l'autre, avec leur train
    for (const v of VIADUCTS.filter((x) => x.band === id)) {
      const vg = el('g', { opacity: 0 }, g);
      const cp = el('clipPath', { id: `vclip-${v.id}`, clipPathUnits: 'userSpaceOnUse' }, defs);
      el('rect', { x: v.x0, y: v.y - 400, width: v.x1 - v.x0, height: 600 }, cp);
      const th = 107 * v.k, dh = 84 * v.k;
      const train = el('g', { 'clip-path': `url(#vclip-${v.id})` }, vg);
      const tint = id === 'back' ? 'mid' : id;
      const tr = img(train, `train-${tint}.webp`, 0, v.y - th + 4 * v.k, 1600 * v.k, th);
      img(vg, `viaduc-${tint}.webp`, v.x0, v.y, v.x1 - v.x0, dh);
      viaducts.push({ ...v, g: vg, tr, L: 1600 * v.k });
    }
    // brume au ras du sol, devant les plans lointains (ils touchent bien la dalle)
    if (id === 'far' || id === 'back') {
      const hz = el('linearGradient', { id: `haze-${id}`, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 2500, x2: 0, y2: SLAB_Y }, defs);
      el('stop', { offset: 0, 'stop-color': HAZE, 'stop-opacity': 0 }, hz);
      el('stop', { offset: 1, 'stop-color': HAZE, 'stop-opacity': id === 'far' ? 0.5 : 0.3 }, hz);
      el('rect', { x: -9000, y: 2500, width: 20000, height: SLAB_Y - 2500, fill: `url(#haze-${id})` }, g);
    }
    if (id === 'far') {
      // dirigeable, entre les tours lointaines et la coupole
      const air = band('airship', 0.5, 0.3);
      zep = el('g', { opacity: 0 }, air);
      img(zep, 'dirigeable.webp', -600, -120, 1200, 239, { transform: 'scale(-1 1)' });   // le nez vers l'avant (il va vers la droite)
    }
    if (id === 'mid') {
      // la lumière monte d'en bas, entre les tours proches
      const gl = el('radialGradient', { id: 'cityGlow', gradientUnits: 'userSpaceOnUse', cx: 1000, cy: 2900, r: 2600 }, defs);
      el('stop', { offset: 0, 'stop-color': '#ffe3a6', 'stop-opacity': 0.55 }, gl);
      el('stop', { offset: 1, 'stop-color': '#ffe3a6', 'stop-opacity': 0 }, gl);
      el('rect', { x: -2000, y: 300, width: 6000, height: 3400, fill: 'url(#cityGlow)' }, g);
    }
  }

  // --- La route qui sépare la ville de la salle des machines (image fournie, répétée) ---
  const found = el('g', { id: 'foundations' }, world);
  const RW = 2400, RH = 344 * 1.15;
  for (let x = -9600; x < 11000; x += RW - 1) img(found, 'route.webp', x, SLAB_Y - 6, RW, RH);
  // lueur de la ville au-dessus de la dalle (on la devine avant qu'elle ne surgisse)
  el('rect', { x: -8000, y: SLAB_Y - 700, width: 18000, height: 700, fill: 'url(#slabGlow)' }, found);

  const front = el('g', { id: 'layer-city-front' });
  const api = {
    back, front,
    onRise: null,   // (plan, x) : un immeuble commence à sortir de terre (bruitage)
    update(q, time, cam) {
      for (const it of items) {
        const g = seg(q, it.a, it.b, true);
        // poussière : présente pendant la sortie de terre et un peu après, puis se dissipe
        const env = g <= 0 ? 0 : g < 1 ? Math.min(1, g * 5) : Math.max(0, 1 - (q - it.b) * 25);
        if (g !== it.last) {
          if (it.last <= 0 && g > 0 && it.last !== -1 && api.onRise) api.onRise(it.layer, it.cx);
          it.last = g;
          // lourd : par à-coups (vitesse jamais nulle, mais quatre efforts)
          const k = g >= 1 ? 1 : g - Math.sin(g * Math.PI * 8) / (Math.PI * 8) * 0.85;
          it.g.setAttribute('transform', g >= 1 ? '' : `translate(0 ${r1((1 - k) * it.h)})`);
          it.g.style.visibility = g <= 0 ? 'hidden' : '';
        }
        if (env <= 0) {
          if (it.dust) { for (const pf of it.puffs) pf.el.style.display = 'none'; it.dust = false; }
          continue;
        }
        if (!it.dust) { for (const pf of it.puffs) pf.el.style.display = ''; it.dust = true; }
        for (const pf of it.puffs) {
          const ph = (time * 0.07 + pf.k / 6) % 1;
          const sc = 0.8 + ph * 1.2;
          pf.el.setAttribute('transform', `translate(${r1(pf.x + Math.sin(time * 0.3 + pf.k) * pf.sz * 0.12)} ${r1(it.base - pf.sz * 0.1 - ph * pf.sz * 0.45)}) scale(${sc.toFixed(3)})`);
          pf.el.setAttribute('opacity', (env * 0.95 * Math.sin(Math.PI * Math.min(1, ph * 1.3)) ** 0.7).toFixed(3));
        }
      }
      // parallaxe : nulle dans le cadrage final, la composition y est exacte
      if (cam) {
        for (const b of bands) {
          // jamais vers le haut : le pied des immeubles reste sous la dalle (ils touchent toujours le sol)
          const dx = (cam.cx - CITY_FINAL.cx) * (1 - b.f), dy = Math.max(0, (cam.cy - CITY_FINAL.cy) * (1 - b.f) * b.vy);
          b.g.setAttribute('transform', `translate(${r1(dx)} ${r1(dy)})`);
        }
      }
      // lumière : les rayons derrière la coupole, puis les projecteurs qui balaient le ciel
      const lr = seg(q, 0.6, 0.7);
      rays.setAttribute('opacity', (lr * 0.9).toFixed(3));
      halo.setAttribute('opacity', (lr * 0.7).toFixed(3));
      const sl = seg(q, 0.6, 0.72);
      for (const sp of spots) {
        sp.g.setAttribute('opacity', (sl * (sp.pool ? 0.55 : 0.8)).toFixed(3));
        if (sp.pool) sp.pool.setAttribute('opacity', (sl * 0.45).toFixed(3));
        if (sl > 0) sp.g.setAttribute('transform', `translate(${sp.x} ${sp.y}) rotate(${(sp.a + Math.sin(time * 0.18 + sp.ph) * sp.amp).toFixed(2)})`);
      }
      for (const v of viaducts) {
        const o = seg(q, v.at, v.at + 0.025);
        v.g.setAttribute('opacity', o.toFixed(3));
        if (o > 0) {
          const span = v.x1 - v.x0 + v.L, x = v.x1 - (((time * -v.sp) % (span + 800)) + (span + 800)) % (span + 800);
          v.tr.setAttribute('x', r1(x));
        }
      }
      const fly = seg(q, 0.52, 0.58) * (1 - seg(q, 0.78, 0.82));
      zep.setAttribute('opacity', fly.toFixed(3));
      if (fly > 0) {
        const zx = ((time * 30) % 7600) - 3000;
        zep.setAttribute('transform', `translate(${r1(zx)} ${r1(150 + Math.sin(time * 0.2) * 20)})`);
      }
    },
  };
  return api;
}
