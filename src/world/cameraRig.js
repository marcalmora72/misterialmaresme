// Càmera en tercera persona que segueix la barca. Es pot orbitar arrossegant (ratolí o dit)
// i fer zoom (roda o pessic). Quan no la toques, torna suaument darrere la barca.

import * as THREE from 'three';
import { TUNING } from '../config.js';

export function createCameraRig(camera) {
  const C = TUNING.camera;
  const rig = {
    yawOffset: C.defaultYawOffset,
    pitch: C.defaultPitch,
    distance: C.distance,
    target: new THREE.Vector3(),
    yaw: 0,
    mode: 'follow', // 'follow' | 'showcase' (menú i port)
    showcaseAngle: 0,
  };
  const desired = new THREE.Vector3();

  rig.update = function update(dt, focus, heading, look) {
    if (look) {
      rig.yawOffset -= look.dx * 0.006;
      rig.pitch = THREE.MathUtils.clamp(rig.pitch + look.dy * 0.004, C.pitchMin, C.pitchMax);
      rig.distance = THREE.MathUtils.clamp(rig.distance + look.zoom, C.minDistance, C.maxDistance);
      // Torna a darrere la barca si fa estona que no es toca la càmera
      if (!look.active && look.idleMs > C.autoRecenterAfterSec * 1000) {
        rig.yawOffset += (C.defaultYawOffset - rig.yawOffset) * Math.min(1, dt * 1.2);
        rig.pitch += (C.defaultPitch - rig.pitch) * Math.min(1, dt * 0.8);
      }
    }
    let yaw;
    let dist = rig.distance;
    let pitch = rig.pitch;
    if (rig.mode === 'showcase') {
      rig.showcaseAngle += dt * 0.08;
      yaw = heading + Math.PI * 0.75 + Math.sin(rig.showcaseAngle) * 0.35;
      dist = 15;
      pitch = 0.3;
    } else {
      yaw = heading + Math.PI + rig.yawOffset; // darrere la popa
    }
    // Suavitzem el gir de la càmera (evita marejos)
    let dy = yaw - rig.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    rig.yaw += dy * Math.min(1, dt * C.followLerp);

    rig.target.lerp(new THREE.Vector3(focus.x, focus.y + 2.2, focus.z), Math.min(1, dt * 6));
    desired.set(
      rig.target.x + Math.sin(rig.yaw) * Math.cos(pitch) * dist,
      rig.target.y + Math.sin(pitch) * dist + 1,
      rig.target.z + Math.cos(rig.yaw) * Math.cos(pitch) * dist,
    );
    desired.y = Math.max(desired.y, 1.5); // mai sota l'aigua
    camera.position.lerp(desired, Math.min(1, dt * 5));
    camera.lookAt(rig.target);
  };

  rig.snap = function snap(focus, heading) {
    rig.yaw = heading + Math.PI + rig.yawOffset;
    rig.target.set(focus.x, focus.y + 2.2, focus.z);
    camera.position.set(
      focus.x + Math.sin(rig.yaw) * Math.cos(rig.pitch) * rig.distance,
      focus.y + 2.2 + Math.sin(rig.pitch) * rig.distance + 1,
      focus.z + Math.cos(rig.yaw) * Math.cos(rig.pitch) * rig.distance,
    );
    camera.lookAt(rig.target);
  };

  return rig;
}
