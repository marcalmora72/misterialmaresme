// Pesca amb canya bàsica (Nivell 1). Màquina d'estats pura:
// idle → waiting (la línia és a l'aigua) → bite (pica! cal estirar) → idle.
// Si no s'estira a temps, el peix s'escapa sense cap càstig i es pot tornar a provar.

import { SPECIES } from '../data/species.js';

export function pickSpecies(pool, rand = Math.random) {
  const total = pool.reduce((s, id) => s + SPECIES[id].weight, 0);
  let r = rand() * total;
  for (const id of pool) {
    r -= SPECIES[id].weight;
    if (r <= 0) return id;
  }
  return pool[pool.length - 1];
}

export function createFishing(tuning, pool, rand = Math.random) {
  const f = {
    phase: 'idle',
    timer: 0,
    speciesId: null,
    /** Tira la canya. `zonePool` = espècies del tram on som; `biteFactor` < 1 fa picar abans. */
    cast(zonePool = pool, biteFactor = 1) {
      if (f.phase !== 'idle') return false;
      f.phase = 'waiting';
      f.timer = (tuning.biteMinSec + rand() * (tuning.biteMaxSec - tuning.biteMinSec)) * biteFactor;
      f.speciesId = pickSpecies(zonePool, rand);
      return true;
    },
    /** L'acció «Estirar». Retorna l'espècie si s'ha capturat, o null. */
    reel() {
      if (f.phase === 'bite') {
        const id = f.speciesId;
        f.reset();
        return { caught: id };
      }
      if (f.phase === 'waiting') {
        // Massa d'hora: es recull la línia, sense penalització.
        f.reset();
        return { early: true };
      }
      return null;
    },
    cancel() {
      f.reset();
    },
    reset() {
      f.phase = 'idle';
      f.timer = 0;
      f.speciesId = null;
    },
    /** Retorna 'bite' quan pica i 'escaped' si s'ha passat el temps. */
    update(dt) {
      if (f.phase === 'waiting') {
        f.timer -= dt;
        if (f.timer <= 0) {
          f.phase = 'bite';
          f.timer = tuning.reactWindowSec;
          return 'bite';
        }
      } else if (f.phase === 'bite') {
        f.timer -= dt;
        if (f.timer <= 0) {
          f.reset();
          return 'escaped';
        }
      }
      return null;
    },
  };
  return f;
}
