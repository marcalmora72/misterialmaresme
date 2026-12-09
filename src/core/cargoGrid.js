// Lògica pura de la graella de càrrega tipus puzle (sense DOM ni Three.js).
// Cada peça té una forma (llista de files amb '1'/'0'), una posició (x, y) a la cantonada
// superior esquerra del seu rectangle i una rotació en passos de 90° (0–3).
// Totes les funcions que modifiquen retornen una graella nova (immutable): així el desat és atòmic.

/** Retorna les cel·les ocupades d'una forma girada `rot` quarts de volta en sentit horari. */
export function shapeCells(shape, rot = 0) {
  let cells = [];
  shape.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '1') cells.push([x, y]);
    });
  });
  let w = Math.max(...shape.map((r) => r.length));
  let h = shape.length;
  const turns = ((rot % 4) + 4) % 4;
  for (let i = 0; i < turns; i++) {
    // Gir horari: (x, y) -> (h - 1 - y, x)
    cells = cells.map(([x, y]) => [h - 1 - y, x]);
    [w, h] = [h, w];
  }
  return { w, h, cells };
}

export function createGrid(cols, rows) {
  return { cols, rows, items: [] };
}

function occupiedMap(grid, ignoreId) {
  const map = new Map();
  for (const item of grid.items) {
    if (item.id === ignoreId) continue;
    for (const [cx, cy] of shapeCells(item.shape, item.rot).cells) {
      map.set(`${item.x + cx},${item.y + cy}`, item.id);
    }
  }
  return map;
}

/** Comprova si una forma cap a (x, y) amb rotació `rot` sense sortir ni sobreposar-se. */
export function canPlace(grid, shape, x, y, rot = 0, ignoreId = null) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  const occ = occupiedMap(grid, ignoreId);
  for (const [cx, cy] of shapeCells(shape, rot).cells) {
    const gx = x + cx;
    const gy = y + cy;
    if (gx < 0 || gy < 0 || gx >= grid.cols || gy >= grid.rows) return false;
    if (occ.has(`${gx},${gy}`)) return false;
  }
  return true;
}

/** Afegeix una peça nova. Llança un error si no hi cap (no es desa mai un estat invàlid). */
export function placeItem(grid, item) {
  if (grid.items.some((i) => i.id === item.id)) throw new Error(`Peça duplicada: ${item.id}`);
  if (!canPlace(grid, item.shape, item.x, item.y, item.rot)) throw new Error('La peça no hi cap');
  return { ...grid, items: [...grid.items, { ...item }] };
}

/** Mou o gira una peça existent. */
export function moveItem(grid, id, x, y, rot) {
  const item = grid.items.find((i) => i.id === id);
  if (!item) throw new Error(`Peça inexistent: ${id}`);
  if (!canPlace(grid, item.shape, x, y, rot, id)) throw new Error('La peça no hi cap');
  return { ...grid, items: grid.items.map((i) => (i.id === id ? { ...i, x, y, rot } : i)) };
}

export function removeItem(grid, id) {
  return { ...grid, items: grid.items.filter((i) => i.id !== id) };
}

/** Busca el primer forat on cap la forma (prova totes les rotacions). */
export function findFit(grid, shape, preferRot = 0) {
  for (let r = 0; r < 4; r++) {
    const rot = (preferRot + r) % 4;
    for (let y = 0; y < grid.rows; y++) {
      for (let x = 0; x < grid.cols; x++) {
        if (canPlace(grid, shape, x, y, rot)) return { x, y, rot };
      }
    }
  }
  return null;
}

export function usedCells(grid) {
  return grid.items.reduce((n, i) => n + shapeCells(i.shape, i.rot).cells.length, 0);
}

export function itemAt(grid, gx, gy) {
  for (const item of grid.items) {
    for (const [cx, cy] of shapeCells(item.shape, item.rot).cells) {
      if (item.x + cx === gx && item.y + cy === gy) return item;
    }
  }
  return null;
}

/** Amplia la graella. Les peces es queden on eren (només es permet créixer). */
export function resizeGrid(grid, cols, rows) {
  if (cols < grid.cols || rows < grid.rows) throw new Error('La bodega només es pot ampliar');
  return { ...grid, cols, rows };
}

/** Valida una graella (per exemple, la que ve del desat). */
export function isValidGrid(grid) {
  if (!grid || !Number.isInteger(grid.cols) || !Number.isInteger(grid.rows)) return false;
  if (!Array.isArray(grid.items)) return false;
  let test = createGrid(grid.cols, grid.rows);
  try {
    for (const item of grid.items) {
      if (!item || typeof item.id !== 'string' || !Array.isArray(item.shape)) return false;
      test = placeItem(test, item);
    }
  } catch {
    return false;
  }
  return true;
}
