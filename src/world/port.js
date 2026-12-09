// Port Masnou bàsic i la costa que l'envolta (Fase 1).
// Les mides i posicions surten de core/worldLayout.js perquè la física i el dibuix coincideixin.

import * as THREE from 'three';
import { LAYOUT } from '../core/worldLayout.js';
import { createModel, mat, PALETTE } from './models.js';

function rand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function terrain() {
  const W = 760;
  const D = 1500;
  const geo = new THREE.PlaneGeometry(W, D, 76, 150);
  geo.rotateX(-Math.PI / 2);
  geo.translate(-60 - W / 2, 0, 0);
  const p = geo.attributes.position;
  const colors = [];
  const sand = new THREE.Color(PALETTE.sand);
  const town = new THREE.Color(0xdcc79c);
  const green = new THREE.Color(0x7fae5a);
  const olive = new THREE.Color(0x9aa85e);
  const dry = new THREE.Color(0xc9b27a);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    let y = 1.4;
    // Platja que baixa suaument cap a l'aigua
    y = THREE.MathUtils.lerp(1.4, -1.6, THREE.MathUtils.smoothstep(x, -80, -60));
    // Turons (Serralada de Marina) darrere del poble
    const hill = THREE.MathUtils.smoothstep(-x, 140, 420);
    y += hill * (38 + 22 * Math.sin(z * 0.009) + 10 * Math.sin(z * 0.031 + x * 0.02) + 5 * Math.sin(x * 0.07 + z * 0.05));
    p.setY(i, y);
    let c;
    if (x > -84) c = sand;
    else if (x > -150) c = town.clone().lerp(dry, Math.max(0, Math.sin(z * 0.05)) * 0.4);
    else c = green.clone().lerp(olive, 0.5 + 0.5 * Math.sin(x * 0.04 + z * 0.02));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  return m;
}

function boxFromRect(r, yBottom, yTop, color) {
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, yTop - yBottom, d), mat(color));
  m.position.set((r.minX + r.maxX) / 2, (yTop + yBottom) / 2, (r.minZ + r.maxZ) / 2);
  return m;
}

/** Escullera: blocs de pedra al costat exterior dels dics (InstancedMesh, barat de dibuixar) */
function ripRap(rects, rnd) {
  const geo = new THREE.DodecahedronGeometry(1.6, 0);
  const count = 260;
  const inst = new THREE.InstancedMesh(geo, mat(0xb6a68e), count);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let n = 0;
  for (const { r, side } of rects) {
    const along = side === 'x+' || side === 'x-' ? r.maxZ - r.minZ : r.maxX - r.minX;
    const k = Math.floor(along / 2.2);
    for (let i = 0; i < k && n < count; i++) {
      const t = (i + rnd()) / k;
      let x;
      let z;
      if (side === 'x+') { x = r.maxX + 0.6 + rnd() * 1.6; z = r.minZ + t * (r.maxZ - r.minZ); }
      if (side === 'x-') { x = r.minX - 0.6 - rnd() * 1.6; z = r.minZ + t * (r.maxZ - r.minZ); }
      if (side === 'z+') { z = r.maxZ + 0.6 + rnd() * 1.6; x = r.minX + t * (r.maxX - r.minX); }
      if (side === 'z-') { z = r.minZ - 0.6 - rnd() * 1.6; x = r.minX + t * (r.maxX - r.minX); }
      e.set(rnd() * 3, rnd() * 3, rnd() * 3);
      q.setFromEuler(e);
      const s = 0.7 + rnd() * 0.7;
      m4.compose(new THREE.Vector3(x, -0.2 + rnd() * 1.0, z), q, new THREE.Vector3(s, s * 0.8, s));
      inst.setMatrixAt(n++, m4);
    }
  }
  inst.count = n;
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

export function buildPort(scene) {
  const g = new THREE.Group();
  g.name = 'PortMasnou';
  const rnd = rand(7);

  g.add(terrain());

  // Dics i moll
  const bw = Object.fromEntries(LAYOUT.breakwaters.map((b) => [b.id, b]));
  for (const b of LAYOUT.breakwaters) {
    const top = b.id === 'moll' ? 1.6 : 2.4;
    g.add(boxFromRect(b, -3, top, b.id === 'moll' ? 0xd8cbb0 : PALETTE.concrete));
  }
  // Mur de recer (parapet) sobre el dic de llevant
  const dl = bw['dic-llevant'];
  g.add(boxFromRect({ minX: dl.maxX - 1.6, maxX: dl.maxX, minZ: dl.minZ, maxZ: dl.maxZ }, 2.4, 4.2, 0xcbbd9f));
  g.add(
    ripRap(
      [
        { r: dl, side: 'x+' },
        { r: bw['contradic-sud'], side: 'z-' },
        { r: bw['dic-nord'], side: 'z+' },
        { r: { minX: dl.minX, maxX: dl.maxX, minZ: dl.maxZ, maxZ: dl.maxZ }, side: 'z+' },
      ],
      rnd,
    ),
  );

  // Pantalans de fusta amb pals
  for (const p of LAYOUT.piers) {
    g.add(boxFromRect(p, 0.6, 1.0, 0xa87a4d));
    for (let x = p.minX + 2; x < p.maxX; x += 4) {
      for (const z of [p.minZ, p.maxZ]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 6), mat(PALETTE.woodDark));
        post.position.set(x, -0.2, z);
        g.add(post);
      }
    }
  }

  // Fanals de bocana (verd al dic de llevant, vermell al braç nord)
  const greenLight = createModel('harbourLight', 0x2f9a5a);
  greenLight.position.set(-10, 2.4, 27);
  g.add(greenLight);
  const redLight = createModel('harbourLight', 0xd24a3a);
  redLight.position.set(-43, 2.4, 50);
  g.add(redLight);

  // Boies
  const buoys = [];
  for (const b of LAYOUT.buoys) {
    const m = createModel('buoy', b.color);
    m.position.set(b.x, 0, b.z);
    g.add(m);
    buoys.push(m);
  }

  // Esculls (topada suau, sense danys)
  for (const r of LAYOUT.rocks) {
    const m = createModel('rock', r.r, 0xa59682, r.x);
    m.position.set(r.x, -0.6, r.z);
    g.add(m);
    for (let i = 0; i < 3; i++) {
      const s = createModel('rock', r.r * 0.35, 0xb3a58f, i + 2);
      s.position.set(r.x + (rnd() - 0.5) * r.r * 2, -0.4, r.z + (rnd() - 0.5) * r.r * 2);
      g.add(s);
    }
  }

  // Llotja (subhasta de peix cantada) i drassana
  const llotja = createModel('llotja');
  llotja.position.set(-78, 1.2, -12);
  g.add(llotja);
  const yard = createModel('shipyard');
  yard.position.set(-81, 1.2, 30);
  g.add(yard);
  const hullOnSlip = createModel('boat', { withCabin: false, colors: { roof: 0xd2a24c } });
  hullOnSlip.position.set(-71.5, 2.2, 30);
  hullOnSlip.rotation.set(0, Math.PI / 2, -0.08);
  hullOnSlip.scale.setScalar(0.9);
  g.add(hullOnSlip);

  // Poble: cases de colors pastel amb teulades de terracota, mirant al mar
  const pastel = [0xf2c38b, 0xf4a98c, 0xf7dd9c, 0xe9b7a0, 0xbcd9c8, 0xf3e1c4, 0xe5a46b, 0xd7c3e0];
  const shutters = [0x3f7f6a, 0x2f6688, 0x6a8f3f, 0x8a3f3f];
  const occupied = [[-12 - 8, -12 + 8], [30 - 6, 30 + 6]];
  for (let row = 0; row < 3; row++) {
    for (let z = -150; z < 170; z += 9 + rnd() * 3) {
      if (row === 0 && occupied.some(([a, b]) => z > a - 5 && z < b + 5)) continue;
      const h = 5 + rnd() * 6 + row * 1.5;
      const house = createModel('house', {
        w: 6 + rnd() * 2,
        d: 6 + rnd() * 2,
        h,
        color: pastel[Math.floor(rnd() * pastel.length)],
        shutters: shutters[Math.floor(rnd() * shutters.length)],
        floors: h > 8 ? 3 : 2,
      });
      const x = -90 - row * 11 - rnd() * 3;
      // El terreny puja una mica cap als turons
      house.position.set(x, 1.2 + row * 0.6, z);
      g.add(house);
    }
  }
  // Passeig de palmeres
  for (let z = -140; z < 160; z += 14) {
    if (z > -30 && z < 50) continue; // davant del port, el moll
    const palm = createModel('palm', 5 + rnd() * 2.5);
    palm.position.set(-75 - rnd() * 2, 1.2, z + rnd() * 4);
    g.add(palm);
  }

  // Barques amarrades (llaüts de colors)
  const moored = [
    { x: -50, z: -24.5, h: -Math.PI / 2, roof: 0xd24a3a },
    { x: -52, z: -16.5, h: -Math.PI / 2, roof: 0x3f8f5a },
    { x: -49, z: 23.5, h: -Math.PI / 2, roof: 0x2f6688 },
    { x: -53, z: 31.5, h: -Math.PI / 2, roof: 0xe0a33a },
    { x: -58, z: -8, h: Math.PI, roof: 0x7f4fa0 },
  ];
  for (const b of moored) {
    const m = createModel('boat', { withCabin: false, colors: { roof: b.roof } });
    m.position.set(b.x, 0.05, b.z);
    m.rotation.y = b.h;
    m.scale.setScalar(0.75);
    g.add(m);
  }

  // Gavines que volen en cercle sobre el port
  const gulls = [];
  for (let i = 0; i < 4; i++) {
    const gull = createModel('gull');
    gull.userData.orbit = { cx: -35 + i * 8, cz: 5 - i * 10, r: 18 + i * 6, h: 14 + i * 3, speed: 0.25 + i * 0.05, phase: i * 1.7 };
    g.add(gull);
    gulls.push(gull);
  }

  // Núvols llunyans
  for (let i = 0; i < 9; i++) {
    const c = createModel('cloud', i + 1);
    const a = (i / 9) * Math.PI * 2;
    c.position.set(Math.cos(a) * 1100 + 300, 170 + (i % 3) * 40, Math.sin(a) * 1100);
    c.lookAt(0, c.position.y, 0);
    c.scale.setScalar(2.2);
    g.add(c);
  }

  scene.add(g);

  return {
    group: g,
    update(t, waveAt) {
      for (const gull of gulls) {
        const o = gull.userData.orbit;
        const a = t * o.speed + o.phase;
        gull.position.set(o.cx + Math.cos(a) * o.r, o.h + Math.sin(t * 0.7 + o.phase) * 1.2, o.cz + Math.sin(a) * o.r);
        gull.rotation.y = -a;
        const flap = Math.sin(t * 7 + o.phase) * 0.45;
        gull.userData.parts.wl.rotation.z = flap;
        gull.userData.parts.wr.rotation.z = -flap;
      }
      for (const b of buoys) {
        b.position.y = waveAt(b.position.x, b.position.z) - 0.3;
        b.rotation.z = Math.sin(t * 1.3 + b.position.x) * 0.06;
      }
    },
  };
}
