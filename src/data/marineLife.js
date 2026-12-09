// Fauna i flora submarina del Maresme per a l'enciclopèdia i les immersions (Fase 3).
// Font: CLAUDE-maresme-3d-v6.md, apartats 4.1 i 4.2 (hàbitats de posidonia.cat).
// `form`: silueta del model 3D (world/models.js → buildMarine).
// `behaviour`: com es mou sota l'aigua (school, hover, vertical, bottom, crevice, cruise).
// `depth`: franja de fondària (m) on se'l troba a la immersió.

import { SITES } from './archaeology.js';

export const HABITATS = {
  posidonia: { id: 'posidonia', name: 'Praderies de posidònia', short: 'Posidònia' },
  sorra: { id: 'sorra', name: 'Fons de sorra', short: 'Sorra' },
  roca: { id: 'roca', name: 'Fons de roca i esquerdes', short: 'Roca' },
  pelagic: { id: 'pelagic', name: 'Comunitat pelàgica', short: 'Aigües obertes' },
};

const L = (id, name, latin, habitat, form, len, body, belly, accent, behaviour, depth, fact, extra = {}) => ({
  id, name, latin, habitat, form, len, colors: { body, belly, accent }, behaviour, depth, fact, ...extra,
});

export const MARINE = [
  // ---------- Praderies de posidònia (Mataró) ----------
  L('posidonia', 'Posidònia oceànica', 'Posidonia oceanica', 'posidonia', 'plant', 0.8, 0x3f8f4a, 0x7fbf5a, 0xa9d36b, 'plant', [3.5, 5],
    'És una planta marina, no una alga: té arrels, tiges i fulles. Necessita aigua clara i llum, és el bosc de cria de molts peixos i les seves arrels frenen l\'erosió de la platja.', { kind: 'plant' }),
  L('cavallet_llarg', 'Cavallet de mar de morro llarg', 'Hippocampus guttulatus', 'posidonia', 'seahorse', 0.14, 0xc9a04a, 0xe8cf8a, 0x8a6a2a, 'vertical', [3, 4.5],
    'Neda dret i s\'agafa a les fulles amb la cua. El mascle és qui porta els ous a la bossa ventral.'),
  L('cavallet_xato', 'Cavallet de mar xato', 'Hippocampus hippocampus', 'posidonia', 'seahorse', 0.12, 0x8a5a3a, 0xc08a5a, 0x5a3a22, 'vertical', [3, 4.5],
    'De morro curt i colors terrosos: es camufla entre les fulles i la sorra de les clarianes.'),
  L('agulla', 'Agulla', 'Syngnathus acus', 'posidonia', 'pipe', 0.35, 0x8fae5a, 0xd8e0a0, 0x5a7a3a, 'vertical', [3, 4.5],
    'Parenta dels cavallets: llarga i prima com una fulla de posidònia, s\'hi amaga en vertical.'),
  L('salpa_viva', 'Salpa', 'Sarpa salpa', 'posidonia', 'fusiform', 0.3, 0xa7b4bd, 0xe6ebee, 0xf2c23a, 'school', [1.5, 4],
    'Herbívora: pastura en bancs sobre les fulles de posidònia. Les seves ratlles daurades brillen amb el sol.'),
  L('oblada_viva', 'Oblada', 'Oblada melanura', 'posidonia', 'fusiform', 0.25, 0x9fb3bf, 0xe8eef0, 0x2b3540, 'school', [1, 3.5],
    'Té una taca negra a la cua i neda en bancs a mitja aigua, sempre atenta.'),
  L('juliola_viva', 'Juliola', 'Coris julis', 'posidonia', 'slim', 0.18, 0xe0733a, 0xf6c27a, 0x2f7fb0, 'cruise', [2, 4.5],
    'Un dels peixos més acolorits del Maresme. Neteja paràsits d\'altres peixos i de nit dorm colgada a la sorra.'),
  L('fradi', 'Fradí', 'Thalassoma pavo', 'posidonia', 'slim', 0.18, 0x3aa88a, 0x9fe0c0, 0x2f6fc0, 'cruise', [1.5, 4],
    'Verd i blau elèctric: és un làbrid d\'aigües càlides que cada vegada es veu més a la costa catalana.'),
  L('orada_viva', 'Orada', 'Sparus aurata', 'posidonia', 'deep', 0.4, 0xb8c2c8, 0xeef1f2, 0xd9a52a, 'cruise', [2.5, 4.5],
    'Té una cella daurada entre els ulls. Ve a la praderia a menjar petxines i crancs.'),

  // ---------- Fons de sorra (Premià) ----------
  L('llenguado_viu', 'Llenguado', 'Solea solea', 'sorra', 'flat', 0.3, 0x9a7a52, 0xe8d8b8, 0x6a5232, 'bottom', [4, 5],
    'Peix pla que neda de costat i té els dos ulls al mateix costat del cos. S\'enterra a la sorra.'),
  L('taco', 'Tacó', 'Bothus podas', 'sorra', 'flat', 0.2, 0xb59a6a, 0xeadcc0, 0x3a7fa0, 'bottom', [4, 5],
    'Pla i pigallat amb taques blavoses: canvia de color per confondre\'s amb el fons.'),
  L('aranya', 'Aranya blanca', 'Trachinus draco', 'sorra', 'slim', 0.3, 0xc0b08a, 0xf2ead2, 0x3a3a5a, 'bottom', [4, 5],
    'Viu colgada a la sorra amb els ulls a fora. Té espines verinoses a l\'aleta: es mira, no es toca!'),
  L('cabot', 'Cabot d\'arena', 'Gobius geniporus', 'sorra', 'goby', 0.14, 0xb8a888, 0xe8e0c8, 0x6a5a42, 'bottom', [3.5, 5],
    'Petit gòbid que reposa a la sorra sobre les aletes ventrals, a punt per saltar.'),
  L('moll_viu', 'Moll de roca', 'Mullus surmuletus', 'sorra', 'fusiform', 0.25, 0xe86a5a, 0xfbd9b0, 0xf2b33d, 'cruise', [3, 5],
    'Remena la sorra amb dos barbellons sota la boca per trobar menjar.'),

  // ---------- Fons de roca (Balís) ----------
  L('congre', 'Congre', 'Conger conger', 'roca', 'eel', 1.4, 0x4a5258, 0x8a9298, 0x2a3036, 'crevice', [6.5, 7.5],
    'Una anguila grossa i tranquil·la que passa el dia dins les esquerdes i surt a caçar de nit.'),
  L('murena', 'Murena', 'Muraena helena', 'roca', 'eel', 1.0, 0x5a4232, 0xd8b87a, 0x2a1a12, 'crevice', [6, 7.5],
    'Obre i tanca la boca per respirar, no per amenaçar. Viu amagada als forats de la roca.'),
  L('serra_viu', 'Serrà', 'Serranus cabrilla', 'roca', 'fusiform', 0.22, 0xc0704a, 0xf0d0a8, 0x8a3a2a, 'hover', [3.5, 7],
    'Té ratlles verticals i és curiós: sovint s\'acosta al bussejador.'),
  L('vaca_serrana', 'Vaca serrana', 'Serranus scriba', 'roca', 'fusiform', 0.22, 0xd08a4a, 0xf2dcb0, 0x3a5aa0, 'hover', [3.5, 7],
    'Al cap hi té dibuixos blaus que semblen lletres: d\'aquí el nom científic «scriba».'),
  L('caproig_viu', 'Cap roig', 'Scorpaena scrofa', 'roca', 'scorpion', 0.35, 0xd0503a, 0xf2a888, 0x8a2a1a, 'bottom', [5, 7.5],
    'Camuflat damunt les pedres, s\'espera immòbil que passi una presa.'),
  L('escorpora_viva', 'Escòrpora fosca', 'Scorpaena porcus', 'roca', 'scorpion', 0.22, 0x7a5a3a, 0xc8a878, 0x4a3222, 'bottom', [3.5, 7],
    'Té espines verinoses: el seu color de roca és el millor amagatall.'),
  L('capsigrany', 'Capsigrany', 'Parablennius gattorugine', 'roca', 'goby', 0.18, 0x9a7a4a, 0xd8c098, 0x5a4a2a, 'bottom', [3, 6],
    'Els blènnids no tenen bufeta natatòria: reposen sobre la roca amb cara de pocs amics.'),
  L('tord', 'Tord negre', 'Labrus merula', 'roca', 'slim', 0.3, 0x2f4a5a, 0x5a7a8a, 0x1f2f3a, 'cruise', [3, 6.5],
    'Làbrid robust i fosc que patrulla les roques a prop del fons.'),
  L('mero', 'Mero', 'Epinephelus marginatus', 'roca', 'deep', 0.9, 0x6a4a32, 0xb8946a, 0xe8d8b0, 'hover', [6.5, 7.5],
    'Un gegant tranquil i protegit. Pot viure més de 50 anys a la mateixa cova.'),

  // ---------- Comunitat pelàgica (Arenys) ----------
  L('llobarro_viu', 'Llobarro', 'Dicentrarchus labrax', 'pelagic', 'fusiform', 0.6, 0x9aa8b4, 0xe8eef2, 0x5a6a78, 'cruise', [2, 7],
    'Depredador elegant i ràpid, molt apreciat a la Llotja d\'Arenys.'),
  L('sorell_viu', 'Sorell', 'Trachurus trachurus', 'pelagic', 'fusiform', 0.25, 0x6a9ab0, 0xe0ecf2, 0xf2d24a, 'school', [2, 6],
    'Neda en grans bancs platejats que giren tots alhora.'),
  L('cervia', 'Cèrvia', 'Seriola dumerili', 'pelagic', 'fusiform', 1.1, 0x8aa0a8, 0xe6eef0, 0xd9b84a, 'cruise', [3, 7.5],
    'Gran caràngid amb una franja daurada: fa passades ràpides per mirar-te i marxa.'),
  L('espet', 'Espet', 'Sphyraena sphyraena', 'pelagic', 'slim', 0.5, 0xa8b8c0, 0xeef2f4, 0x6a7a84, 'school', [2.5, 6],
    'Allargat com una fletxa: els espets fan bancs immòbils a mitja aigua.'),
  L('santpere_viu', 'Peix de Sant Pere', 'Zeus faber', 'pelagic', 'tall', 0.4, 0xb8a888, 0xe8dcc0, 0x2a2a2a, 'hover', [6, 8],
    'Molt pla vist de cara i amb una taca negra al costat: s\'acosta a les preses sense que el vegin.'),
  L('ballesta', 'Peix ballesta', 'Balistes capriscus', 'pelagic', 'tall', 0.4, 0x8a8a6a, 0xc8c8a8, 0x4a6a8a, 'hover', [3, 7],
    'Pot bloquejar l\'espina de l\'aleta dorsal com una ballesta per encastar-se a les roques.'),
  L('tremolosa', 'Vaca tremolosa', 'Torpedo marmorata', 'pelagic', 'ray', 0.5, 0x8a6a4a, 0xe8d8c0, 0x5a4232, 'bottom', [7, 8.5],
    'Una rajada que pot fer petites descàrregues elèctriques. Reposa al fons: s\'observa de lluny.'),
  L('dentol_viu', 'Déntol', 'Dentex dentex', 'pelagic', 'deep', 0.7, 0xb08aa0, 0xeedce6, 0x4a6a9a, 'cruise', [4, 8],
    'Gran espàrid de dents fortes que caça a la roca profunda.'),
];

export function getMarine(id) {
  return MARINE.find((m) => m.id === id) || null;
}

/**
 * Zones d'immersió senyalitzades (boia amb la bandera de busseig).
 * `floor`: fondària del fons (m). `clarity`: claredat de l'aigua (1 = cristal·lina).
 * `samples`: mostres que es poden recollir (es reposen cada dia).
 */
export const DIVE_ZONES = [
  {
    id: 'sorra-premia', name: 'Fons de sorra de Premià', habitat: 'sorra', port: 'premia',
    x: 45, z: -455, radius: 38, floor: 4.6, clarity: 0.92,
    species: ['llenguado_viu', 'taco', 'aranya', 'cabot', 'moll_viu', 'oblada_viva'],
    samples: ['petxina', 'petxina', 'sediment', 'petxina'],
  },
  {
    id: 'posidonia-mataro', name: 'Praderia de posidònia de Mataró', habitat: 'posidonia', port: 'mataro',
    x: 150, z: -800, radius: 40, floor: 4.8, clarity: 1,
    sensitive: true, // fondejar fora de la praderia dona bonificació
    species: ['posidonia', 'cavallet_llarg', 'cavallet_xato', 'agulla', 'salpa_viva', 'oblada_viva', 'juliola_viva', 'fradi', 'orada_viva'],
    samples: ['egagropila', 'mostra_aigua', 'egagropila', 'xarxa'],
  },
  {
    id: 'roca-balis', name: 'Fons de roca del Balís', habitat: 'roca', port: 'balis',
    x: 20, z: -1195, radius: 38, floor: 7.4, clarity: 0.88,
    species: ['congre', 'murena', 'serra_viu', 'vaca_serrana', 'caproig_viu', 'escorpora_viva', 'capsigrany', 'tord', 'mero'],
    samples: ['sediment', 'xarxa', 'sediment', 'petxina'],
  },
  {
    id: 'pelagic-arenys', name: 'Aigües obertes d\'Arenys', habitat: 'pelagic', port: 'arenys',
    x: 70, z: -1610, radius: 40, floor: 8.4, clarity: 0.86,
    species: ['llobarro_viu', 'sorell_viu', 'cervia', 'espet', 'santpere_viu', 'ballesta', 'tremolosa', 'dentol_viu'],
    samples: ['xarxa', 'sediment', 'xarxa'],
  },
];

// Jaciments arqueològics (Fase 4): zones d'immersió amagades fins que el sonar o l'enfilació
// del Far amb Les Torretes les revelen (game.state.archaeo.revealed).
for (const site of SITES) DIVE_ZONES.push({ ...site, kind: 'archaeo', hidden: true, samples: [] });

/** Zones visibles des del principi (les boies de la Fase 3). */
export const OPEN_ZONES = DIVE_ZONES.filter((z) => !z.hidden);

export function getDiveZone(id) {
  return DIVE_ZONES.find((z) => z.id === id) || null;
}

/** Zona d'immersió a prop d'un punt (o null). `revealed`: jaciments ja descoberts. */
export function diveZoneAt(x, z, revealed = []) {
  for (const d of DIVE_ZONES) {
    if (d.hidden && !revealed.includes(d.id)) continue;
    if (Math.hypot(x - d.x, z - d.z) < d.radius) return d;
  }
  return null;
}
