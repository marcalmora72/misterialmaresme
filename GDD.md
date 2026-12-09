# GDD — Misteris del Maresme

La font de veritat del disseny és **`CLAUDE-maresme-3d-v6.md`** (carpeta del projecte). Aquí només hi ha el que concreta la implementació.

## Concepte
Aventura de pesca i exploració en 3D a la costa del Maresme (Port Masnou → Calella), «DREDGE amb els llums encesos»: sense terror, sense morts, amb un gos a bord.

## Fase 1 (implementada)
- **Món:** Port Masnou bàsic (dàrsena, dic de recer, contradic, pantalans, llotja, drassana, poble pastel, turons). Nord = −Z, costa a l'oest.
- **Barca:** física suau (acceleració, fricció, timó que necessita flux, flotació sobre 4 punts). Topades suaus sense danys.
- **Gos:** a la proa; mou la cua segons la velocitat, orelles al vent, mira el suro, salta i borda («Guau!») amb cada captura.
- **Pesca (provisional, canya bàsica):** aturat fora del port → Pescar → quan el suro s'enfonsa, Estirar (1,8 s de marge). Si s'escapa, sense càstig.
- **Bodega:** graella 5×4 → 5×5 (70 monedes) → 6×5 (140). Peces amb la forma de cada espècie; arrossegar, girar, col·locar automàticament, alliberar al mar.
- **Port:** Llotja (venda a preu fix de «subhasta cantada»), Drassana (ampliar la bodega; escàner, ampolles i motor es mostren bloquejats amb el port on arribaran).
- **Desat:** automàtic i transaccional a cada acció; posició de la barca cada 5 s i en tancar la pestanya.

## Fase 2 (implementada)
- **Mapa lineal S→N** (`data/ports.js`, `core/worldLayout.js`): Port Masnou (z 0), Marina Port Premià (−380), Port de Mataró (−770), Port Balís (−1150), Port d'Arenys de Mar (−1520) i el tram de Calella (−1930) amb el cap, els penya-segats, el Far (1859) i Les Torretes. ~380 m entre ports ≈ 38 s a 10 m/s.
- **Calat sense terror:** cada port amb el seu calat real; esculls i baixos de sorra (aigua més clara al shader). Amb poc fons la barca s'alenteix i el corrent l'aparta suaument; avís al HUD («Fons X m») i missatges.
- **Rellotge solar:** de les 8:00 a les 20:00 en 210 s de navegació (corre només navegant). Llum de matí → migdia → tarda daurada; mai fosc. A les 20:00 el rellotge s'atura i se suggereix descansar. Descansar a port des de les 14:00 → dia següent, 8:00.
- **Carta nàutica** (tecla M / botó «Carta»): costa, ports (els no descoberts amb «?»), dades de cada port, esculls, baixos, posidònia, fites i la barca.
- **Ports amb personatge:** Cantador de la subhasta (Masnou, subhasta cantada a l'alça), Mestra d'aixa (Premià, venda al moll, bodega gran), Biòloga (Mataró, mercat del peix, praderia de posidònia protegida davant del port), Patrona de regates (Balís, sense llotja, motor silenciós 220), Subhastadora de la Llotja (Arenys, subhasta electrònica a la baixa de 16:00 a 18:30, preus més alts). Les vendes baixen de preu si es repeteix espècie el mateix dia.
- **Peixos per zona:** cada tram té la seva llista d'espècies; Calella, les més valuoses.

## Fase 3 (implementada)
- **Immersió a zones senyalitzades** (`data/marineLife.js`): boia blanca i vermella a quatre zones, una per hàbitat. Sorra de Premià (fons 4,6 m), praderia de posidònia de Mataró (4,8 m, sensible), roca del Balís (7,4 m) i blau d'Arenys (pelàgic, 8,4 m). A prop d'una boia i a poc a poc: `E` o botó «Bussejar». Fosa a blau i bus en 3a persona (neoprè, ampolla, aletes, escàner) amb la silueta de la barca i el suro a sobre.
- **Equip a la drassana:** kit de busseig i escàner a Premià (80); aletes (70, +40 % de velocitat) i neoprè (80, fins a 9 m) a Mataró; ampolla gran a Arenys (160, oxigen 50 → 105 s). Sense neoprè, les zones de més de 5 m avisen del fred i no deixen baixar més.
- **Oxigen sense morts:** barra al HUD, avís al 30 %. Si s'acaba, el bus puja sol i amb calma fins a la barca; no es perd res.
- **Escàner no letal:** apuntar (marcador) i clicar o «Escanejar». Cada espècie nova entra a l'Enciclopèdia (tecla C / botó «Fauna») amb el nom, el nom científic, l'hàbitat i una curiositat, i dona 4 monedes de beca. 31 espècies reals per hàbitat, entre elles la posidònia (planta, no alga) i els cavallets de mar. Res no es pesca ni es toca: només s'observa.
- **Mostres:** petxines buides, sediment, egagròpiles, aigua i xarxa perduda. Es recullen amb el mateix botó i van a la bodega en pujar a la barca (si no hi caben, queden a la bossa). No es venen a la llotja: es lliuren a la Biòloga de Mataró («Centre de monitoratge»). Cada mostra es pot agafar un cop al dia.
- **Fondejar bé:** fondejar a la boia d'una zona fora de la posidònia dona un bonus de 8 monedes (un cop al dia per zona). Fondejar damunt de la praderia no penalitza: només avisa i explica per què no s'ha de fer.
- **Praderia de Mataró:** milers de fulles instanciades que es gronxen, raigs de sol, càustiques al fons i partícules en suspensió.
- **Controls:** escriptori `WASD` (relatiu a la càmera), ratolí per a la càmera, `Espai` pujar, `Maj` baixar, clic per escanejar o recollir, `Esc` tornar a la barca. Mòbil: joystick, botons «Pujar», «Baixar», «Escanejar» i «Tornar a la barca» (≥ 48 px).

## Ritme i economia (apartat 3.3)
- Velocitat de creuer 10 m/s → 300–450 m en 30–45 s (distància entre ports de la Fase 2).
- Primera bodega plena (5×4) ≈ 100 monedes (prova automàtica: mitjana 75–130).

## Decisions aprovades
- 2026-12-09 — Fase 1 segons l'especificació v6 i el missatge de l'usuari (regles transversals: sense terror, low-poly per codi amb mòdul preparat per a .glb, controls duals, botons ≥ 48 px, localStorage, ritme 3.3).
- 2026-12-09 — Fase 2 segons el prompt de fases (l'usuari: «Fem el seguent»).
- 2026-12-09 — Fase 3 segons el prompt de fases (l'usuari: «Seguent»).

## Decisions provisionals (pendents de validar per l'usuari)
- Mini-joc de pesca simple (llançar + estirar a temps).
- Preus de les espècies i costos de la bodega (`src/config.js`, `src/data/species.js`).
- Durada del dia (210 s), hora de descans (14:00) i factors de preu de cada mercat (`TUNING.day`, `data/ports.js`).
- Motor silenciós: +25 % de velocitat i els peixos piquen un 30 % abans (220 monedes al Balís).
- Bodega 6×5 a Premià (140).
- Busseig: oxigen 50 s (105 s amb l'ampolla gran); preus del kit 80, aletes 70, neoprè 80, ampolla 160; beca de 4 per espècie nova; bonus de fondeig 8; mostres de 5 a 16 monedes.
- Ubicació i fondària de les quatre zones d'immersió (`DIVE_ZONES`).
- Posidònia de Mataró com a zona sense pesca, però sí d'immersió.
