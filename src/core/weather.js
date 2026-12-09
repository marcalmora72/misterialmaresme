// Temporals costaners suaus (Fase 4, lògica pura). Un temporal breu cada dia, a una hora que
// canvia segons el dia: les onades creixen, el cel es tapa una mica i l'aigua es torna tèrbola.
// Mai hi ha boira de pànic ni perill: només convida a tornar a port.

import { TUNING } from '../config.js';

/** Hora d'inici del temporal del dia `day` (entre les 12:00 i les 15:00). */
export function stormStart(day) {
  return 12 + ((day * 7) % 5) * 0.75;
}

/** Intensitat del temporal (0 = bon temps, 1 = temporal suau al màxim) al dia i hora donats. */
export function weatherAt(day, hour) {
  const W = TUNING.weather;
  const a = stormStart(day);
  const b = a + W.durationH;
  if (hour <= a || hour >= b) return 0;
  const up = Math.min(1, (hour - a) / W.rampH);
  const down = Math.min(1, (b - hour) / W.rampH);
  const k = Math.min(up, down);
  return k * k * (3 - 2 * k);
}

/** Claredat de l'aigua sota la superfície amb el temporal. */
export function stormClarity(clarity, k) {
  return clarity * (1 - TUNING.weather.clarityDrop * k);
}
