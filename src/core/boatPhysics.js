// Física suau de la barca (pura, sense Three.js): empenta, fricció, timó i flotació sobre les onades.
// Convenció: heading = angle al voltant de Y; el vector cap endavant és (sin h, cos h) en (x, z).

import { waveHeight } from './waves.js';
import { harborCalm, resolveCollisions, depthAt } from './worldLayout.js';

export function createBoatBody(tuning, pose) {
  return {
    x: pose.x,
    z: pose.z,
    heading: pose.heading,
    speed: 0,        // m/s al llarg de la proa
    turn: 0,         // velocitat angular suavitzada (rad/s)
    // Flotació (molles amortides cap a l'objectiu que marquen les onades)
    y: 0,
    vy: 0,
    pitch: 0,
    vPitch: 0,
    roll: 0,
    vRoll: 0,
    bumped: 0,       // temps des de l'última topada (per a efectes)
    tuning,
  };
}

/**
 * Avança la simulació. `input.throttle` ∈ [-1, 1], `input.steer` ∈ [-1, 1] (positiu = a estribord/dreta).
 * Retorna informació útil per a la càmera i el gos (p. ex. si ha topat).
 */
export function stepBoat(b, input, dt, time) {
  const T = b.tuning;
  const throttle = Math.max(-1, Math.min(1, input.throttle || 0));
  const steer = Math.max(-1, Math.min(1, input.steer || 0));

  // Empenta i fricció
  const target = throttle >= 0 ? throttle * T.maxSpeed : throttle * T.maxReverse;
  const accel = throttle !== 0 ? T.accel * Math.sign(target - b.speed) : 0;
  b.speed += accel * dt;
  if (throttle > 0 && b.speed > target) b.speed = Math.max(target, b.speed - T.drag * b.speed * dt * 2);
  if (throttle < 0 && b.speed < target) b.speed = target;
  b.speed -= T.drag * b.speed * dt * (throttle === 0 ? 1 : 0.25);
  if (Math.abs(b.speed) < 0.02 && throttle === 0) b.speed = 0;

  // Timó: gira més com més flux d'aigua hi ha, però sempre una mica (per maniobrar a port)
  const flow = Math.min(1, Math.abs(b.speed) / (T.maxSpeed * 0.5));
  const turnFactor = T.minTurnFactor + (1 - T.minTurnFactor) * flow;
  const dir = b.speed < -0.05 ? -1 : 1; // marxa enrere: el timó s'inverteix
  // Girar a la dreta (steer > 0) vol dir que l'angle disminueix amb la nostra convenció.
  const targetTurn = -steer * T.turnRate * turnFactor * dir;
  b.turn += (targetTurn - b.turn) * Math.min(1, T.turnSmoothing * dt);
  b.heading += b.turn * dt;

  // Moviment
  let nx = b.x + Math.sin(b.heading) * b.speed * dt;
  let nz = b.z + Math.cos(b.heading) * b.speed * dt;
  const res = resolveCollisions(nx, nz, T.radius);
  b.bumped += dt;
  if (res.hit) {
    // Topada suau: es conserva una part de la velocitat i la barca llisca pel costat.
    const fx = Math.sin(b.heading);
    const fz = Math.cos(b.heading);
    const into = fx * res.nx + fz * res.nz;
    if (into < 0) b.speed *= 1 - (1 - T.bounce) * Math.min(1, -into * 1.5);
    if (b.bumped > 0.6 && Math.abs(b.speed) > 1) b.bumped = 0;
  }
  b.x = res.x;
  b.z = res.z;

  // Aigües somes (bancs de sorra, voltants dels esculls): la quilla frega el fons.
  // No hi ha danys: la barca s'alenteix i el corrent l'empeny suaument cap a aigua més fonda.
  const depth = depthAt(b.x, b.z);
  let shallow = false;
  if (depth < T.draft + 0.25) {
    shallow = true;
    const e = 2;
    const gx = depthAt(b.x + e, b.z) - depthAt(b.x - e, b.z);
    const gz = depthAt(b.x, b.z + e) - depthAt(b.x, b.z - e);
    const gl = Math.hypot(gx, gz) || 1;
    const push = (T.draft + 0.25 - depth) * 6 * dt;
    b.x += (gx / gl) * push;
    b.z += (gz / gl) * push;
    b.speed *= 1 - Math.min(1, dt * 2.2);
  }

  // Flotació: mostregem l'aigua a proa, popa, babord i estribord
  const calm = harborCalm(b.x, b.z);
  const fx = Math.sin(b.heading);
  const fz = Math.cos(b.heading);
  const L = 2.8; // mitja eslora
  const W = 1.3; // mitja mànega
  const hBow = waveHeight(b.x + fx * L, b.z + fz * L, time, calm);
  const hStern = waveHeight(b.x - fx * L, b.z - fz * L, time, calm);
  const hPort = waveHeight(b.x - fz * W, b.z + fx * W, time, calm);
  const hStar = waveHeight(b.x + fz * W, b.z - fx * W, time, calm);
  const targetY = (hBow + hStern + hPort + hStar) / 4;
  // La proa s'aixeca una mica amb la velocitat (planeig suau)
  const targetPitch = Math.atan2(hBow - hStern, L * 2) - (b.speed / T.maxSpeed) * 0.06;
  // Escora: onades + una mica cap a fora en girar
  const targetRoll = Math.atan2(hStar - hPort, W * 2) + b.turn * Math.abs(b.speed) * 0.025;

  const k = T.bobSpring;
  const c = T.bobDamping;
  b.vy += (k * (targetY - b.y) - c * b.vy) * dt;
  b.y += b.vy * dt;
  b.vPitch += (k * (targetPitch - b.pitch) - c * b.vPitch) * dt;
  b.pitch += b.vPitch * dt;
  b.vRoll += (k * (targetRoll - b.roll) - c * b.vRoll) * dt;
  b.roll += b.vRoll * dt;

  return { hit: res.hit && b.bumped === 0, calm, depth, shallow };
}
