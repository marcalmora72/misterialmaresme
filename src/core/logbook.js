// Quadern de Bitàcora i enigma del nord (Fase 4, lògica pura i provada).
// - Opcions de cada camp segons les pistes trobades.
// - Validació per trios: un misteri només es confirma si els tres camps són correctes alhora.
// - Enfilació visual entre el Far de Calella i Les Torretes.

import { TUNING } from '../config.js';
import { MYSTERIES, LOCATIONS, CLUES, getMystery } from '../data/logbook.js';
import { LANDMARKS } from '../data/ports.js';
import { SITES } from '../data/archaeology.js';

/** Opcions disponibles per a un camp ('loc', 'ev', 'cause') segons l'estat de la partida. */
export function optionsFor(field, state) {
  if (field === 'loc') {
    const revealed = state.archaeo ? state.archaeo.revealed : [];
    return LOCATIONS.filter((l) => {
      if (l.id === 'vilassar_arenys') return SITES.some((s) => s.reveal === 'sonar' && revealed.includes(s.id));
      if (l.id === 'calella') return state.landmarks.length > 0;
      return state.discovered.includes(l.id);
    }).map((l) => ({ id: l.id, text: l.name }));
  }
  const clues = state.logbook ? state.logbook.clues : [];
  return Object.entries(CLUES)
    .filter(([id, c]) => c.field === field && (c.start || clues.includes(id)))
    .map(([id, c]) => ({ id, text: c.text }));
}

/** Comprova un trio. Retorna true només si els tres camps són correctes. No diu quin falla. */
export function checkTrio(mysteryId, picks) {
  const m = getMystery(mysteryId);
  if (!m || !picks) return false;
  return m.answer.loc === picks.loc && m.answer.ev === picks.ev && m.answer.cause === picks.cause;
}

/** Totes les pistes necessàries per resoldre els tres misteris (per a la guia i les proves). */
export function requiredClues() {
  return MYSTERIES.flatMap((m) => [m.answer.ev, m.answer.cause]);
}

const FAR = LANDMARKS.find((l) => l.id === 'far');
const TORRETES = LANDMARKS.find((l) => l.id === 'torretes');

/**
 * Enfilació des de la barca: angle (graus) entre la direcció al Far i a Les Torretes.
 * `aligned`: el Far tapa Les Torretes (angle petit i el Far més a prop que les torres).
 */
export function alignment(x, z) {
  const fx = FAR.x - x;
  const fz = FAR.z - z;
  const tx = TORRETES.x - x;
  const tz = TORRETES.z - z;
  const df = Math.hypot(fx, fz);
  const dt = Math.hypot(tx, tz);
  const cos = (fx * tx + fz * tz) / (df * dt || 1);
  const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  // Costat: + si Les Torretes queden a la dreta del Far (vist des de la barca)
  const side = Math.sign(fx * tz - fz * tx) || 1;
  return { angle, side, distFar: df, aligned: angle <= TUNING.logbook.alignToleranceDeg && df < dt };
}

/** Punt de l'enfilació a `d` metres del far, mar endins (per a la carta i les proves). */
export function alignmentPoint(d) {
  const ux = FAR.x - TORRETES.x;
  const uz = FAR.z - TORRETES.z;
  const l = Math.hypot(ux, uz);
  return { x: FAR.x + (ux / l) * d, z: FAR.z + (uz / l) * d };
}
