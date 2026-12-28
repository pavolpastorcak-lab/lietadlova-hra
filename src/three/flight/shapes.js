// Tvary prekážok a hviezdy: farba aj tieňovanie sú zapečené vo vrcholoch, takže v noci ani v snehu nezosivejú. Obrys je
// obrátený zväčšený obal v tej istej sieti (bez vykreslenia navyše). Veľkosti v px z data/port/flight.json → actors.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { smooth, clamp } from '../util.js';
import { U } from './math.js';

const LIGHT = new THREE.Vector3(-0.3, 0.8, 0.55).normalize();
const key = (p, i) => `${Math.round(p[i] * 50)},${Math.round(p[i + 1] * 50)},${Math.round(p[i + 2] * 50)}`;
const rgb = (hex) => new THREE.Color(hex);

/** Hladké normály podľa spoločných bodov (obrys sa potom na hranách neroztrhne). */
function soft(pos, normal) {
  const sum = new Map(), out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const k = key(pos, i), s = sum.get(k) || sum.set(k, [0, 0, 0]).get(k);
    for (let j = 0; j < 3; j++) s[j] += normal[i + j];
  }
  for (let i = 0; i < pos.length; i += 3) {
    const s = sum.get(key(pos, i)), l = Math.hypot(...s) || 1;
    for (let j = 0; j < 3; j++) out[i + j] = s[j] / l;
  }
  return out;
}

/**
 * Hotová sieť: position, tone (farba), alt (farba druhého druhu, búrka), flap (podiel mávania).
 * parts = { pos, normal, flap?, tone(i) → Color, alt(i)? → Color, keep(p0,p1,p2)? }, line a line2 = farby obrysu.
 */
function finish({ pos, normal, flap, tone, alt = tone, keep = () => true, keepLine = keep }, width, line, line2 = line) {
  const P = [], T = [], A = [], F = [], L = rgb(line), L2 = rgb(line2), out = soft(pos, normal);
  const push = (p, t, a, f) => { P.push(...p); T.push(t.r, t.g, t.b); A.push(a.r, a.g, a.b); F.push(f); };
  const at = (i, k) => [0, 1, 2].map((j) => pos[i * 3 + j] + out[i * 3 + j] * k);
  for (let i = 0; i < pos.length / 3; i += 3) {
    const tri = [i, i + 1, i + 2];
    if (keep(...tri.map((j) => at(j, 0)))) for (const j of tri) push(at(j, 0), tone(j), alt(j), flap ? flap[j] : 0);
    const hull = tri.map((j) => at(j, width));
    if (keepLine(...hull)) for (const j of [0, 2, 1]) push(hull[j], L, L2, flap ? flap[i + j] : 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  for (const [name, data, size] of [['tone', T, 3], ['alt', A, 3], ['flap', F, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.computeBoundingBox();
  return g;
}

// Gule mraku { x, y, z, r, detail } v pomere, výsledok sa roztiahne presne na veľkosť z dát.
const PUFFS = [[0, 0.6, 0, 4.7, 2], [-5, -0.9, 0.3, 3.6, 2], [5.1, -0.7, 0.1, 3.8, 2], [-8.3, -2.2, 0, 2.5, 1], [8.7, -2.1, 0.2, 2.6, 1], [2.6, 2, -0.8, 3.7, 1]];
const FLOOR = -3.7;

export function cloudShape(c) {
  const pos = [], normal = [];
  for (const [x, y, z, r, detail] of PUFFS) {
    const g = new THREE.IcosahedronGeometry(r, detail), P = g.attributes.position.array;
    for (let i = 0; i < P.length; i += 3) {
      pos.push(P[i] + x, P[i + 1] + y, P[i + 2] + z);
      normal.push(P[i] / r, P[i + 1] / r, P[i + 2] / r);
    }
    g.dispose();
  }
  const inside = (grow) => (...tri) => !PUFFS.some(([x, y, z, r]) => tri.every((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < r + grow - 0.05));
  const colors = (top, bottom) => {
    const a = rgb(bottom), b = rgb(top);
    return (i) => a.clone().lerp(b, smooth(-0.55, 0.35, normal[i * 3 + 1] * 0.6 + pos[i * 3 + 1] * 0.09));
  };
  const g = finish({ pos, normal, tone: colors(c.top, c.bottom), alt: colors(c.stormTop, c.stormBottom), keep: inside(0), keepLine: inside(c.outline) }, c.outline, c.line, c.stormLine);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < FLOOR) P.setY(i, FLOOR + (P.getY(i) - FLOOR) * 0.25);   // plochejší spodok
  return fit(g, c);
}

/** Roztiahne a vystredí sieť presne na veľkosť w × h × depth v px. */
function fit(g, { w, h, depth }) {
  g.computeBoundingBox();
  const s = g.boundingBox.getSize(new THREE.Vector3()), m = g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-m.x, -m.y, -m.z).scale((w * U) / s.x, (h * U) / s.y, (depth * U) / s.z);
  g.computeBoundingBox();
  return g;
}

const shaded = (color, n, i, low = 0.66) => color.clone().multiplyScalar(low + (1 - low) * clamp(0.35 + 0.75 * (n[i * 3] * LIGHT.x + n[i * 3 + 1] * LIGHT.y + n[i * 3 + 2] * LIGHT.z), 0, 1));

/** Vták letí na −x, krídla po stranách (os z) mávajú v shaderi podľa flap. */
export function birdShape(c) {
  const g = new Geo();
  const oval = (r, sx, sy, sz, color, o) => g.add(new THREE.SphereGeometry(r, 10, 7), color, { s: [sx, sy, sz], smooth: true, ...o });
  oval(1, 3.3, 1.65, 1.5, c.body, {});
  oval(1, 2.5, 1.2, 1.2, c.belly, { x: -0.35, y: -0.62 });
  oval(1, 1.35, 1.3, 1.2, c.body, { x: -3.1, y: 1.05 });
  g.add(new THREE.ConeGeometry(0.5, 1.5, 6), c.beak, { x: -4.9, y: 0.95, rz: Math.PI / 2 });
  for (const s of [-1, 1]) oval(0.3, 1, 1, 0.6, c.line, { x: -3.75, y: 1.45, z: s * 0.98 });
  g.box(2.6, 0.35, 1.5, c.wing, { x: 3.7, y: 0.35, rz: 0.18 });
  for (const s of [-1, 1]) {
    const rows = [[0.7, -1.7, 1.7], [3.4, -1.5, 1.6], [6.2, -0.4, 1.7], [7.6, 0.7, 1.75]].map(([z, x0, x1]) => [[x0, 0.55], [x1, 0.42], [x1, 0.2], [x0, 0.15]].map(([x, y]) => new THREE.Vector3(x, y + 0.35, z * s)));
    g.loft(rows, (i) => (i > 1 ? c.tip : c.wing), { capEnd: true, flip: s > 0, glow: 1 });
  }
  const b = g.build(), pos = b.attributes.position.array, normal = b.attributes.normal.array, col = b.attributes.color, one = new THREE.Color();
  return finish({ pos, normal, flap: b.attributes.glow.array, tone: (i) => shaded(one.fromBufferAttribute(col, i), normal, i) }, c.outline, c.line).translate(-0.6, 0, 0);   // stred obrazu nad stredom dotykovej plochy
}

/** Zlatá hviezda s plôškami, čelom k hráčovi (+z). */
export function starShape(c) {
  const pos = [], R = (c.h * U) / 2, r = R * 0.52, t = (c.depth * U) / 2;
  const at = (i) => { const a = (i / 10) * Math.PI * 2, q = i % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q, 0]; };
  for (let i = 0; i < 10; i++) {
    const a = at(i), b = at((i + 1) % 10);
    pos.push(0, 0, t, ...b, ...a, 0, 0, -t, ...a, ...b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const normal = g.attributes.normal.array, face = rgb(c.face), sideColor = rgb(c.side);
  const tone = (i) => sideColor.clone().lerp(face, clamp(0.6 + 1.3 * (normal[i * 3] * LIGHT.x + normal[i * 3 + 1] * LIGHT.y), 0, 1));
  return finish({ pos: new Float32Array(pos), normal, tone }, c.outline, c.line);
}
