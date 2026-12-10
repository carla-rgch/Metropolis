// Moteur du récit : construit les calques, relie la progression du scroll
// à la caméra, à la palette et aux textes. Aucune dépendance externe.
//
// Deux parties :
//  1. p ∈ [0, PART1] : la salle des machines (storyboard partie 1), rendue en canvas
//     (js/machine/*) : rouages fournis, pistons, mains, tête-machine, ville souterraine ;
//  2. p ∈ [PART1, 1] : la ville (calques SVG js/layers/*), échelle q, puis le robot qui sort
//     du bas de l'écran, le titre et les boutons.
//     Pendant la remontée au-dessus de la tête, la dalle de la ville (SVG) descend déjà dans le
//     cadre, calée à l'écran sur la caméra du canvas : un seul plan, sans fondu.
import { clamp, lerp, smooth, seg, monotone, setStyle } from './svg.js';
import { buildCity, cityImages, SLAB_Y, CITY_FINAL } from './layers/city.js';
import { initBooking } from './booking.js';
import { createMachine, warp, unwarp, PART1_VH } from './machine/scene.js';
import { createTitles } from './titles.js';
import { createMusic } from './music.js';

const worldCanvas = document.getElementById('world');
const stage = document.getElementById('stage');
const story = document.getElementById('story');
const finale = document.getElementById('finale');
const hint = document.getElementById('scroll-hint');
const vignetteEl = document.querySelector('.vignette');
const machineCanvas = document.getElementById('machine');
const dots = [...document.querySelectorAll('#progress li')];
const root = document.documentElement;
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------------------
// Découpage du récit
// ---------------------------------------------------------------------------
// La partie 1 a son propre rythme (pauses réglées en vh dans js/machine/scene.js, WARP_VH) ;
// la partie 2 en consomme PART2_VH. La hauteur de #story (css) doit valoir leur somme + 100vh.
const PART2_VH = 1000;
const PART1 = PART1_VH / (PART1_VH + PART2_VH);   // fin de la salle des machines (relais canvas → ville)
// repères écrits pour l'ancien découpage (partie 1 linéaire sur [0, 0.6]) → progression actuelle
const fromOld = (op) => (op < 0.6 ? unwarp(op / 0.6) * PART1 : PART1 + ((op - 0.6) / 0.4) * (1 - PART1));
const vOf = (p) => warp(clamp(p / PART1));       // « temps » de la mise en scène de la partie 1
const Q0 = 0.44;               // point d'entrée dans l'échelle des calques SVG
const toQ = (p) => (p <= PART1 ? Q0 : Q0 + ((p - PART1) / (1 - PART1)) * (1 - Q0));
const SLAB_VIEW = 2500;        // hauteur de monde SVG à l'écran pendant le raccord

// ---------------------------------------------------------------------------
// Palette : du noir et blanc vers les couleurs prélevées sur l'affiche.
// ---------------------------------------------------------------------------
const GREY = {
  t0: '#050505', t1: '#141414', t2: '#363636', t3: '#6a6a6a', t4: '#a4a4a4', t5: '#d9d9d9',
  sky0: '#040404', sky1: '#0c0c0c', sky2: '#1e1e1e', sky3: '#3a3a3a',
};
const OCHRE = { // prélevées dans assets/metropolis-poster-original.jpg
  t0: '#121010', t1: '#211c15', t2: '#5f4e29', t3: '#90783f', t4: '#d1a759', t5: '#fcda81',
  sky0: '#0d0b09', sky1: '#2a2318', sky2: '#8c7442', sky3: '#ebc06d',
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const G = Object.fromEntries(Object.entries(GREY).map(([k, v]) => [k, hex(v)]));
const O = Object.fromEntries(Object.entries(OCHRE).map(([k, v]) => [k, hex(v)]));
let lastTint = -1;
const PAL = {};   // couleurs courantes (rgb), pour le ciel de la ville
function applyPalette(T) {
  T = Math.round(T * 200) / 200;
  if (T === lastTint) return;
  lastTint = T;
  for (const k in G) {
    const a = G[k], b = O[k];
    PAL[k] = [0, 1, 2].map((i) => Math.round(lerp(a[i], b[i], T)));
    root.style.setProperty(`--${k}`, `rgb(${PAL[k].join(',')})`);
  }
}

// ---------------------------------------------------------------------------
// Construction de la scène SVG (ville, robot, affiche)
// ---------------------------------------------------------------------------
const city = buildCity(worldCanvas);   // ciel, ville, fondations (canvas)
// bruitage : un coup sourd quand un immeuble sort de terre (plus fort au premier plan)
const RISE = { nearest: 1, near: 0.85, mid: 0.55, back: 0.8, far: 0.35 };
city.onRise = (layer, x) => music.thud(RISE[layer] ?? 0.5, Math.max(-0.8, Math.min(0.8, (x - 1000) / 3000)));

// Robot (tout premier plan, assets/robot.webp détouré) : --hips = hauteur des hanches dans
// l'image (fraction depuis le haut) ; il sort du bas de l'écran jusqu'aux hanches.
const robotEl = document.getElementById('robot');
const titleEl = document.getElementById('title-main');
const music = createMusic(document.getElementById('sound'));
const mariaEl = document.getElementById('maria');
const ringEls = [...document.querySelectorAll('#rings i')];
// Maria et le robot : deux images de même cadrage (assets/maria.webp, assets/robot.webp)

// Fin : Maria sort du bas de l'écran ; pause sur elle ; puis des anneaux de lumière la parcourent
// et elle devient le robot (fondu enchaîné, les deux images se superposent exactement), pendant
// que le titre arrive.
let ringsOn = true;
function finaleFigure(q) {
  const rise = seg(q, 0.78, 0.87);                  // sortie lente, majestueuse
  const m = seg(q, 0.88, 0.97);                     // métamorphose lente (après la pause sur Maria)
  setStyle(mariaEl, '--rise', (1 - rise).toFixed(4)); setStyle(robotEl, '--rise', (1 - rise).toFixed(4));
  // fondu enchaîné : le robot monte d'abord par-dessus Maria, puis Maria s'efface peu à peu
  const toRobot = smooth(seg(m, 0.12, 0.7));
  const mariaOut = smooth(seg(m, 0.4, 1));
  setStyle(mariaEl, 'opacity', rise > 0 ? (1 - mariaOut).toFixed(3) : '0');
  setStyle(robotEl, 'opacity', rise > 0 ? toRobot.toFixed(3) : '0');
  const flash = Math.sin(Math.PI * seg(m, 0.15, 0.85)) * 0.22;
  setStyle(mariaEl, '--flash', flash.toFixed(3)); setStyle(robotEl, '--flash', flash.toFixed(3));
  // anneaux : ils montent et descendent le long de la silhouette, comme dans le laboratoire de Rotwang
  const env = Math.sin(Math.PI * m);
  if (env <= 0.002) { if (ringsOn) { ringEls.forEach((el) => { setStyle(el, 'opacity', '0'); }); ringsOn = false; } return; }
  ringsOn = true;
  const r = robotEl.getBoundingClientRect();   // (lu seulement pendant la métamorphose)
  const top = r.top + r.height * 0.02, bottom = r.top + r.height * 0.44;
  ringEls.forEach((el, i) => {
    if (env <= 0.002) { setStyle(el, 'opacity', '0'); return; }
    const ph = (m * 1.1 + i / ringEls.length) % 1;   // lents : un seul aller-retour
    const tri = ph < 0.5 ? ph * 2 : 2 - ph * 2;    // aller-retour
    const y = lerp(bottom, top, smooth(tri));
    // plus larges que le corps, de tailles différentes
    const w = r.width * (1.12 + [0, 0.38, 0.16, 0.5][i % 4] + 0.06 * Math.sin(i * 1.7 + m * 3)), h = w * 0.19;
    el.style.width = `${w.toFixed(1)}px`; el.style.height = `${h.toFixed(1)}px`;
    el.style.transform = `translate(${(r.left + r.width / 2 - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px)`;
    setStyle(el, 'opacity', (env * (0.55 + 0.45 * Math.sin(Math.PI * smooth(tri)))).toFixed(3));
  });
}

// Partie 1 (canvas) et texture de film
let machine = null;
const machineReady = createMachine(machineCanvas).then((m) => {
  machine = m;
  machine.resize(stage.clientWidth, stage.clientHeight, quality);
  render(true);
}).catch((e) => { console.error(e); machineCanvas.hidden = true; });
// les yeux de la tête-machine suivent le pointeur
window.addEventListener('pointermove', (e) => {
  if (!machine || e.pointerType === 'touch') return;
  const r = machineCanvas.getBoundingClientRect();
  machine.setPointer(e.clientX - r.left, e.clientY - r.top);
}, { passive: true });
document.addEventListener('pointerleave', () => machine?.setPointer(null, null));
// texture de vieux film : une vidéo en boucle (en pause si l'utilisateur réduit les animations)
const filmVideo = document.getElementById('film-video');
if (reduceMQ.matches) { filmVideo.removeAttribute('autoplay'); filmVideo.pause(); }
document.addEventListener('visibilitychange', () => { if (!reduceMQ.matches) (document.hidden ? filmVideo.pause() : filmVideo.play().catch(() => {})); });
const titles = createTitles();

// ---------------------------------------------------------------------------
// Chargement : tout est téléchargé et décodé avant de commencer (sinon des images arrivent en
// retard pendant le récit). Puis l'ouverture : le titre, 1927, Fritz Lang.
// ---------------------------------------------------------------------------
const loaderEl = document.getElementById('loader'), loaderFill = document.getElementById('loader-fill');
let loadedAt = null;
async function preload() {
  const urls = [...cityImages(), 'assets/maria.webp', 'assets/robot.webp', 'assets/titre-metropolis.webp', 'assets/grain-1.png', 'assets/grain-2.png', 'assets/grain-3.png'];
  const total = urls.length + 2;
  let done = 0;
  const tick = () => setStyle(loaderFill, '--p', (++done / total).toFixed(3));
  const img = (u) => new Promise((res) => {
    const i = new Image();
    i.onload = () => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(res);
    i.onerror = res;
    i.src = u;
  }).then(tick);
  const video = new Promise((res) => {
    if (filmVideo.readyState >= 3) return res();
    filmVideo.addEventListener('canplaythrough', res, { once: true });
    filmVideo.addEventListener('error', res, { once: true });
    setTimeout(res, 15000);
  }).then(tick);
  await Promise.all([...urls.map(img), video, machineReady.then(tick, tick), document.fonts ? document.fonts.ready : null]);
}
let loadDone = false;
function loaded() {
  if (loadDone) return;
  loadDone = true;
  setStyle(loaderFill, '--p', '1');
  loaderEl.querySelector('.loader-label').textContent = 'Système opérationnel';
  machine?.warm();
  city.warm();
  // on laisse lire « Système opérationnel », puis le noir s'ouvre sur le titre
  setTimeout(() => {
    loadedAt = performance.now() / 1000;
    loaderEl.classList.add('is-done');
    root.classList.remove('is-loading');
    render(true);
  }, reduceMQ.matches ? 300 : 1200);
}
preload().then(loaded, loaded);
setTimeout(loaded, 30000);   // jamais bloqué sur l'écran de chargement

// ---------------------------------------------------------------------------
// Caméra SVG : images clés (q, centre monde, boîte à cadrer, ancrage vertical)
// ---------------------------------------------------------------------------
let vw = 0, vh = 0, keys = [];

function frameKey(p, cx, cy, w, h, ay = 0.5) {
  const z = Math.min(vw / w, vh / h);
  return { p, cx, cy: cy + (0.5 - ay) * vh / z, lz: Math.log(z) };
}

function computeKeys() {
  vw = stage.clientWidth; vh = stage.clientHeight;
  city.resize(vw, vh);
  machine?.resize(vw, vh, quality);
  titles.resize();
  const mobile = vw < 641;

  keys = [
    // q = Q0 : calé sur la caméra du canvas en fin de partie 1 (voir slabKey)
    slabKey(1),
    // la caméra continue de monter : la ville surgit du sol, de rien
    frameKey(0.5, 1000, 3250, 3000, 2700),
    frameKey(0.58, 1000, 2600, 3400, 3600),
    // plus haut : beaucoup de ciel, où s'écrit le texte (pause)
    frameKey(0.645, 1000, 420, 3900, 3500),
    frameKey(0.745, 1000, 400, 3900, 3500),
    // cadrage final : la composition de la ville, Maria puis le robot au centre (pause)
    frameKey(0.79, CITY_FINAL.cx, CITY_FINAL.cy, mobile ? 1500 : 3000, 2300),
    frameKey(1.0, CITY_FINAL.cx, CITY_FINAL.cy, mobile ? 1500 : 3000, 2300),
  ];
}

// Caméra SVG calée sur celle du canvas : la dalle est à l'endroit exact où le canvas la place.
function slabKey(u, now = performance.now() / 1000) {
  const z = vh / SLAB_VIEW;
  const y = machine ? machine.slab(u, now) : vh * 0.5;
  return { p: Q0, cx: 1000, cy: SLAB_Y - (y - vh / 2) / z, lz: Math.log(z) };
}

// Interpolation monotone : mouvement continu, sans arrêt aux clés (pauses = clés égales).
function cameraAt(p) {
  const ps = keys.map((k) => k.p);
  return {
    z: Math.exp(monotone(ps, keys.map((k) => k.lz), p)),
    cx: monotone(ps, keys.map((k) => k.cx), p),
    cy: monotone(ps, keys.map((k) => k.cy), p),
  };
}

// ---------------------------------------------------------------------------
// Rendu
// ---------------------------------------------------------------------------
const STEP_BOUNDS = [0, 0.05, 0.2, 0.38, 0.55, 0.72, 0.84, 0.94].map(fromOld);
let reduced = reduceMQ.matches;
let progress = 0, smoothP = 0, shown = -1, alpha = 0, omega = 0, lastP = 0, pending = 0, lastTime = performance.now() / 1000;
const IDLE_SPEED = 0.025;  // rad/s : presque immobile quand on ne fait pas défiler (lourdeur)
const SCROLL_DRIVE = 6;    // radians ajoutés pour un récit parcouru en entier

function storyProgress() {
  const r = story.getBoundingClientRect();
  const total = r.height - vh;
  return total > 0 ? clamp(-r.top / total) : 0;
}

// Qualité adaptative : si le rendu canvas est trop lent (appareils modestes),
// on réduit sa définition.
let quality = 1, slowFrames = 0;
function adapt(ms) {
  // (sans descendre trop bas : une image floue/pixellisée donne l'impression d'un chargement)
  slowFrames = ms > 24 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
  // (plus de changement de définition en cours de route : le redimensionnement des calques
  //  provoquait un à-coup et une image plus floue au milieu du récit)
}

function render(force = false) {
  const p = reduced ? anchorFor(progress) : smoothP;
  if (!force && p === shown && reduced) return;
  shown = p;
  const q = toQ(p);
  const now = performance.now() / 1000;

  // --- partie 1 : canvas ---
  const showMachine = p < PART1 && machine;
  setStyle(machineCanvas, 'visibility', showMachine ? '' : 'hidden');
  setStyle(machineCanvas, 'opacity', (1 - seg(p, PART1 - 0.006, PART1)).toFixed(3));
  let c, worldOn = true;
  if (showMachine) {
    const t0 = performance.now();
    const u = vOf(p);
    machine.render(u, reduced ? 2 : now, alpha, omega, reduced);
    adapt(performance.now() - t0);
    // la dalle de la ville descend dans le cadre pendant la remontée : SVG calé sur le canvas
    const k = slabKey(u, reduced ? 2 : now);
    const slabY = vh / 2 + (SLAB_Y - k.cy) * Math.exp(k.lz);
    worldOn = slabY > -40;
    c = { z: Math.exp(k.lz), cx: k.cx, cy: k.cy };
  } else {
    worldOn = true;
    keys[0] = slabKey(1, reduced ? 2 : now);
    c = cameraAt(q);
  }

  // --- partie 2 : SVG ---
  applyPalette(seg(q, 0.45, 0.56)); // les ocres de l'affiche arrivent avec la ville
  setStyle(worldCanvas, 'visibility', worldOn ? '' : 'hidden');
  city.update(q, now, c, [PAL.sky0, PAL.sky1, PAL.sky2, PAL.sky3, PAL.t4], worldOn);
  // Fin : Maria sort du bas de l'écran puis devient le robot
  finaleFigure(q);
  // musique : les machines, puis la ville
  music.update(seg(p, PART1 - 0.05, PART1 + 0.05));
  const xf = seg(p, PART1 - 0.03, PART1);

  // --- objectif : vignettage, flou des bords, grain ---
  const vSvg = 1 - seg(q, 0.44, 0.7) * 0.25;   // le vignettage reste marqué sur la ville
  setStyle(vignetteEl, '--vignette', lerp(0.95, vSvg, xf).toFixed(3));
  setStyle(stage, '--dark', '0');

  // Textes lettrés : la phrase des figurants au-dessus de la tête (pause de la caméra),
  // puis le texte incrusté dans le ciel une fois la ville construite (autre pause).
  const crowd = p < PART1 ? seg(vOf(p), 0.924, 0.932) * (1 - seg(vOf(p), 0.982, 0.992)) : 0;
  const recon = seg(q, 0.648, 0.656) * (1 - seg(q, 0.736, 0.746));
  titles.update(crowd, recon, now, reduced);
  // ouverture : le titre du film sur le noir ; il s'efface quand on commence à faire défiler
  titles.intro(loadedAt === null ? null : now - loadedAt, p < PART1 ? seg(vOf(p), 0.004, 0.02) : 1, now, reduced);
  // le titre de l'affiche apparaît en haut, en grand
  const title = seg(q, 0.91, 0.965);
  setStyle(titleEl, 'opacity', title.toFixed(3));
  setStyle(titleEl, '--in', title.toFixed(3));

  // Boutons incrustés en bas, au centre
  finale.classList.toggle('show-caption', q >= 0.97);
  finale.classList.toggle('show-cta', q >= 0.973);
  hint.classList.toggle('is-hidden', p > 0.008);

  let step = 0;
  STEP_BOUNDS.forEach((b, i) => { if (p >= b) step = i; });
  dots.forEach((d, i) => { d.classList.toggle('is-current', i === step); d.classList.toggle('is-done', i < step); });
}

// Mouvement réduit : 8 états fixes, fondu simple entre eux, rouages immobiles.
const ANCHORS = [0.03, 0.15, 0.3, 0.44, 0.52, 0.57, 0.66, 0.78, 0.9, 1].map(fromOld);
function anchorFor(p) { return ANCHORS[Math.min(ANCHORS.length - 1, Math.floor(p * ANCHORS.length))]; }

let switching = false;
function renderReduced() {
  const target = anchorFor(progress);
  if (target === shown || switching) return;
  switching = true;
  stage.classList.add('is-switching');
  setTimeout(() => {
    render(true);
    stage.classList.remove('is-switching');
    switching = false;
    if (anchorFor(progress) !== shown) renderReduced();
  }, 200);
}

let running = false, visible = true, scrollSpeed = 0, lastScrollP = 0;
function frame() {
  if (!running) return;
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - lastTime);
  lastTime = now;
  progress = storyProgress();
  // caméra amortie : mouvements fluides, sans à-coups de molette
  smoothP += (progress - smoothP) * (1 - Math.exp(-dt * 4.2));
  if (Math.abs(progress - smoothP) < 1e-5) smoothP = progress;
  // Le rouage héros tourne en continu une fois le trou passé ; le scroll l'entraîne en plus
  // (élan amorti pour éviter les à-coups de la molette).
  // (immobile tant que l'intertitre est visible dans l'ajour du rouage héros)
  const drive = smoothP >= PART1 ? 1 : seg(vOf(smoothP), 0.28, 0.33);   // les rouages s'activent pendant la pause sur les engrenages
  const idle = drive * IDLE_SPEED;
  pending += (progress - lastP) * SCROLL_DRIVE * drive;
  lastP = progress;
  const step = pending * Math.min(1, dt * 5);
  pending -= step;
  const prev = alpha;
  alpha += dt * idle + step;
  omega += ((alpha - prev) / Math.max(dt, 1e-3) - omega) * Math.min(1, dt * 6);
  // bruitage : cliquetis des engrenages quand on fait défiler la salle des machines
  scrollSpeed += (Math.abs(progress - lastScrollP) / Math.max(dt, 1e-3) - scrollSpeed) * Math.min(1, dt * 8);
  lastScrollP = progress;
  const gearZone = smoothP < PART1 ? seg(vOf(smoothP), 0.1, 0.14) * (1 - seg(vOf(smoothP), 0.5, 0.56)) : 0;
  music.gears(Math.min(1, scrollSpeed * 25) * gearZone, dt);
  render();
  requestAnimationFrame(frame);
}

function start() { if (!running && !reduced && visible) { running = true; lastTime = performance.now() / 1000; lastP = storyProgress(); smoothP = lastP; requestAnimationFrame(frame); } }
function stop() { running = false; }

function onScroll() {
  progress = storyProgress();
  if (reduced) renderReduced();
}

function setMode() {
  reduced = reduceMQ.matches;
  stop();
  computeKeys();
  progress = smoothP = storyProgress();
  if (reduced) { alpha = 0; omega = 0; render(true); }
  else start();
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { computeKeys(); render(true); });
reduceMQ.addEventListener?.('change', setMode);
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
// Hors du récit, la boucle s'arrête ; on fige d'abord l'image sur l'état exact du défilement
// (sinon un saut rapide, touche Fin par exemple, laisserait l'affiche à mi-transition).
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  if (visible) start();
  else { stop(); progress = smoothP = lastP = storyProgress(); render(true); }
}).observe(story);

// Lien d'évitement et clavier : amener la fin du récit à l'écran.
function goToEnd(focusEl) {
  const r = story.getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + r.bottom - vh, behavior: reduced ? 'auto' : 'smooth' });
  if (!focusEl) return;
  // l'élément n'est focalisable qu'une fois visible : on attend l'arrivée en fin de récit
  const t0 = performance.now();
  const tryFocus = () => {
    if (finale.classList.contains('show-cta')) focusEl.focus({ preventScroll: true });
    else if (performance.now() - t0 < 6000) setTimeout(tryFocus, 120);
  };
  tryFocus();
}
document.querySelector('.skip-link').addEventListener('click', (e) => { e.preventDefault(); goToEnd(document.getElementById('open-booking')); });
finale.addEventListener('focusin', () => { if (toQ(progress) < 0.975) goToEnd(); });

// Hooks de vérification (captures automatiques) : aucun effet en usage normal.
window.__metropolis = { setProgress(p) { smoothP = progress = p; render(true); }, toQ };

setMode();
render(true);
initBooking();
