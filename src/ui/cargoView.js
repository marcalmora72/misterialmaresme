// Vista de la graella de càrrega (bodega) tipus puzle.
// Arrossega amb el ratolí o el dit; gira amb R, clic dret o el botó «Girar».
// Les peces encaixen exactament als quadres: si no hi caben (fora o sobreposades), tornen al lloc.

import { shapeCells, canPlace, usedCells } from '../core/cargoGrid.js';
import { getSpecies } from '../data/species.js';
import { fishSVG, COIN_SVG } from './fishArt.js';
import { HOLD_FISH, img } from './art.js';

const DRAG_THRESHOLD = 6;

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

/** Dibuixa una peça (quadres tenyits + il·lustració girada) amb una mida de quadre donada. */
function pieceVisual(piece, rot, cell) {
  const sp = getSpecies(piece.speciesId);
  const { w, h, cells } = shapeCells(piece.shape, rot);
  const base = shapeCells(piece.shape, 0);
  const root = el('div', 'piece-visual');
  root.style.width = `${w * cell}px`;
  root.style.height = `${h * cell}px`;
  for (const [x, y] of cells) {
    const c = el('div', 'piece-cell');
    c.style.left = `${x * cell}px`;
    c.style.top = `${y * cell}px`;
    c.style.width = `${cell}px`;
    c.style.height = `${cell}px`;
    root.appendChild(c);
  }
  // A la bodega el cap mira a l'esquerra: la il·lustració (cap a la dreta) es gira amb .flip
  const art = el('div', 'piece-art', HOLD_FISH[sp.id] ? img(HOLD_FISH[sp.id], 'flip') : fishSVG(sp, base.w, base.h));
  art.style.width = `${base.w * cell}px`;
  art.style.height = `${base.h * cell}px`;
  art.style.transform = `translate(-50%, -50%) rotate(${rot * 90}deg)`;
  root.appendChild(art);
  return root;
}

export function createCargoView({ game, toast, sfx = () => {} }) {
  const root = el('div', 'cargo');
  root.innerHTML = `
    <div class="cargo-top">
      <span class="cargo-space" data-ref="space"></span>
      <span class="cargo-hint">Arrossega per col·locar · <kbd>R</kbd> o clic dret per girar</span>
    </div>
    <div class="cargo-board-wrap" data-ref="wrap"><div class="cargo-board" data-ref="board"></div></div>
    <div class="cargo-tray" data-ref="tray"></div>
    <div class="cargo-selected" data-ref="selected"></div>`;
  const ref = (n) => root.querySelector(`[data-ref="${n}"]`);
  const board = ref('board');
  const tray = ref('tray');
  const selectedBox = ref('selected');
  const space = ref('space');
  const wrap = ref('wrap');

  let mode = 'sea';
  let cell = 56;
  let selected = null; // id de peça (de la bodega o pendent)
  let drag = null;

  function computeCell() {
    const { cols } = game.state.cargo;
    const avail = Math.max(200, (wrap.clientWidth || root.clientWidth || 320) - 4);
    cell = Math.max(48, Math.min(68, Math.floor(avail / cols)));
  }

  function findPiece(id) {
    const s = game.state;
    const inCargo = s.cargo.items.find((i) => i.id === id);
    if (inCargo) return { piece: inCargo, source: 'cargo' };
    const pend = s.pending.find((p) => p.id === id);
    if (pend) return { piece: pend, source: 'pending' };
    return null;
  }

  function render() {
    if (drag && drag.active) return; // no refem la graella enmig d'un arrossegament
    drag = null; // un toc a mig fer sobre un element que desapareix no ha de quedar penjat
    const s = game.state;
    const grid = s.cargo;
    computeCell();
    if (selected && !findPiece(selected)) selected = null;
    if (!selected && s.pending.length) selected = s.pending[0].id;

    space.textContent = `Espai: ${usedCells(grid)}/${grid.cols * grid.rows}`;
    board.style.width = `${grid.cols * cell}px`;
    board.style.height = `${grid.rows * cell}px`;
    board.innerHTML = '';
    for (let y = 0; y < grid.rows; y++) {
      for (let x = 0; x < grid.cols; x++) {
        const c = el('div', 'grid-cell');
        c.style.left = `${x * cell}px`;
        c.style.top = `${y * cell}px`;
        c.style.width = `${cell}px`;
        c.style.height = `${cell}px`;
        board.appendChild(c);
      }
    }
    for (const item of grid.items) {
      const p = el('div', 'piece');
      p.dataset.id = item.id;
      p.style.left = `${item.x * cell}px`;
      p.style.top = `${item.y * cell}px`;
      p.appendChild(pieceVisual(item, item.rot, cell));
      if (item.id === selected) p.classList.add('selected');
      const sp = getSpecies(item.speciesId);
      p.setAttribute('aria-label', `${sp.name}`);
      p.title = `${sp.name} (${sp.latin})`;
      bindPiece(p, item.id);
      board.appendChild(p);
    }
    const hl = el('div', 'cargo-highlight');
    hl.dataset.ref = 'hl';
    board.appendChild(hl);

    // Safata de captura nova
    tray.innerHTML = '';
    if (s.pending.length) {
      const pend = s.pending[0];
      const sp = getSpecies(pend.speciesId);
      tray.classList.add('has-piece');
      tray.innerHTML = `<div class="tray-title">Captura nova: <b>${sp.name}</b> <i>${sp.latin}</i></div>`;
      const holder = el('div', 'tray-holder');
      const p = el('div', 'piece pending');
      p.dataset.id = pend.id;
      const trayCell = Math.min(cell, 56);
      p.appendChild(pieceVisual(pend, pend.rot || 0, trayCell));
      bindPiece(p, pend.id);
      holder.appendChild(p);
      tray.appendChild(holder);
      const btns = el('div', 'btn-row');
      btns.innerHTML = `
        <button class="btn btn-primary" data-act="auto">Col·locar automàticament</button>
        <button class="btn" data-act="rotate">Girar</button>
        <button class="btn btn-soft" data-act="release">Alliberar al mar</button>`;
      btns.querySelector('[data-act="auto"]').onclick = () => {
        const r = game.autoPlacePending(pend.id);
        if (!r.ok) toast(r.reason, 'warn');
        else sfx('place');
      };
      btns.querySelector('[data-act="rotate"]').onclick = () => rotateSelected(pend.id);
      btns.querySelector('[data-act="release"]').onclick = () => releasePiece(pend.id);
      tray.appendChild(btns);
    } else {
      tray.classList.remove('has-piece');
      tray.innerHTML = `<div class="tray-empty">${grid.items.length ? 'Toca una peça per veure-la, girar-la o ' + (mode === 'port' ? 'vendre-la.' : 'alliberar-la.') : 'La bodega és buida. Surt a pescar!'}</div>`;
    }
    const drop = el('div', 'release-zone', 'Deixa-la aquí per alliberar-la al mar');
    drop.dataset.ref = 'release';
    tray.appendChild(drop);

    // Peça seleccionada (de la bodega)
    selectedBox.innerHTML = '';
    const found = selected && findPiece(selected);
    if (found && found.source === 'cargo') {
      const sp = getSpecies(found.piece.speciesId);
      selectedBox.innerHTML = `
        <div class="sel-info"><b>${sp.name}</b> <i>${sp.latin}</i><br><span>${sp.habitat} · ${COIN_SVG} ${sp.price}</span></div>
        <div class="btn-row">
          <button class="btn" data-act="rotate">Girar</button>
          ${mode === 'port'
            ? (game.quote(sp.id) ? `<button class="btn btn-primary" data-act="sell">Vendre (~${game.quote(sp.id)})</button>` : '')
            : '<button class="btn btn-soft" data-act="release">Alliberar</button>'}
        </div>`;
      selectedBox.querySelector('[data-act="rotate"]').onclick = () => rotateSelected(found.piece.id);
      const sell = selectedBox.querySelector('[data-act="sell"]');
      if (sell) sell.onclick = () => {
        const r = game.sellItem(found.piece.id);
        if (r.ok) { toast(`Venut: ${sp.name} (+${r.earned} monedes)`); sfx('coin'); } else toast(r.reason, 'warn');
      };
      const rel = selectedBox.querySelector('[data-act="release"]');
      if (rel) rel.onclick = () => releasePiece(found.piece.id);
    }
  }

  function releasePiece(id) {
    const f = findPiece(id);
    if (!f) return;
    const sp = getSpecies(f.piece.speciesId);
    const r = game.release(id);
    if (r.ok) toast(`${sp.name} torna al mar.`);
  }

  /** Gira la peça seleccionada al seu lloc; si no hi cap, busca un forat proper. */
  function rotateSelected(id = selected) {
    if (drag && drag.active) {
      drag.rot = (drag.rot + 1) % 4;
      buildGhost();
      moveGhost(drag.lastX, drag.lastY);
      return;
    }
    const f = id && findPiece(id);
    if (!f) return;
    if (f.source === 'pending') {
      game.rotatePending(id);
      return;
    }
    const it = f.piece;
    const rot = (it.rot + 1) % 4;
    const grid = game.state.cargo;
    const tries = [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1], [-2, 0], [0, -2], [-2, -1], [-1, -2]];
    for (const [dx, dy] of tries) {
      if (canPlace(grid, it.shape, it.x + dx, it.y + dy, rot, it.id)) {
        game.moveCargo(it.id, it.x + dx, it.y + dy, rot);
        sfx('place');
        return;
      }
    }
    toast('Aquí no hi cap girada. Mou-la a un lloc amb més espai.', 'warn');
  }

  // ---------- Arrossegament ----------
  function buildGhost() {
    if (drag.ghost) drag.ghost.remove();
    const g = el('div', 'piece ghost');
    g.appendChild(pieceVisual(drag.piece, drag.rot, cell));
    document.body.appendChild(g);
    drag.ghost = g;
    const { w, h } = shapeCells(drag.piece.shape, drag.rot);
    // Si s'ha girat, agafem la peça pel centre
    if (drag.rot !== drag.startRot || drag.grabX === undefined) {
      drag.grabX = (w * cell) / 2;
      drag.grabY = (h * cell) / 2;
    }
  }

  function targetCell(d = drag) {
    const r = board.getBoundingClientRect();
    const left = d.lastX - d.grabX;
    const top = d.lastY - d.grabY;
    return { gx: Math.round((left - r.left) / cell), gy: Math.round((top - r.top) / cell), r };
  }

  function moveGhost(x, y) {
    drag.lastX = x;
    drag.lastY = y;
    drag.ghost.style.left = `${x - drag.grabX}px`;
    drag.ghost.style.top = `${y - drag.grabY}px`;
    const { gx, gy, r } = targetCell();
    const hl = board.querySelector('.cargo-highlight');
    const { cells } = shapeCells(drag.piece.shape, drag.rot);
    const near = x > r.left - cell && x < r.right + cell && y > r.top - cell && y < r.bottom + cell;
    const ok = canPlace(game.state.cargo, drag.piece.shape, gx, gy, drag.rot, drag.source === 'cargo' ? drag.piece.id : null);
    drag.valid = near && ok;
    hl.innerHTML = '';
    if (near) {
      for (const [cx, cy] of cells) {
        const d = el('div', `hl-cell ${ok ? 'ok' : 'bad'}`);
        d.style.left = `${(gx + cx) * cell}px`;
        d.style.top = `${(gy + cy) * cell}px`;
        d.style.width = `${cell}px`;
        d.style.height = `${cell}px`;
        hl.appendChild(d);
      }
    }
    const rz = tray.querySelector('.release-zone');
    const rr = rz.getBoundingClientRect();
    drag.overRelease = x > rr.left && x < rr.right && y > rr.top && y < rr.bottom;
    rz.classList.toggle('over', drag.overRelease);
    drag.ghost.classList.toggle('bad', near && !ok);
  }

  function endDrag(commit) {
    if (!drag) return;
    const d = drag;
    drag = null;
    root.classList.remove('dragging');
    if (d.ghost) d.ghost.remove();
    if (d.srcEl) d.srcEl.classList.remove('lifted');
    if (!d.active) return;
    if (commit && d.overRelease) {
      releasePiece(d.piece.id);
      return;
    }
    if (commit && d.valid) {
      const { gx, gy } = targetCell(d);
      const r = d.source === 'cargo'
        ? game.moveCargo(d.piece.id, gx, gy, d.rot)
        : game.placePending(d.piece.id, gx, gy, d.rot);
      if (r.ok) { selected = d.source === 'cargo' ? d.piece.id : null; sfx('place'); render(); return; }
    }
    render(); // torna al lloc
  }

  function bindPiece(pEl, id) {
    // El menú contextual no fa res: en mòbil apareix amb una pulsació llarga i no ha de girar la peça.
    pEl.addEventListener('contextmenu', (e) => e.preventDefault());
    pEl.addEventListener('pointerdown', (e) => {
      if (e.button === 2) {
        // Clic dret del ratolí: girar (també a mig arrossegament)
        e.preventDefault();
        if (!drag) selected = id;
        rotateSelected(drag && drag.active ? undefined : id);
        return;
      }
      e.preventDefault();
      const f = findPiece(id);
      if (!f) return;
      pEl.setPointerCapture(e.pointerId);
      const rect = pEl.getBoundingClientRect();
      const rot = f.source === 'cargo' ? f.piece.rot : f.piece.rot || 0;
      drag = {
        pointerId: e.pointerId,
        piece: f.piece,
        source: f.source,
        rot,
        startRot: rot,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        // Escalem la posició agafada a la mida del quadre de la bodega (la safata pot ser més petita)
        grabX: ((e.clientX - rect.left) / rect.width) * shapeCells(f.piece.shape, rot).w * cell,
        grabY: ((e.clientY - rect.top) / rect.height) * shapeCells(f.piece.shape, rot).h * cell,
        srcEl: pEl,
        active: false,
      };
    });
    pEl.addEventListener('pointermove', (e) => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (!drag.active) {
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_THRESHOLD) return;
        drag.active = true;
        root.classList.add('dragging');
        pEl.classList.add('lifted');
        buildGhost();
      }
      moveGhost(e.clientX, e.clientY);
    });
    pEl.addEventListener('pointerup', (e) => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (!drag.active) {
        // Toc simple: selecciona
        selected = id;
        drag = null;
        render();
        return;
      }
      // Recalculem amb la posició final del dit/ratolí (la que veu el jugador en deixar anar)
      moveGhost(e.clientX, e.clientY);
      endDrag(true);
    });
    pEl.addEventListener('pointercancel', () => endDrag(false));
  }

  window.addEventListener('resize', () => {
    if (root.isConnected) render();
  });

  return {
    el: root,
    render,
    rotate: () => rotateSelected(),
    cancelDrag: () => endDrag(false),
    setMode(m) {
      mode = m;
    },
    get dragging() {
      return !!(drag && drag.active);
    },
  };
}
