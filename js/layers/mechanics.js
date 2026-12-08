// Calque « mécanique » : façade de la machine centrale, rouages, pistons, bielles,
// courroies, cadrans et tuyaux. Tout est piloté par un angle maître unique (alpha)
// pour que les gestes des ouvriers suivent le même rythme.
import { el, r1, TAU, rng, rectPath } from '../svg.js';
import { gearTrain, makeGear } from './gears.js';

export const HERO = { x: 1000, y: 5000 }; // l'engrenage du premier plan

// Rouage fourni, détouré : mesures en pixels de l'image (centre, rayon primitif
// entre pied et sommet des dents, angle d'une dent, rayon du trou central).
export const HERO_IMG = {
  src: 'assets/rouage.webp', w: 1000, h: 1006, cx: 500, cy: 503, rp: 433, toothDeg: 0.75, hole: 80,
};
/** Rayon du trou central du rouage, en unités monde. */
export const HERO_HOLE = (HERO_IMG.hole / HERO_IMG.rp) * 220;

function beltPath(c1, ra, c2, rb) {
  const dx = c2.x - c1.x, dy = c2.y - c1.y, d = Math.hypot(dx, dy);
  const phi = Math.atan2(dy, dx);
  const beta = Math.acos((ra - rb) / d);
  const P = (c, r, a) => `${r1(c.x + Math.cos(a) * r)} ${r1(c.y + Math.sin(a) * r)}`;
  const large1 = TAU - 2 * beta > Math.PI ? 1 : 0;
  const large2 = 2 * beta > Math.PI ? 1 : 0;
  return `M${P(c1, ra, phi + beta)}L${P(c2, rb, phi + beta)}A${r1(rb)} ${r1(rb)} 0 ${large2} 0 ${P(c2, rb, phi - beta)}` +
         `L${P(c1, ra, phi - beta)}A${r1(ra)} ${r1(ra)} 0 ${large1} 0 ${P(c1, ra, phi + beta)}Z`;
}

function pipe(parent, d, w, tone = 2) {
  const g = el('g', { cls: 'pipe' }, parent);
  el('path', { d, fill: 'none', cls: 's0', 'stroke-width': w + 6, 'stroke-linejoin': 'round' }, g);
  el('path', { d, fill: 'none', cls: `s${tone}`, 'stroke-width': w, 'stroke-linejoin': 'round' }, g);
  el('path', { d, fill: 'none', cls: 's4', 'stroke-width': Math.max(1.5, w * 0.16), opacity: 0.45, transform: `translate(${-w * 0.22} ${-w * 0.22})` }, g);
  return g;
}

function flange(parent, x, y, w, h) {
  el('rect', { x: r1(x - w / 2), y: r1(y - h / 2), width: r1(w), height: r1(h), cls: 'f3 s0', 'stroke-width': 2 }, parent);
}

function dial(parent, cx, cy, r) {
  const g = el('g', { transform: `translate(${cx} ${cy})` }, parent);
  el('circle', { r: r * 1.9, fill: 'url(#glow)', opacity: 0.35 }, g);
  el('circle', { r: r + 9, cls: 'f2 s0', 'stroke-width': 3 }, g);
  el('circle', { r, cls: 'f4 s0', 'stroke-width': 2 }, g);
  let ticks = '';
  for (let i = 0; i <= 12; i++) {
    const a = (135 + (270 * i) / 12) * Math.PI / 180;
    const r0 = i % 3 === 0 ? r * 0.68 : r * 0.8;
    ticks += `M${r1(Math.cos(a) * r0)} ${r1(Math.sin(a) * r0)}L${r1(Math.cos(a) * r * 0.92)} ${r1(Math.sin(a) * r * 0.92)}`;
  }
  el('path', { d: ticks, cls: 's0', 'stroke-width': 2.2, fill: 'none' }, g);
  const needle = el('path', { d: `M-3 6L0 ${-r * 0.82}L3 6Z`, cls: 'f0' }, g);
  el('circle', { r: 5, cls: 'f1' }, g);
  return needle;
}

export function buildMechanics(world) {
  const root = el('g', { id: 'layer-mechanics' }, world);
  const rand = rng(11);

  // --- Halle des machines : sol et machines lointaines (vues larges) ---
  const hall = el('g', { id: 'machine-hall' }, root);
  el('rect', { x: -6000, y: 4085, width: 14000, height: 3000, cls: 'f0' }, hall);
  for (let i = 0; i < 22; i++) {
    const x = -5600 + i * 520 + rand() * 60;
    if (x > -500 && x < 2400) continue;
    const h = 520 + rand() * 420, w = 300 + rand() * 160;
    const y = 5440 - h;
    el('path', { d: rectPath(x, y, w, h) + rectPath(x + w * 0.15, y - 60, w * 0.7, 60), cls: 'f1 s0', 'stroke-width': 4 }, hall);
    el('rect', { x, y, width: w, height: h, fill: 'url(#ribs)', opacity: 0.6 }, hall);
    const gr = 70 + rand() * 60;
    el('circle', { cx: x + w / 2, cy: y + h * 0.45, r: gr, cls: 'f2 s0', 'stroke-width': 5, opacity: 0.8 }, hall);
    el('circle', { cx: x + w / 2, cy: y + h * 0.45, r: gr * 0.3, cls: 'f0' }, hall);
    for (let k = 0; k < 3; k++) el('rect', { x: x + 20 + k * (w - 40) / 2 - 9, y: y - 260 - rand() * 200, width: 18, height: 280, fill: 'url(#cylShade)' }, hall);
  }

  // --- Façade monumentale derrière les rouages ---
  const facade = el('g', { id: 'machine-facade' }, root);
  const fx0 = -120, fx1 = 2120;
  const fPath =
    rectPath(fx0, 4400, fx1 - fx0, 1040) +
    rectPath(220, 4270, 1560, 140) +
    rectPath(520, 4170, 960, 110) +
    rectPath(800, 4090, 400, 90);
  el('path', { d: fPath, cls: 'f1 s0', 'stroke-width': 5 }, facade);
  el('path', { d: fPath, fill: 'url(#plates)', opacity: 0.85 }, facade);
  // pilastres cannelés
  for (const x of [-60, 120, 1800, 1980]) {
    el('rect', { x, y: 4300, width: 80, height: 1140, cls: 'f2 s0', 'stroke-width': 4 }, facade);
    el('rect', { x, y: 4300, width: 80, height: 1140, fill: 'url(#ribs)' }, facade);
    el('rect', { x: x - 10, y: 4280, width: 100, height: 30, cls: 'f3 s0', 'stroke-width': 3 }, facade);
  }
  // gradins décoratifs (Art déco)
  for (let i = 0; i < 5; i++) {
    const w = 1640 - i * 220;
    el('rect', { x: 1000 - w / 2, y: 4420 + i * 16, width: w, height: 6, cls: 'f3', opacity: 0.35 }, facade);
  }
  // lumière de scène
  el('rect', { x: -400, y: 3900, width: 2800, height: 2000, fill: 'url(#pool)' }, facade);

  // --- Tuyaux montants (ils deviendront les fondations de la ville) ---
  const pipes = el('g', { id: 'machine-pipes' }, root);
  const risers = [60, 260, 600, 760, 1240, 1400, 1740, 1940];
  const SLAB = 3700;
  const extensions = risers.map((x, i) => {
    const top = 4170 - (i % 2) * 40;
    pipe(pipes, `M${x} 4700V${top}`, 34, 2);
    for (let y = 4640; y > top + 30; y -= 150) flange(pipes, x, y, 52, 14);
    // prolongement : la conduite monte et devient un pilier de la ville
    const ext = el('rect', { x: x - 20, y: top, width: 40, height: 0, fill: 'url(#cylShade)', cls: 's0', 'stroke-width': 3 }, pipes);
    const cap = el('rect', { x: x - 30, y: top - 8, width: 60, height: 16, cls: 'f3 s0', 'stroke-width': 2, opacity: 0 }, pipes);
    return { ext, cap, top };
  });
  pipe(pipes, 'M-300 4560H60', 30, 2);
  pipe(pipes, 'M2300 4560H1940', 30, 2);
  pipe(pipes, 'M260 4620Q260 4700 340 4700H460', 26, 2);
  pipe(pipes, 'M1740 4620Q1740 4700 1660 4700H1540', 26, 2);

  // --- Roues d'arrière-plan (sombres, profondeur) ---
  const back = el('g', { id: 'gears-back' }, root);
  const backGears = [
    makeGear(back, { cx: 1640, cy: 4720, rp: 380, n: 62, spokes: 6, tone: 1 }),
    makeGear(back, { cx: 330, cy: 4760, rp: 330, n: 54, spokes: 5, tone: 1 }),
    makeGear(back, { cx: 1020, cy: 4540, rp: 240, n: 39, spokes: 6, tone: 1 }),
  ];
  const backRatios = [0.32, -0.38, 0.5];

  // --- Train d'engrenages principal (l'engrenage héros est « g0 ») ---
  const front = el('g', { id: 'gears-front' }, root);
  const train = gearTrain(front, [
    { id: 'g0', cx: HERO.x, cy: HERO.y, rp: 220, img: HERO_IMG },
    { id: 'g1', parent: 'g0', angleDeg: -38, rp: 128, spokes: 4, tone: 2 },
    { id: 'g2', parent: 'g0', angleDeg: 158, rp: 300, spokes: 6, tone: 2 },
    { id: 'g3', parent: 'g1', angleDeg: -92, rp: 80, spokes: 0, tone: 3 },
    { id: 'g4', parent: 'g0', angleDeg: 42, rp: 165, spokes: 5, tone: 2 },
    { id: 'g5', parent: 'g4', angleDeg: -14, rp: 105, spokes: 4, tone: 3 },
    { id: 'g6', parent: 'g2', angleDeg: -96, rp: 62, spokes: 0, tone: 3 },
    { id: 'g7', parent: 'g1', angleDeg: 14, rp: 92, spokes: 0, tone: 2 },
  ]);
  const gears = Object.values(train);

  // --- Bielle + piston vertical entraînés par g2 ---
  const g2 = train.g2, g4 = train.g4;
  const crankA = el('g', { id: 'crank-a' }, root);
  const cylAx = g2.cx, cylAtop = g2.cy - g2.rp - 700;
  el('rect', { x: cylAx - 34, y: cylAtop, width: 68, height: 210, fill: 'url(#cylShade)', cls: 's0', 'stroke-width': 3 }, crankA);
  flange(crankA, cylAx, cylAtop + 8, 90, 16);
  flange(crankA, cylAx, cylAtop + 202, 90, 16);
  const rodA = el('rect', { x: cylAx - 9, width: 18, fill: 'url(#cylShade)' }, crankA);
  const crossA = el('rect', { x: cylAx - 30, width: 60, height: 44, cls: 'f3 s0', 'stroke-width': 3 }, crankA);
  const connA = el('line', { cls: 's2', 'stroke-width': 22, 'stroke-linecap': 'round' }, crankA);
  const connAh = el('line', { cls: 's4', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.5 }, crankA);
  const pinA = el('circle', { r: 16, cls: 'f4 s0', 'stroke-width': 3 }, crankA);

  // --- Bielle + piston horizontal entraînés par g4 ---
  const crankB = el('g', { id: 'crank-b' }, root);
  const cylBy = g4.cy, cylBx = g4.cx + g4.rp + 360;
  el('rect', { x: cylBx, y: cylBy - 32, width: 220, height: 64, fill: 'url(#cylShadeH)', cls: 's0', 'stroke-width': 3 }, crankB);
  flange(crankB, cylBx + 6, cylBy, 16, 86);
  flange(crankB, cylBx + 214, cylBy, 16, 86);
  const rodB = el('rect', { y: cylBy - 8, height: 16, fill: 'url(#cylShadeH)' }, crankB);
  const crossB = el('rect', { y: cylBy - 26, width: 42, height: 52, cls: 'f3 s0', 'stroke-width': 3 }, crankB);
  const connB = el('line', { cls: 's2', 'stroke-width': 18, 'stroke-linecap': 'round' }, crankB);
  const pinB = el('circle', { r: 13, cls: 'f4 s0', 'stroke-width': 3 }, crankB);

  // --- Banc de pistons verticaux (haut de la machine) ---
  const bank = el('g', { id: 'piston-bank' }, root);
  const bankX = [830, 905, 1095, 1170];
  const bankRods = bankX.map((x, i) => {
    el('rect', { x: x - 26, y: 4200, width: 52, height: 170, fill: 'url(#cylShade)', cls: 's0', 'stroke-width': 3 }, bank);
    flange(bank, x, 4204, 66, 12);
    const rod = el('rect', { x: x - 8, y: 4370, width: 16, height: 120, fill: 'url(#cylShade)' }, bank);
    const head = el('rect', { x: x - 22, y: 4480, width: 44, height: 22, cls: 'f3 s0', 'stroke-width': 2 }, bank);
    return { rod, head, phase: i * Math.PI / 2 };
  });

  // --- Courroie entre g5 et une poulie haute ---
  const belt = el('g', { id: 'belt' }, root);
  const g5 = train.g5;
  const pulA = { x: g5.cx, y: g5.cy }, rA = 34;
  const pulB = { x: 1830, y: 4480 }, rB = 70;
  const bp = beltPath(pulA, rA, pulB, rB);
  el('path', { d: bp, fill: 'none', cls: 's0', 'stroke-width': 18 }, belt);
  el('path', { d: bp, fill: 'none', cls: 's2', 'stroke-width': 12 }, belt);
  const beltDash = el('path', { d: bp, fill: 'none', cls: 's4', 'stroke-width': 3, 'stroke-dasharray': '10 26', opacity: 0.7 }, belt);
  const pulleyB = el('g', { transform: `translate(${pulB.x} ${pulB.y})` }, belt);
  const pulleyRot = el('g', {}, pulleyB);
  el('circle', { r: rB, cls: 'f3 s0', 'stroke-width': 4 }, pulleyRot);
  el('circle', { r: rB - 12, cls: 'f1' }, pulleyRot);
  el('path', { d: `M${-rB + 12} 0H${rB - 12}M0 ${-rB + 12}V${rB - 12}`, cls: 's3', 'stroke-width': 9 }, pulleyRot);
  el('circle', { r: 14, cls: 'f4 s0', 'stroke-width': 2 }, pulleyRot);
  el('circle', { cx: pulA.x, cy: pulA.y, r: rA, cls: 'f3 s0', 'stroke-width': 3 }, belt);

  // --- Cadrans ---
  const dials = el('g', { id: 'dials' }, root);
  const needles = [
    dial(dials, 640, 4560, 54),
    dial(dials, 1000, 4300, 46),
    dial(dials, 1370, 4520, 40),
  ];

  // --- Rambarde au pied de la machine ---
  const rail = el('g', { id: 'machine-rail' }, root);
  el('rect', { x: -300, y: 5430, width: 2600, height: 22, cls: 'f2 s0', 'stroke-width': 3 }, rail);
  let posts = '';
  for (let x = -280; x < 2300; x += 70) posts += rectPath(x, 5450, 8, 44);
  el('path', { d: posts, cls: 'f1' }, rail);
  el('rect', { x: -300, y: 5490, width: 2600, height: 10, cls: 'f2' }, rail);

  return {
    root, train,
    /** Disque noir derrière le rouage : opaque au départ, il s'efface au dézoom. */
    heroBacking(o) { train.g0.backing.setAttribute('opacity', o.toFixed(3)); },
    /** Montée des conduites vers la dalle de la ville (scène 4). */
    grow(g) {
      for (const e of extensions) {
        const h = g * (e.top - SLAB);
        e.ext.setAttribute('y', r1(e.top - h));
        e.ext.setAttribute('height', r1(h));
        e.cap.setAttribute('y', r1(e.top - h - 8));
        e.cap.setAttribute('opacity', g > 0.02 ? 1 : 0);
      }
    },
    update(alpha) {
      for (const g of gears) g.set(g.phase0 + g.ratio * alpha);
      backGears.forEach((g, i) => g.set(backRatios[i] * alpha));
      pulleyRot.setAttribute('transform', `rotate(${((train.g5.ratio * alpha * rA / rB) * 180 / Math.PI).toFixed(2)})`);

      // bielle A (verticale)
      const aA = g2.phase0 + g2.ratio * alpha;
      const pr = g2.rp * 0.6;
      const px = g2.cx + Math.cos(aA) * pr, py = g2.cy + Math.sin(aA) * pr;
      const L = 560;
      const cyA = py - Math.sqrt(L * L - (px - cylAx) ** 2);
      crossA.setAttribute('y', r1(cyA - 22));
      rodA.setAttribute('y', r1(cylAtop + 200));
      rodA.setAttribute('height', r1(Math.max(0, cyA - (cylAtop + 200))));
      connA.setAttribute('x1', r1(cylAx)); connA.setAttribute('y1', r1(cyA));
      connA.setAttribute('x2', r1(px)); connA.setAttribute('y2', r1(py));
      connAh.setAttribute('x1', r1(cylAx - 5)); connAh.setAttribute('y1', r1(cyA));
      connAh.setAttribute('x2', r1(px - 5)); connAh.setAttribute('y2', r1(py));
      pinA.setAttribute('cx', r1(px)); pinA.setAttribute('cy', r1(py));

      // bielle B (horizontale)
      const aB = g4.phase0 + g4.ratio * alpha;
      const pr2 = g4.rp * 0.62;
      const qx = g4.cx + Math.cos(aB) * pr2, qy = g4.cy + Math.sin(aB) * pr2;
      const L2 = 330;
      const cxB = qx + Math.sqrt(L2 * L2 - (qy - cylBy) ** 2);
      crossB.setAttribute('x', r1(cxB - 21));
      rodB.setAttribute('x', r1(cxB));
      rodB.setAttribute('width', r1(Math.max(0, cylBx + 20 - cxB)));
      connB.setAttribute('x1', r1(cxB)); connB.setAttribute('y1', r1(cylBy));
      connB.setAttribute('x2', r1(qx)); connB.setAttribute('y2', r1(qy));
      pinB.setAttribute('cx', r1(qx)); pinB.setAttribute('cy', r1(qy));

      // banc de pistons : deux temps par tour de l'engrenage héros
      for (const b of bankRods) {
        const s = Math.sin(alpha * 2 + b.phase);
        const len = 70 + 50 * (0.5 + 0.5 * s);
        b.rod.setAttribute('height', r1(len));
        b.head.setAttribute('y', r1(4370 + len - 4));
      }

      // courroie
      beltDash.setAttribute('stroke-dashoffset', r1((alpha * train.g5.ratio * rA) % 36));

      // cadrans
      needles[0].setAttribute('transform', `rotate(${(-20 + 55 * Math.sin(alpha * 0.9)).toFixed(1)})`);
      needles[1].setAttribute('transform', `rotate(${(10 + 25 * Math.sin(alpha * 2 + 1)).toFixed(1)})`);
      needles[2].setAttribute('transform', `rotate(${(40 + 70 * Math.sin(alpha * 0.5 + 2)).toFixed(1)})`);
    },
  };
}
