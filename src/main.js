// Misteris del Maresme — Fases 1–4: arrencada, bucle de joc i connexió entre mòduls.

import * as THREE from 'three';
import { TUNING } from './config.js';
import { MASNOU_POOL, getSpecies } from './data/species.js';
import { PORTS, LANDMARKS, CALELLA, getPort } from './data/ports.js';
import { fmtHour } from './core/market.js';
import { createSaveSystem } from './core/saveSystem.js';
import { createGame } from './core/gameState.js';
import { createFishing } from './core/fishing.js';
import { usedCells } from './core/cargoGrid.js';
import { waveHeight, SEA } from './core/waves.js';
import { LAYOUT, harborCalm, insideBasin, inPosidonia, depthAt, hazardNear, getHarbor, nearestHarbor } from './core/worldLayout.js';
import { createSky, createLights, createWater, applyTimeOfDay, applyWeather, SKY, SUN_DIR } from './world/environment.js';
import { buildCoast } from './world/coast.js';
import { createPlayerBoat } from './world/boat.js';
import { createCameraRig } from './world/cameraRig.js';
import { createInput } from './input/input.js';
import { createCargoView } from './ui/cargoView.js';
import { createScreens } from './ui/screens.js';
import { createDiveMode } from './diveMode.js';
import { DIVE_ZONES, diveZoneAt } from './data/marineLife.js';
import { createExpedition } from './expedition.js';
import { createAudio } from './audio/audio.js';

const $ = (id) => document.getElementById(id);

// ---------- So (arrenca amb el primer gest; botons «So» al menú, al HUD i sota l'aigua) ----------
const audio = createAudio();
const sfx = (name, arg) => audio.play(name, arg);
document.querySelectorAll('.sound-btn').forEach((b) => audio.bindButton(b));

// ---------- Avisos ----------
function toast(text, kind = '') {
  const box = $('toasts');
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = text;
  box.appendChild(t);
  audio.notify(kind);
  while (box.children.length > 3) box.firstChild.remove();
  // Els textos llargs (inventari arqueològic, pistes) es queden més estona
  setTimeout(() => t.remove(), Math.max(2800, Math.min(7000, text.length * 55)));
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
const coast = buildCoast(scene);

// Anelles que marquen l'amarrador de cada port
const ringGeo = new THREE.TorusGeometry(4.2, 0.22, 6, 32);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.8 });
const dockRings = LAYOUT.harbors.map((h) => {
  const r = new THREE.Mesh(ringGeo, ringMat);
  r.rotation.x = -Math.PI / 2;
  r.position.set(h.mooring.x, 0.2, h.mooring.z);
  r.userData.harbor = h;
  scene.add(r);
  return r;
});

// ---------- Estat de la partida ----------
const saveSystem = createSaveSystem(TUNING.save);
const game = createGame(saveSystem);
const hadSave = game.load();

const boat = createPlayerBoat(scene, game.state.boat);
// La millora del motor (Port Balís) s'aplica a la física sense tocar la configuració base.
function applyUpgrades() {
  const m = game.state.upgrades.motor ? TUNING.upgrades.motor : null;
  boat.body.tuning = m ? { ...TUNING.boat, maxSpeed: TUNING.boat.maxSpeed * m.speedFactor } : TUNING.boat;
}
applyUpgrades();
// Si la pestanya es va tancar a mitja immersió, les mostres de la bossa no es perden
if (game.state.diveBag.length) game.board();
/** Port on som amarrats (o l'últim conegut) */
const dockedHarbor = () => getHarbor(game.state.dockedAt || 'masnou');
const rig = createCameraRig(camera);
const input = createInput({ canvas, joystick: [$('joystick'), $('dive-joystick')] });
const fishing = createFishing(TUNING.fishing, MASNOU_POOL);

// Pantalla tàctil: mostrem joystick i amaguem les dreceres de teclat
const coarse = window.matchMedia('(pointer: coarse)').matches;
if (coarse) document.body.classList.add('touch');
window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

// ---------- Fase 4: sonar, jaciments, enfilació del nord i temporals ----------
const expedition = createExpedition({ scene, game, boat, toast, sfx });

// ---------- Vistes de la bodega i pantalles ----------
const cargoViews = {
  sea: createCargoView({ game, toast, sfx }),
  port: createCargoView({ game, toast, sfx }),
};
$('screen-cargo').querySelector('[data-slot="cargo"]').appendChild(cargoViews.sea.el);
$('screen-port').querySelector('[data-slot="cargo"]').appendChild(cargoViews.port.el);

let mode = 'menu'; // 'menu' | 'play'
const screens = createScreens({
  game,
  getBoat: () => boat.body,
  cargoViews,
  input,
  toast,
  sfx,
  onUndock() {
    const h = dockedHarbor();
    game.setDocked(false);
    boat.setPose(h.mooring);
    rig.mode = 'follow';
    sfx('undock');
    toast(game.state.time.hour >= TUNING.day.endHour
      ? 'Ja és el capvespre: navega amb calma o torna a amarrar per descansar.'
      : 'Bon vent! Surt per la bocana cap a mar obert.');
  },
  onRest() {
    boat.react('dock');
    sfx('morning');
  },
  onClues: (ids) => expedition.notifyClues(ids),
  onOpenChange(top) {
    $('hud').hidden = mode !== 'play' || top === 'menu';
    document.body.classList.toggle('screen-open', !!top && top !== 'menu');
    if (top && top !== 'menu') stopFishing();
  },
});

// ---------- Submarinisme (Fase 3) ----------
const diveMode = createDiveMode({ camera, game, input, screens, toast, sfx, onClues: (ids) => expedition.notifyClues(ids), stormNow: () => expedition.stormNow() });
/** Zona d'immersió on es pot bussejar ara (aturat a prop de la boia), o null. */
function diveZoneHere() {
  const b = boat.body;
  if (game.state.docked) return null;
  return diveZoneAt(b.x, b.z, game.state.archaeo.revealed);
}
async function startDive() {
  const zone = diveZoneHere();
  if (!zone) { toast('Busca una boia de busseig (bandera vermella amb franja blanca).', 'warn'); return; }
  if (!game.state.upgrades.kit) { toast("Necessites l'equip de busseig i l'escàner: es compren a la Drassana de Marina Port Premià.", 'warn'); return; }
  if (Math.abs(boat.body.speed) > TUNING.diving.zoneRadiusStopSpeed) { toast('Atura la barca per fondejar i bussejar.', 'warn'); return; }
  if (game.hasPending()) { toast('Primer col·loca la captura a la bodega.'); screens.open('cargo'); return; }
  stopFishing();
  const b = boat.body;
  const r = game.startDive(zone.id, b.x, b.z);
  if (!r.ok) { toast(r.reason, 'warn'); return; }
  if (r.bonus) setTimeout(() => toast(`Fondeig respectuós fora de la posidònia: +${r.bonus} monedes de la Biòloga.`, 'good'), 1200);
  else if (r.onMeadow) setTimeout(() => toast("Has fondejat sobre la praderia: l'àncora en fa malbé les arrels. La propera vegada, fondeja a la sorra.", 'warn'), 1200);
  mode = 'dive';
  sfx('diveIn');
  await diveMode.enter(zone, {
    taken: r.taken,
    onExit() {
      mode = 'play';
      sfx('surface');
      boat.setPose(game.state.boat);
      rig.snap(boat.root.position, boat.body.heading);
      updateHudStatic();
      updateClock();
    },
  });
}

// ---------- HUD ----------
const hud = {
  coins: document.querySelector('[data-ref="coins"]'),
  clock: document.querySelector('[data-ref="clock"]'),
  depth: document.querySelector('[data-ref="depth"]'),
  next: document.querySelector('[data-ref="next"]'),
  hold: document.querySelector('[data-ref="hold"]'),
  prompt: document.querySelector('[data-ref="prompt"]'),
  fishBtn: document.querySelector('.fish-btn'),
  diveBtn: document.querySelector('.dive-btn'),
  portBtn: document.querySelector('.port-btn'),
};
function updateHudStatic() {
  const s = game.state;
  hud.coins.textContent = s.coins;
  hud.hold.textContent = `Bodega ${usedCells(s.cargo)}/${s.cargo.cols * s.cargo.rows}`;
}
let lastClockText = '';
function updateClock() {
  const s = game.state;
  const txt = `Dia ${s.time.day} · ${fmtHour(s.time.hour)}`;
  if (txt !== lastClockText) {
    hud.clock.textContent = txt;
    lastClockText = txt;
    hud.clock.parentElement.classList.toggle('dusk', s.time.hour >= 18);
  }
}
game.onChange(({ action, ok }) => {
  updateHudStatic();
  updateClock();
  if (ok && action === 'upgradeBoat') applyUpgrades();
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
  const m = nearestHarbor(b.z).mooring;
  if (game.hasPending()) return 'pending';
  if (insideBasin(b.x, b.z) || Math.hypot(b.x - m.x, b.z - m.z) < TUNING.fishing.minDistanceFromMooring) {
    return 'Dins del port no es pesca. Surt per la bocana cap a mar obert.';
  }
  if (inPosidonia(b.x, b.z)) return 'Praderia de posidònia protegida: aquí no es pesca. Allunya\'t de les boies verdes.';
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
    const motor = game.state.upgrades.motor ? TUNING.upgrades.motor.biteFactor : 1;
    fishing.cast(fishingPool(), motor);
    sfx('cast');
    boat.setFishing('waiting');
    return;
  }
  const r = fishing.reel();
  boat.setFishing('idle');
  if (r && !r.caught) sfx(r.early ? 'escape' : 'reel');
  if (r && r.caught) {
    const res = game.addCatch(r.caught);
    if (res.ok) {
      const sp = getSpecies(r.caught);
      sfx('catch');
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

/** Espècies de la zona: cada tram de costa té les seves (Calella, al nord, les més valuoses). */
function fishingPool() {
  const b = boat.body;
  if (b.z < CALELLA.z + 200) return CALELLA.pool;
  return nearestHarbor(b.z).pool || MASNOU_POOL;
}

// Bombolla «Guau!» damunt del gos
const barkEl = $('bark');
let barkTimer = 0;
function bark() {
  barkTimer = 1.4;
  setTimeout(() => sfx('bark'), 350);
  barkEl.hidden = false;
}

// ---------- Accions d'entrada ----------
/** Port amb l'amarrador a tocar (o null). */
function nearPort() {
  const b = boat.body;
  const h = nearestHarbor(b.z);
  const m = h.mooring;
  return Math.hypot(b.x - m.x, b.z - m.z) < TUNING.port.dockRadius ? h : null;
}
function dock() {
  const h = nearPort();
  if (!h) { toast('Apropa\'t a l\'amarrador (l\'anella groga) dins d\'un port.', 'warn'); return; }
  if (Math.abs(boat.body.speed) > TUNING.port.maxDockSpeed) { toast('Massa ràpid! Redueix per amarrar.', 'warn'); return; }
  stopFishing();
  game.setDocked(true, h.id);
  boat.setPose(h.mooring);
  boat.react('dock');
  sfx('dock');
  screens.open('port');
}

input.on((action) => {
  if (screens.modal.open) {
    if (action === 'back') screens.modal.close(false);
    return;
  }
  const top = screens.top;
  // Sota l'aigua: només l'ajuda obre pantalla; la resta d'accions són del bussejador
  if (mode === 'dive') {
    if (top) { if (action === 'back') screens.back(); return; }
    if (action === 'help') { screens.open('help'); return; }
    diveMode.handleAction(action);
    return;
  }
  if (action === 'tap') return;
  if (action === 'back') { screens.back(); return; }
  if (action === 'rotate') {
    if (top === 'cargo') cargoViews.sea.rotate();
    if (top === 'port') cargoViews.port.rotate();
    return;
  }
  if (mode !== 'play') return;
  if (action === 'help') { if (top === 'help') screens.back(); else screens.open('help'); return; }
  if (action === 'logbook') {
    if (top === 'logbook') screens.back();
    else if (!top || top === 'cargo' || top === 'chart' || top === 'encyclopedia') screens.open('logbook');
    return;
  }
  if (action === 'encyclopedia') {
    if (top === 'encyclopedia') screens.back();
    else if (!top || top === 'cargo' || top === 'chart') screens.open('encyclopedia');
    return;
  }
  if (action === 'chart') {
    if (top === 'chart') screens.back();
    else if (!top || top === 'cargo') screens.open('chart');
    return;
  }
  if (action === 'cargo') {
    if (top === 'cargo') screens.back();
    else if (!top) screens.open('cargo');
    return;
  }
  if (top) return; // amb una pantalla oberta no naveguem ni pesquem
  if (action === 'fish') onFishAction();
  if (action === 'dive') startDive();
  if (action === 'sonar') expedition.ping();
  // E / Enter: amarrar a prop d'un port o bussejar a prop d'una boia
  if (action === 'port') { if (!nearPort() && diveZoneHere()) startDive(); else dock(); }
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
  updateClock();
  if (game.state.docked) {
    boat.setPose(dockedHarbor().mooring);
    screens.open('port');
  }
}
playBtn.onclick = startPlay;
menu.querySelector('[data-act="help"]').onclick = () => screens.open('help');
newBtn.onclick = async () => {
  const ok = await screens.modal.ask('Començar una partida nova? Es perdrà el progrés desat en aquest navegador.', 'Començar');
  if (!ok) return;
  game.newGame();
  boat.setPose(game.state.boat);
  applyUpgrades();
  updateClock();
  refreshMenu();
  toast('Partida nova preparada.');
};

// ---------- Desat periòdic de la posició ----------
let poseTimer = 0;
let lastSavedPose = '';
function savePose(force = false) {
  if (game.state.docked) return;
  const b = boat.body;
  // L'hora també forma part de la clau: el rellotge es desa amb la posició.
  const key = `${b.x.toFixed(1)},${b.z.toFixed(1)},${b.heading.toFixed(2)},${game.state.time.hour.toFixed(2)}`;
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
      toast(b.z < W.northLimitZ + 5 ? 'Més enllà de Calella el corrent et torna suaument cap al Maresme.' : 'El corrent et torna suaument cap a la costa.');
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
  if (s.time.hour >= TUNING.day.endHour && !s.docked) return { text: 'Cau la tarda daurada. Amarra a qualsevol port i descansa fins demà.', cls: '' };
  if (expedition.storm > 0.3 && !s.docked) return { text: "Temporal suau: més onada i aigua tèrbola. Torna a port o espera que passi.", cls: '' };
  if (s.stats.sold > 0) {
    if (s.discovered.length < 2 && !insideBasin(b.x, b.z)) return { text: 'Navega cap al nord (amunt a la Carta, tecla M) per descobrir Marina Port Premià.', cls: '' };
    return null;
  }
  const used = usedCells(s.cargo);
  const total = s.cargo.cols * s.cargo.rows;
  if (used >= total * 0.6) return { text: 'Bodega gairebé plena! Torna a port i amarra a l\'anella groga per vendre a la Llotja.', cls: '' };
  if (insideBasin(b.x, b.z) && s.stats.caught === 0) return { text: 'Surt per la bocana (entre la boia verda i la vermella) cap a mar obert.', cls: '' };
  if (!insideBasin(b.x, b.z) && s.stats.caught < 2) {
    if (inPosidonia(b.x, b.z)) return { text: 'Aquí hi ha posidònia protegida: allunya\'t de les boies verdes per pescar.', cls: '' };
    if (Math.abs(b.speed) > TUNING.fishing.maxSpeedToCast) return { text: 'Atura la barca fora del port i prem Pescar.', cls: '' };
    return { text: 'Prem Pescar per tirar la canya.', cls: '' };
  }
  return null;
}

// ---------- Rellotge solar ----------
let duskToastShown = false;
function tickClock(dt) {
  const before = game.state.time.hour;
  game.tickTime(dt);
  const h = game.state.time.hour;
  if (before < 16 && h >= 16 && game.state.discovered.includes('arenys')) {
    toast('Són les 16:00: obre la subhasta electrònica de la Llotja d\'Arenys.', 'good');
  }
  if (h >= TUNING.day.endHour && !duskToastShown) {
    duskToastShown = true;
    toast('Tarda daurada! El dia de pesca s\'acaba: amarra i descansa fins demà.', 'good');
  }
  if (h < TUNING.day.endHour) duskToastShown = false;
  updateClock();
}

// ---------- Exploració: ports, fites i calat ----------
let exploreTimer = 0;
let hazardCooldown = 0;
let shallowCooldown = 0;
function explore(dt, binfo) {
  const b = boat.body;
  hazardCooldown -= dt;
  shallowCooldown -= dt;
  if (binfo && binfo.shallow && shallowCooldown <= 0) {
    toast(`Poc calat! La barca necessita ${String(TUNING.boat.draft).replace('.', ',')} m. Gira cap a mar obert.`, 'warn');
    shallowCooldown = 5;
  }
  exploreTimer -= dt;
  if (exploreTimer > 0) return;
  exploreTimer = 0.25;
  for (const h of LAYOUT.harbors) {
    if (game.state.discovered.includes(h.id)) continue;
    if (Math.hypot(b.x - h.mooring.x, b.z - h.mooring.z) < TUNING.discovery.portRadius) {
      const r = game.discover(h.id);
      if (r.ok) sfx('discover');
      if (r.ok) toast(`Port descobert: ${h.name}! (${h.draft} de calat)`, 'good');
    }
  }
  for (const l of LANDMARKS) {
    if (game.state.landmarks.includes(l.id)) continue;
    if (Math.hypot(b.x - l.x, b.z - l.z) < TUNING.discovery.landmarkRadius) {
      const r = game.discoverLandmark(l.id);
      if (r.ok) sfx('discover');
      if (r.ok) toast(`Fita a la vista: ${l.name}. ${l.detail || ''}`.trim(), 'good');
      if (r.ok && r.clue) setTimeout(() => expedition.notifyClues([r.clue]), 1800);
    }
  }
  const hz = hazardNear(b.x, b.z);
  if (hz && hazardCooldown <= 0 && Math.abs(b.speed) > 1.5) {
    toast(hz.kind === 'escull' ? `Compte: ${hz.name} a prop. Passa-hi pel costat de mar.` : `Compte: ${hz.name}. Aigua clara = poc fons.`, 'warn');
    hazardCooldown = 7;
  }
}

/** Indicador de fondària i del port següent cap al nord. */
let navTimer = 0;
function updateNav(dt) {
  navTimer -= dt;
  if (navTimer > 0) return;
  navTimer = 0.2;
  const b = boat.body;
  const d = depthAt(b.x, b.z);
  const shallow = d < TUNING.boat.draft + 1.2;
  const dtxt = `${d >= 30 ? '30+' : d.toFixed(1).replace('.', ',')} m`;
  if (hud.depth.textContent !== dtxt) hud.depth.textContent = dtxt;
  hud.depth.parentElement.classList.toggle('warn', shallow);
  const next = LAYOUT.harbors.find((h) => h.z < b.z - 60);
  let ntxt;
  if (next) {
    const known = game.state.discovered.includes(next.id);
    ntxt = `↑ ${known ? next.name : 'Port per descobrir'} · ${Math.round(Math.hypot(b.x - next.mooring.x, b.z - next.mooring.z))} m`;
  } else if (b.z > CALELLA.z + 60) {
    ntxt = `↑ Calella · ${Math.round(Math.abs(b.z - CALELLA.z))} m`;
  } else {
    ntxt = 'Calella · Far i Torretes';
  }
  if (hud.next.textContent !== ntxt) hud.next.textContent = ntxt;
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

  if (mode === 'dive') {
    diveMode.update(dt, t, !!screens.top);
    updateClock();
    if (diveMode.active) {
      audio.update(dt, { scene: 'dive', storm: expedition.stormNow(), hour: game.state.time.hour });
      renderer.render(diveMode.scene, camera);
      requestAnimationFrame(frame);
      return;
    }
  }
  const playing = mode === 'play' && !screens.top;
  const move = playing ? input.getMove() : { throttle: 0, steer: 0 };
  const binfo = boat.update(dt, t, move);
  if (playing) {
    softLimits(dt);
    if (!game.state.docked) tickClock(dt);
    explore(dt, binfo);
  }

  // Pesca: si arrenques fort, es recull la línia
  if (fishing.phase !== 'idle') {
    if (Math.abs(boat.body.speed) > 2.6) {
      stopFishing();
      toast('Has recollit la línia en arrencar.');
    }
    const ev = fishing.update(dt);
    if (ev === 'bite') { boat.setFishing('bite'); boat.react('bite'); sfx('bite'); }
    if (ev === 'escaped') { boat.setFishing('idle'); sfx('escape'); toast('El peix s\'ha escapat. Torna-hi!'); }
  }

  // Càmera
  const look = input.consumeLook();
  const showcase = mode === 'menu' || screens.top === 'port';
  rig.mode = showcase ? 'showcase' : 'follow';
  rig.update(dt, boat.root.position, boat.body.heading, showcase ? null : look);

  expedition.update(dt, t, playing);
  {
    // So ambient: mar, motor, gavines (més a prop dels ports) i vent del temporal
    const b = boat.body;
    const m = nearestHarbor(b.z).mooring;
    const dPort = Math.hypot(b.x - m.x, b.z - m.z);
    audio.update(dt, {
      scene: mode === 'menu' ? 'menu' : game.state.docked ? 'dock' : 'sea',
      speed: b.speed,
      maxSpeed: b.tuning.maxSpeed,
      quiet: !!game.state.upgrades.motor,
      storm: expedition.storm,
      portNear: Math.max(0, 1 - dPort / TUNING.audio.gullPortRadius),
      hour: game.state.time.hour,
    });
  }
  const hour = game.state.time.hour;
  applyTimeOfDay(hour, { lights, scene });
  applyWeather(expedition.storm, { lights, scene });
  water.update(t, camera.position, expedition.storm, SEA.gain);
  coast.update(t, (x, z) => waveHeight(x, z, t, harborCalm(x, z)), hour, camera.position);
  lights.sun.position.copy(boat.root.position).addScaledVector(SUN_DIR, 160);
  lights.sun.target.position.copy(boat.root.position);

  // Anelles dels amarradors
  for (const r of dockRings) {
    const m = r.userData.harbor.mooring;
    r.visible = mode === 'play' && !game.state.docked && Math.hypot(boat.body.x - m.x, boat.body.z - m.z) < 120;
    r.position.y = 0.25 + Math.sin(t * 1.5) * 0.05;
  }
  ringMat.opacity = 0.55 + Math.sin(t * 3) * 0.25;

  // HUD
  if (mode === 'play') {
    const nearH = game.state.docked ? null : nearPort();
    hud.portBtn.hidden = !nearH;
    const dz = nearH ? null : diveZoneHere();
    hud.diveBtn.hidden = !dz;
    hud.diveBtn.classList.toggle('disabled', !!dz && (!game.state.upgrades.kit || Math.abs(boat.body.speed) > TUNING.diving.zoneRadiusStopSpeed));
    if (nearH) {
      const lbl = `Amarrar a ${nearH.name}`;
      if (hud.portBtn.textContent !== lbl) hud.portBtn.textContent = lbl;
    }
    updateNav(dt);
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
window.__maresme = { audio, game, boat, fishing, screens, TUNING, LAYOUT, input, hadSave, renderer, scene, PORTS, getPort, nearPort, applyUpgrades, diveMode, DIVE_ZONES, startDive, expedition, get mode() { return mode; } };
