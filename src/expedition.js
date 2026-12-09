// Fase 4 a la superfície: sonar de la barca, boies dels jaciments descoberts, enigma de
// l'enfilació Far de Calella – Les Torretes i temporals costaners suaus.
// La lògica (què es revela, quan hi ha temporal, quan hi ha enfilació) és a core/ i es prova a part;
// aquí només es connecta amb l'escena, el HUD i els avisos.

import * as THREE from 'three';
import { TUNING } from './config.js';
import { SITES, getSite } from './data/archaeology.js';
import { CLUES } from './data/logbook.js';
import { alignment } from './core/logbook.js';
import { weatherAt } from './core/weather.js';
import { SEA, waveHeight } from './core/waves.js';
import { createModel } from './world/models.js';
import { getHarbor } from './core/worldLayout.js';

const DIRS = ['al nord', 'al nord-est', "a l'est", 'al sud-est', 'al sud', 'al sud-oest', "a l'oest", 'al nord-oest'];
/** Rumb en paraules, amb la preposició («cap al nord», «cap a l'est»). Nord = -Z. */
export function compass(dx, dz) {
  const a = Math.atan2(dx, -dz);
  return DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

export function createExpedition({ scene, game, boat, toast, sfx = () => {} }) {
  const $ = (sel) => document.querySelector(sel);
  const ui = {
    sonarBtn: $('.sonar-btn'),
    alignChip: $('[data-ref="align"]'),
    stormChip: $('[data-ref="storm"]'),
  };

  // ---------- Boies dels jaciments (només quan s'han descobert) ----------
  const buoys = SITES.map((s) => {
    const m = createModel('diveBuoy');
    m.position.set(s.x, 0, s.z);
    m.scale.setScalar(1.4);
    m.visible = false;
    m.userData.site = s;
    // Banderí groc d'arqueologia sota la bandera de busseig
    const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 3), new THREE.MeshStandardMaterial({ color: 0xf2c230, flatShading: true }));
    pennant.rotation.z = -Math.PI / 2;
    pennant.position.set(0.5, 2.1, 0);
    m.add(pennant);
    scene.add(m);
    return m;
  });
  function refreshBuoys() {
    for (const b of buoys) b.visible = game.state.archaeo.revealed.includes(b.userData.site.id);
  }
  refreshBuoys();

  // ---------- Sonar ----------
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7ff0e0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);
  let ringT = -1;
  let readyAt = 0; // el sonar es pot tornar a fer servir a partir d'aquest instant (ms)

  function notifyClues(ids) {
    ids.forEach((id, i) => {
      const c = CLUES[id];
      if (!c) return;
      setTimeout(() => toast(c.field === 'note' ? `Nova nota al Quadern (Q): ${c.text}.` : `Nova pista al Quadern (Q): «${c.text}».`, 'clue'), i * 1500);
    });
  }

  function ping() {
    const b = boat.body;
    if (!game.state.upgrades.sonar) { toast('Necessites el sonar: es compra a la Drassana del Port Balís.', 'warn'); return; }
    if (game.state.docked) return;
    if (performance.now() < readyAt) return;
    const r = game.sonarPing(b.x, b.z);
    if (!r.ok) { toast(r.reason, 'warn'); return; }
    readyAt = performance.now() + TUNING.sonar.cooldownSec * 1000;
    ringT = 0;
    ring.visible = true;
    ring.position.set(b.x, 0.4, b.z);
    sfx('ping');
    if (r.found.length) {
      refreshBuoys();
      r.found.forEach((f, i) => setTimeout(() => toast(`Eco al fons! ${f.name}, a ${f.dist} m cap ${compass(f.dx, f.dz)}. Hi ha una boia nova.`, 'good'), 900 + i * 1600));
    } else if (r.hint) {
      setTimeout(() => toast("Eco confús: el fons és ple de roques i el sonar no hi veu clar. Els antics mariners s'orientaven amb el far…", ''), 900);
    } else {
      setTimeout(() => toast(b.z < -500 && b.z > -1780 ? 'Cap eco interessant aquí. Prova una mica més enllà.' : 'Cap eco. Diuen que les restes antigues són entre Vilassar i Arenys.'), 900);
    }
  }

  // ---------- Enfilació Far – Torretes ----------
  let alignTimer = 0;
  let lastAligned = false;
  function updateAlignment(dt) {
    alignTimer -= dt;
    if (alignTimer > 0) return;
    alignTimer = 0.2;
    const s = game.state;
    const b = boat.body;
    // L'indicador surt al tram nord quan ja coneixes el far (o la nota del bergantí)
    const show = !s.docked && b.z < -1650 && (s.landmarks.includes('far') || s.logbook.clues.includes('n_berganti'));
    ui.alignChip.hidden = !show;
    if (!show) { lastAligned = false; return; }
    const a = alignment(b.x, b.z);
    const txt = a.aligned ? 'Far i Torretes enfilats ✓' : `Far ↔ Torretes: ${a.angle < 30 ? `${a.angle.toFixed(0)}°` : 'lluny'}`;
    if (ui.alignChip.textContent !== txt) ui.alignChip.textContent = txt;
    ui.alignChip.classList.toggle('ok', a.aligned);
    if (a.aligned && !lastAligned) {
      const r = game.noteAlignment();
      if (r.ok && !r.already) {
        toast('Des del mar, el Far de Calella tapa Les Torretes: ets sobre l\'enfilació!', 'good');
        notifyClues(['e_enfilacio']);
      }
    }
    lastAligned = a.aligned;
    // A l'enfilació i a prop del bergantí: es veu l'ombra del derelicte al fons
    const site = getSite('berganti-calella');
    if (a.aligned && !s.archaeo.revealed.includes(site.id) && Math.hypot(b.x - site.x, b.z - site.z) < TUNING.logbook.revealRadius) {
      const r = game.revealByAlignment(site.id);
      if (r.ok) {
        refreshBuoys();
        toast("Sobre l'enfilació, a uns 200 m del far, s'endevina una ombra llarga al fons: el bergantí perdut! Hi deixes una boia.", 'good');
        sfx('coin');
      }
    }
  }

  // ---------- Temporals suaus ----------
  let stormOverride = null; // per a les proves automàtiques
  let stormOn = false;
  let stormK = 0;
  function stormNow() {
    if (stormOverride !== null) return stormOverride;
    return weatherAt(game.state.time.day, game.state.time.hour);
  }
  function updateWeather() {
    stormK = stormNow();
    SEA.gain = 1 + TUNING.weather.waveGain * stormK;
    const on = stormK > 0.05;
    ui.stormChip.hidden = !on;
    if (on && !stormOn) sfx('storm');
    if (on && !stormOn) toast("S'acosta un temporal suau: més onada i l'aigua es tornarà tèrbola. Bon moment per tornar a port.", 'warn');
    if (!on && stormOn) toast('El temporal ha passat: torna a fer bo i l\'aigua s\'aclareix.', 'good');
    stormOn = on;
    // A prop de Mataró, el temporal ensenya l'aigua tèrbola i la sorra que perd la platja
    const m = getHarbor('mataro');
    const b = boat.body;
    if (stormK > 0.5 && !game.state.logbook.clues.includes('e_terbola') && Math.hypot(b.x - m.mooring.x, b.z - m.mooring.z) < TUNING.weather.mataroRadius) {
      const r = game.noteStormAtMataro();
      if (r.ok && !r.already) {
        toast("Mira la platja de Mataró: l'onada s'emporta la sorra i l'aigua de la vora és tèrbola.", 'good');
        notifyClues(['e_terbola']);
      }
    }
  }

  return {
    ping,
    notifyClues,
    refreshBuoys,
    stormNow,
    get storm() { return stormK; },
    setStormOverride(v) { stormOverride = v; },
    update(dt, t, playing) {
      updateWeather();
      if (playing) updateAlignment(dt);
      for (const b of buoys) {
        if (!b.visible) continue;
        b.position.y = waveHeight(b.position.x, b.position.z, t) * 0.8;
        b.rotation.z = Math.sin(t * 1.1 + b.position.x) * 0.08 * SEA.gain;
      }
      if (ringT >= 0) {
        ringT += dt;
        const k = ringT / TUNING.sonar.ringSec;
        const r = 4 + k * TUNING.sonar.range;
        ring.scale.set(r, r, 1);
        ringMat.opacity = 0.7 * (1 - k);
        if (k >= 1) { ringT = -1; ring.visible = false; }
      }
      const s = game.state;
      ui.sonarBtn.hidden = !s.upgrades.sonar || s.docked;
      ui.sonarBtn.classList.toggle('disabled', performance.now() < readyAt);
    },
  };
}
