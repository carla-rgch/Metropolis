// Calque « immeubles » : fondations issues de la machine, ville en trois profondeurs,
// passerelles et circulation, quartiers luxueux, et les tours de premier plan
// qui encadreront le robot. Les bâtiments « montent » depuis la dalle.
import { el, r1, rng, rectPath, seg } from '../svg.js';

export const SLAB_Y = 3700;
const FOUND_Y = 4085; // sommet de la machine

/** Courbe d'arcades (aqueduc, écho de l'affiche) : sous-chemins à évider. */
function arches(x, y, w, n, h) {
  const aw = w / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const ax = x + i * aw + aw * 0.18, bw = aw * 0.64, r = bw / 2;
    d += `M${r1(ax)} ${r1(y + h)}V${r1(y + r)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(ax + bw)} ${r1(y + r)}V${r1(y + h)}Z`;
  }
  return d;
}

function trees(parent, x0, x1, y, rand, tone = 3) {
  let d = '';
  for (let x = x0 + 10; x < x1 - 10; x += 16 + rand() * 10) {
    const r = 9 + rand() * 9;
    d += `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 0 1 ${r1(2 * r)} 0z`;
    d += `M${r1(x - r * 0.6)} ${r1(y - r * 0.7)}a${r1(r * 0.6)} ${r1(r * 0.6)} 0 1 1 ${r1(r * 1.2)} 0a${r1(r * 0.6)} ${r1(r * 0.6)} 0 1 1 ${r1(-r * 1.2)} 0z`;
  }
  el('path', { d, cls: `f${tone}` }, parent);
  el('path', { d: rectPath(x0, y - 2, x1 - x0, 6), cls: 'f2' }, parent);
}

function balustrade(parent, x0, x1, y) {
  let d = rectPath(x0, y - 16, x1 - x0, 4);
  for (let x = x0 + 4; x < x1 - 4; x += 9) d += rectPath(x, y - 13, 3, 13);
  el('path', { d, cls: 'f4', opacity: 0.85 }, parent);
}

/**
 * Dessine un bâtiment dans `parent` (groupe qui sera translaté pour la montée).
 * b: { x, w, top, style, tone, win, lit, edge }
 */
function building(parent, b, rand) {
  const H = SLAB_Y - b.top;
  const t = b.tone ?? 1;
  const g = el('g', {}, parent);
  const win = b.win || 'winGrid';
  const edge = b.edge ?? 4;
  const lineW = b.lineW ?? 3;

  const face = (x, y, w, h, opts = {}) => {
    el('rect', { x: r1(x), y: r1(y), width: r1(w), height: r1(h), cls: `f${opts.tone ?? t} s0`, 'stroke-width': lineW }, g);
    if (opts.win !== false) el('rect', { x: r1(x + 6), y: r1(y + 14), width: r1(Math.max(0, w - 12)), height: r1(Math.max(0, h - 14)), fill: `url(#${opts.win || win})`, opacity: opts.winOp ?? 1 }, g);
    el('rect', { x: r1(x + w * 0.7), y: r1(y), width: r1(w * 0.3), height: r1(h), fill: 'url(#sideShade)' }, g);
    el('rect', { x: r1(x + 1.5), y: r1(y), width: 2.6, height: r1(h), cls: `f${edge}`, opacity: 0.75 }, g);
  };

  switch (b.style) {
    case 'setback': {
      const tiers = 3 + Math.floor(rand() * 2);
      let y = b.top + H, w = b.w, x = b.x;
      const tierH = (H * 0.55) / tiers;
      for (let i = 0; i < tiers; i++) {
        const h = i === 0 ? H * 0.45 + tierH : tierH;
        face(x, y - h, w, h);
        el('rect', { x: r1(x - 5), y: r1(y - h - 6), width: r1(w + 10), height: 10, cls: `f${Math.min(5, t + 2)} s0`, 'stroke-width': 2 }, g);
        y -= h; x += w * 0.12; w *= 0.76;
      }
      el('path', { d: `M${r1(x)} ${r1(y)}L${r1(x + w / 2)} ${r1(y - w * 1.4)}L${r1(x + w)} ${r1(y)}Z`, cls: `f${Math.min(5, t + 1)} s0`, 'stroke-width': 2 }, g);
      break;
    }
    case 'ribbed': {
      face(b.x, b.top, b.w, H, { win: false });
      el('rect', { x: b.x, y: b.top, width: b.w, height: H, fill: 'url(#ribs)' }, g);
      const c = b.w * 0.18;
      el('path', { d: `M${r1(b.x)} ${r1(b.top)}h${r1(b.w)}l${r1(-c)} ${r1(-c)}h${r1(-(b.w - 2 * c))}z` +
        `M${r1(b.x + c)} ${r1(b.top - c)}h${r1(b.w - 2 * c)}l${r1(-c * 0.8)} ${r1(-c)}h${r1(-(b.w - 3.6 * c))}z`, cls: `f${Math.min(5, t + 1)} s0`, 'stroke-width': 2 }, g);
      el('rect', { x: r1(b.x + b.w / 2 - 2), y: r1(b.top - c * 2 - 90), width: 4, height: 90, cls: `f${edge}` }, g);
      break;
    }
    case 'round': {
      el('rect', { x: b.x, y: b.top, width: b.w, height: H, fill: 'url(#cylShade)', cls: 's0', 'stroke-width': lineW }, g);
      let d = '';
      for (let y = b.top + 30; y < SLAB_Y; y += 34) d += rectPath(b.x + 4, y, b.w - 8, 9);
      el('path', { d, cls: b.lit ? 'f4' : 'f0', opacity: b.lit ? 0.55 : 0.55 }, g);
      el('path', { d: `M${r1(b.x)} ${r1(b.top)}a${r1(b.w / 2)} ${r1(b.w * 0.42)} 0 0 1 ${r1(b.w)} 0z`, fill: 'url(#cylShade)', cls: 's0', 'stroke-width': 2 }, g);
      el('rect', { x: r1(b.x + b.w / 2 - 3), y: r1(b.top - b.w * 0.42 - 50), width: 6, height: 52, cls: 'f4' }, g);
      break;
    }
    case 'prism': { // tour centrale de l'affiche : prisme à pointe biseautée
      const w = b.w, x = b.x;
      el('path', { d: `M${r1(x)} ${SLAB_Y}V${r1(b.top)}L${r1(x + w * 0.5)} ${r1(b.top - w * 0.45)}L${r1(x + w)} ${r1(b.top)}V${SLAB_Y}Z`, cls: `f${t} s0`, 'stroke-width': lineW }, g);
      el('path', { d: `M${r1(x + w * 0.5)} ${r1(b.top - w * 0.45)}L${r1(x + w * 0.5)} ${SLAB_Y}L${r1(x + w)} ${SLAB_Y}V${r1(b.top)}Z`, cls: 'f0', opacity: 0.35 }, g);
      el('path', { d: `M${r1(x + 3)} ${SLAB_Y}V${r1(b.top)}L${r1(x + w * 0.5)} ${r1(b.top - w * 0.45)}`, fill: 'none', cls: `s${edge}`, 'stroke-width': 4, opacity: 0.8 }, g);
      el('rect', { x: r1(x + w * 0.1), y: r1(b.top + 40), width: r1(w * 0.35), height: r1(H - 40), fill: 'url(#winStrip)', opacity: 0.5 }, g);
      break;
    }
    case 'aqueduct': {
      const d = rectPath(b.x, b.top, b.w, H) + arches(b.x, b.top + 90, b.w, b.n || 3, H - 90);
      el('path', { d, 'fill-rule': 'evenodd', cls: `f${t} s0`, 'stroke-width': lineW }, g);
      el('rect', { x: r1(b.x + 2), y: r1(b.top), width: 3, height: r1(H), cls: `f${edge}`, opacity: 0.75 }, g);
      el('rect', { x: r1(b.x - 8), y: r1(b.top - 10), width: r1(b.w + 16), height: 16, cls: `f${Math.min(5, t + 2)} s0`, 'stroke-width': 2 }, g);
      break;
    }
    case 'dome': {
      const drumTop = b.top;
      face(b.x, drumTop, b.w, H, { win: 'winArch', tone: t });
      const cx = b.x + b.w / 2, r = b.w * 0.42;
      el('rect', { x: r1(b.x - 10), y: r1(drumTop - 14), width: r1(b.w + 20), height: 18, cls: 'f4 s0', 'stroke-width': 2 }, g);
      el('path', { d: `M${r1(cx - r)} ${r1(drumTop - 14)}A${r1(r)} ${r1(r * 1.1)} 0 0 1 ${r1(cx + r)} ${r1(drumTop - 14)}Z`, cls: 'f4 s0', 'stroke-width': 3 }, g);
      let ribs = '';
      for (let i = 1; i < 8; i++) {
        const k = -1 + (2 * i) / 8;
        ribs += `M${r1(cx + k * r)} ${r1(drumTop - 14)}Q${r1(cx + k * r * 0.55)} ${r1(drumTop - 14 - r * 0.95)} ${r1(cx)} ${r1(drumTop - 14 - r * 1.1)}`;
      }
      el('path', { d: ribs, fill: 'none', cls: 's2', 'stroke-width': 2.4 }, g);
      el('rect', { x: r1(cx - r * 0.14), y: r1(drumTop - 14 - r * 1.1 - r * 0.4), width: r1(r * 0.28), height: r1(r * 0.42), cls: 'f5 s0', 'stroke-width': 2 }, g);
      el('path', { d: `M${r1(cx - r * 0.1)} ${r1(drumTop - 14 - r * 1.5)}L${r1(cx)} ${r1(drumTop - r * 2.1)}L${r1(cx + r * 0.1)} ${r1(drumTop - 14 - r * 1.5)}Z`, cls: 'f5' }, g);
      break;
    }
    case 'terraces': {
      let y = SLAB_Y, w = b.w, x = b.x;
      const n = 3, total = H;
      for (let i = 0; i < n; i++) {
        const h = i === 0 ? total * 0.6 : total * 0.2;
        face(x, y - h, w, h, { win: i === 0 ? win : 'winLit' });
        trees(g, x, x + w, y - h, rand, 3);
        balustrade(g, x, x + w, y - h);
        y -= h; x += w * 0.14; w *= 0.72;
      }
      if (!b.flat) el('path', { d: `M${r1(x + w * 0.3)} ${r1(y)}h${r1(w * 0.4)}l${r1(-w * 0.2)} ${r1(-w * 1.2)}z`, cls: 'f5 s0', 'stroke-width': 2 }, g);
      break;
    }
    case 'spire': {
      face(b.x, b.top, b.w, H, { win: 'winLit' });
      const cx = b.x + b.w / 2;
      for (let i = 0; i < 4; i++) {
        const w = b.w * (0.8 - i * 0.17), y = b.top - (i + 1) * 46;
        el('rect', { x: r1(cx - w / 2), y: r1(y), width: r1(w), height: 46, cls: `f${i % 2 ? 4 : 2} s0`, 'stroke-width': 2 }, g);
      }
      el('path', { d: `M${r1(cx - 10)} ${r1(b.top - 184)}L${r1(cx)} ${r1(b.top - 420)}L${r1(cx + 10)} ${r1(b.top - 184)}Z`, cls: 'f5 s0', 'stroke-width': 1.5 }, g);
      break;
    }
    default: { // 'block'
      face(b.x, b.top, b.w, H, { winOp: b.winOp });
      el('rect', { x: r1(b.x - 6), y: r1(b.top - 10), width: r1(b.w + 12), height: 14, cls: `f${Math.min(5, t + 2)} s0`, 'stroke-width': 2 }, g);
      if (rand() > 0.5) el('rect', { x: r1(b.x + b.w * 0.3), y: r1(b.top - 60), width: r1(b.w * 0.4), height: 50, cls: `f${t} s0`, 'stroke-width': 2 }, g);
    }
  }
  return g;
}

export function buildCity(world, defs) {
  const rand = rng(1927);
  const back = el('g', { id: 'layer-city' }, world);
  const items = []; // { g, h, a, b, last }

  const add = (parent, b, a, span = 0.05) => {
    const g = building(parent, b, rand);
    const h = SLAB_Y - b.top + 700; // marge pour flèches et couronnes
    items.push({ g, h, a, b: a + span, last: -1 });
    return g;
  };

  // --- Faisceaux de lumière (rayons de l'affiche) ---
  const beams = el('g', { id: 'beams', opacity: 0 }, back);
  const S = { x: 1000, y: 250 };
  for (let i = 0; i < 15; i++) {
    const a = (12 + i * 11 + (i % 3) * 2.5) * Math.PI / 180;
    const w = (2.2 + (i % 4) * 1.1) * Math.PI / 180;
    const L = 4200;
    el('path', {
      d: `M${S.x} ${S.y}L${r1(S.x + Math.cos(a - w) * L)} ${r1(S.y + Math.sin(a - w) * L)}L${r1(S.x + Math.cos(a + w) * L)} ${r1(S.y + Math.sin(a + w) * L)}Z`,
      fill: 'url(#beamGrad)',
    }, beams);
  }

  // --- Ligne d'horizon lointaine (brume) ---
  const far = el('g', { id: 'city-far', opacity: 0.62 }, back);
  for (let x = -5600; x < 7600;) {
    const w = 120 + rand() * 220;
    const dc = Math.abs(x + w / 2 - 1000);
    const top = 300 + rand() * 1500 + Math.min(1, dc / 5000) * 700;
    add(far, { x, w, top, style: rand() > 0.55 ? 'ribbed' : (rand() > 0.5 ? 'setback' : 'block'), tone: 2, win: 'winLit', edge: 4, lineW: 2, winOp: 0.35 }, 0.47 + rand() * 0.07, 0.06);
    x += w + 10 + rand() * 80;
  }

  // --- Ville intermédiaire ---
  const mid = el('g', { id: 'city-mid' }, back);
  for (let x = -5400; x < 7400;) {
    const w = 170 + rand() * 230;
    const cx = x + w / 2;
    const bump = Math.exp(-(((cx - 1000) / 2600) ** 2));
    const top = 3000 - bump * 1300 - rand() * 600;
    const styles = ['block', 'block', 'setback', 'ribbed', 'round'];
    const style = styles[Math.floor(rand() * styles.length)];
    const near = Math.min(1, Math.abs(cx - 1000) / 4000);
    add(mid, { x, w, top, style, tone: 1, win: rand() > 0.6 ? 'winStrip' : 'winGrid', edge: 3, lit: top < 2200 }, 0.405 + near * 0.06 + rand() * 0.03, 0.05);
    x += w + 30 + rand() * 120;
  }

  // Tours qui font écho à la composition de l'affiche (derrière le robot)
  const echo = el('g', { id: 'city-poster-echo' }, back);
  add(echo, { x: 790, w: 110, top: 700, style: 'ribbed', tone: 1, edge: 4 }, 0.53, 0.07);
  add(echo, { x: 1172, w: 92, top: 690, style: 'block', tone: 1, edge: 4, win: 'winStrip' }, 0.53, 0.07);
  add(echo, { x: 1255, w: 150, top: 760, style: 'aqueduct', n: 2, tone: 1, edge: 4 }, 0.535, 0.07);
  add(echo, { x: 915, w: 170, top: 610, style: 'prism', tone: 1, edge: 4 }, 0.54, 0.07);

  // --- Passerelles et circulation ---
  const bridges = el('g', { id: 'bridges', opacity: 0 }, back);
  const cars = [];
  const spans = [
    [-1400, 380, 3330], [1620, 3600, 3240], [-600, 2700, 2930], [-2200, 300, 2620],
    [1500, 4200, 2560], [-300, 2400, 2240], [-1500, 900, 1960], [1300, 2900, 1880],
  ];
  for (const [x0, x1, y] of spans) {
    let truss = `M${x0} ${y + 26}`;
    for (let x = x0; x < x1; x += 60) truss += `L${x + 30} ${y + 58}L${x + 60} ${y + 26}`;
    el('path', { d: truss, fill: 'none', cls: 's1', 'stroke-width': 4 }, bridges);
    el('rect', { x: x0, y, width: x1 - x0, height: 26, cls: 'f1 s0', 'stroke-width': 3 }, bridges);
    el('rect', { x: x0, y: y - 4, width: x1 - x0, height: 4, cls: 'f4', opacity: 0.7 }, bridges);
    const n = Math.max(3, Math.round((x1 - x0) / 420));
    for (let i = 0; i < n; i++) {
      const c = el('rect', { y: y - 15, width: 34, height: 11, rx: 4, cls: rand() > 0.5 ? 'f3' : 'f2' }, bridges);
      cars.push({ c, x0, x1, off: rand(), sp: (rand() > 0.5 ? 1 : -1) * (60 + rand() * 60) });
    }
  }

  // --- Quartiers luxueux (jardins suspendus, coupoles dorées) ---
  const lux = el('g', { id: 'city-luxury' }, back);
  add(lux, { x: -1180, w: 420, top: 2150, style: 'dome', tone: 2, edge: 5 }, 0.5, 0.06);
  add(lux, { x: -560, w: 420, top: 1760, style: 'terraces', tone: 2, edge: 5, win: 'winLit' }, 0.5, 0.06);
  add(lux, { x: 80, w: 380, top: 1880, style: 'dome', tone: 2, edge: 5 }, 0.51, 0.06);
  add(lux, { x: 1640, w: 160, top: 1500, style: 'spire', tone: 2, edge: 5 }, 0.52, 0.06);
  add(lux, { x: 1860, w: 440, top: 1820, style: 'terraces', tone: 2, edge: 5, win: 'winLit' }, 0.51, 0.06);
  add(lux, { x: 2420, w: 400, top: 2060, style: 'dome', tone: 2, edge: 5 }, 0.5, 0.06);
  add(lux, { x: 2950, w: 180, top: 1700, style: 'spire', tone: 2, edge: 5 }, 0.52, 0.06);
  add(lux, { x: -1600, w: 170, top: 1640, style: 'spire', tone: 2, edge: 5 }, 0.52, 0.06);

  // --- Fondations : les tuyaux de la machine montent jusqu'à la dalle ---
  const found = el('g', { id: 'foundations' }, world);
  el('rect', { x: -8000, y: SLAB_Y, width: 18000, height: FOUND_Y - SLAB_Y, cls: 'f0' }, found);
  const pillars = [];
  for (let x = -5600; x <= 7600; x += 240) pillars.push(x);
  const pillarEls = pillars.map((x, i) => {
    const w = (i % 3 === 0) ? 46 : 32;
    return el('rect', { x: x - w / 2, y: FOUND_Y, width: w, height: 0, fill: 'url(#cylShade)', cls: 's0', 'stroke-width': 2 }, found);
  });
  const archRow = el('path', { d: rectPath(-8000, SLAB_Y + 40, 18000, 150) + (() => { let d = ''; for (let x = -8000; x < 10000; x += 240) d += `M${x + 30} ${SLAB_Y + 190}V${SLAB_Y + 120}A90 70 0 0 1 ${x + 210} ${SLAB_Y + 120}V${SLAB_Y + 190}Z`; return d; })(), 'fill-rule': 'evenodd', cls: 'f1 s0', 'stroke-width': 3, opacity: 0 }, found);
  const slab = el('g', { opacity: 0 }, found);
  el('rect', { x: -8000, y: SLAB_Y - 6, width: 18000, height: 46, cls: 'f2 s0', 'stroke-width': 4 }, slab);
  el('rect', { x: -8000, y: SLAB_Y - 6, width: 18000, height: 5, cls: 'f4', opacity: 0.7 }, slab);

  // --- Premier plan : tours qui encadrent le robot (dessinées devant l'affiche) ---
  const front = el('g', { id: 'layer-city-front' });
  const clip = el('clipPath', { id: 'frontClip' }, defs);
  el('rect', { x: -8000, y: -4000, width: 18000, height: SLAB_Y + 4000 }, clip);
  front.setAttribute('clip-path', 'url(#frontClip)');
  add(front, { x: 420, w: 340, top: 640, style: 'ribbed', tone: 1, edge: 4, lineW: 4 }, 0.55, 0.07);
  add(front, { x: 1250, w: 330, top: 700, style: 'aqueduct', n: 3, tone: 1, edge: 4, lineW: 4 }, 0.555, 0.07);
  add(front, { x: 640, w: 720, top: 1430, style: 'terraces', flat: true, tone: 1, edge: 4, win: 'winLit', lineW: 4 }, 0.56, 0.07);

  return {
    back, front,
    update(p, time) {
      for (const it of items) {
        const g = seg(p, it.a, it.b);
        if (g === it.last) continue;
        it.last = g;
        it.g.setAttribute('transform', g >= 1 ? '' : `translate(0 ${r1((1 - g) * it.h)})`);
        it.g.style.visibility = g <= 0 ? 'hidden' : '';
      }
      // les tours de premier plan s'effacent quand l'affiche se révèle
      front.setAttribute('opacity', (1 - seg(p, 0.845, 0.885)).toFixed(3));
      front.style.visibility = p > 0.886 ? 'hidden' : '';
      // fondations
      const fg = seg(p, 0.38, 0.45);
      pillarEls.forEach((r) => {
        r.setAttribute('y', r1(FOUND_Y - fg * (FOUND_Y - SLAB_Y)));
        r.setAttribute('height', r1(fg * (FOUND_Y - SLAB_Y)));
      });
      archRow.setAttribute('opacity', seg(p, 0.42, 0.46).toFixed(3));
      slab.setAttribute('opacity', seg(p, 0.43, 0.46).toFixed(3));
      bridges.setAttribute('opacity', seg(p, 0.5, 0.56).toFixed(3));
      beams.setAttribute('opacity', (seg(p, 0.5, 0.74) * 0.95).toFixed(3));
      if (p > 0.48 && p < 0.86) {
        for (const c of cars) {
          const L = c.x1 - c.x0 - 34;
          let u = ((c.off * L + time * c.sp) % L + L) % L;
          c.c.setAttribute('x', r1(c.x0 + u));
        }
      }
    },
  };
}
