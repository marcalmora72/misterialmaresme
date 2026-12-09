// Carta nàutica del Maresme (SVG generat per codi): costa, ports, fites, baixos, esculls,
// la praderia de posidònia i la posició de la barca. Nord amunt, com a les cartes reals.
// L'amplada (est–oest) s'exagera ×2 perquè el litoral es llegeixi bé en una pantalla.

import { LAYOUT, coastX } from '../core/worldLayout.js';
import { PORTS, LANDMARKS, CALELLA } from '../data/ports.js';
import { OPEN_ZONES } from '../data/marineLife.js';
import { SITES } from '../data/archaeology.js';
import { alignmentPoint } from '../core/logbook.js';
import { fmtHour } from '../core/market.js';

const X0 = -190;   // límit oest de la carta (terra)
const X1 = 300;    // límit est (mar obert)
const Z0 = -2110;  // nord
const Z1 = 200;    // sud
const SX = 2;      // exageració est–oest
const W = (X1 - X0) * SX;
const H = Z1 - Z0;
const px = (x) => (x - X0) * SX;
const py = (z) => z - Z0;

function staticLayer() {
  // Terra
  let land = `M0,0 `;
  for (let z = Z0; z <= Z1; z += 20) land += `L${px(coastX(z)).toFixed(1)},${py(z).toFixed(1)} `;
  land += `L0,${H} Z`;
  // Corbes de nivell suaus (isòbates de 5 i 15 m)
  const iso = (off) => {
    let d = '';
    for (let z = Z0; z <= Z1; z += 30) d += `${d ? 'L' : 'M'}${px(coastX(z) + off).toFixed(1)},${py(z).toFixed(1)} `;
    return d;
  };
  let out = `
    <rect width="${W}" height="${H}" fill="#bfe6ee"/>
    <path d="${iso(130)}" fill="none" stroke="#9fd3df" stroke-width="3" stroke-dasharray="10 10"/>
    <path d="${iso(45)}" fill="none" stroke="#9fd3df" stroke-width="3" stroke-dasharray="10 10"/>
    <path d="${land}" fill="#f1dfb4" stroke="#c9a86a" stroke-width="4"/>`;
  // Posidònia (zona protegida)
  const P = LAYOUT.posidonia;
  out += `<ellipse cx="${px(P.x)}" cy="${py(P.z)}" rx="${P.rx * SX}" ry="${P.rz}" fill="rgba(70,160,120,.28)" stroke="#3f9a6e" stroke-width="4" stroke-dasharray="14 8"/>
    <text x="${px(P.x)}" y="${py(P.z) + 10}" class="ch-small" text-anchor="middle" fill="#2c6e4e">Posidònia</text>`;
  // Baixos de sorra
  for (const s of LAYOUT.shoals) {
    out += `<circle cx="${px(s.x)}" cy="${py(s.z)}" r="${s.r * 1.3}" fill="rgba(240,220,150,.55)" stroke="#d2a94a" stroke-width="3" stroke-dasharray="8 6"/>`;
  }
  // Esculls: creu de carta nàutica
  for (const r of LAYOUT.rocks) {
    const x = px(r.x);
    const y = py(r.z);
    out += `<path d="M${x - 12},${y}h24M${x},${y - 12}v24" stroke="#5a3a24" stroke-width="5" stroke-linecap="round"/>`;
  }
  // Zones d'immersió: bandera de busseig (vermella amb franja blanca)
  for (const d of OPEN_ZONES) {
    const x = px(d.x);
    const y = py(d.z);
    out += `<circle cx="${x}" cy="${y}" r="${d.radius * 1.4}" fill="rgba(63,166,216,.18)" stroke="#3fa6d8" stroke-width="3" stroke-dasharray="6 6"/>
      <rect x="${x - 18}" y="${y - 13}" width="36" height="26" fill="#d2302a" stroke="#fff" stroke-width="3"/>
      <path d="M${x - 18},${y - 13} L${x + 18},${y + 13}" stroke="#fff" stroke-width="6"/>`;
  }
  // Dàrsenes i dics
  for (const h of LAYOUT.harbors) {
    for (const b of [...h.breakwaters]) {
      out += `<rect x="${px(b.minX)}" y="${py(b.minZ)}" width="${(b.maxX - b.minX) * SX}" height="${b.maxZ - b.minZ}" fill="#8a6a4a"/>`;
    }
  }
  return out;
}

let STATIC = null;

/** Retorna l'SVG de la carta amb l'estat actual (ports i fites descoberts, barca). */
export function chartSVG(state, boat) {
  if (!STATIC) STATIC = staticLayer();
  let dyn = '';
  LAYOUT.harbors.forEach((h, i) => {
    const label = h.name.replace(/^(Marina Port|Port d'|Port de|Port)\s*/, '');
    const known = state.discovered.includes(h.id);
    const x = px(h.mooring.x) + 60;
    const y = py(h.mooring.z);
    dyn += `<g class="ch-port ${known ? 'known' : 'unknown'}">
      <circle cx="${px(h.mooring.x)}" cy="${y}" r="16" fill="${known ? '#e2453a' : '#9aa7ad'}" stroke="#fff" stroke-width="5"/>
      <rect x="${x - 6}" y="${y - 34}" rx="14" width="${known ? 46 + label.length * 20 : 74}" height="60" fill="#fff8e6" stroke="#8a5a34" stroke-width="3"/>
      <text x="${x + 12}" y="${y + 9}" class="ch-label">${i + 1} ${known ? label : '?'}</text></g>`;
  });
  for (const l of LANDMARKS) {
    const known = state.landmarks.includes(l.id);
    const x = px(l.x);
    const y = py(l.z);
    const sym = l.id === 'far'
      ? `<path d="M${x},${y - 26} l12,24 h-24z" fill="#f5f0e6" stroke="#c0392b" stroke-width="5"/>`
      : `<rect x="${x - 10}" y="${y - 24}" width="20" height="26" fill="#d8c3a0" stroke="#6b4a2c" stroke-width="4"/>`;
    dyn += `${sym}<text x="${x + 18}" y="${y - 30}" class="ch-small" fill="#4a2c16">${known ? l.name : '?'}</text>`;
  }
  dyn += `<text x="${px(coastX(CALELLA.z) - 40)}" y="${py(CALELLA.z) + 60}" class="ch-town" text-anchor="end">Calella</text>`;
  // Fase 4: enfilació Far – Torretes (quan en tens la pista) i jaciments descoberts
  const lb = state.logbook || { clues: [] };
  if (lb.clues.includes('e_enfilacio') || lb.clues.includes('n_berganti')) {
    const t = LANDMARKS.find((l) => l.id === 'torretes');
    const e = alignmentPoint(330);
    dyn += `<path d="M${px(t.x)},${py(t.z)} L${px(e.x)},${py(e.z)}" stroke="#c0392b" stroke-width="4" stroke-dasharray="14 10" opacity=".75"/>
      <text x="${px(e.x) + 10}" y="${py(e.z) + 10}" class="ch-small" fill="#8a2a1e">enfilació</text>`;
  }
  const revealed = (state.archaeo && state.archaeo.revealed) || [];
  for (const site of SITES) {
    if (!revealed.includes(site.id)) continue;
    const x = px(site.x);
    const y = py(site.z);
    dyn += `<g class="ch-site"><circle cx="${x}" cy="${y}" r="${site.radius * 1.4}" fill="rgba(226,160,58,.2)" stroke="#d2902a" stroke-width="3" stroke-dasharray="6 6"/>
      <path d="M${x - 6},${y - 22} h12 v6 q14 6 14 22 q0 14 -20 22 q-20 -8 -20 -22 q0 -16 14 -22z" fill="#c8734a" stroke="#5a3418" stroke-width="3"/>
      <text x="${x + 30}" y="${y + 6}" class="ch-small" fill="#5a3418">${site.name}</text></g>`;
  }
  // Barca: fletxa en la direcció de la proa
  if (boat) {
    const ang = (Math.atan2(Math.cos(boat.heading), Math.sin(boat.heading) * SX) * 180) / Math.PI;
    dyn += `<g transform="translate(${px(boat.x)},${py(boat.z)}) rotate(${ang.toFixed(1)})">
      <circle r="34" fill="rgba(255,211,107,.35)"/>
      <path d="M28,0 L-18,-16 L-8,0 L-18,16 Z" fill="#ffb02e" stroke="#5a3418" stroke-width="5" stroke-linejoin="round"/></g>`;
  }
  // Rosa dels vents
  dyn += `<g transform="translate(${W - 70},80)"><circle r="44" fill="#fff8e6" stroke="#8a5a34" stroke-width="4"/>
    <path d="M0,-38 L10,0 L0,38 L-10,0Z" fill="#8a5a34"/><path d="M0,-38 L10,0 L-10,0Z" fill="#e2453a"/>
    <text y="-52" text-anchor="middle" class="ch-label">N</text></g>`;
  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Carta nàutica del Maresme">${STATIC}${dyn}</svg>`;
}

/** Llista lateral amb les dades de cada port (els no descoberts surten amagats). */
export function chartLegend(state) {
  const rows = PORTS.map((p, i) => {
    const known = state.discovered.includes(p.id);
    if (!known) return `<li class="unknown"><b>${i + 1} · Port per descobrir</b><span>Navega cap al nord per trobar-lo.</span></li>`;
    const m = p.market;
    const hours = m && m.opensAt !== undefined ? ` (${fmtHour(m.opensAt)}–${fmtHour(m.closesAt)})` : '';
    return `<li><b>${i + 1} · ${p.name}</b><span>${p.berths.toLocaleString('ca')} amarratges · calat ${p.draft} · eslora màx. ${p.maxLength}</span>
      <span>${m ? m.label + hours : 'Port esportiu, sense llotja'}</span></li>`;
  }).join('');
  const marks = LANDMARKS.map((l) => (state.landmarks.includes(l.id)
    ? `<li><b>${l.name}</b><span>${l.detail}</span></li>`
    : '<li class="unknown"><b>Fita per descobrir</b><span>Al nord, prop de Calella.</span></li>')).join('');
  return `
    <ul class="chart-list">${rows}</ul>
    <h4>Fites de navegació</h4>
    <ul class="chart-list">${marks}</ul>
    <h4>Llegenda</h4>
    <ul class="chart-keys">
      <li><span class="k k-boat"></span>La teva barca</li>
      <li><span class="k k-rock"></span>Escull</li>
      <li><span class="k k-shoal"></span>Baix de sorra (poc calat)</li>
      <li><span class="k k-pos"></span>Posidònia protegida (no es pesca)</li>
      <li><span class="k k-dive"></span>Boia de busseig (zona d'immersió)</li>
      <li><span class="k k-site"></span>Jaciment arqueològic (descobert amb el sonar)</li>
    </ul>`;
}
