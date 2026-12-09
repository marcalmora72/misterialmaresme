// Quadern de Bitàcora (Fase 4): tres misteris reals i les pistes que els resolen.
// Font: CLAUDE-maresme-3d-v6.md, apartat 5.2 (inspirat en *Return of the Obra Dinn*).
// Cada misteri té tres camps: Ubicació / Port, Evidència observada i Causa / Explicació.
// Les opcions de cada camp són comunes als tres misteris i s'obren quan el jugador troba pistes
// al món; algunes són pistes falses plausibles. Només es confirma un trio sencer (3 encerts alhora).

export const MYSTERIES = [
  {
    id: 'alguer',
    title: "L'alguer protector",
    question: "Per què la platja de Mataró perd sorra i l'aigua surt tèrbola després dels temporals?",
    answer: { loc: 'mataro', ev: 'e_terbola', cause: 'c_posidonia' },
    solvedText: "La praderia de posidònia oceànica fa de barrera natural: les fulles calmen l'onatge i les arrels fixen la sorra. Si es malmet, la platja queda desprotegida.",
  },
  {
    id: 'vi',
    title: 'La ruta del vi',
    question: "Per què hi ha tantes àmfores al fons entre Vilassar de Mar i Arenys de Mar?",
    answer: { loc: 'vilassar_arenys', ev: 'e_amfores', cause: 'c_ruta' },
    solvedText: "Fa dos mil anys, el vi del Maresme sortia en àmfores Pascual 1 cap a la Gàl·lia i Roma, i les naus portaven Dressel 1 d'Itàlia. El fons guarda la memòria d'aquesta ruta comercial.",
  },
  {
    id: 'nord',
    title: 'Senyals del nord',
    question: 'Com es guiaven i es comunicaven els mariners al tram de Calella?',
    answer: { loc: 'calella', ev: 'e_enfilacio', cause: 'c_telegraf' },
    solvedText: "El Far de Calella (1859) i Les Torretes, el telègraf òptic del segle XIX entre Barcelona i Girona, formaven una xarxa de senyals: alinear-los servia per orientar-se i per trobar llocs del mar.",
  },
];

export const FIELDS = [
  { id: 'loc', label: 'Ubicació / Port' },
  { id: 'ev', label: 'Evidència observada' },
  { id: 'cause', label: 'Causa / Explicació' },
];

/** Ubicacions possibles (els ports s'obren en descobrir-los; els trams, amb les troballes). */
export const LOCATIONS = [
  { id: 'masnou', name: 'Port Masnou' },
  { id: 'premia', name: 'Marina Port Premià' },
  { id: 'mataro', name: 'Port de Mataró' },
  { id: 'vilassar_arenys', name: 'Tram Vilassar de Mar – Arenys de Mar' },
  { id: 'balis', name: 'Port Balís' },
  { id: 'arenys', name: "Port d'Arenys de Mar" },
  { id: 'calella', name: 'Tram nord de Calella' },
];

/**
 * Pistes. `field`: camp del quadern on apareix (ev / cause) o 'note' (només al diari).
 * `source`: qui o què te la dona (es mostra al diari del quadern). `start`: oberta des del principi.
 */
export const CLUES = {
  // ---- Evidències ----
  e_terbola: { field: 'ev', text: 'Aigua tèrbola i sorra erosionada prop de la platja', source: 'Biòloga de Mataró: «Després dels temporals, la mostra d\'aigua surt tèrbola i la platja perd sorra.»' },
  e_xarxa: { field: 'ev', text: 'Trossos de xarxa perduda enganxats al fons', source: 'Has retirat una xarxa perduda del fons.' },
  e_amfores: { field: 'ev', text: 'Restes d\'àmfores romanes Pascual 1 i Dressel', source: "Has escanejat àmfores Pascual 1 i Dressel 1 al fons." },
  e_quadernes: { field: 'ev', text: "Quadernes i folre d'un vaixell enfonsat", source: "Has inventariat el buc d'un derelicte." },
  e_raig: { field: 'ev', text: 'El raig del far arriba a 35 km mar endins', source: 'Fita: el Far de Calella (1859), amb 35 km d\'abast.' },
  e_enfilacio: { field: 'ev', text: 'Alineació visual entre el Far de Calella i Les Torretes', source: 'Des del mar, has vist el Far de Calella tapant Les Torretes.' },
  // ---- Causes / explicacions ----
  c_marees: { field: 'cause', text: 'Les grans marees del Mediterrani', source: 'Una dita de moll (el Mediterrani gairebé no té marea…)', start: true },
  c_posidonia: { field: 'cause', text: 'Pèrdua o alteració de la barrera natural de posidònia oceànica', source: 'Enciclopèdia: la posidònia és una planta marina que frena l\'onatge i fixa la sorra.' },
  c_naufragi: { field: 'cause', text: 'Un sol naufragi recent durant un temporal', source: 'Primera impressió davant d\'un derelicte.' },
  c_ruta: { field: 'cause', text: 'Antiga ruta comercial marítima romana', source: "Arqueòleg del Port Balís: «El vi laietà viatjava en àmfores per tot el Mediterrani.»" },
  c_telegraf: { field: 'cause', text: 'Xarxa històrica de comunicació òptica (s. XIX) i guia de navegació', source: 'Fita: Les Torretes, telègraf òptic del segle XIX entre Barcelona i Girona.' },
  // ---- Notes del diari (no són opcions) ----
  n_berganti: { field: 'note', text: 'Un bergantí perdut a Calella', source: "Arqueòleg: «Un diari de bord del 1860 diu: \"Quan el Far tapa Les Torretes, mar endins a uns 200 m del far, hi dorm el bergantí\".»" },
  n_sonar: { field: 'note', text: 'Ecos al fons', source: 'El sonar de la barca detecta restes al fons entre Vilassar i Arenys.' },
};

export function getMystery(id) {
  return MYSTERIES.find((m) => m.id === id) || null;
}
