// Mercats de peix de cada port (lògica pura).
// - El Masnou: subhasta cantada (preu viu, a qualsevol hora del dia).
// - Premià: venda directa al moll (paga una mica menys, però sempre obert).
// - Mataró: mercat del peix.
// - Port Balís: port esportiu, sense llotja.
// - Arenys de Mar: subhasta electrònica de la Llotja, de 16:00 a 18:30 (el preu més alt).
// Vendre moltes peces de la mateixa espècie el mateix dia en fa baixar el preu (saturació).

import { TUNING } from '../config.js';
import { getSpecies } from '../data/species.js';

export function fmtHour(h) {
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Està obert el mercat d'aquest port a aquesta hora? */
export function marketStatus(port, hour) {
  const m = port && port.market;
  if (!m) return { open: false, reason: `${port ? port.name : 'Aquest port'} és un port esportiu: aquí no hi ha llotja.` };
  if (m.opensAt !== undefined && hour < m.opensAt) {
    return { open: false, reason: `La llotja obre a les ${fmtHour(m.opensAt)}.`, opensAt: m.opensAt };
  }
  if (m.closesAt !== undefined && hour >= m.closesAt) {
    return { open: false, reason: `La subhasta d'avui ja ha acabat (tanca a les ${fmtHour(m.closesAt)}).`, closed: true };
  }
  return { open: true };
}

/** Preu d'una peça: preu base × factor del port × saturació × variació de la puja. */
export function lotPrice(speciesId, port, soldToday, rand = Math.random) {
  const sp = getSpecies(speciesId);
  if (!sp || !port || !port.market) return 0;
  const M = TUNING.market;
  const sat = Math.max(M.saturationMin, 1 - M.saturationStep * soldToday);
  const jitter = 1 + (rand() * 2 - 1) * M.jitter;
  return Math.max(1, Math.round(sp.price * port.market.priceFactor * sat * jitter));
}
