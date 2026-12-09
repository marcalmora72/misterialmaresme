// Il·lustracions vectorials estilitzades dels peixos per a la bodega (SVG generat per codi).
// El peix mira a l'esquerra i ocupa el rectangle de la seva forma sense girar.

/** Dibuix d'una mostra de busseig (petxina, tub, egagròpila, ampolla o xarxa). */
export function sampleSVG(sp, wCells, hCells) {
  const W = wCells * 100;
  const H = hCells * 100;
  const c = sp.colors;
  const st = 'stroke="#5b4636" stroke-width="4" stroke-linejoin="round"';
  let g = '';
  if (sp.icon === 'shell') {
    g = `<path d="M50 20 L82 70 Q50 86 18 70 Z" fill="${c.body}" ${st}/>` +
      [30, 40, 50, 60, 70].map((x) => `<path d="M50 22 L${x} 76" stroke="${c.accent}" stroke-width="3"/>`).join('');
  } else if (sp.icon === 'tube') {
    g = `<rect x="34" y="${H * 0.1}" width="32" height="${H * 0.8}" rx="10" fill="${c.belly}" ${st}/>
      <rect x="38" y="${H * 0.45}" width="24" height="${H * 0.42}" rx="6" fill="${c.body}"/>
      <rect x="30" y="${H * 0.08}" width="40" height="14" rx="5" fill="${c.accent}" ${st}/>`;
  } else if (sp.icon === 'ball') {
    g = `<circle cx="50" cy="52" r="30" fill="${c.body}" ${st}/>` +
      [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${30 + i * 7} ${34 + (i % 2) * 10} q12 8 ${18 - i * 3} 26" stroke="${c.belly}" stroke-width="3" fill="none"/>`).join('');
  } else if (sp.icon === 'bottle') {
    g = `<path d="M40 ${H * 0.12} h20 v${H * 0.12} q18 10 18 30 v${H * 0.5} q0 8 -8 8 h-40 q-8 0 -8 -8 v-${H * 0.5} q0 -20 18 -30 z" fill="${c.belly}" ${st}/>
      <rect x="28" y="${H * 0.55}" width="44" height="${H * 0.3}" fill="${c.body}"/><rect x="38" y="${H * 0.06}" width="24" height="14" rx="4" fill="${c.accent}" ${st}/>`;
  } else if (sp.icon === 'neck') {
    // Coll d'àmfora: vora recta, coll alt i l'arrencada de les nanses
    g = `<path d="M38 ${H * 0.08} h24 v10 h-3 v${H * 0.5} q16 6 20 ${H * 0.22} h-58 q4 -${H * 0.16} 20 -${H * 0.22} v-${H * 0.5} h-3 z" fill="${c.body}" ${st}/>
      <path d="M41 ${H * 0.25} q-16 4 -14 ${H * 0.3}M59 ${H * 0.25} q16 4 14 ${H * 0.3}" stroke="${c.accent}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  } else if (sp.icon === 'disc') {
    g = `<circle cx="50" cy="50" r="30" fill="${c.body}" ${st}/><circle cx="50" cy="50" r="18" fill="none" stroke="${c.accent}" stroke-width="4"/><circle cx="50" cy="50" r="5" fill="${c.accent}"/>`;
  } else if (sp.icon === 'handle') {
    g = `<path d="M36 ${H * 0.12} q30 0 28 ${H * 0.2} v${H * 0.56} q0 10 -10 10" stroke="${c.body}" stroke-width="18" fill="none" stroke-linecap="round"/>
      <path d="M36 ${H * 0.12} q30 0 28 ${H * 0.2} v${H * 0.56} q0 10 -10 10" stroke="${c.accent}" stroke-width="3" fill="none" stroke-dasharray="6 10"/>`;
  } else if (sp.icon === 'lamp') {
    g = `<ellipse cx="46" cy="56" rx="30" ry="20" fill="${c.body}" ${st}/><path d="M70 50 l20 4 l-20 10z" fill="${c.body}" ${st}/>
      <circle cx="46" cy="52" r="7" fill="${c.accent}"/><path d="M88 48 q4 -14 -2 -20 q-6 8 2 20" fill="#ffcf5a"/>`;
  } else if (sp.icon === 'plate') {
    g = `<ellipse cx="${W / 2}" cy="52" rx="${W / 2 - 14}" ry="32" fill="${c.belly}" ${st}/><ellipse cx="${W / 2}" cy="52" rx="${W / 2 - 44}" ry="16" fill="none" stroke="${c.accent}" stroke-width="5"/>
      <path d="M${W / 2 - 30} 30 q30 -10 60 0" stroke="${c.accent}" stroke-width="4" fill="none"/>`;
  } else if (sp.icon === 'lead') {
    g = `<path d="M38 22 h24 l8 56 h-40z" fill="${c.body}" ${st}/><circle cx="50" cy="16" r="7" fill="none" stroke="${c.accent}" stroke-width="5"/><ellipse cx="50" cy="78" rx="20" ry="5" fill="${c.accent}"/>`;
  } else if (sp.icon === 'pipe') {
    g = `<path d="M14 40 L66 52" stroke="${c.body}" stroke-width="10" stroke-linecap="round"/><path d="M62 40 h24 v26 q0 12 -12 12 q-12 0 -12 -12z" fill="${c.body}" ${st}/>
      <ellipse cx="74" cy="40" rx="12" ry="4" fill="${c.accent}"/>`;
  } else {
    let mesh = '';
    for (let i = 1; i < 6; i++) mesh += `<path d="M${(W / 6) * i} 18 L${(W / 6) * i - 20} ${H - 18}" stroke="${c.accent}" stroke-width="4"/><path d="M14 ${(H / 6) * i} L${W - 14} ${(H / 6) * i + 14}" stroke="${c.accent}" stroke-width="4"/>`;
    g = `<path d="M16 22 Q${W / 2} 4 ${W - 16} 26 L${W - 26} ${H - 18} Q${W / 2} ${H - 4} 24 ${H - 20} Z" fill="${c.belly}" opacity=".85" ${st}/>${mesh}
      <circle cx="${W - 36}" cy="34" r="12" fill="#e2a03a" ${st}/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${g}</svg>`;
}

export function fishSVG(sp, wCells, hCells) {
  if (sp.kind === 'sample' || sp.kind === 'artifact') return sampleSVG(sp, wCells, hCells);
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

/** Silueta d'un animal o planta de l'enciclopèdia (gris si encara no s'ha escanejat). */
export function marineSVG(m, unknown = false) {
  const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
  const body = unknown ? '#a8a294' : hex(m.colors.body);
  const belly = unknown ? '#c8c2b4' : hex(m.colors.belly);
  const acc = unknown ? '#8a8476' : hex(m.colors.accent);
  const st = 'stroke="#5b4636" stroke-width="2.5" stroke-linejoin="round"';
  const eye = unknown ? '' : '<circle cx="__X" cy="__Y" r="3" fill="#1e1712"/>';
  const E = (x, y) => eye.replace('__X', x).replace('__Y', y);
  let g;
  switch (m.form) {
    case 'plant':
      g = [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${30 + i * 4} 64 Q${26 + i * 6} 30 ${22 + i * 8} ${8 + (i % 3) * 6}" stroke="${i % 2 ? body : belly}" stroke-width="6" fill="none" stroke-linecap="round"/>`).join('');
      break;
    case 'seahorse':
      g = `<path d="M50 10 q12 2 10 14 q-4 10 -8 22 q-2 10 6 12 q6 2 4 -6" fill="none" stroke="${body}" stroke-width="10" stroke-linecap="round"/><path d="M58 14 l14 -2" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>${E(56, 15)}`;
      break;
    case 'pipe':
      g = `<path d="M12 54 L84 14" stroke="${body}" stroke-width="7" stroke-linecap="round"/>${E(80, 16)}`;
      break;
    case 'eel':
      g = `<path d="M8 40 Q24 20 40 36 T72 34 Q84 30 88 36" fill="none" stroke="${body}" stroke-width="10" stroke-linecap="round"/><path d="M8 40 Q24 20 40 36 T72 34" fill="none" stroke="${belly}" stroke-width="3"/>${E(82, 33)}`;
      break;
    case 'flat':
    case 'ray':
      g = `<ellipse cx="46" cy="34" rx="34" ry="${m.form === 'ray' ? 24 : 16}" fill="${body}" ${st}/>${m.form === 'ray' ? `<path d="M12 34 L-2 38" stroke="${body}" stroke-width="4"/>` : ''}<circle cx="34" cy="30" r="4" fill="${acc}"/><circle cx="54" cy="40" r="3" fill="${acc}"/>${E(70, 28)}`;
      break;
    default: {
      const ry = { deep: 18, tall: 22, slim: 8, scorpion: 14, goby: 10 }[m.form] || 12;
      g = `<path d="M16 34 L4 ${34 - ry * 0.8} L4 ${34 + ry * 0.8} Z" fill="${body}" ${st}/>
        <ellipse cx="46" cy="34" rx="32" ry="${ry}" fill="${body}" ${st}/>
        <ellipse cx="48" cy="${34 + ry * 0.35}" rx="26" ry="${ry * 0.45}" fill="${belly}"/>
        <path d="M32 ${34 - ry * 0.2} H64" stroke="${acc}" stroke-width="${Math.max(2, ry * 0.25)}" stroke-linecap="round" opacity=".8"/>${E(68, 30)}`;
    }
  }
  return `<svg viewBox="0 0 96 68" aria-hidden="true">${g}</svg>`;
}

/** Icona d'un element arqueològic per a l'Enciclopèdia (Fase 4). */
export function archaeoSVG(kind, unknown = false) {
  const c = unknown ? '#b9b2a4' : '#c8734a';
  const w = unknown ? '#9a9488' : '#6e5a40';
  const st = 'stroke="#5b4636" stroke-width="3" stroke-linejoin="round"';
  const g = {
    amphora: `<path d="M44 8h12v6h-2v14q14 6 14 26q0 18-14 30l-4 8-4-8Q32 72 32 54q0-20 14-26V14h-2z" fill="${c}" ${st}/><path d="M46 20q-12 2-12 14M54 20q12 2 12 14" stroke="${c}" stroke-width="5" fill="none"/>`,
    anchor: `<rect x="20" y="22" width="60" height="10" rx="3" fill="#7a8088" ${st}/><rect x="44" y="18" width="12" height="18" fill="#7a8088" ${st}/><path d="M50 36v44M32 70q18 18 36 0" stroke="${w}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    hull: [0, 1, 2, 3, 4].map((i) => `<path d="M${18 + i * 16} 80 q-${10 - i} -30 0 -56" stroke="${w}" stroke-width="7" fill="none" stroke-linecap="round"/>`).join('') + `<rect x="10" y="76" width="80" height="8" rx="3" fill="${w}"/>`,
    ballast: [[30, 66, 14], [54, 70, 12], [72, 62, 10], [42, 50, 11], [62, 48, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#9a9488" ${st}/>`).join(''),
    galley: `<rect x="22" y="40" width="56" height="36" fill="#a8583a" ${st}/><rect x="28" y="34" width="44" height="8" fill="#d8c8a8" ${st}/><path d="M38 30q4-10 0-16M50 30q4-10 0-16M62 30q4-10 0-16" stroke="#9ab" stroke-width="3" fill="none"/>`,
    windlass: `<rect x="20" y="40" width="60" height="22" rx="10" fill="${w}" ${st}/><rect x="14" y="34" width="8" height="40" fill="#5a4632"/><rect x="78" y="34" width="8" height="40" fill="#5a4632"/>`,
    bell: `<path d="M50 14q-16 0-18 24l-4 30h44l-4-30q-2-24-18-24z" fill="${unknown ? c : '#6f9a5a'}" ${st}/><circle cx="50" cy="74" r="6" fill="#4a6a3a"/>`,
    shards: [[28, 40], [56, 32], [40, 66], [70, 60]].map(([x, y], i) => `<path d="M${x} ${y} l16 -4 l4 12 l-18 6z" fill="${c}" ${st} transform="rotate(${i * 25} ${x} ${y})"/>`).join(''),
  }[kind] || '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${g}</svg>`;
}
