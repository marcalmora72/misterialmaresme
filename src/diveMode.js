// Mode d'immersió (Fase 3): connecta la lògica del bussejador (core/diving.js), l'escena submarina
// (world/underwater.js), l'entrada i el HUD d'oxigen. La partida es desa a cada escaneig i a cada
// mostra recollida; en pujar a la barca, les mostres passen a la bodega (game.board()).

import * as THREE from 'three';
import { TUNING } from './config.js';
import { getSpecies } from './data/species.js';
import { getMarine } from './data/marineLife.js';
import { FEATURES } from './data/archaeology.js';
import { diverStats, createDiver, stepDiver, beginAscent, zoneLayout, seabedY, findScanTarget, findSample } from './core/diving.js';
import { createUnderwater, createDiveCamera } from './world/underwater.js';

export function createDiveMode({ camera, game, input, screens, toast, sfx = () => {}, onClues = () => {}, stormNow = () => 0 }) {
  const $ = (id) => document.getElementById(id);
  const hudEl = $('dive-hud');
  const q = (r) => hudEl.querySelector(`[data-ref="${r}"]`);
  const ui = {
    o2: q('o2'), o2txt: q('o2txt'), depth: q('ddepth'), bag: q('bag'), zone: q('zone'),
    marker: q('marker'), mlabel: q('mlabel'), prog: hudEl.querySelector('.scan-prog'),
    scanBtn: hudEl.querySelector('.scan-btn'), o2box: hudEl.querySelector('.o2'),
  };
  for (const b of hudEl.querySelectorAll('[data-hold]')) input.bindHold(b, b.dataset.hold);
  hudEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (b) input.emit(b.dataset.action, e);
  });

  const world = createUnderwater();
  const cam = createDiveCamera(camera);
  const fade = $('fade');
  const tmpV = new THREE.Vector3();

  const dm = {
    active: false,
    zone: null,
    layout: null,
    diver: null,
    stats: null,
    taken: [],
    scan: null,      // { target, t } escaneig en curs
    onExit: null,
    busy: false,     // durant les transicions (fosa)
    get scene() { return world.scene; },
    cam, // càmera del bussejador (per a les proves)
  };

  function fadeTo(on) {
    fade.classList.toggle('on', on);
    return new Promise((r) => setTimeout(r, 470));
  }

  dm.enter = async function enter(zone, { taken = [], onExit }) {
    if (dm.busy) return;
    dm.busy = true;
    await fadeTo(true);
    dm.zone = zone;
    dm.layout = zoneLayout(zone);
    dm.stats = diverStats(game.state.upgrades);
    dm.diver = createDiver(dm.stats);
    dm.taken = [...taken];
    dm.scan = null;
    dm.onExit = onExit;
    world.enter(dm.layout, { taken: dm.taken, hour: game.state.time.hour, storm: stormNow() });
    cam.snap(dm.diver);
    camera.position.set(dm.diver.x + 3, -0.5, dm.diver.z + 4);
    ui.zone.textContent = zone.name;
    dm.active = true;
    document.body.classList.add('diving');
    hudEl.hidden = false;
    dm.updateHud();
    await fadeTo(false);
    dm.busy = false;
    const deep = !game.state.upgrades.neopre && zone.floor > dm.stats.maxDepth + 0.2;
    const hello = zone.kind === 'archaeo'
      ? `${zone.name} (${zone.era}). Escaneja les restes sense tocar-les i recull només les peces soltes.`
      : `${zone.name}. Apunta als animals i escaneja'ls!`;
    toast(deep ? `${zone.name}. Sense neoprè només pots baixar fins a ${dm.stats.maxDepth} m.` : hello, deep ? 'warn' : 'good');
    if (stormNow() > 0.3) setTimeout(() => toast("Temporal suau a dalt: l'aigua és tèrbola. Bon moment per tornar a port.", 'warn'), 2600);
  };

  async function finish() {
    if (dm.busy) return;
    dm.busy = true;
    await fadeTo(true);
    dm.active = false;
    hudEl.hidden = true;
    ui.marker.hidden = true;
    document.body.classList.remove('diving');
    world.exit();
    const r = game.board();
    if (dm.onExit) dm.onExit(r);
    await fadeTo(false);
    dm.busy = false;
    if (r.ok && r.added.length) toast(`De nou a bord! ${r.added.length === 1 ? '1 mostra' : `${r.added.length} mostres`} a la bodega.`, 'good');
    else toast('De nou a bord, amb el gos content de veure\'t.', 'good');
  }

  /** Acció principal: recollir la mostra que tens a tocar o escanejar l'animal de davant. */
  function primaryAction() {
    const d = dm.diver;
    if (!d || d.phase !== 'swim' || dm.busy) return;
    const s = findSample(d, dm.layout.samples, dm.taken);
    if (s) {
      const r = s.artifact ? game.collectPiece(s.type) : game.collectSample(s.id, s.type);
      if (r.ok) {
        dm.taken.push(s.id);
        world.hideSample(s.id);
        toast(s.artifact ? `Peça solta recollida: ${getSpecies(s.type).name}. L'Arqueòleg del Port Balís la documentarà.` : `Recollit: ${getSpecies(s.type).name}`, 'good');
        sfx('pick');
        if (r.clue) onClues([r.clue]);
      } else toast(r.reason, 'warn');
      return;
    }
    if (dm.scan) return;
    const f = facing();
    const t = findScanTarget(d, f.x, f.z, world.targets());
    if (!t) { toast(dm.zone.kind === 'archaeo' ? "Apunta l'escàner cap a les restes o els animals (menys de 8 m)." : 'Apunta l\'escàner cap a un animal o planta a prop (menys de 8 m).'); return; }
    dm.scan = { target: t, t: 0 };
    sfx('scan');
  }

  function facing() {
    // Mira cap on mira la càmera si estàs quiet, o cap on nedes
    const d = dm.diver;
    if (Math.hypot(d.vx, d.vz) > 0.4) return { x: Math.sin(d.heading), z: Math.cos(d.heading) };
    return cam.forward();
  }

  dm.handleAction = function handleAction(action) {
    if (!dm.active) return false;
    if (action === 'scan' || action === 'fish' || action === 'tap') { primaryAction(); return true; }
    if (action === 'surface' || action === 'back') {
      if (dm.diver && dm.diver.phase === 'swim') { beginAscent(dm.diver); toast('Pujant a la barca…'); }
      return true;
    }
    return true; // la resta d'accions no fan res sota l'aigua
  };

  dm.update = function update(dt, t, paused) {
    if (!dm.active) return;
    const d = dm.diver;
    if (!paused && !dm.busy) {
      const mv = input.getMove();
      // Moviment relatiu a la càmera: endavant = cap on mira la càmera
      const f = cam.forward();
      const rx = -f.z;
      const rz = f.x;
      const move = { x: f.x * mv.throttle + rx * mv.steer, z: f.z * mv.throttle + rz * mv.steer };
      const ev = stepDiver(d, move, input.getVertical(), dt, dm.stats, (x, z) => seabedY(dm.layout, x, z));
      for (const e of ev) {
        if (e === 'warn' || e === 'empty') sfx('oxygen');
        if (e === 'warn') toast('Queda poc oxigen! Comença a pujar.', 'warn');
        if (e === 'empty') toast("S'ha acabat l'oxigen: pujada segura a la barca. No perds res!", 'warn');
        if (e === 'cold') toast(`Massa fred per baixar més de ${dm.stats.maxDepth} m: amb el neoprè (Mataró) arribaràs al fons.`, 'warn');
        if (e === 'surfaced') finish();
      }
      game.tickTime(dt);
      // Escaneig en curs
      if (dm.scan) {
        const tg = world.targets().find((x) => x.id === dm.scan.target.id);
        const dist = tg ? Math.hypot(tg.x - d.x, tg.y - d.y, tg.z - d.z) : 99;
        if (!tg || dist > TUNING.diving.scanRange + 1.5 || d.phase !== 'swim') {
          dm.scan = null;
          toast('Escaneig interromput: torna-hi més a prop.');
        } else {
          dm.scan.target = tg;
          dm.scan.t += dt;
          if (dm.scan.t >= TUNING.diving.scanSec) {
            dm.scan = null;
            if (tg.feature) {
              // Inventari arqueològic in situ (no es toca res)
              const f = FEATURES[tg.feature];
              const r = game.scanFeature(tg.feature);
              if (r.ok && r.isNew) {
                toast(`Inventariat: ${f.name}. ${f.text} (+${r.reward})`, 'good');
                sfx('coin');
                if (r.clues.length) setTimeout(() => onClues(r.clues), 1400);
              } else if (r.ok) toast(`${f.name}: ja és a l'inventari.`);
            } else {
              const m = getMarine(tg.species);
              const r = game.scan(tg.species);
              if (r.ok && r.isNew) {
                toast(`Nova a l'enciclopèdia: ${m.name}! Beca de recerca +${r.reward}`, 'good');
                sfx('coin');
                if (r.clue) setTimeout(() => onClues([r.clue]), 1400);
              } else if (r.ok) toast(`${m.name}: ja la tens a l'enciclopèdia.`);
            }
          }
        }
      }
      const look = input.consumeLook();
      cam.update(dt, d, look, Math.hypot(d.vx, d.vz) > 0.5);
    }
    world.update(dt, t, d, { scanning: dm.scan ? dm.scan.target : null });
    world.setLight(game.state.time.hour, stormNow());
    dm.updateHud();
  };

  dm.updateHud = function updateHud() {
    const d = dm.diver;
    if (!d) return;
    const frac = d.oxygen / d.maxOxygen;
    ui.o2.style.width = `${(frac * 100).toFixed(1)}%`;
    ui.o2txt.textContent = `${Math.ceil(d.oxygen)} s`;
    ui.o2box.classList.toggle('low', frac <= TUNING.diving.warnAt);
    const depth = Math.max(0, -d.y);
    ui.depth.textContent = `${depth.toFixed(1).replace('.', ',')} / ${dm.stats.maxDepth} m`;
    ui.depth.parentElement.classList.toggle('warn', depth > dm.stats.maxDepth - 0.4);
    ui.bag.textContent = String(game.state.diveBag.length);
    // Marcador sobre l'objectiu (mostra a tocar o animal a l'abast)
    let target = null;
    let label = '';
    let sample = false;
    const s = d.phase === 'swim' ? findSample(d, dm.layout.samples, dm.taken) : null;
    if (s) {
      target = s;
      label = `Recollir: ${getSpecies(s.type).name}`;
      sample = true;
    } else if (dm.scan) {
      target = dm.scan.target;
      label = 'Escanejant…';
    } else if (d.phase === 'swim') {
      const f = facing();
      const tg = findScanTarget(d, f.x, f.z, world.targets());
      if (tg) {
        target = tg;
        if (tg.feature) label = game.state.archaeo.scanned[tg.feature] ? FEATURES[tg.feature].name : 'Resta per inventariar';
        else label = game.state.encyclopedia[tg.species] ? getMarine(tg.species).name : 'Espècie per catalogar';
      }
    }
    ui.scanBtn.textContent = sample ? 'Recollir' : 'Escanejar';
    ui.scanBtn.classList.toggle('collect', sample);
    if (target) {
      tmpV.set(target.x, target.y, target.z).project(camera);
      const visible = tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1;
      ui.marker.hidden = !visible;
      ui.marker.style.left = `${(tmpV.x * 0.5 + 0.5) * window.innerWidth}px`;
      ui.marker.style.top = `${(-tmpV.y * 0.5 + 0.5) * window.innerHeight}px`;
      ui.marker.classList.toggle('sample', sample);
      if (ui.mlabel.textContent !== label) ui.mlabel.textContent = label;
      const p = dm.scan ? Math.min(1, dm.scan.t / TUNING.diving.scanSec) : 0;
      ui.prog.setAttribute('stroke-dashoffset', String(163.4 * (1 - p)));
    } else {
      ui.marker.hidden = true;
    }
  };

  return dm;
}
