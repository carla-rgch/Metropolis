// Définitions partagées : dégradés, motifs (fenêtres, cannelures, hachures), texture de bruit.
import { el } from '../svg.js';

/** Génère une petite tuile de bruit (grain d'impression) en PNG. */
export function noiseTile(size = 180, alpha = 46, seed = 7) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  let s = seed;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const v = (s >>> 16) & 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = alpha;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

function stop(parent, offset, color, opacity = 1) {
  return el('stop', { offset, 'stop-opacity': opacity, style: `stop-color:${color}` }, parent);
}

export function buildDefs(svg) {
  const defs = el('defs', {}, svg);

  // Lueur juste au-dessus de la dalle (la ville devinée pendant le raccord)
  const sg = el('linearGradient', { id: 'slabGlow', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, style: 'stop-color:var(--t4)', 'stop-opacity': 0 }, sg);
  el('stop', { offset: 1, style: 'stop-color:var(--t4)', 'stop-opacity': 0.22 }, sg);

  // Ciel / profondeur : noir en bas (machines), clair en haut (ville luxueuse).
  const sky = el('linearGradient', { id: 'skyGrad', gradientUnits: 'userSpaceOnUse', x1: 0, y1: -2600, x2: 0, y2: 6400 }, defs);
  stop(sky, 0, 'var(--sky3)');
  stop(sky, 0.30, 'var(--sky3)');
  stop(sky, 0.43, 'var(--sky2)');
  stop(sky, 0.60, 'var(--sky1)');
  stop(sky, 0.76, 'var(--sky0)');
  stop(sky, 1, 'var(--sky0)');

  // Faisceaux de lumière issus du haut (écho des rayons de l'affiche).
  const beam = el('radialGradient', { id: 'beamGrad', gradientUnits: 'userSpaceOnUse', cx: 1000, cy: 250, r: 3600 }, defs);
  stop(beam, 0, 'var(--t5)', 0.75);
  stop(beam, 0.35, 'var(--t5)', 0.28);
  stop(beam, 1, 'var(--t4)', 0);

  // Ombrage des engrenages (statique, ne tourne pas avec la pièce).
  const gs = el('radialGradient', { id: 'gearShade', cx: 0.36, cy: 0.3, r: 0.78 }, defs);
  stop(gs, 0, 'var(--t5)', 0.22);
  stop(gs, 0.42, 'var(--t3)', 0);
  stop(gs, 1, 'var(--t0)', 0.62);

  // Volume cylindrique (pistons, tours rondes, tuyaux verticaux).
  const cyl = el('linearGradient', { id: 'cylShade', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  stop(cyl, 0, 'var(--t0)');
  stop(cyl, 0.22, 'var(--t2)');
  stop(cyl, 0.38, 'var(--t4)');
  stop(cyl, 0.55, 'var(--t2)');
  stop(cyl, 1, 'var(--t0)');

  const cylH = el('linearGradient', { id: 'cylShadeH', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  stop(cylH, 0, 'var(--t0)');
  stop(cylH, 0.3, 'var(--t4)');
  stop(cylH, 0.55, 'var(--t2)');
  stop(cylH, 1, 'var(--t0)');

  // Halo autour des cadrans et lampes.
  const glow = el('radialGradient', { id: 'glow' }, defs);
  stop(glow, 0, 'var(--t5)', 0.55);
  stop(glow, 1, 'var(--t5)', 0);

  // Lumière de la scène des machines (éclaire le centre, laisse les bords dans le noir).
  const pool = el('radialGradient', { id: 'pool', gradientUnits: 'userSpaceOnUse', cx: 1000, cy: 4900, r: 1300 }, defs);
  stop(pool, 0, 'var(--t3)', 0.32);
  stop(pool, 0.5, 'var(--t2)', 0.12);
  stop(pool, 1, 'var(--t0)', 0);

  // Sol de la salle des machines : éclairé près de la machine, sombre au premier plan.
  const floor = el('linearGradient', { id: 'floorGrad', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 5500, x2: 0, y2: 6250 }, defs);
  stop(floor, 0, 'var(--t3)');
  stop(floor, 0.45, 'var(--t2)');
  stop(floor, 1, 'var(--t0)');

  // Façades : ombre d'angle.
  const side = el('linearGradient', { id: 'sideShade', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  stop(side, 0, 'var(--t0)', 0);
  stop(side, 1, 'var(--t0)', 0.65);

  // Brume de la ville (pâle, plus dense vers le haut : profondeur atmosphérique du film)
  const fog = el('linearGradient', { id: 'cityFog', gradientUnits: 'userSpaceOnUse', x1: 0, y1: -1500, x2: 0, y2: 3700 }, defs);
  stop(fog, 0, 'var(--t5)', 0.55);
  stop(fog, 0.6, 'var(--t4)', 0.18);
  stop(fog, 1, 'var(--t3)', 0);

  // Brume verticale (les bâtiments s'estompent vers le bas dans les vues larges).
  const haze = el('linearGradient', { id: 'hazeUp', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  stop(haze, 0, 'var(--t0)', 0);
  stop(haze, 1, 'var(--t0)', 0.75);

  // ---- Motifs ----
  const pat = (id, w, h, extra = {}) =>
    el('pattern', { id, width: w, height: h, patternUnits: 'userSpaceOnUse', ...extra }, defs);

  // Fenêtres sombres en grille
  let p = pat('winGrid', 14, 18);
  el('rect', { x: 3, y: 3, width: 8, height: 11, cls: 'f0', opacity: 0.8 }, p);
  el('rect', { x: 0, y: 0, width: 1.4, height: 18, cls: 'f4', opacity: 0.25 }, p);
  // Fenêtres en bandes verticales (immeubles de bureaux)
  p = pat('winStrip', 16, 44);
  el('rect', { x: 5, y: 4, width: 6, height: 36, cls: 'f0', opacity: 0.8 }, p);
  // Fenêtres éclairées (quartiers hauts)
  p = pat('winLit', 13, 17);
  el('rect', { x: 3, y: 3, width: 7, height: 10, cls: 'f4', opacity: 0.8 }, p);
  // Fenêtres cintrées (espaces luxueux)
  p = pat('winArch', 34, 64);
  el('path', { d: 'M8 58V22a9 9 0 0 1 18 0V58z', cls: 'f5', opacity: 0.8 }, p);
  el('path', { d: 'M17 13V58', cls: 's2', 'stroke-width': 1.2 }, p);
  // Cannelures Art déco
  p = pat('ribs', 14, 40);
  el('rect', { x: 0, y: 0, width: 3, height: 40, cls: 'f0', opacity: 0.55 }, p);
  el('rect', { x: 5, y: 0, width: 1.2, height: 40, cls: 'f4', opacity: 0.35 }, p);
  // Hachures (ombres gravées)
  p = pat('hatch', 9, 9, { patternTransform: 'rotate(35)' });
  el('rect', { x: 0, y: 0, width: 1.6, height: 9, cls: 'f0', opacity: 0.55 }, p);
  // Plaques rivetées de la machine
  p = pat('plates', 120, 90);
  el('path', { d: 'M0 .5H120M.5 0V90', cls: 's0', 'stroke-width': 3, fill: 'none', opacity: 0.8 }, p);
  for (let i = 0; i < 4; i++) el('circle', { cx: 12 + i * 32, cy: 9, r: 2.6, cls: 'f3', opacity: 0.55 }, p);

  // Texture du mur (bruit) — tuile générée
  p = pat('wallNoise', 180, 180);
  el('image', { href: noiseTile(180, 70, 21), width: 180, height: 180 }, p);

  // Projecteur sur le mur, centré sur l'affiche
  const spot = el('radialGradient', { id: 'wallSpot', gradientUnits: 'userSpaceOnUse', cx: 1000, cy: 900, r: 900 }, defs);
  stop(spot, 0, '#fff1d2', 0.07);
  stop(spot, 0.6, '#fff1d2', 0);
  stop(spot, 1, '#fff1d2', 0);

  return defs;
}
