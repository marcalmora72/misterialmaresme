// Biblioteca de models 3D.
// Ara tots els models són geometries low-poly creades per codi. Cada model té un nom
// ('boat', 'dog', 'house'…) i es pot substituir per un fitxer .glb sense tocar la resta del joc:
//
//   import { registerGLB } from './world/models.js';
//   registerGLB('boat', 'models/barca.glb', { scale: 1.2, rotationY: Math.PI });
//
// createModel(name) retorna sempre un THREE.Group a l'instant (amb el model procedural).
// Si hi ha un .glb registrat, es carrega en segon pla i substitueix el contingut del grup.
// Les animacions procedurals (p. ex. la cua del gos) busquen les peces per `userData.parts`;
// un .glb hauria de portar les seves pròpies animacions (AnimationMixer).

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- Paleta (inspirada en les làmines de referència) ----------
export const PALETTE = {
  hullCream: 0xf3ead8,
  hullBlue: 0x2f6688,
  hullRed: 0xb8493a,
  wood: 0xb5763f,
  woodDark: 0x7e4f2a,
  deck: 0xc98d52,
  cabin: 0xf1e3c6,
  roof: 0x3d6f8e,
  window: 0xffd27a,
  dogWhite: 0xf6f0e4,
  dogBrown: 0x9a5426,
  collar: 0xd2402f,
  terracotta: 0xc8643b,
  rock: 0xa89a86,
  concrete: 0xd9cdb6,
  palmTrunk: 0x8d6a44,
  palmLeaf: 0x5f9b4a,
  sand: 0xeed9a8,
};

const matCache = new Map();
/** Material mat i facetat (estil low-poly). Es reutilitza per color. */
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (!matCache.has(key)) {
    matCache.set(
      key,
      new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...opts }),
    );
  }
  return matCache.get(key);
}

export function box(w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.position.set(x, y, z);
  return m;
}

export function cyl(rt, rb, h, color, seg = 8, opts) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, opts));
}

// ---------- Barca de pesca (llaüt amb cabina), proa cap a +Z ----------
function hullGeometry({ length = 6.4, beam = 1.55, depth = 0.55 } = {}) {
  // Seccions de popa a proa: [z, mitja mànega relativa, alçada de la borda]
  const L = length / 2;
  const S = [
    [-L, 0.8, 0.85],
    [-L * 0.62, 0.94, 0.85],
    [-L * 0.15, 1.0, 0.88],
    [L * 0.32, 0.93, 0.95],
    [L * 0.68, 0.64, 1.08],
    [L * 0.92, 0.28, 1.22],
    [L * 1.06, 0.0, 1.32],
  ];
  const ring = ([z, w, sheer]) => {
    const hw = w * beam;
    return [
      new THREE.Vector3(hw, sheer, z),
      new THREE.Vector3(hw * 0.86, 0.05, z),
      new THREE.Vector3(0, -depth, z),
      new THREE.Vector3(-hw * 0.86, 0.05, z),
      new THREE.Vector3(-hw, sheer, z),
    ];
  };
  const rings = S.map(ring);
  const pos = [];
  const col = [];
  const cBlue = new THREE.Color(PALETTE.hullBlue);
  const cCream = new THREE.Color(PALETTE.hullCream);
  const cRed = new THREE.Color(PALETTE.hullRed);
  const tri = (a, b, c) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    const y = (a.y + b.y + c.y) / 3;
    const k = y > 0.52 ? cBlue : y > -0.12 ? cCream : cRed;
    for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b);
  };
  // Afegim una línia intermèdia per a la franja blava: subdividim el tram superior
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i];
    const B = rings[i + 1];
    for (let j = 0; j < 4; j++) {
      const a0 = A[j], a1 = A[j + 1], b0 = B[j], b1 = B[j + 1];
      if (j === 0 || j === 3) {
        // Franja: tallem el panell superior a mitja alçada
        const top0 = j === 0 ? a0 : a1;
        const bot0 = j === 0 ? a1 : a0;
        const top1 = j === 0 ? b0 : b1;
        const bot1 = j === 0 ? b1 : b0;
        const m0 = top0.clone().lerp(bot0, 0.42);
        const m1 = top1.clone().lerp(bot1, 0.42);
        if (j === 0) {
          tri(top0, m0, top1); tri(m0, m1, top1);
          tri(m0, bot0, m1); tri(bot0, bot1, m1);
        } else {
          tri(bot0, m0, bot1); tri(m0, m1, bot1);
          tri(m0, top0, m1); tri(top0, top1, m1);
        }
      } else {
        tri(a0, a1, b0);
        tri(a1, b1, b0);
      }
    }
  }
  // Mirall del costat de babord: l'ordre dels vèrtexs ja és simètric; tanquem la popa (ispó)
  const T = rings[0];
  tri(T[0], T[4], T[1]);
  tri(T[1], T[4], T[3]);
  tri(T[1], T[3], T[2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return { geometry: g, sections: S, beam };
}

function buildBoat({ colors = {}, withCabin = true, scale = 1 } = {}) {
  const g = new THREE.Group();
  const hull = hullGeometry();
  const hullMesh = new THREE.Mesh(
    hull.geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide }),
  );
  if (colors.tint) hullMesh.material.color = new THREE.Color(colors.tint);
  g.add(hullMesh);

  // Coberta: polígon que segueix la borda
  const shape = new THREE.Shape();
  const S = hull.sections;
  S.forEach(([z, w], i) => (i === 0 ? shape.moveTo(w * hull.beam * 0.95, z) : shape.lineTo(w * hull.beam * 0.95, z)));
  [...S].reverse().forEach(([z, w]) => shape.lineTo(-w * hull.beam * 0.95, z));
  const deckGeo = new THREE.ShapeGeometry(shape);
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, mat(colors.deck || PALETTE.deck, { side: THREE.DoubleSide }));
  deck.position.y = 0.72;
  g.add(deck);

  // Regala de fusta (borda)
  for (const side of [1, -1]) {
    for (let i = 0; i < S.length - 1; i++) {
      const [z0, w0, s0] = S[i];
      const [z1, w1, s1] = S[i + 1];
      const a = new THREE.Vector3(side * w0 * hull.beam, s0, z0);
      const b = new THREE.Vector3(side * w1 * hull.beam, s1, z1);
      const len = a.distanceTo(b);
      const rail = box(0.14, 0.12, len + 0.05, PALETTE.woodDark);
      rail.position.copy(a).lerp(b, 0.5);
      rail.lookAt(b);
      g.add(rail);
    }
  }
  // Roda de proa (pal vertical a la proa, com a les làmines)
  const stem = box(0.16, 0.9, 0.16, PALETTE.wood, 0, 1.55, 3.32);
  stem.rotation.x = 0.15;
  g.add(stem);

  const parts = {};
  if (withCabin) {
    const cabin = new THREE.Group();
    cabin.add(box(1.8, 1.25, 1.6, PALETTE.cabin, 0, 0.62, 0));
    cabin.add(box(2.1, 0.16, 1.95, colors.roof || PALETTE.roof, 0, 1.33, 0));
    cabin.add(box(1.5, 0.05, 0.05, PALETTE.woodDark, 0, 1.25, 0.82));
    // Finestres il·luminades (càlides, mai inquietants)
    const winMat = { emissive: PALETTE.window, emissiveIntensity: 0.55 };
    for (const x of [-0.5, 0, 0.5]) cabin.add(box(0.36, 0.42, 0.04, PALETTE.window, x, 0.85, 0.81, winMat));
    for (const s of [1, -1]) {
      cabin.add(box(0.04, 0.4, 0.5, PALETTE.window, s * 0.91, 0.85, 0.25, winMat));
      cabin.add(box(0.04, 0.4, 0.4, PALETTE.window, s * 0.91, 0.85, -0.4, winMat));
    }
    cabin.add(box(0.5, 0.95, 0.04, PALETTE.wood, 0.45, 0.48, -0.81)); // porta
    // Radar i fanals
    const radar = cyl(0.22, 0.26, 0.24, 0xf2f2ee, 10);
    radar.position.set(-0.35, 1.53, 0.1);
    cabin.add(radar);
    for (const s of [1, -1]) {
      const lantern = box(0.18, 0.26, 0.18, 0xffd98a, s * 1.0, 1.0, 0.7, { emissive: 0xffc062, emissiveIntensity: 0.8 });
      cabin.add(lantern);
    }
    cabin.position.set(0, 0.72, -0.55);
    g.add(cabin);

    // Pal, botavara i obencs
    const mast = cyl(0.07, 0.09, 4.6, PALETTE.wood, 6);
    mast.position.set(0, 3.0, 1.15);
    g.add(mast);
    const boom = cyl(0.05, 0.05, 2.4, PALETTE.wood, 6);
    boom.rotation.x = Math.PI / 2 - 0.25;
    boom.position.set(0, 2.35, 0.1);
    g.add(boom);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x6b5236 });
    const top = new THREE.Vector3(0, 5.25, 1.15);
    for (const p of [[0, 1.3, 3.35], [0.95, 0.9, -1.2], [-0.95, 0.9, -1.2], [1.2, 0.95, 1.3], [-1.2, 0.95, 1.3]]) {
      const geo = new THREE.BufferGeometry().setFromPoints([top, new THREE.Vector3(...p)]);
      g.add(new THREE.Line(geo, lineMat));
    }
    // Bóta i caixes a popa
    const barrel = cyl(0.3, 0.3, 0.6, PALETTE.woodDark, 10);
    barrel.position.set(0.8, 1.02, -2.2);
    g.add(barrel);
    g.add(box(0.6, 0.45, 0.6, PALETTE.wood, -0.75, 0.95, -2.15));
    g.add(box(0.45, 0.3, 0.45, 0xc9a26b, -0.7, 1.32, -2.1));
    // Defenses blanques
    for (const s of [1, -1]) {
      for (const z of [-1.6, 0.4]) {
        const f = cyl(0.14, 0.14, 0.5, 0xf5f5f0, 8);
        f.position.set(s * 1.6, 0.45, z);
        g.add(f);
      }
    }
    // Punt on va el gos (proa)
    const dogSpot = new THREE.Object3D();
    dogSpot.position.set(0, 0.74, 2.05);
    g.add(dogSpot);
    parts.dogSpot = dogSpot;
    // Punt de la canya (per al suro)
    const rodTip = new THREE.Object3D();
    rodTip.position.set(1.7, 2.6, -1.8);
    g.add(rodTip);
    parts.rodTip = rodTip;
    const rod = cyl(0.025, 0.04, 2.6, 0x4b3a2a, 5);
    rod.position.set(1.25, 1.75, -1.9);
    rod.rotation.z = -0.55;
    rod.visible = false;
    g.add(rod);
    parts.rod = rod;
  } else {
    // Llaüt petit amarrat: només una tenda i un pal curt
    g.add(box(1.2, 0.5, 1.2, colors.roof || PALETTE.roof, 0, 0.98, -0.6));
    const m = cyl(0.06, 0.07, 2.4, PALETTE.wood, 6);
    m.position.set(0, 1.9, 1.0);
    g.add(m);
  }
  g.scale.setScalar(scale);
  g.userData.parts = parts;
  return g;
}

// ---------- Gos fidel (espanyol bretó blanc i marró) ----------
function buildDog() {
  const g = new THREE.Group();
  const W = PALETTE.dogWhite;
  const B = PALETTE.dogBrown;
  const body = new THREE.Group();
  body.add(box(0.42, 0.36, 0.8, W, 0, 0.42, 0));
  body.add(box(0.44, 0.12, 0.42, B, 0, 0.62, -0.12)); // taca del llom
  body.add(box(0.36, 0.42, 0.3, W, 0, 0.52, 0.32)); // pit
  for (const [x, z] of [[0.13, 0.28], [-0.13, 0.28], [0.13, -0.28], [-0.13, -0.28]]) {
    body.add(box(0.11, 0.3, 0.11, W, x, 0.15, z));
  }
  g.add(body);

  const head = new THREE.Group();
  head.add(box(0.34, 0.32, 0.34, B, 0, 0, 0));
  head.add(box(0.12, 0.3, 0.05, W, 0, 0.02, 0.17)); // clapa blanca
  head.add(box(0.2, 0.16, 0.22, W, 0, -0.07, 0.25)); // morro
  head.add(box(0.08, 0.06, 0.05, 0x2a1d17, 0, -0.01, 0.37)); // nas
  for (const s of [1, -1]) head.add(box(0.05, 0.05, 0.02, 0x221a14, s * 0.09, 0.06, 0.175)); // ulls
  const tongue = box(0.08, 0.02, 0.1, 0xe67a7a, 0, -0.17, 0.3);
  head.add(tongue);
  const earL = new THREE.Group();
  earL.add(box(0.08, 0.24, 0.16, B, 0, -0.1, 0));
  earL.position.set(0.19, 0.12, -0.02);
  const earR = earL.clone();
  earR.position.x = -0.19;
  head.add(earL, earR);
  head.position.set(0, 0.86, 0.42);
  g.add(head);
  // Collar
  g.add(box(0.38, 0.07, 0.3, PALETTE.collar, 0, 0.7, 0.36));

  const tail = new THREE.Group();
  const tailMesh = box(0.07, 0.07, 0.32, W, 0, 0, -0.16);
  tail.add(tailMesh);
  tail.position.set(0, 0.6, -0.4);
  tail.rotation.x = 0.6;
  g.add(tail);

  g.userData.parts = { body, head, tail, earL, earR, tongue };
  g.scale.setScalar(1.35);
  return g;
}

// ---------- Gavina ----------
function buildGull() {
  const g = new THREE.Group();
  g.add(box(0.18, 0.18, 0.6, 0xffffff, 0, 0, 0));
  g.add(box(0.12, 0.12, 0.16, 0xffffff, 0, 0.06, 0.34));
  g.add(box(0.05, 0.04, 0.12, 0xf0b23a, 0, 0.05, 0.47));
  const wl = new THREE.Group();
  wl.add(box(0.8, 0.03, 0.26, 0xe9eef2, 0.4, 0, 0));
  wl.add(box(0.2, 0.035, 0.2, 0x4a4f55, 0.75, 0, -0.02));
  const wr = wl.clone();
  wr.scale.x = -1;
  g.add(wl, wr);
  g.userData.parts = { wl, wr };
  return g;
}

// ---------- Edificis i decorat del port ----------
function gableRoof(w, d, h, color) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 - 0.25, 0);
  s.lineTo(0, h);
  s.lineTo(w / 2 + 0.25, 0);
  s.lineTo(-w / 2 - 0.25, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d + 0.5, bevelEnabled: false });
  geo.translate(0, 0, -(d + 0.5) / 2);
  return new THREE.Mesh(geo, mat(color));
}

function buildHouse({ w = 6, d = 6, h = 6, color = 0xf2c38b, roof = PALETTE.terracotta, shutters = 0x3f7f6a, floors = 2 } = {}) {
  const g = new THREE.Group();
  g.add(box(w, h, d, color, 0, h / 2, 0));
  const r = gableRoof(w, d, 1.6, roof);
  r.position.y = h;
  g.add(r);
  // Finestres amb porticons a la façana que mira al mar (+X local)
  const cols = Math.max(1, Math.floor(d / 2.2));
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const z = -d / 2 + (c + 0.5) * (d / cols);
      const y = 1.6 + f * (h / floors);
      g.add(box(0.1, 1.1, 0.7, 0x5a4636, w / 2 + 0.02, y, z));
      g.add(box(0.12, 1.1, 0.28, shutters, w / 2 + 0.04, y, z - 0.5));
      g.add(box(0.12, 1.1, 0.28, shutters, w / 2 + 0.04, y, z + 0.5));
    }
  }
  return g;
}

function buildPalm(height = 6) {
  const g = new THREE.Group();
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const s = cyl(0.22 - i * 0.02, 0.26 - i * 0.02, height / segs, PALETTE.palmTrunk, 6);
    s.position.set(i * 0.06, (i + 0.5) * (height / segs), 0);
    g.add(s);
  }
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3, 4), mat(PALETTE.palmLeaf));
    leaf.scale.z = 0.25;
    leaf.position.set(0.3, height, 0);
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 7) * Math.PI * 2;
    leaf.rotation.z = -Math.PI / 2 - 0.5;
    leaf.position.x = 1.4;
    leaf.position.y = height - 0.4;
    pivot.add(leaf);
    g.add(pivot);
  }
  return g;
}

function buildRock(r = 3, color = PALETTE.rock, seed = 1) {
  const geo = new THREE.DodecahedronGeometry(r, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + 0.35 * Math.abs(Math.sin(i * 12.9898 * seed));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat(color));
}

function buildBuoy(color = 'green') {
  const g = new THREE.Group();
  const c = color === 'green' ? 0x2f9a5a : 0xd24a3a;
  const base = cyl(0.9, 1.1, 1.0, c, 10);
  base.position.y = 0.2;
  g.add(base);
  const cage = cyl(0.35, 0.55, 1.8, c, 6);
  cage.position.y = 1.5;
  g.add(cage);
  if (color === 'green') {
    const top = cyl(0.4, 0.4, 0.4, c, 6);
    top.position.y = 2.6;
    g.add(top);
  } else {
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.6, 6), mat(c));
    top.position.y = 2.7;
    g.add(top);
  }
  const lamp = box(0.2, 0.25, 0.2, 0xfff1c2, 0, 3.05, 0, { emissive: 0xfff1c2, emissiveIntensity: 0.6 });
  g.add(lamp);
  return g;
}

/** Fanal de bocana (torre petita de port, verda) */
function buildHarbourLight(color = 0x2f9a5a) {
  const g = new THREE.Group();
  const t = cyl(0.9, 1.2, 6, 0xf4efe6, 8);
  t.position.y = 3;
  g.add(t);
  for (const y of [1.5, 3.5]) {
    const band = cyl(1.0, 1.05, 0.9, color, 8);
    band.position.y = y;
    g.add(band);
  }
  const lamp = cyl(0.6, 0.6, 0.9, 0xfff1c2, 8, { emissive: 0xffe3a0, emissiveIntensity: 0.5 });
  lamp.position.y = 6.5;
  g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.8, 8), mat(color));
  cap.position.y = 7.3;
  g.add(cap);
  return g;
}

/** Drassana: nau amb porta gran i una grada amb un casc en reparació */
function buildShipyard() {
  const g = new THREE.Group();
  g.add(box(10, 6, 12, 0xe9d7b5, 0, 3, 0));
  const roof = gableRoof(10, 12, 2.4, 0x9c4f32);
  roof.position.y = 6;
  roof.rotation.y = Math.PI / 2;
  g.add(roof);
  g.add(box(0.2, 4.4, 6, 0x6b4a2c, 5.05, 2.2, 0)); // porta gran
  g.add(box(0.25, 0.25, 6.4, 0x8d6a44, 5.1, 4.5, 0));
  const ramp = box(10, 0.4, 5, 0xbfae92, 9.5, 0.1, 0);
  ramp.rotation.z = -0.08;
  g.add(ramp);
  return g;
}

/** Llotja: edifici allargat amb arcades */
function buildLlotja() {
  const g = new THREE.Group();
  g.add(box(8, 5, 16, 0xf0e2c4, 0, 2.5, 0));
  const roof = gableRoof(8, 16, 1.8, PALETTE.terracotta);
  roof.position.y = 5;
  roof.rotation.y = 0;
  g.add(roof);
  for (let i = 0; i < 4; i++) {
    g.add(box(0.15, 2.6, 2.4, 0x6e8fa3, 4.02, 1.4, -5.4 + i * 3.6));
  }
  g.add(box(0.2, 0.8, 9, 0x2f6688, 4.1, 4.1, 0)); // rètol
  return g;
}

function buildCloud(seed = 1) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, emissive: 0xffe9d2, emissiveIntensity: 0.35 });
  const n = 4 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(6 + ((seed * (i + 3)) % 5), 0), m);
    s.position.set(i * 8 - n * 4, ((seed + i) % 3) * 2, ((seed * i) % 5) - 2);
    s.scale.y = 0.6;
    g.add(s);
  }
  return g;
}


// ---------- Fase 2: personatges i decorats de la costa ----------

/** El Capità (jersei de ratlles blau i blanc, gorra groga), dret a la coberta */
function buildCaptain() {
  const g = new THREE.Group();
  const legs = 0x6b4a2c;
  g.add(box(0.18, 0.7, 0.2, legs, -0.11, 0.35, 0));
  g.add(box(0.18, 0.7, 0.2, legs, 0.11, 0.35, 0));
  // Jersei de ratlles
  for (let i = 0; i < 5; i++) g.add(box(0.5, 0.13, 0.3, i % 2 ? 0xffffff : 0x2f5f9a, 0, 0.78 + i * 0.13, 0));
  for (const s of [1, -1]) {
    const arm = box(0.12, 0.6, 0.14, 0x2f5f9a, s * 0.32, 1.05, 0);
    arm.rotation.z = s * 0.15;
    g.add(arm);
    g.add(box(0.11, 0.11, 0.11, 0xf0c09a, s * 0.36, 0.72, 0));
  }
  g.add(box(0.3, 0.3, 0.3, 0xf0c09a, 0, 1.55, 0)); // cap
  g.add(box(0.36, 0.12, 0.36, 0xf2c230, 0, 1.74, 0)); // gorra groga
  g.add(box(0.36, 0.04, 0.16, 0x2a3a5a, 0, 1.69, 0.22)); // visera
  g.add(box(0.05, 0.05, 0.02, 0x2a1d17, 0.07, 1.58, 0.16));
  g.add(box(0.05, 0.05, 0.02, 0x2a1d17, -0.07, 1.58, 0.16));
  return g;
}

/** Veler esportiu (Port Balís) */
function buildSailboat(color = 0xffffff) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.5, 6, 6, 1), mat(color));
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1, 1, 0.55);
  hull.position.y = 0.4;
  g.add(hull);
  const mast = cyl(0.06, 0.08, 8, 0xd8d8d8, 5);
  mast.position.set(0, 4.4, 0.6);
  g.add(mast);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6.5, 3, 1), mat(0xfbf6ea, { side: THREE.DoubleSide }));
  sail.scale.set(0.05, 1, 1);
  sail.position.set(0, 4.2, -0.4);
  g.add(sail);
  return g;
}

/** Edifici modern de línies rectes i terrat (Premià, Mataró) */
function buildBlock({ w = 10, d = 8, h = 12, color = 0xf4f1ea, accent = 0x6aa6c8 } = {}) {
  const g = new THREE.Group();
  g.add(box(w, h, d, color, 0, h / 2, 0));
  g.add(box(w + 0.4, 0.4, d + 0.4, 0xd9d4c8, 0, h + 0.2, 0));
  const floors = Math.max(2, Math.floor(h / 3));
  for (let f = 0; f < floors; f++) {
    g.add(box(0.12, 1.2, d * 0.8, accent, w / 2 + 0.02, 1.8 + f * 3, 0));
  }
  return g;
}

/** Grua de port (Mataró) */
function buildCrane(color = 0xe2a13a) {
  const g = new THREE.Group();
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) g.add(box(0.4, 10, 0.4, color, x, 5, z));
  g.add(box(3.6, 0.6, 3.6, color, 0, 10, 0));
  const arm = box(16, 0.7, 0.9, color, 5, 11, 0);
  g.add(arm);
  g.add(box(2, 1.6, 2, 0x5a6a78, 0, 11.2, 0));
  return g;
}

function buildContainer(color = 0x3f7fa8) {
  return box(6, 2.5, 2.4, color, 0, 1.25, 0);
}

/** Far de Calella (1859): torre blanca amb llanterna i la casa del faroner */
function buildLighthouse() {
  const g = new THREE.Group();
  const tower = cyl(1.6, 2.2, 13, 0xf7f3ea, 10);
  tower.position.y = 6.5;
  g.add(tower);
  const gallery = cyl(2.3, 2.3, 0.4, 0x5a4a3a, 10);
  gallery.position.y = 13.2;
  g.add(gallery);
  const lamp = cyl(1.2, 1.2, 1.8, 0xfff3c0, 10, { emissive: 0xffd36b, emissiveIntensity: 0.9 });
  lamp.position.y = 14.3;
  g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.6, 10), mat(0xb5553a));
  cap.position.y = 16;
  g.add(cap);
  const house = new THREE.Group();
  house.add(box(7, 4, 6, 0xf7f3ea, 0, 2, 0));
  const roof = gableRoof(7, 6, 1.6, 0xc8643b);
  roof.position.y = 4;
  house.add(roof);
  house.position.set(-5.5, 0, 0);
  g.add(house);
  // Feix de llum giratori (suau; més visible cap al vespre)
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 14.3;
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beamGeo = new THREE.ConeGeometry(4.5, 90, 12, 1, true);
  beamGeo.translate(0, -45, 0);
  beamGeo.rotateZ(Math.PI / 2);
  for (const s of [1, -1]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.y = s > 0 ? 0 : Math.PI;
    beamPivot.add(beam);
  }
  g.add(beamPivot);
  g.userData.parts = { beamPivot, beamMat };
  return g;
}

/** Les Torretes: torre quadrada en ruïnes del telègraf òptic (s. XIX) */
function buildTorreta() {
  const g = new THREE.Group();
  const stone = 0xc9b48e;
  g.add(box(6, 9, 6, stone, 0, 4.5, 0));
  g.add(box(6.4, 0.6, 6.4, 0xb59f78, 0, 9.3, 0));
  // Merlets trencats
  for (const [x, z, h] of [[-2.6, -2.6, 1.6], [2.6, -2.6, 0.8], [-2.6, 2.6, 1.2]]) g.add(box(1.2, h, 1.2, stone, x, 9.6 + h / 2, z));
  g.add(box(0.1, 1.6, 1, 0x4a3a2a, 3.02, 6.5, 0));
  g.add(box(0.1, 2.4, 1.4, 0x4a3a2a, 3.02, 1.2, 0));
  return g;
}

/** Boia groga de senyalització (bancs de sorra, praderia protegida) */
function buildMarker(color = 0xf2c230) {
  const g = new THREE.Group();
  const base = cyl(0.6, 0.8, 0.8, color, 8);
  base.position.y = 0.2;
  g.add(base);
  const post = cyl(0.12, 0.12, 1.6, color, 6);
  post.position.y = 1.4;
  g.add(post);
  const x1 = box(0.8, 0.14, 0.14, 0x2a2a2a, 0, 2.2, 0);
  x1.rotation.z = 0.7;
  const x2 = x1.clone();
  x2.rotation.z = -0.7;
  g.add(x1, x2);
  return g;
}

/** Llaüt varat a la sorra (Calella) */
function buildBeachBoat(color = 0x2f6688) {
  const b = buildBoat({ withCabin: false, colors: { roof: color } });
  b.scale.setScalar(0.65);
  b.rotation.z = 0.12;
  return b;
}

function buildTree(h = 5) {
  const g = new THREE.Group();
  const t = cyl(0.25, 0.35, h * 0.45, PALETTE.palmTrunk, 5);
  t.position.y = h * 0.22;
  g.add(t);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(h * 0.35, 0), mat(0x6f9a4a));
  crown.position.y = h * 0.62;
  crown.scale.y = 0.8;
  g.add(crown);
  return g;
}

// ---------- Fusió de geometria estàtica ----------
// Milers de cases i palmeres serien milers de crides de dibuix. Les ajuntem per material:
// queda una sola malla per color (rendiment fluid també en mòbil).
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const byMat = new Map();
  const remove = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return;
    if (o.material.vertexColors || o.material.transparent || Array.isArray(o.material)) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    geo.applyMatrix4(o.matrixWorld);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  const out = new THREE.Group();
  for (const [m, geos] of byMat) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    out.add(new THREE.Mesh(merged, m));
    for (const g of geos) g.dispose();
  }
  return out;
}

// ---------- Registre ----------

// ======================= Fase 3: submarinisme =======================

/** Bussejador nedant en horitzontal (cap a +Z): neoprè, ampolla, aletes, ulleres i escàner. */
function buildDiver() {
  const g = new THREE.Group();
  const suit = 0x22506a;
  const trim = 0x2fb0a0;
  const torso = box(0.46, 0.32, 0.86, suit, 0, 0, 0.05);
  g.add(torso);
  g.add(box(0.48, 0.06, 0.5, trim, 0, 0.0, 0.1)); // franja lateral
  // Ampolla d'oxigen a l'esquena
  const tank = cyl(0.13, 0.13, 0.72, 0xf2c230, 10);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0, 0.26, -0.02);
  g.add(tank);
  const valve = cyl(0.05, 0.05, 0.1, 0x8a9098, 6);
  valve.rotation.x = Math.PI / 2;
  valve.position.set(0, 0.26, 0.4);
  g.add(valve);
  // Cap amb caputxa, ulleres i regulador
  const head = new THREE.Group();
  head.position.set(0, 0.05, 0.6);
  head.add(box(0.28, 0.28, 0.3, suit, 0, 0, 0));
  head.add(box(0.2, 0.16, 0.06, 0xf0c09a, 0, -0.01, 0.15));
  head.add(box(0.24, 0.12, 0.05, 0x9fe0f0, 0, 0.05, 0.18, { emissive: 0x2a6a7a, emissiveIntensity: 0.4, roughness: 0.2 }));
  head.add(box(0.27, 0.04, 0.04, 0x2a2a2a, 0, 0.05, 0.16));
  head.add(box(0.07, 0.07, 0.07, 0x2a2a2a, 0, -0.1, 0.17));
  g.add(head);
  // Braços: l'esquerre endavant, el dret porta l'escàner
  const armL = new THREE.Group();
  armL.position.set(0.26, -0.02, 0.35);
  armL.add(box(0.1, 0.1, 0.46, suit, 0, 0, 0.2));
  armL.add(box(0.09, 0.09, 0.09, 0x2a2a2a, 0, 0, 0.46));
  armL.rotation.y = -0.25;
  g.add(armL);
  const armR = new THREE.Group();
  armR.position.set(-0.26, -0.02, 0.35);
  armR.add(box(0.1, 0.1, 0.46, suit, 0, 0, 0.2));
  const scanner = new THREE.Group();
  scanner.position.set(0, -0.02, 0.5);
  scanner.add(box(0.12, 0.1, 0.2, 0xf2f2ee, 0, 0, 0));
  scanner.add(box(0.09, 0.07, 0.03, 0x5ff0d0, 0, 0, 0.11, { emissive: 0x2fd0b0, emissiveIntensity: 1.2 }));
  const scannerTip = new THREE.Object3D();
  scannerTip.position.set(0, 0, 0.14);
  scanner.add(scannerTip);
  armR.add(scanner);
  armR.rotation.y = 0.2;
  g.add(armR);
  // Cames i aletes (bategen en nedar)
  const legs = [];
  for (const sx of [0.12, -0.12]) {
    const leg = new THREE.Group();
    leg.position.set(sx, -0.02, -0.38);
    leg.add(box(0.15, 0.15, 0.62, suit, 0, 0, -0.3));
    const fin = box(0.24, 0.03, 0.46, 0xf2c230, 0, 0, -0.82);
    leg.add(fin);
    g.add(leg);
    legs.push(leg);
  }
  g.userData.parts = { head, armL, armR, scanner, scannerTip, legL: legs[0], legR: legs[1] };
  return g;
}

/** Fauna marina per silueta (`form`) a mida real (exagerada una mica perquè es vegi bé). */
function buildMarine(m) {
  const g = new THREE.Group();
  const c = m.colors;
  const L = Math.max(0.28, m.len * 1.25);
  const parts = {};
  const ell = (sx, sy, sz, color, x = 0, y = 0, z = 0, opts) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), mat(color, opts));
    e.scale.set(sx, sy, sz);
    e.position.set(x, y, z);
    return e;
  };
  const eyes = (x, y, z, r = 0.05) => {
    for (const s of [1, -1]) g.add(box(r, r, r, 0x1a1410, s * x, y, z));
  };
  const tail = (w, h, z, color) => {
    const t = new THREE.Group();
    t.position.z = z;
    // Aleta vertical: pla YZ
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h / 2, -w), new THREE.Vector3(0, -h / 2, -w)]);
    geo.computeVertexNormals();
    t.add(new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide })));
    g.add(t);
    parts.tail = t;
    return t;
  };
  const f = m.form;
  if (f === 'seahorse') {
    const s = L;
    g.add(ell(0.16 * s, 0.5 * s, 0.24 * s, c.body, 0, 0, 0));
    g.add(ell(0.14 * s, 0.16 * s, 0.22 * s, c.body, 0, 0.32 * s, 0.04 * s));
    const snout = cyl(0.03 * s, 0.03 * s, 0.18 * s, c.accent, 5);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.32 * s, 0.2 * s);
    g.add(snout);
    for (let i = 0; i < 4; i++) g.add(ell(0.08 * s * (1 - i * 0.18), 0.1 * s, 0.08 * s, c.accent, 0, -0.28 * s - i * 0.08 * s, -0.05 * s * Math.sin(i)));
    g.add(ell(0.02 * s, 0.22 * s, 0.1 * s, c.belly, 0, 0.05 * s, -0.12 * s));
    eyes(0.06 * s, 0.35 * s, 0.08 * s, 0.03 * s);
  } else if (f === 'pipe') {
    const p = cyl(0.025 * L, 0.02 * L, L, c.body, 6);
    g.add(p);
    const sn = cyl(0.012 * L, 0.012 * L, 0.12 * L, c.accent, 5);
    sn.position.y = 0.55 * L;
    g.add(sn);
  } else if (f === 'eel') {
    parts.segs = [];
    let parent = g;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const seg = new THREE.Group();
      seg.position.z = i === 0 ? 0 : -L / n;
      const r = 0.07 * L * (1 - i * 0.1);
      seg.add(ell(r * 1.6, r * 1.9, L / n * 1.25, i === 0 ? c.body : c.body, 0, 0, -L / n / 2));
      if (i === 0) {
        seg.add(box(r * 0.5, r * 0.5, r * 0.5, 0x1a1410, r * 0.7, r * 0.5, L / n * 0.1));
        seg.add(box(r * 0.5, r * 0.5, r * 0.5, 0x1a1410, -r * 0.7, r * 0.5, L / n * 0.1));
        if (m.id === 'murena') seg.add(ell(r * 1.7, r * 1.95, L / n * 1.2, c.belly, 0, 0, -L / n / 2, { wireframe: false, transparent: true, opacity: 0.35 }));
      }
      parent.add(seg);
      parts.segs.push(seg);
      parent = seg;
    }
  } else if (f === 'flat' || f === 'ray') {
    const disc = ell(f === 'ray' ? L * 0.8 : L * 0.55, L * 0.08, f === 'ray' ? L * 0.7 : L, c.body);
    g.add(disc);
    for (let i = 0; i < 5; i++) g.add(ell(L * 0.08, L * 0.02, L * 0.08, c.accent, (Math.sin(i * 2.4) * L) * 0.18, L * 0.04, (Math.cos(i * 1.7) * L) * 0.25));
    if (f === 'ray') {
      const t = cyl(0.02 * L, 0.01 * L, L * 0.6, c.body, 5);
      t.rotation.x = Math.PI / 2;
      t.position.z = -L * 0.6;
      g.add(t);
    }
    for (const s of [1, -1]) g.add(box(L * 0.04, L * 0.04, L * 0.04, 0x1a1410, s * L * 0.05, L * 0.05, L * 0.3));
  } else {
    // Peixos «normals»
    const prop = {
      fusiform: [0.26, 0.34], slim: [0.18, 0.22], deep: [0.26, 0.6], tall: [0.16, 0.82], scorpion: [0.36, 0.4], goby: [0.24, 0.24],
    }[f] || [0.26, 0.34];
    const [w, h] = prop;
    g.add(ell(w * L, h * L, L * 0.8, c.body, 0, 0, 0));
    g.add(ell(w * L * 0.92, h * L * 0.55, L * 0.66, c.belly, 0, -h * L * 0.22, 0.02 * L));
    // Ratlla o taca d'accent
    if (f === 'slim' || m.id === 'salpa_viva' || m.id === 'llobarro_viu' || m.id === 'cervia') g.add(ell(w * L * 1.02, h * L * 0.12, L * 0.62, c.accent, 0, h * L * 0.08, 0));
    else g.add(ell(w * L * 1.04, h * L * 0.28, L * 0.14, c.accent, 0, 0, -0.26 * L));
    // Aleta dorsal
    const dors = box(0.02 * L, h * L * (f === 'scorpion' ? 0.5 : 0.32), L * 0.36, f === 'scorpion' ? c.accent : c.body, 0, h * L * 0.5, -0.02 * L);
    g.add(dors);
    tail(L * 0.26, h * L * 1.05, -L * 0.36, c.body);
    eyes(w * L * 0.42, h * L * 0.14, L * 0.28, Math.max(0.025, L * 0.05));
    if (m.id === 'orada_viva') g.add(box(w * L * 0.8, 0.02 * L, 0.04 * L, 0xf2c23a, 0, h * L * 0.22, L * 0.3));
  }
  g.userData.parts = parts;
  return g;
}

/** Bossa d'una mata de posidònia (diverses fulles en cinta). Geometria per a InstancedMesh. */
export function posidoniaClusterGeometry() {
  const geos = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const h = 0.7 + ((i * 37) % 10) / 10 * 0.6;
    const p = new THREE.PlaneGeometry(0.09, h, 1, 4);
    p.translate(0, h / 2, 0);
    p.rotateY((i / n) * Math.PI);
    p.rotateZ((((i * 53) % 7) - 3) * 0.06);
    p.translate(Math.cos(i * 2.1) * 0.12, 0, Math.sin(i * 2.1) * 0.12);
    geos.push(p);
  }
  return mergeGeometries(geos, false);
}

/** Mostra del fons (petxina, tub, egagròpila, ampolla o xarxa). */
function buildSample(type) {
  const g = new THREE.Group();
  if (type === 'petxina') {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf2dcc0));
    sh.scale.set(1, 0.45, 1.1);
    g.add(sh);
  } else if (type === 'sediment') {
    const t = cyl(0.07, 0.07, 0.36, 0xe8f0f2, 8, { transparent: true, opacity: 0.8 });
    t.position.y = 0.18;
    g.add(t);
    const s = cyl(0.06, 0.06, 0.18, 0xc9a56a, 8);
    s.position.y = 0.1;
    g.add(s);
    g.add(box(0.16, 0.06, 0.16, 0x3a8fb0, 0, 0.38, 0));
  } else if (type === 'egagropila') {
    g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(0x8a6a3a)));
  } else if (type === 'mostra_aigua') {
    const b = cyl(0.09, 0.09, 0.3, 0xbfe6ee, 8, { transparent: true, opacity: 0.85 });
    b.position.y = 0.15;
    g.add(b);
    g.add(box(0.1, 0.06, 0.1, 0x3a8fb0, 0, 0.33, 0));
  } else {
    const net = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6, 4, 3), mat(0x5a8a8a, { wireframe: true }));
    net.rotation.x = -Math.PI / 2 + 0.3;
    g.add(net);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), mat(0xe2a03a));
    fl.position.set(0.35, 0.1, 0.2);
    g.add(fl);
  }
  return g;
}

/** Boia de busseig amb la bandera (vermella amb franja blanca en diagonal). */
function buildDiveBuoy() {
  const g = new THREE.Group();
  const b = cyl(0.55, 0.75, 0.9, 0xf2f2ee, 10);
  b.position.y = 0.3;
  g.add(b);
  g.add(cyl(0.06, 0.06, 2.6, 0x8a9098, 6).translateY(2));
  const flag = new THREE.Group();
  flag.position.set(0.55, 2.8, 0);
  flag.add(box(1, 0.7, 0.03, 0xd2302a));
  const stripe = box(1.15, 0.14, 0.035, 0xffffff);
  stripe.rotation.z = -0.6;
  flag.add(stripe);
  g.add(flag);
  g.userData.parts = { flag };
  return g;
}

/** Afegeix un constructor de model des d'un altre mòdul (p. ex. world/archaeoModels.js). */
export function registerBuilder(name, fn) {
  builders[name] = fn;
}

const builders = {
  boat: buildBoat,
  dog: buildDog,
  gull: buildGull,
  house: buildHouse,
  palm: buildPalm,
  rock: buildRock,
  buoy: buildBuoy,
  harbourLight: buildHarbourLight,
  shipyard: buildShipyard,
  llotja: buildLlotja,
  cloud: buildCloud,
  captain: buildCaptain,
  sailboat: buildSailboat,
  block: buildBlock,
  crane: buildCrane,
  container: buildContainer,
  lighthouse: buildLighthouse,
  torreta: buildTorreta,
  marker: buildMarker,
  beachBoat: buildBeachBoat,
  tree: buildTree,
  diver: buildDiver,
  marine: buildMarine,
  sample: buildSample,
  diveBuoy: buildDiveBuoy,
};

const glbSources = new Map();
let loader = null;

/** Registra un .glb per substituir un model procedural. */
export function registerGLB(name, url, { scale = 1, rotationY = 0, offset = [0, 0, 0] } = {}) {
  glbSources.set(name, { url, scale, rotationY, offset });
}

/**
 * Crea un model pel nom. `...args` es passen al constructor procedural.
 * Retorna un Group al moment; si hi ha .glb registrat el substitueix quan acaba de carregar.
 */
export function createModel(name, ...args) {
  const build = builders[name];
  if (!build) throw new Error(`Model desconegut: ${name}`);
  const holder = new THREE.Group();
  holder.name = name;
  const proc = build(...args);
  holder.add(proc);
  holder.userData.parts = proc.userData.parts || {};

  const src = glbSources.get(name);
  if (src) {
    loader = loader || new GLTFLoader();
    loader.load(
      src.url,
      (gltf) => {
        const scene = gltf.scene;
        scene.scale.setScalar(src.scale);
        scene.rotation.y = src.rotationY;
        scene.position.set(...src.offset);
        // Conservem els punts d'ancoratge (p. ex. on seu el gos) del model procedural
        proc.traverse((o) => {
          if (o.isMesh || o.isLine) o.visible = false;
        });
        holder.add(scene);
        holder.userData.gltf = gltf;
      },
      undefined,
      (err) => console.warn(`[models] No s'ha pogut carregar ${src.url}; es manté el model procedural.`, err),
    );
  }
  return holder;
}
