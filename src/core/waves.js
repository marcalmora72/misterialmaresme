// Funció d'onades compartida entre la CPU (flotació de la barca) i la GPU (shader de l'aigua).
// Mar mediterrani de dia: onades suaus i llargues. Fase 4: els temporals suaus les fan créixer
// amb SEA.gain (el mateix factor a la CPU i al shader, uniform `seaGain`).

/** Estat del mar compartit: 1 = calma habitual; fins a ~1,9 amb temporal suau. */
export const SEA = { gain: 1 };

export const WAVES = [
  // [dirX, dirZ, amplitud, longitud d'ona, velocitat]
  [1.0, 0.25, 0.32, 26, 1.0],
  [0.6, -0.8, 0.18, 14, 1.3],
  [-0.3, 1.0, 0.1, 8, 1.7],
  [0.9, 0.55, 0.06, 4.5, 2.1],
];

/** Alçada de l'aigua a (x, z) i temps t. `calm` (0–1) aplana les onades dins la dàrsena. */
export function waveHeight(x, z, t, calm = 0) {
  let h = 0;
  for (const [dx, dz, amp, len, speed] of WAVES) {
    const l = Math.hypot(dx, dz);
    const k = (Math.PI * 2) / len;
    h += amp * Math.sin(k * ((dx / l) * x + (dz / l) * z) + t * speed);
  }
  return h * (1 - calm) * SEA.gain;
}

/** Codi GLSL equivalent (s'injecta al shader). Ha de coincidir amb waveHeight(). */
export function wavesGLSL() {
  const terms = WAVES.map(([dx, dz, amp, len, speed]) => {
    const l = Math.hypot(dx, dz);
    const k = (Math.PI * 2) / len;
    return `h += ${amp.toFixed(4)} * sin(${k.toFixed(5)} * (${(dx / l).toFixed(5)} * p.x + ${(dz / l).toFixed(5)} * p.y) + t * ${speed.toFixed(3)});`;
  }).join('\n  ');
  return `uniform float seaGain;
float waveHeight(vec2 p, float t, float calm) {
  float h = 0.0;
  ${terms}
  return h * (1.0 - calm) * seaGain;
}`;
}
