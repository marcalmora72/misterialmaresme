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

## Ritme i economia (apartat 3.3)
- Velocitat de creuer 10 m/s → 300–450 m en 30–45 s (distància entre ports de la Fase 2).
- Primera bodega plena (5×4) ≈ 100 monedes (prova automàtica: mitjana 75–130).

## Decisions aprovades
- 2026-12-09 — Fase 1 segons l'especificació v6 i el missatge de l'usuari (regles transversals: sense terror, low-poly per codi amb mòdul preparat per a .glb, controls duals, botons ≥ 48 px, localStorage, ritme 3.3).
- 2026-12-09 — Fase 2 segons el prompt de fases (l'usuari: «Fem el seguent»).

## Decisions provisionals (pendents de validar per l'usuari)
- Mini-joc de pesca simple (llançar + estirar a temps).
- Preus de les espècies i costos de la bodega (`src/config.js`, `src/data/species.js`).
- Durada del dia (210 s), hora de descans (14:00) i factors de preu de cada mercat (`TUNING.day`, `data/ports.js`).
- Motor silenciós: +25 % de velocitat i els peixos piquen un 30 % abans (220 monedes al Balís).
- Bodega 6×5 a Premià (140); escàner i ampolles es mostren bloquejats fins a la Fase 3.
- Posidònia de Mataró com a zona sense pesca (preparada per al submarinisme de la Fase 3).
