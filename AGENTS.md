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
  index.html, styles.css  Plantilla i estils (fusta, pergamí, botons ≥ 48 px)
  core/                Lògica pura (sense DOM ni Three.js, amb proves)
    cargoGrid.js       Graella de càrrega: col·locar, moure, girar, sense sobreposar
    gameState.js       Estat i accions transaccionals (cada acció valida i desa)
    saveSystem.js      localStorage amb còpia de seguretat i mode sense desat
    boatPhysics.js     Física suau de la barca i flotació
    waves.js           Onades (la mateixa funció a la CPU i al shader)
    worldLayout.js     Port Masnou: dics, pantalans, amarrador, esculls, col·lisions
    fishing.js         Pesca amb canya bàsica
  data/species.js      Espècies reals del Masnou (forma a la bodega, preu, colors)
  world/               Renderitzat 3D
    models.js          BIBLIOTECA DE MODELS low-poly per codi + ganxo per a .glb
    environment.js     Cel, llums i shader de l'aigua
    port.js            Port Masnou, poble, turons, gavines, núvols
    boat.js            Barca del jugador, gos, estela i suro
    cameraRig.js       Càmera en 3a persona
  input/input.js       Teclat, ratolí, tocs i joystick virtual
  ui/                  Interfície (DOM)
    cargoView.js       Bodega tipus puzle (arrossegar amb ratolí o dit)
    screens.js         Pila de pantalles: Bodega, Port (Llotja/Drassana), Ajuda, menú
    fishArt.js         Il·lustracions SVG dels peixos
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
7. «Tornar» és visible i funciona a Bodega, Port i Ajuda (també en mòbil).
8. Recarregar la pàgina conserva monedes, bodega i millores.
9. Tots els botons tàctils fan ≥ 48×48 px.
