// Plynulé striedanie dňa a večera. Farby a dĺžky sú v data/day.json.
import * as THREE from './three.js';
import { uniforms, makeSky } from './material.js';
import { easeInOut, lerp } from './util.js';

const COLORS = ['top', 'mid', 'low', 'fog', 'sun', 'hemiSky', 'hemiGround'];
const CLOUDY = ['top', 'mid', 'fog', 'sun', 'hemiSky']; // farby, ktoré mení počasie a ráz miesta
const FOG = [210, 620];
const veil = new THREE.Color();

export class Day {
  constructor(scene, data, q) {
    this.s = data.seconds;
    this.keys = {};
    for (const [n, k] of Object.entries(data.keys)) {
      this.keys[n] = { ...k };
      for (const c of COLORS) this.keys[n][c] = new THREE.Color(k[c]);
    }
    this.cur = { ...this.keys.day };
    for (const c of COLORS) this.cur[c] = this.keys.day[c].clone();
    const dir = new THREE.Vector3(...data.sunDir).normalize();
    this.sun = new THREE.DirectionalLight(this.cur.sun, 1);
    this.sun.position.copy(dir).multiplyScalar(180).add(new THREE.Vector3(-5, 0, -4));
    this.sun.target.position.set(-5, 0, -4);
    this.sun.castShadow = true;
    const c = this.sun.shadow.camera;
    Object.assign(c, { left: -112, right: 112, top: 74, bottom: -74, near: 40, far: 330 });
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.25; this.sun.shadow.bias = -0.0006;
    this.hemi = new THREE.HemisphereLight(this.cur.hemiSky, this.cur.hemiGround, 1);
    this.sky = makeSky();
    this.sky.u.sunDir.value.set(-dir.x, 0.42, -Math.abs(dir.z)).normalize(); // aby ho bolo vidno z domácej kamery
    scene.fog = new THREE.Fog(this.cur.fog, ...FOG);
    this.fog = scene.fog;
    scene.add(this.sun, this.sun.target, this.hemi, this.sky.mesh);
    this.t = q.get('cas') === 'vecer' ? this.s.day + this.s.toEvening : 0;
    this.hold = q.get('stoj') === '1';
    this.apply();
  }

  /** 0 = deň, 1 = večer */
  get phase() {
    const s = this.s; let t = this.t % (s.day + s.toEvening + s.evening + s.toDay);
    if (t < s.day) return 0;
    t -= s.day; if (t < s.toEvening) return t / s.toEvening;
    t -= s.toEvening; if (t < s.evening) return 1;
    return 1 - (t - s.evening) / s.toDay;
  }

  /** Počasie a ráz miesta: farby oblohy a sila slnka (mood), dohľad (fog). Bez nich presne pôvodný deň. */
  setSky(mood, fog) {
    this.mood = mood ? { color: new THREE.Color(mood.color), mix: mood.mix, sun: mood.sun ?? 1 } : null;
    [this.fog.near, this.fog.far] = fog || FOG;
    this.apply();
  }

  update(dt) {
    if (this.hold) return;
    this.t += dt;
    const p = this.phase;
    if (p !== this.last) this.apply();
  }

  apply() {
    const p = this.last = this.phase; const K = this.keys; const c = this.cur;
    const [a, b, u] = p < 0.5 ? [K.day, K.sunset, easeInOut(p * 2)] : [K.sunset, K.evening, easeInOut(p * 2 - 1)];
    for (const n of COLORS) c[n].lerpColors(a[n], b[n], u);
    const night = uniforms.night.value = lerp(a.night, b.night, u);
    const m = this.mood;
    if (m) {
      veil.copy(m.color).multiplyScalar(1 - 0.7 * night); // večer ostane tmavo
      for (const n of CLOUDY) c[n].lerp(veil, m.mix);
    }
    this.sun.color.copy(c.sun); this.sun.intensity = lerp(a.sunI, b.sunI, u) * (m ? m.sun : 1);
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiGround); this.hemi.intensity = lerp(a.hemiI, b.hemiI, u);
    this.fog.color.copy(c.fog);
    const S = this.sky.u;
    S.top.value.copy(c.top); S.mid.value.copy(c.mid); S.low.value.copy(c.fog); S.sunCol.value.copy(c.sun);
  }
}
