// Moteur du récit : construit les calques, relie la progression du scroll
// à la caméra, à la palette et aux notices. Aucune dépendance externe.
import { el, clamp, lerp, smooth, seg } from './svg.js';
import { buildDefs, noiseTile } from './layers/defs.js';
import { buildMechanics, HERO, HERO_HOLE } from './layers/mechanics.js';
import { buildWorkers } from './layers/workers.js';
import { buildCity } from './layers/city.js';
import { buildPoster, POSTER, POSTER_SRC, robotCenter } from './layers/poster.js';
import { initBooking } from './booking.js';

const svg = document.getElementById('world');
const stage = document.getElementById('stage');
const story = document.getElementById('story');
const finale = document.getElementById('finale');
const hint = document.getElementById('scroll-hint');
const dots = [...document.querySelectorAll('#progress li')];
const notices = [...document.querySelectorAll('.notice')];
const root = document.documentElement;
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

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
function applyPalette(T) {
  T = Math.round(T * 200) / 200;
  if (T === lastTint) return;
  lastTint = T;
  for (const k in G) {
    const a = G[k], b = O[k];
    root.style.setProperty(`--${k}`, `rgb(${Math.round(lerp(a[0], b[0], T))},${Math.round(lerp(a[1], b[1], T))},${Math.round(lerp(a[2], b[2], T))})`);
  }
}

// ---------------------------------------------------------------------------
// Construction de la scène
// ---------------------------------------------------------------------------
const defs = buildDefs(svg);
const cam = el('g', { id: 'camera' }, svg);
el('rect', { x: -9000, y: -6000, width: 20000, height: 16000, fill: 'url(#skyGrad)' }, cam);
const city = buildCity(cam, defs);       // ville + fondations
const mech = buildMechanics(cam);        // machine, rouages, pistons
const workers = buildWorkers(cam, defs); // ouvriers
const poster = buildPoster(cam, defs);   // mur, affiche, robot
cam.appendChild(city.front);             // tours de premier plan devant le robot

document.querySelector('.grain').style.backgroundImage = `url(${noiseTile(180, 60, 3)})`;

// Hauteur réelle de l'affiche fournie
const probe = new Image();
probe.onload = () => { poster.setRatio(probe.naturalHeight / probe.naturalWidth); computeKeys(); render(true); };
probe.src = POSTER_SRC;

// ---------------------------------------------------------------------------
// Caméra : images clés (p, centre monde, boîte à cadrer, ancrage vertical)
// ---------------------------------------------------------------------------
let vw = 0, vh = 0, keys = [], finalBox = null;

function frameKey(p, cx, cy, w, h, ay = 0.5) {
  const z = Math.min(vw / w, vh / h);
  return { p, cx, cy: cy + (0.5 - ay) * vh / z, lz: Math.log(z) };
}

function computeKeys() {
  vw = stage.clientWidth; vh = stage.clientHeight;
  svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  const mobile = vw < 641;
  const rc = robotCenter();

  // Cadre final : l'affiche entière sur le mur, avec la place des boutons dessous.
  const top = Math.max(18, vh * 0.045);
  const reserve = mobile ? 168 : 128;
  const z = Math.min((vh - top - reserve) / POSTER.h, (vw * 0.9) / POSTER.w);
  finalBox = { z, top, bottom: top + POSTER.h * z };
  const fin = { cx: POSTER.x + POSTER.w / 2, cy: POSTER.y - top / z + vh / (2 * z), lz: Math.log(z) };

  keys = [
    // départ dans le trou central du rouage (noir), puis on recule à travers lui
    frameKey(0.0, HERO.x, HERO.y, HERO_HOLE * 0.7, HERO_HOLE * 0.7),
    frameKey(0.035, HERO.x, HERO.y, HERO_HOLE * 3.6, HERO_HOLE * 3.6),
    frameKey(0.085, HERO.x, HERO.y, 600, 600),
    frameKey(0.165, 1000, 4930, 1500, 1050),
    frameKey(0.27, 1000, mobile ? 5150 : 5070, mobile ? 1700 : 2700, 1780),
    frameKey(0.37, 1000, mobile ? 5150 : 5070, mobile ? 1700 : 2700, 1780),
    frameKey(0.47, 1000, 4250, 3000, 2500),
    frameKey(0.6, 1000, 3250, 2800, 4700),
    frameKey(0.7, 1000, 1950, 1900, 2700),
    frameKey(0.8, rc.x, rc.y, mobile ? 1000 : 1500, 1500, mobile ? 0.4 : 0.45),
    frameKey(0.845, rc.x, rc.y, mobile ? 760 : 1150, 1150, mobile ? 0.38 : 0.44),
    { p: 0.925, ...fin },
    { p: 1.0, ...fin },
  ];
}

function cameraAt(p) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const a = keys[i], b = keys[i + 1];
  const t = smooth((p - a.p) / (b.p - a.p));
  const lz = lerp(a.lz, b.lz, t);
  const z = Math.exp(lz);
  // interpolation du centre pondérée par l'échelle (zoom plus naturel)
  const za = Math.exp(a.lz), zb = Math.exp(b.lz);
  const k = za === zb ? t : (1 / z - 1 / za) / (1 / zb - 1 / za);
  const u = clamp(isFinite(k) ? k : t);
  return { z, cx: lerp(a.cx, b.cx, u), cy: lerp(a.cy, b.cy, u) };
}

// ---------------------------------------------------------------------------
// Rendu
// ---------------------------------------------------------------------------
const STEP_BOUNDS = [0, 0.1, 0.25, 0.42, 0.6, 0.72, 0.85, 0.93];
let reduced = reduceMQ.matches;
let progress = 0, shown = -1, alpha = 0, lastP = 0, pending = 0, lastTime = performance.now() / 1000;
const IDLE_SPEED = 0.09;   // rad/s de l'engrenage héros à l'arrêt
const SCROLL_DRIVE = 42;  // radians ajoutés pour un récit parcouru en entier
let activeNotice = null;

function storyProgress() {
  const r = story.getBoundingClientRect();
  const total = r.height - vh;
  return total > 0 ? clamp(-r.top / total) : 0;
}

function render(force = false) {
  const p = reduced ? anchorFor(progress) : progress;
  if (!force && p === shown && reduced) return;
  shown = p;

  const c = cameraAt(p);
  cam.setAttribute('transform', `matrix(${c.z.toFixed(5)} 0 0 ${c.z.toFixed(5)} ${(vw / 2 - c.cx * c.z).toFixed(2)} ${(vh / 2 - c.cy * c.z).toFixed(2)})`);

  applyPalette(seg(p, 0.4, 0.62) * 0.55 + seg(p, 0.62, 0.86) * 0.45);
  const vig = 1 - seg(p, 0.0, 0.18) * 0.45 - seg(p, 0.18, 0.4) * 0.35 - seg(p, 0.45, 0.7) * 0.2;
  stage.style.setProperty('--vignette', vig.toFixed(3));
  stage.style.setProperty('--dark', (0.3 * (1 - seg(p, 0.02, 0.13))).toFixed(3));

  if (p < 0.68) mech.update(alpha);
  mech.grow(seg(p, 0.375, 0.445));
  mech.heroBacking(1 - seg(p, 0.07, 0.15));
  if (p > 0.08 && p < 0.64) workers.update(alpha);
  city.update(p, performance.now() / 1000);
  poster.update(p);

  // Notices
  let current = null;
  for (const n of notices) if (p >= +n.dataset.from && p <= +n.dataset.to) current = n;
  if (current !== activeNotice) {
    activeNotice?.classList.remove('is-active');
    current?.classList.add('is-active');
    activeNotice = current;
  }

  // Légende puis boutons (après un temps d'arrêt sur l'affiche)
  finale.style.setProperty('--finale-top', `${Math.round(finalBox.bottom + 12)}px`);
  finale.classList.toggle('show-caption', p >= 0.915);
  finale.classList.toggle('show-cta', p >= 0.955);
  hint.classList.toggle('is-hidden', p > 0.008);

  let step = 0;
  STEP_BOUNDS.forEach((b, i) => { if (p >= b) step = i; });
  dots.forEach((d, i) => { d.classList.toggle('is-current', i === step); d.classList.toggle('is-done', i < step); });
}

// Mouvement réduit : 8 états fixes, fondu simple entre eux, rouages immobiles.
const ANCHORS = [0.085, 0.17, 0.33, 0.52, 0.655, 0.82, 0.93, 1];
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

let running = false, visible = true;
function frame() {
  if (!running) return;
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - lastTime);
  lastTime = now;
  progress = storyProgress();
  // Sans défilement, les rouages tournent très lentement ; c'est le scroll qui
  // les entraîne (élan amorti pour éviter les à-coups de la molette).
  const idle = seg(progress, 0.004, 0.04) * IDLE_SPEED;
  pending += (progress - lastP) * SCROLL_DRIVE;
  lastP = progress;
  const step = pending * Math.min(1, dt * 5);
  pending -= step;
  alpha += dt * idle + step;
  render();
  requestAnimationFrame(frame);
}
// Grain de vieux film (vidéo en boucle, désactivé en mouvement réduit)
const film = document.getElementById('film-grain');
function filmPlay(on) {
  if (!film) return;
  if (on && !reduced) { const pr = film.play(); if (pr) pr.catch(() => {}); }
  else film.pause();
}

function start() { if (!running && !reduced && visible) { running = true; lastTime = performance.now() / 1000; lastP = storyProgress(); requestAnimationFrame(frame); } filmPlay(visible && !document.hidden); }
function stop() { running = false; filmPlay(false); }

function onScroll() {
  progress = storyProgress();
  if (reduced) renderReduced();
}

function setMode() {
  reduced = reduceMQ.matches;
  stop();
  computeKeys();
  progress = storyProgress();
  if (reduced) { alpha = 0.6; mech.update(alpha); workers.update(alpha); render(true); }
  else start();
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { computeKeys(); render(true); });
reduceMQ.addEventListener?.('change', setMode);
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(story);

// Lien d'évitement et clavier : amener la fin du récit à l'écran.
function goToEnd(focusEl) {
  const r = story.getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + r.bottom - vh, behavior: reduced ? 'auto' : 'smooth' });
  if (!focusEl) return;
  // l'élément n'est focalisable qu'une fois visible : on attend l'arrivée en fin de récit
  const t0 = performance.now();
  const tryFocus = () => {
    if (finale.classList.contains('show-cta')) focusEl.focus({ preventScroll: true });
    else if (performance.now() - t0 < 4000) setTimeout(tryFocus, 120);
  };
  tryFocus();
}
document.querySelector('.skip-link').addEventListener('click', (e) => { e.preventDefault(); goToEnd(document.getElementById('open-booking')); });
finale.addEventListener('focusin', () => { if (progress < 0.96) goToEnd(); });

setMode();
render(true);
initBooking();
