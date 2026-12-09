# PROGRÉS

**Última sessió:** 2026-12-09 — Fase 2 completa.

## Què funciona
- Fase 1: escena 3D, barca amb gos, controls duals, pesca, bodega puzle, menú i desat.
- Fase 2: costa S→N amb 5 ports, Calella, Far i Torretes; rellotge solar i cicle de llum; descobriment de ports i fites (desat); avisos de calat i baixos; posidònia sense pesca; carta nàutica (M); port amb personatge, Llotja segons el mercat (cantada, moll, mercat, electrònica 16:00–18:30, Balís sense llotja), Drassana per port (motor al Balís), descansar i esperar.
- `npm test`: 33/33. `npm run e2e`: 67/67 (escriptori 1280×800 i mòbil 390×844 tàctil).

## A mig fer
- Res de la Fase 2.

## Assets provisionals
- Tots els models i retrats són procedurals (`world/models.js`, `ui/portraits.js`).

## Notes
- En Chrome sense GPU (swiftshader) el joc va a ~9 fps; en un dispositiu amb GPU no s'ha pogut mesurar aquí.

## Pròxim pas exacte
Fase 3: submarinisme en 3a persona a la posidònia de Mataró, oxigen, escàner (Drassana de Premià) i catàleg d'espècies.
