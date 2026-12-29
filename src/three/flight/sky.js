// Obloha, svetlo, hmla a mraky pozadia 3D letu. Farby dňa, súmraku a noci sú tie isté ako na letisku (data/port/day.json),
// počasie a ráz miest dodá systems/places.js. Všetky hodnoty sú vlastné, letiska sa nedotknú.
import * as THREE from '../three.js';
import { makeSky } from '../material.js';
import { lerp, clamp, easeInOut } from '../util.js';
import { phaseOf } from '../../systems/skyClock.js';
import { skyClouds, unproject } from './math.js';

const COLORS = ['top', 'mid', 'low', 'fog', 'sun', 'hemiSky', 'hemiGround'], NUMS = ['sunI', 'hemiI', 'night'];
const CLOUDY = ['top', 'mid', 'fog', 'sun', 'hemiSky'];
const veil = new THREE.Color(), white = new THREE.Color('#ffffff');

/** Bledý mrak pozadia bez obrysu, v kocke od −1 po 1, s rovným spodkom. */
function farCloud() {
  const parts = [[0, 0, 0.5, 1], [-0.52, -0.2, 0.38, 0.72], [0.5, -0.16, 0.42, 0.8], [0.2, 0.05, 0.4, 0.9]], pos = [];
  for (const [x, y, rx, ry] of parts) {
    const P = new THREE.IcosahedronGeometry(1, 2).attributes.position;
    for (let i = 0; i < P.count; i++) pos.push(P.getX(i) * rx + x, Math.max(-0.55, P.getY(i) * ry + y), P.getZ(i) * 0.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

export class FlightSky {
  /** u = hodnoty letu { night, tint }, day = data/port/day.json */
  constructor(scene, cfg, day, u) {
    Object.assign(this, { cfg: cfg.sky, tones: cfg.actors, u });
    this.keys = Object.fromEntries(Object.entries(day.keys).map(([n, k]) => [n, { ...k, ...Object.fromEntries(COLORS.map((c) => [c, new THREE.Color(k[c])])) }]));
    this.cur = Object.fromEntries(COLORS.map((c) => [c, new THREE.Color()]));
    this.sun = new THREE.DirectionalLight('#ffffff', 1);
    this.sun.position.set(...this.cfg.sunDir);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
    this.sky = makeSky(u, this.cfg.span.map((v) => v.toFixed(3)));
    this.sky.mesh.scale.setScalar(5);   // more siaha po obzor, obloha musí byť až za ním
    this.sky.u.sunDir.value.set(-0.3, 0.35, 0.9).normalize();   // slnko je za hráčom, na oblohe by sa plietlo s hviezdami
    scene.fog = this.fog = new THREE.Fog('#ffffff', ...this.cfg.fog);
    const c = this.cfg.clouds;
    this.cloudMat = new THREE.MeshBasicMaterial({ fog: false });
    this.clouds = new THREE.InstancedMesh(farCloud(), this.cloudMat, c.count);
    this.clouds.frustumCulled = false;
    this.spots = skyClouds(c, (i) => { const v = Math.sin(i * 91.7 + 13.3) * 43758.5453; return v - Math.floor(v); });
    this.o = new THREE.Object3D();
    scene.add(this.sun, this.hemi, this.sky.mesh, this.clouds);
  }

  /** route = { sky: [odlet, prílet] (poloha dňa), blend: [od, do], specs: [miesto odletu, miesto cieľa] } */
  set(route) {
    this.route = route;
    const mood = (s) => (s.mood ? { color: new THREE.Color(s.mood.color), mix: s.mood.mix, sun: s.mood.sun ?? 1, wet: !!s.precip, mode: s.precip?.mode } : null);
    this.moods = route.specs.map(mood);
  }

  /** p = priebeh letu, m = podiel krajiny cieľa, L = { rain, snow } sila počasia */
  update(p, m, L) {
    const { route: R, keys: K, cur: c } = this;
    const k = clamp((p - R.blend[0]) / (R.blend[1] - R.blend[0]), 0, 1), f = phaseOf(lerp(R.sky[0], R.sky[1], k));
    const [a, b, t] = f < 0.5 ? [K.day, K.sunset, easeInOut(f * 2)] : [K.sunset, K.evening, easeInOut(f * 2 - 1)];   // ako three/day.js
    for (const n of COLORS) c[n].lerpColors(a[n], b[n], t);
    const [sunI, hemiI, night] = NUMS.map((n) => lerp(a[n], b[n], t));
    let sun = 1;
    this.moods.forEach((q, end) => {
      if (!q) return;
      const share = end ? m : 1 - m, w = q.wet ? Math.min(1, L[q.mode] * (this.moods[1 - end]?.mode === q.mode ? share : 1)) : share * (1 - Math.max(L.rain, L.snow)) * (1 - 0.7 * night);
      veil.copy(q.color).multiplyScalar(1 - 0.7 * night);
      for (const n of CLOUDY) c[n].lerp(veil, q.mix * w);
      sun *= lerp(1, q.sun, w);
    });
    this.u.night.value = night;
    this.light = clamp((sunI * sun + hemiI * 0.4) / 3.4, 0, 1);   // 1 = jasný deň
    this.sun.color.copy(c.sun); this.sun.intensity = sunI * sun;
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiGround); this.hemi.intensity = hemiI;
    this.fog.color.copy(c.fog);
    const S = this.sky.u;
    S.top.value.copy(c.top); S.mid.value.copy(c.mid); S.low.value.copy(c.fog); S.sunCol.value.copy(c.sun);
    this.cloudMat.color.copy(c.mid).lerp(white, this.cfg.clouds.white * (1 - 0.75 * night));
    const T = this.tones, dusk = clamp(1 - Math.abs(f - 0.5) * 2, 0, 1);
    this.u.tint.value.copy(white).lerp(veil.set(T.duskTint), T.tintMix * dusk).lerp(veil.set(T.nightTint), T.tintMix * night * (1 - dusk));
  }

  /** Mraky pozadia pomaly plávajú doľava, stále v páse nad lietadlom. */
  drift(travel, shot, base, win) {
    const c = this.cfg.clouds, span = 2 * win.halfW + c.w[1] * 2, { o } = this;
    this.spots.forEach((s, i) => {
      const x = 640 - span / 2 + ((((s.x * span - travel * 10 * c.speed) % span) + span) % span);
      const at = unproject(shot, base, x, s.y, c.depth), k = ((base - c.depth) / base) * 0.05;
      o.position.set(at.x, at.y, c.depth);
      o.scale.set(s.w * k, s.h * k, 24);
      o.updateMatrix();
      this.clouds.setMatrixAt(i, o.matrix);
    });
    this.clouds.instanceMatrix.needsUpdate = true;
  }
}
