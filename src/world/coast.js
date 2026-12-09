// La costa del Maresme en 3D (Fase 2): terreny, cinc ports amb identitat pròpia,
// pobles, el cap de Calella amb el Far (1859) i Les Torretes.
// Les mides i posicions surten de core/worldLayout.js perquè la física i el dibuix coincideixin.
// Tot el decorat estàtic es fusiona per material (mergeStatic) per mantenir-ho fluid en mòbil.

import * as THREE from 'three';
import { LAYOUT, coastX, terrainHeight } from '../core/worldLayout.js';
import { OPEN_ZONES } from '../data/marineLife.js';
import { createModel, mat, mergeStatic, PALETTE } from './models.js';

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function terrain() {
  const minX = -760;
  const maxX = -10;
  const minZ = -2320;
  const maxZ = 460;
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, 75, 278);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const p = geo.attributes.position;
  const colors = [];
  const sand = new THREE.Color(PALETTE.sand);
  const town = new THREE.Color(0xdcc79c);
  const green = new THREE.Color(0x7fae5a);
  const olive = new THREE.Color(0x9aa85e);
  const dry = new THREE.Color(0xc9b27a);
  const cliff = new THREE.Color(0xb99a72);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const y = terrainHeight(x, z);
    p.setY(i, y);
    const back = coastX(z) - x;
    let c;
    if (y > 8 && back < 40) c = cliff;
    else if (back < 14) c = sand;
    else if (back < 90) c = town.clone().lerp(dry, Math.max(0, Math.sin(z * 0.05)) * 0.4);
    else c = green.clone().lerp(olive, 0.5 + 0.5 * Math.sin(x * 0.04 + z * 0.02));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
}

function boxFromRect(r, yBottom, yTop, color) {
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, yTop - yBottom, d), mat(color));
  m.position.set((r.minX + r.maxX) / 2, (yTop + yBottom) / 2, (r.minZ + r.maxZ) / 2);
  return m;
}

/** Escullera de blocs davant dels dics (una sola InstancedMesh per a tota la costa) */
function ripRap(sides, rnd) {
  const geo = new THREE.DodecahedronGeometry(1.6, 0);
  const max = 1400;
  const inst = new THREE.InstancedMesh(geo, mat(0xb6a68e), max);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let n = 0;
  for (const { r, side } of sides) {
    const along = side[0] === 'x' ? r.maxZ - r.minZ : r.maxX - r.minX;
    const k = Math.max(1, Math.floor(along / 2.2));
    for (let i = 0; i < k && n < max; i++) {
      const t = (i + rnd()) / k;
      let x;
      let z;
      if (side === 'x+') { x = r.maxX + 0.6 + rnd() * 1.6; z = r.minZ + t * (r.maxZ - r.minZ); }
      if (side === 'z-') { z = r.minZ - 0.6 - rnd() * 1.6; x = r.minX + t * (r.maxX - r.minX); }
      if (side === 'z+') { z = r.maxZ + 0.6 + rnd() * 1.6; x = r.minX + t * (r.maxX - r.minX); }
      e.set(rnd() * 3, rnd() * 3, rnd() * 3);
      q.setFromEuler(e);
      const s = 0.7 + rnd() * 0.7;
      m4.compose(new THREE.Vector3(x, -0.2 + rnd(), z), q, new THREE.Vector3(s, s * 0.8, s));
      inst.setMatrixAt(n++, m4);
    }
  }
  inst.count = n;
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

const PASTEL = [0xf2c38b, 0xf4a98c, 0xf7dd9c, 0xe9b7a0, 0xbcd9c8, 0xf3e1c4, 0xe5a46b, 0xd7c3e0];
const SHUTTERS = [0x3f7f6a, 0x2f6688, 0x6a8f3f, 0x8a3f3f];

/** Poble de cases mediterrànies al llarg d'un tram de costa */
function town(statics, rnd, z0, z1, { rows = 3, density = 1, avoid = [] } = {}) {
  for (let row = 0; row < rows; row++) {
    for (let z = z0; z < z1; z += (9 + rnd() * 4) / density) {
      if (avoid.some(([a, b]) => z > a && z < b)) continue;
      const back = 20 + row * 11 + rnd() * 3;
      const x = coastX(z) - back;
      const h = 5 + rnd() * 6 + row * 1.5;
      const house = createModel('house', {
        w: 6 + rnd() * 2,
        d: 6 + rnd() * 2,
        h,
        color: PASTEL[Math.floor(rnd() * PASTEL.length)],
        shutters: SHUTTERS[Math.floor(rnd() * SHUTTERS.length)],
        floors: h > 8 ? 3 : 2,
      });
      house.position.set(x, terrainHeight(x, z) - 0.3, z);
      statics.add(house);
    }
  }
}

function palms(statics, rnd, z0, z1, avoid = []) {
  for (let z = z0; z < z1; z += 14) {
    if (avoid.some(([a, b]) => z > a && z < b)) continue;
    const x = coastX(z) - 5 - rnd() * 2;
    const palm = createModel('palm', 5 + rnd() * 2.5);
    palm.position.set(x, terrainHeight(x, z) - 0.2, z + rnd() * 4);
    statics.add(palm);
  }
}

function trees(statics, rnd, z0, z1) {
  for (let i = 0; i < (z1 - z0) / 18; i++) {
    const z = z0 + rnd() * (z1 - z0);
    const x = coastX(z) - 70 - rnd() * 220;
    const t = createModel('tree', 4 + rnd() * 4);
    t.position.set(x, terrainHeight(x, z) - 0.3, z);
    statics.add(t);
  }
}

/** Un port: dics, pantalans, barques i edificis segons el seu estil */
function harbor(h, statics, dynamic, rnd, rip) {
  const [contradic, dic, brac, moll] = h.breakwaters;
  for (const b of h.breakwaters) statics.add(boxFromRect(b, -3, b === moll ? 1.6 : 2.4, b === moll ? 0xd8cbb0 : PALETTE.concrete));
  statics.add(boxFromRect({ minX: dic.maxX - 1.6, maxX: dic.maxX, minZ: dic.minZ, maxZ: dic.maxZ }, 2.4, 4.2, 0xcbbd9f));
  rip.push({ r: dic, side: 'x+' }, { r: contradic, side: 'z-' }, { r: brac, side: 'z+' }, { r: { minX: dic.minX, maxX: dic.maxX, minZ: dic.maxZ, maxZ: dic.maxZ }, side: 'z+' });

  for (const p of h.piers) {
    statics.add(boxFromRect(p, 0.6, 1.0, 0xa87a4d));
    for (let x = p.minX + 2; x < p.maxX; x += 4) {
      for (const z of [p.minZ, p.maxZ]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 6), mat(PALETTE.woodDark));
        post.position.set(x, -0.2, z);
        statics.add(post);
      }
    }
  }
  for (const l of h.lights) {
    const m = createModel('harbourLight', l.color === 'green' ? 0x2f9a5a : 0xd24a3a);
    m.position.set(l.x, 2.4, l.z);
    statics.add(m);
  }
  for (const b of h.buoys) {
    const m = createModel('buoy', b.color);
    m.position.set(b.x, 0, b.z);
    dynamic.buoys.push(m);
    dynamic.group.add(m);
  }

  const cx = h.coast;
  const z0 = h.z;
  const [p1, p2] = h.piers;
  const mooredAt = (list, scale = 0.75) => {
    for (const b of list) {
      const m = createModel(b.kind || 'boat', b.kind === 'sailboat' ? b.color : { withCabin: false, colors: { roof: b.color } });
      // Cada barca amarrada es fusiona per material (de ~40 malles a unes poques): menys crides de dibuix.
      m.add(mergeStatic(m));
      m.position.set(b.x, 0.05, b.z);
      m.rotation.y = b.h ?? -Math.PI / 2;
      if (b.kind !== 'sailboat') m.scale.setScalar(scale);
      dynamic.moored.push(m);
      dynamic.group.add(m);
    }
  };

  if (h.style === 'classic') {
    // Port Masnou (Fase 1)
    const llotja = createModel('llotja');
    llotja.position.set(cx - 8, 1.2, z0 - 12);
    statics.add(llotja);
    const yard = createModel('shipyard');
    yard.position.set(cx - 11, 1.2, z0 + 30);
    statics.add(yard);
    mooredAt([
      { x: p1.minX + 12, z: p1.minZ - 2.5, color: 0xd24a3a },
      { x: p1.minX + 10, z: p1.maxZ + 2.5, color: 0x3f8f5a },
      { x: p2.minX + 13, z: p2.minZ - 2.5, color: 0x2f6688 },
      { x: p2.minX + 9, z: p2.maxZ + 2.5, color: 0xe0a33a },
      { x: cx + 12, z: z0 - 8, color: 0x7f4fa0, h: Math.PI },
    ]);
  } else if (h.style === 'modern') {
    // Marina Port Premià: edificis blancs, zona comercial i drassana
    for (let i = 0; i < 5; i++) {
      const b = createModel('block', { w: 10, d: 9, h: 8 + (i % 3) * 4, color: i % 2 ? 0xf4f1ea : 0xe9eef0, accent: 0x6aa6c8 });
      b.position.set(cx - 14 - (i % 2) * 12, 1.2, z0 - 30 + i * 15);
      statics.add(b);
    }
    const yard = createModel('shipyard');
    yard.position.set(cx - 11, 1.2, z0 + 34);
    statics.add(yard);
    mooredAt([
      { kind: 'sailboat', x: p1.minX + 8, z: p1.minZ - 3, color: 0xffffff, h: -Math.PI / 2 },
      { kind: 'sailboat', x: p1.minX + 15, z: p1.maxZ + 3, color: 0xf2efe6, h: -Math.PI / 2 },
      { x: p2.minX + 10, z: p2.minZ - 2.5, color: 0x2f6688 },
      { kind: 'sailboat', x: p2.minX + 14, z: p2.maxZ + 3, color: 0xffffff, h: -Math.PI / 2 },
    ]);
  } else if (h.style === 'hub') {
    // Port de Mataró: hub central amb grues, contenidors i centre de monitoratge
    for (let i = 0; i < 3; i++) {
      const c = createModel('crane', i === 1 ? 0xd65a3a : 0xe2a13a);
      c.position.set(cx - 4, 1.6, h.basin.minZ + 14 + i * 26);
      c.rotation.y = Math.PI;
      statics.add(c);
    }
    const ccol = [0x3f7fa8, 0xc8643b, 0x4f9a6a, 0xe0b03a];
    for (let i = 0; i < 10; i++) {
      const c = createModel('container', ccol[i % 4]);
      c.position.set(cx - 14 - (i % 2) * 3, 1.2 + Math.floor(i / 6) * 2.5, z0 - 30 + (i % 6) * 7);
      c.rotation.y = Math.PI / 2;
      statics.add(c);
    }
    for (let i = 0; i < 4; i++) {
      const b = createModel('block', { w: 12, d: 10, h: 10 + i * 3, color: 0xf0e6d4, accent: 0x2f8f8a });
      b.position.set(cx - 30 - (i % 2) * 14, 1.2, z0 + 10 + i * 12);
      statics.add(b);
    }
    mooredAt([
      { x: p1.minX + 12, z: p1.minZ - 2.5, color: 0x2f8f8a },
      { x: p2.minX + 10, z: p2.maxZ + 2.5, color: 0xd24a3a },
      { kind: 'sailboat', x: p2.minX + 16, z: p2.minZ - 3, color: 0xffffff, h: -Math.PI / 2 },
    ]);
  } else if (h.style === 'sail') {
    // Port Balís: velers de regata i club nàutic
    const club = createModel('block', { w: 14, d: 10, h: 6, color: 0xffffff, accent: 0x2f6688 });
    club.position.set(cx - 14, 1.2, z0);
    statics.add(club);
    const list = [];
    for (let i = 0; i < 4; i++) list.push({ kind: 'sailboat', x: p1.minX + 6 + i * 4.5, z: i % 2 ? p1.maxZ + 3 : p1.minZ - 3, color: 0xffffff, h: -Math.PI / 2 });
    for (let i = 0; i < 3; i++) list.push({ kind: 'sailboat', x: p2.minX + 6 + i * 5, z: i % 2 ? p2.maxZ + 3 : p2.minZ - 3, color: i === 1 ? 0x2f6688 : 0xffffff, h: -Math.PI / 2 });
    mooredAt(list);
  } else if (h.style === 'fishing') {
    // Port d'Arenys: flota pesquera tradicional i la Llotja
    const llotja = createModel('llotja');
    llotja.position.set(cx - 8, 1.2, z0 - 8);
    statics.add(llotja);
    const yard = createModel('shipyard');
    yard.position.set(cx - 11, 1.2, z0 + 30);
    statics.add(yard);
    const colors = [0xd24a3a, 0x2f6688, 0x3f8f5a, 0xe0a33a, 0x2f8f8a, 0xd24a3a];
    const list = colors.map((c, i) => ({
      x: (i < 3 ? p1.minX : p2.minX) + 7 + (i % 3) * 5,
      z: i < 3 ? (i % 2 ? p1.maxZ + 2.5 : p1.minZ - 2.5) : (i % 2 ? p2.maxZ + 2.5 : p2.minZ - 2.5),
      color: c,
    }));
    mooredAt(list, 0.85);
  }
}

export function buildCoast(scene) {
  const rnd = rng(7);
  const statics = new THREE.Group();
  const dynamic = { group: new THREE.Group(), buoys: [], moored: [], gulls: [] };
  const rip = [];

  scene.add(terrain());

  for (const h of LAYOUT.harbors) {
    harbor(h, statics, dynamic, rnd, rip);
    // Poble al voltant del port, deixant lliure el moll
    town(statics, rnd, h.z - 170, h.z + 175, { rows: 3, avoid: [[h.z - 26, h.z + 44]] });
    palms(statics, rnd, h.z - 150, h.z + 160, [[h.basin.minZ - 10, h.basin.maxZ + 10]]);
  }
  // Calella: barri de pescadors de cases pastel
  town(statics, rnd, -1880, -1760, { rows: 4, density: 1.2 });
  town(statics, rnd, -2100, -1975, { rows: 3, density: 1.1 });
  palms(statics, rnd, -1880, -1760);
  for (let i = 0; i < 6; i++) {
    const z = -1790 - i * 12;
    const b = createModel('beachBoat', [0x2f6688, 0xd24a3a, 0x3f8f5a][i % 3]);
    b.position.set(coastX(z) - 2 - rnd() * 3, 0.6, z);
    b.rotation.y = Math.PI / 2 + (rnd() - 0.5) * 0.4;
    statics.add(b);
  }
  trees(statics, rnd, -2250, 400);

  // Far de Calella i Les Torretes
  const [farData, torData] = LAYOUT.landmarks;
  const far = createModel('lighthouse');
  far.position.set(farData.x, terrainHeight(farData.x, farData.z) - 0.5, farData.z);
  far.rotation.y = -Math.PI / 2;
  dynamic.group.add(far);
  for (const [dx, dz] of [[0, 0], [22, 14]]) {
    const t = createModel('torreta');
    const x = torData.x + dx;
    const z = torData.z + dz;
    t.position.set(x, terrainHeight(x, z) - 0.6, z);
    t.rotation.y = 0.3 + dx * 0.02;
    statics.add(t);
  }

  // Esculls
  for (const r of LAYOUT.rocks) {
    const m = createModel('rock', r.r, 0xa59682, r.x + r.z);
    m.position.set(r.x, -0.6, r.z);
    statics.add(m);
    for (let i = 0; i < 3; i++) {
      const s = createModel('rock', r.r * 0.35, 0xb3a58f, i + 2);
      s.position.set(r.x + (rnd() - 0.5) * r.r * 2, -0.4, r.z + (rnd() - 0.5) * r.r * 2);
      statics.add(s);
    }
  }
  // Boies grogues als bancs de sorra i al voltant de la praderia de posidònia
  for (const s of LAYOUT.shoals) {
    const m = createModel('marker');
    m.position.set(s.x + s.r + 6, 0, s.z);
    dynamic.buoys.push(m);
    dynamic.group.add(m);
  }
  const P = LAYOUT.posidonia;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = createModel('marker', 0x7fbf4a);
    m.position.set(P.x + Math.cos(a) * P.rx, 0, P.z + Math.sin(a) * P.rz);
    dynamic.buoys.push(m);
    dynamic.group.add(m);
  }

  scene.add(ripRap(rip, rnd));

  // Gavines (moltes més a Arenys, darrere la flota pesquera)
  const gullSpots = [
    { z: 5, n: 4 },
    { z: -770, n: 2 },
    { z: -1520, n: 8 },
    { z: -1900, n: 2 },
  ];
  let gi = 0;
  for (const spot of gullSpots) {
    for (let i = 0; i < spot.n; i++, gi++) {
      const gull = createModel('gull');
      gull.userData.orbit = { cx: -35 + (i % 4) * 8, cz: spot.z + 5 - (i % 5) * 10, r: 14 + (i % 4) * 6, h: 12 + (i % 3) * 3, speed: 0.25 + (i % 5) * 0.05, phase: gi * 1.7 };
      dynamic.gulls.push(gull);
      dynamic.group.add(gull);
    }
  }

  // Núvols llunyans al llarg de tota la costa
  for (let i = 0; i < 16; i++) {
    const c = createModel('cloud', i + 1);
    c.position.set(500 + (i % 3) * 300, 170 + (i % 3) * 40, 600 - i * 220);
    c.scale.setScalar(2.2);
    dynamic.group.add(c);
  }
  for (let i = 0; i < 8; i++) {
    const c = createModel('cloud', i + 20);
    c.position.set(-700 - (i % 2) * 200, 200 + (i % 3) * 30, 300 - i * 320);
    c.scale.setScalar(2);
    dynamic.group.add(c);
  }

  // Boies de busseig (Fase 3): bandera vermella amb franja blanca, fàcil de veure des de la barca
  // (els jaciments arqueològics amagats tenen la boia a expedition.js, quan es descobreixen)
  for (const d of OPEN_ZONES) {
    const m = createModel('diveBuoy');
    m.position.set(d.x, 0, d.z);
    m.scale.setScalar(1.4);
    dynamic.buoys.push(m);
    dynamic.group.add(m);
  }

    // Fusionem el decorat estàtic per trams de costa (~300 m): poques crides de dibuix i,
  // alhora, la càmera pot descartar els trams que no veu (frustum culling).
  const CHUNK = 300;
  const chunks = new Map();
  for (const o of [...statics.children]) {
    const k = Math.floor(o.position.z / CHUNK);
    if (!chunks.has(k)) chunks.set(k, new THREE.Group());
    chunks.get(k).add(o);
  }
  const merged = new THREE.Group();
  for (const g of chunks.values()) {
    merged.add(mergeStatic(g));
    // Peces no fusionables (malles amb colors per vèrtex, transparents…) es queden com són
    merged.add(g);
  }
  scene.add(merged);
  scene.add(dynamic.group);

  const beam = far.userData.parts;
  return {
    update(t, waveAt, hour, focus) {
      for (const gull of dynamic.gulls) {
        const o = gull.userData.orbit;
        const a = t * o.speed + o.phase;
        gull.position.set(o.cx + Math.cos(a) * o.r, o.h + Math.sin(t * 0.7 + o.phase) * 1.2, o.cz + Math.sin(a) * o.r);
        gull.rotation.y = -a;
        const flap = Math.sin(t * 7 + o.phase) * 0.45;
        gull.userData.parts.wl.rotation.z = flap;
        gull.userData.parts.wr.rotation.z = -flap;
      }
      for (const b of dynamic.buoys) {
        b.position.y = waveAt(b.position.x, b.position.z) - 0.3;
        b.rotation.z = Math.sin(t * 1.3 + b.position.x) * 0.06;
      }
      for (const m of dynamic.moored) {
        m.position.y = waveAt(m.position.x, m.position.z) * 0.6 + 0.05;
      }
      // El feix del far gira; cap al vespre es veu més
      beam.beamPivot.rotation.y = t * 0.6;
      // i s'esvaeix amb la distància perquè no quedi «surant» dins la calitja de l'horitzó.
      const d = focus ? Math.hypot(focus.x - far.position.x, focus.z - far.position.z) : 0;
      const fade = Math.min(1, Math.max(0, (640 - d) / 220));
      // De dia el feix és gairebé invisible; a la tarda daurada guanya presència.
      beam.beamMat.opacity = (0.035 + Math.min(1, Math.max(0, (hour - 15) / 5)) * 0.28) * fade;
      beam.beamPivot.visible = fade > 0.01;
    },
  };
}
