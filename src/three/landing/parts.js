// Diely 3D pristátia (L3): klapky, pás v osi dráhy s čiarami vetra, knipel, rukáv a čísla stojísk. Každý diel = jedno
// vykreslenie. Farby a rozmery v data/port/landing.json. Stavia ich stage.js pod oblakom, po pristátí ich zahodí.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { worldMat, uniforms } from '../material.js';
import { heightAt } from '../terrain.js';

/** Klapky na odtokovej hrane oboch krídel, os otáčania je počiatok siete. wing = { sec, half } z plane.js. */
export function flaps(P, wing, angle) {
  const g = new Geo(), te = (u) => { const s = wing.sec(u); return { x: s.p[0], y: s.p[1], z: s.p[2] - s.chord, chord: s.chord }; };
  const a = te(0.17), b = te(0.62), hinge = { y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + 0.3 };
  for (const m of [1, -1]) {
    const len = Math.hypot(b.x - a.x, b.y - a.y), c = Math.max(1.1, (a.chord + b.chord) / 2 * 0.34);
    g.box(len, 0.17, c, P.livery.tip, { x: m * (a.x + b.x) / 2, y: (a.y + b.y) / 2 - hinge.y - 0.06, z: (a.z + b.z) / 2 - hinge.z - c / 2 + 0.15, ry: m * Math.atan2(a.z - b.z, b.x - a.x) * 0.9, rz: m * Math.atan2(b.y - a.y, b.x - a.x), glow: 0.35 });
  }
  const mesh = new THREE.Mesh(g.build(), worldMat);
  mesh.position.set(0, hinge.y, hinge.z);
  /** k = 0 zasunuté … 1 vysunuté. */
  mesh.userData.open = (k) => { mesh.visible = k > 0.02; mesh.rotation.x = -angle * k; mesh.position.z = hinge.z - 0.35 * k; };
  return mesh;
}

const guideMat = new THREE.ShaderMaterial({   // spoločný pre všetky pristátia, aby sa program neprekladal znova
  uniforms: {
    uColor: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uWindColor: { value: new THREE.Color() },
    uAlpha: { value: 1 }, uFade: { value: 1 }, uWind: { value: 0 }, uDir: { value: 1 }, uAt: { value: new THREE.Vector3() }, uTime: uniforms.time,
  },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  vertexShader: `
    attribute vec3 info;   // pás: dĺžka, naprieč −1..1, 0; vietor: pozdĺž 0..1, hrúbka, 1
    uniform vec3 uAt; uniform float uTime, uDir;
    varying vec3 vI; varying float vA;
    void main() {
      vec3 p = position; vI = info; vA = 1.0;
      if (info.z > 0.5) {
        float z = mod(position.z + uTime * uDir * 26.0, 80.0) - 40.0;
        vA = smoothstep(40.0, 24.0, abs(z));
        p = vec3(uAt.x + position.x, uAt.y + position.y + info.y * 0.16 + sin(z * 0.12 + position.x) * 0.8, uAt.z + z - uDir * info.x * 9.0);
      }
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 uColor, uEdge, uDark, uWindColor; uniform float uAlpha, uFade, uWind, uTime;
    varying vec3 vI; varying float vA;
    void main() {
      vec4 c;
      if (vI.z > 0.5) c = vec4(uWindColor, uWind * vA * 0.75 * (1.0 - vI.x));
      else {
        float v = abs(vI.y);
        float beat = fract((vI.x - uTime * 16.0 + v * 3.0) / 12.0);
        vec3 inner = mix(uColor, uEdge, smoothstep(0.62, 0.7, beat) * smoothstep(1.0, 0.92, beat) * 0.75);
        c = vec4(mix(inner, mix(uEdge, uDark, step(0.86, v)), step(0.68, v)), uAlpha * uFade);
      }
      if (c.a < 0.01) discard;
      gl_FragColor = c;
      #include <colorspace_fragment>
    }`,
});

/** Pás na zemi pred dráhou až po dosadnutie a vodorovné čiary vetra okolo lietadla, jedna sieť. */
export function guide(c, runwayZ, ground) {
  const pos = [], info = [], step = 3;
  const y = (x) => {
    const land = Math.max(...[-1, 0, 1].map((k) => heightAt(x, runwayZ + k * c.half)), 0);
    return Math.max(land, ground) + 0.22 + (c.lift - 0.22) * Math.min(1, Math.max(0, (-92 - x) / 20));
  };
  const quad = (a, b, d, e, ia, ib, id, ie) => { pos.push(...a, ...b, ...d, ...b, ...e, ...d); info.push(...ia, ...ib, ...id, ...ib, ...ie, ...id); };
  for (let x = c.x0; x < c.x1; x += step) {
    const p = (q, s) => [q, y(q), runwayZ + s * c.half], i = (q, s) => [q - c.x0, s, 0], n = x + step;
    for (const [s, t] of [[-1, 0], [0, 1]]) quad(p(x, s), p(x, t), p(n, s), p(n, t), i(x, s), i(x, t), i(n, s), i(n, t));
  }
  for (let k = 0; k < 34; k++) {   // čiary sú rozhádzané rovnako pri každom pristátí
    const r = (m) => { const v = Math.sin(k * 127.1 + m * 311.7) * 43758.5; return v - Math.floor(v); };
    const at = [-14 + r(1) * 95, -5 + r(2) * 20, r(3) * 80];
    quad(at, at, at, at, [0, -1, 1], [0, 1, 1], [1, -1, 1], [1, 1, 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('info', new THREE.Float32BufferAttribute(info, 3));
  const mesh = new THREE.Mesh(g, guideMat), u = guideMat.uniforms, good = new THREE.Color(c.good), bad = new THREE.Color(c.bad);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  u.uEdge.value.set(c.edge); u.uDark.value.set(c.dark); u.uWindColor.value.set(c.wind); u.uAlpha.value = c.alpha;
  let k = 0;
  /** ok = v zelenom, fade 1..0, wind 0..1, side = kam fúka (±1 po z), at = stred lietadla. */
  mesh.userData.set = (ok, fade, wind, side, at, dt) => {
    k += ((ok ? 1 : 0) - k) * (dt ? 1 - Math.exp(-dt / 0.12) : 1);
    u.uColor.value.lerpColors(bad, good, k);
    u.uFade.value = fade; u.uWind.value = wind * fade; u.uDir.value = side; u.uAt.value.copy(at);
    mesh.visible = fade > 0.01;
  };
  return mesh;
}

/** Knipel: kupola, manžeta, páka s rukoväťou. Vlastné farby svietia aj v noci (glow 2). Šírka základne = 1. */
export function yoke(c) {
  const g = new Geo(), o = { glow: 2 }, k = 0.4;
  g.cyl(1.25 * k, 1.05 * k, 0.35 * k, 20, c.base, { y: 0.18 * k, ...o });
  g.ball(0.78 * k, 2, c.dome, { y: 0.42 * k, s: [1, 0.7, 1], ...o });
  for (let i = 0; i < 4; i++) g.cyl((0.52 - i * 0.08) * k, (0.46 - i * 0.08) * k, 0.16 * k, 14, i & 1 ? c.base : c.boot, { y: (0.95 + i * 0.15) * k, ...o });
  g.cyl(0.16 * k, 0.14 * k, 1.5 * k, 10, c.stalk, { y: 2 * k, ...o });
  g.cyl(0.32 * k, 0.4 * k, 1.15 * k, 12, c.grip, { y: 3.1 * k, ...o });
  g.ball(0.41 * k, 2, c.top, { y: 3.7 * k, ...o });
  g.cyl(0.14 * k, 0.14 * k, 0.16 * k, 10, c.button, { y: 3.78 * k, z: 0.32 * k, rx: 0.9, ...o });
  const m = new THREE.Mesh(g.build(), worldMat);
  m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
}

/** Veľký rukáv na stĺpe pri prahu, fúka na +x; stage ho otáča po vetre. droop 0 = napnutý … 1 = visí. */
export function sock(c, droop) {
  const g = new Geo(), n = 5, seg = c.length / n;
  g.cyl(0.26, 0.18, c.pole, 8, c.white, { y: c.pole / 2, glow: 0.35 });
  g.ball(0.35, 1, c.color, { y: c.pole + 0.15, glow: 2 });
  let x = 0.2, y = c.pole - 0.9;
  for (let i = 0; i < n; i++) {
    const a = -droop * (0.25 + i * 0.16);
    g.cyl(1.25 - i * 0.18, 1.07 - i * 0.18, seg, 12, i & 1 ? c.white : c.color, { x: x + Math.cos(a) * seg / 2, y: y + Math.sin(a) * seg / 2, rz: a - Math.PI / 2, glow: 2 });
    x += Math.cos(a) * seg; y += Math.sin(a) * seg;
  }
  const m = new THREE.Mesh(g.build(), worldMat);
  m.position.set(c.x, 0, c.z);
  return m;
}

// Číslice z paličiek ako na dráhe (ground.js), tu hrubšie a väčšie; čítajú sa zo strany +z (odtiaľ hľadí kamera).
const SEG = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

/** Tri podložky s číslami na ploche. userData.pose(i, posun, mierka) hýbe jednou z nich bez ďalšieho vykreslenia. */
export function pads(S, c, nums) {
  const g = new Geo(), h = S.digit, w = h * 0.6, t = h * 0.2, r = S.half, from = [];
  const bars = {
    a: [-w / 2, -h / 2, w / 2, -h / 2 + t], g: [-w / 2, -t / 2, w / 2, t / 2], d: [-w / 2, h / 2 - t, w / 2, h / 2],
    f: [-w / 2, -h / 2, -w / 2 + t, t / 2], b: [w / 2 - t, -h / 2, w / 2, t / 2], e: [-w / 2, -t / 2, -w / 2 + t, h / 2], c: [w / 2 - t, -t / 2, w / 2, h / 2],
  };
  nums.forEach((n, i) => {
    from.push(g.p.length);
    g.at(S.xs[i], 0, S.z, 0, () => {
      g.rect(-r, -r, r, r, 0.2, c.edge, { glow: 2 });
      g.rect(-r + 0.6, -r + 0.6, r - 0.6, r - 0.6, 0.24, c.face, { glow: 2 });
      for (const s of SEG[n]) g.rect(...bars[s], 0.29, c.digit, { glow: 2 });
    });
  });
  from.push(g.p.length);
  const m = new THREE.Mesh(g.build(), worldMat), at = m.geometry.attributes.position, base = at.array.slice();
  m.frustumCulled = false;
  m.userData.pose = (i, dx, k) => {
    for (let q = from[i]; q < from[i + 1]; q += 3) {
      at.array[q] = S.xs[i] + (base[q] - S.xs[i]) * k + dx;
      at.array[q + 2] = S.z + (base[q + 2] - S.z) * k;
    }
    at.needsUpdate = true;
  };
  return m;
}
