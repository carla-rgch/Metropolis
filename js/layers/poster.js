// Calques « robot », « mur » et « affiche ».
// Le robot n'est PAS redessiné : c'est l'image de l'affiche originale, d'abord
// visible à travers un masque elliptique centré sur la tête, puis révélée en entier.
import { el, r1, lerp, seg } from '../svg.js';

export const POSTER_SRC = 'assets/metropolis-poster-original.jpg';

// Position de l'affiche dans le monde (unités du dessin).
export const POSTER = { x: 700, y: 200, w: 600, h: 600 * (699 / 309) };

// Repères dans l'affiche, en fractions de sa largeur / hauteur.
// À ajuster seulement si l'image est remplacée par un autre cadrage.
export const ROBOT = { fx: 0.502, fy: 0.712, rx: 0.33, stretch: 1.4 };

export function robotCenter() {
  return { x: POSTER.x + POSTER.w * ROBOT.fx, y: POSTER.y + POSTER.h * ROBOT.fy };
}

export function buildPoster(world, defs) {
  // ---- masque du robot ----
  const grad = el('radialGradient', { id: 'robotGrad', gradientUnits: 'userSpaceOnUse' }, defs);
  el('stop', { offset: 0, style: 'stop-color:#fff', 'stop-opacity': 1 }, grad);
  el('stop', { offset: 0.6, style: 'stop-color:#fff', 'stop-opacity': 1 }, grad);
  el('stop', { offset: 1, style: 'stop-color:#fff', 'stop-opacity': 0 }, grad);
  const mask = el('mask', { id: 'robotMask', maskUnits: 'userSpaceOnUse', x: -2000, y: -2000, width: 6000, height: 7000 }, defs);
  const maskRect = el('rect', { x: -2000, y: -2000, width: 6000, height: 7000, fill: 'url(#robotGrad)' }, mask);

  // ---- mur ----
  const wall = el('g', { id: 'layer-wall', opacity: 0 }, world);
  el('rect', { x: -9000, y: -6000, width: 20000, height: 16000, cls: 'fwall' }, wall);
  el('rect', { x: -9000, y: -6000, width: 20000, height: 16000, fill: 'url(#wallNoise)', opacity: 0.55 }, wall);
  // joints de panneaux de béton
  let joints = '';
  for (let x = -3800; x < 6000; x += 1200) joints += `M${x} -6000V10000`;
  for (let y = -2600; y < 6000; y += 900) joints += `M-9000 ${y}H11000`;
  el('path', { d: joints, fill: 'none', stroke: '#000', 'stroke-width': 10, opacity: 0.35 }, wall);
  // restes d'anciennes affiches (papier nu, sans texte)
  const torn = (x, y, w, h, seed) => { // bord inférieur déchiré
    let d = `M${x} ${y}H${x + w}V${y + h}`;
    let s = seed;
    for (let xx = x + w; xx > x; xx -= 22) { s = (s * 9301 + 49297) % 233280; d += `L${Math.max(x, xx - 22)} ${r1(y + h - (s / 233280) * h * 0.35)}`; }
    return d + 'Z';
  };
  [[240, 1640, 330, 240, 3], [1420, 60, 300, 380, 8], [1430, 1480, 220, 200, 5], [300, 180, 260, 300, 11]]
    .forEach(([x, y, w, h, sd], i) => el('path', { d: torn(x, y, w, h, sd), fill: i % 2 ? '#5d5444' : '#4d4639', opacity: 0.3 }, wall));
  el('rect', { x: -9000, y: -6000, width: 20000, height: 16000, fill: 'url(#wallSpot)' }, wall);

  // ---- affiche ----
  const posterG = el('g', { id: 'layer-poster' }, world);
  const shadow = el('g', { opacity: 0 }, posterG);
  const sh1 = el('rect', { fill: '#000', opacity: 0.22 }, shadow);
  const sh2 = el('rect', { fill: '#000', opacity: 0.45 }, shadow);
  const rise = el('g', {}, posterG);
  const img = el('image', {
    href: POSTER_SRC, preserveAspectRatio: 'none', mask: 'url(#robotMask)', opacity: 0,
  }, rise);
  // La description accessible de l'affiche est portée par la figure HTML (#finale).
  const edge = el('rect', { fill: 'none', stroke: '#e9d6a6', 'stroke-width': 1.5, opacity: 0 }, posterG);

  function layout() {
    for (const [n, dx, dy, grow] of [[sh1, 18, 26, 10], [sh2, 7, 10, 2]]) {
      n.setAttribute('x', POSTER.x + dx - grow); n.setAttribute('y', POSTER.y + dy - grow);
      n.setAttribute('width', POSTER.w + grow * 2); n.setAttribute('height', r1(POSTER.h + grow * 2));
    }
    img.setAttribute('x', POSTER.x); img.setAttribute('y', POSTER.y);
    img.setAttribute('width', POSTER.w); img.setAttribute('height', r1(POSTER.h));
    edge.setAttribute('x', POSTER.x); edge.setAttribute('y', POSTER.y);
    edge.setAttribute('width', POSTER.w); edge.setAttribute('height', r1(POSTER.h));
  }
  layout();

  let masked = true;
  return {
    wall, posterG,
    /** Adapte la hauteur de l'affiche au rapport réel du fichier fourni. */
    setRatio(ratio) { POSTER.h = POSTER.w * ratio; layout(); },
    update(p) {
      const c = robotCenter();
      // 6. le robot monte derrière les tours
      const up = seg(p, 0.69, 0.8);
      rise.setAttribute('transform', up >= 1 ? '' : `translate(0 ${r1((1 - up) * 560)})`);
      img.setAttribute('opacity', seg(p, 0.685, 0.75).toFixed(3));

      // 7. le masque s'ouvre jusqu'à l'affiche entière
      const open = seg(p, 0.845, 0.905);
      const r = lerp(POSTER.w * ROBOT.rx, 1700, open);
      if (open < 1) {
        if (!masked) { img.setAttribute('mask', 'url(#robotMask)'); masked = true; }
        grad.setAttribute('cx', r1(c.x)); grad.setAttribute('cy', r1(c.y)); grad.setAttribute('r', r1(r));
        grad.setAttribute('gradientTransform', `translate(${r1(c.x)} ${r1(c.y)}) scale(1 ${ROBOT.stretch}) translate(${r1(-c.x)} ${r1(-c.y)})`);
      } else if (masked) { img.removeAttribute('mask'); masked = false; }
      void maskRect;

      wall.setAttribute('opacity', seg(p, 0.85, 0.9).toFixed(3));
      const settle = seg(p, 0.885, 0.925);
      shadow.setAttribute('opacity', settle.toFixed(3));
      edge.setAttribute('opacity', (settle * 0.35).toFixed(3));
    },
  };
}
