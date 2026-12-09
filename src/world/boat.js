// Entitat «barca del jugador»: model + gos a la proa + física + estela + suro de pesca.

import * as THREE from 'three';
import { createModel, mat } from './models.js';
import { createBoatBody, stepBoat } from '../core/boatPhysics.js';
import { waveHeight } from '../core/waves.js';
import { harborCalm } from '../core/worldLayout.js';
import { TUNING } from '../config.js';

export function createPlayerBoat(scene, pose) {
  const root = new THREE.Group();
  const model = createModel('boat');
  root.add(model);
  const parts = model.userData.parts;

  const dog = createModel('dog');
  parts.dogSpot.add(dog);
  const dp = dog.userData.parts;
  // El patró, al timó darrere la cabina (Fase 2)
  const captain = createModel('captain');
  captain.position.set(0.45, 0.62, -1.75);
  captain.scale.setScalar(0.92);
  model.add(captain);
  scene.add(root);

  const body = createBoatBody(TUNING.boat, pose);

  // ---- Estela (escuma blanca que s'esvaeix) ----
  const wakeGeo = new THREE.CircleGeometry(1, 6);
  wakeGeo.rotateX(-Math.PI / 2);
  const wake = [];
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false;
    m.userData.life = 0;
    scene.add(m);
    wake.push(m);
  }
  let wakeIdx = 0;
  let wakeTimer = 0;

  // ---- Suro i fil de pesca ----
  const bobber = new THREE.Group();
  const bTop = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe2453a));
  const bBot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xffffff));
  bobber.add(bTop, bBot);
  bobber.visible = false;
  scene.add(bobber);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf8f4ea }));
  line.frustumCulled = false;
  line.visible = false;
  scene.add(line);

  // ---- Estat del gos ----
  const dogState = { excite: 0, jump: 0, look: 0, lookTarget: 0, wobble: 0 };

  const tmp = new THREE.Vector3();
  let fishingPhase = 'idle';

  function setPose(p) {
    body.x = p.x;
    body.z = p.z;
    body.heading = p.heading;
    body.speed = 0;
    body.turn = 0;
  }

  function spawnWake(offsetSide) {
    const m = wake[wakeIdx];
    wakeIdx = (wakeIdx + 1) % wake.length;
    const fx = Math.sin(body.heading);
    const fz = Math.cos(body.heading);
    m.position.set(body.x - fx * 3.2 - fz * offsetSide, 0, body.z - fz * 3.2 + fx * offsetSide);
    m.userData.life = 1;
    m.userData.side = offsetSide;
    m.userData.vx = -fz * offsetSide * 0.5;
    m.userData.vz = fx * offsetSide * 0.5;
    m.visible = true;
  }

  return {
    root,
    body,
    dog,
    setPose,

    /** Reaccions del gos: 'catch' (salta content), 'bite' (mira el suro), 'bump' (trontolla) */
    react(kind) {
      if (kind === 'catch') { dogState.excite = 3; dogState.jump = 1; }
      if (kind === 'bite') { dogState.lookTarget = 1.1; dogState.excite = Math.max(dogState.excite, 1.2); }
      if (kind === 'bump') { dogState.wobble = 1; }
      if (kind === 'dock') { dogState.excite = 1.5; }
    },

    setFishing(phase) {
      fishingPhase = phase;
      const active = phase === 'waiting' || phase === 'bite';
      bobber.visible = active;
      line.visible = active;
      parts.rod.visible = active;
      if (!active) dogState.lookTarget = 0;
      if (active && phase === 'waiting') dogState.lookTarget = 0.6;
    },

    update(dt, t, input) {
      const info = stepBoat(body, input, dt, t);
      if (info.hit) {
        this.react('bump');
      }
      root.position.set(body.x, body.y + 0.05, body.z);
      root.rotation.set(0, 0, 0);
      root.rotateY(body.heading);
      root.rotateX(-body.pitch);
      root.rotateZ(body.roll);

      // Estela
      const sp = Math.abs(body.speed);
      wakeTimer -= dt;
      if (sp > 1.2 && wakeTimer <= 0) {
        spawnWake(0.9);
        spawnWake(-0.9);
        wakeTimer = 0.16;
      }
      for (const m of wake) {
        if (!m.visible) continue;
        m.userData.life -= dt * 0.55;
        if (m.userData.life <= 0) { m.visible = false; continue; }
        const l = m.userData.life;
        m.position.x += m.userData.vx * dt;
        m.position.z += m.userData.vz * dt;
        m.position.y = waveHeight(m.position.x, m.position.z, t, harborCalm(m.position.x, m.position.z)) + 0.06;
        m.scale.setScalar(0.35 + (1 - l) * 1.3);
        m.material.opacity = l * 0.35;
      }

      // Gos
      dogState.excite = Math.max(0, dogState.excite - dt * 0.8);
      const happy = 0.6 + Math.min(1, sp / 6) * 0.6 + dogState.excite;
      dp.tail.rotation.y = Math.sin(t * (6 + happy * 6)) * (0.35 + 0.25 * Math.min(1.5, happy));
      dp.tail.rotation.x = 0.6 + Math.min(0.4, dogState.excite * 0.2);
      if (dogState.jump > 0) {
        dogState.jump = Math.max(0, dogState.jump - dt * 1.6);
        const j = Math.sin((1 - dogState.jump) * Math.PI * 2);
        dog.position.y = Math.max(0, j) * 0.45;
      } else {
        dog.position.y = 0;
      }
      // Mira al voltant de tant en tant (o el suro quan pesquem)
      if (fishingPhase === 'idle' && Math.random() < dt * 0.25) dogState.lookTarget = (Math.random() - 0.5) * 1.2;
      dogState.look += (dogState.lookTarget - dogState.look) * Math.min(1, dt * 3);
      dp.head.rotation.y = dogState.look;
      dp.head.rotation.x = -0.1 + Math.sin(t * 2.1) * 0.04 - (dogState.excite > 1 ? 0.15 : 0);
      // Orelles al vent
      const flap = Math.min(1, sp / 8);
      dp.earL.rotation.x = -flap * 0.9 + Math.sin(t * 9) * 0.1 * flap;
      dp.earR.rotation.x = dp.earL.rotation.x;
      dp.tongue.visible = sp > 3 || dogState.excite > 0.5;
      // S'inclina cap a dins dels girs i trontolla quan toquem alguna cosa
      dogState.wobble = Math.max(0, dogState.wobble - dt * 1.5);
      dog.rotation.z = -body.turn * 0.25 + Math.sin(t * 18) * 0.12 * dogState.wobble;

      // Suro
      if (bobber.visible) {
        const fx = Math.sin(body.heading);
        const fz = Math.cos(body.heading);
        // El suro queda a babord (costat de la canya, +X local), una mica enrere
        const bx = body.x + fz * 6 - fx * 2;
        const bz = body.z - fx * 6 - fz * 2;
        const wy = waveHeight(bx, bz, t, harborCalm(bx, bz));
        const dip = fishingPhase === 'bite' ? -0.25 + Math.sin(t * 22) * 0.15 : 0;
        bobber.position.set(bx, wy + 0.05 + dip, bz);
        parts.rodTip.getWorldPosition(tmp);
        const pos = lineGeo.attributes.position;
        pos.setXYZ(0, tmp.x, tmp.y, tmp.z);
        pos.setXYZ(1, bx, wy + 0.25 + dip, bz);
        pos.needsUpdate = true;
      }
      return info;
    },
  };
}
