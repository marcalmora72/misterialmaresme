// Retrats dels personatges de cada port: il·lustració quan n'hi ha (art.js) o SVG per codi.

import { PORTRAITS, img } from './art.js';

const LOOKS = {
  // pell, cabell, roba, complement
  cantador: { skin: '#f0c29a', hair: '#5a3a24', shirt: '#2f5f9a', stripes: true, hat: 'gorra', hatColor: '#24476e', extra: 'bigoti' },
  mestra: { skin: '#e8b48c', hair: '#8a4a24', shirt: '#c9773b', apron: '#7a5a3a', hat: 'mocador', hatColor: '#e2453a', extra: 'llapis' },
  biologa: { skin: '#d9a07a', hair: '#2a1a12', shirt: '#ffffff', hat: null, extra: 'ulleres', badge: '#3f9a6e' },
  regates: { skin: '#f3cfae', hair: '#d9a441', shirt: '#e8f2f6', hat: 'visera', hatColor: '#ffffff', extra: 'xiulet' },
  arqueoleg: { skin: '#c98e6a', hair: '#9a9a96', shirt: '#b8a272', hat: null, extra: 'mascara', badge: '#e2a03a' },
  subhastadora: { skin: '#e9b995', hair: '#6b3a2a', shirt: '#2f8f8a', hat: null, extra: 'auriculars' },
};

export function portraitSVG(look) {
  if (PORTRAITS[look]) return img(PORTRAITS[look], 'portrait-img');
  const L = LOOKS[look] || LOOKS.cantador;
  let s = `<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="50" fill="#cfe6ef"/>
    <path d="M14,100 Q16,70 50,68 Q84,70 86,100Z" fill="${L.shirt}"/>`;
  if (L.stripes) for (let i = 0; i < 3; i++) s += `<path d="M${18 + i * 2},${80 + i * 8} H${82 - i * 2}" stroke="#fff" stroke-width="4"/>`;
  if (L.apron) s += `<path d="M34,74 H66 V100 H34Z" fill="${L.apron}"/>`;
  if (L.badge) s += `<circle cx="66" cy="82" r="5" fill="${L.badge}"/>`;
  s += `<rect x="43" y="58" width="14" height="12" fill="${L.skin}"/>
    <ellipse cx="50" cy="44" rx="20" ry="22" fill="${L.skin}"/>
    <path d="M30,42 Q30,20 50,20 Q70,20 70,42 Q66,30 50,30 Q36,30 30,42Z" fill="${L.hair}"/>
    <circle cx="43" cy="45" r="2.6" fill="#2a1a12"/><circle cx="57" cy="45" r="2.6" fill="#2a1a12"/>
    <path d="M43,55 Q50,61 57,55" stroke="#8a3a2a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="52" r="3.5" fill="#f2a08a" opacity=".55"/><circle cx="62" cy="52" r="3.5" fill="#f2a08a" opacity=".55"/>`;
  if (L.hat === 'gorra') s += `<path d="M28,34 Q30,16 50,16 Q70,16 72,34Z" fill="${L.hatColor}"/><rect x="28" y="31" width="46" height="5" rx="2" fill="#183554"/>`;
  if (L.hat === 'mocador') s += `<path d="M29,36 Q30,18 50,18 Q70,18 71,36 Q50,28 29,36Z" fill="${L.hatColor}"/><circle cx="40" cy="26" r="2" fill="#fff"/><circle cx="58" cy="24" r="2" fill="#fff"/>`;
  if (L.hat === 'visera') s += `<path d="M30,32 Q50,24 70,32 L80,36 Q50,30 30,36Z" fill="${L.hatColor}" stroke="#9ab" stroke-width="1"/><path d="M66,34 Q72,54 68,66" stroke="${L.hair}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  if (L.extra === 'bigoti') s += `<path d="M42,52 Q50,49 58,52 Q50,55 42,52Z" fill="${L.hair}"/>`;
  if (L.extra === 'ulleres') s += `<circle cx="43" cy="45" r="6" fill="none" stroke="#3a2a20" stroke-width="2"/><circle cx="57" cy="45" r="6" fill="none" stroke="#3a2a20" stroke-width="2"/><path d="M49,45h2" stroke="#3a2a20" stroke-width="2"/>`;
  if (L.extra === 'llapis') s += `<rect x="66" y="30" width="3" height="16" rx="1" transform="rotate(30 66 30)" fill="#f2c94c"/>`;
  if (L.extra === 'xiulet') s += `<path d="M40,68 Q50,80 60,68" stroke="#e2453a" stroke-width="2" fill="none"/><rect x="47" y="76" width="7" height="5" rx="2" fill="#c0c6cc"/>`;
  if (L.extra === 'auriculars') s += `<path d="M28,44 Q28,18 50,18 Q72,18 72,44" stroke="#2a3a44" stroke-width="4" fill="none"/><rect x="24" y="40" width="8" height="12" rx="3" fill="#2a3a44"/><rect x="68" y="40" width="8" height="12" rx="3" fill="#2a3a44"/>`;
  if (L.extra === 'mascara') s += `<path d="M30,30 Q50,24 70,30" stroke="#2a3a44" stroke-width="3" fill="none"/><rect x="36" y="24" width="28" height="11" rx="5" fill="#8fd3e0" stroke="#2a3a44" stroke-width="3"/><path d="M40,60 Q50,66 60,60" stroke="${L.hair}" stroke-width="3" fill="none"/>`;
  return `${s}</svg>`;
}
