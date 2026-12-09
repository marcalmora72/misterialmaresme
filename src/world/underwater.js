// Escena submarina (Fase 3): un món 3D lluminós sota la barca, en una escena pròpia.
// Fons segons l'hàbitat (praderia de posidònia, sorra, roca o aigües obertes), raigs de sol,
// càustiques, partícules, fauna real animada, mostres i el bussejador en 3a persona.
// Sense foscor ni monstres: la claredat de l'aigua i l'hora del dia només en tenyeixen el color.
// Fase 4: derelictes i àmfores als jaciments, i aigua tèrbola durant els temporals suaus.

import * as THREE from 'three';
import { createModel, mat, posidoniaClusterGeometry, mergeStatic } from './models.js';
import { seabedY, creaturePos } from '../core/diving.js';
import { getMarine } from '../data/marineLife.js';
import { stormClarity } from '../core/weather.js';
import './archaeoModels.js';

const HABITAT_LOOK = {
  posidonia: { sand: 0xe6d6a8, sand2: 0xcdbd8a, rock: 0x9a9080, water: 0x5fc4d0, deep: 0x2f8fa8 },
  sorra: { sand: 0xf0e0b4, sand2: 0xd8c696, rock: 0xa89a86, water: 0x6ac8d4, deep: 0x3a96b0 },
  roca: { sand: 0xd6c8a0, sand2: 0xb8a884, rock: 0x8a8274, water: 0x4fb4c8, deep: 0x2a7f9e },
  pelagic: { sand: 0xd8cca8, sand2: 0xbcae8a, rock: 0x7f786c, water: 0x48a8c8, deep: 0x23709a },
};

const TURBID = new THREE.Color(0x7f9a86);

export function createUnderwater() {
  const scene = new THREE.Scene();
  const fogColor = new THREE.Color();
  scene.fog = new THREE.FogExp2(0x5fc4d0, 0.03);
  scene.background = new THREE.Color(0x5fc4d0);
  const hemi = new THREE.HemisphereLight(0xcff4ff, 0xd8c89a, 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4dc, 1.6);
  sun.position.set(8, 30, 6);
  scene.add(sun);

  const shared = { time: { value: 0 } };
  let world = null; // contingut de la zona actual

  // ---------- Bussejador ----------
  const diver = createModel('diver');
  const dparts = diver.userData.parts;
  scene.add(diver);
  // Bombolles del regulador
  const bubbleGeo = new THREE.SphereGeometry(0.06, 6, 4);
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
  const bubbles = [];
  for (let i = 0; i < 24; i++) {
    const b = new THREE.Mesh(bubbleGeo, bubbleMat);
    b.visible = false;
    b.userData.life = 0;
    scene.add(b);
    bubbles.push(b);
  }
  let bubbleTimer = 0;
  let bubbleIdx = 0;
  // Raig de l'escàner
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x6ff6dc, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const beamGeo = new THREE.ConeGeometry(0.35, 1, 10, 1, true);
  beamGeo.translate(0, -0.5, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.visible = false;
  scene.add(beam);

  function buildSeabed(layout, look) {
    const S = 150;
    const geo = new THREE.PlaneGeometry(S, S, 75, 75);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const c1 = new THREE.Color(look.sand);
    const c2 = new THREE.Color(look.sand2);
    const cr = new THREE.Color(look.rock);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = seabedY(layout, x, z);
      pos.setY(i, y);
      tmp.copy(c1).lerp(c2, 0.5 + 0.5 * Math.sin(x * 0.4 + Math.cos(z * 0.3) * 2));
      const rocky = y > -layout.zone.floor + 0.8 ? Math.min(1, (y + layout.zone.floor - 0.8) / 1.5) : 0;
      tmp.lerp(cr, rocky);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
    // Càustiques: xarxa de llum que balla al fons (més marcada amb l'aigua clara)
    m.onBeforeCompile = (sh) => {
      sh.uniforms.time = shared.time;
      sh.uniforms.clarity = world.clarityU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldC;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldC = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldC; uniform float time; uniform float clarity;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec2 cp = vWorldC.xz * 0.55;
          float ca = sin(cp.x * 1.7 + time * 1.3 + sin(cp.y * 1.3 + time)) + sin(cp.y * 1.9 - time * 1.1 + sin(cp.x * 1.1 - time * 0.7));
          float caus = pow(max(0.0, 1.0 - abs(ca) * 0.9), 5.0);
          totalEmissiveRadiance += vec3(0.85, 0.97, 1.0) * caus * 0.2 * clarity;`,
        );
    };
    const mesh = new THREE.Mesh(geo, m);
    return mesh;
  }

  function buildRocks(layout, look) {
    const g = new THREE.Group();
    for (const k of layout.rocks) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat(look.rock));
      r.scale.set(k.r * 0.9, k.h * 1.05, k.r * 0.8);
      r.position.set(k.x, -layout.zone.floor + k.h * 0.35, k.z);
      r.rotation.y = k.x;
      g.add(r);
      // Vida sobre la roca: gorgònies, esponges i garotes
      if (layout.zone.habitat === 'roca' || layout.zone.habitat === 'pelagic') {
        const top = -layout.zone.floor + k.h * 0.9;
        const fan = new THREE.Mesh(new THREE.CircleGeometry(0.5, 7, 0, Math.PI), mat(0xd2453a, { side: THREE.DoubleSide }));
        fan.position.set(k.x + k.r * 0.3, top, k.z);
        fan.rotation.y = k.z;
        g.add(fan);
        const sponge = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 0), mat(0xf2c230));
        sponge.position.set(k.x - k.r * 0.4, top - 0.4, k.z + k.r * 0.3);
        g.add(sponge);
      }
      const urchin = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mat(0x2a1a2a));
      urchin.position.set(k.x + k.r * 0.6, seabedY(layout, k.x + k.r * 0.6, k.z) + 0.1, k.z);
      g.add(urchin);
    }
    return mergeStatic(g);
  }

  function buildMeadow(layout) {
    const zone = layout.zone;
    const dense = zone.habitat === 'posidonia';
    const count = dense ? 1400 : zone.habitat === 'roca' ? 0 : 90;
    if (!count) return null;
    const geo = posidoniaClusterGeometry();
    const m = new THREE.MeshStandardMaterial({ color: 0x4f9a4a, flatShading: true, side: THREE.DoubleSide, roughness: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.time = shared.time;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float time;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(time * 1.1 + ip.x * 0.35 + ip.z * 0.25) * 0.22 + sin(time * 2.3 + ip.z) * 0.05;
          transformed.x += sway * transformed.y * transformed.y;
          transformed.z += sway * 0.5 * transformed.y * transformed.y;`,
        );
    };
    const inst = new THREE.InstancedMesh(geo, m, count);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let n = 0;
    let s = 12345;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < count * 3 && n < count; i++) {
      const x = (rnd() - 0.5) * 120;
      const z = (rnd() - 0.5) * 120;
      // Clarianes de sorra (on reposen els llenguados i es fondeja sense fer mal)
      if (dense && Math.sin(x * 0.11) * Math.cos(z * 0.09) > 0.55) continue;
      if (Math.hypot(x, z) < 4) continue;
      const y = seabedY(layout, x, z);
      if (y > -zone.floor + 0.6) continue;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rnd() * Math.PI, 0);
      const sc = 0.8 + rnd() * 0.7;
      dummy.scale.set(sc, sc * (dense ? 1.1 : 0.7), sc);
      dummy.updateMatrix();
      inst.setMatrixAt(n, dummy.matrix);
      inst.setColorAt(n, col.setHSL(0.27 + rnd() * 0.06, 0.45, 0.32 + rnd() * 0.12));
      n++;
    }
    inst.count = n;
    return inst;
  }

  function buildRays(clarity) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.08 * clarity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 14, 6, 1, true), m);
      r.position.set(Math.cos(i * 2.3) * (6 + i * 2.4), -6, Math.sin(i * 2.3) * (6 + i * 2.4));
      r.rotation.z = 0.18;
      r.userData.phase = i;
      g.add(r);
    }
    g.userData.mat = m;
    return g;
  }

  function buildSurface() {
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { time: shared.time, tint: { value: new THREE.Color(0xbff2f8) } },
      vertexShader: 'varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position,1.0)).xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float time; uniform vec3 tint; varying vec2 vP;
        void main(){ float r = sin(vP.x*0.6+time*1.2)*sin(vP.y*0.5-time*0.9);
        gl_FragColor = vec4(tint + vec3(0.12)*r, 0.82); }`,
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(160, 160, 1, 1), m);
    p.rotation.x = -Math.PI / 2;
    p.position.y = 0;
    return p;
  }

  function buildMotes() {
    const n = 260;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 40;
      arr[i * 3 + 1] = -Math.random() * 9;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.6, depthWrite: false }));
  }

  function disposeWorld() {
    if (!world) return;
    scene.remove(world.group);
    world.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    world = null;
  }

  return {
    scene,
    diver,

    /** Construeix la zona. `taken`: mostres ja recollides avui (no es mostren). */
    enter(layout, { taken = [], hour = 10, storm = 0 } = {}) {
      disposeWorld();
      const zone = layout.zone;
      const look = HABITAT_LOOK[zone.habitat] || HABITAT_LOOK.sorra;
      const group = new THREE.Group();
      world = { group, layout, clarityU: { value: zone.clarity }, creatures: [], samples: [], rays: null, look, storm };
      group.add(buildSeabed(layout, look));
      group.add(buildRocks(layout, look));
      const meadow = buildMeadow(layout);
      if (meadow) group.add(meadow);
      world.rays = buildRays(zone.clarity);
      group.add(world.rays);
      group.add(buildSurface());
      const motes = buildMotes();
      world.motes = motes;
      group.add(motes);
      // La barca a la superfície (es veu la silueta des de sota) i la corda de la boia
      const boat = createModel('boat');
      boat.position.set(0, 0.05, 0);
      group.add(boat);
      // Des de sota només es veu el flotador blanc de la boia i la corda fins al fons
      const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 6), mat(0xf2f2ee));
      buoy.position.set(3.5, -0.2, -3);
      group.add(buoy);
      const ropeGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(3.5, -0.2, -3), new THREE.Vector3(3.5, seabedY(layout, 3.5, -3), -3)]);
      group.add(new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0xf2f2ee })));
      // Fauna
      for (const cr of layout.creatures) {
        const m = getMarine(cr.species);
        let obj;
        if (m.kind === 'plant') {
          // La mata de posidònia «d'estudi»: més alta i amb un anell suau perquè es reconegui
          obj = new THREE.Group();
          const g2 = posidoniaClusterGeometry();
          const leaf = new THREE.Mesh(g2, mat(0x5fae4f, { side: THREE.DoubleSide }));
          leaf.scale.set(1.6, 1.5, 1.6);
          obj.add(leaf);
        } else {
          obj = createModel('marine', m);
        }
        obj.userData.cr = cr;
        obj.userData.marine = m;
        group.add(obj);
        world.creatures.push(obj);
      }
      // Jaciment arqueològic (Fase 4): derelicte i elements per inventariar
      world.features = [];
      if (layout.wreck) {
        const w = createModel('wreck', layout.wreck.type, layout.wreck.len);
        w.position.set(layout.wreck.x, seabedY(layout, layout.wreck.x, layout.wreck.z) - 0.35, layout.wreck.z);
        w.rotation.y = layout.wreck.heading;
        group.add(w);
      }
      for (const f of layout.features || []) {
        const obj = createModel('feature', f.model);
        obj.position.set(f.x, seabedY(layout, f.x, f.z) + 0.05, f.z);
        obj.rotation.y = f.x * 1.3;
        obj.userData.feature = f;
        group.add(obj);
        world.features.push(f);
      }
      // Mostres i peces soltes
      for (const s of layout.samples) {
        const obj = createModel(s.artifact ? 'artifact' : 'sample', s.type);
        obj.position.set(s.x, s.y - 0.2, s.z);
        const glow = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 16), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.05;
        obj.add(glow);
        obj.userData.sample = s;
        obj.userData.glow = glow;
        obj.visible = !taken.includes(s.id);
        group.add(obj);
        world.samples.push(obj);
      }
      scene.add(group);
      this.setLight(hour, storm);
    },

    exit: disposeWorld,

    /** Color de l'aigua segons la claredat i l'hora (la tarda la tenyeix de daurat). */
    setLight(hour, storm = world ? world.storm : 0) {
      if (!world) return;
      const { look, layout } = world;
      world.storm = storm;
      // Temporal suau: l'aigua es torna tèrbola (mai fosca del tot)
      const c = stormClarity(layout.zone.clarity, storm);
      world.clarityU.value = c;
      const t = Math.max(0, Math.min(1, (hour - 15) / 5));
      fogColor.set(look.water).lerp(new THREE.Color(0x8fb8a0), t * 0.35).lerp(TURBID, storm * 0.5);
      scene.background.copy(fogColor);
      scene.fog.color.copy(fogColor);
      scene.fog.density = 0.018 + (1 - c) * 0.09;
      sun.color.set(0xfff4dc).lerp(new THREE.Color(0xffc890), t * 0.6);
      world.rays.userData.mat.opacity = 0.075 * c * (1 - t * 0.4);
    },

    hideSample(id) {
      const o = world && world.samples.find((s) => s.userData.sample.id === id);
      if (o) o.visible = false;
    },

    /** Posicions actuals de la fauna i dels elements arqueològics (per a l'escàner). */
    targets() {
      if (!world) return [];
      const out = world.creatures.map((o) => ({ id: o.userData.cr.key, species: o.userData.cr.species, x: o.position.x, y: o.position.y, z: o.position.z, obj: o }));
      for (const f of world.features) out.push({ id: `f:${f.id}`, feature: f.id, x: f.x, y: f.y, z: f.z });
      return out;
    },

    update(dt, t, d, { scanning = null } = {}) {
      shared.time.value = t;
      if (!world) return;
      // Bussejador
      diver.position.set(d.x, d.y, d.z);
      let dh = d.heading - diver.rotation.y;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      diver.rotation.y += dh * Math.min(1, dt * 6);
      const sp = Math.hypot(d.vx, d.vz, d.vy);
      diver.rotation.x = THREE.MathUtils.lerp(diver.rotation.x, -d.vy * 0.18, Math.min(1, dt * 4));
      const kick = Math.sin(t * (4 + sp * 3)) * (0.15 + Math.min(0.45, sp * 0.18));
      dparts.legL.rotation.x = kick;
      dparts.legR.rotation.x = -kick;
      dparts.armL.rotation.x = Math.sin(t * 1.3) * 0.08;
      // Bombolles
      bubbleTimer -= dt;
      if (bubbleTimer <= 0) {
        bubbleTimer = 1.1 + Math.random() * 0.6;
        for (let i = 0; i < 4; i++) {
          const b = bubbles[bubbleIdx];
          bubbleIdx = (bubbleIdx + 1) % bubbles.length;
          b.visible = true;
          b.userData.life = 1;
          b.position.copy(dparts.head.getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3((Math.random() - 0.5) * 0.1, 0.1 + i * 0.12, 0));
          b.scale.setScalar(0.6 + Math.random() * 0.8);
        }
      }
      for (const b of bubbles) {
        if (!b.visible) continue;
        b.userData.life -= dt * 0.35;
        b.position.y += dt * 1.4;
        b.position.x += Math.sin(t * 6 + b.id) * dt * 0.1;
        if (b.userData.life <= 0 || b.position.y > -0.05) b.visible = false;
      }
      // Fauna
      for (const o of world.creatures) {
        const p = creaturePos(o.userData.cr, t);
        o.position.set(p.x, p.y, p.z);
        const m = o.userData.marine;
        if (m.behaviour === 'vertical') {
          o.rotation.set(0, p.heading, Math.sin(t + p.x) * 0.05);
        } else if (m.kind !== 'plant') {
          o.rotation.y = p.heading;
        }
        const parts = o.userData.parts || {};
        if (parts.tail) parts.tail.rotation.y = Math.sin(t * 6 + o.userData.cr.phase) * 0.35;
        if (parts.segs) parts.segs.forEach((s, i) => { s.rotation.y = Math.sin(t * 2 + i * 0.8 + o.userData.cr.phase) * 0.12 * (i ? 1 : 0); });
      }
      for (const o of world.samples) {
        if (!o.visible) continue;
        o.userData.glow.material.opacity = 0.3 + Math.sin(t * 3) * 0.2;
      }
      for (const r of world.rays.children) {
        r.rotation.z = 0.18 + Math.sin(t * 0.3 + r.userData.phase) * 0.05;
      }
      world.motes.position.set(Math.round(d.x / 20) * 20, 0, Math.round(d.z / 20) * 20);
      // Raig de l'escàner
      if (scanning) {
        const from = dparts.scannerTip.getWorldPosition(new THREE.Vector3());
        const to = new THREE.Vector3(scanning.x, scanning.y, scanning.z);
        const len = from.distanceTo(to);
        beam.visible = true;
        beam.position.copy(from);
        beam.lookAt(to);
        beam.scale.set(1, 1, len);
        beamMat.opacity = 0.25 + Math.sin(t * 20) * 0.08;
      } else {
        beam.visible = false;
      }
    },
  };
}

/** Càmera en 3a persona sota l'aigua: orbita el bussejador i el segueix quan no es toca. */
export function createDiveCamera(camera) {
  const cam = { yaw: Math.PI, pitch: 0.25, dist: 5.5, target: new THREE.Vector3() };
  cam.forward = () => ({ x: -Math.sin(cam.yaw), z: -Math.cos(cam.yaw) });
  cam.snap = (d) => {
    cam.yaw = d.heading + Math.PI;
    cam.target.set(d.x, d.y + 0.4, d.z);
  };
  cam.update = (dt, d, look, moving) => {
    if (look) {
      cam.yaw -= look.dx * 0.006;
      cam.pitch = THREE.MathUtils.clamp(cam.pitch + look.dy * 0.004, -0.6, 1.1);
      cam.dist = THREE.MathUtils.clamp(cam.dist + look.zoom * 0.4, 3, 10);
      if (moving && !look.active && look.idleMs > 1500) {
        let dy = d.heading + Math.PI - cam.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        cam.yaw += dy * Math.min(1, dt * 1.2);
      }
    }
    cam.target.lerp(new THREE.Vector3(d.x, d.y + 0.4, d.z), Math.min(1, dt * 6));
    const p = new THREE.Vector3(
      cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
      cam.target.y + Math.sin(cam.pitch) * cam.dist,
      cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
    );
    p.y = Math.min(p.y, -0.35); // la càmera queda sota la superfície
    camera.position.lerp(p, Math.min(1, dt * 6));
    camera.lookAt(cam.target);
  };
  return cam;
}

