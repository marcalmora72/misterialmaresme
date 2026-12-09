// Submarinisme (lògica pura, sense Three.js): bussejador, oxigen, fondària màxima, ascens segur,
// disposició de cada zona (roques, mostres, fauna) i objectius de l'escàner.
// Coordenades locals de la immersió: l'origen és la barca (a la superfície, y = 0); y negativa = sota l'aigua.

import { TUNING } from '../config.js';
import { getMarine } from '../data/marineLife.js';
import { placeItem, findFit } from './cargoGrid.js';
import { getSpecies } from '../data/species.js';
import { FEATURES } from '../data/archaeology.js';

/** Capacitats del bussejador segons l'equip comprat. */
export function diverStats(upgrades = {}) {
  const D = TUNING.diving;
  const U = TUNING.upgrades;
  return {
    oxygenSec: upgrades.ampolla ? U.ampolla.oxygenSec : D.oxygenSec,
    maxDepth: upgrades.neopre ? U.neopre.maxDepth : D.maxDepthBase,
    swimSpeed: D.swimSpeed * (upgrades.aletes ? U.aletes.swimFactor : 1),
  };
}

// ---------- Generador pseudoaleatori determinista (la zona és sempre igual) ----------
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function hashStr(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Alçada del fons (y, negativa) a (x, z) d'una zona. */
export function seabedY(layout, x, z) {
  const { zone } = layout;
  let y = -zone.floor + Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.25 + Math.sin((x + z) * 0.07) * 0.35;
  // Les vores de l'àrea pugen una mica (com una cubeta suau): hi ha on mirar i no és un buit
  const r = Math.hypot(x, z);
  const A = TUNING.diving.areaRadius;
  if (r > A * 0.75) y += ((r - A * 0.75) / (A * 0.25)) * 1.2;
  for (const k of layout.rocks) {
    const d = Math.hypot(x - k.x, z - k.z);
    if (d < k.r) y = Math.max(y, -zone.floor + k.h * Math.cos((d / k.r) * (Math.PI / 2)));
  }
  return Math.min(y, -0.8);
}

/** Disposició determinista d'una zona: roques, clarianes, mostres i fauna. */
export function zoneLayout(zone) {
  const rand = rng(hashStr(zone.id));
  const A = TUNING.diving.areaRadius * 0.7;
  const pick = () => {
    const a = rand() * Math.PI * 2;
    const r = 6 + Math.sqrt(rand()) * A;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  };
  const rocks = [];
  const archaeo = zone.kind === 'archaeo';
  const W = archaeo ? WRECK_AT : null;
  const nRocks = archaeo ? 6 : { roca: 14, pelagic: 7, sorra: 3, posidonia: 4 }[zone.habitat] || 4;
  for (let i = 0; i < nRocks; i++) {
    let p = pick();
    // Als jaciments, les roques queden lluny del derelicte (que es vegi sencer)
    for (let k = 0; W && k < 8 && Math.hypot(p.x - W.x, p.z - W.z) < 16; k++) p = pick();
    const tall = zone.habitat === 'roca' ? 1.6 + rand() * 3.2 : 0.6 + rand() * 1.4;
    rocks.push({ ...p, r: 2.2 + rand() * (zone.habitat === 'roca' ? 4 : 2.5), h: tall });
  }
  const layout = { zone, rocks, samples: [], creatures: [], features: [], wreck: null };
  zone.samples.forEach((type, i) => {
    const p = pick();
    layout.samples.push({ id: `${zone.id}-m${i}`, type, x: p.x, z: p.z, y: 0 });
  });
  for (const s of layout.samples) s.y = seabedY(layout, s.x, s.z) + 0.25;
  if (archaeo) placeSite(layout);
  zone.species.forEach((id, i) => {
    const m = getMarine(id);
    if (!m) return;
    const count = m.behaviour === 'school' ? 9 : m.kind === 'plant' ? 1 : m.len > 0.8 ? 1 : 2;
    const home = pick();
    // Els animals d'esquerda viuen al peu d'una roca
    if (m.behaviour === 'crevice' && rocks.length) {
      const k = rocks[i % rocks.length];
      home.x = k.x + k.r * 0.85;
      home.z = k.z;
    }
    const y = -(m.depth[0] + rand() * (m.depth[1] - m.depth[0]));
    for (let c = 0; c < count; c++) {
      const cr = {
        key: `${id}-${c}`,
        species: id,
        hx: home.x + (rand() - 0.5) * 4,
        hz: home.z + (rand() - 0.5) * 4,
        hy: y + (rand() - 0.5) * 0.6,
        phase: rand() * Math.PI * 2,
        radius: m.behaviour === 'cruise' ? 6 + rand() * 6 : m.behaviour === 'school' ? 5 : 0.6,
      };
      const floor = seabedY(layout, cr.hx, cr.hz);
      if (m.behaviour === 'bottom' || m.behaviour === 'crevice' || m.kind === 'plant') cr.hy = floor + 0.15;
      cr.hy = Math.max(Math.min(cr.hy, -0.9), floor + 0.15);
      layout.creatures.push(cr);
    }
  });
  return layout;
}

// ---------- Jaciments arqueològics (Fase 4) ----------
const WRECK_AT = { x: 3, z: -13 };
const WRECK_LEN = { romana: 14, llaut: 10, berganti: 18 };
// Posició de cada tipus d'element respecte del derelicte (a: al llarg del buc, b: de costat)
const FEATURE_SPOT = {
  amphora: { a: 0.05, b: 0.15, h: 0.9 },
  hull: { a: -0.15, b: 0.55, h: 0.7 },
  ballast: { a: -0.05, b: -0.1, h: 0.4 },
  anchor: { a: 0.85, b: 0.25, h: 0.3 },
  galley: { a: -0.35, b: -0.05, h: 0.5 },
  windlass: { a: 0.35, b: 0, h: 0.8 },
  bell: { a: 0.25, b: -0.45, h: 0.5 },
  shards: { a: -0.6, b: 0.9, h: 0.2 },
};

/** Col·loca el derelicte, els elements per escanejar i les peces soltes d'un jaciment. */
function placeSite(layout) {
  const { zone } = layout;
  const len = zone.wreck ? WRECK_LEN[zone.wreck] : 12;
  const heading = 0.6;
  const ax = Math.sin(heading);
  const az = Math.cos(heading);
  const at = (a, b) => ({ x: WRECK_AT.x + ax * a * len + az * b * len * 0.35, z: WRECK_AT.z + az * a * len - ax * b * len * 0.35 });
  layout.wreck = zone.wreck ? { type: zone.wreck, x: WRECK_AT.x, z: WRECK_AT.z, heading, len } : null;
  layout.features = zone.features.map((id, i) => {
    // Sense derelicte (camp d'àmfores), els elements s'escampen en cercle
    const spot = FEATURE_SPOT[FEATURES[id].kind] || { a: 0, b: 0, h: 0.5 };
    const p = zone.wreck ? at(spot.a, spot.b) : { x: WRECK_AT.x + Math.cos(i * 2.1) * 9, z: WRECK_AT.z + Math.sin(i * 2.1) * 9 };
    return { id, kind: FEATURES[id].kind, model: FEATURES[id].model, x: p.x, z: p.z, y: seabedY(layout, p.x, p.z) + spot.h };
  });
  zone.pieces.forEach((pid, i) => {
    const f = layout.features[i % layout.features.length];
    const x = f.x + (i % 2 ? 2.2 : -2.4);
    const z = f.z + 1.6;
    layout.samples.push({ id: `piece:${pid}`, type: pid, artifact: true, x, z, y: seabedY(layout, x, z) + 0.25 });
  });
}

/** Posició d'una criatura a l'instant t (moviment tranquil segons el comportament). */
export function creaturePos(cr, t) {
  const m = getMarine(cr.species);
  const b = m.behaviour;
  const a = t * (b === 'cruise' ? 0.18 : b === 'school' ? 0.25 : 0.4) + cr.phase;
  if (b === 'cruise' || b === 'school') {
    return { x: cr.hx + Math.cos(a) * cr.radius, y: cr.hy + Math.sin(a * 1.7) * 0.3, z: cr.hz + Math.sin(a) * cr.radius, heading: Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI / 2 };
  }
  if (b === 'hover' || b === 'vertical') {
    return { x: cr.hx + Math.sin(a) * 0.5, y: cr.hy + Math.sin(a * 0.8) * 0.2, z: cr.hz + Math.cos(a * 0.7) * 0.4, heading: cr.phase };
  }
  return { x: cr.hx, y: cr.hy, z: cr.hz, heading: cr.phase };
}

// ---------- Bussejador ----------
export function createDiver(stats) {
  return {
    x: 1.5, y: -1.2, z: 1.5, vx: 0, vy: 0, vz: 0, heading: 0,
    oxygen: stats.oxygenSec, maxOxygen: stats.oxygenSec,
    phase: 'swim', // 'swim' | 'ascend' | 'done'
    ascendT: 0, warned: false, coldCooldown: 0, from: null,
  };
}

/**
 * Avança el bussejador. `move`: {x, z} direcció horitzontal (món, ja relativa a la càmera, |v| ≤ 1),
 * `vertical` ∈ [-1, 1] (+ puja). `floorAt(x, z)` dona l'alçada del fons.
 * Retorna una llista d'esdeveniments: 'warn', 'empty', 'cold', 'edge', 'surfaced'.
 */
export function stepDiver(d, move, vertical, dt, stats, floorAt) {
  const D = TUNING.diving;
  const ev = [];
  if (d.phase === 'done') return ev;
  if (d.phase === 'ascend') {
    // Pujada automàtica i segura cap a la barca (sense perdre res)
    if (!d.from) d.from = { x: d.x, y: d.y, z: d.z };
    d.ascendT = Math.min(1, d.ascendT + dt / D.ascentSec);
    const k = d.ascendT * d.ascendT * (3 - 2 * d.ascendT);
    d.x = d.from.x + (0 - d.from.x) * k;
    d.z = d.from.z + (0 - d.from.z) * k;
    d.y = d.from.y + (D.surfaceY + 0.3 - d.from.y) * k;
    if (d.ascendT >= 1) { d.phase = 'done'; ev.push('surfaced'); }
    return ev;
  }

  const len = Math.hypot(move.x, move.z);
  const mx = len > 1 ? move.x / len : move.x;
  const mz = len > 1 ? move.z / len : move.z;
  const tx = mx * stats.swimSpeed;
  const tz = mz * stats.swimSpeed;
  const ty = Math.max(-1, Math.min(1, vertical)) * D.verticalSpeed;
  const k = Math.min(1, D.accel * dt);
  d.vx += (tx - d.vx) * k;
  d.vz += (tz - d.vz) * k;
  d.vy += (ty - d.vy) * k;
  if (!move.x && !move.z) { d.vx *= 1 - Math.min(1, D.drag * dt); d.vz *= 1 - Math.min(1, D.drag * dt); }
  if (!vertical) d.vy *= 1 - Math.min(1, D.drag * dt);
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  d.z += d.vz * dt;
  if (Math.hypot(d.vx, d.vz) > 0.3) d.heading = Math.atan2(d.vx, d.vz);

  // Límit de l'àrea (sense murs durs: el corrent et torna cap a la boia)
  const r = Math.hypot(d.x, d.z);
  if (r > D.areaRadius) {
    const back = (r - D.areaRadius) * Math.min(1, dt * 2);
    d.x -= (d.x / r) * back;
    d.z -= (d.z / r) * back;
    ev.push('edge');
  }
  // Fons i superfície
  const floor = floorAt(d.x, d.z) + 0.45;
  if (d.y < floor) { d.y = floor; d.vy = Math.max(0, d.vy); }
  if (d.y > D.surfaceY) { d.y = D.surfaceY; d.vy = Math.min(0, d.vy); }
  // Sense neoprè, més avall de la fondària màxima l'aigua és massa freda: pujada suau
  d.coldCooldown -= dt;
  if (-d.y > stats.maxDepth) {
    d.y += (-d.y - stats.maxDepth) * Math.min(1, dt * 3) + 0.4 * dt;
    d.vy = Math.max(d.vy, 0);
    if (d.coldCooldown <= 0) { ev.push('cold'); d.coldCooldown = 4; }
  }
  // Oxigen
  d.oxygen = Math.max(0, d.oxygen - dt);
  if (!d.warned && d.oxygen <= d.maxOxygen * D.warnAt) { d.warned = true; ev.push('warn'); }
  if (d.oxygen <= 0) { d.phase = 'ascend'; ev.push('empty'); }
  return ev;
}

/** Comença la pujada (botó «Tornar a la barca» o oxigen esgotat). */
export function beginAscent(d) {
  if (d.phase === 'swim') { d.phase = 'ascend'; d.ascendT = 0; d.from = null; }
}

/** Criatura dins el con de l'escàner (la més propera), o null. `fx, fz`: cap on mira el bussejador. */
export function findScanTarget(d, fx, fz, targets) {
  const D = TUNING.diving;
  let best = null;
  let bestD = Infinity;
  const fl = Math.hypot(fx, fz) || 1;
  for (const t of targets) {
    const dx = t.x - d.x;
    const dy = t.y - d.y;
    const dz = t.z - d.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > D.scanRange || dist < 0.01) continue;
    const hl = Math.hypot(dx, dz);
    const ang = hl < 0.6 ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / (hl * fl))));
    if (ang > D.scanAngle) continue;
    if (dist < bestD) { best = t; bestD = dist; }
  }
  return best;
}

/** Mostra més propera a l'abast de la mà, o null. */
export function findSample(d, samples, taken = []) {
  const D = TUNING.diving;
  let best = null;
  let bestD = D.collectRange;
  for (const s of samples) {
    if (taken.includes(s.id)) continue;
    const dist = Math.hypot(s.x - d.x, s.y - d.y, s.z - d.z);
    if (dist < bestD) { best = s; bestD = dist; }
  }
  return best;
}

/** Hi caben totes aquestes peces a la bodega (col·locades automàticament)? */
export function cargoFits(cargo, types) {
  let g = { ...cargo, items: [...cargo.items] };
  for (let i = 0; i < types.length; i++) {
    const sp = getSpecies(types[i]);
    if (!sp) return false;
    const fit = findFit(g, sp.shape, 0);
    if (!fit) return false;
    g = placeItem(g, { id: `__sim${i}`, kind: 'sample', speciesId: sp.id, shape: sp.shape, x: fit.x, y: fit.y, rot: fit.rot });
  }
  return true;
}

