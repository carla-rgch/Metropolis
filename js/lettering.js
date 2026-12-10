// Lettrage dessiné d'après le titre de l'affiche de Heinz Schulz-Neudamm (1926) :
// capitales anguleuses faites de traits en biseau (larges en bas, effilés en haut), O polygonal.
// Chaque lettre est une suite de traits ; un trait peut « s'écrire » progressivement, ce qui donne
// l'animation manuscrite. Aucun fichier de police : tout est tracé en canvas.
//
// Coordonnées d'une lettre : x vers la droite, y vers le haut, hauteur de capitale = 1.

const TOP = 0.1, BOT = 0.2;               // épaisseur d'un trait en haut et en bas de la lettre
const wAt = (y) => TOP + (BOT - TOP) * (1 - Math.min(1, Math.max(0, y)));

// Un trait = polyligne à épaisseur variable (jointures en onglet, comme les angles vifs de l'affiche).
// P : épaisseurs selon la hauteur (effet « gratte-ciel », larges en bas, effilées en haut)
function P(...a) {
  const pts = [];
  for (let i = 0; i < a.length; i += 2) pts.push([a[i], a[i + 1], wAt(a[i + 1])]);
  return [{ pts }];
}
// barre horizontale en biseau : épaisse à gauche, pointue à droite
const B = (x0, y, x1, w0 = 0.15, w1 = 0.04) => [{ pts: [[x0, y, w0], [x1, y, w1]] }];
// trait libre avec épaisseurs données
const S = (x0, y0, x1, y1, w0, w1) => [{ pts: [[x0, y0, w0], [x1, y1, w1]] }];
// anneau polygonal (O, 0, C, G…) : n côtés de a0 à a1 (degrés, 0 = haut, sens horaire)
function R(cx, cy, rx, ry, n = 10, a0 = 0, a1 = 360, w = 0.16) {
  const pts = [], closed = a1 - a0 >= 360;
  const m = closed ? n : n + 1;
  for (let i = 0; i < m; i++) {
    const t = (a0 + (i * (a1 - a0)) / n) * Math.PI / 180;
    const y = cy + Math.cos(t) * ry;
    pts.push([cx + Math.sin(t) * rx, y, w * (0.8 + 0.4 * (1 - y))]);
  }
  return [{ pts, closed }];
}
const G = (w, ...parts) => ({ w, s: parts.flat() });

const GLYPHS = {
  A: G(0.66, P(0, 0, 0.33, 1, 0.66, 0), B(0.14, 0.36, 0.56, 0.1, 0.05)),
  B: G(0.58, P(0, 0, 0, 1), P(0, 1, 0.38, 1, 0.52, 0.86, 0.52, 0.66, 0.38, 0.53, 0, 0.53), P(0.38, 0.53, 0.58, 0.4, 0.58, 0.13, 0.44, 0, 0, 0)),
  C: G(0.62, R(0.34, 0.5, 0.33, 0.5, 8, 135, 405)),
  D: G(0.6, P(0, 0, 0, 1), P(0, 1, 0.32, 1, 0.58, 0.76, 0.58, 0.24, 0.32, 0, 0, 0)),
  E: G(0.54, P(0, 0, 0.02, 1), B(0.01, 0.99, 0.52, 0.13, 0.04), B(0.01, 0.52, 0.4, 0.11, 0.035), B(0, 0.02, 0.54, 0.15, 0.05)),
  F: G(0.52, P(0, 0, 0.02, 1), B(0.01, 0.99, 0.52, 0.13, 0.04), B(0.01, 0.52, 0.4, 0.11, 0.035)),
  G: G(0.66, R(0.34, 0.5, 0.33, 0.5, 8, 125, 400), B(0.38, 0.44, 0.67, 0.12, 0.12), P(0.66, 0.44, 0.66, 0.04)),
  H: G(0.6, P(0, 0, 0.01, 1), P(0.58, 0, 0.57, 1), B(0, 0.5, 0.58, 0.11, 0.08)),
  I: G(0.22, S(0.08, 0, 0.13, 1, 0.22, 0.08)),
  J: G(0.48, P(0.46, 1, 0.46, 0.2, 0.32, 0, 0.12, 0, 0, 0.16)),
  K: G(0.6, P(0, 0, 0, 1), P(0.58, 1, 0.04, 0.42), P(0.2, 0.6, 0.6, 0)),
  L: G(0.5, P(0, 0, 0.03, 1), B(0, 0.02, 0.52, 0.16, 0.03)),
  M: G(0.84, P(0, 0, 0.14, 1, 0.42, 0.22, 0.7, 1, 0.84, 0)),
  N: G(0.62, P(0, 0, 0.05, 1, 0.58, 0, 0.62, 1)),
  O: G(0.68, R(0.34, 0.5, 0.33, 0.5, 10)),
  P: G(0.56, P(0, 0, 0.01, 1), P(0.01, 1, 0.38, 1, 0.55, 0.85, 0.55, 0.62, 0.38, 0.47, 0.01, 0.47)),
  Q: G(0.7, R(0.34, 0.5, 0.33, 0.5, 10), S(0.42, 0.22, 0.72, -0.1, 0.14, 0.05)),
  R: G(0.6, P(0, 0, 0.01, 1), P(0.01, 1, 0.38, 1, 0.55, 0.85, 0.55, 0.62, 0.38, 0.47, 0.01, 0.47), P(0.26, 0.47, 0.6, 0)),
  S: G(0.56, P(0.54, 0.86, 0.4, 1, 0.12, 1, 0, 0.86, 0, 0.64, 0.12, 0.53, 0.42, 0.49, 0.56, 0.37, 0.56, 0.13, 0.42, 0, 0.12, 0, 0, 0.13)),
  T: G(0.62, B(0, 0.99, 0.64, 0.14, 0.03), P(0.25, 1, 0.28, 0)),
  U: G(0.6, P(0, 1, 0, 0.2, 0.15, 0, 0.44, 0, 0.59, 0.2, 0.59, 1)),
  V: G(0.64, P(0, 1, 0.32, 0, 0.64, 1)),
  W: G(0.9, P(0, 1, 0.22, 0, 0.45, 0.72, 0.68, 0, 0.9, 1)),
  X: G(0.62, P(0, 1, 0.62, 0), P(0.62, 1, 0, 0)),
  Y: G(0.62, P(0, 1, 0.31, 0.48), P(0.62, 1, 0.31, 0.48, 0.31, 0)),
  Z: G(0.58, B(0, 0.99, 0.56, 0.13, 0.05), P(0.56, 1, 0, 0), B(0, 0.02, 0.58, 0.15, 0.04)),
  0: G(0.56, R(0.28, 0.5, 0.27, 0.5, 8)),
  1: G(0.34, P(0.04, 0.8, 0.26, 1), P(0.26, 1, 0.27, 0)),
  2: G(0.56, P(0, 0.82, 0.13, 1, 0.42, 1, 0.55, 0.85, 0.55, 0.64, 0, 0), B(0, 0.02, 0.58, 0.15, 0.04)),
  3: G(0.56, P(0, 0.88, 0.13, 1, 0.42, 1, 0.54, 0.86, 0.54, 0.64, 0.4, 0.52, 0.16, 0.52), P(0.4, 0.52, 0.56, 0.38, 0.56, 0.13, 0.43, 0, 0.13, 0, 0, 0.13)),
  4: G(0.6, P(0.44, 0, 0.44, 1, 0, 0.32), B(0, 0.32, 0.62, 0.11, 0.05)),
  5: G(0.56, B(0.06, 0.99, 0.55, 0.12, 0.04), P(0.06, 1, 0.03, 0.56, 0.42, 0.58, 0.56, 0.42, 0.56, 0.14, 0.42, 0, 0.12, 0, 0, 0.13)),
  6: G(0.56, P(0.5, 0.92, 0.38, 1, 0.14, 1, 0, 0.82, 0, 0.18, 0.14, 0, 0.42, 0, 0.56, 0.14, 0.56, 0.4, 0.42, 0.54, 0.1, 0.54)),
  7: G(0.56, B(0, 0.99, 0.56, 0.13, 0.08), P(0.56, 1, 0.16, 0)),
  8: G(0.56, P(0.28, 0.53, 0.06, 0.62, 0.04, 0.88, 0.16, 1, 0.4, 1, 0.52, 0.88, 0.5, 0.62, 0.28, 0.53, 0.02, 0.42, 0, 0.14, 0.14, 0, 0.42, 0, 0.56, 0.14, 0.54, 0.42, 0.28, 0.53)),
  9: G(0.56, P(0.06, 0.08, 0.18, 0, 0.42, 0, 0.56, 0.18, 0.56, 0.82, 0.42, 1, 0.14, 1, 0, 0.86, 0, 0.6, 0.14, 0.46, 0.46, 0.46)),
  '.': G(0.22, S(0.1, 0.0, 0.1, 0.13, 0.15, 0.15)),
  ',': G(0.22, S(0.12, 0.12, 0.02, -0.16, 0.15, 0.04)),
  '’': G(0.2, S(0.13, 1.02, 0.05, 0.72, 0.14, 0.04)),
  "'": G(0.2, S(0.13, 1.02, 0.05, 0.72, 0.14, 0.04)),
  '-': G(0.36, B(0.02, 0.45, 0.34, 0.09, 0.06)),
  ' ': G(0.34),
};
const ACC = {
  acute: S(0.2, 1.13, 0.42, 1.36, 0.13, 0.04),
  grave: S(0.36, 1.13, 0.14, 1.36, 0.13, 0.04),
  circ: [{ pts: [[0.1, 1.13, 0.11], [0.27, 1.34, 0.05], [0.44, 1.13, 0.11]] }],
  cedil: S(0.32, 0.0, 0.22, -0.22, 0.1, 0.04),
};
const COMPOSE = {
  É: ['E', 'acute'], È: ['E', 'grave'], Ê: ['E', 'circ'], À: ['A', 'grave'], Â: ['A', 'circ'],
  Ç: ['C', 'cedil'], Ô: ['O', 'circ'], Î: ['I', 'circ', -0.12], Û: ['U', 'circ'], Ù: ['U', 'grave'],
};
function glyph(ch) {
  const C = ch.toUpperCase();
  if (GLYPHS[C]) return GLYPHS[C];
  const c = COMPOSE[C];
  if (c) {
    const base = GLYPHS[c[0]], dx = (base.w - 0.54) / 2 + (c[2] || 0);
    return { w: base.w, s: [...base.s, ...ACC[c[1]].map((st) => ({ pts: st.pts.map(([x, y, w]) => [x + dx, y, w]) }))] };
  }
  return GLYPHS[' '];
}

const TRACK = 0.14;   // espace entre les lettres
// Met en page des lignes : renvoie les traits en unités « hauteur de capitale », centrés.
export function layout(lines, { leading = 1.55 } = {}) {
  const out = [];
  let k = 0;
  const widths = lines.map((l) => [...l].reduce((a, ch) => a + glyph(ch).w + TRACK, -TRACK));
  const maxW = Math.max(...widths);
  lines.forEach((line, li) => {
    let x = -widths[li] / 2;
    const y0 = (li - (lines.length - 1) / 2) * leading;    // centre de la ligne (vers le bas)
    for (const ch of line) {
      const g = glyph(ch);
      if (g.s.length) out.push({ i: k++, line: li, x, y: y0, s: g.s });
      x += g.w + TRACK;
    }
  });
  return { chars: out, count: k, width: maxW, height: (lines.length - 1) * leading + 1 };
}

// Contour d'un trait (polyligne à épaisseur variable), tronqué à la fraction p de sa longueur
// (écriture), coupé net sur la ligne de base et la ligne de capitale.
function outline(st, p) {
  let pts = st.pts;
  const closed = st.closed && p >= 1;
  if (st.closed && !closed) pts = [...pts, pts[0]];
  // longueur et troncature
  if (p < 1) {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const cut = L[L.length - 1] * p, out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      if (L[i] <= cut) { out.push(pts[i]); continue; }
      const t = (cut - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
      const a = pts[i - 1], b = pts[i];
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      break;
    }
    pts = out;
    if (pts.length < 2 || cut < 0.01) return null;
  }
  const n = pts.length, Lft = [], Rgt = [];
  const segN = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-6; return [-dy / l, dx / l, dx / l, dy / l]; };
  for (let i = 0; i < n; i++) {
    const prev = closed ? pts[(i - 1 + n) % n] : pts[i - 1], next = closed ? pts[(i + 1) % n] : pts[i + 1];
    let [x, y, w] = pts[i];
    let nx, ny;
    if (prev && next) {
      const a = segN(prev, pts[i]), b = segN(pts[i], next);
      nx = a[0] + b[0]; ny = a[1] + b[1];
      const l = Math.hypot(nx, ny) || 1e-6; nx /= l; ny /= l;
      const m = 1 / Math.max(0.4, nx * a[0] + ny * a[1]);   // onglet (limité)
      w *= m;
    } else {
      const a = prev ? segN(prev, pts[i]) : segN(pts[i], next);
      nx = a[0]; ny = a[1];
      // extrémités prolongées (pour être recoupées net)
      const ext = (prev ? 1 : -1) * w * 0.5;
      x += a[2] * ext; y += a[3] * ext;
    }
    Lft.push([x + nx * w / 2, y + ny * w / 2]);
    Rgt.push([x - nx * w / 2, y - ny * w / 2]);
  }
  if (closed) return { rings: [Lft, Rgt.reverse()] };
  let poly = [...Lft, ...Rgt.reverse()];
  const ys = st.pts.map((q) => q[1]);
  if (Math.min(...ys) >= -0.001 && Math.max(...ys) <= 1.001) {
    poly = clip(poly, ([, yy]) => yy);
    poly = clip(poly, ([, yy]) => 1 - yy);
  }
  return { rings: [poly] };
}
// Sutherland-Hodgman : garde la partie où val(point) >= 0
function clip(poly, val) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const va = val(a), vb = val(b);
    if (va >= 0) out.push(a);
    if ((va >= 0) !== (vb >= 0)) {
      const t = va / (va - vb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

// Dessine une mise en page. size = hauteur de capitale (px) ; (cx, cy) = centre.
// reveal(i) -> progression [0..1] du caractère i (écriture trait après trait) ; null = tout visible.
export function draw(g, lay, { cx, cy, size, fill = '#fff', reveal = null }) {
  g.save();
  g.translate(cx, cy);
  g.scale(size, size);
  g.fillStyle = fill;
  for (const c of lay.chars) {
    const p = reveal ? reveal(c.i) : 1;
    if (p <= 0) continue;
    const n = c.s.length;
    for (let k = 0; k < n; k++) {
      const q = Math.min(1, Math.max(0, p * n - k));
      if (q <= 0) break;
      const o = outline(c.s[k], q);
      if (!o) continue;
      g.beginPath();
      for (const ring of o.rings) {
        if (ring.length < 3) continue;
        ring.forEach(([x, y], j) => (j ? g.lineTo : g.moveTo).call(g, c.x + x, c.y + 0.5 - y));
        g.closePath();
      }
      g.fill(o.rings.length > 1 ? 'evenodd' : 'nonzero');
    }
  }
  g.restore();
}
