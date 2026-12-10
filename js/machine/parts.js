// Pièces de la salle des machines. Les rouages et les bras sont les images fournies,
// utilisées telles quelles ; pistons, mur de la salle, cuves et plafond sont dessinés ici
// (aplats gris pour l'instant, textures à ajouter à la fin) avec un trait d'encre.
import { TAU, clamp, lerp, ink, rng } from './engine.js';

// Mesures des rouages fournis (détourés, 640 px) : dents, angle d'une dent, rayon primitif.
// T : dents ; p : angle d'une dent (rad) ; pitch/tip/root : rayons primitif, de tête et de pied
// en fraction de la demi-taille de l'image (mesurés sur les PNG fournis).
export const GEARS = {
  g1: { T: 59, p: 0.0406, pitch: 0.938, tip: 0.9862, root: 0.885, hub: 0.11 },
  g2: { T: 48, p: 0.0628, pitch: 0.9499, tip: 0.995, root: 0.9062, hub: 0.12 },
  g3: { T: 39, p: 0.1933, pitch: 0.9383, tip: 0.9938, root: 0.8875, hub: 0.1 },
  g4: { T: 12, p: 0.5197, pitch: 0.8719, tip: 0.9888, root: 0.7538, hub: 0 },
};
// Les dents n'ont pas la même hauteur d'une roue à l'autre : l'entraxe n'est donc pas la somme
// des rayons primitifs, mais la plus grande des sommes « tête + pied » (+ un léger jeu) ;
// sinon les dents de la grande roue mordent dans les petites.
export function meshDist(A, B) {
  const a = GEARS[A.k], b = GEARS[B.k];
  return Math.max(a.tip * A.S + b.root * B.S, a.root * A.S + b.tip * B.S) + 0.006 * (A.S + B.S);
}
export function gearTrain(m, specs) {
  const out = {};
  for (const sp of specs) {
    const inf = GEARS[sp.k];
    const sc = sp.scale ?? 1;
    const G = { ...sp, T: inf.T, p: inf.p, hub: inf.hub, scale: sc, S: sc * m * inf.T / inf.pitch, ratio: sp.ratio ?? 1, th0: sp.th0 ?? 0 };
    if (sp.parent) {
      const A = out[sp.parent];
      const phi = sp.phi * Math.PI / 180;
      const dist = meshDist(A, G);
      G.x = A.x + Math.cos(phi) * dist; G.y = A.y + Math.sin(phi) * dist;
      G.d = sp.d ?? A.d;
      const step = TAU / A.T;
      const delta = (((A.th0 + A.p - phi) % step) + step) % step;
      G.th0 = phi + Math.PI - delta * A.T / G.T - G.p - Math.PI / G.T;
      G.ratio = -A.ratio * A.T / G.T;
    }
    if (sp.axle) { const A = out[sp.axle]; G.x = A.x; G.y = A.y; G.ratio = A.ratio; }
    out[sp.id] = G;
  }
  return out;
}
// Roues qui se chevauchent sans s'engrener (même plan) : liste de paires fautives.
export function collisions(train, margin = 0.02) {
  const L = Object.values(train), bad = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const A = L[i], B = L[j];
    if (A.parent === B.id || B.parent === A.id || A.axle === B.id || B.axle === A.id) continue;
    const d = Math.hypot(A.x - B.x, A.y - B.y);
    const need = GEARS[A.k].tip * A.S + GEARS[B.k].tip * B.S;
    if (d < need * (1 + margin)) bad.push([A.id, B.id, Math.round(need - d)]);
  }
  return bad;
}

const circle = (p, x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); return p; };

/** Rouage (image fournie) ; flou de mouvement léger par images fantômes quand il tourne vite. */
export function drawGear(E, g, G, ang, omega, s) {
  const img = E.img[G.k], S = G.S;
  g.save();
  g.translate(G.x, G.y);
  const sweep = clamp(Math.abs(omega) * 0.045, 0, 0.05) * Math.sign(omega || 1);
  const ghosts = Math.abs(sweep) * S * s > 1.2 ? [[-sweep, 0.22], [-sweep * 0.5, 0.4]] : [];
  for (const [o, a] of ghosts) {
    g.globalAlpha = a;
    g.save(); g.rotate(ang + o); g.drawImage(img, -S, -S, 2 * S, 2 * S); g.restore();
  }
  g.globalAlpha = 1;
  g.save(); g.rotate(ang); g.drawImage(img, -S, -S, 2 * S, 2 * S);
  if (G.hub) {
    const r = S * G.hub;
    // axe : la roue est montée sur la paroi de la machine
    const axle = circle(new Path2D(), 0, 0, r * 0.42);
    E.metalFill(g, axle, -0.05); ink(g, axle, s, 1.2);
    const nut = circle(new Path2D(), 0, 0, r * 0.18);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fill(nut);
  }
  g.restore();
  g.restore();
}

/** Capsule (barre aux bouts arrondis) d'épaisseur variable entre deux points. */
export function capsule(ax, ay, bx, by, wa, wb = wa) {
  const a = Math.atan2(by - ay, bx - ax), n = a + Math.PI / 2;
  const p = new Path2D();
  p.moveTo(ax + Math.cos(n) * wa, ay + Math.sin(n) * wa);
  p.lineTo(bx + Math.cos(n) * wb, by + Math.sin(n) * wb);
  p.arc(bx, by, wb, n, n - Math.PI, true);
  p.lineTo(ax - Math.cos(n) * wa, ay - Math.sin(n) * wa);
  p.arc(ax, ay, wa, n + Math.PI, n, true);
  p.closePath();
  return p;
}

function rrect(p, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath();
  return p;
}

/**
 * Bielle-manivelle et piston. Le maneton est solidaire d'un rouage (angle th) ;
 * la crosse coulisse sur l'axe ; le cylindre est fixe.
 * P = { x, y (centre du rouage), r (rayon de manivelle), ax (axe, rad), L (bielle), rc, len }
 */
export function drawPiston(E, g, P, th, s) {
  const loc = th - P.ax;
  const px = Math.cos(loc) * P.r, py = Math.sin(loc) * P.r;
  const sx = px + Math.sqrt(Math.max(1, P.L * P.L - py * py));
  const rc = P.rc, c0 = P.L + P.r + rc * 1.6, c1 = c0 + P.len;
  g.save();
  g.translate(P.x, P.y); g.rotate(P.ax);

  // glissières
  const rails = new Path2D();
  rrect(rails, P.L - P.r - rc * 0.8, -rc * 0.95, c0 - (P.L - P.r - rc * 0.8), rc * 0.22, rc * 0.08);
  rrect(rails, P.L - P.r - rc * 0.8, rc * 0.73, c0 - (P.L - P.r - rc * 0.8), rc * 0.22, rc * 0.08);
  E.metalFill(g, rails, -0.25); ink(g, rails, s, 1.2);

  // cylindre (volume par dégradé local : la pièce ne tourne pas)
  const cyl = new Path2D(); rrect(cyl, c0, -rc, P.len, rc * 2, rc * 0.18);
  E.metalFill(g, cyl, 0.02);
  const cg = g.createLinearGradient(0, -rc, 0, rc);
  cg.addColorStop(0, 'rgba(0,0,0,.55)'); cg.addColorStop(0.3, 'rgba(255,250,240,.16)');
  cg.addColorStop(0.55, 'rgba(0,0,0,.08)'); cg.addColorStop(1, 'rgba(0,0,0,.7)');
  g.fillStyle = cg; g.fill(cyl);
  const fl = new Path2D();
  for (const u of [0, 0.5, 1]) rrect(fl, c0 + u * (P.len - rc * 0.35), -rc * 1.18, rc * 0.35, rc * 2.36, rc * 0.08);
  E.metalFill(g, fl, -0.08);
  const bolts = new Path2D();
  for (const u of [0, 0.5, 1]) for (const v of [-0.95, 0.95]) circle(bolts, c0 + u * (P.len - rc * 0.35) + rc * 0.175, v * rc, rc * 0.07);
  g.fillStyle = 'rgba(10,10,10,.85)'; g.fill(bolts);
  ink(g, cyl, s, 1.5); ink(g, fl, s, 1.2);
  // tige de piston
  const rod = new Path2D(); rrect(rod, sx, -rc * 0.18, c0 - sx + rc * 0.2, rc * 0.36, rc * 0.1);
  E.metalFill(g, rod, 0.18);
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(sx, -rc * 0.12, c0 - sx, rc * 0.07);
  ink(g, rod, s, 1.1);
  // crosse
  const cross = new Path2D(); rrect(cross, sx - rc * 0.55, -rc * 0.72, rc * 1.1, rc * 1.44, rc * 0.14);
  E.metalFill(g, cross, 0.04); ink(g, cross, s, 1.4);
  // bielle
  const con = capsule(px, py, sx, 0, rc * 0.3, rc * 0.24);
  E.metalFill(g, con, -0.04); ink(g, con, s, 1.4);
  const eyes = circle(circle(new Path2D(), px, py, rc * 0.16), sx, 0, rc * 0.14);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fill(eyes);
  // manivelle et maneton
  const arm = capsule(0, 0, px, py, rc * 0.62, rc * 0.4);
  E.metalFill(g, arm, -0.12); ink(g, arm, s, 1.4);
  const pin = circle(new Path2D(), px, py, rc * 0.2);
  E.metalFill(g, pin, 0.2); ink(g, pin, s, 1.2);
  g.restore();
  return { x: P.x + Math.cos(P.ax) * (c0 + P.len * 0.5), y: P.y + Math.sin(P.ax) * (c0 + P.len * 0.5), sx };
}

/** Grande cuve (réservoir) cerclée. */
export function drawTank(E, g, x, y0, y1, r, s) {
  const p = new Path2D();
  p.moveTo(x - r, y1); p.lineTo(x - r, y0 + r * 0.6); p.bezierCurveTo(x - r, y0 - r * 0.2, x + r, y0 - r * 0.2, x + r, y0 + r * 0.6);
  p.lineTo(x + r, y1); p.closePath();
  E.metalFill(g, p, -0.06, 0.9);
  const cg = g.createLinearGradient(x - r, 0, x + r, 0);
  cg.addColorStop(0, 'rgba(0,0,0,.7)'); cg.addColorStop(0.3, 'rgba(255,250,238,.18)'); cg.addColorStop(0.6, 'rgba(0,0,0,.1)'); cg.addColorStop(1, 'rgba(0,0,0,.75)');
  g.fillStyle = cg; g.fill(p);
  const bands = new Path2D();
  for (let y = y0 + r * 0.9; y < y1 - 30; y += 210) { bands.moveTo(x - r, y); bands.quadraticCurveTo(x, y + 24, x + r, y); }
  ink(g, bands, s, 1.3, 0.75);
  ink(g, p, s, 1.6);
}

/** Plafond à caissons (dessus de la ville souterraine). */
export function drawCeiling(E, g, x0, x1, y, h, s) {
  const p = new Path2D(); p.rect(x0, y - h * 3, x1 - x0, h * 3 + h);
  E.metalFill(g, p, -0.35, 1.1);
  const beams = new Path2D();
  for (let x = Math.ceil(x0 / 340) * 340; x < x1; x += 340) rrect(beams, x - 26, y - h * 3, 52, h * 3 + h * 1.25, 8);
  beams.rect(x0, y + h * 0.7, x1 - x0, h * 0.4);
  E.metalFill(g, beams, -0.12); ink(g, beams, s, 1.2);
  const lamps = new Path2D();
  for (let x = Math.ceil(x0 / 680) * 680 + 170; x < x1; x += 680) { lamps.moveTo(x, y + h * 1.1); lamps.lineTo(x, y + h * 2.2); circle(lamps, x, y + h * 2.35, 16); }
  ink(g, lamps, s, 1.4);
}



/** Mur du fond (salle de la machine) : sombre, strié de coulures de lumière verticales. */
export function drawBackWall(E, g, x0, y0, x1, y1, s, seed = 4) {
  const p = new Path2D(); p.rect(x0, y0, x1 - x0, y1 - y0);
  E.metalFill(g, p, -0.47);
  const r = rng(seed);
  for (let x = x0; x < x1; x += 40 + r() * 120) {
    const w = 12 + r() * 60, a = 0.03 + r() * 0.09;
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, `rgba(230,226,215,0)`); gr.addColorStop(0.25 + r() * 0.3, `rgba(230,226,215,${a})`); gr.addColorStop(1, 'rgba(230,226,215,0)');
    g.fillStyle = gr; g.fillRect(x, y0, w, y1 - y0);
  }
  const pil = new Path2D();
  for (let x = Math.ceil(x0 / 900) * 900; x < x1; x += 900) pil.rect(x - 70, y0, 140, y1 - y0);
  E.metalFill(g, pil, -0.38); ink(g, pil, s, 1, 0.5);
}


/** Bras fournis (image) : un levier tenu à deux mains, qui pivote autour du bas du levier. */
export const HANDS = { w: 944, h: 1245, px: 676, py: 1236 };         // bras + levier ; pivot = moyeu
export const WHEEL = { w: 445, h: 233, px: 222, py: 223 };          // demi-roue (moitié haute)
export function drawHands(g, img, x, y, h, angle, flip = false, alpha = 1) {
  const k = h / HANDS.h;
  g.save(); g.globalAlpha = alpha;
  g.translate(x, y); g.rotate(angle); if (flip) g.scale(-1, 1);
  g.drawImage(img, -HANDS.px * k, -HANDS.py * k, HANDS.w * k, HANDS.h * k);
  g.restore();
}

/** Tuyau : polyligne à coudes arrondis, volume cylindrique, brides boulonnées. */
export function drawPipe(E, g, P, s) {
  const w = P.w, pts = P.pts;
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) path.arcTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w * 1.3);
  path.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'butt';
  g.strokeStyle = '#262625'; g.lineWidth = w; g.stroke(path);
  g.translate(-w * 0.1, -w * 0.13);
  g.strokeStyle = '#5a5955'; g.lineWidth = w * 0.52; g.stroke(path);
  g.translate(-w * 0.11, -w * 0.12);
  g.strokeStyle = 'rgba(255,250,238,.2)'; g.lineWidth = w * 0.12; g.stroke(path);
  g.restore();
  g.save(); g.lineWidth = w; g.lineJoin = 'round'; E.texture(g, path, 0.9, false); g.restore();
  // brides : aux extrémités, aux coudes et le long des tronçons
  const fl = new Path2D();
  const flange = (x, y, ax) => {
    const c = Math.cos(ax), sn = Math.sin(ax), L = w * 0.72, T = w * 0.17;
    fl.moveTo(x - sn * L - c * T, y + c * L - sn * T);
    fl.lineTo(x + sn * L - c * T, y - c * L - sn * T);
    fl.lineTo(x + sn * L + c * T, y - c * L + sn * T);
    fl.lineTo(x - sn * L + c * T, y + c * L + sn * T);
    fl.closePath();
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const ax = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(L / 900));
    for (let k = 1; k < n; k++) flange(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, ax);
    if (i > 0) flange(x0 + Math.cos(ax) * w * 1.5, y0 + Math.sin(ax) * w * 1.5, ax);
    if (i < pts.length - 2) flange(x1 - Math.cos(ax) * w * 1.5, y1 - Math.sin(ax) * w * 1.5, ax);
  }
  E.metalFill(g, fl, -0.05); ink(g, fl, s, 1.1);
}

/** Vanne à volant posée sur un tuyau (x, y) ; renvoie le point d'où sort la fumée. */
export function drawValve(E, g, V, s, t) {
  const r = V.r, x = V.x, y = V.y;
  // corps
  const body = new Path2D(); rrect(body, x - r * 0.62, y - r * 0.55, r * 1.24, r * 1.1, r * 0.22);
  E.metalFill(g, body, -0.02);
  const bg = g.createLinearGradient(x - r * 0.62, 0, x + r * 0.62, 0);
  bg.addColorStop(0, 'rgba(0,0,0,.55)'); bg.addColorStop(0.35, 'rgba(255,250,240,.14)'); bg.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = bg; g.fill(body); ink(g, body, s, 1.3);
  // chapeau et tige
  const cap = new Path2D(); rrect(cap, x - r * 0.34, y - r * 0.95, r * 0.68, r * 0.42, r * 0.1);
  E.metalFill(g, cap, 0.05); ink(g, cap, s, 1.1);
  const stem = new Path2D(); rrect(stem, x - r * 0.07, y - r * 1.55, r * 0.14, r * 0.62, r * 0.04);
  E.metalFill(g, stem, 0.15); ink(g, stem, s, 0.9);
  // volant (face caméra), qui tourne lentement
  const wy = y - r * 1.62, rot = (V.spin || 0) * t;
  const wheel = new Path2D();
  wheel.arc(x, wy, r, 0, TAU); wheel.arc(x, wy, r * 0.8, 0, TAU, true);
  for (let i = 0; i < 5; i++) {
    const a = rot + i * TAU / 5, ca = Math.cos(a), sa = Math.sin(a), hw = r * 0.06;
    wheel.moveTo(x + ca * r * 0.16 - sa * hw, wy + sa * r * 0.16 + ca * hw);
    wheel.lineTo(x + ca * r * 0.84 - sa * hw, wy + sa * r * 0.84 + ca * hw);
    wheel.lineTo(x + ca * r * 0.84 + sa * hw, wy + sa * r * 0.84 - ca * hw);
    wheel.lineTo(x + ca * r * 0.16 + sa * hw, wy + sa * r * 0.16 - ca * hw);
    wheel.closePath();
  }
  g.fillStyle = '#4b4a47'; g.fill(wheel, 'nonzero'); E.texture(g, wheel, 0.9);
  ink(g, wheel, s, 1.1);
  const hub = circle(new Path2D(), x, wy, r * 0.2);
  E.metalFill(g, hub, 0.1); ink(g, hub, s, 1.1);
  // petite cheminée de purge (sortie de la fumée)
  const pur = new Path2D(); rrect(pur, x + r * 0.5, y - r * 1.05, r * 0.22, r * 0.62, r * 0.05);
  E.metalFill(g, pur, -0.1); ink(g, pur, s, 0.9);
  return { x: x + r * 0.61, y: y - r * 1.08 };
}
