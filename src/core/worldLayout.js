// Disposició del món (dades pures, compartides per l'escena 3D i la física).
// Eix: nord = -Z, la costa a l'oest (-X), mar obert a l'est (+X). 1 unitat ≈ 1 metre.
// Fase 2: la costa del Maresme de sud a nord amb els cinc ports reals i el tram de Calella.
// Cada port fa servir la mateixa plantilla de dàrsena (moll, dic de recer i bocana al sud-est),
// escalada amb les mides de data/ports.js. El Port Masnou queda idèntic al de la Fase 1.

import { PORTS, LANDMARKS, CALELLA } from '../data/ports.js';
import { DIVE_ZONES } from '../data/marineLife.js';

export const COAST_X = -70;

/** Línia de costa (x de la platja) en funció de z. A Calella hi ha un cap amb penya-segats. */
export function coastX(z) {
  const d = (z - -1915) / 70;
  const cape = 38 * Math.exp(-d * d);
  return COAST_X + cape + 3 * Math.sin(z * 0.004);
}

/** Construeix la geometria d'una dàrsena a partir de la plantilla del Masnou. */
function makeHarbor(p) {
  const z0 = p.z;
  const L = p.basinLength;
  const W = p.basinWidth;
  const cx = COAST_X + 3 * Math.sin(z0 * 0.004); // costa local
  const minX = cx + 6;
  const maxX = minX + W;
  const minZ = z0 - L * 0.425;
  const maxZ = z0 + L * 0.575;
  const breakwaters = [
    { id: `${p.id}-contradic`, minX: cx, maxX: maxX + 2, minZ: minZ - 8, maxZ: minZ },
    { id: `${p.id}-dic`, minX: maxX, maxX: maxX + 8, minZ: minZ - 8, maxZ: maxZ - 16 },
    { id: `${p.id}-brac`, minX: cx, maxX: cx + 30, minZ: maxZ, maxZ: maxZ + 8 },
    { id: `${p.id}-moll`, minX: cx, maxX: cx + 8, minZ, maxZ },
  ];
  const piers = [
    { id: `${p.id}-pantala-1`, minX: cx + 8, maxX: cx + 8 + W * 0.4, minZ: minZ + 12, maxZ: minZ + 15 },
    { id: `${p.id}-pantala-2`, minX: cx + 8, maxX: cx + 8 + W * 0.36, minZ: maxZ - 20, maxZ: maxZ - 17 },
  ];
  return {
    ...p,
    coast: cx,
    basin: { minX, maxX, minZ, maxZ },
    breakwaters,
    piers,
    mooring: { x: cx + 15, z: z0 + 6, heading: Math.PI },
    buoys: [
      { x: maxX + 4, z: maxZ - 6, color: 'green' },
      { x: cx + 36, z: maxZ + 16, color: 'red' },
    ],
    lights: [
      { x: maxX + 4, z: maxZ - 19, color: 'green' },
      { x: cx + 27, z: maxZ + 4, color: 'red' },
    ],
  };
}

export const HARBORS = PORTS.map(makeHarbor);
const MASNOU = HARBORS[0];

// Esculls poc profunds (topada suau, sense danys) i bancs de sorra (aigües somes).
const ROCKS = [
  { x: 70, z: -110, r: 7 },
  { x: 105, z: -40, r: 5 },
  { x: 40, z: 120, r: 6 },
  { x: 60, z: -520, r: 6 },
  { x: 30, z: -1080, r: 7 },
  { x: 55, z: -1240, r: 5 },
  { x: -2, z: -1860, r: 6 },
  { x: 18, z: -1990, r: 7 },
];
const SHOALS = [
  { x: -18, z: -200, r: 34, min: 0.6, name: 'Banc de sorra' },
  { x: 8, z: -585, r: 28, min: 0.7, name: 'Banc de sorra' },
  { x: -8, z: -960, r: 36, min: 0.6, name: 'Banc de sorra' },
  { x: 22, z: -1340, r: 30, min: 0.7, name: 'Banc de sorra' },
  { x: -10, z: -1700, r: 26, min: 0.6, name: 'Banc de sorra' },
];
// Praderia de posidònia davant de Mataró (zona protegida, preparada per a la Fase 3)
const POSIDONIA = { x: 70, z: -820, rx: 70, rz: 110 };

export const LAYOUT = {
  landX: COAST_X + 4,
  harbors: HARBORS,
  rocks: ROCKS,
  shoals: SHOALS,
  posidonia: POSIDONIA,
  landmarks: LANDMARKS,
  diveZones: DIVE_ZONES,
  calella: CALELLA,
  // Compatibilitat amb la Fase 1
  mooring: MASNOU.mooring,
  basin: MASNOU.basin,
  beachX: COAST_X,
  start: { x: -44, z: 18, heading: 2.4 }, // dins la dàrsena del Masnou, de proa cap a la bocana
  bounds: { seaX: 340, northZ: -2150, southZ: 260 },
};

export function getHarbor(id) {
  return HARBORS.find((h) => h.id === id) || null;
}

/** Port més proper al llarg de la costa (per triar el tram de pesca, el text del HUD…) */
export function nearestHarbor(z) {
  let best = HARBORS[0];
  for (const h of HARBORS) if (Math.abs(h.z - z) < Math.abs(best.z - z)) best = h;
  return best;
}

export function colliders() {
  const out = [];
  for (const h of HARBORS) {
    for (const b of [...h.breakwaters, ...h.piers]) out.push({ type: 'box', ...b });
  }
  for (const r of ROCKS) out.push({ type: 'circle', ...r });
  return out;
}
const COLLIDERS = colliders();

/** 0 = mar obert, 1 = aigua molt calmada (dins una dàrsena). */
export function harborCalm(x, z) {
  let calm = 0;
  for (const h of HARBORS) {
    const b = h.basin;
    if (z < b.minZ - 60 || z > b.maxZ + 60) continue;
    const dx = Math.max(b.minX - x, 0, x - b.maxX);
    const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    const d = Math.hypot(dx, dz);
    calm = Math.max(calm, 0.85 * Math.max(0, 1 - d / 30));
  }
  return calm;
}

/** Retorna la dàrsena on és el punt (o null). */
export function basinAt(x, z) {
  for (const h of HARBORS) {
    const b = h.basin;
    if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return h;
  }
  return null;
}
export function insideBasin(x, z) {
  return basinAt(x, z) !== null;
}

export function inPosidonia(x, z) {
  const p = POSIDONIA;
  const dx = (x - p.x) / p.rx;
  const dz = (z - p.z) / p.rz;
  return dx * dx + dz * dz < 1;
}

/** Profunditat aproximada del fons (m). Dins dels ports, el calat real del port. */
export function depthAt(x, z) {
  const h = basinAt(x, z);
  if (h) return h.draftM;
  let d = 0.4 + (x - coastX(z)) * 0.11;
  for (const s of SHOALS) {
    const k = Math.hypot(x - s.x, z - s.z) / s.r;
    if (k < 1) d = Math.min(d, s.min + k * k * (d - s.min));
  }
  for (const r of ROCKS) {
    const k = Math.hypot(x - r.x, z - r.z) / (r.r * 2.5);
    if (k < 1) d = Math.min(d, 0.4 + k * k * (d - 0.4));
  }
  // Zones d'immersió (Fase 3): altiplans submarins amb la fondària real de la immersió (4–8 m)
  for (const zn of DIVE_ZONES) {
    const k = Math.hypot(x - zn.x, z - zn.z) / (zn.radius * 2.2);
    if (k < 1) d = Math.min(d, zn.floor + k * k * Math.max(0, d - zn.floor));
  }
  return Math.max(0.2, Math.min(40, d));
}

/** Avís de navegació a prop d'un escull o d'un banc de sorra (o null). */
export function hazardNear(x, z, margin = 22) {
  for (const r of ROCKS) {
    if (Math.hypot(x - r.x, z - r.z) < r.r + margin) return { kind: 'escull', name: 'Escull' };
  }
  for (const s of SHOALS) {
    if (Math.hypot(x - s.x, z - s.z) < s.r + margin * 0.6) return { kind: 'banc', name: s.name };
  }
  return null;
}

/**
 * Resol la col·lisió d'un cercle (la barca) amb el món.
 * Retorna { x, z, hit, nx, nz } amb la posició corregida i la normal de la topada.
 */
export function resolveCollisions(x, z, radius, list = COLLIDERS) {
  let hit = false;
  let nx = 0;
  let nz = 0;
  for (const c of list) {
    if (c.type === 'box') {
      if (z < c.minZ - radius - 1 || z > c.maxZ + radius + 1 || x < c.minX - radius - 1 || x > c.maxX + radius + 1) continue;
      const px = Math.min(Math.max(x, c.minX), c.maxX);
      const pz = Math.min(Math.max(z, c.minZ), c.maxZ);
      let dx = x - px;
      let dz = z - pz;
      const d = Math.hypot(dx, dz);
      if (d < radius) {
        if (d < 1e-6) {
          // Centre dins la caixa: l'empenyem cap a la cara més propera.
          const opts = [
            [x - c.minX, -1, 0],
            [c.maxX - x, 1, 0],
            [z - c.minZ, 0, -1],
            [c.maxZ - z, 0, 1],
          ].sort((a, b) => a[0] - b[0]);
          const [pen, ox, oz] = opts[0];
          x += ox * (pen + radius);
          z += oz * (pen + radius);
          nx += ox;
          nz += oz;
        } else {
          dx /= d;
          dz /= d;
          x = px + dx * radius;
          z = pz + dz * radius;
          nx += dx;
          nz += dz;
        }
        hit = true;
      }
    } else if (c.type === 'circle') {
      const dx = x - c.x;
      const dz = z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min && d > 1e-6) {
        x = c.x + (dx / d) * min;
        z = c.z + (dz / d) * min;
        nx += dx / d;
        nz += dz / d;
        hit = true;
      }
    }
  }
  // La platja: no es pot passar de la línia de costa (+4 m de sorra).
  const land = coastX(z) + 4;
  if (x - radius < land) {
    x = land + radius;
    nx += 1;
    hit = true;
  }
  const n = Math.hypot(nx, nz) || 1;
  return { x, z, hit, nx: nx / n, nz: nz / n };
}

/** Alçada del terreny a terra ferma (per col·locar cases, el far, les torres…) */
export function terrainHeight(x, z) {
  const cx = coastX(z);
  const s = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  let y = 1.4 + (-1.6 - 1.4) * s(cx - 10, cx + 10, x);
  const back = cx - x; // distància terra endins
  const hill = s(70, 350, back);
  y += hill * (38 + 22 * Math.sin(z * 0.009) + 10 * Math.sin(z * 0.031 + x * 0.02) + 5 * Math.sin(x * 0.07 + z * 0.05));
  // Penya-segats del cap de Calella
  const d = (z - -1915) / 80;
  const cliff = Math.exp(-d * d) * s(-6, 12, back);
  y += cliff * 22;
  return y;
}
