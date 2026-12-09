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
};

export const MASNOU_POOL = ['juliola', 'oblada', 'moll', 'salpa', 'sard', 'pagell', 'orada'];

export function getSpecies(id) {
  return SPECIES[id] || null;
}
