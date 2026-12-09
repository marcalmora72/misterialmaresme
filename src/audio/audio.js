// So del joc: tot procedural amb Web Audio (sense fitxers externs, l'HTML continua sent un sol fitxer).
// Capes: ambient (mar, gavines, motor, vent, sota l'aigua), efectes i música suau de guitarra.
// L'àudio només arrenca després del primer gest de l'usuari (regla dels navegadors mòbils).

import { TUNING } from '../config.js';

const MODES = ['all', 'sfx', 'off']; // tot · sense música · silenci
const MODE_LABEL = { all: 'So i música', sfx: 'Només efectes (sense música)', off: 'Silenci' };

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- Música: guitarra mediterrània en Re major ----------
// Acords (MIDI): baix + veus. Progressions càlides i lluminoses.
const CHORDS = {
  D: [50, 57, 62, 66, 69], Bm: [47, 54, 59, 62, 66], G: [43, 50, 55, 59, 62], A: [45, 52, 57, 61, 64],
  Em: [40, 52, 55, 59, 64], Gmaj7: [43, 50, 54, 59, 62], Dmaj7: [50, 57, 61, 66, 69], A7: [45, 52, 55, 61, 64],
  Fsm: [42, 54, 57, 61, 66],
};
const PROGRESSIONS = [
  ['D', 'Bm', 'G', 'A'], ['G', 'A', 'D', 'Bm'], ['Dmaj7', 'Gmaj7', 'Em', 'A7'],
  ['D', 'Fsm', 'G', 'A'], ['Bm', 'G', 'D', 'A'],
];
const MELODY = [74, 76, 78, 81, 83, 86]; // pentatònica de Re (aguda)
// Arpegi per compàs (corxeres): índexs dins l'acord, -1 = silenci
const PATTERNS = [[0, 2, 3, 4, 1, 3, 2, 4], [0, 3, 2, 4, 0, 3, 4, 2], [0, -1, 2, 3, 1, -1, 3, 4]];
// Sota l'aigua: coixins lents i oberts
const PADS = [[50, 57, 64, 66, 69], [43, 55, 62, 66, 69], [47, 54, 61, 66, 69], [45, 57, 64, 69, 71]];

export function createAudio({ storageKey = 'misteris-maresme:audio:v1' } = {}) {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  let mode = 'all';
  try { const v = localStorage.getItem(storageKey); if (MODES.includes(v)) mode = v; } catch { /* sense desat */ }

  const api = {
    get mode() { return mode; },
    get ready() { return !!ctx && ctx.state === 'running'; },
    get context() { return ctx; },
    played: [], // últims efectes (per a les proves)
  };
  let ctx = null;
  let master; let ambBus; let sfxBus; let musicBus; let echo;
  let noiseBuf; let brownBuf; let analyser = null;
  const layers = {};
  const ksCache = new Map();
  let scene = 'menu';
  let lastSpecific = -1e9;

  // ---------- Botons i preferència ----------
  const buttons = new Set();
  const ICONS = {
    all: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    sfx: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 010 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    off: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  };
  function paintButtons() {
    for (const b of buttons) {
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${ICONS[mode]}</svg>${mode === 'sfx' ? '<i class="no-note" aria-hidden="true"></i>' : ''}`;
      b.setAttribute('aria-label', `So: ${MODE_LABEL[mode]} (tecla V per canviar)`);
      b.title = `${MODE_LABEL[mode]} · V`;
      b.dataset.mode = mode;
    }
  }
  api.bindButton = (el) => {
    buttons.add(el);
    el.addEventListener('click', (e) => { e.stopPropagation(); api.cycle(); });
    paintButtons();
  };
  api.setMode = (m) => {
    if (!MODES.includes(m)) return;
    mode = m;
    try { localStorage.setItem(storageKey, m); } catch { /* sense desat */ }
    paintButtons();
    applyMix();
  };
  api.cycle = () => {
    api.setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
    unlock();
    if (mode !== 'off') setTimeout(() => api.play('click'), 30);
    return mode;
  };

  // ---------- Arrencada (primer gest) ----------
  function unlock() {
    if (!AC) return;
    if (!ctx) {
      try { ctx = new AC(); } catch { return; }
      build();
    }
    if (ctx.state === 'suspended' && document.visibilityState !== 'hidden') ctx.resume().catch(() => {});
  }
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  });
  // Clic de fusta suau a tots els botons de la interfície
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (b && !b.classList.contains('sound-btn') && !b.disabled) api.play('click');
  }, true);
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyV' || e.repeat) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    api.cycle();
  });

  function makeNoise(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }
  function loopNoise(buf) {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.loopStart = 0;
    s.start(0, Math.random() * buf.duration);
    return s;
  }

  function build() {
    const C = TUNING.audio;
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    comp.connect(analyser);
    ambBus = ctx.createGain(); ambBus.gain.value = C.ambience; ambBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = C.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    // Eco suau (música, sonar, campanes)
    echo = ctx.createDelay(1.5);
    echo.delayTime.value = 0.34;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2200;
    echo.connect(tone).connect(fb).connect(echo);
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    tone.connect(wet).connect(master);

    noiseBuf = makeNoise(3, false);
    brownBuf = makeNoise(4, true);

    // Mar: rumor greu + escuma (onades que van i vénen)
    layers.sea = chain(loopNoise(brownBuf), [['lowpass', 520, 0.7]], ambBus);
    layers.foam = chain(loopNoise(noiseBuf), [['bandpass', 1500, 0.6], ['lowpass', 3200, 0.7]], ambBus);
    // Vent del temporal
    layers.wind = chain(loopNoise(noiseBuf), [['bandpass', 600, 1.2]], ambBus);
    // Sota l'aigua: pressió sorda
    layers.under = chain(loopNoise(brownBuf), [['lowpass', 260, 0.8]], ambBus);
    // Motor: dues serres desafinades + submúltiple, filtrades, amb el «put-put» com a trèmolo
    const mGain = ctx.createGain(); mGain.gain.value = 0;
    const mFilt = ctx.createBiquadFilter(); mFilt.type = 'lowpass'; mFilt.frequency.value = 320; mFilt.Q.value = 2;
    const trem = ctx.createGain(); trem.gain.value = 0.6;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth';
    const o3 = ctx.createOscillator(); o3.type = 'square';
    const lfo = ctx.createOscillator(); lfo.type = 'sine';
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 0.4;
    lfo.connect(lfoAmt).connect(trem.gain);
    for (const o of [o1, o2, o3]) o.connect(mFilt);
    mFilt.connect(trem).connect(mGain).connect(ambBus);
    for (const o of [o1, o2, o3, lfo]) o.start();
    layers.motor = { gain: mGain, filt: mFilt, o1, o2, o3, lfo };

    for (const k of ['sea', 'foam', 'wind', 'under']) layers[k].gain.gain.value = 0;
    applyMix();
    startMusic();
  }
  function chain(src, filters, out) {
    let node = src;
    const nodes = [];
    for (const [type, f, q] of filters) {
      const b = ctx.createBiquadFilter();
      b.type = type; b.frequency.value = f; b.Q.value = q;
      node.connect(b); node = b; nodes.push(b);
    }
    const g = ctx.createGain();
    node.connect(g).connect(out);
    return { src, filters: nodes, gain: g };
  }
  function applyMix() {
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(mode === 'off' ? 0 : TUNING.audio.master, now, 0.08);
    musicBus.gain.setTargetAtTime(mode === 'all' ? TUNING.audio.music : 0, now, 0.4);
  }
  const ramp = (param, v, tc = 0.25) => param.setTargetAtTime(v, ctx.currentTime, tc);

  // ---------- Estat del món (cada fotograma) ----------
  // p: { scene: 'menu'|'sea'|'dock'|'dive', speed, maxSpeed, quiet, storm, portNear (0..1), hour, depth }
  let swellT = 0;
  let gullTimer = 2;
  let breathTimer = 1.5;
  api.update = (dt, p) => {
    if (!ctx || ctx.state !== 'running' || mode === 'off') return;
    if (p.scene !== scene) { scene = p.scene; nextPhrase = Math.min(nextPhrase, ctx.currentTime + 1.5); }
    swellT += dt;
    const storm = p.storm || 0;
    const under = scene === 'dive';
    // Onades: dues ones lentes desfasades donen un vaivé natural
    const swell = 0.55 + 0.3 * Math.sin(swellT * 0.55) + 0.15 * Math.sin(swellT * 1.37 + 1.1);
    const calm = scene === 'dock' ? 0.55 : 1;
    ramp(layers.sea.gain.gain, under ? 0 : (0.55 + 0.35 * storm) * calm * (0.7 + 0.3 * swell), 0.3);
    ramp(layers.foam.gain.gain, under ? 0 : (0.05 + 0.1 * storm) * calm * swell * swell, 0.2);
    layers.foam.filters[0].frequency.setTargetAtTime(1100 + 900 * swell, ctx.currentTime, 0.3);
    ramp(layers.wind.gain.gain, under ? 0 : storm * 0.22 * (0.6 + 0.4 * Math.sin(swellT * 0.31)), 0.4);
    layers.wind.filters[0].frequency.setTargetAtTime(450 + 350 * (0.5 + 0.5 * Math.sin(swellT * 0.23)), ctx.currentTime, 0.5);
    ramp(layers.under.gain.gain, under ? 0.7 + 0.15 * Math.sin(swellT * 0.4) : 0, 0.5);

    // Motor: ralentí quan navegues, més greu i fort amb la velocitat. El motor silenciós sona la meitat.
    const m = layers.motor;
    const sea = scene === 'sea';
    const k = sea ? Math.min(1, Math.abs(p.speed || 0) / (p.maxSpeed || 10)) : 0;
    const base = 34 + 46 * k;
    m.o1.frequency.setTargetAtTime(base, ctx.currentTime, 0.15);
    m.o2.frequency.setTargetAtTime(base * 1.013, ctx.currentTime, 0.15);
    m.o3.frequency.setTargetAtTime(base / 2, ctx.currentTime, 0.15);
    m.lfo.frequency.setTargetAtTime(base / 4, ctx.currentTime, 0.15);
    m.filt.frequency.setTargetAtTime(220 + 520 * k, ctx.currentTime, 0.2);
    ramp(m.gain.gain, sea ? (0.05 + 0.2 * k) * (p.quiet ? 0.5 : 1) : 0, 0.2);

    // Gavines: sobretot a prop dels ports i de dia; mai sota l'aigua
    gullTimer -= dt;
    if (gullTimer <= 0) {
      const day = (p.hour ?? 12) < 19.5;
      const near = scene === 'dock' || scene === 'menu' ? 1 : (p.portNear || 0);
      gullTimer = rnd(4, 9) / (0.35 + near);
      if (!under && day && Math.random() < 0.35 + 0.6 * near) gullCall(0.25 + 0.75 * near);
    }
    // Respiració del bus: inspiració (xiulet del regulador) i bombolles en expirar
    if (under) {
      breathTimer -= dt;
      if (breathTimer <= 0) { breathTimer = rnd(4.2, 5.2); breath(); }
    } else breathTimer = 1.5;
  };

  // ---------- Peces bàsiques per als efectes ----------
  function env(g, t, a, peak, d, end = 0.0001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + d);
  }
  function tone({ type = 'sine', f, f2, t = 0, a = 0.005, d = 0.3, v = 0.3, out = sfxBus, wet = 0, glide }) {
    const t0 = ctx.currentTime + t;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + (glide || a + d));
    const g = ctx.createGain();
    env(g, t0, a, v, d);
    o.connect(g).connect(out);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(echo); }
    o.start(t0);
    o.stop(t0 + a + d + 0.05);
    return o;
  }
  function noise({ t = 0, a = 0.005, d = 0.3, v = 0.3, type = 'bandpass', f = 1000, f2, q = 1, out = sfxBus }) {
    const t0 = ctx.currentTime + t;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const b = ctx.createBiquadFilter();
    b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t0);
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, t0 + a + d);
    const g = ctx.createGain();
    env(g, t0, a, v, d);
    s.connect(b).connect(g).connect(out);
    s.start(t0, Math.random() * 2);
    s.stop(t0 + a + d + 0.05);
  }
  const splash = (t = 0, v = 0.5, big = false) => {
    noise({ t, a: 0.01, d: big ? 0.9 : 0.45, v, type: 'lowpass', f: big ? 3500 : 2600, f2: 300, q: 0.5 });
    tone({ f: big ? 260 : 520, f2: big ? 90 : 160, t, d: 0.12, v: v * 0.5 });
  };
  const bubbles = (t = 0, n = 6, v = 0.12) => {
    for (let i = 0; i < n; i++) {
      const f = rnd(350, 900);
      tone({ f, f2: f * rnd(1.6, 2.4), t: t + i * rnd(0.04, 0.12), a: 0.004, d: 0.05, v: v * rnd(0.5, 1) });
    }
  };
  const knock = (t = 0, f = 190, v = 0.35) => {
    tone({ type: 'triangle', f, f2: f * 0.6, t, a: 0.002, d: 0.12, v });
    noise({ t, a: 0.001, d: 0.03, v: v * 0.6, f: 2200, q: 2 });
  };
  const bell = (m, t = 0, v = 0.18, wet = 0.4) => {
    const f = mtof(m);
    tone({ f, t, a: 0.003, d: 1.1, v, wet });
    tone({ f: f * 2.01, t, a: 0.003, d: 0.5, v: v * 0.35, wet });
  };
  function gullCall(intensity) {
    // «Kiau-kiau»: serra filtrada que baixa ràpid, repetida 1–4 vegades, una mica lluny
    const n = 1 + Math.floor(Math.random() * 3.4);
    const f0 = rnd(1150, 1500);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    let out = ambBus;
    if (pan) { pan.pan.value = rnd(-0.8, 0.8); pan.connect(ambBus); out = pan; }
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 2.5;
    bp.connect(out);
    for (let i = 0; i < n; i++) {
      const t = i * rnd(0.28, 0.4);
      const f = f0 * rnd(0.95, 1.05);
      tone({ type: 'sawtooth', f: f * 0.8, f2: f * 0.62, t, a: 0.03, d: 0.22, v: 0.05 * intensity, out: bp, glide: 0.25 });
      tone({ type: 'sine', f: f * 1.6, f2: f * 1.25, t, a: 0.03, d: 0.18, v: 0.03 * intensity, out: bp, glide: 0.2 });
    }
  }
  function breath() {
    noise({ a: 0.5, d: 0.8, v: 0.08, f: 2400, q: 1.5, out: ambBus });
    const s = ctx.createGain(); s.gain.value = 1; s.connect(ambBus);
    for (let i = 0; i < 14; i++) {
      const f = rnd(250, 700);
      tone({ f, f2: f * rnd(1.8, 2.6), t: 1.6 + i * rnd(0.05, 0.11), a: 0.004, d: 0.06, v: rnd(0.03, 0.07), out: s });
    }
  }

  // ---------- Efectes amb nom ----------
  const SFX = {
    click: () => knock(0, 900, 0.07),
    cast: () => {
      noise({ a: 0.05, d: 0.35, v: 0.18, f: 3000, f2: 700, q: 1.2 });
      splash(0.45, 0.22);
    },
    bite: () => {
      splash(0, 0.3);
      bell(93, 0.02, 0.09, 0.1); bell(93, 0.16, 0.07, 0.1);
    },
    reel: () => { for (let i = 0; i < 14; i++) noise({ t: i * 0.035, a: 0.001, d: 0.015, v: 0.12, f: 3800, q: 4 }); },
    catch: () => {
      splash(0, 0.4);
      [74, 78, 81, 86].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), t: 0.15 + i * 0.09, d: 0.35, v: 0.13, wet: 0.2 }));
    },
    escape: () => {
      splash(0, 0.3);
      tone({ type: 'triangle', f: mtof(69), t: 0.15, d: 0.25, v: 0.1 });
      tone({ type: 'triangle', f: mtof(64), t: 0.32, d: 0.4, v: 0.1 });
    },
    bark: () => {
      // «Guau, guau!» d'un gos mitjà i content
      for (const t of [0, 0.22]) {
        tone({ type: 'sawtooth', f: 620, f2: 330, t, a: 0.01, d: 0.13, v: 0.12, glide: 0.12 });
        tone({ type: 'square', f: 310, f2: 180, t, a: 0.01, d: 0.1, v: 0.05 });
        noise({ t, a: 0.005, d: 0.08, v: 0.07, f: 1200, q: 1 });
      }
    },
    place: () => knock(0, 170, 0.3),
    rotate: () => knock(0, 260, 0.18),
    coin: () => {
      tone({ type: 'square', f: mtof(83), d: 0.08, v: 0.06 });
      tone({ type: 'square', f: mtof(88), t: 0.08, d: 0.35, v: 0.06 });
      bell(95, 0.08, 0.06, 0.2);
    },
    dock: () => {
      tone({ f: 85, f2: 55, d: 0.35, v: 0.35 });
      noise({ d: 0.2, v: 0.12, type: 'lowpass', f: 800 });
      tone({ type: 'sawtooth', f: 210, f2: 170, t: 0.25, a: 0.05, d: 0.3, v: 0.03, glide: 0.35 });
      bell(81, 0.5, 0.05, 0.4);
    },
    undock: () => { splash(0, 0.18); tone({ type: 'sawtooth', f: 40, f2: 70, a: 0.1, d: 0.6, v: 0.05 }); },
    ping: () => {
      tone({ f: 1180, a: 0.004, d: 1.4, v: 0.22, wet: 0.9 });
      tone({ f: 1180, t: 0.9, a: 0.004, d: 0.9, v: 0.06, wet: 0.6 });
    },
    discover: () => [74, 78, 81, 85, 86].forEach((m, i) => bell(m, i * 0.11, 0.1, 0.35)),
    clue: () => [62, 66, 68, 73, 76].forEach((m, i) => bell(m, i * 0.16, 0.08, 0.6)),
    good: () => { bell(86, 0, 0.08); bell(90, 0.1, 0.07); },
    warn: () => {
      tone({ type: 'triangle', f: mtof(69), d: 0.18, v: 0.09 });
      tone({ type: 'triangle', f: mtof(65), t: 0.17, d: 0.3, v: 0.09 });
    },
    diveIn: () => { splash(0, 0.55, true); bubbles(0.25, 14, 0.12); },
    surface: () => { bubbles(0, 8, 0.08); splash(0.35, 0.35); noise({ t: 0.6, a: 0.05, d: 0.5, v: 0.06, f: 1800, q: 1 }); },
    scan: () => { tone({ f: 1400, d: 0.06, v: 0.08 }); tone({ f: 1870, t: 0.08, d: 0.08, v: 0.08 }); },
    pick: () => { bubbles(0, 4, 0.1); bell(88, 0.1, 0.08, 0.3); },
    oxygen: () => { tone({ f: 880, d: 0.12, v: 0.12 }); tone({ f: 880, t: 0.22, d: 0.12, v: 0.12 }); },
    bidUp: (step = 0) => knock(0, 300 + step * 35, 0.16),
    bidDown: (step = 0) => tone({ type: 'square', f: 1050 - step * 70, d: 0.05, v: 0.04 }),
    gavel: () => { knock(0, 140, 0.45); knock(0.16, 140, 0.4); SFX.coin(); },
    upgrade: () => [62, 66, 69, 74].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), t: i * 0.1, d: i === 3 ? 0.7 : 0.2, v: 0.12, wet: 0.3 })),
    fanfare: () => {
      [62, 66, 69, 74, 78].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), t: i * 0.12, d: 0.3, v: 0.12, wet: 0.3 }));
      [74, 78, 81].forEach((m) => tone({ type: 'triangle', f: mtof(m), t: 0.65, d: 1.2, v: 0.08, wet: 0.4 }));
    },
    morning: () => [69, 74, 78, 81].forEach((m, i) => bell(m, i * 0.35, 0.07, 0.6)),
    storm: () => noise({ a: 1.2, d: 2, v: 0.12, f: 500, f2: 250, q: 0.8 }),
  };
  /** Efecte concret (anul·la el so genèric de l'avís que arribi just després). */
  api.play = (name, arg) => {
    api.played.push(name);
    if (api.played.length > 40) api.played.shift();
    if (name !== 'click') lastSpecific = performance.now();
    if (!ctx || ctx.state !== 'running' || mode === 'off' || !SFX[name]) return;
    try { SFX[name](arg); } catch { /* un so que falla no ha d'aturar el joc */ }
  };
  /** So suau segons el tipus d'avís ('good', 'warn', 'clue'), si cap efecte concret no ha sonat ara mateix. */
  api.notify = (kind) => {
    const map = { good: 'good', warn: 'warn', clue: 'clue' };
    if (!map[kind]) return;
    const t0 = performance.now();
    setTimeout(() => {
      if (Math.abs(lastSpecific - t0) < 250) return;
      api.play(map[kind]);
      lastSpecific = 0;
    }, 60);
  };

  // ---------- Música generativa ----------
  function ksBuffer(midi) {
    if (ksCache.has(midi)) return ksCache.get(midi);
    // Corda pinçada (Karplus-Strong)
    const sr = ctx.sampleRate;
    const f = mtof(midi);
    const len = Math.floor(sr * 2.6);
    const N = Math.max(2, Math.round(sr / f));
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; prev = prev * 0.5 + w * 0.5; d[i] = prev; }
    const decay = 0.4985 + Math.min(0.0012, f / 1e6);
    for (let i = N; i < len; i++) d[i] = decay * (d[i - N] + d[i - N - 1 < 0 ? 0 : i - N - 1]);
    ksCache.set(midi, buf);
    return buf;
  }
  function pluck(midi, t, v = 0.3) {
    const s = ctx.createBufferSource();
    s.buffer = ksBuffer(midi);
    const g = ctx.createGain();
    g.gain.value = v;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    s.connect(lp).connect(g).connect(musicBus);
    const w = ctx.createGain(); w.gain.value = 0.25; g.connect(w).connect(echo);
    s.start(t);
    s.stop(t + 2.6);
  }
  function pad(notes, t, dur) {
    for (const m of notes) {
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = mtof(m);
        o.detune.value = det;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.035, t + dur * 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        o.connect(lp).connect(g).connect(musicBus);
        o.start(t); o.stop(t + dur + 0.1);
      }
    }
  }
  let nextPhrase = 0;
  let musicTimer = null;
  function startMusic() {
    nextPhrase = ctx.currentTime + 2;
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || mode !== 'all') return;
      if (ctx.currentTime < nextPhrase - 0.3) return;
      const t0 = Math.max(nextPhrase, ctx.currentTime + 0.1);
      nextPhrase = t0 + (scene === 'dive' ? divePhrase(t0) : guitarPhrase(t0)) + rnd(6, 14);
    }, 250);
  }
  /** Frase de guitarra (8 compassos). Retorna la durada. */
  function guitarPhrase(t0) {
    const beat = 60 / rnd(72, 82);
    const prog = pick(PROGRESSIONS);
    const pattern = pick(PATTERNS);
    const bars = 8;
    for (let b = 0; b < bars; b++) {
      const ch = CHORDS[prog[b % prog.length]];
      for (let i = 0; i < 8; i++) {
        const idx = pattern[i];
        if (idx < 0 || (i > 0 && Math.random() < 0.18)) continue;
        const swing = i % 2 ? beat * 0.08 : 0;
        pluck(ch[idx], t0 + b * 4 * beat + i * beat / 2 + swing, i === 0 ? 0.32 : 0.22);
      }
      // Melodia esporàdica (només a la segona meitat de la frase)
      if (b >= 4 && Math.random() < 0.6) {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let j = 0; j < n; j++) pluck(pick(MELODY), t0 + b * 4 * beat + (1 + j) * beat, 0.18);
      }
    }
    return bars * 4 * beat;
  }
  function divePhrase(t0) {
    const dur = 7;
    const chords = [pick(PADS), pick(PADS)];
    chords.forEach((c, i) => pad(c, t0 + i * dur, dur + 1));
    // Espurnes agudes com llum filtrada
    for (let i = 0; i < 5; i++) if (Math.random() < 0.6) pluck(pick(MELODY) + 12, t0 + rnd(1, dur * 2 - 1), 0.08);
    return dur * 2;
  }

  /** Nivell RMS de la sortida (0 = silenci). Per a les proves. */
  api.level = () => {
    if (!analyser) return 0;
    const d = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(d);
    let sum = 0;
    for (const v of d) sum += v * v;
    return Math.sqrt(sum / d.length);
  };
  api.dispose = () => { if (musicTimer) clearInterval(musicTimer); if (ctx) ctx.close(); };
  return api;
}
