// Textes lettrés d'après le titre de l'affiche, qui s'écrivent à la plume (ou à la bombe) :
//  - « 1 000 figurants… » juste au-dessus de la tête, pendant la pause de la remontée ;
//  - « Le film original a disparu… » incrusté dans le ciel, au-dessus de la ville achevée ;
// Les mêmes textes sont dans le HTML pour les lecteurs d'écran.
import { layout, draw } from './lettering.js';
import { setStyle } from './svg.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

function writer(canvas, lines, opts) {
  const g = canvas.getContext('2d');
  const lay = layout(lines, { leading: opts.leading || 1.6 });
  let start = null, shownAt = -1, w = 0, h = 0, dpr = 1, key = '';
  const self = {
    lay,
    resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = Math.max(2, Math.round(r.width * dpr)); h = Math.max(2, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; key = ''; }
    },
    // on = visible ; l'écriture démarre à la première apparition, et reprend si le texte a disparu
    draw(on, now, still) {
      if (!on) { if (start !== null && now - shownAt > 0.6) start = null; return; }
      shownAt = now;
      if (start === null) start = now;
      const r = canvas.getBoundingClientRect();
      if (Math.round(r.width * dpr) !== w || Math.round(r.height * dpr) !== h) self.resize();
      const tw = still ? 1e9 : now - start - (opts.delay || 0);
      const done = tw > lay.count * opts.step + 0.8;
      const k = `${w}x${h}|${done ? 'done' : tw.toFixed(3)}`;
      if (k === key) return;
      key = k;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      const size = Math.min(h / (lay.height + 0.7), (w * 0.94) / lay.width);
      const reveal = still ? null : (i) => clamp((tw - i * opts.step) / 0.15);
      if (opts.spray) spray(g, lay, w, h, size, opts, reveal, done ? 9 : tw);
      else {
        if (opts.glow) { g.shadowColor = opts.glow; g.shadowBlur = size * 0.35; }
        draw(g, lay, { cx: w / 2, cy: h / 2, size, fill: opts.fill, reveal });
        g.shadowBlur = 0;
      }
    },
  };
  return self;
}

// Effet bombe de peinture : halo pulvérisé, mouchetures autour des traits, coulures.
const buf = document.createElement('canvas'), bg = buf.getContext('2d');
const speck = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`;
    g.beginPath(); g.arc(r() * 256, r() * 256, 0.3 + r() * 1.1, 0, Math.PI * 2); g.fill();
  }
  return c;
})();
function spray(g, lay, w, h, size, opts, reveal, tw) {
  if (buf.width !== w || buf.height !== h) { buf.width = w; buf.height = h; }
  bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, w, h);
  draw(bg, lay, { cx: w / 2, cy: h / 2, size, fill: '#fff', reveal });
  // halo pulvérisé
  g.save();
  g.filter = `blur(${(size * 0.09).toFixed(1)}px)`;
  g.globalAlpha = 0.55; g.drawImage(buf, 0, 0);
  g.filter = `blur(${(size * 0.28).toFixed(1)}px)`;
  g.globalAlpha = 0.28; g.drawImage(buf, 0, 0);
  g.restore();
  // mouchetures limitées au voisinage des traits
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.85;
  g.fillStyle = g.createPattern(speck, 'repeat'); g.fillRect(0, 0, w, h);
  g.restore();
  // trait net
  g.drawImage(buf, 0, 0);
  // coulures sous quelques lettres
  g.save();
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  lay.chars.forEach((c, i) => {
    if (i % 4 !== 1) return;
    const p = reveal ? reveal(c.i) : 1;
    if (p < 1) return;
    const age = Math.max(0, tw - c.i * 0.03 - 0.3);
    const len = size * (0.25 + ((i * 37) % 10) / 14) * clamp(age / 1.6);
    if (len <= 0) return;
    const x = w / 2 + (c.x + 0.12 + ((i * 13) % 5) / 14) * size, y = h / 2 + (c.y + 0.5) * size - size * 0.04;
    g.lineWidth = size * 0.055;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + size * 0.01, y + len); g.stroke();
    g.beginPath(); g.arc(x + size * 0.01, y + len, size * 0.04, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  });
  g.restore();
  // teinte de la bombe
  g.save(); g.globalCompositeOperation = 'source-in'; g.fillStyle = opts.fill; g.fillRect(0, 0, w, h); g.restore();
}

export function createTitles() {
  const intro = document.getElementById('intro');
  const introTitle = intro.querySelector('.intro-title');
  const W0 = writer(intro.querySelector('canvas'), ['1927', 'Fritz Lang'],
    { fill: '#e0b863', glow: 'rgba(230,170,80,.35)', step: 0.06, delay: 0.05, leading: 1.5 });
  const crowd = document.getElementById('title-crowd');
  const recon = document.getElementById('title-recon');
  const W1 = writer(crowd.querySelector('canvas'), ['1 000 figurants filmés six fois', 'pour créer 6 000 silhouettes'],
    { fill: '#e8d6a6', glow: 'rgba(255,230,170,.3)', step: 0.013, delay: 0.02 });
  const W2 = writer(recon.querySelector('canvas'), ['Le film original a disparu.', 'La Cinémathèque a commandé', 'une reconstitution en 1970.'],
    { fill: '#140f08', glow: 'rgba(255,240,205,.75)', step: 0.01, delay: 0.03, leading: 1.55 });
  return {
    resize() { W0.resize(); W1.resize(); W2.resize(); },
    // ouverture : t = secondes depuis la fin du chargement (null : pas encore), out = 0..1 (défilement)
    intro(t, out, now, still) {
      if (t === null) { setStyle(intro, 'opacity', '0'); return; }
      const tin = still ? 1 : smooth(t / 1.6);
      setStyle(intro, 'opacity', (1 - smooth(out)).toFixed(3));
      setStyle(introTitle, '--in', tin.toFixed(3));
      W0.draw(out < 0.999 && (still || t > 1.2), now, still);
    },
    // a1, a2 : opacités (0..1) des deux textes
    update(a1, a2, now, still) {
      setStyle(crowd, 'opacity', smooth(a1).toFixed(3));
      W1.draw(a1 > 0.01, now, still);
      setStyle(recon, 'opacity', smooth(a2).toFixed(3));
      W2.draw(a2 > 0.01, now, still);
    },
  };
}
