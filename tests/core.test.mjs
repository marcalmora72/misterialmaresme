import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  shapeCells, createGrid, canPlace, placeItem, moveItem, findFit, usedCells, resizeGrid, isValidGrid, itemAt,
} from '../src/core/cargoGrid.js';
import { createSaveSystem } from '../src/core/saveSystem.js';
import { createGame, createInitialState } from '../src/core/gameState.js';
import { createBoatBody, stepBoat } from '../src/core/boatPhysics.js';
import { resolveCollisions, LAYOUT } from '../src/core/worldLayout.js';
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
  game.setDocked(true);
  const coins0 = game.state.coins;
  const sold = game.sellAll();
  assert.ok(sold.ok);
  assert.equal(game.state.coins, coins0 + SPECIES.orada.price);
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
  assert.ok(b.x > LAYOUT.breakwaters[1].maxX, `x=${b.x}`);
  const r = resolveCollisions(-80, 0, 3);
  assert.ok(r.x >= LAYOUT.landX + 3 - 1e-9);
});

test('la barca surt de la dàrsena des del punt d\'inici', () => {
  // Comprova que el punt d'inici i l'amarrador no queden dins de cap obstacle
  for (const p of [LAYOUT.start, LAYOUT.mooring]) {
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
