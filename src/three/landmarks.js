// Dominanty veľkých cudzích letísk (K4): jedna výrazná stavba za mestom, v sieti vecí (žiadne vykreslenie navyše).
// data/port/places.json → cities.<id>.landmark = { kind, x, z }. Neznáme alebo pokazené dáta = bez dominanty.
import * as THREE from './three.js';
import { heightAt } from './terrain.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sq = (r, y, cx = 0, cz = 0) => [V(cx - r, y, cz + r), V(cx + r, y, cz + r), V(cx + r, y, cz - r), V(cx - r, y, cz - r)];

/** Plochý trojuholník; rohy proti smeru ručičiek zvonka. both = vidno z oboch strán (tenké priečky). */
function tri(g, pts, color, o = {}, both = false) {
  const list = both ? [...pts, ...pts.slice().reverse()] : pts;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((v) => [v.x, v.y, v.z]), 3));
  return g.add(geo, color, o);
}
const quad = (g, a, b, c, d, color, o, both) => {
  tri(g, [a, b, c], color, o, both);
  return tri(g, [a, c, d], color, o, both);
};

// Londýn: hodinová veža so svietiacimi ciferníkmi na štyroch stranách.
function clock(g) {
  const stone = '#d9b877', band = '#f0dcab', ink = '#26303f', roof = '#3d5a4a';
  g.box(12, 4.5, 12, '#c4a262', { y: 0.75 });
  g.box(7, 26, 7, stone, { y: 16 });
  for (let y = 8; y < 28; y += 5) g.box(7.5, 0.6, 7.5, band, { y });
  g.box(9, 8, 9, stone, { y: 33 });
  g.box(9.8, 1, 9.8, band, { y: 37.5 });
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * Math.PI / 2, () => {
    g.add(new THREE.CircleGeometry(3.7, 12), ink, { y: 33, z: 4.55 });
    g.add(new THREE.CircleGeometry(3.2, 12), '#fffaf0', { y: 33, z: 4.62, glow: 0.9 });
    quad(g, V(-0.22, 32.8, 4.7), V(0.22, 32.8, 4.7), V(0.22, 35.6, 4.7), V(-0.22, 35.6, 4.7), ink);
    quad(g, V(0, 32.75, 4.72), V(1.9, 32.75, 4.72), V(1.9, 33.25, 4.72), V(0, 33.25, 4.72), ink);
    for (const x of [-1.3, 1.3]) quad(g, V(x - 0.45, 9, 3.56), V(x + 0.45, 9, 3.56), V(x + 0.45, 26, 3.56), V(x - 0.45, 26, 3.56), '#8a6d3f', { glow: 0.35 });
  });
  g.loft([sq(4.7, 38), sq(1.1, 46)], roof, { capEnd: true });
  g.cyl(0.8, 0.05, 4, 6, '#ffd23f', { y: 48, glow: 0.6 });
}

// Paríž: železná priehradová veža s tromi plošinami a oblúkmi pri zemi.
function lattice(g) {
  const iron = '#8a6445', light = '#b98f66';
  const lv = [[10, -1, 3], [5.9, 11, 2.1], [3.4, 20, 1.4], [1.5, 31, 1], [0.8, 39, 0.7]];   // [polomer nôh, výška, hrúbka]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < lv.length - 1; i++) {
    const [r0, y0, t0] = lv[i], [r1, y1, t1] = lv[i + 1];
    g.loft([sq(t0 / 2, y0, sx * r0, sz * r0), sq(t1 / 2, y1, sx * r1, sz * r1)], iron, { capEnd: i === lv.length - 2 });
  }
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * Math.PI / 2, () => {
    for (let i = 1; i < lv.length - 1; i++) {   // krížové priečky medzi nohami
      const [r0, y0] = lv[i], [r1, y1] = lv[i + 1];
      for (const s of [-1, 1]) quad(g, V(-s * r0, y0, r0), V(-s * r0, y0 + 0.5, r0), V(s * r1, y1, r1), V(s * r1, y1 - 0.5, r1), iron, {}, true);
    }
    const r = 9, at = (i) => V(Math.cos(i / 6 * Math.PI) * 8.2, 1 + Math.sin(i / 6 * Math.PI) * 6.5, r - Math.sin(i / 6 * Math.PI) * 2.4);
    for (let i = 0; i < 6; i++) quad(g, at(i), at(i + 1), at(i + 1).add(V(0, 1, 0)), at(i).add(V(0, 1, 0)), light, {}, true);
  });
  for (const [r, y] of [[7.2, 11], [4.5, 20], [2.2, 31]]) g.box(r * 2 + 1.4, 1.2, r * 2 + 1.4, light, { y, glow: 0.35 });
  g.cyl(0.6, 0.2, 7, 6, iron, { y: 42.5 });
  g.ball(0.8, 0, '#ffe066', { y: 46.4, glow: 2 });
}

/** w, d, h = kváder pre kameru a test letovej dráhy; flat = pol strany rovného terénu pod stavbou. */
export const LANDMARKS = {
  clock: { w: 12, d: 12, h: 50, flat: 20, draw: clock },
  lattice: { w: 23, d: 23, h: 48, flat: 24, draw: lattice },
};

const valid = (at) => (at && LANDMARKS[at.kind] && Number.isFinite(at.x) && Number.isFinite(at.z) ? LANDMARKS[at.kind] : null);

/** Kváder dominanty { x, z, w, d, h } alebo null. */
export function landmarkBox(at) {
  const m = valid(at);
  return m ? { x: at.x, z: at.z, w: m.w, d: m.d, h: m.h } : null;
}

/** Obdĺžnik rovného terénu pod dominantou (places.spec ho dá do shape.flat, tam nerastú ani stromy) alebo null. */
export function landmarkFlat(at) {
  const m = valid(at);
  return m ? { x0: at.x - m.flat, x1: at.x + m.flat, z0: at.z - m.flat, z1: at.z + m.flat } : null;
}

/** Pridá dominantu do siete g na terén v jej bode. */
export function addLandmark(g, at) {
  const m = valid(at);
  if (m) g.at(at.x, heightAt(at.x, at.z), at.z, 0, () => m.draw(g));
}
