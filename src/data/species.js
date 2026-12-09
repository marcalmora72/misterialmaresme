// Espècies capturables a la Fase 1 (Port Masnou: primers metres i zona intermareal).
// Dades d'hàbitat: CLAUDE-maresme-3d-v6.md, apartats 3.2 i 4.2.
// `shape`: forma a la graella de càrrega ('1' = quadre ocupat). El cap del peix mira a l'esquerra.
// `colors`: paleta per al dibuix estilitzat (cos, ventre, aleta/ratlla).

export const SPECIES = {
  juliola: {
    id: 'juliola',
    name: 'Juliola',
    latin: 'Coris julis',
    habitat: 'Praderies i roca',
    shape: ['11'],
    price: 9,
    weight: 24,
    colors: { body: '#e0733a', belly: '#f6c27a', accent: '#2f7fb0', stripe: true },
  },
  oblada: {
    id: 'oblada',
    name: 'Oblada',
    latin: 'Oblada melanura',
    habitat: 'Praderies i fons rocós',
    shape: ['11'],
    price: 11,
    weight: 20,
    colors: { body: '#9fb3bf', belly: '#e8eef0', accent: '#2b3540', spot: true },
  },
  moll: {
    id: 'moll',
    name: 'Moll de roca',
    latin: 'Mullus surmuletus',
    habitat: 'Fons de sorra',
    shape: ['11'],
    price: 14,
    weight: 14,
    colors: { body: '#e86a5a', belly: '#fbd9b0', accent: '#f2b33d', stripe: true },
  },
  salpa: {
    id: 'salpa',
    name: 'Salpa',
    latin: 'Sarpa salpa',
    habitat: 'Praderies de posidònia',
    shape: ['111'],
    price: 10,
    weight: 16,
    colors: { body: '#a7b6a0', belly: '#eef0dc', accent: '#e8c446', stripe: true },
  },
  sard: {
    id: 'sard',
    name: 'Sard',
    latin: 'Diplodus sargus',
    habitat: 'Praderies i fons rocós',
    shape: ['111'],
    price: 15,
    weight: 14,
    colors: { body: '#b9c3c8', belly: '#f1f3f2', accent: '#3a434a', bands: true },
  },
  pagell: {
    id: 'pagell',
    name: 'Pagell',
    latin: 'Pagellus erythrinus',
    habitat: 'Praderies i fons rocós',
    shape: ['11', '11'],
    price: 19,
    weight: 8,
    colors: { body: '#ee9a9a', belly: '#fde3d6', accent: '#d65d6a' },
  },
  orada: {
    id: 'orada',
    name: 'Orada',
    latin: 'Sparus aurata',
    habitat: 'Primers metres',
    shape: ['111', '111'],
    price: 28,
    weight: 8,
    colors: { body: '#c9cdb8', belly: '#f4f1e2', accent: '#e2b23a', goldBrow: true },
  },
  llenguado: {
    id: 'llenguado',
    name: 'Llenguado',
    latin: 'Solea solea',
    habitat: 'Fons de sorra',
    shape: ['11', '11'],
    price: 22,
    weight: 12,
    colors: { body: '#b79a72', belly: '#e9dcc0', accent: '#7d6243', spot: true },
  },
  caproig: {
    id: 'caproig',
    name: 'Cap roig',
    latin: 'Scorpaena scrofa',
    habitat: 'Fons de roca',
    shape: ['11', '11'],
    price: 26,
    weight: 12,
    colors: { body: '#d9503a', belly: '#f6b48a', accent: '#a5301f', bands: true },
  },
  escorpora: {
    id: 'escorpora',
    name: 'Escòrpora fosca',
    latin: 'Scorpaena porcus',
    habitat: 'Fons de roca',
    shape: ['11'],
    price: 15,
    weight: 18,
    colors: { body: '#8a5a3c', belly: '#d8b08a', accent: '#5a3420', bands: true },
  },
  serra: {
    id: 'serra',
    name: 'Serrà',
    latin: 'Serranus cabrilla',
    habitat: 'Fons de roca',
    shape: ['11'],
    price: 13,
    weight: 20,
    colors: { body: '#c98a5a', belly: '#f2d9b4', accent: '#6a8fb0', stripe: true },
  },
  sorell: {
    id: 'sorell',
    name: 'Sorell',
    latin: 'Trachurus trachurus',
    habitat: 'Comunitat pelàgica',
    shape: ['11'],
    price: 10,
    weight: 22,
    colors: { body: '#7f9fb4', belly: '#eef3f5', accent: '#3d5a6c', stripe: true },
  },
  llobarro: {
    id: 'llobarro',
    name: 'Llobarro',
    latin: 'Dicentrarchus labrax',
    habitat: 'Comunitat pelàgica',
    shape: ['1111'],
    price: 32,
    weight: 12,
    colors: { body: '#9aa9b3', belly: '#f2f4f4', accent: '#4d5c66' },
  },
  dentol: {
    id: 'dentol',
    name: 'Déntol',
    latin: 'Dentex dentex',
    habitat: 'Praderies i fons rocós',
    shape: ['111', '111'],
    price: 38,
    weight: 8,
    colors: { body: '#c2a6a8', belly: '#f3e7e2', accent: '#5f86b0', spot: true },
  },
  santpere: {
    id: 'santpere',
    name: 'Peix de Sant Pere',
    latin: 'Zeus faber',
    habitat: 'Comunitat pelàgica',
    shape: ['11', '11'],
    price: 34,
    weight: 8,
    colors: { body: '#a9a08a', belly: '#e6e0cc', accent: '#2a2a2a', spot: true },
  },

  // ---------- Mostres de busseig (Fase 3): no són peixos; les compra la Biòloga de Mataró ----------
  petxina: {
    id: 'petxina', kind: 'sample', name: 'Petxina buida', latin: 'Closca de bivalve (sense animal)',
    habitat: 'Fons de sorra', shape: ['1'], price: 5, weight: 0,
    colors: { body: '#f2dcc0', belly: '#fff4e6', accent: '#d9a87a' }, icon: 'shell',
  },
  sediment: {
    id: 'sediment', kind: 'sample', name: 'Mostra de sediment', latin: 'Tub de sorra i llim del fons',
    habitat: 'Sorra i roca', shape: ['1', '1'], price: 8, weight: 0,
    colors: { body: '#c9a56a', belly: '#e8d6b0', accent: '#8fb8c8' }, icon: 'tube',
  },
  egagropila: {
    id: 'egagropila', kind: 'sample', name: 'Egagròpila de posidònia', latin: 'Bola de fibres de fulles mortes',
    habitat: 'Praderies de posidònia', shape: ['1'], price: 7, weight: 0,
    colors: { body: '#8a6a3a', belly: '#b8945a', accent: '#5a4222' }, icon: 'ball',
  },
  mostra_aigua: {
    id: 'mostra_aigua', kind: 'sample', name: "Mostra d'aigua", latin: 'Ampolla per mesurar la claredat',
    habitat: 'Praderies de posidònia', shape: ['1', '1'], price: 9, weight: 0,
    colors: { body: '#bfe6ee', belly: '#e8f8fb', accent: '#3a8fb0' }, icon: 'bottle',
  },
  xarxa: {
    id: 'xarxa', kind: 'sample', name: 'Tros de xarxa perduda', latin: 'Residu retirat del fons (neteja)',
    habitat: 'Roca i aigües obertes', shape: ['11', '11'], price: 16, weight: 0,
    colors: { body: '#5a8a8a', belly: '#9fc8c0', accent: '#2a4a4a' }, icon: 'net',
  },

  // ---------- Peces arqueològiques (Fase 4): no es venen; es lliuren a l'Arqueòleg del Port Balís ----------
  coll_pascual: {
    id: 'coll_pascual', kind: 'artifact', name: "Coll d'àmfora Pascual 1", latin: 'Ceràmica laietana · s. I aC',
    habitat: "Camp d'àmfores de Vilassar", shape: ['1', '1'], price: 20, weight: 0,
    colors: { body: '#c8734a', belly: '#e0a27a', accent: '#8a4a2a' }, icon: 'neck',
  },
  tap_ceramica: {
    id: 'tap_ceramica', kind: 'artifact', name: "Tap d'àmfora", latin: 'Disc de ceràmica · s. I aC',
    habitat: "Camp d'àmfores de Vilassar", shape: ['1'], price: 12, weight: 0,
    colors: { body: '#b8683e', belly: '#d89a6a', accent: '#7a3e22' }, icon: 'disc',
  },
  nansa_dressel: {
    id: 'nansa_dressel', kind: 'artifact', name: "Nansa d'àmfora Dressel 1", latin: 'Ceràmica itàlica · s. I aC',
    habitat: 'Nau romana de Caldes', shape: ['1', '1'], price: 20, weight: 0,
    colors: { body: '#c98a5a', belly: '#e6b48a', accent: '#8a5434' }, icon: 'handle',
  },
  llantia: {
    id: 'llantia', kind: 'artifact', name: "Llàntia d'oli", latin: 'Llum de bord romà · s. I aC',
    habitat: 'Nau romana de Caldes', shape: ['1'], price: 18, weight: 0,
    colors: { body: '#b87a4a', belly: '#d8a070', accent: '#6a3a1a' }, icon: 'lamp',
  },
  plat_vidrat: {
    id: 'plat_vidrat', kind: 'artifact', name: 'Plat de ceràmica vidrada', latin: 'Vaixella de bord · s. XVIII',
    habitat: "Llaüt de vela llatina d'Arenys", shape: ['11'], price: 15, weight: 0,
    colors: { body: '#e8d8a8', belly: '#fff4d6', accent: '#3a6a9a' }, icon: 'plate',
  },
  escandall: {
    id: 'escandall', kind: 'artifact', name: 'Escandall de plom', latin: 'Pes per sondar el fons · s. XVIII',
    habitat: "Llaüt de vela llatina d'Arenys", shape: ['1'], price: 14, weight: 0,
    colors: { body: '#8a9098', belly: '#b8bec6', accent: '#4a5058' }, icon: 'lead',
  },
  pipa_fang: {
    id: 'pipa_fang', kind: 'artifact', name: 'Pipa de fang', latin: 'Objecte personal · s. XIX',
    habitat: 'Bergantí-goleta de Calella', shape: ['1'], price: 12, weight: 0,
    colors: { body: '#efe6d6', belly: '#fffaf0', accent: '#a8988a' }, icon: 'pipe',
  },
  ampolla_vidre: {
    id: 'ampolla_vidre', kind: 'artifact', name: 'Ampolla de vidre bufat', latin: 'Vidre fosc · s. XIX',
    habitat: 'Bergantí-goleta de Calella', shape: ['1', '1'], price: 16, weight: 0,
    colors: { body: '#2f6a4a', belly: '#5a9a7a', accent: '#1a3a2a' }, icon: 'bottle',
  },
};

export const MASNOU_POOL = ['juliola', 'oblada', 'moll', 'salpa', 'sard', 'pagell', 'orada'];

export const isSample = (id) => SPECIES[id]?.kind === 'sample';
export const isArtifact = (id) => SPECIES[id]?.kind === 'artifact';
/** Només el peix es ven a les llotges (les mostres i les peces arqueològiques no). */
export const isFish = (id) => !!SPECIES[id] && !SPECIES[id].kind;

export function getSpecies(id) {
  return SPECIES[id] || null;
}
