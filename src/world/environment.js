// Cel càlid, llum mediterrània amb cicle de dia (matí → tarda daurada) i mar estilitzat
// (shader propi amb facetes low-poly). Sense boira de pànic: la tarda és daurada i amable.

import * as THREE from 'three';
import { wavesGLSL } from '../core/waves.js';
import { LAYOUT, COAST_X } from '../core/worldLayout.js';
import { TUNING } from '../config.js';

export const SKY = {
  zenith: new THREE.Color(0x4f9fd6),
  horizon: new THREE.Color(0xffe2b3),
  sunColor: new THREE.Color(0xfff0d0),
  fog: new THREE.Color(0xf6dcb4),
  waterSky: new THREE.Color(0xbfe4f5),
};

// Sol de matí sobre el mar (a l'est, +X). Es mou amb l'hora (applyTimeOfDay).
export const SUN_DIR = new THREE.Vector3(0.55, 0.42, 0.25).normalize();

// Fotogrames clau de llum per hores. Sempre lluminós: la tarda és daurada, mai fosca.
const KEYS = [
  { h: 8, zenith: 0x5aa6da, horizon: 0xffe2b8, sun: 0xfff0d0, sunI: 2.2, hemiI: 1.2, sky: 0xcfe9ff, ground: 0xf0d2a4 },
  { h: 11, zenith: 0x4f9fd6, horizon: 0xffe8c4, sun: 0xfff6e2, sunI: 2.5, hemiI: 1.3, sky: 0xd4ecff, ground: 0xf0d6aa },
  { h: 14, zenith: 0x4c9bd4, horizon: 0xffe6bd, sun: 0xfff2d8, sunI: 2.5, hemiI: 1.3, sky: 0xd0eaff, ground: 0xf0d2a4 },
  { h: 16, zenith: 0x5a9fd0, horizon: 0xffd9a3, sun: 0xffe6bf, sunI: 2.3, hemiI: 1.22, sky: 0xd6e6f6, ground: 0xf2cf9c },
  { h: 18, zenith: 0x6a98c8, horizon: 0xffc27f, sun: 0xffd29a, sunI: 2.0, hemiI: 1.1, sky: 0xe2dcea, ground: 0xf4c58e },
  { h: 20, zenith: 0x7b8fc0, horizon: 0xffb070, sun: 0xffc184, sunI: 1.7, hemiI: 1.0, sky: 0xead6e0, ground: 0xf2b886 },
];

const _a = new THREE.Color();
const _b = new THREE.Color();
const WHITE = new THREE.Color(0xffffff);

function lerpKey(hour, field) {
  const h = Math.min(Math.max(hour, KEYS[0].h), KEYS[KEYS.length - 1].h);
  let i = 0;
  while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++;
  const k0 = KEYS[i];
  const k1 = KEYS[i + 1];
  const t = (h - k0.h) / (k1.h - k0.h);
  const v0 = k0[field];
  const v1 = k1[field];
  if (field.endsWith('I')) return v0 + (v1 - v0) * t;
  return _a.set(v0).lerp(_b.set(v1), t);
}

export function createSky() {
  const geo = new THREE.SphereGeometry(2500, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: SKY.zenith },
      horizon: { value: SKY.horizon },
      sunDir: { value: SUN_DIR },
      sunColor: { value: SKY.sunColor },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 col = mix(horizon, zenith, pow(max(h, 0.0), 0.55));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        col += sunColor * (pow(s, 600.0) * 1.6 + pow(s, 12.0) * 0.35);
        col = mix(col, horizon * 1.02, smoothstep(0.02, -0.2, h));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, m);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

export function createLights(scene) {
  const hemi = new THREE.HemisphereLight(0xcfe9ff, 0xf0d2a4, 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.3);
  sun.position.copy(SUN_DIR).multiplyScalar(200);
  scene.add(sun);
  scene.add(sun.target);
  return { hemi, sun };
}

/**
 * Ajusta cel, sol, llums i boira a l'hora del dia (8–20 h). Modifica els colors compartits
 * (SKY, SUN_DIR) perquè el cel i l'aigua els vegin sense tornar a crear materials.
 */
export function applyTimeOfDay(hour, { lights, scene }) {
  const { startHour, endHour } = TUNING.day;
  const t = Math.min(Math.max((hour - startHour) / (endHour - startHour), 0), 1);
  // El sol surt del mar (est) i baixa cap a les muntanyes (oest), sense pondre's del tot.
  const az = Math.PI * (0.08 + 0.84 * t);
  const elev = 0.2 + 0.85 * Math.sin(Math.PI * Math.min(1, 1.05 * t));
  SUN_DIR.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), 0.35).normalize();
  SKY.zenith.copy(lerpKey(hour, 'zenith'));
  SKY.horizon.copy(lerpKey(hour, 'horizon'));
  SKY.sunColor.copy(lerpKey(hour, 'sun'));
  SKY.fog.copy(SKY.horizon).lerp(WHITE, 0.12);
  SKY.waterSky.copy(SKY.horizon).lerp(SKY.zenith, 0.45);
  if (lights) {
    lights.sun.color.copy(SKY.sunColor);
    lights.sun.intensity = lerpKey(hour, 'sunI');
    lights.hemi.intensity = lerpKey(hour, 'hemiI');
    lights.hemi.color.copy(lerpKey(hour, 'sky'));
    lights.hemi.groundColor.copy(lerpKey(hour, 'ground'));
  }
  if (scene && scene.fog) scene.fog.color.copy(SKY.fog);
}

const STORM_SKY = new THREE.Color(0x9aa8ae);
const STORM_FOG = new THREE.Color(0xb4bec0);

/**
 * Temporal costaner suau (Fase 4): cel més gris, menys sol i horitzó més proper, sense foscor.
 * Es crida després d'applyTimeOfDay. `k` ∈ [0, 1].
 */
export function applyWeather(k, { lights, scene }) {
  if (scene && scene.fog) {
    scene.fog.near = 220 - 70 * k;
    scene.fog.far = 700 - 180 * k;
  }
  if (k <= 0) return;
  SKY.zenith.lerp(STORM_SKY, k * 0.5);
  SKY.horizon.lerp(STORM_FOG, k * 0.5);
  SKY.fog.lerp(STORM_FOG, k * 0.55);
  SKY.waterSky.lerp(STORM_SKY, k * 0.5);
  SKY.sunColor.lerp(STORM_FOG, k * 0.4);
  if (lights) {
    lights.sun.intensity *= 1 - 0.35 * k;
    lights.hemi.intensity *= 1 - 0.12 * k;
  }
  if (scene && scene.fog) scene.fog.color.copy(SKY.fog);
}

const NB = LAYOUT.harbors.length;
const NS = LAYOUT.shoals.length;

export function createWater() {
  const { size, segments } = TUNING.water;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const basins = LAYOUT.harbors.map(
    (h) => new THREE.Vector4(h.basin.minX, h.basin.maxX, h.basin.minZ, h.basin.maxZ),
  );
  const shoals = LAYOUT.shoals.map((s) => new THREE.Vector3(s.x, s.z, s.r));
  const P = LAYOUT.posidonia;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      sunDir: { value: SUN_DIR },
      sunColor: { value: SKY.sunColor },
      skyColor: { value: SKY.waterSky },
      deep: { value: new THREE.Color(0x1f7fa8) },
      shallow: { value: new THREE.Color(0x3fc7c0) },
      sand: { value: new THREE.Color(0x9fd9c4) },
      seagrass: { value: new THREE.Color(0x2f8f7a) },
      fogColor: { value: SKY.fog },
      fogNear: { value: 220 },
      fogFar: { value: 640 },
      basins: { value: basins },
      shoals: { value: shoals },
      posidonia: { value: new THREE.Vector4(P.x, P.z, P.rx, P.rz) },
      beachX: { value: COAST_X },
      seaGain: { value: 1 },
      storm: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float time; uniform vec4 basins[${NB}];
      varying vec3 vWorld; varying float vH;
      ${wavesGLSL()}
      float calmAt(vec2 p) {
        float c = 0.0;
        for (int i = 0; i < ${NB}; i++) {
          vec4 b = basins[i];
          float dx = max(max(b.x - p.x, 0.0), p.x - b.y);
          float dz = max(max(b.z - p.y, 0.0), p.y - b.w);
          c = max(c, 0.85 * max(0.0, 1.0 - length(vec2(dx, dz)) / 30.0));
        }
        return c;
      }
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = waveHeight(w.xz, time, calmAt(w.xz));
        w.y += h;
        vWorld = w.xyz; vH = h;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time; uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 skyColor;
      uniform vec3 deep; uniform vec3 shallow; uniform vec3 sand; uniform vec3 seagrass;
      uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; uniform float beachX;
      uniform vec3 shoals[${NS}]; uniform vec4 posidonia; uniform float storm;
      varying vec3 vWorld; varying float vH;
      // Ha de coincidir amb coastX() de worldLayout.js
      float coastAt(float z) {
        float d = (z + 1915.0) / 70.0;
        return beachX + 38.0 * exp(-d * d) + 3.0 * sin(z * 0.004);
      }
      void main() {
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (n.y < 0.0) n = -n;
        vec3 v = normalize(cameraPosition - vWorld);
        float cx = coastAt(vWorld.z);
        float shore = smoothstep(cx + 140.0, cx + 4.0, vWorld.x);
        vec3 base = mix(deep, shallow, shore * 0.85 + 0.12);
        // Baixos de sorra: aigua més clara (avís visual del calat)
        for (int i = 0; i < ${NS}; i++) {
          vec3 s = shoals[i];
          float k = 1.0 - smoothstep(s.z * 0.45, s.z * 1.1, length(vWorld.xz - s.xy));
          base = mix(base, sand, k * 0.6);
        }
        // Prat de posidònia: taques verdes sota l'aigua (zona protegida)
        vec2 q = (vWorld.xz - posidonia.xy) / posidonia.zw;
        float pe = 1.0 - smoothstep(0.75, 1.0, length(q));
        float blades = 0.55 + 0.45 * sin(vWorld.x * 0.35 + sin(vWorld.z * 0.21) * 2.0);
        base = mix(base, seagrass, pe * 0.45 * blades);
        // Temporal suau: aigua més grisa i tèrbola (sense foscor)
        base = mix(base, vec3(0.36, 0.52, 0.5), storm * 0.4);
        float diff = max(dot(n, sunDir), 0.0);
        vec3 col = base * (0.62 + 0.5 * diff);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        col = mix(col, skyColor, fres * 0.4);
        vec3 hlf = normalize(sunDir + v);
        float spec = pow(max(dot(n, hlf), 0.0), 260.0);
        col += sunColor * spec * 0.7;
        col += vec3(1.0) * smoothstep(0.34, 0.5, vH) * 0.18;
        float d = length(cameraPosition - vWorld);
        col = mix(col, fogColor, smoothstep(fogNear, fogFar, d));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false;
  const step = size / segments;
  return {
    mesh,
    update(t, focus, storm = 0, gain = 1) {
      m.uniforms.time.value = t;
      m.uniforms.storm.value = storm;
      m.uniforms.seaGain.value = gain;
      m.uniforms.fogNear.value = 220 - 70 * storm;
      m.uniforms.fogFar.value = 640 - 160 * storm;
      mesh.position.x = Math.round(focus.x / step) * step;
      mesh.position.z = Math.round(focus.z / step) * step;
    },
  };
}
