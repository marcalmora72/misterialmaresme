# Misteris del Maresme — Fase 1

Joc web 3D (Three.js / WebGL) de pesca i exploració a la costa del Maresme, sense terror.
Aquesta versió implementa la **Fase 1** de l'especificació `CLAUDE-maresme-3d-v6.md`:
mar mediterrani lluminós, Port Masnou bàsic, barca amb gos a la proa, controls duals,
bodega tipus puzle, Llotja, Drassana, pantalla «Com es juga» i desat automàtic.

## Requisits
- Per jugar: un navegador modern (Chrome, Edge, Firefox, Safari) amb WebGL.
- Per desenvolupar: Node.js 20 o superior.

## Instal·lació i execució
```bash
npm install
npm run build      # genera dist/index.html (un sol fitxer, sense dependències externes)
```
Obre `dist/index.html` amb doble clic o publica'l a qualsevol servidor estàtic.

## Controls
| | Escriptori | Mòbil |
|---|---|---|
| Navegar | `W A S D` o fletxes | Joystick (a baix a l'esquerra) |
| Càmera | Arrossegar el ratolí · roda = zoom | Arrossegar amb un dit · pessigar = zoom |
| Pescar / Estirar | `F` o botó «Pescar» | Botó «Pescar» |
| Amarrar a port | `E` (a prop de l'anella groga i a poc a poc) | Botó «Amarrar a Port Masnou» |
| Bodega · Ajuda | `B` · `H` | Botons de dalt a la dreta |
| Tornar / Sortir | `Esc` o botó «Tornar» (sempre visible) | Botó «Tornar» |
| Girar peça | `R` o clic dret | Botó «Girar» |
