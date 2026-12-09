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

## Ritme i economia (apartat 3.3)
- Velocitat de creuer 10 m/s → 300–450 m en 30–45 s (distància entre ports de la Fase 2).
- Primera bodega plena (5×4) ≈ 100 monedes (prova automàtica: mitjana 75–130).

## Decisions aprovades
- 2026-12-09 — Fase 1 segons l'especificació v6 i el missatge de l'usuari (regles transversals: sense terror, low-poly per codi amb mòdul preparat per a .glb, controls duals, botons ≥ 48 px, localStorage, ritme 3.3).

## Decisions provisionals (pendents de validar per l'usuari)
- Mini-joc de pesca simple (llançar + estirar a temps).
- Preus de les espècies i costos de la bodega (`src/config.js`, `src/data/species.js`).
- Sol de matí sobre el mar (el cicle de dia/tarda és de la Fase 2).
