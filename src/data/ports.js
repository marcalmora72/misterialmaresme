// Els cinc ports reals del Maresme (S → N) i el tram nord de Calella.
// Dades tècniques: CLAUDE-maresme-3d-v6.md, apartats 3 i 3.2.
// `z`: posició al llarg de la costa (nord = -Z). ~380 m entre ports ≈ 30–45 s de navegació (apartat 3.3).
// `market`: tipus de venda del port; `priceFactor`: multiplicador mitjà sobre el preu base.

export const PORTS = [
  {
    id: 'masnou',
    name: 'Port Masnou',
    short: 'El Masnou',
    town: 'El Masnou (08320)',
    z: 0,
    basinLength: 80,
    basinWidth: 50,
    berths: 1058,
    draft: '5 m',
    draftM: 5,
    maxLength: '22 m',
    identity: "Port inicial d'aprenentatge, amb la tradicional subhasta de peix cantada.",
    market: { kind: 'cantada', label: 'Subhasta cantada', priceFactor: 1.08 },
    character: {
      role: 'Cantador de la subhasta',
      look: 'cantador',
      lines: [
        'Bon dia, patró! Porta peix fresc i el cantarem ben alt.',
        'Aquí al Masnou la subhasta es canta de viva veu, com sempre.',
        'El teu gos ja és famós al moll: sempre arriba content.',
      ],
    },
    style: 'classic',
    habitat: 'Els primers metres i la zona intermareal',
    pool: ['juliola', 'oblada', 'moll', 'salpa', 'sard', 'pagell', 'orada'],
  },
  {
    id: 'premia',
    name: 'Marina Port Premià',
    short: 'Premià de Mar',
    town: 'Premià de Mar (08330), a 11 km de Barcelona',
    z: -380,
    basinLength: 72,
    basinWidth: 46,
    berths: 554,
    draft: '6 m (bocana)',
    draftM: 6,
    maxLength: '30 m',
    identity: 'Port tranquil, modern i ampliat, amb la primera drassana d\'ampliació i zona comercial a peu de moll.',
    market: { kind: 'moll', label: 'Venda al moll', priceFactor: 0.88 },
    character: {
      role: "Mestra d'aixa de la drassana",
      look: 'mestra',
      lines: [
        'Benvingut a Premià! Aquí fem créixer les barques sense pressa.',
        'Amb una bodega gran, cada sortida rendeix el doble.',
        'Les botigues del moll compren peix tot el dia, encara que paguen una mica menys.',
      ],
    },
    style: 'modern',
    habitat: 'Fons de sorra',
    pool: ['llenguado', 'moll', 'oblada', 'sard', 'juliola'],
  },
  {
    id: 'mataro',
    name: 'Port de Mataró',
    short: 'Mataró',
    town: 'Mataró (08301), capital del Maresme',
    z: -770,
    basinLength: 100,
    basinWidth: 56,
    berths: 1080,
    draft: '4–7 m',
    draftM: 5.5,
    maxLength: '30 m',
    identity: 'Hub central i científic, amb accés directe a la praderia de posidònia oceànica.',
    market: { kind: 'mercat', label: 'Mercat del peix', priceFactor: 0.97 },
    character: {
      role: 'Biòloga de Mataró',
      look: 'biologa',
      lines: [
        'Hola! Davant del port hi ha una gran praderia de posidònia oceànica.',
        'La posidònia és una planta marina, no una alga: té arrels, tiges i fulles.',
        'Hem marcat la praderia amb boies grogues: és zona protegida, no s\'hi pesca.',
      ],
    },
    style: 'hub',
    habitat: 'Praderies de posidònia',
    pool: ['salpa', 'oblada', 'sard', 'juliola', 'pagell'],
  },
  {
    id: 'balis',
    name: 'Port Balís',
    short: 'Sant Andreu de Llavaneres',
    town: 'Sant Andreu de Llavaneres (08392)',
    z: -1150,
    basinLength: 80,
    basinWidth: 50,
    berths: 764,
    draft: '6 m',
    draftM: 6,
    maxLength: '30 m',
    identity: 'Node de vela i proves nàutiques (MedSailing Eurocup, Dragonera, Trofeu Cornudella).',
    market: null, // port esportiu: no hi ha llotja
    character: {
      role: 'Patrona de regates',
      look: 'regates',
      lines: [
        'Al Balís hi ha més veles que xarxes! Mira com entrenen els velers.',
        'Un motor silenciós et farà arribar més lluny i espantarà menys els peixos.',
        'Diuen que al fons, entre Vilassar i Arenys, hi dormen àmfores romanes…',
      ],
    },
    style: 'sail',
    habitat: 'Fons de roca',
    pool: ['caproig', 'escorpora', 'serra', 'sard', 'pagell'],
  },
  {
    id: 'arenys',
    name: "Port d'Arenys de Mar",
    short: 'Arenys de Mar',
    town: 'Arenys de Mar (08350), nord del Maresme',
    z: -1520,
    basinLength: 76,
    basinWidth: 48,
    berths: 428,
    draft: '4–8 m',
    draftM: 6,
    maxLength: '24 m',
    identity: 'Flota pesquera tradicional: les barques arriben a la tarda seguides de gavines.',
    market: { kind: 'electronica', label: 'Llotja · subhasta electrònica', priceFactor: 1.3, opensAt: 16, closesAt: 18.5 },
    character: {
      role: 'Subhastadora de la Llotja',
      look: 'subhastadora',
      lines: [
        "La subhasta electrònica de la Llotja d'Arenys obre a les 16:00 en punt.",
        'Aquí el peix es paga bé: els compradors venen de tot el Maresme.',
        'Si arribes d\'hora, pots esperar al moll: et guardo lloc a la cua.',
      ],
    },
    style: 'fishing',
    habitat: 'Comunitat pelàgica i roca profunda',
    pool: ['llobarro', 'dentol', 'sorell', 'santpere', 'pagell'],
  },
];

// Tram nord: no hi ha port, només fites de navegació.
export const LANDMARKS = [
  {
    id: 'far',
    name: 'Far de Calella',
    detail: 'Construït el 1859, amb un abast de 35 km.',
    x: -46,
    z: -1915,
  },
  {
    id: 'torretes',
    name: 'Les Torretes',
    detail: 'Torres del telègraf òptic del segle XIX entre Barcelona i Girona.',
    x: -150,
    z: -1975,
  },
];

export const CALELLA = {
  name: 'Calella',
  z: -1930,
  detail: 'Barri de pescadors de cases pastel, suquet de peix i la Festa del Carme al juny.',
  pool: ['caproig', 'llobarro', 'dentol', 'serra', 'escorpora'],
};

export function getPort(id) {
  return PORTS.find((p) => p.id === id) || null;
}
