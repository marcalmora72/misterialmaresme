// Arqueologia subaquàtica sense terror (Fase 4).
// Font: CLAUDE-maresme-3d-v6.md, apartat 5.1. Àmfores romanes Pascual 1 i Dressel al fons entre
// Vilassar de Mar i Arenys de Mar, i tres derelictes mediterranis tractats com a càpsules del temps
// (procés del MAC: investigació, inventari, protecció i restauració «des de la superfície»).
// Els derelictes no es desmunten mai: s'escanegen in situ i només es recullen peces soltes.

/**
 * Jaciments: zones d'immersió amagades. `reveal`: 'sonar' (el sonar de la barca les detecta)
 * o 'alignment' (enfilació del Far de Calella amb Les Torretes).
 * `wreck`: tipus de derelicte (world/models.js → buildWreck) o null si només hi ha àmfores escampades.
 */
export const SITES = [
  {
    id: 'amfores-vilassar', name: "Camp d'àmfores de Vilassar", habitat: 'sorra', port: 'premia',
    x: 100, z: -600, radius: 34, floor: 6.2, clarity: 0.9, reveal: 'sonar', wreck: null,
    era: 'Segle I aC',
    species: ['llenguado_viu', 'oblada_viva', 'cabot', 'aranya'],
    features: ['amfora_pascual', 'cep_plom', 'camp_dispers'],
    pieces: ['coll_pascual', 'tap_ceramica'],
  },
  {
    id: 'nau-romana', name: 'Nau romana de Caldes', habitat: 'sorra', port: 'balis',
    x: 120, z: -1330, radius: 34, floor: 7.2, clarity: 0.88, reveal: 'sonar', wreck: 'romana',
    era: 'Segle I aC',
    species: ['oblada_viva', 'serra_viu', 'sorell_viu', 'escorpora_viva'],
    features: ['amfora_dressel', 'mortasa_espiga', 'llast'],
    pieces: ['nansa_dressel', 'llantia'],
  },
  {
    id: 'llaut-arenys', name: "Llaüt de vela llatina d'Arenys", habitat: 'roca', port: 'arenys',
    x: 150, z: -1690, radius: 34, floor: 8.2, clarity: 0.86, reveal: 'sonar', wreck: 'llaut',
    era: 'Segle XVIII',
    species: ['congre', 'serra_viu', 'tord', 'sorell_viu'],
    features: ['quilla_quadernes', 'fogo', 'arpeu'],
    pieces: ['plat_vidrat', 'escandall'],
  },
  {
    id: 'berganti-calella', name: 'Bergantí-goleta de Calella', habitat: 'roca', port: 'arenys',
    x: 127, z: -1815, radius: 34, floor: 7.8, clarity: 0.9, reveal: 'alignment', wreck: 'berganti',
    era: 'Segle XIX',
    species: ['murena', 'caproig_viu', 'dentol_viu', 'santpere_viu'],
    features: ['folre_coure', 'molinet', 'campana'],
    pieces: ['pipa_fang', 'ampolla_vidre'],
  },
];

/** Elements que s'escanegen in situ (inventari arqueològic). `roman`: compta per a la ruta del vi. */
export const FEATURES = {
  amfora_pascual: {
    name: 'Àmfores Pascual 1', kind: 'amphora', model: 'pascual', key: true,
    text: 'Àmfora de vi feta als forns de la costa laietana, el Maresme romà. Coll alt i vora recta: per això es reconeix.',
  },
  cep_plom: {
    name: "Cep de plom d'una àncora", kind: 'anchor', model: 'cep',
    text: "La fusta de l'àncora romana ha desaparegut; el contrapès de plom continua al fons on va caure.",
  },
  camp_dispers: {
    name: 'Fragments escampats', kind: 'shards', model: 'shards',
    text: "Trossos d'àmfora escampats pel corrent: una nau en va perdre part de la càrrega en passar.",
  },
  amfora_dressel: {
    name: 'Àmfores Dressel 1', kind: 'amphora', model: 'dressel', key: true,
    text: "Àmfora de vi italiana, de cos llarg i peu en punta per estibar-les en files dins la bodega.",
  },
  mortasa_espiga: {
    name: 'Buc de mortassa i espiga', kind: 'hull', model: 'hull',
    text: "Construcció naval romana: les taules del buc s'encaixen amb mortasses i espigues de fusta abans de posar-hi les quadernes.",
  },
  llast: {
    name: 'Pedres de llast', kind: 'ballast', model: 'ballast',
    text: 'Pedres al fons de la bodega per fer la nau estable quan anava poc carregada.',
  },
  quilla_quadernes: {
    name: 'Quilla i quadernes', kind: 'hull', model: 'hull',
    text: "Primer l'esquelet i després el folre: com encara fan els mestres d'aixa a les drassanes del Maresme.",
  },
  fogo: {
    name: 'Fogó de bord', kind: 'galley', model: 'stove',
    text: 'Una caixa amb maons i sorra per cuinar a bord sense calar foc a la barca: vida quotidiana dels mariners.',
  },
  arpeu: {
    name: 'Arpeu de ferro', kind: 'anchor', model: 'grapnel',
    text: 'Àncora petita de quatre braços, típica de les barques de vela llatina que feien cabotatge per la costa.',
  },
  folre_coure: {
    name: 'Folre de coure', kind: 'hull', model: 'hull',
    text: 'Planxes de coure clavades al buc per protegir la fusta del corc de mar. Avui són verdes de pàtina.',
  },
  molinet: {
    name: "Molinet de l'àncora", kind: 'windlass', model: 'windlass',
    text: "Tambor de fusta per hissar l'àncora a força de braços: es necessitava tota la tripulació.",
  },
  campana: {
    name: 'Campana de bord', kind: 'bell', model: 'bell',
    text: 'Marcava els torns de guàrdia i avisava en dies de boira, quan el far de Calella no es veia.',
  },
};

/** Peces soltes que es poden recollir i lliurar a l'Arqueòleg (es guarden a la bodega). */
export const PIECES = {
  coll_pascual: { roman: true },
  tap_ceramica: { roman: true },
  nansa_dressel: { roman: true },
  llantia: { roman: true },
  plat_vidrat: {},
  escandall: {},
  pipa_fang: {},
  ampolla_vidre: {},
};

export const HULL_FEATURES = Object.keys(FEATURES).filter((id) => FEATURES[id].kind === 'hull');

export function getSite(id) {
  return SITES.find((s) => s.id === id) || null;
}

/** Jaciment on hi ha aquesta peça (o aquest element). */
export function siteOf(id) {
  return SITES.find((s) => s.pieces.includes(id) || s.features.includes(id)) || null;
}
