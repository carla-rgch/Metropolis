// Petits utilitaires SVG partagés par les calques.
export const NS = 'http://www.w3.org/2000/svg';

/** Crée un élément SVG. `cls` devient l'attribut class ; null/undefined sont ignorés. */
export function el(tag, attrs = {}, parent = null) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    n.setAttribute(k === 'cls' ? 'class' : k, v);
  }
  if (parent) parent.appendChild(n);
  return n;
}

export const r1 = (n) => Math.round(n * 10) / 10;
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
/** Progression locale de p entre a et b, adoucie. */
export const seg = (p, a, b) => smooth((p - a) / (b - a));

/** Générateur pseudo-aléatoire déterministe (les dessins restent identiques d'une visite à l'autre). */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/** Chemin d'un rectangle (pour combiner plusieurs formes en un seul <path>). */
export const rectPath = (x, y, w, h) => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}z`;

/** Chemin d'un cercle. */
export const circlePath = (cx, cy, r) =>
  `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0z`;
