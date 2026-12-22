// Trasa letu: body sa rozdelia po metri a vyhladia, z polohy na trase sa potom počíta smer, sklon aj rýchlosť.
import * as THREE from './three.js';
import { heightAt } from './terrain.js';
import { clamp, lerp } from './util.js';

function resample(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]; const b = pts[i + 1]; const n = Math.max(1, Math.round(a.distanceTo(b)));
    for (let k = 0; k < n; k++) out.push(a.clone().lerp(b, k / n));
  }
  out.push(pts.at(-1).clone());
  return out;
}

function blur(list, w) {
  for (let pass = 0; pass < 2; pass++) {
    const src = list.map((p) => p.clone()); const n = list.length;
    for (let i = 0; i < n; i++) {
      const r = Math.min(w, i, n - 1 - i);
      const s = new THREE.Vector3();
      for (let k = -r; k <= r; k++) s.add(src[i + k]);
      list[i].copy(s.divideScalar(2 * r + 1));
    }
  }
  return list;
}

export class Leg {
  /** speeds: [[podiel dĺžky, rýchlosť], ...] */
  constructor(pts, { w = 6, speeds, reverse = false, air = false }) {
    let list = resample(pts.map((p) => new THREE.Vector3(...p)));
    if (air) for (const p of list) if (p.y > 8) p.y = Math.max(p.y, heightAt(p.x, p.z) + 17); // vždy nad kopcami
    list = blur(list, w);
    this.p = list; this.reverse = reverse; this.speeds = speeds;
    this.s = [0];
    for (let i = 1; i < list.length; i++) this.s.push(this.s[i - 1] + list[i].distanceTo(list[i - 1]));
    this.length = this.s.at(-1);
  }
  at(s, out) {
    s = clamp(s, 0, this.length);
    let lo = 0; let hi = this.s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.s[m] <= s) lo = m; else hi = m; }
    return out.lerpVectors(this.p[lo], this.p[hi], (s - this.s[lo]) / Math.max(1e-6, this.s[hi] - this.s[lo]));
  }
  speed(s) {
    const u = s / this.length; const k = this.speeds; let i = 0;
    while (i < k.length - 2 && u > k[i + 1][0]) i++;
    const [a, va] = k[i]; const [b, vb] = k[i + 1];
    return Math.max(0.7, Math.sqrt(lerp(va * va, vb * vb, clamp((u - a) / (b - a), 0, 1))));
  }
}

/** Celý výlet: vytlačenie zo stojiska, rolovanie, vzlet, okruh, pristátie, návrat. */
export function makeTrip(L, P, home) {
  const tz = L.taxiway.z; const rz = L.runway.z; const x0 = L.taxiway.connectors[0]; const x1 = L.taxiway.connectors[1];
  const h = P.climb; const k = P.fly / 28 * 0.25 + 0.75; const V = P.taxi; const F = P.fly;
  const back = P.length * 0.5 + 6;
  const air = [
    [x0 + 7, 0, rz], [8, 0, rz], [98, h * 0.5, rz], [170 * k, h, rz - 20], [195 * k, h, -50], [130 * k, h, -150], [0, h + 4, -170 * k],
    [-140 * k, h, -150], [-235 * k, h, -40], [-250, h * 0.8, rz - 12], [-215, 26, rz], [-60, 0, rz], [x1 - 26, 0, rz],
  ];
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let total = 0; const acc = air.map((p, i) => (total += i ? len(p, air[i - 1]) : 0));
  const u = (i) => acc[i] / total;
  return [
    new Leg([[home.x, 0, home.z], [home.x, 0, tz], [home.x + back, 0, tz]], { w: 5, reverse: true, speeds: [[0, 0.6], [0.2, 6.5], [0.8, 6.5], [1, 0.8]] }),
    new Leg([[home.x + back, 0, tz], [x0, 0, tz], [x0, 0, rz], [x0 + 7, 0, rz]], { w: 5, speeds: [[0, 0.8], [0.15, V * 2.2], [0.6, V * 2.2], [0.78, V], [0.9, V], [1, 3]] }),
    new Leg(air, { w: 26, air: true, speeds: [[0, 3], [u(1), F * 0.95], [u(2), F], [u(9), F], [u(11), F * 0.8], [u(12), V * 1.2]] }),
    new Leg([[x1 - 26, 0, rz], [x1, 0, rz], [x1, 0, tz], [home.x, 0, tz], [home.x, 0, home.z]], { w: 6, speeds: [[0, V * 1.2], [0.2, V], [0.35, V * 2.1], [0.68, V * 2], [0.84, V * 0.8], [1, 0.5]] }),
  ];
}
