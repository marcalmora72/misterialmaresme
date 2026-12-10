// Il·lustracions rasteritzades (fetes a partir de les làmines de referència i retallades a Pollo).
// esbuild les incrusta com a data: URL, així el joc continua sent un sol index.html.
// Si un element no té imatge aquí, la interfície fa servir el dibuix SVG per codi de sempre.

import bustCapita from '../assets/art/bust_capita.webp';
import bustBiologa from '../assets/art/bust_biologa.webp';
import bustArqueoleg from '../assets/art/bust_arqueoleg.webp';
import bustSubhastadora from '../assets/art/bust_subhastadora.webp';
import bustCantador from '../assets/art/bust_cantador.webp';
import bustMestra from '../assets/art/bust_mestra.webp';
import bustRegates from '../assets/art/bust_regates.webp';
import pjCapita from '../assets/art/pj_capita.webp';
import caproig from '../assets/art/fauna_caproig.webp';
import cavallet from '../assets/art/fauna_cavallet.webp';
import congre from '../assets/art/fauna_congre.webp';
import juliola from '../assets/art/fauna_juliola.webp';
import orada from '../assets/art/fauna_orada.webp';
import aletes from '../assets/art/estri_aletes.webp';
import ampolles from '../assets/art/estri_ampolles.webp';
import escaner from '../assets/art/estri_escaner.webp';
import amforaDressel from '../assets/art/troballa_amfora_dressel.webp';
import amforaPascual from '../assets/art/troballa_amfora_pascual1.webp';
import llPosidonia from '../assets/art/llegenda_bosc_posidonia.webp';
import llRutaVi from '../assets/art/llegenda_ruta_vi.webp';
import llFar from '../assets/art/llegenda_far_calella.webp';

/** Retrats (bust quadrat) per `look` del personatge. */
export const PORTRAITS = {
  capita: bustCapita, cantador: bustCantador, mestra: bustMestra, biologa: bustBiologa,
  regates: bustRegates, arqueoleg: bustArqueoleg, subhastadora: bustSubhastadora,
};

/** Figura sencera del protagonista: el capità i el seu gos. */
export const HERO = pjCapita;

/** Peixos de la bodega (id d'espècie). A la imatge el cap mira a la dreta. */
export const HOLD_FISH = { juliola, orada, caproig };

/** Fauna de l'Enciclopèdia (id de marineLife). */
export const MARINE_ART = {
  cavallet_llarg: cavallet, cavallet_xato: cavallet, congre,
  juliola_viva: juliola, orada_viva: orada, caproig_viu: caproig,
};

/** Equip de la drassana (id de millora). */
export const GEAR_ART = { aletes, ampolla: ampolles, kit: escaner };

/** Troballes arqueològiques (model de l'element). */
export const ARCHAEO_ART = { dressel: amforaDressel, pascual: amforaPascual };

/** Il·lustracions dels misteris del Quadern (id del misteri). */
export const MYSTERY_ART = { alguer: llPosidonia, vi: llRutaVi, nord: llFar };

export const img = (src, cls = '', alt = '') => `<img class="art-img ${cls}" src="${src}" alt="${alt}" draggable="false">`;
