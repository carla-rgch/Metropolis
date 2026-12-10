// Composition de la salle des machines, en plans de profondeur (parallaxe au dézoom).
// Monde : x vers la droite, y vers le bas. d = profondeur (plus grand = plus loin).
// Chaque plan a ses trains de roues (engrenées entre elles), pistons, tuyaux et vannes.
// Le ton suit la profondeur : les plans proches sont sombres, les lointains plus clairs,
// les très grosses pièces du fond à peine perceptibles.
import { gearTrain } from './parts.js';

export const M = 6.68;           // pas des dents (unités monde) pour une roue d'échelle 1
export const DM = 3;             // plan principal (le rouage héros, l'intertitre dans son ajour)
const deg = Math.PI / 180;

const train = (specs, d) => gearTrain(M, specs.map((s) => ({ ...s, d })));

// ---- plan principal : train central (rouage héros) + deux trains de grosses roues sur les côtés ----
const MID = train([
  { id: 'A1', k: 'g1', x: 0, y: 0 },                    // rouage héros
  { id: 'A2', k: 'g2', parent: 'A1', phi: -28 },
  { id: 'A3', k: 'g3', parent: 'A1', phi: 158 },
  { id: 'A4', k: 'g4', parent: 'A1', phi: 62 },
  { id: 'A5', k: 'g1', parent: 'A2', phi: 28 },
  { id: 'A6', k: 'g3', parent: 'A2', phi: -96 },
  { id: 'A7', k: 'g2', parent: 'A3', phi: -128 },
  { id: 'A8', k: 'g1', parent: 'A3', phi: 118 },
  { id: 'A9', k: 'g4', parent: 'A7', phi: 175 },
  { id: 'A10', k: 'g3', parent: 'A5', phi: 92 },
  { id: 'A11', k: 'g2', parent: 'A6', phi: -150 },
  { id: 'A12', k: 'g4', parent: 'A5', phi: -38 },
  { id: 'A13', k: 'g2', parent: 'A8', phi: 200 },
  { id: 'A14', k: 'g3', parent: 'A10', phi: 125 },
  // grosses roues à gauche
  { id: 'L1', k: 'g1', x: -2320, y: -760, scale: 1.75 },
  { id: 'L2', k: 'g3', parent: 'L1', phi: 122, scale: 1.75 },
  { id: 'L3', k: 'g4', parent: 'L1', phi: -20, scale: 1.75 },
  // grosses roues à droite
  { id: 'R1', k: 'g2', x: 2280, y: 820, scale: 1.6 },
  { id: 'R2', k: 'g4', parent: 'R1', phi: 128, scale: 1.6 },
  { id: 'R3', k: 'g3', parent: 'R1', phi: -22, scale: 1.6 },
  // petites roues en bas
  { id: 'S1', k: 'g2', x: -700, y: 1500, scale: 0.7 },
  { id: 'S2', k: 'g3', parent: 'S1', phi: 10, scale: 0.7 },
  { id: 'S3', k: 'g4', parent: 'S2', phi: 30, scale: 0.7 },
  { id: 'S4', k: 'g1', parent: 'S1', phi: 175, scale: 0.7 },
], DM);

// ---- avant-plans (plus proches, plus sombres, plus gros à l'écran) ----
const F1 = train([
  { id: 'B1', k: 'g2', x: -1750, y: -1250, scale: 2.1 },
  { id: 'B2', k: 'g4', parent: 'B1', phi: 40, scale: 2.1 },
  { id: 'B3', k: 'g3', parent: 'B1', phi: 160, scale: 2.1 },
  { id: 'B4', k: 'g1', x: 2050, y: 1450, scale: 2.1 },
  { id: 'B5', k: 'g3', parent: 'B4', phi: -120, scale: 2.1 },
  { id: 'B6', k: 'g4', parent: 'B4', phi: 165, scale: 2.1 },
  { id: 'B7', k: 'g2', x: 2300, y: -1900, scale: 0.8 },
  { id: 'B8', k: 'g3', parent: 'B7', phi: 150, scale: 0.8 },
], 2.45);
const F2 = train([
  { id: 'C1', k: 'g1', x: 1700, y: -1300, scale: 3.3 },
  { id: 'C2', k: 'g3', parent: 'C1', phi: -160, scale: 3.3 },
  { id: 'C3', k: 'g2', x: -1800, y: 1500, scale: 3.3 },
  { id: 'C4', k: 'g4', parent: 'C3', phi: -40, scale: 3.3 },
], 1.95);

// ---- arrière-plans (plus loin, plus clairs, plus petits à l'écran) ----
const K1 = train([
  { id: 'D1', k: 'g1', x: -650, y: -1250, scale: 0.55 },
  { id: 'D2', k: 'g2', parent: 'D1', phi: 5, scale: 0.55 },
  { id: 'D3', k: 'g3', parent: 'D2', phi: 40, scale: 0.55 },
  { id: 'D4', k: 'g4', parent: 'D2', phi: -70, scale: 0.55 },
  { id: 'D5', k: 'g2', parent: 'D1', phi: 195, scale: 0.55 },
  { id: 'D6', k: 'g1', x: 2350, y: 250, scale: 0.55 },
  { id: 'D7', k: 'g3', parent: 'D6', phi: 110, scale: 0.55 },
  { id: 'D11', k: 'g2', parent: 'D6', phi: -110, scale: 0.55 },
  { id: 'D8', k: 'g2', x: -2400, y: 900, scale: 0.55 },
  { id: 'D9', k: 'g4', parent: 'D8', phi: -20, scale: 0.55 },
  { id: 'D10', k: 'g3', parent: 'D8', phi: 80, scale: 0.55 },
  { id: 'D12', k: 'g1', x: 300, y: 1500, scale: 0.4 },
  { id: 'D13', k: 'g3', parent: 'D12', phi: -10, scale: 0.4 },
  { id: 'D14', k: 'g2', parent: 'D12', phi: 190, scale: 0.4 },
  { id: 'D15', k: 'g1', x: 900, y: -200, scale: 0.55 },
  { id: 'D16', k: 'g4', parent: 'D15', phi: 30, scale: 0.55 },
], 4.2);
const K2 = train([                               // roues géantes, à peine visibles
  { id: 'E1', k: 'g1', x: -2600, y: -900, scale: 3.4 },
  { id: 'E2', k: 'g2', parent: 'E1', phi: 22, scale: 3.4 },
  { id: 'E3', k: 'g3', x: 2900, y: 2300, scale: 3.4 },
], 6.5);

// Pistons : manivelle sur une roue, cylindre le long de l'axe ax.
const piston = (T, g, r, axDeg, L, rc, len) => ({ g, r, ax: axDeg * deg, L, rc, len, x: T[g].x, y: T[g].y });

export const LAYERS = [
  { id: 'K2', d: 6.5, train: K2, fog: 0.4, alpha: 0.22, dark: 0, pistons: [], pipes: [], valves: [] },
  {
    id: 'K1', d: 4.2, train: K1, fog: 0.06, alpha: 0.85, dark: 0.3,
    pistons: [piston(K1, 'D6', 130, -90, 380, 60, 460), piston(K1, 'D8', 120, -95, 360, 56, 420), piston(K1, 'D12', 80, 0, 260, 40, 300)],
    pipes: [
      { w: 70, pts: [[-3400, -500], [-1200, -500], [-1200, 2600]] },
      { w: 55, pts: [[600, -3000], [600, -700], [3600, -700]] },
    ],
    valves: [{ x: -1200, y: 500, r: 120, smoke: 1 }, { x: 2400, y: -700, r: 100 }],
  },
  {
    id: 'MID', d: DM, train: MID, fog: 0, alpha: 1, dark: 0,
    pistons: [
      piston(MID, 'A5', 170, -90, 470, 72, 560),
      piston(MID, 'A11', 140, -95, 420, 62, 480),
      piston(MID, 'L1', 300, -80, 760, 120, 820),
      piston(MID, 'R1', 230, -100, 620, 100, 700),
      piston(MID, 'A13', 150, 160, 420, 64, 480),
    ],
    pipes: [
      { w: 90, pts: [[-3400, -1750], [-900, -1750], [-900, -2800]] },
      { w: 80, pts: [[3400, 1850], [1300, 1850], [1300, 3200]] },
      { w: 70, pts: [[-3400, 1150], [-1500, 1150], [-1500, 3200]] },
      { w: 55, pts: [[700, -3000], [700, -1450], [3400, -1450]] },
      { w: 64, pts: [[-3400, 640], [-640, 640], [-640, -2800]] },
    ],
    valves: [
      { x: -1900, y: -1750, r: 150, smoke: 1 },
      { x: 2400, y: 1850, r: 135, smoke: 1 },
      { x: -1500, y: 2100, r: 110, smoke: 0 },
      { x: 1600, y: -1450, r: 105, smoke: 1 },
      { x: -1180, y: 640, r: 120, smoke: 1, spin: 0.4 },
    ],
  },
  {
    id: 'F1', d: 2.45, train: F1, fog: 0, alpha: 1, dark: 0.62,
    pistons: [piston(F1, 'B4', 320, -60, 820, 130, 900)],
    pipes: [{ w: 170, pts: [[-3600, 300], [-1300, 300], [-1300, -3000]] }],
    valves: [{ x: -1300, y: -400, r: 250, smoke: 1 }],
  },
  { id: 'F2', d: 1.95, train: F2, fog: 0, alpha: 1, dark: 0.86, blur: true, pistons: [], pipes: [], valves: [] },
];
export const HERO = MID.A1;
