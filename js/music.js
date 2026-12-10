// Son : la musique de fond (assets/audio/the-wheel.mp3, fournie, en boucle) et deux bruitages
// synthétisés, très légers : le cliquetis des engrenages quand on fait défiler la salle des
// machines, un coup sourd quand un immeuble sort de terre. Les navigateurs n'autorisent le son
// qu'après un geste (clic, touche, toucher) : tout démarre au premier geste, sauf si on l'a coupé.
const KEY = 'metropolis-music';

export function createMusic(button, src = 'assets/audio/the-wheel.mp3') {
  let ctx = null, master = null, musicGain = null, sfx = null, started = false, loading = null;
  let wanted = true;
  let ticks = null, clunks = null, thudBuf = null, tickPhase = 0, lastThud = 0;
  try { wanted = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* stockage indisponible */ }

  const label = button.querySelector('.sound-label');
  function paint() {
    const on = wanted && started;
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    button.classList.toggle('is-on', on);
    if (label) label.textContent = on ? 'Musique' : wanted ? 'Activer la musique' : 'Musique coupée';
    button.title = on ? 'Couper la musique' : 'Activer la musique';
  }

  // --- bruitages synthétisés (une fois, à l'ouverture du son) ---
  function buffer(dur, fn) {
    const n = Math.round(dur * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = fn(i / ctx.sampleRate, i);
    return b;
  }
  function makeSfx() {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
    // cliquetis : petit choc métallique (bruit très bref + quelques partiels inharmoniques)
    ticks = [0, 1, 2, 3].map((k) => {
      const f0 = 1700 + k * 380, parts = [1, 1.47, 2.09, 2.76];
      return buffer(0.09, (t) => {
        let v = rnd() * Math.exp(-t * 900) * 0.5;
        parts.forEach((r, j) => { v += Math.sin(2 * Math.PI * f0 * r * t + j) * Math.exp(-t * (55 + j * 25)) * (0.35 / (j + 1)); });
        return v * 0.8;
      });
    });
    // de temps en temps, une dent plus grosse qui retombe
    clunks = [0, 1].map((k) => buffer(0.25, (t) => {
      const f0 = 240 + k * 70;
      let v = rnd() * Math.exp(-t * 300) * 0.4;
      [1, 1.62, 2.43].forEach((r, j) => { v += Math.sin(2 * Math.PI * f0 * r * t) * Math.exp(-t * (18 + j * 10)) * (0.5 / (j + 1)); });
      return v * 0.7;
    }));
    // coup sourd : basse qui descend + grondement filtré (la terre qui cède)
    let lp = 0;
    thudBuf = buffer(1.6, (t) => {
      const f = 34 + 26 * Math.exp(-t * 5);
      const tone = Math.sin(2 * Math.PI * f * t + Math.sin(t * 9)) * Math.exp(-t * 3.2);
      lp += (rnd() - lp) * 0.02;
      const rumble = lp * 6 * Math.exp(-t * 2.2) * Math.min(1, t * 30);
      return (tone * 0.8 + rumble * 0.5) * Math.min(1, t * 200);
    });
  }
  function play(buf, gain, rate = 1, pan = 0) {
    if (!ctx || !started || !wanted) return;
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain;
    let node = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    s.connect(g); node.connect(sfx); s.start();
  }

  async function load() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio indisponible');
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.75; musicGain.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 1; sfx.connect(master);
    makeSfx();
    const data = await (await fetch(src)).arrayBuffer();
    const buf = await new Promise((ok, ko) => ctx.decodeAudioData(data, ok, ko));
    // l'encodeur MP3 ajoute un court silence au début : on le saute en bouclant
    const d = buf.getChannelData(0);
    let lead = 0;
    for (let i = 0; i < Math.min(d.length, 8192); i++) if (Math.abs(d[i]) > 1e-4) { lead = i / buf.sampleRate; break; }
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    s.loopStart = lead; s.loopEnd = buf.duration;
    s.connect(musicGain);
    s.start(ctx.currentTime + 0.05, lead);
    apply();
  }

  function apply() {
    if (!ctx) return;
    master.gain.setTargetAtTime(wanted ? 0.7 : 0, ctx.currentTime, wanted ? 0.8 : 0.25);
  }

  async function start() {
    if (started || !wanted) return;
    try {
      if (!loading) loading = load();
      await loading;
      if (ctx.state === 'suspended') await ctx.resume();
      started = true;
      apply();
    } catch (e) {
      loading = null; started = false;
    }
    paint();
  }

  const gesture = () => { if (wanted) start(); };
  ['pointerdown', 'keydown', 'touchend'].forEach((ev) => window.addEventListener(ev, gesture, { passive: true }));

  button.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (started && wanted) { wanted = false; apply(); }
    else { wanted = true; if (!started) await start(); else { if (ctx.state === 'suspended') await ctx.resume(); apply(); } }
    try { localStorage.setItem(KEY, wanted ? 'on' : 'off'); } catch (err) { /* rien */ }
    paint();
  });
  button.addEventListener('pointerdown', (e) => e.stopPropagation());
  button.addEventListener('keydown', (e) => e.stopPropagation());

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (wanted && started) ctx.resume();
  });

  paint();
  return {
    update() { /* une seule piste : rien à mélanger selon le défilement */ },
    // engrenages : v = vitesse de défilement (0..1) dans la salle des machines, dt en secondes
    gears(v, dt) {
      if (!started || !wanted || v <= 0.01) return;
      tickPhase += v * dt * 16;                       // jusqu'à ~16 dents par seconde
      while (tickPhase >= 1) {
        tickPhase -= 1;
        const big = Math.random() < 0.1;
        if (big) play(clunks[(Math.random() * 2) | 0], 0.05 * (0.5 + v * 0.5), 0.9 + Math.random() * 0.2, (Math.random() - 0.5) * 0.8);
        else play(ticks[(Math.random() * 4) | 0], 0.035 * (0.4 + v * 0.6), 0.85 + Math.random() * 0.3, (Math.random() - 0.5) * 1.2);
      }
    },
    // un immeuble sort de terre : coup sourd, plus fort pour les plus proches
    thud(strength = 1, pan = 0) {
      if (!started || !wanted || !thudBuf) return;
      const now = ctx.currentTime;
      if (now - lastThud < 0.12) return;              // pas de mitraille quand plusieurs sortent ensemble
      lastThud = now;
      play(thudBuf, 0.28 * strength, 0.85 + Math.random() * 0.3, pan);
    },
  };
}
