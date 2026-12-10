// Moteur canvas de la partie 1 (salle des machines) : calques, caméra en perspective,
// éclairage fixé à l'écran (la lumière ne tourne pas avec les pièces), ombres portées,
// profondeur de champ et flou de mouvement.

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Courbe très douce (départ et arrivée sans à-coup) : mouvements de caméra. */
export const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const seg = (p, a, b) => ease((p - a) / (b - a));
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function loadImages(map) {
  const out = {};
  return Promise.all(Object.entries(map).map(([k, src]) => new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { out[k] = im; res(); };
    im.onerror = rej;
    im.src = src;
  }))).then(() => out);
}

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Engine {
  constructor(canvas, img) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.img = img;
    this.layers = [mk(2, 2), mk(2, 2), mk(2, 2), mk(2, 2)];
    this.e1 = mk(2, 2); this.e2 = mk(2, 2); this.small = mk(2, 2); this.tiny = mk(2, 2); this.buf = [mk(2, 2), mk(2, 2)];
    this.cam = { x: 0, y: 0, c: 0, roll: 0, oy: 0 }; // oy : décentrement vertical de l'objectif (px)
    this.W = this.H = 2;
    this.soft = this._softSprite();
    this.tex = this.g.createPattern(this._metalTexture(), 'repeat'); // métal griffé (pièces dessinées)
  }

  resize(cssW, cssH, quality = 1) {
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cap = 2.3e6 * quality * quality;   // assez de définition pour rester net sur écran haute densité
    if (cssW * cssH * dpr * dpr > cap) dpr = Math.sqrt(cap / (cssW * cssH));
    const W = Math.max(2, Math.round(cssW * dpr)), H = Math.max(2, Math.round(cssH * dpr));
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H; this.dpr = dpr;
    this.cv.width = W; this.cv.height = H;
    for (const c of [...this.layers, this.e1, this.e2, ...this.buf]) { c.width = W; c.height = H; }
    this.small.width = Math.max(2, Math.round(W / 4)); this.small.height = Math.max(2, Math.round(H / 4));
    this.tiny.width = Math.max(2, Math.round(W / 12)); this.tiny.height = Math.max(2, Math.round(H / 12));
    // échelle de scène : une scène de référence 1920×1080 couvre l'écran
    this.K = Math.max(cssW / 1920, Math.min(cssH / 1080, cssW / 900)) * dpr;
  }

  /** Dimensions imposées (rendu secondaire en basse définition). */
  resizeTo(W, H, K, dpr) {
    if (W !== this.W || H !== this.H) {
      this.W = W; this.H = H; this.cv.width = W; this.cv.height = H;
      for (const c of [...this.layers, this.e1, this.e2]) { c.width = W; c.height = H; }
      this.small.width = Math.max(2, Math.round(W / 4)); this.small.height = Math.max(2, Math.round(H / 4));
      this.tiny.width = Math.max(2, Math.round(W / 12)); this.tiny.height = Math.max(2, Math.round(H / 12));
    }
    this.K = K; this.dpr = dpr;
  }

  /** Calque vierge. */
  layer(i) {
    const c = this.layers[i], g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
    g.clearRect(0, 0, this.W, this.H);
    return { c, g };
  }

  /** Échelle (px écran par unité monde) à la profondeur d. */
  scale(d) { return this.K / Math.max(0.002, d - this.cam.c); }

  /** Place le contexte dans le repère monde vu à la profondeur d ; renvoie l'échelle. */
  project(g, d) {
    const s = this.scale(d), cam = this.cam;
    const cr = Math.cos(cam.roll) * s, sr = Math.sin(cam.roll) * s;
    g.setTransform(cr, sr, -sr, cr, this.W / 2 + (cam.jx || 0), this.H / 2 + (cam.oy || 0) + (cam.jy || 0));
    g.translate(-cam.x, -cam.y);
    return s;
  }

  /** Position écran d'un point monde à la profondeur d. */
  toScreen(x, y, d) {
    const s = this.scale(d), cam = this.cam;
    const dx = (x - cam.x) * s, dy = (y - cam.y) * s;
    const c = Math.cos(cam.roll), si = Math.sin(cam.roll);
    return { x: this.W / 2 + dx * c - dy * si, y: this.H / 2 + (cam.oy || 0) + dx * si + dy * c, s };
  }

  /**
   * Éclairage d'un calque. Tout est calculé dans l'espace écran : une roue qui tourne
   * reçoit toujours la lumière du même côté. Arêtes éclairées / arêtes d'ombre obtenues
   * en comparant la silhouette à elle-même décalée vers la lumière.
   * L = { ux, uy (vers la lumière), bevel, rim, shd, hi, lo, lx, ly, pool:{x,y,r,a}, warm }
   */
  shade(c, L) {
    const W = this.W, H = this.H, g = c.getContext('2d');
    const b = L.bevel * (this.dpr || 1);
    const e1 = this.e1.getContext('2d'), e2 = this.e2.getContext('2d');
    for (const [e, k, col] of [[e1, -1, L.rimCol || 'rgb(255,244,222)'], [e2, 1.6, '#000']]) {
      e.setTransform(1, 0, 0, 1, 0, 0);
      e.globalCompositeOperation = 'copy'; e.globalAlpha = 1;
      e.drawImage(c, 0, 0);
      e.globalCompositeOperation = 'destination-out';
      e.drawImage(c, k * L.ux * b, k * L.uy * b);
      e.globalCompositeOperation = 'source-in';
      e.fillStyle = col; e.fillRect(0, 0, W, H);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const fx = L.lx - L.ux * Math.max(W, H) * 1.3, fy = L.ly - L.uy * Math.max(W, H) * 1.3;
    // dégradé directionnel (clair côté lumière, noir à l'opposé) et assombrissement général
    // fondus en un seul passage : noir a puis noir d  ≡  noir 1-(1-a)(1-d)
    const d = L.dark || 0, k = (a) => (1 - (1 - a) * (1 - d)).toFixed(3);
    const gr = g.createLinearGradient(L.lx, L.ly, fx, fy);
    const hiA = 1 - (1 - L.hi) * (1 - d), hiC = Math.round(255 * (1 - d) * L.hi / Math.max(1e-3, hiA)); // chaud, assombri
    gr.addColorStop(0, `rgba(${hiC},${Math.round(hiC * 238 / 255)},${Math.round(hiC * 210 / 255)},${hiA.toFixed(3)})`);
    gr.addColorStop(0.32, `rgba(0,0,0,${k(0)})`);
    gr.addColorStop(1, `rgba(0,0,0,${k(L.lo)})`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (const p of L.pools || []) {
      const r = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      r.addColorStop(0, p.col || `rgba(255,236,200,${p.a})`);
      r.addColorStop(1, 'rgba(255,236,200,0)');
      g.fillStyle = r; g.fillRect(0, 0, W, H);
    }
    g.globalAlpha = L.shd; g.drawImage(this.e2, 0, 0);
    g.globalAlpha = L.rim * 1.3; g.drawImage(this.e1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /** Dépose un calque sur la cible : ombre portée, flou de profondeur, opacité. */
  compose(dst, c, o = {}) {
    dst.setTransform(1, 0, 0, 1, 0, 0);
    dst.globalAlpha = o.alpha ?? 1;
    dst.globalCompositeOperation = o.op || 'source-over';
    if (o.blur) {
      const s = this.small, sg = s.getContext('2d');
      sg.setTransform(1, 0, 0, 1, 0, 0);
      sg.clearRect(0, 0, s.width, s.height);
      sg.imageSmoothingQuality = 'high';
      sg.drawImage(c, 0, 0, s.width, s.height);
      dst.imageSmoothingQuality = 'high';
      if (o.blurMix !== undefined) {
        dst.drawImage(c, 0, 0);
        dst.globalAlpha = (o.alpha ?? 1) * o.blurMix;
      }
      dst.drawImage(s, 0, 0, this.W, this.H);
    } else {
      if (o.shadow) {
        // ombre portée bon marché : silhouette réduite au 1/12 (déjà floue) puis agrandie,
        // au lieu d'un shadowBlur sur tout l'écran à chaque image
        const d = this.dpr || 1, t = this.tiny, tg = t.getContext('2d');
        tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'copy'; tg.globalAlpha = 1;
        tg.imageSmoothingQuality = 'high';
        tg.drawImage(c, 0, 0, t.width, t.height);
        tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#000'; tg.fillRect(0, 0, t.width, t.height);
        tg.globalCompositeOperation = 'source-over';
        const a = dst.globalAlpha;
        dst.globalAlpha = a * o.shadow.a;
        dst.imageSmoothingQuality = 'high';
        dst.drawImage(t, o.shadow.dx * d, o.shadow.dy * d, this.W, this.H);
        dst.globalAlpha = a;
      }
      dst.drawImage(c, 0, 0);
    }
    dst.globalAlpha = 1; dst.globalCompositeOperation = 'source-over';
  }

  /** Halo doux (vapeur, poussière, lueurs) pré-rendu. */
  _metalTexture() {
    const N = 384, c = mk(N, N), g = c.getContext('2d');
    const im = g.createImageData(N, N), d = im.data, r = rng(91);
    // bruit à deux échelles
    const lo = new Float32Array(25 * 25).map(() => r());
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * 24, fy = (y / N) * 24, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
      const a = lo[iy * 25 + ix], b = lo[iy * 25 + ix + 1], c2 = lo[(iy + 1) * 25 + ix], e = lo[(iy + 1) * 25 + ix + 1];
      const v = (a * (1 - tx) + b * tx) * (1 - ty) + (c2 * (1 - tx) + e * tx) * ty;
      const n = r(), k = (y * N + x) * 4;
      const dark = v < 0.42 ? (0.42 - v) * 1.6 : 0;
      const val = n > 0.5 ? 255 : 0;
      d[k] = d[k + 1] = d[k + 2] = val;
      d[k + 3] = Math.round(255 * Math.min(1, 0.05 + Math.abs(n - 0.5) * 0.16 + dark * (val ? 0 : 1)));
    }
    g.putImageData(im, 0, 0);
    // rayures
    for (let i = 0; i < 140; i++) {
      const x = r() * N, y = r() * N, a = r() * Math.PI, L = 10 + r() * 60;
      g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.22)';
      g.lineWidth = 0.6 + r() * 0.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
    return c;
  }

  _softSprite() {
    const c = mk(128, 128), g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  }

  /** Remplissage des pièces dessinées : aplat gris (textures à ajouter plus tard) + teinte. */
  metalFill(g, path, tone = 0) {
    const v = Math.round(clamp(92 + tone * 170, 18, 220));
    g.fillStyle = `rgb(${v},${v},${v - 2})`;
    g.fill(path, 'evenodd');
    this.texture(g, path);
  }
  // grain de métal usé (taches, rayures), fixé au monde : il suit la pièce
  texture(g, path, a = 0.85, fill = true) {
    const m = g.getTransform();
    this.tex.setTransform(new DOMMatrix().scale(1.4, 1.4));
    g.save(); g.globalAlpha *= a; g.fillStyle = this.tex; g.strokeStyle = this.tex;
    if (fill) g.fill(path, 'evenodd'); else g.stroke(path);
    g.restore(); g.setTransform(m);
  }
}

/** Trait d'encre (épaisseur constante à l'écran) : donne l'aspect dessiné. */
export function ink(g, path, s, w = 1.6, a = 0.85) {
  g.lineWidth = w / s * 1.6;
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = `rgba(6,6,6,${a})`;
  g.stroke(path);
}

/** Petit hachage stable pour varier les dessins sans aléa. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
