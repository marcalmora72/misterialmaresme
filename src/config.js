// Valors ajustables del joc (TUNING). Tots els números de ritme i economia viuen aquí.
// Referència: CLAUDE-maresme-3d-v6.md, apartat 3.3 (partida de ~20 minuts).

export const TUNING = {
  save: {
    key: 'misteris-maresme:save:v1',
    backupKey: 'misteris-maresme:save:v1:backup',
    version: 1,
    // Desat periòdic de la posició de la barca (la resta es desa a cada acció).
    positionIntervalSec: 5,
  },

  // 1 unitat del món ≈ 1 metre.
  boat: {
    // Velocitat màxima pensada perquè a la Fase 2 hi hagi 30–45 s entre ports (~300–400 m).
    maxSpeed: 10,          // m/s endavant
    maxReverse: 3.5,       // m/s enrere
    accel: 4.2,            // m/s² amb gas a fons
    drag: 0.55,            // fricció proporcional a la velocitat (planeja suau quan deixes anar)
    turnRate: 1.15,        // rad/s a velocitat de creuer
    minTurnFactor: 0.35,   // capacitat de gir a velocitat zero (el timó necessita una mica de flux)
    turnSmoothing: 5,      // suavitat de la resposta del timó
    radius: 3.2,           // radi de col·lisió
    draft: 1.1,            // calat de la barca (m): per sota d'això toca fons
    bounce: 0.25,          // quanta velocitat conserva en un topada suau
    bobSpring: 9,          // rigidesa de la flotació
    bobDamping: 4.5,
  },

  camera: {
    distance: 17,
    minDistance: 9,
    maxDistance: 34,
    height: 6.5,
    pitchMin: 0.08,
    pitchMax: 1.15,
    defaultPitch: 0.42,
    defaultYawOffset: 0.42, // una mica de costat: així es veu el gos a la proa
    followLerp: 4,
    autoRecenterAfterSec: 2.5,
  },

  water: {
    size: 900,
    segments: 150,
  },

  // Món de la Fase 1: només el Port Masnou i el seu tram de mar.
  // Eix: nord = -Z, la costa queda a l'oest (-X) i el mar obert a l'est (+X).
  world: {
    seaLimitX: 340,        // més enllà, un corrent suau et retorna cap a la costa
    northLimitZ: -2150,    // passat Calella
    southLimitZ: 260,
  },

  port: {
    id: 'masnou',
    name: 'Port Masnou',
    dockRadius: 20,        // distància per poder amarrar
    maxDockSpeed: 4.5,     // m/s: cal arribar a poc a poc per amarrar
  },

  fishing: {
    minDistanceFromMooring: 55, // no es pesca dins la dàrsena
    maxSpeedToCast: 1.6,        // cal estar gairebé aturat
    biteMinSec: 1.4,
    biteMaxSec: 3.2,
    reactWindowSec: 1.8,        // temps generós per estirar quan pica
    pendingMax: 1,              // la captura nova s'ha de col·locar abans de tornar a pescar
  },

  // Bodega: nivells de la graella (es comença petita, com diu el Nivell 1).
  // `port`: drassana on es pot comprar cada ampliació.
  cargo: {
    levels: [
      { cols: 5, rows: 4, cost: 0, label: 'Bodega petita', port: 'masnou' },
      { cols: 5, rows: 5, cost: 70, label: 'Bodega ampliada', port: 'masnou' },
      { cols: 6, rows: 5, cost: 140, label: 'Bodega gran', port: 'premia' },
    ],
  },

  // Millores de l'embarcació (Fase 2) i equip de busseig (Fase 3).
  upgrades: {
    motor: {
      id: 'motor',
      name: 'Motor silenciós',
      port: 'balis',
      cost: 220,
      speedFactor: 1.25,   // +25 % de velocitat màxima
      biteFactor: 0.7,     // els peixos piquen abans (fa menys soroll)
      text: 'Més velocitat per arribar lluny i menys soroll: els peixos piquen abans.',
    },
    // ---- Equip de busseig (Fase 3, apartat 3.3) ----
    kit: {
      id: 'kit', name: 'Equip de busseig i escàner', port: 'premia', cost: 80,
      text: "Ampolla d'oxigen bàsica (50 s) i escàner submarí no letal. Permet bussejar a les boies de busseig.",
    },
    aletes: {
      id: 'aletes', name: 'Aletes', port: 'mataro', cost: 70, requires: 'kit', swimFactor: 1.4,
      text: 'Nedes un 40 % més de pressa per moure\'t amb agilitat per l\'alguer.',
    },
    neopre: {
      id: 'neopre', name: 'Neoprè', port: 'mataro', cost: 80, requires: 'kit', maxDepth: 9,
      text: 'Abric tèrmic per baixar dels 5 m fins als fons de roca i aigües obertes (fins a 9 m).',
    },
    ampolla: {
      id: 'ampolla', name: "Ampolla d'oxigen avançada", port: 'arenys', cost: 160, requires: 'kit', oxygenSec: 105,
      text: "Immersions de 105 segons per inspeccionar els fons més llunyans d'Arenys.",
    },
    // ---- Fase 4 ----
    sonar: {
      id: 'sonar', name: 'Sonar de la barca', port: 'balis', cost: 150,
      text: 'Emet un senyal (tecla N o botó «Sonar») i detecta restes al fons a 150 m: àmfores i derelictes.',
    },
  },

  // Sonar (Fase 4): el senyal s'expandeix des de la barca i revela els jaciments a l'abast.
  sonar: {
    range: 150,
    cooldownSec: 3,
    ringSec: 1.6,           // durada de l'anell visible
  },

  // Arqueologia i Quadern (Fase 4).
  archaeo: {
    featureReward: 5,       // beca per cada element inventariat per primer cop
  },
  logbook: {
    trioReward: 40,         // recompensa per cada trio confirmat
    alignToleranceDeg: 2,   // el Far ha de tapar Les Torretes (±2°)
    revealRadius: 30,       // a l'enfilació, distància al bergantí per veure'l
  },

  // Temporals costaners suaus (Fase 4): un per dia, a una hora que canvia. Mai boira de pànic.
  weather: {
    durationH: 1.5,         // hores de joc
    rampH: 0.35,            // entrada i sortida graduals
    waveGain: 0.6,          // onades fins a +60 % (temporal suau, no tempesta)
    clarityDrop: 0.55,      // l'aigua perd fins al 55 % de claredat sota l'aigua
    mataroRadius: 220,      // a prop de Mataró, el temporal ensenya l'aigua tèrbola de la platja
  },

  // Submarinisme (Fase 3). Sense morts: si s'acaba l'oxigen, pujada automàtica i segura.
  diving: {
    oxygenSec: 50,          // ampolla bàsica (apartat 3.3: 45–60 s)
    warnAt: 0.3,            // avís quan queda el 30 %
    maxDepthBase: 5,        // sense neoprè no es baixa de 5 m (el fred et fa pujar suaument)
    swimSpeed: 3.2,         // m/s horitzontal
    verticalSpeed: 2.2,     // m/s pujant o baixant
    accel: 4,
    drag: 2.2,
    surfaceY: -0.6,         // el bussejador no surt per damunt d'aquí (cap a fora de l'aigua)
    areaRadius: 46,         // la zona explorable al voltant de la boia
    scanRange: 8,
    scanAngle: 0.8,         // radiants (con davant del bussejador)
    scanSec: 1.1,
    collectRange: 2.6,
    newSpeciesReward: 4,    // beca de recerca per espècie nova
    anchorBonus: 8,         // fondejar fora de la posidònia
    ascentSec: 2.2,         // animació de pujada a la barca
    zoneRadiusStopSpeed: 1.6,
  },

  // Cicle dia / tarda (apartat 3.3: jornada de 3–4 minuts).
  day: {
    startHour: 8,
    endHour: 20,          // a les 20:00 el rellotge s'atura al vespre daurat (mai es fa de nit)
    lengthSec: 210,       // 12 h de joc en 3,5 minuts reals → ~17,5 s per hora
    restFromHour: 14,     // a partir d'aquesta hora es pot descansar a port fins l'endemà
  },

  market: {
    saturationStep: 0.08, // cada peix de la mateixa espècie venut el mateix dia baixa el preu un 8 %
    saturationMin: 0.6,
    jitter: 0.12,         // variació de la puja (±12 %)
  },

  discovery: {
    portRadius: 170,      // distància per descobrir un port
    landmarkRadius: 260,
  },

  economy: {
    startCoins: 20,
    // Primera venda a la subhasta cantada: ~100 monedes en 2–3 minuts (apartat 3.3).
  },

  // So (Web Audio procedural). Volums de 0 a 1 per bus; el jugador tria Tot / Sense música / Silenci (tecla V).
  audio: {
    master: 0.8,
    ambience: 0.55,  // mar, gavines, motor, vent, sota l'aigua
    sfx: 0.8,        // efectes
    music: 0.38,     // guitarra suau
    gullPortRadius: 260, // a menys d'aquesta distància d'un port se senten més gavines
  },
};
