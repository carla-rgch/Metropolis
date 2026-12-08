// Calque « engrenage » : fabrique de roues dentées et calcul d'engrènement.
import { el, r1, TAU } from '../svg.js';

/**
 * Pas des dents commun à tous les engrenages qui s'engrènent (unités monde).
 * Il est calé sur le rouage dessiné (assets/rouage.webp) : 16 dents pour un
 * rayon primitif de 220, soit 2π·220/16.
 */
export const PITCH = (Math.PI * 2 * 220) / 16;

/** Contour denté centré en 0,0 ; une dent est centrée sur l'angle 0. */
function toothOutline(n, rOut, rRoot) {
  const p = TAU / n;
  let d = '';
  for (let k = 0; k < n; k++) {
    const a = k * p;
    const pts = [
      [a - 0.29 * p, rRoot], [a - 0.19 * p, rOut], [a + 0.19 * p, rOut], [a + 0.29 * p, rRoot],
    ];
    for (const [ang, rad] of pts) {
      d += (d ? 'L' : 'M') + r1(Math.cos(ang) * rad) + ' ' + r1(Math.sin(ang) * rad);
    }
  }
  return d + 'Z';
}

/** Fenêtres entre les rayons (secteurs annulaires), en sous-chemins pour fill-rule evenodd. */
function spokeWindows(m, rin, rout, spokeW) {
  let d = '';
  const step = TAU / m;
  for (let k = 0; k < m; k++) {
    const s = k * step + step * 0.25;
    const e = s + step;
    const ao1 = s + spokeW / (2 * rout), ao2 = e - spokeW / (2 * rout);
    const ai1 = s + spokeW / (2 * rin), ai2 = e - spokeW / (2 * rin);
    const large = ao2 - ao1 > Math.PI ? 1 : 0;
    const P = (a, r) => r1(Math.cos(a) * r) + ' ' + r1(Math.sin(a) * r);
    d += `M${P(ao1, rout)}A${r1(rout)} ${r1(rout)} 0 ${large} 1 ${P(ao2, rout)}` +
         `L${P(ai2, rin)}A${r1(rin)} ${r1(rin)} 0 ${large} 0 ${P(ai1, rin)}Z`;
  }
  return d;
}

/**
 * Crée un engrenage.
 * @param {SVGElement} parent
 * @param {object} o  { cx, cy, rp (rayon primitif), n (dents), spokes, tone (0-5), solid, shade }
 * @returns {{g, rot, set(angleRad)}}
 */
export function makeGear(parent, o) {
  const depth = PITCH * 0.46;
  const rOut = o.rp + depth / 2;
  const rRoot = o.rp - depth / 2;
  const tone = o.tone ?? 2;
  const g = el('g', { transform: `translate(${r1(o.cx)} ${r1(o.cy)})`, cls: 'gear' }, parent);
  const rot = el('g', {}, g);
  const sw = Math.max(1.6, o.rp * 0.012);

  const rimIn = rRoot - Math.max(14, o.rp * 0.14);
  const hubR = Math.max(12, o.rp * 0.2);
  let d = toothOutline(o.n, rOut, rRoot);
  if (o.spokes) d += spokeWindows(o.spokes, hubR * 1.25, rimIn, Math.max(10, o.rp * 0.11));
  el('path', { d, 'fill-rule': 'evenodd', cls: `f${tone} s0`, 'stroke-width': sw, 'stroke-linejoin': 'round' }, rot);

  // gorge de jante et moyeu
  el('circle', { r: r1(rimIn + 4), fill: 'none', cls: 's0', 'stroke-width': sw * 1.4, opacity: 0.7 }, rot);
  el('circle', { r: r1(hubR), cls: `f${Math.min(5, tone + 1)} s0`, 'stroke-width': sw }, rot);
  el('circle', { r: r1(hubR * 0.45), cls: 'f0' }, rot);
  const bolts = 6;
  for (let i = 0; i < bolts; i++) {
    const a = (i / bolts) * TAU;
    el('circle', { cx: r1(Math.cos(a) * hubR * 0.74), cy: r1(Math.sin(a) * hubR * 0.74), r: r1(Math.max(2, hubR * 0.09)), cls: 'f0' }, rot);
  }
  // repère sur la jante (rend la rotation perceptible)
  if (o.mark !== false && o.spokes) {
    el('circle', { cx: r1(rimIn + (rRoot - rimIn) / 2 + 2), cy: 0, r: r1(Math.max(2.4, o.rp * 0.025)), cls: 'f4', opacity: 0.7 }, rot);
  }

  // Ombrage et reflet statiques
  if (o.shade !== false) {
    el('circle', { r: r1(rOut), fill: 'url(#gearShade)', 'pointer-events': 'none' }, g);
    const a1 = (200 * Math.PI) / 180, a2 = (285 * Math.PI) / 180, rr = rRoot - 3;
    el('path', {
      d: `M${r1(Math.cos(a1) * rr)} ${r1(Math.sin(a1) * rr)}A${r1(rr)} ${r1(rr)} 0 0 1 ${r1(Math.cos(a2) * rr)} ${r1(Math.sin(a2) * rr)}`,
      fill: 'none', cls: 's5', 'stroke-width': sw * 1.6, 'stroke-linecap': 'round', opacity: 0.35,
    }, g);
  }

  return {
    g, rot, rp: o.rp, n: o.n, cx: o.cx, cy: o.cy,
    set(angle) { rot.setAttribute('transform', `rotate(${(angle * 180 / Math.PI).toFixed(2)})`); },
  };
}

/**
 * Engrenage à partir d'une image détourée (le rouage fourni).
 * o.img : { src, w, h, cx, cy, rp, toothDeg } en pixels de l'image :
 * centre, rayon primitif et angle d'une dent, pour caler l'engrènement.
 * Un disque noir derrière la roue rend ses jours noirs au début du récit.
 */
export function makeImageGear(parent, o) {
  const k = o.rp / o.img.rp;
  const g = el('g', { transform: `translate(${r1(o.cx)} ${r1(o.cy)})`, cls: 'gear gear-image' }, parent);
  const backing = el('circle', { r: r1(o.rp * 0.9), fill: '#000' }, g);
  const rot = el('g', {}, g);
  const inner = el('g', { transform: `rotate(${-o.img.toothDeg}) scale(${k.toFixed(5)}) translate(${-o.img.cx} ${-o.img.cy})` }, rot);
  el('image', { href: o.img.src, width: o.img.w, height: o.img.h, preserveAspectRatio: 'none' }, inner);
  return {
    g, rot, backing, rp: o.rp, n: o.n, cx: o.cx, cy: o.cy,
    set(angle) { rot.setAttribute('transform', `rotate(${(angle * 180 / Math.PI).toFixed(2)})`); },
  };
}

/**
 * Train d'engrenages : chaque roue est placée au contact de sa parente et calée
 * pour que les dents s'imbriquent. Retourne des roues avec un rapport et une phase.
 * spec: [{ id, rp, parent?, angleDeg?, cx?, cy?, spokes, tone }]
 */
export function gearTrain(parent, specs) {
  const out = {};
  for (const s of specs) {
    const n = Math.max(8, Math.round((TAU * s.rp) / PITCH));
    const rp = (n * PITCH) / TAU;
    let cx = s.cx, cy = s.cy, ratio = 1, phase0 = 0;
    if (s.parent) {
      const P = out[s.parent];
      const th = (s.angleDeg * Math.PI) / 180;
      const dist = P.rp + rp;
      cx = P.cx + Math.cos(th) * dist;
      cy = P.cy + Math.sin(th) * dist;
      ratio = -P.ratio * (P.n / n);
      // Dent de la parente au contact  <=>  creux de l'enfant au contact.
      const a = ((th - P.phase0) * P.n) / TAU;
      phase0 = th + Math.PI - (TAU / n) * (0.5 - a);
    }
    const gear = s.img ? makeImageGear(parent, { ...s, cx, cy, rp, n }) : makeGear(parent, { ...s, cx, cy, rp, n });
    out[s.id] = Object.assign(gear, { ratio, phase0 });
  }
  return out;
}
