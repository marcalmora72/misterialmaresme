// Disposició del món de la Fase 1 (dades pures, compartides per l'escena 3D i la física).
// Eix: nord = -Z, la costa a l'oest (-X), mar obert a l'est (+X). 1 unitat ≈ 1 metre.
// Port Masnou: dàrsena protegida per un dic de recer a l'est i un contradic al sud;
// la bocana s'obre al nord-est.

export const LAYOUT = {
  beachX: -70,           // línia de sorra
  landX: -66,            // la barca no pot passar d'aquí (aigües massa somes)

  basin: { minX: -64, maxX: -14, minZ: -34, maxZ: 46 },

  // Peces sòlides del port (caixes alineades amb els eixos).
  breakwaters: [
    { id: 'contradic-sud', minX: -70, maxX: -12, minZ: -42, maxZ: -34 }, // contradic sud
    { id: 'dic-llevant', minX: -14, maxX: -6, minZ: -42, maxZ: 30 },     // dic de recer (est)
    { id: 'dic-nord', minX: -70, maxX: -40, minZ: 46, maxZ: 54 },        // braç nord
    { id: 'moll', minX: -70, maxX: -62, minZ: -34, maxZ: 46 },           // moll interior
  ],

  // Pantalans de fusta amb barques amarrades (decoració sòlida).
  piers: [
    { id: 'pantala-1', minX: -62, maxX: -42, minZ: -22, maxZ: -19 },
    { id: 'pantala-2', minX: -62, maxX: -44, minZ: 26, maxZ: 29 },
  ],

  mooring: { x: -55, z: 6, heading: Math.PI }, // amarrador de la nostra barca, de proa al nord

  // Esculls poc profunds fora del port (topada suau, sense danys).
  rocks: [
    { x: 70, z: -110, r: 7 },
    { x: 105, z: -40, r: 5 },
    { x: 40, z: 120, r: 6 },
  ],

  // Boies de la bocana (verda a estribord d'entrada, vermella a babord).
  buoys: [
    { x: -10, z: 40, color: 'green' },
    { x: -34, z: 62, color: 'red' },
  ],

  start: { x: -44, z: 18, heading: 2.4 }, // dins la dàrsena, de proa cap a la bocana
};

export function colliders() {
  const boxes = [...LAYOUT.breakwaters, ...LAYOUT.piers].map((b) => ({ type: 'box', ...b }));
  const circles = LAYOUT.rocks.map((r) => ({ type: 'circle', ...r }));
  return [...boxes, ...circles];
}

/** 0 = mar obert, 1 = aigua molt calmada (dins la dàrsena). */
export function harborCalm(x, z) {
  const b = LAYOUT.basin;
  const dx = Math.max(b.minX - x, 0, x - b.maxX);
  const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
  const d = Math.hypot(dx, dz);
  return 0.85 * Math.max(0, 1 - d / 30);
}

export function insideBasin(x, z) {
  const b = LAYOUT.basin;
  return x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
}

/**
 * Resol la col·lisió d'un cercle (la barca) amb el món.
 * Retorna { x, z, hit, nx, nz } amb la posició corregida i la normal de la topada.
 */
export function resolveCollisions(x, z, radius, list = colliders()) {
  let hit = false;
  let nx = 0;
  let nz = 0;
  for (const c of list) {
    if (c.type === 'box') {
      const px = Math.min(Math.max(x, c.minX), c.maxX);
      const pz = Math.min(Math.max(z, c.minZ), c.maxZ);
      let dx = x - px;
      let dz = z - pz;
      let d = Math.hypot(dx, dz);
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
  // La platja: no es pot passar de landX.
  if (x - radius < LAYOUT.landX) {
    x = LAYOUT.landX + radius;
    nx += 1;
    hit = true;
  }
  const n = Math.hypot(nx, nz) || 1;
  return { x, z, hit, nx: nx / n, nz: nz / n };
}
