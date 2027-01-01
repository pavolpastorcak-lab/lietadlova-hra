// Gejzíry (N2, Island): jazierko s kamienkami v sieti vecí a pokojná para, z ktorej občas vystúpi obláčik.
// Para všetkých = jedno vykreslenie, pohyb počíta grafika z času sveta (žiadne časovače). data/port/places.json →
// geyser {x, z} alebo zoznam: jeden vidno z letiska, druhý vpredu pri vzlete a pristátí.
import * as THREE from './three.js';
import { uniforms } from './material.js';
import { heightAt } from './terrain.js';

const PUFFS = 36;
const PERIOD = 9;   // s: raz za tento čas para vystúpi
const valid = (at) => !!at && Number.isFinite(at.x) && Number.isFinite(at.z);

const spots = (at) => [at].flat().filter(valid);

/** Obdĺžniky rovného terénu pod gejzírmi (tam nerastú stromy). */
export const geyserFlats = (at) => spots(at).map((p) => ({ x0: p.x - 12, x1: p.x + 12, z0: p.z - 12, z1: p.z + 12 }));

/** Pridá jazierka do siete g. */
export function addGeyser(g, at) {
  for (const p of spots(at)) {
    const y = heightAt(p.x, p.z);
    g.disc(p.x, p.z, 7.2, y + 0.12, '#d9cdb8', 16);
    g.disc(p.x, p.z, 4.6, y + 0.18, '#79d3d6', 14);
    g.disc(p.x, p.z, 2, y + 0.22, '#c9f1f2', 10);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      g.ball(0.9 + (i % 3) * 0.3, 0, '#8b8580', { x: p.x + Math.cos(a) * 5.4, y: y + 0.3, z: p.z + Math.sin(a) * 5.4, s: [1, 0.7, 1] });
    }
  }
}

/** Para nad gejzírmi mesta; mesto bez gejzíra ju skryje. w.steam sa vytvorí znova, len keď sa zmenia miesta. */
export function setSteam(w, at) {
  const list = spots(at), key = JSON.stringify(list);
  if (!list.length) { if (w.steam) w.steam.visible = false; return; }
  if (w.steam?.userData.key !== key) {
    if (w.steam) { w.scene.remove(w.steam); w.steam.geometry.dispose(); w.steam.material.dispose(); }
    w.scene.add(w.steam = makeSteam(list));
    w.steam.userData.key = key;
  }
  w.steam.visible = true;
}

function makeSteam(list) {
  const n = PUFFS * list.length;
  const pos = new Float32Array(n * 3), base = new Float32Array(n * 3);
  const seed = new Float32Array(n), lag = new Float32Array(n);
  list.forEach((p, g) => {
    const y = heightAt(p.x, p.z) + 0.5;
    for (let i = 0; i < PUFFS; i++) {
      const k = g * PUFFS + i, a = i * 2.4, r = ((i * 7) % PUFFS) / PUFFS;
      pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], k * 3);
      base.set([p.x, y, p.z], k * 3);
      seed[k] = i / PUFFS;
      lag[k] = g * PERIOD / 2;   // nevystupujú naraz
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('base', new THREE.BufferAttribute(base, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('lag', new THREE.BufferAttribute(lag, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.time, uNight: uniforms.night, uScale: uniforms.pointScale },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float seed, lag; attribute vec3 base; uniform float uTime, uScale; varying float vA;
      void main() {
        float k = (mod(uTime + lag, ${PERIOD}.0) - seed * 2.6) / 2.8;   // 0..1 = život obláčika
        float on = step(0.0, k) * step(k, 1.0);
        vec3 p = position * (1.5 + 4.0 * k);
        p.y = 17.0 * (1.0 - (1.0 - k) * (1.0 - k)) * (0.7 + 0.3 * fract(seed * 7.3));
        p.x += k * k * 3.0;
        p += base;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = on * smoothstep(0.0, 0.15, k) * (1.0 - smoothstep(0.55, 1.0, k));
        gl_PointSize = vA > 0.01 ? (2.2 + 4.5 * k) * uScale / -mv.z : 0.0;
      }`,
    fragmentShader: `
      uniform float uNight; varying float vA;
      void main() {
        float a = smoothstep(0.5, 0.18, length(gl_PointCoord - 0.5)) * vA * 0.75;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vec3(1.0, 1.0, 1.0) * (1.0 - 0.55 * uNight), a);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 3;
  return m;
}
