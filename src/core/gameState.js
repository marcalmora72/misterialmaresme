// Estat de la partida i totes les accions que el modifiquen.
// Cada acció és transaccional: es calcula l'estat nou sobre una còpia, es valida i, només si
// tot és correcte, es confirma i es desa de seguida a localStorage.
// Fase 2: rellotge, ports descoberts, fites, millores de l'embarcació i mercats per port.
// Fase 3: equip de busseig, enciclopèdia (espècies escanejades), mostres recollides a la bossa
// (passen a la bodega en pujar a la barca) i bonificació per fondejar fora de la posidònia.
// Les partides desades a fases anteriors es converteixen soles (migrateState).

import { TUNING } from '../config.js';
import { getSpecies, isSample } from '../data/species.js';
import { getMarine, getDiveZone } from '../data/marineLife.js';
import { cargoFits } from './diving.js';
import { getPort, LANDMARKS } from '../data/ports.js';
import { LAYOUT, getHarbor, inPosidonia } from './worldLayout.js';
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
    stats: { caught: 0, released: 0, sold: 0, earned: 0, dives: 0, scans: 0, samples: 0 },
    time: { day: 1, hour: TUNING.day.startHour },
    discovered: ['masnou'],
    landmarks: [],
    upgrades: { motor: false, kit: false, aletes: false, neopre: false, ampolla: false },
    market: { day: 1, sold: {} },
    encyclopedia: {},         // id → { n, day }: espècies escanejades
    diveBag: [],              // mostres recollides durant la immersió en curs
    diveTaken: { day: 1, ids: [] }, // mostres ja recollides avui (es reposen cada dia)
    anchorBonus: { day: 1, zones: [] },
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
  s.stats = { ...d.stats, ...(s.stats || {}) };
  s.encyclopedia = s.encyclopedia && typeof s.encyclopedia === 'object' ? s.encyclopedia : {};
  s.diveBag = Array.isArray(s.diveBag) ? s.diveBag : [];
  s.diveTaken = s.diveTaken && Array.isArray(s.diveTaken.ids) ? s.diveTaken : { day: s.time.day, ids: [] };
  s.anchorBonus = s.anchorBonus && Array.isArray(s.anchorBonus.zones) ? s.anchorBonus : { day: s.time.day, zones: [] };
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
  if (s.diveBag && !s.diveBag.every((b) => b && isSample(b.type))) return false;
  if (s.encyclopedia && !Object.keys(s.encyclopedia).every((id) => getMarine(id))) return false;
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
      if (isSample(item.speciesId)) throw new Error('Les mostres de busseig les compra la Biòloga de Mataró');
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
      if (!port || !port.market || isSample(speciesId)) return 0;
      const sold = state.market.day === state.time.day ? state.market.sold[speciesId] || 0 : 0;
      return lotPrice(speciesId, port, sold, () => 0.5);
    },

    sellItem(id, rand = Math.random) {
      return commit('sell', (d) => sellPieces(d, [id], rand));
    },

    sellAll(rand = Math.random) {
      return commit('sellAll', (d) => {
        const fish = d.cargo.items.filter((i) => !isSample(i.speciesId));
        if (!fish.length) throw new Error(d.cargo.items.length ? 'No tens peix per vendre (les mostres van a la Biòloga de Mataró)' : 'La bodega és buida');
        return sellPieces(d, fish.map((i) => i.id), rand);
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
        if (up.requires && !d.upgrades[up.requires]) throw new Error(`Primer necessites: ${TUNING.upgrades[up.requires].name}`);
        if (d.coins < up.cost) throw new Error('No tens prou monedes');
        d.coins -= up.cost;
        d.upgrades[id] = true;
        return { upgrade: up };
      });
    },

    // ---------- Submarinisme (Fase 3) ----------

    /** Començar una immersió a la zona. Bonificació si s'ha fondejat fora de la posidònia. */
    startDive(zoneId, boatX, boatZ) {
      return commit('diveStart', (d) => {
        const zone = getDiveZone(zoneId);
        if (!zone) throw new Error("Zona d'immersió desconeguda");
        if (!d.upgrades.kit) throw new Error("Necessites l'equip de busseig (Drassana de Marina Port Premià)");
        if (d.docked) throw new Error('No es busseja amb la barca amarrada');
        if (d.pending.length) throw new Error('Primer col·loca la captura a la bodega');
        if (Math.hypot(boatX - zone.x, boatZ - zone.z) > zone.radius) throw new Error("Apropa't a la boia de busseig");
        if (d.time.day !== d.diveTaken.day) d.diveTaken = { day: d.time.day, ids: [] };
        if (d.time.day !== d.anchorBonus.day) d.anchorBonus = { day: d.time.day, zones: [] };
        d.stats.dives += 1;
        d.diveBag = [];
        d.boat = { ...d.boat, x: boatX, z: boatZ };
        let bonus = 0;
        let onMeadow = false;
        if (zone.sensitive) {
          onMeadow = inPosidonia(boatX, boatZ);
          if (!onMeadow && !d.anchorBonus.zones.includes(zone.id)) {
            bonus = TUNING.diving.anchorBonus;
            d.coins += bonus;
            d.anchorBonus.zones.push(zone.id);
          }
        }
        return { zone, bonus, onMeadow, taken: [...d.diveTaken.ids] };
      });
    },

    /** Escaneig no letal: registra l'espècie a l'enciclopèdia (beca de recerca si és nova). */
    scan(marineId) {
      return commit('scan', (d) => {
        if (!getMarine(marineId)) throw new Error('Espècie desconeguda');
        const entry = d.encyclopedia[marineId];
        d.stats.scans += 1;
        if (entry) { entry.n += 1; return { isNew: false, reward: 0 }; }
        d.encyclopedia[marineId] = { n: 1, day: d.time.day };
        const reward = TUNING.diving.newSpeciesReward;
        d.coins += reward;
        return { isNew: true, reward };
      });
    },

    /** Recollir una mostra del fons a la bossa (ha de cabre a la bodega en pujar). */
    collectSample(spotId, type) {
      return commit('collect', (d) => {
        if (!isSample(type)) throw new Error('Això no es pot recollir');
        if (d.time.day !== d.diveTaken.day) d.diveTaken = { day: d.time.day, ids: [] };
        if (d.diveTaken.ids.includes(spotId)) throw new Error('Ja has recollit aquesta mostra avui');
        const types = [...d.diveBag.map((b) => b.type), type];
        if (!cargoFits(d.cargo, types)) throw new Error('La bodega és plena: no hi cap cap més mostra');
        d.diveBag.push({ spotId, type });
        d.diveTaken.ids.push(spotId);
        d.stats.samples += 1;
        return { count: d.diveBag.length };
      });
    },

    /** Pujar a la barca: les mostres de la bossa passen a la bodega i es desa. */
    board() {
      return commit('board', (d) => {
        const added = [];
        for (const b of d.diveBag) {
          const sp = getSpecies(b.type);
          const fit = findFit(d.cargo, sp.shape, 0);
          if (!fit) throw new Error('La bodega és plena');
          const item = { id: newId(d, 'p'), kind: 'sample', speciesId: sp.id, shape: sp.shape, x: fit.x, y: fit.y, rot: fit.rot };
          d.cargo = placeItem(d.cargo, item);
          added.push(sp.id);
        }
        d.diveBag = [];
        return { added };
      });
    },

    /** Lliurar les mostres a la Biòloga del centre de monitoratge de Mataró. */
    deliverSamples() {
      return commit('deliver', (d) => {
        const port = requireDocked(d, 'Lliurar mostres');
        if (port.id !== 'mataro') throw new Error('Les mostres les recull la Biòloga de Mataró');
        const items = d.cargo.items.filter((i) => isSample(i.speciesId));
        if (!items.length) throw new Error('No portes cap mostra a la bodega');
        let earned = 0;
        for (const it of items) {
          earned += getSpecies(it.speciesId).price;
          d.cargo = removeItem(d.cargo, it.id);
        }
        d.coins += earned;
        d.stats.earned += earned;
        return { earned, count: items.length };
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
