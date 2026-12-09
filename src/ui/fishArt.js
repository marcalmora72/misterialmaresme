// Il·lustracions vectorials estilitzades dels peixos per a la bodega (SVG generat per codi).
// El peix mira a l'esquerra i ocupa el rectangle de la seva forma sense girar.

export function fishSVG(sp, wCells, hCells) {
  const W = wCells * 100;
  const H = hCells * 100;
  const c = sp.colors;
  const cx = W * 0.46;
  const cy = H * 0.5;
  const rx = W * 0.36;
  const ry = Math.min(H * 0.36, rx * (hCells > 1 ? 0.62 : 0.42));
  const tailX = cx + rx * 0.92;
  const tailW = Math.min(W * 0.16, 60);
  const tailH = ry * 1.05;
  const eyeX = cx - rx * 0.68;
  const eyeY = cy - ry * 0.22;
  const eyeR = Math.max(5, ry * 0.13);
  const id = `g${sp.id}${wCells}${hCells}`;

  let deco = '';
  if (c.stripe) {
    deco += `<path d="M ${cx - rx * 0.7} ${cy + ry * 0.05} Q ${cx} ${cy - ry * 0.25} ${cx + rx * 0.85} ${cy}" stroke="${c.accent}" stroke-width="${ry * 0.18}" fill="none" stroke-linecap="round" opacity=".85"/>`;
  }
  if (c.bands) {
    for (let i = 0; i < 4; i++) {
      const x = cx - rx * 0.35 + i * rx * 0.33;
      deco += `<line x1="${x}" y1="${cy - ry * 0.85}" x2="${x - 6}" y2="${cy + ry * 0.7}" stroke="${c.accent}" stroke-width="${rx * 0.07}" opacity=".55" stroke-linecap="round"/>`;
    }
  }
  if (c.spot) {
    deco += `<ellipse cx="${cx + rx * 0.82}" cy="${cy}" rx="${ry * 0.22}" ry="${ry * 0.3}" fill="${c.accent}"/>`;
  }
  if (c.goldBrow) {
    deco += `<path d="M ${eyeX - eyeR * 1.4} ${eyeY - eyeR * 1.4} Q ${eyeX + eyeR * 2} ${eyeY - eyeR * 2.6} ${eyeX + eyeR * 3.4} ${eyeY - eyeR * 0.6}" stroke="${c.accent}" stroke-width="${eyeR * 0.9}" fill="none" stroke-linecap="round"/>`;
  }
  if (sp.id === 'moll') {
    deco += `<line x1="${cx - rx * 0.9}" y1="${cy + ry * 0.35}" x2="${cx - rx * 1.02}" y2="${cy + ry * 0.75}" stroke="${c.accent}" stroke-width="4" stroke-linecap="round"/>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${c.body}"/><stop offset="1" stop-color="${c.belly}"/></linearGradient></defs>
  <path d="M ${tailX - 6} ${cy} L ${tailX + tailW} ${cy - tailH} Q ${tailX + tailW * 0.6} ${cy} ${tailX + tailW} ${cy + tailH} Z" fill="${c.body}" stroke="#5b4636" stroke-width="3" stroke-linejoin="round"/>
  <path d="M ${cx - rx * 0.25} ${cy - ry * 0.9} Q ${cx + rx * 0.2} ${cy - ry * 1.55} ${cx + rx * 0.62} ${cy - ry * 0.75} Z" fill="${c.accent}" opacity=".8" stroke="#5b4636" stroke-width="2.5"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id})" stroke="#5b4636" stroke-width="3.5"/>
  ${deco}
  <path d="M ${cx - rx * 0.45} ${cy - ry * 0.55} Q ${cx - rx * 0.3} ${cy} ${cx - rx * 0.45} ${cy + ry * 0.55}" stroke="#5b4636" stroke-width="2.5" fill="none" opacity=".6"/>
  <path d="M ${cx - rx * 0.1} ${cy + ry * 0.15} L ${cx + rx * 0.15} ${cy + ry * 0.55} L ${cx - rx * 0.12} ${cy + ry * 0.5} Z" fill="${c.accent}" opacity=".7"/>
  <circle cx="${eyeX}" cy="${eyeY}" r="${eyeR}" fill="#fff" stroke="#3b2c22" stroke-width="2"/>
  <circle cx="${eyeX - eyeR * 0.2}" cy="${eyeY}" r="${eyeR * 0.55}" fill="#1e1712"/>
</svg>`;
}

/** Icona de moneda (SVG petit) */
export const COIN_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2c14e" stroke="#a6761d" stroke-width="2"/><circle cx="12" cy="12" r="6" fill="none" stroke="#c99526" stroke-width="1.5"/></svg>`;
