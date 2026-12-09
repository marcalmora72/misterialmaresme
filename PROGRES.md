# PROGRÉS

**Última sessió:** 2026-12-09 — So afegit (v0.5.0) sobre la Fase 4 completa.

## Què funciona
- Fase 1: escena 3D, barca amb gos, controls duals, pesca, bodega puzle, menú i desat.
- Fase 2: costa S→N amb 5 ports, Calella, Far i Torretes; rellotge solar i cicle de llum; descobriment de ports i fites (desat); avisos de calat i baixos; posidònia sense pesca; carta nàutica (M); port amb personatge, Llotja segons el mercat (cantada, moll, mercat, electrònica 16:00–18:30, Balís sense llotja), Drassana per port (motor al Balís), descansar i esperar.
- Fase 3: quatre zones d'immersió, bus en 3a persona, oxigen amb pujada automàtica, escàner i Enciclopèdia (31 espècies), mostres per a la Biòloga de Mataró, equip a les drassanes, bonus per fondejar fora de la posidònia.
- Fase 4: sonar, quatre jaciments (àmfores Pascual 1 i Dressel, tres derelictes), Arqueòleg al Port Balís, enigma Far–Torretes, Quadern de Bitàcora per trios, temporals suaus i diàlegs finals.
- So (v0.5.0): ambient, efectes i música procedurals; botó d'altaveu i tecla V (Tot / Sense música / Silenci).
- `npm test`: 57/57. `npm run e2e`: 143/143 (escriptori 1280×800 i mòbil 390×844 tàctil).

## A mig fer
- Res. El so només s'ha verificat amb mesures (nivell de sortida, efectes disparats), no escoltant-lo: cal que l'usuari el validi d'orella.

## Assets provisionals
- Tots els models i retrats són procedurals (`world/models.js`, `ui/portraits.js`).

## Notes
- En Chrome sense GPU (swiftshader) el joc va a ~9 fps; en un dispositiu amb GPU no s'ha pogut mesurar aquí.

## Pròxim pas exacte
Validar amb l'usuari els valors provisionals (GDD) i provar-ho en un mòbil real. Validar el so d'orella i ajustar volums a `TUNING.audio`. Propostes a ROADMAP.md (pulit visual).
