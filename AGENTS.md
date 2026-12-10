# AGENTS.md — Guia tècnica de *Misteris del Maresme*

## Tecnologia i justificació
- **Three.js 0.187** (WebGL): 3D al navegador sense instal·lar res; l'especificació el demana.
- **JavaScript (mòduls ES)** sense framework: el joc és petit i així no hi ha dependències de UI.
- **esbuild** (només per compilar): empaqueta el codi i Three.js en **un sol fitxer HTML** (`dist/index.html`) que funciona amb doble clic i es pot publicar tal qual.
- **puppeteer-core** (només per proves) amb el Chrome del sistema.

## Estructura de carpetes
```
src/
  config.js            Valors ajustables (TUNING): velocitats, economia, mides de la bodega…
  main.js              Arrencada, bucle de joc i connexió entre mòduls
  diveMode.js          Mode immersió: entrada/sortida amb fosa, controls, oxigen, escàner i HUD
  expedition.js        Fase 4 a la superfície: sonar, boies dels jaciments, enfilació Far–Torretes i temporals
  index.html, styles.css  Plantilla i estils (fusta, pergamí, botons ≥ 48 px)
  core/                Lògica pura (sense DOM ni Three.js, amb proves)
    cargoGrid.js       Graella de càrrega: col·locar, moure, girar, sense sobreposar
    gameState.js       Estat i accions transaccionals (cada acció valida i desa)
    saveSystem.js      localStorage amb còpia de seguretat i mode sense desat
    boatPhysics.js     Física suau de la barca i flotació
    waves.js           Onades (la mateixa funció a la CPU i al shader)
    worldLayout.js     Costa S→N: 5 dàrsenes (plantilla del Masnou), esculls, baixos, posidònia, fondària, col·lisions
    market.js          Mercats de cada port: horaris, preus i saturació
    fishing.js         Pesca amb canya bàsica
    diving.js          Bus: estadístiques per equip, moviment, oxigen, fons, escàner, mostres i jaciments
    logbook.js         Quadern: opcions segons les pistes, validació per trios i enfilació Far–Torretes
    weather.js         Temporals suaus (intensitat segons el dia i l'hora)
  data/species.js      Espècies reals (forma a la bodega, preu, colors)
  data/ports.js        Els cinc ports reals, personatges, Calella, Far i Torretes
  data/marineLife.js   Hàbitats, 31 espècies marines (escàner) i les zones d'immersió (+ jaciments amagats)
  data/archaeology.js  Jaciments, elements per inventariar i peces soltes (Fase 4)
  data/logbook.js      Misteris, ubicacions i pistes del Quadern de Bitàcora
  world/               Renderitzat 3D
    models.js          BIBLIOTECA DE MODELS low-poly per codi + ganxo per a .glb
    environment.js     Cel, cicle de llum (8–20 h) i shader de l'aigua (calma a les dàrsenes, baixos, posidònia)
    coast.js           Costa 3D: ports per estil, pobles, Calella, far, torretes; decorat fusionat per trams
    boat.js            Barca del jugador, gos, estela i suro
    cameraRig.js       Càmera en 3a persona
    archaeoModels.js   Models de les àmfores, derelictes, elements i peces (registerBuilder)
    underwater.js      Escena submarina (fons, roques, posidònia instanciada, raigs, criatures, mostres) i càmera del bus
  input/input.js       Teclat, ratolí, tocs i joystick virtual
  audio/audio.js       So procedural (Web Audio): ambient, efectes amb nom (sfx), música generativa, botó i tecla V
  ui/                  Interfície (DOM)
    cargoView.js       Bodega tipus puzle (arrossegar amb ratolí o dit)
    screens.js         Pila de pantalles: Bodega, Port (personatge, Llotja segons el mercat, Drassana), Carta, Ajuda, menú
    chart.js           Carta nàutica SVG
    portraits.js       Retrats dels personatges dels ports (il·lustració si n'hi ha, si no SVG)
    art.js             Il·lustracions raster (src/assets/art/*.webp, retallades a Pollo) incrustades com a data: URL
    fishArt.js         Il·lustracions SVG dels peixos, mostres, peces i fauna (Enciclopèdia)
    logbook.js         Pantalla del Quadern de Bitàcora i diàlegs finals
tests/core.test.mjs    Proves de lògica (node --test)
tools/build.mjs        Compila dist/index.html
tools/e2e.mjs          Prova al navegador (escriptori i mòbil) amb captures a e2e-shots/
```

## Com executar-lo
`npm install && npm run build` i obrir `dist/index.html`.

## Com provar-lo
- `npm test` — lògica pura (graella, desat, física, economia, pesca).
- `npm run build && npm run e2e` — Chrome sense finestra, escriptori 1280×800 i mòbil 390×844 tàctil.

## Convencions
- Identificadors en anglès, comentaris i textos en català.
- Cap número de joc escampat pel codi: tot a `src/config.js` (`TUNING`).
- Cada acció de joc passa per `gameState.js` (`commit`): còpia → validació → desat. Mai es desa un estat invàlid.
- Models: sempre `createModel('nom')` de `world/models.js`. Per posar un .glb: `registerGLB('boat', 'models/barca.glb', { scale, rotationY })`.
- Totes les pantalles tenen el botó «Tornar» fix al peu i responen a `Esc`.

## Repositori
Sense remot encara. L'historial es desa com a `git bundle` a la carpeta del projecte (`joc/misteris-maresme.bundle`);
per recuperar-lo: `git clone misteris-maresme.bundle misteris-maresme`.

## Proves bàsiques (han de funcionar sempre)
1. El joc arrenca sense errors a la consola (escriptori i mòbil).
2. La barca es mou amb WASD/fletxes i amb el joystick; no travessa dics ni platja.
3. Pescar fora del port afegeix una captura pendent i obre la bodega.
4. Arrossegar una peça la col·loca exactament als quadres; sobreposada es marca en vermell i no es col·loca.
5. Girar (R / botó) i «Col·locar automàticament» funcionen.
6. Amarrar obre el Port; Vendre i Ampliar la bodega funcionen i es desen.
7. «Tornar» és visible i funciona a Bodega, Port, Carta i Ajuda (també en mòbil).
8. Recarregar la pàgina conserva monedes, bodega i millores.
9. Tots els botons tàctils fan ≥ 48×48 px.
10. Apropar-se a un port el descobreix i es desa; la carta (M) amaga el que no s'ha descobert.
11. El rellotge avança navegant; Arenys només ven de 16:00 a 18:30 («Esperar» fins a l'obertura); Balís no té llotja.
12. Un baix de sorra marca «poc calat» i empeny suaument la barca; a la posidònia no es pot pescar.
13. La venda es desa de cop abans de l'animació de la subhasta («Saltar» la tanca).
14. Prop d'una boia, «Bussejar» obre l'escena submarina; WASD/joystick i Pujar/Baixar mouen el bus.
15. L'oxigen baixa, avisa al 30 % i, a zero, el bus puja sol fins a la barca sense perdre res.
16. Escanejar una espècie nova l'afegeix a l'Enciclopèdia (C) i es desa; recollir una mostra la porta a la bodega en tornar a la barca.
17. Les mostres no es venen a la llotja; es lliuren a Mataró. L'equip de busseig es compra a la drassana del port que toca.
18. El sonar (N / botó) revela els jaciments a 150 m; sense revelar, no s'hi busseja.
19. Escanejar elements d'un derelicte els afegeix a l'inventari; les peces es recullen un cop i es lliuren al Port Balís (no es venen).
20. A l'enfilació Far–Torretes apareix el bergantí amagat.
21. El Quadern només confirma un trio amb les tres deduccions correctes; «Validar trio» i «Tornar» sempre visibles (també en mòbil).
22. El temporal es veu (onades, cel, aigua tèrbola) i s'acaba sol; el quadern complet activa els diàlegs finals i es desa.
