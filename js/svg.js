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

/**
 * Interpolation cubique monotone (Fritsch–Carlson) : passe par chaque clé sans la dépasser,
 * vitesse continue (pas d'arrêt à chaque clé) ; deux clés égales font une vraie pause.
 * xs croissants ; renvoie la valeur en x.
 */
export function monotone(xs, ys, x) {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (i < n - 2 && x > xs[i + 1]) i++;
  const d = (k) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  const tan = (k) => {
    if (k === 0) return d(0);
    if (k === n - 1) return d(n - 2);
    const a = d(k - 1), b = d(k);
    if (a * b <= 0) return 0;
    const h0 = xs[k] - xs[k - 1], h1 = xs[k + 1] - xs[k];
    const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    return (w1 + w2) / (w1 / a + w2 / b);
  };
  const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h;
  const m0 = tan(i) * h, m1 = tan(i + 1) * h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * m1;
}

// n'écrit un style que s'il change (sinon le navigateur recalcule les styles à chaque image)
const styleCache = new WeakMap();
export function setStyle(el, prop, val) {
  let m = styleCache.get(el);
  if (!m) { m = new Map(); styleCache.set(el, m); }
  if (m.get(prop) === val) return;
  m.set(prop, val);
  el.style.setProperty(prop, val);
}
