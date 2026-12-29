// Mince vo výplate: dve kôpky aj letiace mince sú jedna inštancovaná sieť (1 vykreslenie). Po ťuku sa mince z kôpky
// po jednej odlepia a letia k počítadlu. Minca ako v počítadle: nesvieti zo scény (vlastné farby), takže je zlatá
// aj v daždi a v noci; tieňovanie je zapečené vo farbách, v strede je vystúpená hviezda.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { clamp, easeInOut } from '../util.js';

const MAX = 48;
let shared = null;   // jedna sieť za beh hry

const SEG = 20;   // hladký kruh, ale pri 16 minciach sa musí zmestiť pod strop trojuholníkov

/** Minca s polomerom 1 a osou v smere z, obe strany rovnaké: lesklý okraj, svetlý stred, na ňom hviezda s tieňom. */
function coinGeometry(colors) {
  const g = new Geo(), light = new THREE.Color(colors.rimLight), dark = new THREE.Color(colors.rimDark);
  const shine = (t) => `#${dark.clone().lerp(light, 0.5 + 0.5 * Math.cos((Math.floor(t / 2) + 0.5) / SEG * Math.PI * 2 - Math.PI * 0.7)).getHexString()}`;
  g.add(new THREE.CylinderGeometry(1, 1, 0.3, SEG, 1, true), colors.edge, { rx: Math.PI / 2 });
  const star = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.27 : 0.6, a = Math.PI / 2 + (i * Math.PI) / 5;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  })));
  for (const [ry, s] of [[0, 1], [Math.PI, -1]]) {
    g.add(new THREE.RingGeometry(0.76, 1, SEG), shine, { ry, z: s * 0.15 });
    g.add(new THREE.CircleGeometry(0.76, SEG), colors.ring, { ry, z: s * 0.14 });
    g.add(new THREE.CircleGeometry(0.67, SEG), colors.face, { ry, z: s * 0.145 });
    g.add(star, colors.starSide, { ry, x: s * 0.05, y: -0.07, z: s * 0.17 });   // tieň dáva znaku výšku
    g.add(star, colors.star, { ry, z: s * 0.22 });
  }
  return g.build();
}

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();

export function createCoins3d(scene, cfg) {
  if (!shared) {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    shared = new THREE.InstancedMesh(coinGeometry(cfg.coins.colors), material, MAX);
    shared.frustumCulled = false;
  }
  const mesh = shared, C = cfg.coins, size = C.radius;
  const piles = new Map();
  let flying = [], n = 0;
  mesh.count = 0;
  scene.add(mesh);

  const put = (at, scale, turn) => {
    if (n >= MAX) return;
    q.setFromEuler(e.set(0, turn, 0));
    mesh.setMatrixAt(n++, m4.compose(p.set(...at), q, s.setScalar(size * scale)));
  };

  return {
    add(id, coins) { piles.set(id, coins); },
    /** Kôpka sa rozletí: total letiacich po jednej (ms let, gapMs rozostup), land() po každej, ktorá doletí. */
    take(id, total, { ms, gapMs }, land) {
      const from = piles.get(id);
      if (!from) return;
      piles.delete(id);
      for (let i = 0; i < total; i++) flying.push({ from: from[i % from.length], waits: i < from.length, t: -(i * gapMs) / 1000, dur: ms / 1000, land });
    },
    /** to = bod sveta pri počítadle, up = smer hore na obrazovke (oblúk letu). */
    update(dt, time, to, up) {
      const yaw = cfg.camera.yaw;
      n = 0;
      let i = 0;
      for (const coins of piles.values()) {
        const beat = 1 + C.pulse * Math.max(0, Math.sin(time * 5 + i * 1.6));
        const base = coins[0];
        coins.forEach((c) => put(c.map((v, k) => (k === 1 ? base[k] + (v - base[k]) * beat : v)), beat, yaw + Math.sin(time * 1.7 + c[1]) * 0.18));
        i++;
      }
      flying = flying.filter((f) => {
        f.t += dt;
        if (f.t < 0) { if (f.waits) put(f.from, 1, yaw); return true; }
        const u = clamp(f.t / f.dur, 0, 1), k = easeInOut(u), lift = Math.sin(Math.PI * u) * C.arc;
        if (u >= 1) { f.land(); return false; }
        put(f.from.map((v, m) => v + (to[m] - v) * k + up[m] * lift), 1 + (C.endScale - 1) * k, yaw + f.t * 9);
        return true;
      });
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      mesh.count = 0;
      flying = [];
    },
  };
}
