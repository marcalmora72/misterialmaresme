import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  shapeCells, createGrid, canPlace, placeItem, moveItem, findFit, usedCells, resizeGrid, isValidGrid, itemAt,
} from '../src/core/cargoGrid.js';
import { createSaveSystem } from '../src/core/saveSystem.js';
import { createGame, createInitialState } from '../src/core/gameState.js';
import { createBoatBody, stepBoat } from '../src/core/boatPhysics.js';
import { resolveCollisions, LAYOUT, depthAt, coastX, terrainHeight, harborCalm, basinAt } from '../src/core/worldLayout.js';
import { PORTS, LANDMARKS, getPort } from '../src/data/ports.js';
import { marketStatus, lotPrice } from '../src/core/market.js';
import { migrateState } from '../src/core/gameState.js';
import { createFishing, pickSpecies } from '../src/core/fishing.js';
import { SPECIES, MASNOU_POOL } from '../src/data/species.js';
import { TUNING } from '../src/config.js';

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
function makeGame(storage = memStorage()) {
  const save = createSaveSystem({ ...TUNING.save, storage });
  return { game: createGame(save), save, storage };
}

// ---------- Graella ----------
test('shapeCells gira en sentit horari i intercanvia amplada/alçada', () => {
  const s = ['111', '011'];
  const r0 = shapeCells(s, 0);
  assert.equal(r0.w, 3); assert.equal(r0.h, 2); assert.equal(r0.cells.length, 5);
  const r1 = shapeCells(s, 1);
  assert.equal(r1.w, 2); assert.equal(r1.h, 3); assert.equal(r1.cells.length, 5);
  const r4 = shapeCells(s, 4);
  assert.deepEqual(r4.cells.sort(), r0.cells.sort());
  for (let r = 0; r < 4; r++) {
    const { w, h, cells } = shapeCells(s, r);
    for (const [x, y] of cells) { assert.ok(x >= 0 && x < w && y >= 0 && y < h); }
  }
});

test('les peces no es poden sobreposar ni sortir de la graella', () => {
  let g = createGrid(5, 4);
  g = placeItem(g, { id: 'a', shape: ['111', '011'], x: 0, y: 0, rot: 0 });
  assert.equal(canPlace(g, ['11'], 1, 0), false, 'sobreposada');
  assert.equal(canPlace(g, ['1'], 0, 1), true, 'el forat de la forma irregular és lliure');
  assert.equal(canPlace(g, ['111'], 3, 0), false, 'surt per la dreta');
  assert.equal(canPlace(g, ['11'], -1, 3), false, 'surt per l\'esquerra');
  assert.equal(canPlace(g, ['11', '11'], 3, 3), false, 'surt per baix');
  assert.equal(canPlace(g, ['11'], 0.5, 3), false, 'coordenades no enteres');
  assert.throws(() => placeItem(g, { id: 'b', shape: ['11'], x: 2, y: 1, rot: 0 }));
  assert.equal(usedCells(g), 5);
  assert.equal(itemAt(g, 2, 1).id, 'a');
  assert.equal(itemAt(g, 0, 1), null);
});

test('moure i girar una peça respecta les altres', () => {
  let g = createGrid(5, 4);
  g = placeItem(g, { id: 'a', shape: ['111'], x: 0, y: 0, rot: 0 });
  g = placeItem(g, { id: 'b', shape: ['11'], x: 0, y: 1, rot: 0 });
  assert.throws(() => moveItem(g, 'a', 0, 1, 0));
  g = moveItem(g, 'a', 4, 1, 1); // vertical a la darrera columna
  assert.equal(isValidGrid(g), true);
  assert.equal(canPlace(g, ['11'], 4, 0, 1), false);
});

test('findFit troba forat girant si cal, i null si està plena', () => {
  let g = createGrid(2, 3);
  const fit = findFit(g, ['111']);
  assert.deepEqual(fit, { x: 0, y: 0, rot: 1 });
  g = placeItem(g, { id: 'a', shape: ['11', '11', '11'], x: 0, y: 0, rot: 0 });
  assert.equal(findFit(g, ['11']), null);
});

test('ampliar la bodega conserva les peces i no deixa encongir-la', () => {
  let g = createGrid(5, 4);
  g = placeItem(g, { id: 'a', shape: ['11'], x: 3, y: 3, rot: 0 });
  g = resizeGrid(g, 6, 5);
  assert.equal(g.items.length, 1);
  assert.equal(isValidGrid(g), true);
  assert.throws(() => resizeGrid(g, 5, 5));
});

test('isValidGrid detecta estats corromputs', () => {
  assert.equal(isValidGrid({ cols: 2, rows: 2, items: [{ id: 'a', shape: ['11'], x: 0, y: 0, rot: 0 }, { id: 'b', shape: ['11'], x: 0, y: 0, rot: 0 }] }), false);
  assert.equal(isValidGrid(null), false);
});

test('totes les espècies caben a la bodega inicial', () => {
  const lvl = TUNING.cargo.levels[0];
  for (const sp of Object.values(SPECIES)) {
    assert.ok(findFit(createGrid(lvl.cols, lvl.rows), sp.shape), sp.id);
  }
});

// ---------- Desat ----------
test('el desat és un viatge d\'anada i tornada i fa servir la còpia si el principal es malmet', () => {
  const storage = memStorage();
  const save = createSaveSystem({ ...TUNING.save, storage });
  assert.equal(save.save({ a: 1 }), true);
  assert.equal(save.save({ a: 2 }), true);
  assert.deepEqual(save.load().state, { a: 2 });
  storage.setItem(TUNING.save.key, '{trencat');
  assert.deepEqual(save.load().state, { a: 1 });
});

test('si localStorage falla, el joc no peta', () => {
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('quota'); }, removeItem() {} };
  const save = createSaveSystem({ ...TUNING.save, storage: broken });
  assert.equal(save.save({ a: 1 }), false);
  assert.equal(save.load(), null);
});

// ---------- Partida (accions transaccionals) ----------
test('captura → col·locar → recarregar conserva la bodega', () => {
  const { game, storage } = makeGame();
  game.newGame();
  const r = game.addCatch('orada');
  assert.ok(r.ok);
  assert.equal(game.addCatch('sard').ok, false, 'cal col·locar la captura abans de pescar-ne una altra');
  assert.ok(game.placePending(r.piece.id, 0, 0, 0).ok);
  const { game: g2 } = makeGame(storage);
  assert.ok(g2.load());
  assert.equal(g2.state.cargo.items.length, 1);
  assert.equal(g2.state.pending.length, 0);
});

test('una acció invàlida no canvia ni desa res', () => {
  const { game, storage } = makeGame();
  game.newGame();
  const a = game.addCatch('pagell');
  game.placePending(a.piece.id, 0, 0, 0);
  const b = game.addCatch('pagell');
  const before = storage.getItem(TUNING.save.key);
  const res = game.placePending(b.piece.id, 1, 1, 0); // es sobreposa
  assert.equal(res.ok, false);
  assert.equal(storage.getItem(TUNING.save.key), before);
  assert.equal(game.state.pending.length, 1);
});

test('vendre i millorar la bodega només amb la barca amarrada', () => {
  const { game } = makeGame();
  game.newGame();
  const a = game.addCatch('orada');
  game.autoPlacePending(a.piece.id);
  assert.equal(game.sellAll().ok, false);
  assert.equal(game.buyCargoUpgrade().ok, false);
  game.setDocked(true, 'masnou');
  const coins0 = game.state.coins;
  const sold = game.sellAll();
  assert.ok(sold.ok);
  assert.equal(game.state.coins, coins0 + sold.earned);
  assert.ok(sold.earned >= SPECIES.orada.price * 0.9);
  // Encara no n'hi ha prou per ampliar
  assert.equal(game.buyCargoUpgrade().ok, false);
  game.state.coins; // lectura
});

test('ampliar la bodega descompta monedes i fa créixer la graella', () => {
  const { game } = makeGame();
  game.newGame();
  game.setDocked(true);
  // Omplim monedes venent captures
  while (game.state.coins < TUNING.cargo.levels[1].cost) {
    const c = game.addCatch('orada');
    game.autoPlacePending(c.piece.id);
    game.sellAll();
  }
  const coins = game.state.coins;
  const r = game.buyCargoUpgrade();
  assert.ok(r.ok);
  assert.equal(game.state.coins, coins - TUNING.cargo.levels[1].cost);
  assert.equal(game.state.cargo.rows, TUNING.cargo.levels[1].rows);
});

test('alliberar una captura la treu sense cobrar-la', () => {
  const { game } = makeGame();
  game.newGame();
  const c = game.addCatch('juliola');
  assert.ok(game.release(c.piece.id).ok);
  assert.equal(game.state.pending.length, 0);
});

// ---------- Ritme i economia (apartat 3.3) ----------
test('una bodega inicial plena dona ~100 monedes a la primera subhasta', () => {
  // Omplim la bodega amb el repartiment esperat de captures (aleatori amb llavor fixa).
  let seed = 42;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const runs = [];
  for (let run = 0; run < 200; run++) {
    const { game } = makeGame();
    game.newGame();
    let misses = 0;
    while (misses < 3) {
      const c = game.addCatch(pickSpecies(MASNOU_POOL, rand));
      if (!game.autoPlacePending(c.piece.id).ok) { game.release(c.piece.id); misses++; }
    }
    game.setDocked(true);
    runs.push({ earned: game.sellAll().earned, fish: game.state.stats.sold });
  }
  const avg = runs.reduce((s, r) => s + r.earned, 0) / runs.length;
  const fish = runs.reduce((s, r) => s + r.fish, 0) / runs.length;
  assert.ok(avg >= 75 && avg <= 130, `mitjana ${avg.toFixed(1)} monedes`);
  assert.ok(fish >= 5 && fish <= 10, `${fish.toFixed(1)} peixos per bodega`);
});

test('la barca arriba a velocitat de creuer i recorre 300–450 m en 30–45 s', () => {
  const b = createBoatBody(TUNING.boat, { x: 200, z: 200, heading: Math.PI });
  // Mar obert lluny del port i dels esculls: anem cap al nord en línia recta.
  let t = 0;
  const dt = 1 / 60;
  while (t < 38) { stepBoat(b, { throttle: 1, steer: 0 }, dt, t); t += dt; }
  const dist = Math.hypot(b.x - 200, b.z - 200);
  assert.ok(dist > 300 && dist < 450, `distància ${dist.toFixed(0)} m`);
  assert.ok(Math.abs(b.speed - TUNING.boat.maxSpeed) < 0.5);
  // Deixant anar, s'atura suaument en menys de 12 s
  let stop = 0;
  while (b.speed > 0.05 && stop < 20) { stepBoat(b, { throttle: 0, steer: 0 }, dt, t); t += dt; stop += dt; }
  assert.ok(stop < 12, `s'atura en ${stop.toFixed(1)} s`);
});

test('la barca no travessa el dic ni la platja', () => {
  const b = createBoatBody(TUNING.boat, { x: 20, z: 0, heading: -Math.PI / 2 }); // cap a l'oest, contra el dic
  for (let i = 0; i < 60 * 20; i++) stepBoat(b, { throttle: 1, steer: 0 }, 1 / 60, i / 60);
  assert.ok(b.x > LAYOUT.harbors[0].breakwaters[1].maxX, `x=${b.x}`);
  const r = resolveCollisions(-80, 0, 3);
  assert.ok(r.x >= LAYOUT.landX + 3 - 1e-9);
});

test('la barca surt de la dàrsena des del punt d\'inici', () => {
  // Comprova que el punt d'inici i l'amarrador no queden dins de cap obstacle
  for (const p of [LAYOUT.start, ...LAYOUT.harbors.map((h) => h.mooring)]) {
    const r = resolveCollisions(p.x, p.z, TUNING.boat.radius);
    assert.equal(r.hit, false, JSON.stringify(p));
  }
});

// ---------- Pesca ----------
test('la pesca pica i es pot estirar; si no, el peix s\'escapa sense càstig', () => {
  const f = createFishing(TUNING.fishing, MASNOU_POOL, () => 0.5);
  assert.ok(f.cast());
  let ev = null;
  for (let i = 0; i < 400 && ev !== 'bite'; i++) ev = f.update(1 / 60);
  assert.equal(ev, 'bite');
  const r = f.reel();
  assert.ok(r.caught && SPECIES[r.caught]);
  f.cast();
  let ev2 = null;
  for (let i = 0; i < 60 * 10 && ev2 !== 'escaped'; i++) ev2 = f.update(1 / 60);
  assert.equal(ev2, 'escaped');
  assert.equal(f.phase, 'idle');
});

test('estat inicial vàlid', () => {
  const s = createInitialState();
  assert.equal(isValidGrid(s.cargo), true);
});


// ---------- Fase 2: costa, ports, rellotge i mercats ----------
test('el Port Masnou és idèntic al de la Fase 1', () => {
  const m = LAYOUT.harbors[0];
  assert.deepEqual(m.basin, { minX: -64, maxX: -14, minZ: -34, maxZ: 46 });
  assert.deepEqual(m.mooring, { x: -55, z: 6, heading: Math.PI });
  assert.equal(m.breakwaters[1].maxX, -6);
});

test('els ports van de sud a nord i estan a 30–45 s de navegació', () => {
  const ids = PORTS.map((p) => p.id);
  assert.deepEqual(ids, ['masnou', 'premia', 'mataro', 'balis', 'arenys']);
  for (let i = 1; i < PORTS.length; i++) {
    const dist = PORTS[i - 1].z - PORTS[i].z;
    const secs = dist / TUNING.boat.maxSpeed;
    assert.ok(dist > 0, 'ordre sud → nord');
    assert.ok(secs >= 30 && secs <= 45, `${ids[i - 1]}→${ids[i]}: ${secs.toFixed(0)} s`);
  }
});

test('calats reals dels ports (4–8 m) i aigües somes als bancs', () => {
  for (const h of LAYOUT.harbors) {
    const d = depthAt(h.mooring.x, h.mooring.z);
    assert.ok(d >= 4 && d <= 8, `${h.id}: ${d}`);
  }
  for (const s of LAYOUT.shoals) assert.ok(depthAt(s.x, s.z) < TUNING.boat.draft, 'banc de sorra som');
  assert.ok(depthAt(150, -500) > 10, 'mar endins és fondo');
});

test('cap dàrsena queda sobre un banc de sorra o un escull', () => {
  for (const h of LAYOUT.harbors) {
    for (const r of [...LAYOUT.rocks, ...LAYOUT.shoals]) {
      assert.ok(Math.abs(r.z - h.z) > 90 || r.x > h.basin.maxX + 40, `${h.id} vs (${r.x},${r.z})`);
    }
  }
});

test('el Far de Calella i Les Torretes són a terra ferma i elevats', () => {
  for (const l of LANDMARKS) {
    assert.ok(l.x < coastX(l.z), `${l.id} a terra`);
    assert.ok(terrainHeight(l.x, l.z) > 10, `${l.id} elevat`);
  }
});

test('la barca es pot amarrar a cada port navegant des de mar obert (sense quedar encallada)', () => {
  for (const h of LAYOUT.harbors) {
    // Sortim de l'amarrador cap a la bocana i fora del port
    const b = createBoatBody(TUNING.boat, h.mooring);
    const exit = { x: h.basin.maxX - 6, z: h.basin.maxZ + 30 };
    let t = 0;
    for (; t < 60; t += 1 / 30) {
      const tx = b.z < h.basin.maxZ - 4 ? h.basin.maxX - 12 : exit.x;
      const tz = b.z < h.basin.maxZ - 4 ? h.basin.maxZ - 6 : exit.z;
      const want = Math.atan2(tx - b.x, tz - b.z);
      let diff = Math.atan2(Math.sin(want - b.heading), Math.cos(want - b.heading));
      stepBoat(b, { throttle: 0.6, steer: -Math.sign(diff) * Math.min(1, Math.abs(diff) * 2) }, 1 / 30, t);
      if (!basinAt(b.x, b.z) && b.z > h.basin.maxZ + 10) break;
    }
    assert.ok(b.z > h.basin.maxZ + 10, `${h.id}: surt del port (${b.x.toFixed(0)}, ${b.z.toFixed(0)})`);
    assert.ok(harborCalm(h.mooring.x, h.mooring.z) > 0.8, 'aigua calmada a la dàrsena');
  }
});

test('una partida de la Fase 1 es converteix sense perdre res', () => {
  const old = createInitialState();
  delete old.time; delete old.discovered; delete old.landmarks; delete old.upgrades; delete old.market; delete old.dockedAt;
  old.coins = 77; old.docked = true;
  const m = migrateState(structuredClone(old));
  assert.equal(m.coins, 77);
  assert.equal(m.dockedAt, 'masnou');
  assert.deepEqual(m.discovered, ['masnou']);
  assert.equal(m.time.hour, TUNING.day.startHour);
  // I es carrega des del desat
  const storage = memStorage();
  storage.setItem(TUNING.save.key, JSON.stringify({ version: 1, savedAt: 1, state: old }));
  const { game } = makeGame(storage);
  assert.ok(game.load());
  assert.equal(game.state.coins, 77);
});

test('la llotja d\'Arenys només subhasta de 16:00 a 18:30; el Balís no té llotja', () => {
  const arenys = getPort('arenys');
  assert.equal(marketStatus(arenys, 15.9).open, false);
  assert.equal(marketStatus(arenys, 16).open, true);
  assert.equal(marketStatus(arenys, 18.6).open, false);
  assert.equal(marketStatus(getPort('balis'), 12).open, false);
  assert.equal(marketStatus(getPort('masnou'), 9).open, true);
});

test('Arenys paga més que el Masnou i la saturació abaixa el preu', () => {
  const mid = () => 0.5;
  assert.ok(lotPrice('llobarro', getPort('arenys'), 0, mid) > lotPrice('llobarro', getPort('masnou'), 0, mid));
  assert.ok(lotPrice('orada', getPort('masnou'), 5, mid) < lotPrice('orada', getPort('masnou'), 0, mid));
  assert.ok(lotPrice('orada', getPort('masnou'), 50, mid) >= Math.round(SPECIES.orada.price * 1.08 * TUNING.market.saturationMin * 0.99));
});

test('esperar a les 16:00 i vendre a Arenys; descansar passa al dia següent', () => {
  const { game } = makeGame();
  game.newGame();
  const c = game.addCatch('llobarro');
  game.autoPlacePending(c.piece.id);
  game.setDocked(true, 'arenys');
  assert.equal(game.sellAll().ok, false, 'tancat al matí');
  assert.ok(game.waitUntil(16).ok);
  const r = game.sellAll(() => 0.5);
  assert.ok(r.ok && r.earned > SPECIES.llobarro.price, `${r.earned}`);
  assert.ok(game.rest().ok);
  assert.equal(game.state.time.day, 2);
  assert.equal(game.state.time.hour, TUNING.day.startHour);
  assert.equal(game.rest().ok, false, 'al matí encara no es pot descansar');
});

test('cada millora només es compra a la seva drassana', () => {
  const { game } = makeGame();
  game.newGame();
  game.state.coins = 1000;
  game.setDocked(true, 'masnou');
  assert.equal(game.buyUpgrade('motor').ok, false);
  assert.ok(game.buyCargoUpgrade().ok, 'bodega 5×5 al Masnou');
  assert.equal(game.buyCargoUpgrade().ok, false, 'la 6×5 és a Premià');
  game.setDocked(false); game.setDocked(true, 'premia');
  assert.ok(game.buyCargoUpgrade().ok);
  game.setDocked(false); game.setDocked(true, 'balis');
  assert.ok(game.buyUpgrade('motor').ok);
  assert.equal(game.state.upgrades.motor, true);
  assert.deepEqual([...game.state.discovered].sort(), ['balis', 'masnou', 'premia']);
});

test('el rellotge avança ~12 h en 3,5 minuts i s\'atura a les 20:00', () => {
  const { game } = makeGame();
  game.newGame();
  game.tickTime(TUNING.day.lengthSec / 2);
  assert.ok(Math.abs(game.state.time.hour - 14) < 0.01);
  game.tickTime(1000);
  assert.equal(game.state.time.hour, TUNING.day.endHour);
});

test('una barca que entra en un banc de sorra se\'n surt sola, sense danys', () => {
  const s = LAYOUT.shoals[0];
  const b = createBoatBody(TUNING.boat, { x: s.x, z: s.z, heading: 0 });
  for (let i = 0; i < 60 * 8; i++) stepBoat(b, { throttle: 0, steer: 0 }, 1 / 60, i / 60);
  assert.ok(depthAt(b.x, b.z) >= TUNING.boat.draft, `profunditat final ${depthAt(b.x, b.z).toFixed(2)}`);
});

// ---------- Fase 3: submarinisme ----------
import { DIVE_ZONES, MARINE, getMarine, getDiveZone } from '../src/data/marineLife.js';
import { diverStats, createDiver, stepDiver, beginAscent, zoneLayout, seabedY, findScanTarget, findSample, cargoFits } from '../src/core/diving.js';
import { inPosidonia, hazardNear, colliders } from '../src/core/worldLayout.js';

function diveReady(coins = 1000) {
  const { game, storage } = makeGame();
  game.newGame();
  game.state.coins = coins;
  game.setDocked(true, 'premia');
  assert.ok(game.buyUpgrade('kit').ok, 'equip de busseig a Premià');
  game.setDocked(false);
  return { game, storage };
}

test('les zones d\'immersió són a mar obert, lluny d\'esculls i ports, amb fons de 4–9 m', () => {
  for (const z of DIVE_ZONES) {
    assert.equal(hazardNear(z.x, z.z, 0), null, z.id);
    assert.equal(resolveCollisions(z.x, z.z, TUNING.boat.radius).hit, false, z.id);
    assert.equal(basinAt(z.x, z.z), null, z.id);
    assert.ok(z.floor >= 4 && z.floor <= 9, z.id);
    assert.ok(Math.abs(depthAt(z.x, z.z) - z.floor) < 0.5, `${z.id}: ${depthAt(z.x, z.z)}`);
    for (const id of z.species) assert.ok(getMarine(id), id);
    for (const t of z.samples) assert.ok(SPECIES[t] && SPECIES[t].kind === 'sample', t);
  }
  // La praderia de posidònia té la boia a la vora: es pot fondejar fora de la praderia
  const p = getDiveZone('posidonia-mataro');
  assert.equal(inPosidonia(p.x, p.z), false);
  assert.ok(inPosidonia(p.x - p.radius + 2, p.z), 'dins el radi hi ha praderia');
});

test('l\'enciclopèdia inclou les espècies del prompt i la posidònia com a planta', () => {
  const names = MARINE.map((m) => m.name.toLowerCase()).join('|');
  for (const n of ['cavallet', 'orada', 'juliola', 'congre', 'escòrpora', 'llenguado', 'llobarro']) assert.ok(names.includes(n), n);
  assert.match(getMarine('posidonia').fact, /planta marina, no una alga/);
  assert.ok(MARINE.length >= 28);
});

test('l\'equip de busseig es compra a Premià; aletes i neoprè a Mataró; ampolla a Arenys', () => {
  const { game } = makeGame();
  game.newGame();
  game.state.coins = 1000;
  game.setDocked(true, 'mataro');
  assert.equal(game.buyUpgrade('aletes').ok, false, 'cal el kit primer');
  game.setDocked(false); game.setDocked(true, 'premia');
  assert.ok(game.buyUpgrade('kit').ok);
  game.setDocked(false); game.setDocked(true, 'mataro');
  assert.ok(game.buyUpgrade('aletes').ok && game.buyUpgrade('neopre').ok);
  game.setDocked(false); game.setDocked(true, 'arenys');
  assert.ok(game.buyUpgrade('ampolla').ok);
  const st = diverStats(game.state.upgrades);
  assert.equal(st.oxygenSec, 105);
  assert.equal(st.maxDepth, 9);
  assert.ok(st.swimSpeed > TUNING.diving.swimSpeed);
  const base = diverStats({});
  assert.ok(base.oxygenSec >= 45 && base.oxygenSec <= 60, 'apartat 3.3: 45–60 s');
});

test('no es pot bussejar sense equip ni lluny de la boia', () => {
  const { game } = makeGame();
  game.newGame();
  const z = DIVE_ZONES[0];
  assert.equal(game.startDive(z.id, z.x, z.z).ok, false);
  const r = diveReady();
  assert.equal(r.game.startDive(z.id, z.x + 200, z.z).ok, false);
  assert.ok(r.game.startDive(z.id, z.x, z.z).ok);
});

test('fondejar fora de la posidònia dona una bonificació (un cop al dia)', () => {
  const { game } = diveReady(100);
  const p = getDiveZone('posidonia-mataro');
  const c0 = game.state.coins;
  const r = game.startDive(p.id, p.x, p.z);
  assert.ok(r.ok && r.bonus === TUNING.diving.anchorBonus && !r.onMeadow);
  assert.equal(game.state.coins, c0 + r.bonus);
  assert.equal(game.startDive(p.id, p.x, p.z).bonus, 0, 'només un cop al dia');
  const r2 = game.startDive(p.id, p.x - p.radius + 2, p.z);
  assert.ok(r2.ok && r2.onMeadow && r2.bonus === 0);
});

test('l\'oxigen s\'acaba i el bussejador puja sol a la barca, sense perdre res', () => {
  const st = diverStats({});
  const d = createDiver(st);
  const layout = zoneLayout(DIVE_ZONES[0]);
  const floor = (x, z) => seabedY(layout, x, z);
  const events = [];
  for (let i = 0; i < 60 * (st.oxygenSec + 5); i++) events.push(...stepDiver(d, { x: 0.5, z: 0 }, -1, 1 / 60, st, floor));
  assert.ok(events.includes('warn') && events.includes('empty') && events.includes('surfaced'));
  assert.equal(d.phase, 'done');
  assert.ok(Math.hypot(d.x, d.z) < 0.01, 'torna al costat de la barca');
});

test('sense neoprè no es baixa de 5 m; amb neoprè s\'arriba al fons de roca', () => {
  const zone = getDiveZone('roca-balis');
  const layout = zoneLayout(zone);
  const floor = (x, z) => seabedY(layout, x, z);
  const run = (up) => {
    const st = diverStats(up);
    const d = createDiver(st);
    d.x = 30; d.z = 30; // lluny de les roques altes no garantit: busquem el punt més fons
    const ev = [];
    for (let i = 0; i < 60 * 8; i++) ev.push(...stepDiver(d, { x: 0, z: 0 }, -1, 1 / 60, st, floor));
    return { depth: -d.y, ev };
  };
  const a = run({ kit: true });
  assert.ok(a.depth <= TUNING.diving.maxDepthBase + 0.3, `${a.depth}`);
  assert.ok(a.ev.includes('cold'));
  const b = run({ kit: true, neopre: true });
  assert.ok(b.depth > 5.5, `${b.depth}`);
});

test('l\'escàner troba el peix de davant i no el de darrere', () => {
  const d = createDiver(diverStats({}));
  d.x = 0; d.y = -3; d.z = 0;
  const targets = [{ id: 'a', x: 0, y: -3, z: 4 }, { id: 'b', x: 0, y: -3, z: -2 }, { id: 'c', x: 0, y: -3, z: 30 }];
  assert.equal(findScanTarget(d, 0, 1, targets).id, 'a');
  assert.equal(findScanTarget(d, 0, -1, targets).id, 'b');
  assert.equal(findScanTarget(d, 1, 0, targets), null);
});

test('escanejar registra a l\'enciclopèdia i paga la beca només la primera vegada', () => {
  const { game, storage } = diveReady();
  const r1 = game.scan('cavallet_llarg');
  assert.ok(r1.ok && r1.isNew && r1.reward > 0);
  const r2 = game.scan('cavallet_llarg');
  assert.ok(r2.ok && !r2.isNew && r2.reward === 0);
  assert.equal(game.state.encyclopedia.cavallet_llarg.n, 2);
  assert.equal(game.scan('drac_marí').ok, false);
  const { game: g2 } = makeGame(storage);
  g2.load();
  assert.equal(g2.state.encyclopedia.cavallet_llarg.n, 2, 'desat a localStorage');
});

test('les mostres van a la bossa i passen a la bodega en pujar a la barca', () => {
  const { game, storage } = diveReady();
  const z = getDiveZone('posidonia-mataro');
  game.startDive(z.id, z.x, z.z);
  const layout = zoneLayout(z);
  const s0 = layout.samples[0];
  assert.ok(game.collectSample(s0.id, s0.type).ok);
  assert.equal(game.collectSample(s0.id, s0.type).ok, false, 'no es pot recollir dos cops');
  // Si es tanca la pestanya ara, la bossa és desada
  const { game: g2 } = makeGame(storage);
  g2.load();
  assert.equal(g2.state.diveBag.length, 1);
  const r = game.board();
  assert.ok(r.ok && r.added.length === 1);
  assert.equal(game.state.diveBag.length, 0);
  assert.ok(game.state.cargo.items.some((i) => i.speciesId === s0.type));
  // L'endemà es reposen
  game.state.time.hour = 15; game.setDocked(true, 'mataro'); game.rest(); game.setDocked(false);
  game.startDive(z.id, z.x, z.z);
  assert.ok(game.collectSample(s0.id, s0.type).ok);
});

test('amb la bodega plena no es poden recollir més mostres', () => {
  const { game } = diveReady();
  const fill = createGrid(5, 4);
  assert.equal(cargoFits(fill, Array(20).fill('petxina')), true);
  assert.equal(cargoFits(fill, Array(21).fill('petxina')), false);
  for (let i = 0; i < 20; i++) {
    const c = game.addCatch('juliola');
    if (!c.ok || !game.autoPlacePending(c.piece.id).ok) { game.release(c.piece.id); break; }
  }
  const z = DIVE_ZONES[0];
  game.startDive(z.id, z.x, z.z);
  const s = zoneLayout(z).samples.find((x) => SPECIES[x.type].shape.length > 1 || SPECIES[x.type].shape[0].length > 1);
  assert.equal(game.collectSample(s.id, s.type).ok, false);
});

test('les mostres no es venen a la llotja: les compra la Biòloga de Mataró', () => {
  const { game } = diveReady();
  const z = getDiveZone('posidonia-mataro');
  game.startDive(z.id, z.x, z.z);
  for (const s of zoneLayout(z).samples) game.collectSample(s.id, s.type);
  game.board();
  game.setDocked(true, 'masnou');
  assert.equal(game.sellAll().ok, false);
  assert.equal(game.deliverSamples().ok, false, 'al Masnou no');
  game.setDocked(false); game.setDocked(true, 'mataro');
  const c0 = game.state.coins;
  const r = game.deliverSamples();
  assert.ok(r.ok && r.earned > 0 && game.state.coins === c0 + r.earned);
  assert.equal(game.state.cargo.items.filter((i) => SPECIES[i.speciesId].kind === 'sample').length, 0);
});

test('una partida de la Fase 2 es carrega amb els camps de la Fase 3', () => {
  const old = createInitialState();
  delete old.encyclopedia; delete old.diveBag; delete old.diveTaken; delete old.anchorBonus;
  old.upgrades = { motor: true };
  const m = migrateState(old);
  assert.equal(m.upgrades.motor, true);
  assert.equal(m.upgrades.kit, false);
  assert.deepEqual(m.diveBag, []);
  assert.deepEqual(m.encyclopedia, {});
});

test('cada zona té fauna, mostres i roques dins de l\'àrea, i el fons és sota l\'aigua', () => {
  for (const z of DIVE_ZONES) {
    const L = zoneLayout(z);
    assert.ok(L.creatures.length >= z.species.length);
    for (const c of L.creatures) {
      assert.ok(c.hy < 0 && c.hy >= seabedY(L, c.hx, c.hz) - 0.01, `${c.key}`);
      assert.ok(Math.hypot(c.hx, c.hz) < TUNING.diving.areaRadius + 3);
    }
    for (const s of L.samples) assert.ok(s.y < -0.5);
    assert.ok(seabedY(L, 0, 0) < -3, z.id);
  }
});

// ---------- Fase 4: arqueologia, quadern per trios i temporals ----------
import { SITES, FEATURES, PIECES, getSite } from '../src/data/archaeology.js';
import { MYSTERIES, CLUES } from '../src/data/logbook.js';
import { checkTrio, optionsFor, alignment, alignmentPoint } from '../src/core/logbook.js';
import { weatherAt, stormStart, stormClarity } from '../src/core/weather.js';

function balisReady(coins = 2000) {
  const r = diveReady(coins);
  r.game.setDocked(true, 'balis');
  assert.ok(r.game.buyUpgrade('sonar').ok, 'sonar al Port Balís');
  r.game.setDocked(false);
  return r;
}

test('els jaciments són entre Vilassar i Calella, i l\'amagat de Calella és sobre l\'enfilació', () => {
  for (const s of SITES) {
    assert.ok(s.z < -520 && s.z > -1930, s.id);
    for (const f of s.features) assert.ok(FEATURES[f], f);
    for (const p of s.pieces) { assert.ok(PIECES[p], p); assert.equal(SPECIES[p].kind, 'artifact', p); }
  }
  const b = getSite('berganti-calella');
  const a = alignment(b.x, b.z);
  assert.ok(a.aligned, `angle ${a.angle}`);
  const p = alignmentPoint(200);
  assert.ok(Math.hypot(p.x - b.x, p.z - b.z) < 3);
  // Fora de l'enfilació no s'alinea
  assert.equal(alignment(b.x + 60, b.z).aligned, false);
  // Des de terra (darrere les torres) tampoc: el far ha de tapar les torres des del mar
  assert.equal(alignment(-250, -2033).aligned, false);
});

test('el sonar revela els jaciments a l\'abast però no el bergantí (aquest, per l\'enfilació)', () => {
  const { game } = balisReady();
  assert.equal(game.sonarPing(0, 0).found.length, 0);
  const s = getSite('amfores-vilassar');
  const r = game.sonarPing(s.x - 80, s.z + 60);
  assert.ok(r.ok && r.found.some((f) => f.id === s.id));
  assert.ok(game.state.archaeo.revealed.includes(s.id));
  const b = getSite('berganti-calella');
  const r2 = game.sonarPing(b.x - 40, b.z - 40);
  assert.equal(r2.found.length, 0);
  assert.equal(r2.hint, b.id);
  assert.equal(game.startDive(b.id, b.x, b.z).ok, false, 'no es pot bussejar a un jaciment no descobert');
  assert.ok(game.revealByAlignment(b.id).ok);
  assert.ok(game.startDive(b.id, b.x, b.z).ok);
});

test('sense sonar no es detecta res', () => {
  const { game } = diveReady();
  assert.equal(game.sonarPing(100, -600).ok, false);
});

test('escanejar àmfores Pascual 1 i Dressel obre l\'evidència de la ruta del vi', () => {
  const { game } = balisReady();
  const c0 = game.state.coins;
  const r = game.scanFeature('amfora_pascual');
  assert.ok(r.isNew && r.reward === TUNING.archaeo.featureReward);
  assert.equal(game.state.coins, c0 + r.reward);
  assert.ok(!game.state.logbook.clues.includes('e_amfores'));
  assert.ok(game.scanFeature('amfora_dressel').clues.includes('e_amfores'));
  assert.equal(game.scanFeature('amfora_dressel').reward, 0, 'el segon cop no paga');
  assert.ok(game.scanFeature('mortasa_espiga').clues.includes('e_quadernes'));
});

test('les peces arqueològiques es recullen un sol cop, no es venen i es lliuren al Balís', () => {
  const { game } = balisReady();
  const s = getSite('nau-romana');
  game.sonarPing(s.x, s.z);
  assert.ok(game.startDive(s.id, s.x, s.z).ok);
  assert.ok(game.collectPiece('nansa_dressel').ok);
  assert.equal(game.collectPiece('nansa_dressel').ok, false, 'un sol cop');
  assert.ok(game.board().ok);
  assert.ok(game.state.cargo.items.some((i) => i.speciesId === 'nansa_dressel'));
  // Les immersions següents ja no la mostren
  assert.ok(game.startDive(s.id, s.x, s.z).taken.includes('piece:nansa_dressel'));
  game.board();
  game.setDocked(true, 'arenys');
  game.state.time.hour = 17;
  assert.equal(game.sellAll().ok, false, 'no es ven a la llotja');
  assert.equal(game.deliverPieces().ok, false, 'només al Balís');
  game.setDocked(true, 'balis');
  const c0 = game.state.coins;
  const r = game.deliverPieces();
  assert.ok(r.ok && r.earned === SPECIES.nansa_dressel.price);
  assert.equal(game.state.coins, c0 + r.earned);
  assert.ok(r.clues.includes('c_ruta') && r.clues.includes('n_berganti'));
  assert.ok(game.state.archaeo.delivered.includes('nansa_dressel'));
  assert.ok(!game.state.cargo.items.some((i) => i.speciesId === 'nansa_dressel'));
});

test('el quadern només ofereix les pistes trobades i valida per trios sencers', () => {
  const { game } = balisReady();
  assert.ok(!optionsFor('ev', game.state).length, 'cap evidència al principi');
  assert.equal(game.setPick('alguer', 'ev', 'e_terbola').ok, false, 'pista encara no trobada');
  assert.equal(game.validateTrio('alguer').ok, false, 'cal omplir els tres camps');
  // Pistes de l'alguer
  game.setDocked(true, 'mataro');
  assert.ok(game.scan('posidonia').clue === 'c_posidonia' || game.state.logbook.clues.includes('c_posidonia'));
  game.state.cargo.items = [];
  game.state.diveBag = [{ spotId: 'x', type: 'mostra_aigua' }];
  game.board();
  assert.ok(game.deliverSamples().clue === 'e_terbola');
  // Un trio amb una deducció errònia no es confirma (i no diu quina)
  assert.ok(game.setPick('alguer', 'loc', 'mataro').ok);
  assert.ok(game.setPick('alguer', 'ev', 'e_terbola').ok);
  assert.ok(game.setPick('alguer', 'cause', 'c_marees').ok);
  const bad = game.validateTrio('alguer');
  assert.ok(bad.ok && bad.correct === false && bad.reward === undefined);
  assert.equal(game.state.logbook.solved.length, 0);
  // Tres encerts alhora: confirmat, recompensa i desat
  assert.ok(game.setPick('alguer', 'cause', 'c_posidonia').ok);
  const c0 = game.state.coins;
  const ok = game.validateTrio('alguer');
  assert.ok(ok.correct && ok.reward === TUNING.logbook.trioReward && !ok.complete);
  assert.equal(game.state.coins, c0 + ok.reward);
  assert.equal(game.validateTrio('alguer').ok, false, 'ja resolt');
  assert.equal(checkTrio('vi', { loc: 'mataro', ev: 'e_amfores', cause: 'c_ruta' }), false);
});

test('resoldre els tres trios completa el quadern i es conserva en recarregar', () => {
  const { game, storage } = balisReady();
  const st = game.state;
  st.discovered = PORTS.map((p) => p.id);
  st.landmarks = ['far', 'torretes'];
  st.archaeo.revealed = ['amfores-vilassar'];
  st.logbook.clues = Object.keys(CLUES);
  for (const m of MYSTERIES) {
    for (const [f, v] of Object.entries(m.answer)) assert.ok(game.setPick(m.id, f, v).ok, `${m.id}.${f}`);
  }
  const r1 = game.validateTrio('alguer');
  const r2 = game.validateTrio('vi');
  const r3 = game.validateTrio('nord');
  assert.ok(r1.correct && r2.correct && r3.correct && r3.complete);
  const { game: g2 } = makeGame(storage);
  assert.ok(g2.load());
  assert.equal(g2.state.logbook.solved.length, 3);
  assert.ok(g2.state.logbook.complete && g2.state.logbook.complete.day === 1);
});

test('fites i enfilació obren pistes del misteri del nord', () => {
  const { game } = makeGame();
  game.newGame();
  assert.equal(game.discoverLandmark('torretes').clue, 'c_telegraf');
  assert.ok(game.noteAlignment().ok);
  assert.ok(game.state.logbook.clues.includes('e_enfilacio'));
  assert.ok(optionsFor('loc', game.state).some((o) => o.id === 'calella'));
});

test('un temporal suau al dia: creix, s\'acaba i redueix la claredat sense arribar a zero', () => {
  for (let day = 1; day <= 6; day++) {
    const a = stormStart(day);
    assert.ok(a >= 12 && a <= 15);
    assert.equal(weatherAt(day, a - 0.1), 0);
    assert.equal(weatherAt(day, a + TUNING.weather.durationH + 0.1), 0);
    assert.ok(weatherAt(day, a + TUNING.weather.durationH / 2) > 0.99);
  }
  assert.ok(stormClarity(0.9, 1) > 0.3);
});

test('les partides de la Fase 3 es converteixen a la Fase 4 sense perdre res', () => {
  const old = createInitialState();
  delete old.archaeo;
  delete old.logbook;
  delete old.upgrades.sonar;
  old.coins = 333;
  const m = migrateState(structuredClone(old));
  assert.equal(m.coins, 333);
  assert.deepEqual(m.archaeo.revealed, []);
  assert.deepEqual(m.logbook.solved, []);
  assert.equal(m.upgrades.sonar, false);
});
