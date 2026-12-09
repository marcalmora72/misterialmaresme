// Misteris del Maresme — Fase 1: arrencada, bucle de joc i connexió entre mòduls.

import * as THREE from 'three';
import { TUNING } from './config.js';
import { MASNOU_POOL, getSpecies } from './data/species.js';
import { createSaveSystem } from './core/saveSystem.js';
import { createGame } from './core/gameState.js';
import { createFishing } from './core/fishing.js';
import { usedCells } from './core/cargoGrid.js';
import { waveHeight } from './core/waves.js';
import { LAYOUT, harborCalm, insideBasin } from './core/worldLayout.js';
import { createSky, createLights, createWater, SKY } from './world/environment.js';
import { buildPort } from './world/port.js';
import { createPlayerBoat } from './world/boat.js';
import { createCameraRig } from './world/cameraRig.js';
import { createInput } from './input/input.js';
import { createCargoView } from './ui/cargoView.js';
import { createScreens } from './ui/screens.js';

const $ = (id) => document.getElementById(id);

// ---------- Avisos ----------
function toast(text, kind = '') {
  const box = $('toasts');
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = text;
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), 2800);
}

// ---------- Renderitzador i escena ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(SKY.fog, 220, 700);
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 4000);
scene.add(createSky());
const lights = createLights(scene);
const water = createWater();
scene.add(water.mesh);
const port = buildPort(scene);

// Anella que marca l'amarrador
const dockRing = new THREE.Mesh(
  new THREE.TorusGeometry(4.2, 0.22, 6, 32),
  new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.8 }),
);
dockRing.rotation.x = -Math.PI / 2;
dockRing.position.set(LAYOUT.mooring.x, 0.2, LAYOUT.mooring.z);
scene.add(dockRing);

// ---------- Estat de la partida ----------
const saveSystem = createSaveSystem(TUNING.save);
const game = createGame(saveSystem);
const hadSave = game.load();

const boat = createPlayerBoat(scene, game.state.boat);
const rig = createCameraRig(camera);
const input = createInput({ canvas, joystick: $('joystick') });
const fishing = createFishing(TUNING.fishing, MASNOU_POOL);

// Pantalla tàctil: mostrem joystick i amaguem les dreceres de teclat
const coarse = window.matchMedia('(pointer: coarse)').matches;
if (coarse) document.body.classList.add('touch');
window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

// ---------- Vistes de la bodega i pantalles ----------
const cargoViews = {
  sea: createCargoView({ game, toast }),
  port: createCargoView({ game, toast }),
};
$('screen-cargo').querySelector('[data-slot="cargo"]').appendChild(cargoViews.sea.el);
$('screen-port').querySelector('[data-slot="cargo"]').appendChild(cargoViews.port.el);

let mode = 'menu'; // 'menu' | 'play'
const screens = createScreens({
  game,
  cargoViews,
  input,
  toast,
  onUndock() {
    game.setDocked(false);
    boat.setPose(LAYOUT.mooring);
    rig.mode = 'follow';
    toast('Bon vent! Surt per la bocana cap a mar obert.');
  },
  onOpenChange(top) {
    $('hud').hidden = mode !== 'play' || top === 'menu';
    if (top && top !== 'menu') stopFishing();
  },
});

// ---------- HUD ----------
const hud = {
  coins: document.querySelector('[data-ref="coins"]'),
  hold: document.querySelector('[data-ref="hold"]'),
  prompt: document.querySelector('[data-ref="prompt"]'),
  fishBtn: document.querySelector('.fish-btn'),
  portBtn: document.querySelector('.port-btn'),
};
function updateHudStatic() {
  const s = game.state;
  hud.coins.textContent = s.coins;
  hud.hold.textContent = `Bodega ${usedCells(s.cargo)}/${s.cargo.cols * s.cargo.rows}`;
}
game.onChange(({ action, ok }) => {
  updateHudStatic();
  if (ok && action !== 'pose') flashSaved();
});
function flashSaved() {
  for (const chip of document.querySelectorAll('.save-chip')) {
    chip.classList.toggle('warn', !saveSystem.persistent);
    chip.classList.remove('flash');
    void chip.offsetWidth;
    chip.classList.add('flash');
  }
}
document.getElementById('hud').addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (b) input.emit(b.dataset.action, e);
});

// ---------- Pesca ----------
function stopFishing() {
  if (fishing.phase !== 'idle') fishing.cancel();
  boat.setFishing('idle');
}
function fishingBlockReason() {
  const b = boat.body;
  const m = LAYOUT.mooring;
  if (game.hasPending()) return 'pending';
  if (insideBasin(b.x, b.z) || Math.hypot(b.x - m.x, b.z - m.z) < TUNING.fishing.minDistanceFromMooring) {
    return 'Dins del port no es pesca. Surt per la bocana cap a mar obert.';
  }
  if (Math.abs(b.speed) > TUNING.fishing.maxSpeedToCast) return 'Atura la barca per tirar la canya.';
  return null;
}
function onFishAction() {
  if (fishing.phase === 'idle') {
    const why = fishingBlockReason();
    if (why === 'pending') {
      toast('Primer col·loca la captura nova a la bodega.');
      screens.open('cargo');
      return;
    }
    if (why) { toast(why, 'warn'); return; }
    fishing.cast();
    boat.setFishing('waiting');
    return;
  }
  const r = fishing.reel();
  boat.setFishing('idle');
  if (r && r.caught) {
    const res = game.addCatch(r.caught);
    if (res.ok) {
      const sp = getSpecies(r.caught);
      toast(`Has pescat: ${sp.name}!`, 'good');
      boat.react('catch');
      bark();
      setTimeout(() => {
        if (mode === 'play' && !screens.top) screens.open('cargo');
      }, 900);
    }
  } else if (r && r.early) {
    toast("Massa d'hora! Espera que el suro s'enfonsi.");
  }
}

// Bombolla «Guau!» damunt del gos
const barkEl = $('bark');
let barkTimer = 0;
function bark() {
  barkTimer = 1.4;
  barkEl.hidden = false;
}

// ---------- Accions d'entrada ----------
function nearPort() {
  const b = boat.body;
  const m = LAYOUT.mooring;
  return Math.hypot(b.x - m.x, b.z - m.z) < TUNING.port.dockRadius;
}
function dock() {
  if (!nearPort()) { toast('Apropa\'t a l\'amarrador (l\'anella groga) dins del port.', 'warn'); return; }
  if (Math.abs(boat.body.speed) > TUNING.port.maxDockSpeed) { toast('Massa ràpid! Redueix per amarrar.', 'warn'); return; }
  stopFishing();
  game.setDocked(true);
  boat.setPose(LAYOUT.mooring);
  boat.react('dock');
  screens.open('port');
}

input.on((action) => {
  if (screens.modal.open) {
    if (action === 'back') screens.modal.close(false);
    return;
  }
  const top = screens.top;
  if (action === 'back') { screens.back(); return; }
  if (action === 'rotate') {
    if (top === 'cargo') cargoViews.sea.rotate();
    if (top === 'port') cargoViews.port.rotate();
    return;
  }
  if (mode !== 'play') return;
  if (action === 'help') { if (top === 'help') screens.back(); else screens.open('help'); return; }
  if (action === 'cargo') {
    if (top === 'cargo') screens.back();
    else if (!top) screens.open('cargo');
    return;
  }
  if (top) return; // amb una pantalla oberta no naveguem ni pesquem
  if (action === 'fish') onFishAction();
  if (action === 'port') dock();
});

// ---------- Menú inicial ----------
const menu = $('screen-menu');
const playBtn = menu.querySelector('[data-act="play"]');
const newBtn = menu.querySelector('[data-act="new"]');
const saveNote = menu.querySelector('[data-ref="savenote"]');
function refreshMenu() {
  const has = saveSystem.load() !== null && (game.state.stats.caught > 0 || game.state.coins !== TUNING.economy.startCoins);
  playBtn.textContent = has ? 'Continuar' : 'Jugar';
  newBtn.hidden = !has;
  saveNote.textContent = saveSystem.persistent
    ? (has ? `Partida desada: ${game.state.coins} monedes, ${game.state.stats.caught} captures.` : 'El progrés es desa automàticament en aquest navegador.')
    : 'Aquest navegador no permet desar: el progrés es perdrà en tancar la pàgina.';
}
function startPlay() {
  mode = 'play';
  screens.clear();
  rig.mode = 'follow';
  rig.snap(boat.body, boat.body.heading);
  updateHudStatic();
  if (game.state.docked) {
    boat.setPose(LAYOUT.mooring);
    screens.open('port');
  } else if (!game.state.stats.caught) {
    toast('Surt de la dàrsena per la bocana, entre les boies verda i vermella.');
  }
}
playBtn.onclick = startPlay;
menu.querySelector('[data-act="help"]').onclick = () => screens.open('help');
newBtn.onclick = async () => {
  const ok = await screens.modal.ask('Començar una partida nova? Es perdrà el progrés desat en aquest navegador.', 'Començar');
  if (!ok) return;
  game.newGame();
  boat.setPose(game.state.boat);
  refreshMenu();
  toast('Partida nova preparada.');
};

// ---------- Desat periòdic de la posició ----------
let poseTimer = 0;
let lastSavedPose = '';
function savePose(force = false) {
  if (game.state.docked) return;
  const b = boat.body;
  const key = `${b.x.toFixed(1)},${b.z.toFixed(1)},${b.heading.toFixed(2)}`;
  if (!force && key === lastSavedPose) return;
  lastSavedPose = key;
  game.saveBoatPose(b.x, b.z, b.heading);
}
window.addEventListener('pagehide', () => savePose(true));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') savePose(true);
});

// ---------- Límits suaus del món (sense murs invisibles durs ni càstigs) ----------
let limitToastCooldown = 0;
function softLimits(dt) {
  const b = boat.body;
  const W = TUNING.world;
  let pushed = false;
  if (b.x > W.seaLimitX) { b.x -= (b.x - W.seaLimitX) * Math.min(1, dt * 1.5); pushed = true; }
  if (b.z < W.northLimitZ) { b.z += (W.northLimitZ - b.z) * Math.min(1, dt * 1.5); pushed = true; }
  if (b.z > W.southLimitZ) { b.z -= (b.z - W.southLimitZ) * Math.min(1, dt * 1.5); pushed = true; }
  if (pushed) {
    b.speed *= 1 - Math.min(1, dt * 0.8);
    if (limitToastCooldown <= 0) {
      toast('El corrent et torna suaument cap a la costa del Masnou.');
      limitToastCooldown = 6;
    }
  }
  limitToastCooldown -= dt;
}

// ---------- Guia de la primera sortida ----------
function guideText() {
  const s = game.state;
  const b = boat.body;
  if (fishing.phase === 'waiting') return { text: 'Esperant que piqui… Quan el suro s\'enfonsi, prem Estirar.', cls: '' };
  if (fishing.phase === 'bite') return { text: 'Pica! Estira ara!', cls: 'bite' };
  if (s.stats.sold > 0) return null;
  const used = usedCells(s.cargo);
  const total = s.cargo.cols * s.cargo.rows;
  if (used >= total * 0.6) return { text: 'Bodega gairebé plena! Torna a Port Masnou i amarra a l\'anella groga per vendre a la Llotja.', cls: '' };
  if (insideBasin(b.x, b.z) && s.stats.caught === 0) return { text: 'Surt per la bocana (entre la boia verda i la vermella) cap a mar obert.', cls: '' };
  if (!insideBasin(b.x, b.z) && s.stats.caught < 2) {
    if (Math.abs(b.speed) > TUNING.fishing.maxSpeedToCast) return { text: 'Atura la barca fora del port i prem Pescar.', cls: '' };
    return { text: 'Prem Pescar per tirar la canya.', cls: '' };
  }
  return null;
}

// ---------- Bucle principal ----------
const clock = new THREE.Clock();
let t = 0;
const dogWorld = new THREE.Vector3();

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 55; // més camp de visió en vertical (mòbil)
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  t += dt;

  const playing = mode === 'play' && !screens.top;
  const move = playing ? input.getMove() : { throttle: 0, steer: 0 };
  boat.update(dt, t, move);
  if (playing) softLimits(dt);

  // Pesca: si arrenques fort, es recull la línia
  if (fishing.phase !== 'idle') {
    if (Math.abs(boat.body.speed) > 2.6) {
      stopFishing();
      toast('Has recollit la línia en arrencar.');
    }
    const ev = fishing.update(dt);
    if (ev === 'bite') { boat.setFishing('bite'); boat.react('bite'); }
    if (ev === 'escaped') { boat.setFishing('idle'); toast('El peix s\'ha escapat. Torna-hi!'); }
  }

  // Càmera
  const look = input.consumeLook();
  const showcase = mode === 'menu' || screens.top === 'port';
  rig.mode = showcase ? 'showcase' : 'follow';
  rig.update(dt, boat.root.position, boat.body.heading, showcase ? null : look);

  water.update(t, camera.position);
  port.update(t, (x, z) => waveHeight(x, z, t, harborCalm(x, z)));
  lights.sun.position.copy(boat.root.position).add(new THREE.Vector3(110, 85, 50));
  lights.sun.target.position.copy(boat.root.position);

  // Anella de l'amarrador
  const mdist = Math.hypot(boat.body.x - LAYOUT.mooring.x, boat.body.z - LAYOUT.mooring.z);
  dockRing.visible = mode === 'play' && !game.state.docked && mdist < 120;
  dockRing.material.opacity = 0.55 + Math.sin(t * 3) * 0.25;
  dockRing.position.y = 0.25 + Math.sin(t * 1.5) * 0.05;

  // HUD
  if (mode === 'play') {
    const near = nearPort() && !game.state.docked;
    hud.portBtn.hidden = !near;
    hud.portBtn.classList.toggle('disabled', Math.abs(boat.body.speed) > TUNING.port.maxDockSpeed);
    const fb = hud.fishBtn;
    const label = fishing.phase === 'idle' ? (game.hasPending() ? 'Bodega' : 'Pescar') : fishing.phase === 'bite' ? 'Estirar!' : 'Recollir';
    if (fb.textContent !== label) fb.textContent = label;
    fb.classList.toggle('bite', fishing.phase === 'bite');
    const why = fishing.phase === 'idle' ? fishingBlockReason() : null;
    fb.classList.toggle('disabled', !!why && why !== 'pending');
    const g = guideText();
    hud.prompt.hidden = !g || !!screens.top;
    if (g) {
      if (hud.prompt.textContent !== g.text) hud.prompt.textContent = g.text;
      hud.prompt.className = `hud-prompt ${g.cls}`;
    }
    poseTimer += dt;
    if (poseTimer > TUNING.save.positionIntervalSec) {
      poseTimer = 0;
      savePose();
    }
  }

  // Bombolla del gos
  if (barkTimer > 0) {
    barkTimer -= dt;
    boat.dog.getWorldPosition(dogWorld);
    dogWorld.y += 1.6;
    dogWorld.project(camera);
    barkEl.style.left = `${(dogWorld.x * 0.5 + 0.5) * window.innerWidth}px`;
    barkEl.style.top = `${(-dogWorld.y * 0.5 + 0.5) * window.innerHeight}px`;
    if (barkTimer <= 0 || screens.top) barkEl.hidden = true;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// Arrencada
rig.snap(boat.root.position, boat.body.heading);
refreshMenu();
screens.open('menu');
$('loading').hidden = true;
updateHudStatic();
requestAnimationFrame(frame);

// Accés de depuració per a les proves automàtiques (no afecta el joc)
window.__maresme = { game, boat, fishing, screens, TUNING, LAYOUT, input, hadSave };
