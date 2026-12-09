// Cel càlid, llum mediterrània i mar estilitzat (shader propi amb facetes low-poly).

import * as THREE from 'three';
import { wavesGLSL } from '../core/waves.js';
import { LAYOUT } from '../core/worldLayout.js';
import { TUNING } from '../config.js';

export const SKY = {
  zenith: new THREE.Color(0x4f9fd6),
  horizon: new THREE.Color(0xffe2b3),
  sunColor: new THREE.Color(0xfff0d0),
  fog: new THREE.Color(0xf6dcb4),
};

// Sol de matí sobre el mar (a l'est, +X), alt i càlid: dia lluminós, gens inquietant.
export const SUN_DIR = new THREE.Vector3(0.55, 0.42, 0.25).normalize();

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

export function createWater() {
  const { size, segments } = TUNING.water;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const b = LAYOUT.basin;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      sunDir: { value: SUN_DIR },
      sunColor: { value: SKY.sunColor },
      skyColor: { value: new THREE.Color(0xbfe4f5) },
      deep: { value: new THREE.Color(0x1f7fa8) },
      shallow: { value: new THREE.Color(0x3fc7c0) },
      fogColor: { value: SKY.fog },
      fogNear: { value: 220 },
      fogFar: { value: 640 },
      basin: { value: new THREE.Vector4(b.minX, b.maxX, b.minZ, b.maxZ) },
      beachX: { value: LAYOUT.beachX },
    },
    vertexShader: /* glsl */ `
      uniform float time; uniform vec4 basin;
      varying vec3 vWorld; varying float vH;
      ${wavesGLSL()}
      float calmAt(vec2 p) {
        float dx = max(max(basin.x - p.x, 0.0), p.x - basin.y);
        float dz = max(max(basin.z - p.y, 0.0), p.y - basin.w);
        return 0.85 * max(0.0, 1.0 - length(vec2(dx, dz)) / 30.0);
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
      uniform vec3 deep; uniform vec3 shallow; uniform vec3 fogColor;
      uniform float fogNear; uniform float fogFar; uniform float beachX;
      varying vec3 vWorld; varying float vH;
      void main() {
        // Normal facetada (aspecte low-poly) a partir de les derivades de la posició
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (n.y < 0.0) n = -n;
        vec3 v = normalize(cameraPosition - vWorld);
        // Aigua turquesa i clara prop de la costa, blau intens mar endins
        float shore = smoothstep(beachX + 140.0, beachX + 4.0, vWorld.x);
        vec3 base = mix(deep, shallow, shore * 0.85 + 0.12);
        float diff = max(dot(n, sunDir), 0.0);
        vec3 col = base * (0.62 + 0.5 * diff);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        col = mix(col, skyColor, fres * 0.4);
        vec3 hlf = normalize(sunDir + v);
        float spec = pow(max(dot(n, hlf), 0.0), 260.0);
        col += sunColor * spec * 0.7;
        // Petites guspires i crestes clares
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
    update(t, focus) {
      m.uniforms.time.value = t;
      // L'aigua segueix la càmera en salts d'una cel·la: les onades no "rellisquen".
      mesh.position.x = Math.round(focus.x / step) * step;
      mesh.position.z = Math.round(focus.z / step) * step;
    },
  };
}
