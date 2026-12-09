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

## Fase 4 (implementada)
- **Sonar** (Drassana del Port Balís, 150): tecla `N` o botó «Sonar». L'anell s'expandeix 150 m i revela els jaciments amagats a l'abast, amb el rumb i una boia nova (bandera de busseig amb banderí groc). Fins que no es descobreixen, no s'hi pot bussejar.
- **Jaciments** (`data/archaeology.js`), entre Vilassar de Mar i Calella: camp d'àmfores Pascual 1 de Vilassar (s. I aC), nau romana de Caldes amb àmfores Dressel 1 (s. I aC), llaüt de vela llatina d'Arenys (s. XVIII, 8,2 m: cal neoprè) i bergantí-goleta de Calella (s. XIX, amagat). Cada derelicte és una càpsula del temps: s'inventarien in situ 3 elements de construcció naval i vida a bord (beca de 5 per element nou) i només es recullen les peces soltes (8 en total, un sol cop), que no es venen: es lliuren a l'**Arqueòleg subaquàtic** del Port Balís.
- **Senyals del nord:** el bergantí no surt al sonar («eco confús»). L'Arqueòleg dona la pista d'un diari de bord: quan des del mar el Far de Calella tapa Les Torretes, mar endins a uns 200 m del far. Al tram nord, un indicador «Far ↔ Torretes» mostra l'angle; amb l'enfilació (±2°) s'obre l'evidència, i sobre el derelicte apareix la boia. La carta dibuixa la línia d'enfilació quan en tens la pista.
- **Quadern de Bitàcora** (tecla `Q` o botó «Quadern»): tres misteris (L'alguer protector, La ruta del vi, Senyals del nord) amb tres desplegables cadascun (Ubicació / Port, Evidència observada, Causa / Explicació). Les opcions són comunes i s'obren amb les pistes del món; n'hi ha de falses plausibles (xarxes perdudes, raig del far, «les grans marees del Mediterrani»…). «Validar trio» només confirma quan les tres deduccions són correctes alhora i no diu quina falla. Cada trio: 40 monedes. Diari de pistes amb la font de cada una.
- **D'on surten les pistes:** aigua tèrbola (lliurar mostres a la Biòloga o veure Mataró durant un temporal), barrera de posidònia (escanejar la posidònia), àmfores (escanejar Pascual 1 i Dressel 1), ruta romana (lliurar una peça romana a l'Arqueòleg), enfilació (veure-la des del mar), telègraf òptic (descobrir Les Torretes).
- **Temporals costaners suaus:** un al dia d'1,5 h de joc (comença entre les 12:00 i les 15:00 segons el dia). Onades fins a +60 %, cel més gris, horitzó una mica més a prop i aigua tèrbola sota la superfície. Avís i consell de tornar a port; cap perill ni pèrdua.
- **Tancament:** amb els tres trios, missatge final al Quadern i diàlegs de reconeixement a cada port (i a l'Arqueòleg). Es pot continuar jugant.

## So (v0.5.0)
- Tot procedural amb Web Audio (`src/audio/audio.js`), sense fitxers: l'HTML continua sent un sol fitxer. Arrenca amb el primer clic o tecla (regla dels mòbils) i s'atura si amagues la pestanya.
- **Ambient:** mar amb vaivé d'onades, motor que puja de to amb la velocitat (el motor silenciós sona la meitat), gavines (més a prop dels ports i de dia), vent durant el temporal, i sota l'aigua rumor sord amb la respiració del regulador i bombolles.
- **Efectes:** canya, picada (picarol), carret, captura, peix escapat, «guau» del gos, peces a la bodega, monedes, subhasta (cops de fusta que pugen a la cantada, bips que baixen a l'electrònica, martell en adjudicar), amarrar i desamarrar, millores, sonar amb eco, descobriments, pistes del Quadern, trio confirmat, oxigen baix, escàner, entrada i sortida de l'aigua, bon dia en descansar, clic de fusta als botons, i un so suau per als avisos bons i d'alerta.
- **Música:** guitarra pinçada generativa en Re major (frases de 8 compassos amb silencis entre mig); sota l'aigua, acords lents i oberts.
- **Control:** botó de l'altaveu (48 px) al menú, al HUD i sota l'aigua, o tecla `V`: Tot → Sense música → Silenci. Es desa al navegador. Volums a `TUNING.audio`.

## Ritme i economia (apartat 3.3)
- Velocitat de creuer 10 m/s → 300–450 m en 30–45 s (distància entre ports de la Fase 2).
- Primera bodega plena (5×4) ≈ 100 monedes (prova automàtica: mitjana 75–130).

## Decisions aprovades
- 2026-12-09 — Fase 1 segons l'especificació v6 i el missatge de l'usuari (regles transversals: sense terror, low-poly per codi amb mòdul preparat per a .glb, controls duals, botons ≥ 48 px, localStorage, ritme 3.3).
- 2026-12-09 — Fase 2 segons el prompt de fases (l'usuari: «Fem el seguent»).
- 2026-12-09 — Fase 3 segons el prompt de fases (l'usuari: «Seguent»).
- 2026-12-09 — Fase 4 segons el prompt de fases (l'usuari: «Fem fase 4»).

## Decisions provisionals (pendents de validar per l'usuari)
- Mini-joc de pesca simple (llançar + estirar a temps).
- Preus de les espècies i costos de la bodega (`src/config.js`, `src/data/species.js`).
- Durada del dia (210 s), hora de descans (14:00) i factors de preu de cada mercat (`TUNING.day`, `data/ports.js`).
- Motor silenciós: +25 % de velocitat i els peixos piquen un 30 % abans (220 monedes al Balís).
- Bodega 6×5 a Premià (140).
- Busseig: oxigen 50 s (105 s amb l'ampolla gran); preus del kit 80, aletes 70, neoprè 80, ampolla 160; beca de 4 per espècie nova; bonus de fondeig 8; mostres de 5 a 16 monedes.
- Ubicació i fondària de les quatre zones d'immersió (`DIVE_ZONES`).
- Fase 4: sonar 150 monedes al Balís (l'especificació parla de ~220 per a «sonar / motor»); abast 150 m; Arqueòleg al Port Balís; ubicació dels quatre jaciments i noms dels derelictes (llaüt d'Arenys, nau de Caldes, bergantí de Calella); peces de 12 a 20 monedes; 40 per trio; temporal diari d'1,5 h; pistes falses del quadern; el bergantí a 200 m del far sobre l'enfilació.
- Posidònia de Mataró com a zona sense pesca, però sí d'immersió.
- So (v0.5.0): estil i volums de l'ambient, dels efectes i de la música; música activada per defecte.
