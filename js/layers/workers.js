// Calque « ouvriers » : silhouettes anonymes vues de dos, chacune actionnant
// un volant à manivelle et un levier. Un seul symbole animé, instancié par <use> :
// tous les gestes sont donc strictement synchronisés, au rythme de l'angle maître.
import { el, r1, rng } from '../svg.js';

// Ouvrier de profil, tourné vers la droite ; le volant est monté sur le flanc du pupitre.
const SH = { x: 2, y: -110 };                 // épaule
const WHEEL = { x: 44, y: -88, r: 27, crank: 23 };
const HIP = { x: -2, y: -64 };
const ARM = 27; // longueur bras / avant-bras

function ik(S, H, outward) {
  let dx = H.x - S.x, dy = H.y - S.y;
  let d = Math.hypot(dx, dy);
  const max = ARM * 2 - 0.5;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; H = { x: S.x + dx, y: S.y + dy }; }
  const h = Math.sqrt(Math.max(0, ARM * ARM - (d / 2) ** 2));
  const mx = S.x + dx / 2, my = S.y + dy / 2;
  let nx = -dy / d, ny = dx / d;
  if (ny * outward < 0) { nx = -nx; ny = -ny; }
  return { E: { x: mx + nx * h, y: my + ny * h }, H };
}

export function buildWorkers(world, defs) {
  // ---- symbole animé ----
  const sym = el('g', { id: 'worker' }, defs);
  // pupitre et volant
  el('path', { d: 'M30 0V-70L36 -78H60L64 -70V0Z', cls: 'f1 s0', 'stroke-width': 1.5 }, sym);
  el('rect', { x: 52, y: -74, width: 9, height: 6, cls: 'f4', opacity: 0.8 }, sym);
  const wheel = el('g', { transform: `translate(${WHEEL.x} ${WHEEL.y})` }, sym);
  const wheelRot = el('g', {}, wheel);
  el('circle', { r: WHEEL.r, fill: 'none', cls: 's0', 'stroke-width': 7 }, wheelRot);
  el('circle', { r: WHEEL.r, fill: 'none', cls: 's4', 'stroke-width': 3.5 }, wheelRot);
  el('path', { d: `M${-WHEEL.r} 0H${WHEEL.r}M0 ${-WHEEL.r}V${WHEEL.r}`, cls: 's0', 'stroke-width': 3 }, wheelRot);
  el('circle', { r: 4, cls: 'f4' }, wheelRot);
  el('circle', { cx: WHEEL.crank, cy: 0, r: 4.5, cls: 'f5' }, wheelRot);

  // bras arrière (plus sombre), puis corps, puis bras avant
  const armFar = el('polyline', { fill: 'none', cls: 's0', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, sym);
  const body = el('g', {}, sym);
  el('path', { d: 'M-8 -66L-16 0H-5L2 -38L8 0H19L8 -66Z', cls: 'f0' }, body); // jambes en appui
  const torso = el('g', {}, body);
  el('path', { d: 'M-9 -64C-12 -84 -10 -104 -4 -114C4 -118 12 -114 13 -106C14 -92 10 -78 9 -64Z', cls: 'f1 s0', 'stroke-width': 1.5 }, torso);
  el('path', { d: 'M-4 -114C4 -118 12 -114 13 -106', fill: 'none', cls: 's3', 'stroke-width': 2, opacity: 0.85 }, torso);
  el('circle', { cx: 4, cy: -125, r: 9.5, cls: 'f1' }, torso);
  el('path', { d: 'M-6 -126C-6 -138 12 -138 13 -127L22 -125L13 -122H-6Z', cls: 'f0' }, torso); // casquette, visière vers l'avant
  el('path', { d: 'M-9 -66H9', cls: 's0', 'stroke-width': 4 }, torso);
  const armNear = el('polyline', { fill: 'none', cls: 's1', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, sym);
  const armNearH = el('polyline', { fill: 'none', cls: 's3', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.75 }, sym);
  const hand = el('circle', { r: 5, cls: 'f2' }, sym);

  // ---- rangées (perspective : plus grandes et plus sombres au premier plan) ----
  const layer = el('g', { id: 'layer-workers' }, world);
  // sol
  el('rect', { x: -6000, y: 5500, width: 14000, height: 1500, fill: 'url(#floorGrad)' }, layer);
  let floor = '';
  for (let i = -24; i <= 24; i++) floor += `M${1000 + i * 60} 5500L${1000 + i * 420} 6500`;
  el('path', { d: floor, cls: 's0', 'stroke-width': 3, fill: 'none', opacity: 0.45 }, layer);

  const rand = rng(5);
  const rows = [
    { y: 5590, s: 0.86, gap: 108, x0: -120, x1: 2120 },
    { y: 5730, s: 1.0, gap: 124, x0: -220, x1: 2220 },
    { y: 5900, s: 1.2, gap: 150, x0: -360, x1: 2360 },
  ];
  rows.forEach((row, ri) => {
    const g = el('g', { cls: `worker-row row-${ri}` }, layer);
    const xs = [];
    for (let k = 0; 1000 + row.gap * (k + 0.9 + (ri % 2) * 0.5) <= row.x1; k++) {
      const off = row.gap * (k + 0.9 + (ri % 2) * 0.5);
      xs.push(1000 - off, 1000 + off);
    }
    for (const x of xs) {
      const flip = x > 1000 ? -1 : 1; // composition symétrique : chacun fait face à l'axe central
      el('use', { href: '#worker', transform: `translate(${r1(x + (rand() - 0.5) * 6)} ${row.y}) scale(${flip * row.s} ${row.s})` }, g);
    }
    // ombre portée devant la rangée
    el('rect', { x: -6000, y: row.y + 2, width: 14000, height: 16, cls: 'f0', opacity: 0.6 }, g);
  });

  return {
    layer,
    update(alpha) {
      // volant : deux tours par tour de l'engrenage héros
      const w = alpha * 2;
      wheelRot.setAttribute('transform', `rotate(${(w * 180 / Math.PI).toFixed(2)})`);
      const H = { x: WHEEL.x + Math.cos(w) * WHEEL.crank, y: WHEEL.y + Math.sin(w) * WHEEL.crank };
      // le buste accompagne l'effort
      const lean = 5 * Math.cos(w);
      torso.setAttribute('transform', `rotate(${lean.toFixed(2)} ${HIP.x} ${HIP.y})`);
      const la = lean * Math.PI / 180;
      const S = {
        x: HIP.x + (SH.x - HIP.x) * Math.cos(la) - (SH.y - HIP.y) * Math.sin(la),
        y: HIP.y + (SH.x - HIP.x) * Math.sin(la) + (SH.y - HIP.y) * Math.cos(la),
      };
      const a = ik(S, H, 1);
      const pts = `${S.x.toFixed(1)},${S.y.toFixed(1)} ${r1(a.E.x)},${r1(a.E.y)} ${r1(a.H.x)},${r1(a.H.y)}`;
      armNear.setAttribute('points', pts);
      armNearH.setAttribute('points', pts);
      armFar.setAttribute('points', `${(S.x - 3).toFixed(1)},${(S.y + 1).toFixed(1)} ${r1(a.E.x - 4)},${r1(a.E.y - 2)} ${r1(a.H.x)},${r1(a.H.y)}`);
      hand.setAttribute('cx', r1(a.H.x)); hand.setAttribute('cy', r1(a.H.y));
    },
  };
}
