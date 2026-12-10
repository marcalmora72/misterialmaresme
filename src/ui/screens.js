// Gestor de pantalles (pila): Bodega, Port (personatge + Llotja + Drassana + Bodega), Carta nàutica,
// Ajuda i menú inicial. Cada port té el seu caràcter: subhasta cantada al Masnou, venda al moll a
// Premià, mercat a Mataró, club de vela al Balís i subhasta electrònica a Arenys (16:00–18:30).
// Regla 2.2 de l'especificació: TOTES les pantalles tenen un botó «Tornar» fix i sempre visible
// (i la tecla Esc). Cap pantalla pot deixar el jugador bloquejat.
// Fase 4: Quadern de Bitàcora, Centre d'arqueologia del Port Balís i diàlegs finals.

import { TUNING } from '../config.js';
import { getSpecies, isFish, isArtifact } from '../data/species.js';
import { getPort } from '../data/ports.js';
import { marketStatus, fmtHour } from '../core/market.js';
import { COIN_SVG } from './fishArt.js';
import { portraitSVG } from './portraits.js';
import { MARINE, HABITATS, DIVE_ZONES } from '../data/marineLife.js';
import { marineSVG, archaeoSVG } from './fishArt.js';
import { MARINE_ART, ARCHAEO_ART, GEAR_ART, HERO, img } from './art.js';
import { chartSVG, chartLegend } from './chart.js';
import { createLogbookView, FINAL_LINES } from './logbook.js';
import { FEATURES, SITES, PIECES } from '../data/archaeology.js';

const ICONS = {
  hold: '<svg viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="28" rx="4" fill="#c98d52" stroke="#5a3418" stroke-width="3"/><path d="M18 10v28M30 10v28M6 24h36" stroke="#5a3418" stroke-width="3"/></svg>',
  scanner: '<svg viewBox="0 0 48 48"><rect x="8" y="10" width="32" height="6" rx="3" fill="#5f8b8f"/><rect x="21" y="16" width="6" height="10" fill="#3f6b6f"/><path d="M14 30q10 8 20 0M18 36q6 4 12 0" stroke="#2f8f8a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  fins: '<svg viewBox="0 0 48 48"><path d="M14 8h8v14l6 18H8l6-18z" fill="#f2c230" stroke="#8a6a1a" stroke-width="3" stroke-linejoin="round"/><path d="M28 8h8v14l6 18H28" fill="#f2c230" stroke="#8a6a1a" stroke-width="3" stroke-linejoin="round" opacity=".8"/></svg>',
  suit: '<svg viewBox="0 0 48 48"><path d="M16 6h16l6 10-6 4v22H16V20l-6-4z" fill="#22506a" stroke="#0f2a3a" stroke-width="3" stroke-linejoin="round"/><path d="M16 24h16" stroke="#2fb0a0" stroke-width="4"/></svg>',
  tank: '<svg viewBox="0 0 48 48"><rect x="16" y="12" width="16" height="30" rx="8" fill="#4f9a6a" stroke="#2c5a3c" stroke-width="3"/><rect x="21" y="5" width="6" height="8" fill="#7a7f86"/><text x="24" y="33" font-size="10" text-anchor="middle" fill="#fff" font-family="sans-serif">O2</text></svg>',
  sonar: '<svg viewBox="0 0 48 48"><path d="M8 34h32l-4 6H12z" fill="#c98d52" stroke="#5a3418" stroke-width="3"/><path d="M24 30v-6" stroke="#5a3418" stroke-width="3"/><path d="M14 18q10-10 20 0M18 22q6-5 12 0" stroke="#2f8f8a" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="24" cy="24" r="3" fill="#2f8f8a"/></svg>',
  motor: '<svg viewBox="0 0 48 48"><rect x="10" y="14" width="24" height="20" rx="4" fill="#8a9098" stroke="#4a5058" stroke-width="3"/><circle cx="38" cy="24" r="6" fill="#6a7078"/><path d="M14 20h16M14 26h16" stroke="#4a5058" stroke-width="2"/></svg>',
};

export function createScreens({ game, getBoat = () => null, cargoViews, input, toast, onUndock, onRest = () => {}, onOpenChange, sfx = () => {}, onClues = () => {} }) {
  const stack = [];
  const $ = (id) => document.getElementById(id);
  const screens = {
    menu: $('screen-menu'),
    cargo: $('screen-cargo'),
    port: $('screen-port'),
    help: $('screen-help'),
    chart: $('screen-chart'),
    encyclopedia: $('screen-encyclopedia'),
    logbook: $('screen-logbook'),
  };
  const logbookView = createLogbookView({ el: screens.logbook, game, toast, sfx });
  // Protagonista a l'ajuda: el capità i el seu gos
  screens.help.querySelector('.parchment')?.insertAdjacentHTML('afterbegin', `<div class="hero-card">${img(HERO, 'hero-img', 'El capità i el seu gos')}
    <div><h3>El capità i el gos</h3><p>Ets el capità d'una petita barca de pesca, i el teu gos no se separa mai de tu. Junts recorreu la costa del Maresme a la recerca dels seus misteris.</p></div></div>`);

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
    if (name === 'chart') renderChart();
    if (name === 'encyclopedia') renderEncyclopedia();
    if (name === 'logbook') logbookView.render();
    refreshVisibility();
    const btn = screens[name].querySelector(name === 'logbook' ? '[data-act="back"]' : '[data-act="back"], .btn-primary');
    if (btn) setTimeout(() => btn.focus({ preventScroll: true }), 30);
  }
  function back() {
    if (modal.open) { modal.close(false); return true; }
    const top = stack[stack.length - 1];
    if (!top || top === 'menu') return false;
    cargoViews.sea.cancelDrag();
    cargoViews.port.cancelDrag();
    stack.pop();
    if (top === 'port') { stopAuction(); onUndock(); }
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

  // ---------- Port actual ----------
  const here = () => getPort(game.state.dockedAt || 'masnou');
  /** «de» amb apòstrof i contraccions: del Masnou, d'Arenys de Mar, de Mataró. */
  const deName = (n) => (n.startsWith('El ') ? `del ${n.slice(3)}` : /^[aeiouàèéíòóúhAEIOUÀÈÉÍÒÓÚH]/.test(n) ? `d'${n}` : `de ${n}`);
  let lineIdx = 0;

  function renderHost() {
    const p = here();
    screens.port.querySelector('[data-ref="portname"]').textContent = p.name;
    screens.port.querySelector('[data-ref="portsub"]').textContent =
      `${p.berths.toLocaleString('ca')} amarratges · calat ${p.draft} · eslora màx. ${p.maxLength}`;
    screens.port.setAttribute('aria-label', p.name);
    const s = game.state;
    const canRest = s.time.hour >= TUNING.day.restFromHour;
    const slot = screens.port.querySelector('[data-slot="host"]');
    // Quadern complet: cada port té un diàleg de reconeixement
    const final = s.logbook.complete && FINAL_LINES[p.id];
    const line = final && lineIdx % 2 === 0 ? FINAL_LINES[p.id] : p.character.lines[lineIdx % p.character.lines.length];
    slot.innerHTML = `
      <div class="host-card">
        <div class="portrait">${portraitSVG(p.character.look)}</div>
        <div class="host-text">
          <b>${p.character.role}</b>
          <p class="host-line ${final && lineIdx % 2 === 0 ? 'final' : ''}">«${line}»</p>
          <p class="host-id">${p.identity}</p>
        </div>
        <div class="host-side">
          <span class="clock-chip ${s.time.hour >= 18 ? 'dusk' : ''}">Dia ${s.time.day} · ${fmtHour(s.time.hour)}</span>
          <button class="btn btn-soft" data-act="talk">Parlar</button>
          <button class="btn" data-act="rest" ${canRest ? '' : 'disabled'} >${canRest ? 'Descansar fins demà' : `Descansar (des de les ${TUNING.day.restFromHour}:00)`}</button>
        </div>
      </div>`;
    slot.querySelector('[data-act="talk"]').onclick = () => { lineIdx += 1; renderHost(); };
    slot.querySelector('[data-act="rest"]').onclick = async () => {
      const ok = await modal.ask('Descansar al port fins demà a les 8:00? La llotja i els preus es renoven.', 'Descansar');
      if (!ok) return;
      const r = game.rest();
      if (r.ok) { toast(`Bon dia! Comença el dia ${game.state.time.day}.`, 'good'); onRest(); } else toast(r.reason, 'warn');
    };
  }

  // ---------- Llotja (segons el tipus de mercat del port) ----------
  const MARKET_TITLES = { cantada: 'Subhasta cantada', moll: 'Venda al moll', mercat: 'Mercat del peix', electronica: "Llotja d'Arenys" };
  let auction = null; // { kind, lots, idx, step, timer, earned, done }

  function stopAuction() {
    if (auction && auction.timer) clearInterval(auction.timer);
    auction = null;
  }

  /** Centre d'arqueologia subaquàtica del Port Balís: l'Arqueòleg documenta les peces soltes. */
  function archaeoCentre() {
    const s = game.state;
    const pieces = s.cargo.items.filter((i) => isArtifact(i.speciesId));
    const sum = pieces.reduce((a, i) => a + getSpecies(i.speciesId).price, 0);
    const total = Object.keys(PIECES).length;
    const lines = [
      s.logbook.complete ? 'Les teves peces ja són a l\'exposició. Hem documentat tres càpsules del temps sense treure-les del seu lloc.' : null,
      pieces.length ? 'Que bé! Les documentarem, les dessalarem a poc a poc i les exposarem.' : null,
      s.upgrades.sonar ? 'Navega a poc a poc entre Vilassar i Arenys i fes servir el sonar: el fons hi guarda àmfores romanes.' : 'Amb un sonar (aquí mateix, a la drassana) trobaries les restes que dormen entre Vilassar i Arenys.',
      'Els derelictes no es toquen: s\'escanegen on són. Només recollim les peces soltes que el corrent podria perdre.',
    ].filter(Boolean);
    return `<div class="monitor archaeo"><div class="host-card mini"><div class="portrait">${portraitSVG('arqueoleg')}</div>
      <div class="host-text"><b>Arqueòleg subaquàtic · Centre d'arqueologia</b><p class="host-line">«${lines[0]}»</p></div></div>
      <p class="empty" style="margin:6px 0 0">Exposició: ${s.archaeo.delivered.length} de ${total} peces · Inventari in situ: ${Object.keys(s.archaeo.scanned).length} de ${Object.keys(FEATURES).length} elements.</p>
      <div class="btn-row"><button class="btn btn-primary" data-act="deliverPieces" ${pieces.length ? '' : 'disabled'}>Lliurar peces · <span class="price">${COIN_SVG}${sum}</span></button></div></div>`;
  }

  function renderLlotja() {
    const slot = screens.port.querySelector('[data-slot="llotja"]');
    const p = here();
    const title = screens.port.querySelector('[data-pane="llotja"] .panel-title');
    title.textContent = p.market ? MARKET_TITLES[p.market.kind] : 'Club nàutic';
    if (auction) { renderAuction(slot); return; }
    if (!p.market) {
      slot.innerHTML = `${archaeoCentre()}
        <p><b>${p.name}</b> és un port esportiu: aquí no hi ha llotja de peix.</p>
        <p class="empty">Velers entrenant per a les regates i el club nàutic ple de vida. Per vendre, navega fins a Mataró (al sud) o fins a la Llotja d'Arenys (al nord, a partir de les 16:00).</p>`;
      const dp = slot.querySelector('[data-act="deliverPieces"]');
      if (dp) dp.onclick = () => {
        const r = game.deliverPieces();
        if (!r.ok) { toast(r.reason, 'warn'); return; }
        sfx('coin');
        toast(`L'Arqueòleg documenta ${r.count === 1 ? 'la peça' : `les ${r.count} peces`} per a l'exposició: +${r.earned} monedes`, 'good');
        if (r.clues.length) setTimeout(() => onClues(r.clues), 1600);
      };
      return;
    }
    const s = game.state;
    const st = marketStatus(p, s.time.hour);
    const items = s.cargo.items.filter((i) => isFish(i.speciesId));
    const pieces = s.cargo.items.filter((i) => isArtifact(i.speciesId));
    const samples = s.cargo.items.filter((i) => getSpecies(i.speciesId).kind === 'sample');
    // Mataró: centre de monitoratge de la posidònia (la Biòloga compra les mostres de busseig)
    let monitor = '';
    if (p.id === 'mataro') {
      const sum = samples.reduce((a, i) => a + getSpecies(i.speciesId).price, 0);
      monitor = `<div class="monitor"><b>Centre de monitoratge de la posidònia</b>
        <p class="empty" style="margin:4px 0 0">${samples.length ? `Portes ${samples.length} ${samples.length === 1 ? 'mostra' : 'mostres'} de busseig.` : 'Porta mostres del fons (petxines, sediment, egagròpiles, aigua, xarxes perdudes) i la Biòloga te les pagarà.'}</p>
        <div class="btn-row"><button class="btn btn-primary" data-act="deliver" ${samples.length ? '' : 'disabled'}>Lliurar mostres · <span class="price">${COIN_SVG}${sum}</span></button></div></div>`;
    } else if (samples.length) {
      monitor = `<p class="market-closed">Les ${samples.length} mostres de busseig no es venen aquí: les compra la Biòloga de Mataró.</p>`;
    }
    if (pieces.length) monitor += `<p class="market-closed">Les peces arqueològiques no es venen: porta-les a l'Arqueòleg del Port Balís.</p>`;
    const groups = {};
    for (const it of items) {
      groups[it.speciesId] = groups[it.speciesId] || { n: 0, sp: getSpecies(it.speciesId), price: game.quote(it.speciesId) };
      groups[it.speciesId].n += 1;
    }
    const total = Object.values(groups).reduce((a, g) => a + g.n * g.price, 0);
    const rows = Object.values(groups)
      .map((g) => `<li><span>${g.n} × <b>${g.sp.name}</b> <i>${g.sp.latin}</i></span><span class="price">~${COIN_SVG}${g.n * g.price}</span></li>`)
      .join('');
    const intro = {
      cantada: 'El cantador canta els lots de viva veu i el preu puja fins que algú diu «meu!».',
      moll: 'Les botigues del moll compren a qualsevol hora, però paguen una mica menys.',
      mercat: 'Preu just i estable al mercat del peix de Mataró.',
      electronica: `Subhasta a la baixa: el preu baixa a la pantalla fins que un comprador l'atura. De ${fmtHour(p.market.opensAt)} a ${fmtHour(p.market.closesAt)}.`,
    }[p.market.kind];
    let action;
    if (st.open) {
      action = `<button class="btn btn-primary" data-act="sellAll" ${items.length ? '' : 'disabled'}>${p.market.kind === 'cantada' || p.market.kind === 'electronica' ? 'Subhastar-ho tot' : 'Vendre-ho tot'}</button>`;
    } else if (st.opensAt !== undefined) {
      action = `<button class="btn btn-primary" data-act="wait">Esperar fins a les ${fmtHour(st.opensAt)}</button>`;
    } else {
      action = '<span class="empty">Torna demà (descansa al port).</span>';
    }
    slot.innerHTML = `${monitor}
      <p class="market-intro">${intro}</p>
      ${st.open ? '' : `<p class="market-closed">${st.reason}</p>`}
      ${items.length ? `<ul class="llotja-list">${rows}</ul>` : '<p class="empty">La bodega és buida. Surt a pescar i torna amb captures fresques.</p>'}
      <div class="llotja-total"><span>Estimat: <span class="price">${COIN_SVG}${total}</span></span>${action}</div>
      <p class="empty" style="margin-top:10px">Vendre moltes peces de la mateixa espècie el mateix dia en fa baixar el preu.</p>`;
    const sell = slot.querySelector('[data-act="sellAll"]');
    if (sell) sell.onclick = () => {
      // La venda es desa de cop (atòmica); l'animació només l'explica.
      const r = game.sellAll();
      if (!r.ok) { toast(r.reason, 'warn'); return; }
      sfx('coin');
      startAuction(p.market.kind, r.lots, r.earned);
    };
    const deliver = slot.querySelector('[data-act="deliver"]');
    if (deliver) deliver.onclick = () => {
      const r = game.deliverSamples();
      if (r.ok) {
        toast(`La Biòloga t'agraeix les ${r.count} mostres: +${r.earned} monedes`, 'good');
        sfx('coin');
        if (r.clue) setTimeout(() => {
          toast("Biòloga: «Després dels temporals, la mostra d'aigua surt tèrbola i la platja perd sorra. Abans, la praderia ho frenava.»", 'clue');
          onClues([r.clue]);
        }, 1400);
      } else toast(r.reason, 'warn');
    };
    const wait = slot.querySelector('[data-act="wait"]');
    if (wait) wait.onclick = () => {
      const r = game.waitUntil(st.opensAt);
      if (r.ok) toast(`Són les ${fmtHour(st.opensAt)}: obre la subhasta!`, 'good'); else toast(r.reason, 'warn');
    };
  }

  function startAuction(kind, lots, earned) {
    stopAuction();
    auction = { kind, lots, earned, idx: 0, step: 0, done: false, timer: null };
    const animated = kind === 'cantada' || kind === 'electronica';
    const STEPS = animated ? 7 : 1;
    auction.timer = setInterval(() => {
      if (!auction) return;
      auction.step += 1;
      if (auction.step > STEPS) { auction.step = 0; auction.idx += 1; }
      if (auction.idx >= auction.lots.length) finishAuction();
      else if (animated) {
        // Subhasta cantada: cops de fusta que pugen; electrònica: bips que baixen; cop de martell en adjudicar
        if (auction.step === 0) sfx('gavel');
        else sfx(kind === 'cantada' ? 'bidUp' : 'bidDown', auction.step);
      }
      renderLlotja();
    }, animated ? 150 : 220);
    renderLlotja();
  }
  function finishAuction() {
    if (!auction) return;
    if (auction.timer) clearInterval(auction.timer);
    auction.timer = null;
    auction.done = true;
    auction.idx = auction.lots.length;
    sfx('gavel');
    toast(`Venut! +${auction.earned} monedes`, 'good');
  }

  function renderAuction(slot) {
    const a = auction;
    const shown = a.lots.slice(0, a.idx);
    const cur = !a.done ? a.lots[a.idx] : null;
    let stage = '';
    if (cur) {
      const sp = getSpecies(cur.speciesId);
      const k = a.step / 7;
      if (a.kind === 'cantada') {
        const v = Math.round(cur.price * (0.55 + 0.45 * Math.min(1, k)));
        const call = k >= 1 ? 'Venut! «Meu!»' : ['Qui en dona…?', 'Tinc', 'Qui dona més?', 'Pujo a'][a.step % 4];
        stage = `<div class="auction-stage cantada"><div class="lot">${sp.name}</div><div class="call">${call} <b>${v}</b></div></div>`;
      } else if (a.kind === 'electronica') {
        const v = Math.round(cur.price * (1.6 - 0.6 * Math.min(1, k)));
        stage = `<div class="auction-stage electronica"><div class="lot">${sp.name}</div><div class="led">${String(v).padStart(3, '0')}</div><div class="led-sub">${k >= 1 ? 'VENUT' : 'PREU ▼'}</div></div>`;
      } else {
        stage = `<div class="auction-stage simple"><div class="lot">${sp.name}</div></div>`;
      }
    }
    const list = shown.map((l) => `<li><span>${getSpecies(l.speciesId).name}</span><span class="price">${COIN_SVG}${l.price}</span></li>`).join('');
    // L'estructura es crea un sol cop: així el botó «Saltar» no es refà a cada pas i no perd els tocs.
    let box = slot.querySelector('.auction');
    if (!box) {
      slot.innerHTML = `<div class="auction"><div data-ref="stage"></div><ul class="llotja-list receipt"></ul><div data-ref="foot"></div></div>`;
      box = slot.querySelector('.auction');
    }
    box.querySelector('[data-ref="stage"]').innerHTML = stage;
    const ul = box.querySelector('ul');
    if (ul.children.length !== shown.length) ul.innerHTML = list;
    const foot = box.querySelector('[data-ref="foot"]');
    const footKind = a.done ? 'done' : 'run';
    if (foot.dataset.kind !== footKind) {
      foot.dataset.kind = footKind;
      foot.innerHTML = a.done
        ? `<div class="llotja-total"><span>Total cobrat: <span class="price">${COIN_SVG}${a.earned}</span></span><button class="btn btn-primary" data-act="auctionDone">Fet</button></div>`
        : '<div class="btn-row end"><button class="btn btn-soft" data-act="skip">Saltar</button></div>';
      const skip = foot.querySelector('[data-act="skip"]');
      if (skip) skip.onclick = () => { finishAuction(); renderLlotja(); };
      const done = foot.querySelector('[data-act="auctionDone"]');
      if (done) done.onclick = () => { stopAuction(); renderLlotja(); };
    }
  }

  // ---------- Drassana (millores segons el port) ----------
  function lockedCard(icon, title, text) {
    return `<div class="shop-item locked"><div class="thumb">${icon}</div><div><h4>${title}</h4><p>${text}</p></div></div>`;
  }
  function buyCard(icon, title, text, act, cost) {
    const short = cost - game.state.coins;
    return `<div class="shop-item"><div class="thumb">${icon}</div><div>
      <h4>${title}</h4><p>${text}</p>
      <div class="btn-row"><button class="btn btn-primary" data-act="${act}" ${short > 0 ? 'disabled' : ''}>Comprar · <span class="price">${COIN_SVG}${cost}</span></button>
      ${short > 0 ? `<span class="empty">Et falten ${short} monedes</span>` : ''}</div></div></div>`;
  }

  function renderDrassana() {
    const slot = screens.port.querySelector('[data-slot="drassana"]');
    const p = here();
    const s = game.state;
    const cur = TUNING.cargo.levels[s.cargoLevel];
    const next = TUNING.cargo.levels[s.cargoLevel + 1];
    let html = '';
    if (!next) {
      html += lockedCard(ICONS.hold, 'Bodega al màxim', `${cur.label} ${cur.cols}×${cur.rows}. Ja no hi cap cap ampliació més en aquesta barca.`).replace(' locked', '');
    } else if (next.port !== p.id) {
      html += lockedCard(ICONS.hold, `Bodega ${next.cols}×${next.rows}`, `Aquesta ampliació es fa a la drassana ${deName(getPort(next.port).short)}.`);
    } else {
      html += buyCard(ICONS.hold, 'Ampliar la bodega', `${cur.label} ${cur.cols}×${cur.rows} → <b>${next.label} ${next.cols}×${next.rows}</b>. Les captures es queden on són.`, 'buyHold', next.cost);
    }
    // Millores de la barca i de l'equip de busseig: cada una a la seva drassana
    const GEAR_ICONS = { motor: ICONS.motor, kit: ICONS.scanner, aletes: ICONS.fins, neopre: ICONS.suit, ampolla: ICONS.tank, sonar: ICONS.sonar };
    for (const [id, src] of Object.entries(GEAR_ART)) GEAR_ICONS[id] = img(src, 'gear-img');
    for (const [id, up] of Object.entries(TUNING.upgrades)) {
      if (s.upgrades[id]) {
        html += `<div class="shop-item owned"><div class="thumb">${GEAR_ICONS[id]}</div><div><h4>${up.name} ✓</h4><p>Ja el tens.</p></div></div>`;
      } else if (up.port !== p.id) {
        html += lockedCard(GEAR_ICONS[id], up.name, `Disponible a la drassana ${deName(getPort(up.port).short)}.`);
      } else if (up.requires && !s.upgrades[up.requires]) {
        html += lockedCard(GEAR_ICONS[id], up.name, `${up.text} Primer cal: ${TUNING.upgrades[up.requires].name} (${getPort(TUNING.upgrades[up.requires].port).name}).`);
      } else {
        html += buyCard(GEAR_ICONS[id], up.name, up.text, 'buy', up.cost).replace('data-act="buy"', `data-act="buy" data-buy="${id}"`);
      }
    }
    slot.innerHTML = `<p class="market-intro">Drassana ${deName(p.short)}.</p>${html}`;
    const b = slot.querySelector('[data-act="buyHold"]');
    if (b) b.onclick = async () => {
      const ok = await modal.ask(`Ampliar la bodega a ${next.cols}×${next.rows} per ${next.cost} monedes?`, 'Millorar');
      if (!ok) return;
      const r = game.buyCargoUpgrade();
      if (r.ok) { toast(`Bodega ampliada: ${r.level.cols}×${r.level.rows}!`, 'good'); sfx('coin'); } else toast(r.reason, 'warn');
    };
    for (const btn of slot.querySelectorAll('[data-buy]')) {
      const id = btn.dataset.buy;
      const up = TUNING.upgrades[id];
      btn.onclick = async () => {
        const ok = await modal.ask(`Comprar ${up.name.toLowerCase()} per ${up.cost} monedes?`, 'Comprar');
        if (!ok) return;
        const r = game.buyUpgrade(id);
        if (!r.ok) { toast(r.reason, 'warn'); return; }
        sfx('upgrade');
        const msg = {
          motor: 'Motor nou! Navegaràs més ràpid i en silenci.',
          kit: "Equip de busseig a punt! Busca una boia de busseig i prem Bussejar.",
          aletes: 'Aletes noves: nedaràs molt més àgil.',
          neopre: 'Neoprè nou: ja pots baixar als fons de roca.',
          ampolla: "Ampolla avançada: immersions de més d'un minut i mig!",
          sonar: 'Sonar instal·lat! Navega entre Vilassar i Arenys i prem N (o «Sonar») per escoltar el fons.',
        }[id];
        toast(msg, 'good');
      };
    }
  }

  // ---------- Enciclopèdia marina ----------
  function renderEncyclopedia() {
    const enc = game.state.encyclopedia;
    const known = MARINE.filter((m) => enc[m.id]).length;
    const ZONES = DIVE_ZONES.filter((z) => !z.hidden);
    let html = `<div class="enc-head"><span class="enc-progress">${known} de ${MARINE.length} espècies catalogades</span>
      <span class="empty">Escaneja-les sota l'aigua: sense pescar-les ni fer-los mal.</span></div>`;
    for (const h of Object.values(HABITATS)) {
      const list = MARINE.filter((m) => m.habitat === h.id);
      const zone = ZONES.find((z) => z.habitat === h.id);
      html += `<section class="enc-habitat"><h3>${h.name}</h3>${zone ? `<p class="empty" style="margin-top:-4px">Immersió: ${zone.name}</p>` : ''}<div class="enc-grid">`;
      for (const m of list) {
        const e = enc[m.id];
        html += e
          ? `<div class="enc-card"><div class="art">${MARINE_ART[m.id] ? img(MARINE_ART[m.id]) : marineSVG(m)}</div><div><b>${m.name}</b><i>${m.latin}</i><p>${m.fact}</p><span class="count">Escanejat ${e.n} ${e.n === 1 ? 'cop' : 'cops'}</span></div></div>`
          : `<div class="enc-card unknown"><div class="art">${MARINE_ART[m.id] ? img(MARINE_ART[m.id], 'unknown') : marineSVG(m, true)}</div><div><b>???</b><i>${HABITATS[m.habitat].short} · ${m.depth[0]}–${m.depth[1]} m</i><p>Encara no l'has escanejat.</p></div></div>`;
      }
      html += '</div></section>';
    }
    // Arqueologia subaquàtica (Fase 4): inventari in situ dels jaciments
    const sc = game.state.archaeo.scanned;
    html += `<section class="enc-habitat"><h3>Arqueologia subaquàtica</h3><p class="empty" style="margin-top:-4px">Càpsules del temps entre Vilassar de Mar i Calella. S'escanegen sense tocar-les.</p><div class="enc-grid">`;
    for (const site of SITES) {
      const known = game.state.archaeo.revealed.includes(site.id);
      for (const fid of site.features) {
        const f = FEATURES[fid];
        html += sc[fid]
          ? `<div class="enc-card arq"><div class="art">${ARCHAEO_ART[f.model] ? img(ARCHAEO_ART[f.model]) : archaeoSVG(f.kind)}</div><div><b>${f.name}</b><i>${site.name} · ${site.era}</i><p>${f.text}</p></div></div>`
          : `<div class="enc-card unknown arq"><div class="art">${ARCHAEO_ART[f.model] ? img(ARCHAEO_ART[f.model], 'unknown') : archaeoSVG(f.kind, true)}</div><div><b>???</b><i>${known ? site.name : 'Jaciment per descobrir'}</i><p>Encara no l'has inventariat.</p></div></div>`;
      }
    }
    html += '</div></section>';
    screens.encyclopedia.querySelector('[data-slot="enc"]').innerHTML = html;
  }

  // ---------- Carta nàutica ----------
  function renderChart() {
    const el = screens.chart;
    el.querySelector('[data-slot="chart"]').innerHTML = chartSVG(game.state, getBoat());
    el.querySelector('[data-slot="legend"]').innerHTML = chartLegend(game.state);
    // A la pantalla estreta, centrem la vista a la barca
    const wrap = el.querySelector('.chart-wrap');
    const b = getBoat();
    if (wrap && b) requestAnimationFrame(() => {
      const svg = wrap.querySelector('svg');
      const r = svg.getBoundingClientRect();
      const y = ((b.z + 2110) / 2310) * r.height;
      wrap.scrollTop = Math.max(0, y - wrap.clientHeight / 2);
    });
  }

  function renderPort() {
    renderHost();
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
      renderHost();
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
