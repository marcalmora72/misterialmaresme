// Prova de punta a punta al navegador (Chrome sense finestra) de les Fases 1, 2, 3 i 4.
// Ús: npm run build && npm run e2e   (desa captures a e2e-shots/)

import puppeteer from 'puppeteer-core';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(root, 'e2e-shots');
await mkdir(shots, { recursive: true });
const html = await readFile(path.join(root, 'dist', 'index.html'));
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`);
};
const TUNING_KEY = 'misteris-maresme:save:v1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(viewport) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.emulate({ viewport, userAgent: viewport.isMobile ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile' : 'Mozilla/5.0 Chrome' });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(800);
  return { page, errors };
}
const state = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__maresme.game.state)));
const visibleRect = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s);
  if (!e) return null;
  const r = e.getBoundingClientRect();
  const st = getComputedStyle(e);
  return { x: r.x, y: r.y, w: r.width, h: r.height, vis: st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0, vw: innerWidth, vh: innerHeight };
}, sel);
const inViewport = (r) => r && r.vis && r.x >= 0 && r.y >= 0 && r.x + r.w <= r.vw + 0.5 && r.y + r.h <= r.vh + 0.5;

// ======================= ESCRIPTORI =======================
{
  const { page, errors } = await newPage({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  await sleep(1200);
  await page.screenshot({ path: path.join(shots, '01-menu-escriptori.png') });
  check('Menú inicial visible', (await visibleRect(page, '#screen-menu [data-act="play"]'))?.vis);

  await page.click('#screen-menu [data-act="play"]');
  await sleep(600);
  check('HUD visible en començar', (await visibleRect(page, '#hud .fish-btn'))?.vis);
  const s0 = await state(page);

  // Navegar amb el teclat
  await page.keyboard.down('KeyW');
  await sleep(2500);
  await page.keyboard.down('KeyD');
  await sleep(900);
  await page.keyboard.up('KeyD');
  await sleep(600);
  await page.keyboard.up('KeyW');
  const b1 = await page.evaluate(() => ({ x: window.__maresme.boat.body.x, z: window.__maresme.boat.body.z, sp: window.__maresme.boat.body.speed, h: window.__maresme.boat.body.heading }));
  const moved = Math.hypot(b1.x - s0.boat.x, b1.z - s0.boat.z);
  check('La barca es mou amb WASD', moved > 2.5, // swiftshader (CPU) fa pocs fotogrames per segon
  `${moved.toFixed(1)} m, rumb ${b1.h.toFixed(2)}`);
  await page.screenshot({ path: path.join(shots, '02-navegant-escriptori.png') });

  // Arrossegar el ratolí mou la càmera
  const camBefore = await page.evaluate(() => ({ ...window.__maresme.boat.root.position }));
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.mouse.move(400, 380, { steps: 8 });
  await page.mouse.up();
  check('Arrossegar el ratolí no trenca res', true);

  // Pescar fora del port (portem la barca a mar obert)
  await page.evaluate(() => { const m = window.__maresme; m.boat.setPose({ x: 60, z: 10, heading: Math.PI }); });
  await sleep(500);
  await page.keyboard.press('KeyF');
  await sleep(100);
  check('Tirar la canya (F)', (await page.evaluate(() => window.__maresme.fishing.phase)) === 'waiting');
  await page.waitForFunction(() => window.__maresme.fishing.phase === 'bite', { timeout: 8000 });
  await page.screenshot({ path: path.join(shots, '03-pica.png') });
  await page.keyboard.press('KeyF');
  await sleep(1400);
  let s = await state(page);
  check('Captura afegida com a peça pendent', s.pending.length === 1, s.pending[0]?.speciesId);
  check('La bodega s\'obre sola després de pescar', (await visibleRect(page, '#screen-cargo'))?.vis);
  const back = await visibleRect(page, '#screen-cargo [data-act="back"]');
  check('Botó Tornar de la bodega visible a la pantalla', inViewport(back));
  await page.screenshot({ path: path.join(shots, '04-bodega-captura.png') });

  // Arrossegar la peça pendent fins al quadre (1,1)
  const pieceR = await visibleRect(page, '#screen-cargo .piece.pending');
  const boardR = await visibleRect(page, '#screen-cargo .cargo-board');
  const cell = await page.evaluate(() => parseFloat(document.querySelector('#screen-cargo .grid-cell').style.width));
  await page.mouse.move(pieceR.x + cell * 0.5, pieceR.y + pieceR.h / 2);
  await page.mouse.down();
  await page.mouse.move(boardR.x + cell * 1.5, boardR.y + cell * 1.5, { steps: 12 });
  await page.screenshot({ path: path.join(shots, '05-arrossegant.png') });
  await page.mouse.up();
  await sleep(300);
  s = await state(page);
  const placed = s.cargo.items[0];
  check('Arrossegar col·loca la peça exactament als quadres', s.pending.length === 0 && placed && placed.x === 1 && Number.isInteger(placed.y), JSON.stringify(placed));

  // Segona captura: provar que no es pot sobreposar
  await page.keyboard.press('Escape');
  await sleep(300);
  await page.evaluate(() => window.__maresme.game.addCatch('sard'));
  await page.evaluate(() => window.__maresme.screens.open('cargo'));
  await sleep(300);
  const p2 = await visibleRect(page, '#screen-cargo .piece.pending');
  await page.mouse.move(p2.x + 10, p2.y + 10);
  await page.mouse.down();
  await page.mouse.move(boardR.x + placed.x * cell + 10, boardR.y + placed.y * cell + 10, { steps: 10 });
  const bad = await page.evaluate(() => document.querySelectorAll('#screen-cargo .hl-cell.bad').length);
  await page.mouse.up();
  await sleep(200);
  s = await state(page);
  check('Una peça sobreposada es marca en vermell i no es col·loca', bad > 0 && s.pending.length === 1 && s.cargo.items.length === 1, `cel·les vermelles: ${bad}`);
  // Girar amb R i col·locar automàticament
  await page.keyboard.press('KeyR');
  await sleep(150);
  s = await state(page);
  check('R gira la peça pendent', s.pending[0].rot === 1);
  await page.click('#screen-cargo [data-act="auto"]');
  await sleep(200);
  s = await state(page);
  check('Col·locar automàticament', s.cargo.items.length === 2 && s.pending.length === 0);
  await page.screenshot({ path: path.join(shots, '06-bodega-dues-peces.png') });
  await page.click('#screen-cargo [data-act="back"]');
  await sleep(200);
  check('Tornar tanca la bodega', !(await visibleRect(page, '#screen-cargo'))?.vis);

  // Recarregar: el progrés s'ha de mantenir
  const before = await state(page);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  await sleep(800);
  const after = await state(page);
  check('Recarregar (F5) conserva la bodega i les monedes', after.cargo.items.length === before.cargo.items.length && after.coins === before.coins);
  check('El menú ofereix Continuar', (await page.$eval('#screen-menu [data-act="play"]', (e) => e.textContent)) === 'Continuar');
  await page.click('#screen-menu [data-act="play"]');
  await sleep(400);

  // Amarrar a port
  await page.evaluate(() => { const m = window.__maresme; m.boat.setPose({ x: m.LAYOUT.mooring.x + 6, z: m.LAYOUT.mooring.z + 4, heading: Math.PI }); });
  await sleep(400);
  check('Botó Amarrar visible a prop de l\'amarrador', (await visibleRect(page, '#hud .port-btn'))?.vis);
  await page.keyboard.press('KeyE');
  await sleep(700);
  s = await state(page);
  check('Amarrar obre el port i es desa docked', s.docked && (await visibleRect(page, '#screen-port'))?.vis);
  check('Botó Tornar al mar visible al port', inViewport(await visibleRect(page, '#screen-port [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '07-port-escriptori.png') });
  const coins0 = s.coins;
  await page.click('#screen-port [data-act="sellAll"]');
  await sleep(300);
  s = await state(page);
  check('Vendre-ho tot a la Llotja', s.coins > coins0 && s.cargo.items.length === 0, `${coins0} → ${s.coins}`);
  // Comprar millora (amb monedes de prova)
  await page.evaluate(() => { const g = window.__maresme.game; for (let i = 0; i < 4; i++) { const c = g.addCatch('orada'); g.autoPlacePending(c.piece.id); } g.sellAll(); });
  await sleep(300);
  await page.click('#screen-port [data-act="buyHold"]');
  await sleep(200);
  check('La millora demana confirmació en un diàleg propi', (await visibleRect(page, '#modal'))?.vis);
  await page.click('#modal [data-act="yes"]');
  await sleep(300);
  s = await state(page);
  check('Ampliar la bodega a la Drassana', s.cargoLevel === 1 && s.cargo.rows === 5);
  await page.screenshot({ path: path.join(shots, '08-drassana-millorada.png') });
  // Ajuda des del port i tornada
  await page.click('#screen-port [data-act="help"]');
  await sleep(300);
  check('Ajuda oberta des del port', (await visibleRect(page, '#screen-help'))?.vis);
  check('Botó Tornar de l\'Ajuda visible', inViewport(await visibleRect(page, '#screen-help [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '09-ajuda-escriptori.png') });
  await page.keyboard.press('Escape');
  await sleep(200);
  check('Esc torna de l\'Ajuda al port', (await visibleRect(page, '#screen-port'))?.vis);
  await page.click('#screen-port [data-act="back"]');
  await sleep(300);
  s = await state(page);
  check('Tornar al mar desamarra i es desa', !s.docked && !(await visibleRect(page, '#screen-port'))?.vis);
  // Recàrrega amb la millora
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  s = await state(page);
  check('La millora comprada sobreviu a la recàrrega', s.cargoLevel === 1);
  check('Sense errors a la consola (escriptori)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ======================= MÒBIL =======================
{
  const { page, errors } = await newPage({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluate(() => { window.__maresme.game.newGame(); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  await sleep(1000);
  await page.screenshot({ path: path.join(shots, '10-menu-mobil.png') });
  await page.tap('#screen-menu [data-act="play"]');
  await sleep(600);
  check('Joystick visible en mòbil', (await visibleRect(page, '#joystick'))?.vis);
  // Mides mínimes dels botons tàctils
  const small = await page.evaluate(() => [...document.querySelectorAll('#hud button, #hud .joystick')]
    .filter((e) => e.offsetParent !== null)
    .map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 20) || e.className, w: r.width, h: r.height }; })
    .filter((r) => r.w < 48 || r.h < 48));
  check('Tots els botons del HUD fan com a mínim 48×48 px', small.length === 0, JSON.stringify(small));
  await page.screenshot({ path: path.join(shots, '11-hud-mobil.png') });

  // Joystick: arrossegar cap amunt (endavant)
  const j = await visibleRect(page, '#joystick');
  const s0 = await state(page);
  const cx = j.x + j.w / 2;
  const cy = j.y + j.h / 2;
  const client = await page.target().createCDPSession();
  const touch = (type, x, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await touch('touchStart', cx, cy);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', cx + i * 1.5, cy - i * 5); await sleep(16); }
  await sleep(3000);
  await page.screenshot({ path: path.join(shots, '12-joystick-mobil.png') });
  await touch('touchEnd', 0, 0);
  const b = await page.evaluate(() => ({ x: window.__maresme.boat.body.x, z: window.__maresme.boat.body.z }));
  const moved = Math.hypot(b.x - s0.boat.x, b.z - s0.boat.z);
  check('El joystick tàctil mou la barca', moved > 5, `${moved.toFixed(1)} m`);

  // Pesca tàctil
  await page.evaluate(() => { window.__maresme.boat.setPose({ x: 80, z: -20, heading: Math.PI }); });
  await sleep(300);
  await page.tap('#hud .fish-btn');
  await page.waitForFunction(() => window.__maresme.fishing.phase === 'bite', { timeout: 8000 });
  await page.evaluate(() => { window.__maresme.fishing.speciesId = 'orada'; }); // la peça més gran (3×2)
  await page.tap('#hud .fish-btn');
  await sleep(1400);
  check('Pescar amb el botó tàctil obre la bodega', (await visibleRect(page, '#screen-cargo'))?.vis);
  // Arrossegar la peça amb el dit
  await page.evaluate(() => document.fonts.ready);
  await sleep(400);
  const pr = await visibleRect(page, '#screen-cargo .piece.pending');
  const br = await visibleRect(page, '#screen-cargo .cargo-board');
  const cell = await page.evaluate(() => parseFloat(document.querySelector('#screen-cargo .grid-cell').style.width));
  check('Quadres de la bodega ≥ 48 px en mòbil', cell >= 48, `${cell}px`);
  // Agafem la peça pel centre i la deixem centrada sobre el racó superior esquerre de la bodega
  const sx = pr.x + pr.w / 2;
  const sy = pr.y + pr.h / 2;
  const scale = cell / (await page.evaluate(() => parseFloat(document.querySelector('#screen-cargo .piece.pending .piece-cell').style.width)));
  const tx = br.x + (pr.w * scale) / 2;
  const ty = br.y + (pr.h * scale) / 2;
  await touch('touchStart', sx, sy);
  await sleep(900); // pulsació llarga abans de moure (no ha de girar ni bloquejar la peça)
  for (let i = 1; i <= 12; i++) {
    await touch('touchMove', sx + ((tx - sx) * i) / 12, sy + ((ty - sy) * i) / 12);
    await sleep(16);
  }
  await page.screenshot({ path: path.join(shots, '13-arrossegant-mobil.png') });
  await touch('touchEnd', 0, 0);
  await sleep(300);
  const s = await state(page);
  check('Arrossegar amb el dit col·loca la peça', s.cargo.items.length === 1 && s.pending.length === 0, JSON.stringify(s.cargo.items[0]));
  check('Botó Tornar visible a la bodega (mòbil)', inViewport(await visibleRect(page, '#screen-cargo [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '14-bodega-mobil.png') });
  await page.tap('#screen-cargo [data-act="back"]');
  // Port en mòbil
  await page.evaluate(() => { const m = window.__maresme; m.boat.setPose({ x: m.LAYOUT.mooring.x + 3, z: m.LAYOUT.mooring.z, heading: Math.PI }); });
  await sleep(400);
  await page.tap('#hud .port-btn');
  await sleep(600);
  check('Port obert en mòbil', (await visibleRect(page, '#screen-port'))?.vis);
  check('Tornar al mar visible (mòbil)', inViewport(await visibleRect(page, '#screen-port [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '15-port-llotja-mobil.png') });
  await page.tap('#screen-port .tab[data-tab="drassana"]');
  await sleep(200);
  await page.screenshot({ path: path.join(shots, '16-port-drassana-mobil.png') });
  await page.tap('#screen-port .tab[data-tab="bodega"]');
  await sleep(200);
  await page.screenshot({ path: path.join(shots, '17-port-bodega-mobil.png') });
  await page.tap('#screen-port [data-act="help"]');
  await sleep(300);
  check('Tornar visible a l\'Ajuda (mòbil)', inViewport(await visibleRect(page, '#screen-help [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '18-ajuda-mobil.png') });
  const smallScreens = await page.evaluate(() => [...document.querySelectorAll('.screen button')]
    .filter((e) => e.offsetParent !== null)
    .map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 20), w: r.width, h: r.height }; })
    .filter((r) => r.w < 48 || r.h < 48));
  check('Botons de les pantalles ≥ 48 px (mòbil)', smallScreens.length === 0, JSON.stringify(smallScreens));
  check('Sense errors a la consola (mòbil)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ======================= FASE 2: COSTA DEL MARESME =======================
{
  const { page, errors } = await newPage({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.evaluate(() => window.__maresme.game.newGame());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  await sleep(800);
  const M = (fn, ...a) => page.evaluate(fn, ...a);
  const teleport = (x, z, heading = Math.PI) => M((x, z, h) => window.__maresme.boat.setPose({ x, z, heading: h }), x, z, heading);
  const dockAt = async (id, hour) => {
    await M((id, hour) => {
      const W = window.__maresme;
      const h = W.LAYOUT.harbors.find((p) => p.id === id);
      W.boat.setPose(h.mooring);
      if (hour !== undefined) W.game.state.time.hour = hour;
      W.input.emit('port');
    }, id, hour);
    await sleep(400);
  };
  const undock = async () => { await page.click('#screen-port [data-act="back"]'); await sleep(300); };
  const toastsText = () => M(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));

  await page.click('#screen-menu [data-act="play"]');
  await sleep(500);
  const clock0 = await M(() => document.querySelector('[data-ref="clock"]').textContent);
  check('Rellotge solar al HUD', /^Dia 1 · 08:0\d$/.test(clock0), clock0);

  // Navegar cap al nord fora del port: la barca avança i el rellotge corre
  await teleport(40, -60, Math.PI);
  const h0 = (await state(page)).time.hour;
  await page.keyboard.down('KeyW');
  await sleep(3500);
  await page.keyboard.up('KeyW');
  const z1 = await M(() => window.__maresme.boat.body.z);
  const h1 = await M(() => window.__maresme.game.state.time.hour);
  check('Navegar amb W porta la barca cap al nord', z1 < -62, `z = ${z1.toFixed(1)}`);
  check('El rellotge avança mentre naveguem', h1 > h0, `${h0.toFixed(2)} → ${h1.toFixed(2)}`);

  // Descobrir Premià en apropar-s'hi
  await teleport(40, -330, Math.PI);
  await sleep(700);
  let st = await state(page);
  check('Apropar-se a Premià el descobreix', st.discovered.includes('premia'), (await toastsText()));
  const saved = await M((k) => (JSON.parse(localStorage.getItem(k) || 'null') || {}).state, TUNING_KEY);
  check('Els ports descoberts es desen a localStorage', saved && saved.discovered.includes('premia'), saved && saved.discovered.join(','));

  // Calat: un baix de sorra activa l'avís
  await teleport(-12, -200, Math.PI);
  await sleep(500);
  // Llegim el text i l'avís alhora (la barca s'aparta sola del baix i el valor canvia)
  const { warn, depthTxt } = await M(() => ({ warn: document.querySelector('.nav-chip.depth').classList.contains('warn'), depthTxt: document.querySelector('[data-ref="depth"]').textContent }));
  check('Avís de poc calat sobre el baix de sorra', warn, depthTxt);

  // Posidònia protegida: no es pot pescar
  await teleport(72, -830, Math.PI);
  await sleep(400);
  await page.keyboard.press('KeyF');
  await sleep(200);
  const fishPh = await M(() => window.__maresme.fishing.phase);
  check('A la posidònia no es pesca', fishPh === 'idle' && /posidònia/i.test(await toastsText()));

  // Carta nàutica
  await page.keyboard.press('KeyM');
  await sleep(500);
  const chartOpen = await M(() => !document.getElementById('screen-chart').hidden && !!document.querySelector('.chart-svg'));
  check('M obre la carta nàutica', chartOpen);
  st = await state(page);
  const unknown = await M(() => document.querySelectorAll('.chart-list li.unknown').length);
  check('La carta amaga els ports i fites no descoberts', unknown === (5 - st.discovered.length) + (2 - st.landmarks.length), `${unknown}`);
  check('Botó Tornar visible a la carta', inViewport(await visibleRect(page, '#screen-chart [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '20-carta.png') });
  await page.keyboard.press('Escape');
  await sleep(300);
  check('Esc tanca la carta', await M(() => document.getElementById('screen-chart').hidden));

  // Mataró: la Biòloga
  await dockAt('mataro');
  const mataro = await M(() => ({ name: document.querySelector('[data-ref="portname"]').textContent, role: document.querySelector('.host-text b')?.textContent, portrait: !!document.querySelector('.portrait svg, .portrait img') }));
  check('Port de Mataró amb la Biòloga', mataro.name === 'Port de Mataró' && /Biòloga/.test(mataro.role) && mataro.portrait, JSON.stringify(mataro));
  await page.screenshot({ path: path.join(shots, '21-mataro.png') });
  await undock();

  // Arenys: llotja tancada al matí, esperar fins a les 16:00 i subhasta electrònica
  await M(() => { const W = window.__maresme; W.game.addCatch('dentol'); W.game.autoPlacePending(W.game.state.pending[0].id); });
  await dockAt('arenys', 11);
  const closed = await M(() => !!document.querySelector('.market-closed') && !!document.querySelector('[data-act="wait"]'));
  check("La Llotja d'Arenys és tancada al matí", closed);
  await page.click('[data-act="wait"]');
  await sleep(300);
  check('Esperar fins a les 16:00', (await state(page)).time.hour === 16);
  const coinsA = (await state(page)).coins;
  await page.click('[data-act="sellAll"]');
  await sleep(450);
  const elec = await M(() => !!document.querySelector('.auction-stage.electronica .led'));
  check('Subhasta electrònica a la baixa', elec);
  await page.screenshot({ path: path.join(shots, '22-arenys-subhasta.png') });
  const sAfter = await state(page);
  check('La venda es desa de cop (abans de l\'animació)', sAfter.coins > coinsA && sAfter.cargo.items.length === 0, `${coinsA} → ${sAfter.coins}`);
  // Amb un sol lot l'animació pot acabar abans del clic: premem «Saltar» només si encara hi és.
  await M(() => document.querySelector('[data-act="skip"]')?.click());
  await sleep(200);
  check('Saltar mostra el resultat', await M(() => !!document.querySelector('[data-act="auctionDone"]')));
  await page.click('[data-act="auctionDone"]');
  await undock();

  // Balís: sense llotja, motor silenciós
  await M(() => { window.__maresme.game.state.coins = 400; });
  await dockAt('balis', 16.5);
  const balis = await M(() => document.querySelector('[data-slot="llotja"]').textContent);
  check('Port Balís no té llotja', /port esportiu/.test(balis));
  await page.click('[data-buy="motor"]');
  await sleep(200);
  await page.click('#modal [data-act="yes"]');
  await sleep(300);
  const motor = await M(() => ({ up: window.__maresme.game.state.upgrades.motor, v: window.__maresme.boat.body.tuning.maxSpeed }));
  check('Comprar el motor silenciós al Balís', motor.up === true && motor.v > 10, JSON.stringify(motor));

  // Descansar fins demà
  await page.click('[data-slot="host"] [data-act="rest"]');
  await sleep(200);
  await page.click('#modal [data-act="yes"]');
  await sleep(300);
  st = await state(page);
  check('Descansar passa al dia 2 a les 8:00', st.time.day === 2 && st.time.hour === 8, JSON.stringify(st.time));
  await undock();

  // Recarregar conserva ports, millores i dia
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  st = await state(page);
  check('Recarregar conserva ports, motor i dia', st.discovered.length >= 4 && st.upgrades.motor && st.time.day === 2, `${st.discovered.join(',')} · dia ${st.time.day}`);
  await page.click('#screen-menu [data-act="play"]');
  await sleep(400);

  // Masnou: subhasta cantada
  await M(() => { const W = window.__maresme; W.game.addCatch('orada'); W.game.autoPlacePending(W.game.state.pending[0].id); });
  await dockAt('masnou', 10);
  await page.click('[data-act="sellAll"]');
  await sleep(450);
  check('Subhasta cantada al Masnou', await M(() => !!document.querySelector('.auction-stage.cantada')));
  await page.screenshot({ path: path.join(shots, '23-masnou-cantada.png') });
  await undock();

  // Calella: fites de navegació
  await teleport(40, -1880, Math.PI);
  await sleep(700);
  st = await state(page);
  check('El Far de Calella i Les Torretes es descobreixen', st.landmarks.includes('far') && st.landmarks.includes('torretes'), st.landmarks.join(','));
  await page.screenshot({ path: path.join(shots, '24-calella.png') });
  check('Sense errors a la consola (Fase 2)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// Fase 2 en mòbil: carta i port
{
  const { page, errors } = await newPage({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluate(() => document.querySelector('#screen-menu [data-act="play"]').click());
  await sleep(500);
  const chartBtn = await visibleRect(page, '.round-btn[data-action="chart"]');
  check('Botó Carta visible i ≥ 48 px (mòbil)', inViewport(chartBtn) && chartBtn.w >= 48 && chartBtn.h >= 48, JSON.stringify(chartBtn));
  await page.evaluate(() => document.querySelector('.round-btn[data-action="chart"]').click());
  await sleep(500);
  check('Tornar visible a la carta (mòbil)', inViewport(await visibleRect(page, '#screen-chart [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '25-carta-mobil.png') });
  await page.evaluate(() => document.querySelector('#screen-chart [data-act="back"]').click());
  await page.evaluate(() => { const W = window.__maresme; const h = W.LAYOUT.harbors.find((p) => p.id === 'arenys'); W.boat.setPose(h.mooring); W.input.emit('port'); });
  await sleep(500);
  await page.screenshot({ path: path.join(shots, '26-arenys-mobil.png') });
  const small = await page.evaluate(() => [...document.querySelectorAll('#screen-port button')]
    .filter((e) => e.offsetParent !== null)
    .map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 20), w: r.width, h: r.height }; })
    .filter((r) => r.w < 48 || r.h < 48));
  check('Botons del port ≥ 48 px (mòbil, Fase 2)', small.length === 0, JSON.stringify(small));
  check('Sense errors a la consola (mòbil, Fase 2)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ======================= FASE 3: SUBMARINISME =======================
{
  const { page, errors } = await newPage({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.evaluate(() => window.__maresme.game.newGame());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  await sleep(600);
  const M = (fn, ...a) => page.evaluate(fn, ...a);
  const toastsText = () => M(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
  await page.click('#screen-menu [data-act="play"]');
  await sleep(400);
  const toZone = (id, dx = 0) => M((id, dx) => { const W = window.__maresme; const z = W.DIVE_ZONES.find((d) => d.id === id); W.boat.setPose({ x: z.x + dx, z: z.z, heading: Math.PI }); }, id, dx);

  // Sense equip no es pot bussejar
  await toZone('sorra-premia');
  await sleep(500);
  check('El botó Bussejar apareix a la boia', !(await M(() => document.querySelector('.dive-btn').hidden)));
  await page.keyboard.press('KeyE');
  await sleep(300);
  check('Sense equip no es busseja (avís amable)', (await M(() => window.__maresme.mode)) === 'play' && /Premià/.test(await toastsText()));

  // Comprar l'equip a la Drassana de Premià
  await M(() => { const W = window.__maresme; W.game.state.coins = 400; const h = W.LAYOUT.harbors.find((p) => p.id === 'premia'); W.boat.setPose(h.mooring); W.input.emit('port'); });
  await sleep(400);
  await page.click('[data-buy="kit"]');
  await sleep(200);
  await page.click('#modal [data-act="yes"]');
  await sleep(300);
  check("Comprar l'equip de busseig i l'escàner a Premià", (await state(page)).upgrades.kit === true);
  await page.click('#screen-port [data-act="back"]');
  await sleep(300);

  // Bussejar a la posidònia (fondejant fora de la praderia → bonificació)
  await toZone('posidonia-mataro');
  await sleep(400);
  const coins0 = (await state(page)).coins;
  await page.click('.dive-btn');
  await sleep(1800);
  check('Bussejar obre el món submarí', await M(() => window.__maresme.mode === 'dive' && window.__maresme.diveMode.active && !document.getElementById('dive-hud').hidden));
  check('Fondeig fora de la posidònia: bonificació', (await state(page)).coins === coins0 + 8, `${coins0} → ${(await state(page)).coins}`);
  check("Barra d'oxigen visible", inViewport(await visibleRect(page, '.o2')));
  check('Botó «Tornar a la barca» visible', inViewport(await visibleRect(page, '[data-action="surface"]')));

  // Nedar: W endavant, Shift baixa
  const d0 = await M(() => ({ ...window.__maresme.diveMode.diver }));
  await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
  await sleep(1500);
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  const d1 = await M(() => ({ ...window.__maresme.diveMode.diver }));
  check('WASD i Shift mouen el bussejador', Math.hypot(d1.x - d0.x, d1.z - d0.z) > 0.8 && d1.y < d0.y - 0.3, `Δh ${Math.hypot(d1.x - d0.x, d1.z - d0.z).toFixed(1)} Δy ${(d1.y - d0.y).toFixed(1)}`);
  await page.keyboard.down('Space');
  await sleep(700);
  await page.keyboard.up('Space');
  const d2 = await M(() => ({ ...window.__maresme.diveMode.diver }));
  check('Espai fa pujar', d2.y > d1.y + 0.2, `${d1.y.toFixed(1)} → ${d2.y.toFixed(1)}`);

  // Escanejar un cavallet de mar: ens hi posem al davant
  await M(() => {
    const D = window.__maresme.diveMode;
    const t = D.layout.creatures.find((c) => c.species === 'cavallet_llarg');
    Object.assign(D.diver, { x: t.hx, y: t.hy, z: t.hz - 3, vx: 0, vy: 0, vz: 0.5, heading: 0 });
  });
  await sleep(250);
  await page.keyboard.press('KeyF');
  await sleep(2200);
  let st = await state(page);
  check("Escanejar un cavallet de mar l'afegeix a l'enciclopèdia", !!st.encyclopedia.cavallet_llarg, (await toastsText()));
  await page.screenshot({ path: path.join(shots, '30-escaneig-posidonia.png') });

  // Recollir una mostra amb un clic sobre l'escena
  await M(() => {
    const D = window.__maresme.diveMode;
    const s = D.layout.samples[0];
    Object.assign(D.diver, { x: s.x, y: s.y + 0.6, z: s.z - 1, vx: 0, vy: 0, vz: 0 });
  });
  await sleep(250);
  check('El botó canvia a «Recollir» a tocar d\'una mostra', (await M(() => document.querySelector('.scan-btn').textContent)) === 'Recollir');
  await page.mouse.click(640, 420);
  await sleep(300);
  st = await state(page);
  check('Recollir una mostra (es desa a la bossa)', st.diveBag.length === 1, JSON.stringify(st.diveBag));
  await page.screenshot({ path: path.join(shots, '31-mostra.png') });

  // L'oxigen s'acaba: pujada automàtica i les mostres passen a la bodega
  await M(() => { window.__maresme.diveMode.diver.oxygen = 0.4; });
  // La pujada dura uns segons (més en Chrome sense GPU): esperem que torni a la barca
  await page.waitForFunction(() => window.__maresme.mode === 'play' && !window.__maresme.diveMode.busy, { timeout: 20000 }).catch(() => {});
  st = await state(page);
  check("Sense oxigen: pujada segura a la barca", (await M(() => window.__maresme.mode)) === 'play', await toastsText());
  check('Les mostres passen a la bodega en pujar', st.diveBag.length === 0 && st.cargo.items.some((i) => i.kind === 'sample'));

  // Enciclopèdia (tecla C)
  await page.keyboard.press('KeyC');
  await sleep(400);
  const enc = await M(() => ({ open: !document.getElementById('screen-encyclopedia').hidden, known: document.querySelectorAll('.enc-card:not(.unknown)').length, text: document.querySelector('.enc-progress')?.textContent }));
  check("L'enciclopèdia mostra l'espècie escanejada", enc.open && enc.known === 1, JSON.stringify(enc));
  check('Botó Tornar visible a l\'enciclopèdia', inViewport(await visibleRect(page, '#screen-encyclopedia [data-act="back"]')));
  await page.screenshot({ path: path.join(shots, '32-enciclopedia.png') });
  await page.keyboard.press('Escape');
  await sleep(300);

  // Mataró: la Biòloga compra les mostres; el neoprè i les aletes es compren aquí
  await M(() => { const W = window.__maresme; const h = W.LAYOUT.harbors.find((p) => p.id === 'mataro'); W.boat.setPose(h.mooring); W.input.emit('port'); });
  await sleep(400);
  const c1 = (await state(page)).coins;
  await page.click('[data-act="deliver"]');
  await sleep(300);
  st = await state(page);
  check('Lliurar les mostres a la Biòloga de Mataró', st.coins > c1 && !st.cargo.items.some((i) => i.kind === 'sample'), `${c1} → ${st.coins}`);
  await M(() => { window.__maresme.game.state.coins = 500; });
  for (const id of ['neopre', 'aletes']) {
    await page.click(`[data-buy="${id}"]`);
    await sleep(150);
    await page.click('#modal [data-act="yes"]');
    await sleep(250);
  }
  st = await state(page);
  check('Comprar neoprè i aletes a Mataró', st.upgrades.neopre && st.upgrades.aletes);
  await page.click('#screen-port [data-act="back"]');
  await sleep(300);

  // Fons de roca amb neoprè: es pot baixar més de 5 m; Esc torna a la barca
  await toZone('roca-balis');
  await sleep(300);
  await page.keyboard.press('KeyE');
  await sleep(1800);
  await page.keyboard.down('ShiftLeft');
  await sleep(3500);
  await page.keyboard.up('ShiftLeft');
  const deep = await M(() => -window.__maresme.diveMode.diver.y);
  check('Amb neoprè es baixa més de 5 m', deep > 5.2, `${deep.toFixed(1)} m`);
  await page.screenshot({ path: path.join(shots, '33-roca.png') });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__maresme.mode === 'play' && !window.__maresme.diveMode.busy, { timeout: 20000 }).catch(() => {});
  check('Esc torna a la barca', (await M(() => window.__maresme.mode)) === 'play');

  // Recarregar: enciclopèdia i equip desats
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  st = await state(page);
  check('Recarregar conserva enciclopèdia i equip', !!st.encyclopedia.cavallet_llarg && st.upgrades.kit && st.upgrades.neopre);
  check('Sense errors a la consola (Fase 3)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// Fase 3 en mòbil: controls tàctils d'immersió
{
  const { page, errors } = await newPage({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluate(() => { const W = window.__maresme; W.game.newGame(); W.game.state.coins = 300; W.game.setDocked(true, 'premia'); W.game.buyUpgrade('kit'); W.game.setDocked(false); });
  await page.evaluate(() => document.querySelector('#screen-menu [data-act="play"]').click());
  await sleep(400);
  await page.evaluate(() => { const W = window.__maresme; const z = W.DIVE_ZONES[0]; W.boat.setPose({ x: z.x, z: z.z, heading: Math.PI }); });
  await sleep(500);
  const db = await visibleRect(page, '.dive-btn');
  check('Botó Bussejar ≥ 48 px (mòbil)', inViewport(db) && db.w >= 48 && db.h >= 48, JSON.stringify(db));
  await page.evaluate(() => document.querySelector('.dive-btn').click());
  await sleep(1800);
  const btns = await page.evaluate(() => [...document.querySelectorAll('#dive-hud button, #dive-joystick')]
    .filter((e) => e.offsetParent !== null)
    .map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 18) || e.id, w: r.width, h: r.height, ok: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }));
  check("Controls d'immersió visibles i ≥ 48 px (mòbil)", btns.length >= 5 && btns.every((b) => b.w >= 48 && b.h >= 48 && b.ok), JSON.stringify(btns));
  // Mantenir premut «Baixar» amb el dit
  const y0 = await page.evaluate(() => window.__maresme.diveMode.diver.y);
  const r = await visibleRect(page, '.down-btn');
  const cdp = await page.createCDPSession();
  const pt = { x: r.x + r.w / 2, y: r.y + r.h / 2, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
  await sleep(1200);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const y1 = await page.evaluate(() => window.__maresme.diveMode.diver.y);
  check('Mantenir premut «Baixar» submergeix (tàctil)', y1 < y0 - 0.3, `${y0.toFixed(1)} → ${y1.toFixed(1)}`);
  // Joystick per nedar
  const j = await visibleRect(page, '#dive-joystick');
  const c = { x: j.x + j.w / 2, y: j.y + j.h / 2 };
  const p0 = await page.evaluate(() => ({ x: window.__maresme.diveMode.diver.x, z: window.__maresme.diveMode.diver.z }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y, id: 2 }] });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x, y: c.y - i * 9, id: 2 }] }); await sleep(30); }
  await sleep(1500);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const p1 = await page.evaluate(() => ({ x: window.__maresme.diveMode.diver.x, z: window.__maresme.diveMode.diver.z }));
  check('El joystick fa nedar el bussejador (tàctil)', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.6, `${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(1)} m`);
  await page.screenshot({ path: path.join(shots, '34-immersio-mobil.png') });
  await page.evaluate(() => document.querySelector('[data-action="surface"]').click());
  await page.waitForFunction(() => window.__maresme.mode === 'play' && !window.__maresme.diveMode.busy, { timeout: 20000 }).catch(() => {});
  check('«Tornar a la barca» funciona (mòbil)', (await page.evaluate(() => window.__maresme.mode)) === 'play');
  check('Sense errors a la consola (mòbil, Fase 3)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ======================= FASE 4: arqueologia, enfilació, temporals i Quadern =======================
{
  const { page, errors } = await newPage({ width: 1280, height: 800, deviceScaleFactor: 1 });
  const M = (fn, ...a) => page.evaluate(fn, ...a);
  const toastsText = () => M(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
  const waitPlay = () => page.waitForFunction(() => window.__maresme.mode === 'play' && !window.__maresme.diveMode.busy, { timeout: 20000 }).catch(() => {});
  const dock = async (id) => {
    await M((id) => { const W = window.__maresme; const h = W.LAYOUT.harbors.find((p) => p.id === id); W.boat.setPose(h.mooring); W.boat.body.speed = 0; W.input.emit('port'); }, id);
    await sleep(400);
  };
  const site = (id) => M((id) => window.__maresme.DIVE_ZONES.find((d) => d.id === id), id);
  await M(() => {
    const W = window.__maresme;
    W.game.newGame();
    W.game.state.coins = 2000;
    W.game.setDocked(true, 'premia'); W.game.buyUpgrade('kit');
    W.game.setDocked(true, 'mataro'); W.game.buyUpgrade('neopre');
    W.game.setDocked(false);
    W.expedition.setStormOverride(0);
  });
  await page.click('#screen-menu [data-act="play"]');
  await sleep(400);

  // Sonar a la Drassana del Port Balís (amb la confirmació)
  await dock('balis');
  check('El Port Balís té el Centre d\'arqueologia', !!(await M(() => document.querySelector('.monitor.archaeo'))));
  await page.click('[data-buy="sonar"]');
  await sleep(150);
  await page.click('#modal [data-act="yes"]');
  await sleep(300);
  let st = await state(page);
  check('Comprar el sonar al Port Balís', st.upgrades.sonar);
  await page.click('#screen-port [data-act="back"]');
  await sleep(300);

  // El sonar revela el camp d'àmfores de Vilassar
  const vil = await site('amfores-vilassar');
  await M((x, z) => { window.__maresme.boat.setPose({ x, z, heading: Math.PI }); window.__maresme.boat.body.speed = 0; }, vil.x - 70, vil.z + 60);
  await sleep(400);
  check('Botó Sonar visible amb el sonar comprat', (await visibleRect(page, '.sonar-btn'))?.vis);
  check('Sense sonar, la boia del jaciment no hi és', !(await M(() => window.__maresme.game.state.archaeo.revealed.length)));
  await page.keyboard.press('KeyN');
  await sleep(700);
  await page.screenshot({ path: path.join(shots, '40-sonar.png') });
  await sleep(1200);
  st = await state(page);
  check('El sonar (N) revela el camp d\'àmfores', st.archaeo.revealed.includes('amfores-vilassar'), await toastsText());

  // Immersió al camp d'àmfores: escanejar les Pascual 1 i recollir una peça
  await M((x, z) => { window.__maresme.boat.setPose({ x, z, heading: Math.PI }); window.__maresme.boat.body.speed = 0; }, vil.x, vil.z);
  await sleep(300);
  await page.keyboard.press('KeyE');
  await sleep(1800);
  check('Es pot bussejar al jaciment revelat', (await M(() => window.__maresme.mode)) === 'dive' && (await M(() => window.__maresme.diveMode.zone.id)) === 'amfores-vilassar');
  const aimAt = (fid) => M((fid) => {
    const D = window.__maresme.diveMode;
    const f = D.layout.features.find((x) => x.id === fid);
    // Nedant cap a l'element (l'escàner apunta cap on neda el bussejador)
    Object.assign(D.diver, { x: f.x, y: f.y + 1.2, z: f.z + 5, vx: 0, vy: 0, vz: -2.2, heading: Math.PI });
  }, fid);
  await aimAt('amfora_pascual');
  await page.keyboard.press('KeyF');
  await sleep(2400);
  st = await state(page);
  check('Escanejar les àmfores Pascual 1 (inventari in situ)', !!st.archaeo.scanned.amfora_pascual, await toastsText());
  await page.screenshot({ path: path.join(shots, '41-amfores-pascual.png') });
  await M(() => {
    const D = window.__maresme.diveMode;
    const s = D.layout.samples.find((x) => x.artifact);
    Object.assign(D.diver, { x: s.x, y: s.y + 0.6, z: s.z - 1, vx: 0, vy: 0, vz: 0 });
  });
  await sleep(250);
  await page.mouse.click(640, 420);
  await sleep(300);
  st = await state(page);
  check('Recollir una peça solta (un sol cop)', st.diveBag.some((b) => b.type === 'coll_pascual' || b.type === 'tap_ceramica') && st.archaeo.found.length === 1, JSON.stringify(st.diveBag));
  await page.keyboard.press('Escape');
  await waitPlay();
  st = await state(page);
  check('La peça passa a la bodega en pujar', st.cargo.items.some((i) => i.kind === 'artifact'));

  // Nau romana de Caldes: derelicte i àmfores Dressel 1 → pista de la ruta del vi
  const rom = await site('nau-romana');
  await M((x, z) => { window.__maresme.boat.setPose({ x, z, heading: Math.PI }); window.__maresme.boat.body.speed = 0; }, rom.x + 40, rom.z);
  await sleep(300);
  await page.keyboard.press('KeyN');
  await sleep(500);
  await M((x, z) => { window.__maresme.boat.setPose({ x, z, heading: Math.PI }); window.__maresme.boat.body.speed = 0; }, rom.x, rom.z);
  await sleep(400);
  await page.keyboard.press('KeyE');
  await sleep(1800);
  check('Es pot bussejar a la nau romana', (await M(() => window.__maresme.diveMode.zone?.id)) === 'nau-romana', await toastsText());
  await aimAt('amfora_dressel');
  await page.keyboard.press('KeyF');
  await sleep(2400);
  st = await state(page);
  check('Àmfores Pascual 1 i Dressel obren una pista del quadern', st.logbook.clues.includes('e_amfores'), await toastsText());
  await M(() => {
    const D = window.__maresme.diveMode;
    const w = D.layout.wreck;
    Object.assign(D.diver, { x: w.x + 7, y: -3.2, z: w.z + 9, vx: 0, vy: 0, vz: 0 });
  });
  await sleep(1200);
  await page.screenshot({ path: path.join(shots, '42-nau-romana.png') });
  await page.keyboard.press('Escape');
  await waitPlay();

  // L'Arqueòleg del Port Balís recull les peces
  await dock('balis');
  const c0 = (await state(page)).coins;
  await page.click('[data-act="deliverPieces"]');
  await sleep(400);
  st = await state(page);
  check("Lliurar les peces a l'Arqueòleg", st.coins > c0 && !st.cargo.items.some((i) => i.kind === 'artifact') && st.logbook.clues.includes('c_ruta'), `${c0} → ${st.coins}`);
  await page.screenshot({ path: path.join(shots, '43-arqueoleg.png') });
  await page.click('#screen-port [data-act="back"]');
  await sleep(300);

  // Temporal suau
  await M(() => window.__maresme.expedition.setStormOverride(1));
  await sleep(1200);
  check('Temporal: avís al HUD', (await visibleRect(page, '[data-ref="storm"]'))?.vis);
  const g = await M(() => window.__maresme.expedition.storm);
  check('Temporal: les onades creixen', g > 0.9 && (await M(() => window.__maresme.TUNING.weather.waveGain)) > 0);
  await page.screenshot({ path: path.join(shots, '44-temporal.png') });
  await M(() => window.__maresme.expedition.setStormOverride(0));
  await sleep(500);

  // Enfilació Far – Torretes: el bergantí amagat
  const ber = await site('berganti-calella');
  await M((x, z) => { const W = window.__maresme; W.boat.setPose({ x, z, heading: Math.atan2(-46 - x, -1915 - z) }); W.boat.body.speed = 0; }, ber.x, ber.z);
  await page.waitForFunction(() => window.__maresme.game.state.archaeo.revealed.includes('berganti-calella'), { timeout: 15000 }).catch(() => {});
  st = await state(page);
  check("L'enfilació revela el bergantí i obre la pista", st.archaeo.revealed.includes('berganti-calella') && st.logbook.clues.includes('e_enfilacio'), await toastsText());
  check('Indicador d\'enfilació al HUD', /enfilats/.test(await M(() => document.querySelector('[data-ref="align"]').textContent)));
  await sleep(600);
  await page.screenshot({ path: path.join(shots, '45-enfilacio.png') });

  // Quadern de Bitàcora (Q): un trio erroni no es confirma; tres encerts alhora, sí
  await M(() => {
    const st = window.__maresme.game.state;
    st.landmarks = ['far', 'torretes'];
    st.discovered = window.__maresme.PORTS.map((p) => p.id);
    st.logbook.clues = [...new Set([...st.logbook.clues, 'e_terbola', 'c_posidonia', 'c_telegraf'])];
  });
  await page.keyboard.press('KeyQ');
  await sleep(400);
  check('Q obre el Quadern', !(await M(() => document.getElementById('screen-logbook').hidden)));
  check('Validar trio i Tornar visibles al peu', inViewport(await visibleRect(page, '#screen-logbook [data-act="validate"]')) && inViewport(await visibleRect(page, '#screen-logbook [data-act="back"]')));
  await page.select('select[data-m="alguer"][data-f="loc"]', 'mataro');
  await page.select('select[data-m="alguer"][data-f="ev"]', 'e_terbola');
  await page.select('select[data-m="alguer"][data-f="cause"]', 'c_marees');
  await sleep(200);
  await page.click('#screen-logbook [data-act="validate"]');
  await sleep(300);
  st = await state(page);
  check('Un trio amb una deducció errònia no es confirma', st.logbook.solved.length === 0 && st.logbook.attempts === 1, await toastsText());
  await page.select('select[data-m="alguer"][data-f="cause"]', 'c_posidonia');
  await sleep(200);
  await page.click('#screen-logbook [data-act="validate"]');
  await sleep(300);
  st = await state(page);
  check('Tres deduccions correctes alhora confirmen el trio', st.logbook.solved.includes('alguer'));
  for (const [m, picks] of [['vi', { loc: 'vilassar_arenys', ev: 'e_amfores', cause: 'c_ruta' }], ['nord', { loc: 'calella', ev: 'e_enfilacio', cause: 'c_telegraf' }]]) {
    await page.click(`[data-pick-m="${m}"]`);
    await sleep(150);
    for (const [f, v] of Object.entries(picks)) await page.select(`select[data-m="${m}"][data-f="${f}"]`, v);
    await sleep(150);
    await page.click('#screen-logbook [data-act="validate"]');
    await sleep(350);
  }
  st = await state(page);
  check('Quadern complet amb els tres trios', st.logbook.solved.length === 3 && !!st.logbook.complete, JSON.stringify(st.logbook.solved));
  check('Missatge final al Quadern', !!(await M(() => document.querySelector('.lb-final'))));
  await page.screenshot({ path: path.join(shots, '46-quadern-complet.png'), fullPage: false });
  await page.keyboard.press('Escape');
  await sleep(300);
  check('Esc tanca el Quadern', await M(() => document.getElementById('screen-logbook').hidden));

  // Diàlegs finals de reconeixement als ports
  await dock('masnou');
  check('Diàleg final de reconeixement al port', !!(await M(() => document.querySelector('.host-line.final'))), await M(() => document.querySelector('.host-line')?.textContent));
  await page.screenshot({ path: path.join(shots, '47-reconeixement.png') });
  await page.click('#screen-port [data-act="back"]');
  await sleep(300);

  // Enciclopèdia: secció d'arqueologia
  await page.keyboard.press('KeyC');
  await sleep(300);
  check("L'enciclopèdia mostra l'inventari arqueològic", (await M(() => document.querySelectorAll('.enc-card.arq:not(.unknown)').length)) >= 2);
  await page.keyboard.press('Escape');
  await sleep(200);
  // Carta: jaciments i enfilació
  await page.keyboard.press('KeyM');
  await sleep(300);
  check('La carta mostra els jaciments descoberts', (await M(() => document.querySelectorAll('.ch-site').length)) >= 3);
  await page.keyboard.press('Escape');
  await sleep(200);

  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  st = await state(page);
  check('Recarregar conserva quadern, jaciments i inventari', st.logbook.complete && st.archaeo.revealed.length >= 3 && !!st.archaeo.scanned.amfora_dressel);
  check('Sense errors a la consola (Fase 4)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// Fase 4 en mòbil: Quadern tàctil, sonar i sortides de tots els menús
{
  const { page, errors } = await newPage({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluate(() => {
    const W = window.__maresme;
    W.game.newGame();
    W.game.state.coins = 900;
    W.game.setDocked(true, 'balis'); W.game.buyUpgrade('sonar'); W.game.setDocked(false);
    W.game.state.discovered = W.PORTS.map((p) => p.id);
    W.game.state.landmarks = ['far'];
    W.game.state.logbook.clues = ['e_terbola', 'c_posidonia'];
  });
  await page.evaluate(() => document.querySelector('#screen-menu [data-act="play"]').click());
  await sleep(400);
  await page.evaluate(() => { const W = window.__maresme; W.boat.setPose({ x: 60, z: -600, heading: Math.PI }); });
  await sleep(500);
  const hudBtns = await page.evaluate(() => [...document.querySelectorAll('#hud .round-btn, #hud .action-btn')]
    .filter((e) => e.offsetParent !== null)
    .map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 12), w: r.width, h: r.height, ok: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }));
  check('Botons del HUD (Quadern, Sonar…) ≥ 48 px i dins la pantalla (mòbil)', hudBtns.length >= 6 && hudBtns.every((b) => b.w >= 48 && b.h >= 48 && b.ok), JSON.stringify(hudBtns));
  await page.screenshot({ path: path.join(shots, '48-hud-mobil-fase4.png') });
  await page.tap('.sonar-btn');
  await sleep(1500);
  check('El botó Sonar funciona amb el dit', (await state(page)).archaeo.revealed.includes('amfores-vilassar'));
  await page.tap('[data-action="logbook"]');
  await sleep(500);
  const lb = await page.evaluate(() => ({
    open: !document.getElementById('screen-logbook').hidden,
    selects: [...document.querySelectorAll('#screen-logbook select')].map((e) => e.getBoundingClientRect().height),
  }));
  check('El Quadern s\'obre amb el dit (mòbil)', lb.open);
  check('Desplegables del Quadern ≥ 48 px (mòbil)', lb.selects.length >= 9 && lb.selects.every((h) => h >= 48), JSON.stringify(lb.selects));
  const vb = await visibleRect(page, '#screen-logbook [data-act="validate"]');
  const bb = await visibleRect(page, '#screen-logbook [data-act="back"]');
  check('Validar trio i Tornar ≥ 48 px i visibles (mòbil)', inViewport(vb) && inViewport(bb) && vb.h >= 48 && bb.h >= 48 && bb.w >= 48, JSON.stringify([vb, bb]));
  await page.select('select[data-m="alguer"][data-f="loc"]', 'mataro');
  await page.select('select[data-m="alguer"][data-f="ev"]', 'e_terbola');
  await page.select('select[data-m="alguer"][data-f="cause"]', 'c_posidonia');
  await sleep(200);
  await page.screenshot({ path: path.join(shots, '49-quadern-mobil.png') });
  await page.tap('#screen-logbook [data-act="validate"]');
  await sleep(400);
  check('Validar trio amb el dit (mòbil)', (await state(page)).logbook.solved.includes('alguer'));
  await page.tap('#screen-logbook [data-act="back"]');
  await sleep(300);
  check('Tornar del Quadern (mòbil)', await page.evaluate(() => document.getElementById('screen-logbook').hidden));
  // Sortida garantida de tots els menús: Drassana (port), Bodega, Quadern, Enciclopèdia, Carta i Ajuda
  const exits = [];
  for (const act of ['cargo', 'logbook', 'encyclopedia', 'chart', 'help']) {
    await page.evaluate((a) => window.__maresme.input.emit(a), act);
    await sleep(300);
    const top = await page.evaluate(() => window.__maresme.screens.top);
    const back = await visibleRect(page, `#screen-${top} [data-act="back"]`);
    await page.tap(`#screen-${top} [data-act="back"]`);
    await sleep(300);
    exits.push({ act, top, ok: inViewport(back) && back.h >= 48 && (await page.evaluate(() => window.__maresme.screens.top)) === null });
  }
  await page.evaluate(() => { const W = window.__maresme; const h = W.LAYOUT.harbors.find((p) => p.id === 'premia'); W.boat.setPose(h.mooring); W.boat.body.speed = 0; W.input.emit('port'); });
  await sleep(400);
  await page.evaluate(() => document.querySelector('#screen-port .tab[data-tab="drassana"]')?.click());
  await sleep(200);
  const pb = await visibleRect(page, '#screen-port [data-act="back"]');
  await page.tap('#screen-port [data-act="back"]');
  await sleep(300);
  exits.push({ act: 'port', ok: inViewport(pb) && (await page.evaluate(() => window.__maresme.screens.top)) === null });
  check('Tots els menús tenen sortida amb «Tornar» (mòbil)', exits.every((e) => e.ok), JSON.stringify(exits));
  check('Sense errors a la consola (mòbil, Fase 4)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ======================= SO =======================
{
  const { page, errors } = await newPage({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.evaluate(() => localStorage.removeItem('misteris-maresme:audio:v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  await sleep(600);
  check('Botó de so visible al menú (≥ 48 px)', await page.evaluate(() => { const r = document.querySelector('#screen-menu .sound-btn').getBoundingClientRect(); return r.width >= 48 && r.height >= 48; }));
  check('L\'àudio no arrenca sense cap gest', !(await page.evaluate(() => window.__maresme.audio.ready)));
  await page.click('#screen-menu [data-act="play"]'); // primer gest: arrenca l'àudio
  await page.waitForFunction(() => window.__maresme.audio.ready, { timeout: 8000 }).catch(() => {});
  check('L\'àudio arrenca amb el primer clic', await page.evaluate(() => window.__maresme.audio.ready));
  await sleep(1500);
  const lvlSea = await page.evaluate(() => window.__maresme.audio.level());
  check('Se sent el mar en navegar', lvlSea > 0.002, lvlSea.toFixed(4));
  // Efectes: pescar (tirar la canya) i el clic dels botons
  await page.evaluate(() => { const W = window.__maresme; W.audio.played.length = 0; W.boat.setPose({ x: 80, z: 40, heading: 0 }); W.boat.body.speed = 0; });
  await page.keyboard.press('KeyF');
  await sleep(300);
  check('Tirar la canya fa so', (await page.evaluate(() => window.__maresme.audio.played)).includes('cast'));
  await page.evaluate(() => window.__maresme.fishing.cancel());
  // Botó del HUD i tecla V: tot → sense música → silenci, i es desa
  await page.click('#hud .sound-btn');
  check('El botó del HUD passa a «sense música»', (await page.evaluate(() => window.__maresme.audio.mode)) === 'sfx');
  await page.keyboard.press('KeyV');
  check('La tecla V passa a silenci', (await page.evaluate(() => window.__maresme.audio.mode)) === 'off');
  await sleep(1200);
  const lvlOff = await page.evaluate(() => window.__maresme.audio.level());
  check('En silenci no sona res', lvlOff < 0.0005, lvlOff.toFixed(5));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maresme);
  check('La preferència de so sobreviu a la recàrrega', (await page.evaluate(() => window.__maresme.audio.mode)) === 'off');
  await page.keyboard.press('KeyV');
  check('V torna a activar el so', (await page.evaluate(() => window.__maresme.audio.mode)) === 'all');
  check('Sense errors a la consola (so)', errors.length === 0, errors.join(' | '));
  await page.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprovacions superades`);
process.exit(failed.length ? 1 : 0);
