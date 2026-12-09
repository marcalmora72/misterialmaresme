// Gestor de pantalles (pila): Bodega, Port (Llotja + Drassana + Bodega), Ajuda i menú inicial.
// Regla 2.2 de l'especificació: TOTES les pantalles tenen un botó «Tornar» fix i sempre visible
// (i la tecla Esc). Cap pantalla pot deixar el jugador bloquejat.

import { TUNING } from '../config.js';
import { getSpecies } from '../data/species.js';
import { COIN_SVG } from './fishArt.js';

const ICONS = {
  hold: '<svg viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="28" rx="4" fill="#c98d52" stroke="#5a3418" stroke-width="3"/><path d="M18 10v28M30 10v28M6 24h36" stroke="#5a3418" stroke-width="3"/></svg>',
  scanner: '<svg viewBox="0 0 48 48"><rect x="8" y="10" width="32" height="6" rx="3" fill="#5f8b8f"/><rect x="21" y="16" width="6" height="10" fill="#3f6b6f"/><path d="M14 30q10 8 20 0M18 36q6 4 12 0" stroke="#2f8f8a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  tank: '<svg viewBox="0 0 48 48"><rect x="16" y="12" width="16" height="30" rx="8" fill="#4f9a6a" stroke="#2c5a3c" stroke-width="3"/><rect x="21" y="5" width="6" height="8" fill="#7a7f86"/><text x="24" y="33" font-size="10" text-anchor="middle" fill="#fff" font-family="sans-serif">O2</text></svg>',
  motor: '<svg viewBox="0 0 48 48"><rect x="10" y="14" width="24" height="20" rx="4" fill="#8a9098" stroke="#4a5058" stroke-width="3"/><circle cx="38" cy="24" r="6" fill="#6a7078"/><path d="M14 20h16M14 26h16" stroke="#4a5058" stroke-width="2"/></svg>',
};

export function createScreens({ game, cargoViews, input, toast, onUndock, onOpenChange, sfx = () => {} }) {
  const stack = [];
  const $ = (id) => document.getElementById(id);
  const screens = {
    menu: $('screen-menu'),
    cargo: $('screen-cargo'),
    port: $('screen-port'),
    help: $('screen-help'),
  };

  // ---------- Pila de pantalles ----------
  function show(name) {
    for (const [n, elm] of Object.entries(screens)) elm.hidden = n !== name;
  }
  function refreshVisibility() {
    const top = stack[stack.length - 1] || null;
    show(top);
    input.enabled = !top;
    onOpenChange(top);
  }
  function open(name) {
    if (stack[stack.length - 1] === name) return;
    // Si ja és a la pila, la portem a dalt (evita piles infinites)
    const i = stack.indexOf(name);
    if (i >= 0) stack.splice(i, 1);
    stack.push(name);
    if (name === 'cargo') {
      cargoViews.sea.setMode('sea');
      cargoViews.sea.render();
    }
    if (name === 'port') renderPort();
    if (name === 'help') game.markHelpSeen();
    refreshVisibility();
    const btn = screens[name].querySelector('[data-act="back"], .btn-primary');
    if (btn) setTimeout(() => btn.focus({ preventScroll: true }), 30);
  }
  function back() {
    if (modal.open) { modal.close(false); return true; }
    const top = stack[stack.length - 1];
    if (!top || top === 'menu') return false;
    cargoViews.sea.cancelDrag();
    cargoViews.port.cancelDrag();
    stack.pop();
    if (top === 'port') onUndock();
    refreshVisibility();
    return true;
  }
  for (const s of Object.values(screens)) {
    s.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act="back"]');
      if (b) back();
      const h = e.target.closest('[data-act="help"]');
      if (h && s !== screens.menu) open('help');
    });
  }

  // ---------- Diàleg de confirmació propi ----------
  const modalEl = $('modal');
  const modal = {
    open: false,
    resolve: null,
    ask(text, yesLabel = "D'acord") {
      modalEl.querySelector('[data-ref="text"]').textContent = text;
      modalEl.querySelector('[data-act="yes"]').textContent = yesLabel;
      modalEl.hidden = false;
      modal.open = true;
      modalEl.querySelector('[data-act="no"]').focus();
      return new Promise((res) => (modal.resolve = res));
    },
    close(v) {
      modalEl.hidden = true;
      modal.open = false;
      if (modal.resolve) modal.resolve(v);
      modal.resolve = null;
    },
  };
  modalEl.querySelector('[data-act="yes"]').onclick = () => modal.close(true);
  modalEl.querySelector('[data-act="no"]').onclick = () => modal.close(false);

  // ---------- Port: pestanyes (mòbil) ----------
  let portTab = 'llotja';
  const tabs = screens.port.querySelectorAll('.tab');
  const panes = screens.port.querySelectorAll('[data-pane]');
  function setTab(t) {
    portTab = t;
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    panes.forEach((p) => p.classList.toggle('active', p.dataset.pane === t));
    if (t === 'bodega') cargoViews.port.render();
  }
  tabs.forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));

  function renderLlotja() {
    const slot = screens.port.querySelector('[data-slot="llotja"]');
    const items = game.state.cargo.items;
    const total = items.reduce((s, i) => s + (getSpecies(i.speciesId)?.price || 0), 0);
    // Agrupem per espècie
    const groups = {};
    for (const it of items) {
      groups[it.speciesId] = groups[it.speciesId] || { n: 0, sp: getSpecies(it.speciesId) };
      groups[it.speciesId].n += 1;
    }
    const rows = Object.values(groups)
      .map((g) => `<li><span>${g.n} × <b>${g.sp.name}</b> <i>${g.sp.latin}</i></span><span class="price">${COIN_SVG}${g.n * g.sp.price}</span></li>`)
      .join('');
    slot.innerHTML = `
      <div class="vendor"><span class="avatar" aria-hidden="true"></span><div><b>Llotja de Port Masnou</b>
      Porta les captures fresques: aquí es paguen a preu de subhasta cantada.</div></div>
      ${items.length ? `<ul class="llotja-list">${rows}</ul>` : '<p class="empty">La bodega és buida. Surt a pescar i torna amb captures fresques.</p>'}
      <div class="llotja-total"><span>Total: <span class="price">${COIN_SVG}${total}</span></span>
      <button class="btn btn-primary" data-act="sellAll" ${items.length ? '' : 'disabled'}>Vendre-ho tot</button></div>
      <p class="empty" style="margin-top:10px">També pots tocar un peix a la bodega per vendre'l sol.</p>`;
    const b = slot.querySelector('[data-act="sellAll"]');
    b.onclick = () => {
      const r = game.sellAll();
      if (r.ok) { toast(`Venut tot! +${r.earned} monedes`, 'good'); sfx('coin'); } else toast(r.reason, 'warn');
    };
  }

  function renderDrassana() {
    const slot = screens.port.querySelector('[data-slot="drassana"]');
    const s = game.state;
    const cur = TUNING.cargo.levels[s.cargoLevel];
    const next = TUNING.cargo.levels[s.cargoLevel + 1];
    let holdCard;
    if (next) {
      const short = next.cost - s.coins;
      holdCard = `
        <div class="shop-item"><div class="thumb">${ICONS.hold}</div><div>
          <h4>Ampliar la bodega</h4>
          <p>${cur.label} ${cur.cols}×${cur.rows} → <b>${next.label} ${next.cols}×${next.rows}</b>. Les captures es queden on són.</p>
          <div class="btn-row"><button class="btn btn-primary" data-act="buyHold" ${short > 0 ? 'disabled' : ''}>Millorar · <span class="price">${COIN_SVG}${next.cost}</span></button>
          ${short > 0 ? `<span class="empty">Et falten ${short} monedes</span>` : ''}</div>
        </div></div>`;
    } else {
      holdCard = `<div class="shop-item"><div class="thumb">${ICONS.hold}</div><div><h4>Bodega al màxim</h4><p>${cur.label} ${cur.cols}×${cur.rows}. Ja no hi cap cap ampliació més en aquesta barca.</p></div></div>`;
    }
    slot.innerHTML = `
      <div class="vendor"><span class="avatar" aria-hidden="true"></span><div><b>Drassana del Masnou</b>
      Cuidem la teva barca amb fusta bona i paciència.</div></div>
      ${holdCard}
      <div class="shop-item locked"><div class="thumb">${ICONS.scanner}</div><div><h4>Escàner submarí</h4><p>Disponible a Marina Port Premià.</p></div></div>
      <div class="shop-item locked"><div class="thumb">${ICONS.tank}</div><div><h4>Ampolles d'oxigen</h4><p>Disponible a Marina Port Premià.</p></div></div>
      <div class="shop-item locked"><div class="thumb">${ICONS.motor}</div><div><h4>Motor silenciós</h4><p>Disponible a Port Balís.</p></div></div>`;
    const b = slot.querySelector('[data-act="buyHold"]');
    if (b) {
      b.onclick = async () => {
        const ok = await modal.ask(`Ampliar la bodega a ${next.cols}×${next.rows} per ${next.cost} monedes?`, 'Millorar');
        if (!ok) return;
        const r = game.buyCargoUpgrade();
        if (r.ok) { toast(`Bodega ampliada: ${r.level.cols}×${r.level.rows}!`, 'good'); sfx('coin'); } else toast(r.reason, 'warn');
      };
    }
  }

  function renderPort() {
    renderLlotja();
    renderDrassana();
    cargoViews.port.setMode('port');
    cargoViews.port.render();
    const wide = window.matchMedia('(min-width: 861px)').matches;
    if (wide) panes.forEach((p) => p.classList.add('active'));
    else setTab(portTab);
  }

  // Quan canvia l'estat, refem el que es veu
  game.onChange(({ action }) => {
    if (action === 'pose') return;
    const top = stack[stack.length - 1];
    if (top === 'cargo') cargoViews.sea.render();
    if (top === 'port') {
      renderLlotja();
      renderDrassana();
      cargoViews.port.render();
    }
  });
  window.addEventListener('resize', () => {
    if (stack[stack.length - 1] === 'port') renderPort();
  });

  return {
    open,
    back,
    modal,
    get top() {
      return stack[stack.length - 1] || null;
    },
    clear() {
      stack.length = 0;
      refreshVisibility();
    },
  };
}
