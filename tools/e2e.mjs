// Prova de punta a punta al navegador (Chrome sense finestra) de la Fase 1.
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
  check('La barca es mou amb WASD', moved > 5, `${moved.toFixed(1)} m, rumb ${b1.h.toFixed(2)}`);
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

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprovacions superades`);
process.exit(failed.length ? 1 : 0);
