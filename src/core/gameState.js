// Estat de la partida i totes les accions que el modifiquen.
// Cada acció és transaccional: es calcula l'estat nou sobre una còpia, es valida i, només si
// tot és correcte, es confirma i es desa de seguida a localStorage.

import { TUNING } from '../config.js';
import { getSpecies } from '../data/species.js';
import { LAYOUT } from './worldLayout.js';
import {
  createGrid,
  placeItem,
  moveItem,
  removeItem,
  findFit,
  resizeGrid,
  isValidGrid,
} from './cargoGrid.js';

export function createInitialState() {
  const lvl = TUNING.cargo.levels[0];
  const st = LAYOUT.start;
  return {
    coins: TUNING.economy.startCoins,
    cargoLevel: 0,
    cargo: createGrid(lvl.cols, lvl.rows),
    pending: [],
    boat: { x: st.x, z: st.z, heading: st.heading },
    docked: false,
    seenHelp: false,
    nextId: 1,
    stats: { caught: 0, released: 0, sold: 0, earned: 0 },
  };
}

export function isValidState(s) {
  if (!s || typeof s !== 'object') return false;
  if (!Number.isFinite(s.coins) || s.coins < 0) return false;
  if (!Number.isInteger(s.cargoLevel) || !TUNING.cargo.levels[s.cargoLevel]) return false;
  if (!isValidGrid(s.cargo)) return false;
  if (!Array.isArray(s.pending)) return false;
  // Totes les peces han de ser espècies conegudes (protegeix contra desats manipulats)
  if (![...s.cargo.items, ...s.pending].every((p) => p && getSpecies(p.speciesId))) return false;
  if (!s.boat || !Number.isFinite(s.boat.x) || !Number.isFinite(s.boat.z)) return false;
  return true;
}

export function createGame(saveSystem) {
  let state = createInitialState();
  const listeners = new Set();

  function emit(action, ok) {
    for (const fn of listeners) fn({ action, ok, state });
  }

  /** Aplica `mutate` sobre una còpia. Si llança o deixa un estat invàlid, no es toca res. */
  function commit(action, mutate) {
    const draft = structuredClone(state);
    try {
      const result = mutate(draft);
      if (!isValidState(draft)) throw new Error('Estat invàlid');
      state = draft;
      const saved = saveSystem.save(state);
      emit(action, true);
      return { ok: true, saved, ...(result || {}) };
    } catch (err) {
      emit(action, false);
      return { ok: false, reason: err.message };
    }
  }

  function newId(draft, prefix) {
    const id = `${prefix}${draft.nextId}`;
    draft.nextId += 1;
    return id;
  }

  return {
    get state() {
      return state;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    load() {
      const loaded = saveSystem.load(isValidState);
      if (loaded) {
        state = loaded.state;
        // Peces pendents de versions anteriors: assegurem el camp.
        state.pending = state.pending || [];
        emit('load', true);
        return true;
      }
      return false;
    },

    newGame() {
      saveSystem.clear();
      state = createInitialState();
      saveSystem.save(state);
      emit('newGame', true);
    },

    hasPending() {
      return state.pending.length > 0;
    },

    addCatch(speciesId) {
      return commit('catch', (d) => {
        const sp = getSpecies(speciesId);
        if (!sp) throw new Error('Espècie desconeguda');
        if (d.pending.length >= TUNING.fishing.pendingMax) throw new Error('Primer col·loca la captura anterior');
        const piece = { id: newId(d, 'p'), kind: 'fish', speciesId, shape: sp.shape, rot: 0 };
        d.pending.push(piece);
        d.stats.caught += 1;
        return { piece };
      });
    },

    placePending(pieceId, x, y, rot) {
      return commit('place', (d) => {
        const idx = d.pending.findIndex((p) => p.id === pieceId);
        if (idx < 0) throw new Error('Peça inexistent');
        const piece = d.pending[idx];
        d.cargo = placeItem(d.cargo, { ...piece, x, y, rot });
        d.pending.splice(idx, 1);
      });
    },

    autoPlacePending(pieceId) {
      const piece = state.pending.find((p) => p.id === pieceId);
      if (!piece) return { ok: false, reason: 'Peça inexistent' };
      const fit = findFit(state.cargo, piece.shape, piece.rot || 0);
      if (!fit) return { ok: false, reason: 'No hi ha cap forat prou gran a la bodega' };
      return this.placePending(pieceId, fit.x, fit.y, fit.rot);
    },

    rotatePending(pieceId) {
      return commit('rotatePending', (d) => {
        const piece = d.pending.find((p) => p.id === pieceId);
        if (!piece) throw new Error('Peça inexistent');
        piece.rot = ((piece.rot || 0) + 1) % 4;
      });
    },

    moveCargo(id, x, y, rot) {
      return commit('move', (d) => {
        d.cargo = moveItem(d.cargo, id, x, y, rot);
      });
    },

    release(id) {
      return commit('release', (d) => {
        if (d.pending.some((p) => p.id === id)) d.pending = d.pending.filter((p) => p.id !== id);
        else if (d.cargo.items.some((i) => i.id === id)) d.cargo = removeItem(d.cargo, id);
        else throw new Error('Peça inexistent');
        d.stats.released += 1;
      });
    },

    sellItem(id) {
      return commit('sell', (d) => {
        if (!d.docked) throw new Error('Només es pot vendre amarrat a port');
        const item = d.cargo.items.find((i) => i.id === id);
        if (!item) throw new Error('Peça inexistent');
        const price = getSpecies(item.speciesId)?.price || 0;
        d.cargo = removeItem(d.cargo, id);
        d.coins += price;
        d.stats.sold += 1;
        d.stats.earned += price;
        return { earned: price };
      });
    },

    sellAll() {
      return commit('sellAll', (d) => {
        if (!d.docked) throw new Error('Només es pot vendre amarrat a port');
        if (!d.cargo.items.length) throw new Error('La bodega és buida');
        let earned = 0;
        for (const item of d.cargo.items) earned += getSpecies(item.speciesId)?.price || 0;
        d.stats.sold += d.cargo.items.length;
        d.cargo = { ...d.cargo, items: [] };
        d.coins += earned;
        d.stats.earned += earned;
        return { earned };
      });
    },

    nextCargoUpgrade() {
      return TUNING.cargo.levels[state.cargoLevel + 1] || null;
    },

    buyCargoUpgrade() {
      return commit('upgrade', (d) => {
        if (!d.docked) throw new Error('La drassana només obre amb la barca amarrada');
        const next = TUNING.cargo.levels[d.cargoLevel + 1];
        if (!next) throw new Error('La bodega ja és al màxim');
        if (d.coins < next.cost) throw new Error('No tens prou monedes');
        d.coins -= next.cost;
        d.cargoLevel += 1;
        d.cargo = resizeGrid(d.cargo, next.cols, next.rows);
        return { level: next };
      });
    },

    setDocked(docked) {
      return commit(docked ? 'dock' : 'undock', (d) => {
        d.docked = docked;
        if (docked) {
          const m = LAYOUT.mooring;
          d.boat = { x: m.x, z: m.z, heading: m.heading };
        }
      });
    },

    /** Posició de la barca: es desa periòdicament i en tancar la pestanya. */
    saveBoatPose(x, z, heading) {
      return commit('pose', (d) => {
        d.boat = { x, z, heading };
      });
    },

    markHelpSeen() {
      if (state.seenHelp) return { ok: true };
      return commit('help', (d) => {
        d.seenHelp = true;
      });
    },
  };
}
