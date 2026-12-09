// Models low-poly de l'arqueologia subaquàtica (Fase 4): àmfores Pascual 1 i Dressel 1,
// tres derelictes mediterranis (nau romana, llaüt de vela llatina i bergantí-goleta), els
// elements que s'inventarien in situ i les peces soltes. Es registren a la biblioteca de models
// (createModel('wreck', 'romana')…), de manera que també es poden substituir per .glb.

import * as THREE from 'three';
import { mat, box, cyl, registerBuilder } from './models.js';

const CLAY = 0xc8734a;
const CLAY_DARK = 0xa65a36;
const WOOD_OLD = 0x5a4632;
const WOOD_OLD2 = 0x6e5a40;
const CONCRETION = 0x8a8f7a; // la fusta i la ceràmica del fons queden cobertes de vida i sorra
const COPPER = 0x4f9a7a;
const LEAD = 0x7a8088;

/** Perfil (radi, alçada) de cada tipus d'àmfora, d'1 m d'alçada aproximada. */
const PROFILES = {
  // Pascual 1: cos ovoide, coll alt, vora recta en forma de banda
  pascual: [[0, 0], [0.05, 0.04], [0.09, 0.12], [0.17, 0.3], [0.2, 0.48], [0.18, 0.62], [0.1, 0.72], [0.06, 0.76], [0.055, 0.94], [0.07, 0.95], [0.07, 1.02], [0.04, 1.02]],
  // Dressel 1: cos llarg i cilíndric, espatlla marcada, coll molt llarg i peu en punta
  dressel: [[0, -0.12], [0.035, -0.05], [0.06, 0.08], [0.13, 0.3], [0.15, 0.52], [0.15, 0.62], [0.11, 0.68], [0.05, 0.72], [0.045, 1.02], [0.065, 1.04], [0.065, 1.1], [0.035, 1.1]],
};

function buildAmphora(type = 'pascual', color = CLAY) {
  const g = new THREE.Group();
  const pts = PROFILES[type].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 9), mat(color, { side: THREE.DoubleSide }));
  g.add(body);
  // Nanses
  const hy = type === 'dressel' ? 0.86 : 0.8;
  const hl = type === 'dressel' ? 0.26 : 0.16;
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(hl / 2, 0.022, 4, 6, Math.PI), mat(color));
    h.position.set(s * 0.07, hy, 0);
    h.rotation.set(0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    g.add(h);
  }
  return g;
}

/** Grup d'àmfores mig colgades (un camp d'àmfores o la càrrega d'una nau). */
function buildAmphoraPile(type = 'pascual', n = 5, seed = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const a = buildAmphora(type, i % 2 ? CLAY : CLAY_DARK);
    const k = seed * 7 + i * 2.39;
    a.position.set(Math.cos(k) * (0.4 + i * 0.25), 0.12, Math.sin(k) * (0.4 + i * 0.22));
    // Ajagudes en diferents direccions; alguna dreta i mig colgada
    if (i % 4 === 3) { a.position.y = -0.35; a.rotation.z = 0.15; } else { a.rotation.set(Math.PI / 2 - 0.12, k, 0); a.position.y = 0.16; }
    g.add(a);
  }
  return g;
}

/** Derelicte mig colgat: quilla, quadernes trencades i restes del folre. */
function buildWreck(type = 'romana', len = 14) {
  const g = new THREE.Group();
  const width = type === 'llaut' ? 3.2 : type === 'romana' ? 4.4 : 5.2;
  const keel = box(0.35, 0.3, len, WOOD_OLD, 0, 0.1, 0);
  g.add(keel);
  const ribs = Math.round(len / (type === 'berganti' ? 1.1 : 1.0));
  for (let i = 0; i < ribs; i++) {
    const z = -len / 2 + 0.6 + (i / (ribs - 1)) * (len - 1.2);
    const taper = 1 - Math.pow(Math.abs(z) / (len / 2), 2) * 0.55;
    // Les quadernes cap a la popa i la proa estan més trencades (més baixes)
    const broken = 0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + len));
    const arc = Math.PI * 0.42 * broken;
    const R = (width / 2) * taper;
    for (const side of [-1, 1]) {
      // Mitja quaderna: arc des de la quilla cap amunt (pla XY, perpendicular a la quilla)
      const rib = new THREE.Mesh(new THREE.TorusGeometry(R, 0.17, 4, 7, arc), mat(i % 3 ? WOOD_OLD : WOOD_OLD2));
      rib.rotation.z = side > 0 ? -Math.PI / 2 : -Math.PI / 2 - arc;
      rib.position.set(0, R * 0.95, z);
      g.add(rib);
    }
  }
  // Folre (taules del buc) a la part de baix, la que la sorra ha protegit: dona la forma del casc
  const R0 = width / 2;
  for (const side of [-1, 1]) {
    const strakes = side < 0 ? 4 : 2; // un costat està més sencer que l'altre
    for (let k = 0; k < strakes; k++) {
      const th = 0.25 + k * 0.28;
      const L = len * (0.82 - k * 0.12) * (side < 0 ? 1 : 0.8);
      const color = type === 'berganti' && k % 2 === 0 ? COPPER : k % 2 ? WOOD_OLD2 : WOOD_OLD;
      const pl = box(0.14, R0 * 0.3, L, color, side * R0 * Math.sin(th) * 0.92, R0 - R0 * Math.cos(th) * 0.92, side * k * 0.3);
      pl.rotation.z = side * th;
      g.add(pl);
    }
  }
  if (type === 'romana') {
    const pile = buildAmphoraPile('dressel', 14, 3);
    pile.position.set(0, 0.35, len * 0.05);
    pile.scale.setScalar(1.3);
    g.add(pile);
  }
  if (type === 'llaut') {
    // Pal de la vela llatina, caigut al costat
    const mast = cyl(0.12, 0.16, len * 0.8, WOOD_OLD2, 6);
    mast.rotation.set(Math.PI / 2, 0, 0.3);
    mast.position.set(width * 0.7, 0.2, 0);
    g.add(mast);
  }
  if (type === 'berganti') {
    // Bocins de folre de coure verd de pàtina
    for (let k = 0; k < 5; k++) g.add(box(0.6, 0.04, 0.9, COPPER, -width * 0.35, 0.05, -len * 0.35 + k * 1.6));
  }
  // Una mica de vida sobre la fusta: esponges i gorgònies petites
  for (let k = 0; k < 6; k++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(k % 2 ? 0xf2c230 : 0xd2453a));
    s.position.set((k % 2 ? 1 : -1) * width * 0.3, 0.9, -len / 2 + 1 + k * (len / 6));
    g.add(s);
  }
  return g;
}

/** Element que s'inventaria (el model que es veu a la posició de l'element). */
function buildFeature(model) {
  const g = new THREE.Group();
  if (model === 'pascual' || model === 'dressel') {
    g.add(buildAmphoraPile(model, model === 'pascual' ? 7 : 4, model === 'pascual' ? 1 : 2));
  } else if (model === 'cep') {
    // Cep de plom: barra amb la caixa central on encaixava la canya de fusta
    g.add(box(1.6, 0.16, 0.2, LEAD));
    g.add(box(0.28, 0.26, 0.28, LEAD, 0, 0.05, 0));
  } else if (model === 'shards') {
    for (let i = 0; i < 9; i++) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 6, 1, true, 0, 1.6), mat(i % 2 ? CLAY : CLAY_DARK, { side: THREE.DoubleSide }));
      sh.position.set(Math.cos(i * 2.3) * (0.3 + i * 0.2), 0.05, Math.sin(i * 2.3) * (0.3 + i * 0.18));
      sh.rotation.set(Math.PI / 2, i, 0.3);
      g.add(sh);
    }
  } else if (model === 'ballast') {
    for (let i = 0; i < 10; i++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.06, 0), mat(i % 2 ? 0x9a9488 : 0x7e786c));
      st.position.set(Math.cos(i * 1.9) * 0.6, 0.05 + (i % 3) * 0.12, Math.sin(i * 1.9) * 0.9);
      g.add(st);
    }
  } else if (model === 'stove') {
    g.add(box(1.1, 0.5, 0.9, 0xa8583a, 0, 0, 0));
    g.add(box(0.9, 0.08, 0.7, 0xd8c8a8, 0, 0.29, 0));
    g.add(box(0.3, 0.3, 0.3, 0x4a3a2a, 0.2, 0.45, 0));
  } else if (model === 'grapnel') {
    g.add(cyl(0.05, 0.05, 1.1, 0x5a4a40, 6).translateY(0.1).rotateZ(1.3));
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.04, 3, 6, Math.PI / 2), mat(0x5a4a40));
      arm.rotation.set(0, (i * Math.PI) / 2, 0);
      arm.position.set(0.5, 0.15, 0);
      g.add(arm);
    }
  } else if (model === 'windlass') {
    const drum = cyl(0.3, 0.3, 1.4, WOOD_OLD2, 8);
    drum.rotation.z = Math.PI / 2;
    g.add(drum);
    g.add(box(0.15, 0.8, 0.5, WOOD_OLD, -0.8, -0.1, 0));
    g.add(box(0.15, 0.8, 0.5, WOOD_OLD, 0.8, -0.1, 0));
  } else if (model === 'bell') {
    const pts = [[0, 0.5], [0.12, 0.48], [0.16, 0.4], [0.18, 0.2], [0.26, 0.02], [0.27, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 10), mat(0x6f9a5a, { side: THREE.DoubleSide, metalness: 0.3 }));
    bell.rotation.z = 1.2;
    g.add(bell);
  }
  // 'hull': el derelicte ja es veu sencer; no cal cap model a part
  return g;
}

/** Peça solta per recollir (petita, a la mà del bussejador). */
function buildArtifact(type) {
  const g = new THREE.Group();
  if (type === 'coll_pascual' || type === 'nansa_dressel') {
    const a = buildAmphora(type === 'coll_pascual' ? 'pascual' : 'dressel');
    a.scale.setScalar(0.5);
    a.position.y = -0.3;
    a.rotation.z = 1.2;
    g.add(a);
  } else if (type === 'tap_ceramica') {
    g.add(cyl(0.14, 0.14, 0.04, CLAY, 10));
  } else if (type === 'llantia') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 5), mat(0xb87a4a));
    b.scale.set(1, 0.45, 0.8);
    g.add(b);
    g.add(box(0.14, 0.05, 0.07, 0xb87a4a, 0.16, 0, 0));
  } else if (type === 'plat_vidrat') {
    g.add(cyl(0.22, 0.13, 0.05, 0xe8d8a8, 12));
    g.add(cyl(0.12, 0.12, 0.052, 0x3a6a9a, 12));
  } else if (type === 'escandall') {
    g.add(cyl(0.05, 0.08, 0.28, LEAD, 8).translateY(0.1));
  } else if (type === 'pipa_fang') {
    g.add(cyl(0.025, 0.025, 0.4, 0xefe6d6, 5).rotateZ(Math.PI / 2 - 0.2));
    g.add(cyl(0.07, 0.05, 0.12, 0xefe6d6, 8).translateX(0.18).translateY(0.06));
  } else {
    g.add(cyl(0.06, 0.08, 0.26, 0x2f6a4a, 8, { transparent: true, opacity: 0.85 }).translateY(0.13));
    g.add(cyl(0.025, 0.03, 0.12, 0x2f6a4a, 6).translateY(0.32));
  }
  return g;
}

registerBuilder('amphora', buildAmphora);
registerBuilder('wreck', buildWreck);
registerBuilder('feature', buildFeature);
registerBuilder('artifact', buildArtifact);
