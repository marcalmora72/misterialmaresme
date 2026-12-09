# Misteris del Maresme — Fase 2

Joc web 3D (Three.js / WebGL) de pesca i exploració a la costa del Maresme, sense terror.
Implementa les **Fases 1 i 2** de l'especificació `CLAUDE-maresme-3d-v6.md`:
mar mediterrani lluminós, barca amb gos a la proa, controls duals, bodega tipus puzle i desat automàtic (Fase 1);
la costa del Maresme de sud a nord amb els cinc ports reals (Masnou, Premià, Mataró, Balís, Arenys), el tram de Calella
amb el Far (1859) i Les Torretes, rellotge solar fins a la tarda daurada, avisos de calat, carta nàutica i un personatge
i un mercat propis a cada port (Fase 2). El submarinisme i l'escàner arriben a la Fase 3.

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
| Amarrar a port | `E` (a prop de l'anella groga i a poc a poc) | Botó «Amarrar a …» |
| Carta nàutica · Bodega · Ajuda | `M` · `B` · `H` | Botons de dalt a la dreta |
| Tornar / Sortir | `Esc` o botó «Tornar» (sempre visible) | Botó «Tornar» |
| Girar peça | `R` o clic dret | Botó «Girar» |
