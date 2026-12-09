// Estat de la partida i totes les accions que el modifiquen.
// Cada acció és transaccional: es calcula l'estat nou sobre una còpia, es valida i, només si
// tot és correcte, es confirma i es desa de seguida a localStorage.
// Fase 2: rellotge, ports descoberts, fites, millores de l'embarcació i mercats per port.
// Les partides desades a la Fase 1 es converteixen soles (migrateState).

import { TUNING } from '../config.js';
import { getSpecies } from '../data/species.js';
import { getPort, LANDMARKS } from '../data/ports.js';
import { LAYOUT, getHarbor } from './worldLayout.js';
import { createGrid, placeItem, moveItem, removeItem, findFit, resizeGrid, isValidGrid } from './cargoGrid.js';
import { lotPrice, marketStatus } from './market.js';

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
    dockedAt: null,
    seenHelp: false,
    nextId: 1,
    stats: { caught: 0, released: 0, sold: 0, earned: 0 },
    time: { day: 1, hour: TUNING.day.startHour },
    discovered: ['masnou'],
    landmarks: [],
    upgrades: { motor: false },
    market: { day: 1, sold: {} },
  };
}

/** Completa una partida antiga (Fase 1) amb els camps nous, sense perdre res. */
export function migrateState(s) {
  if (!s || typeof s !== 'object') return s;
  const d = createInitialState();
  s.pending = Array.isArray(s.pending) ? s.pending : [];
  s.time = s.time && Number.isFinite(s.time.hour) ? s.time : d.time;
  s.discovered = Array.isArray(s.discovered) ? s.discovered : d.discovered;
  if (!s.discovered.includes('masnou')) s.discovered.unshift('masnou');
  s.landmarks = Array.isArray(s.landmarks) ? s.landmarks : [];
  s.upgrades = { ...d.upgrades, ...(s.upgrades || {}) };
  s.market = s.market && s.market.sold ? s.market : { day: s.time.day, sold: {} };
  if (s.docked && !s.dockedAt) s.dockedAt = 'masnou';
  if (!s.docked) s.dockedAt = null;
  return s;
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
  if (s.time && (!Number.isFinite(s.time.hour) || !Number.isInteger(s.time.day))) return false;
  if (s.docked && s.dockedAt && !getPort(s.dockedAt)) return false;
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

  function requireDocked(d, what) {
    if (!d.docked || !d.dockedAt) throw new Error(`${what} només amb la barca amarrada a port`);
    return getPort(d.dockedAt);
  }

  function resetMarketIfNewDay(d) {
    if (d.market.day !== d.time.day) d.market = { day: d.time.day, sold: {} };
  }

  /** Ven una llista de peces al mercat del port on som. Retorna els lots amb el preu. */
  function sellPieces(d, ids, rand) {
    const port = requireDocked(d, 'Vendre');
    const status = marketStatus(port, d.time.hour);
    if (!status.open) throw new Error(status.reason);
    resetMarketIfNewDay(d);
    const lots = [];
    let earned = 0;
    for (const id of ids) {
      const item = d.cargo.items.find((i) => i.id === id);
      if (!item) throw new Error('Peça inexistent');
      const n = d.market.sold[item.speciesId] || 0;
      const price = lotPrice(item.speciesId, port, n, rand);
      d.market.sold[item.speciesId] = n + 1;
      d.cargo = removeItem(d.cargo, id);
      earned += price;
      lots.push({ id, speciesId: item.speciesId, price });
    }
    d.coins += earned;
    d.stats.sold += lots.length;
    d.stats.earned += earned;
    return { earned, lots, port: port.id };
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
      const loaded = saveSystem.load((s) => isValidState(migrateState(s)));
      if (loaded) {
        state = migrateState(loaded.state);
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

    /** Preu orientatiu ara per una peça al port on som (sense la variació de la puja). */
    quote(speciesId) {
      const port = state.dockedAt && getPort(state.dockedAt);
      if (!port || !port.market) return 0;
      const sold = state.market.day === state.time.day ? state.market.sold[speciesId] || 0 : 0;
      return lotPrice(speciesId, port, sold, () => 0.5);
    },

    sellItem(id, rand = Math.random) {
      return commit('sell', (d) => sellPieces(d, [id], rand));
    },

    sellAll(rand = Math.random) {
      return commit('sellAll', (d) => {
        if (!d.cargo.items.length) throw new Error('La bodega és buida');
        return sellPieces(d, d.cargo.items.map((i) => i.id), rand);
      });
    },

    nextCargoUpgrade() {
      return TUNING.cargo.levels[state.cargoLevel + 1] || null;
    },

    buyCargoUpgrade() {
      return commit('upgrade', (d) => {
        const port = requireDocked(d, 'La drassana obre');
        const next = TUNING.cargo.levels[d.cargoLevel + 1];
        if (!next) throw new Error('La bodega ja és al màxim');
        if (next.port !== port.id) throw new Error(`Aquesta ampliació es fa a ${getPort(next.port).name}`);
        if (d.coins < next.cost) throw new Error('No tens prou monedes');
        d.coins -= next.cost;
        d.cargoLevel += 1;
        d.cargo = resizeGrid(d.cargo, next.cols, next.rows);
        return { level: next };
      });
    },

    buyUpgrade(id) {
      return commit('upgradeBoat', (d) => {
        const port = requireDocked(d, 'La drassana obre');
        const up = TUNING.upgrades[id];
        if (!up) throw new Error('Millora desconeguda');
        if (d.upgrades[id]) throw new Error('Ja tens aquesta millora');
        if (up.port !== port.id) throw new Error(`Aquesta millora es fa a ${getPort(up.port).name}`);
        if (d.coins < up.cost) throw new Error('No tens prou monedes');
        d.coins -= up.cost;
        d.upgrades[id] = true;
        return { upgrade: up };
      });
    },

    setDocked(docked, portId = 'masnou') {
      return commit(docked ? 'dock' : 'undock', (d) => {
        d.docked = docked;
        if (docked) {
          const h = getHarbor(portId);
          if (!h) throw new Error('Port desconegut');
          d.dockedAt = portId;
          const m = h.mooring;
          d.boat = { x: m.x, z: m.z, heading: m.heading };
          if (!d.discovered.includes(portId)) d.discovered.push(portId);
        } else {
          d.dockedAt = null;
        }
      });
    },

    discover(portId) {
      if (state.discovered.includes(portId)) return { ok: true, already: true };
      return commit('discover', (d) => {
        if (!getPort(portId)) throw new Error('Port desconegut');
        d.discovered.push(portId);
      });
    },

    discoverLandmark(id) {
      if (state.landmarks.includes(id)) return { ok: true, already: true };
      return commit('landmark', (d) => {
        if (!LANDMARKS.some((l) => l.id === id)) throw new Error('Fita desconeguda');
        d.landmarks.push(id);
      });
    },

    /** El rellotge avança mentre naveguem (no es desa a cada fotograma: es desa amb la posició). */
    tickTime(dtSec) {
      const D = TUNING.day;
      const hours = (dtSec / D.lengthSec) * (D.endHour - D.startHour);
      state.time.hour = Math.min(D.endHour, state.time.hour + hours);
    },

    /** Esperar al moll fins a una hora (p. ex. l'obertura de la llotja d'Arenys a les 16:00). */
    waitUntil(hour) {
      return commit('wait', (d) => {
        requireDocked(d, 'Esperar');
        if (hour <= d.time.hour) throw new Error('Ja és aquesta hora');
        d.time.hour = Math.min(TUNING.day.endHour, hour);
      });
    },

    /** Descansar a port fins l'endemà a les 8:00. */
    rest() {
      return commit('rest', (d) => {
        requireDocked(d, 'Descansar');
        if (d.time.hour < TUNING.day.restFromHour) {
          throw new Error(`Encara és d'hora: es pot descansar a partir de les ${TUNING.day.restFromHour}:00`);
        }
        d.time = { day: d.time.day + 1, hour: TUNING.day.startHour };
        d.market = { day: d.time.day, sold: {} };
      });
    },

    /** Posició de la barca i hora: es desen periòdicament i en tancar la pestanya. */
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
