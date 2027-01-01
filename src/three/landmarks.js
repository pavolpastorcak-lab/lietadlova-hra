// Dominanty veľkých cudzích letísk (K4): jedna výrazná stavba za mestom, v sieti vecí (žiadne vykreslenie navyše).
// data/port/places.json → cities.<id>.landmark = { kind, x, z }. Neznáme alebo pokazené dáta = bez dominanty.
import * as THREE from './three.js';
import { heightAt } from './terrain.js';
import { cupola, pointed } from './roofs.js';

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

// Amsterdam: veterný mlyn a farebné pásy tulipánov.
function mill(g) {
  const wood = '#7a5236', dark = '#3d4249', white = '#fffaf0', hub = 19.5;
  g.cyl(6.2, 3.4, 20, 8, '#b5503a', { y: 9 });
  g.cyl(6.4, 6.4, 0.6, 8, white, { y: 6 });
  g.box(2.6, 3.6, 0.6, '#f6f1e4', { y: 1.8, z: 5.8 });
  g.cyl(3.9, 0.3, 4.6, 8, dark, { y: 21.3 });
  g.cyl(0.9, 0.9, 1.4, 8, dark, { y: hub, z: 4.8, rx: Math.PI / 2 });
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    g.box(15, 0.5, 0.35, wood, { x: c * 7.5, y: hub + s * 7.5, z: 5.6, rz: a });
    g.box(11, 2.8, 0.2, white, { x: c * 9 - s * 1.5, y: hub + s * 9 + c * 1.5, z: 5.7, rz: a, glow: 0.35 });
  }
  ['#e8453c', '#ffc928', '#ff7fb0', '#ff8a3d', '#a463e8'].forEach((color, i) => {
    for (const s of [-1, 1]) g.box(14, 1.6, 2, color, { x: s * 15, y: 0.1, z: 8 - i * 3.4 });
  });
}

// Istanbul: veľká kupola a dve štíhle veže.
function mosque(g) {
  const stone = '#e6cfa8', lead = '#7d97a8', gold = '#ffd23f';
  g.box(20, 10, 14, stone, { y: 4 });
  g.cyl(7.6, 7.6, 3, 16, stone, { y: 10.5 });
  const ring = (r, a) => Array.from({ length: 14 }, (_, i) => {
    const t = (i / 14) * Math.PI * 2;
    return V(Math.cos(t) * r * Math.cos(a), 12 + Math.sin(a) * r * 0.85, -Math.sin(t) * r * Math.cos(a));
  });
  g.loft([ring(7.4, 0), ring(7.4, 0.5), ring(7.4, 1), ring(7.4, 1.45)], lead, { capEnd: true });
  g.cyl(0.5, 0.05, 2.6, 6, gold, { y: 19.5, glow: 0.5 });
  for (const x of [-7.5, 7.5]) g.ball(3, 1, lead, { x, y: 9, z: 4 });
  for (const x of [-13.5, 13.5]) {
    g.cyl(1.4, 1.1, 31, 8, stone, { x, y: 14.5, z: 2 });
    for (const y of [18, 25]) g.cyl(1.5, 2, 1.1, 8, '#fffaf0', { x, y, z: 2, glow: 0.4 });
    g.cyl(1.3, 0.05, 7, 8, lead, { x, y: 33.5, z: 2 });
  }
}

// Dubaj: budova v tvare plachty so stožiarom a plošinou.
function sail(g) {
  const n = 8, H = 46;
  const wide = (i) => 14 * Math.sin((i / n) * Math.PI * 0.62 + 0.55) * (1 - (i / n) ** 4);
  const ring = (i) => {
    const y = (H * i) / n, w = Math.max(0.3, wide(i));
    return [V(-3, y, 2), V(-3 + w * 0.5, y, 3.2), V(-3 + w, y, 1), V(-3 + w * 0.5, y, -1), V(-3, y, -2)];
  };
  g.loft(Array.from({ length: n + 1 }, (_, i) => ring(i)), (i) => (i % 2 ? '#bcd8ee' : '#f4f7fc'), { capEnd: true, flip: true, glow: 0.35 });
  g.cyl(0.9, 0.6, H + 8, 6, '#9fb4c8', { x: -3.4, y: (H + 8) / 2 });
  g.cyl(3, 3, 0.8, 10, '#ffc928', { x: 1, y: H * 0.82, z: 2 });
  g.box(20, 2.6, 10, '#d9c9a8', { x: 2, y: 0.3 });
}

// New York: Socha slobody. Zámerne väčšia hlava, koruna, fakľa a tabuľka, nech ju spozná aj z diaľky; natočená
// k domovskému pohľadu a jemne podsvietená, aby ju bolo vidno aj v noci.
function liberty(g) {
  const stone = '#dcc9a2', light = '#efe0bd', skin = '#6fc9ae', shade = '#52ab93', lit = { glow: 0.22 };
  const star = (y, k) => Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2, r = (i % 2 ? 6.8 : 9.8) * k;
    return V(Math.cos(a) * r, y, -Math.sin(a) * r);
  });
  g.loft([star(-0.5, 1), star(3, 0.96)], '#c3ae86', { capEnd: true });
  g.box(10, 2.6, 10, stone, { y: 4.2 });
  g.loft([sq(3.9, 5.5), sq(3, 16.5)], light, { ...lit });
  g.box(7.6, 1.2, 7.6, stone, { y: 17 });
  g.at(0, 0, 0, 0.5, () => {
    const ring = (y, r, dz = 0) => Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return V(Math.cos(a) * r, y, dz - Math.sin(a) * r * 0.8);
    });
    g.loft([ring(17.5, 3.5), ring(23, 2.5), ring(29, 2.1), ring(32, 2.7), ring(33.4, 0.9)],
      (i, j) => (j % 2 ? shade : skin), { capEnd: true, ...lit });
    g.box(0.8, 10, 0.5, shade, { x: 0.2, y: 27, z: 2.05, rz: -0.6, ...lit });   // šerpa cez telo
    g.ball(1.9, 1, skin, { y: 35, z: 0.2, ...lit });
    g.cyl(2.15, 2.15, 0.8, 10, light, { y: 36.2, glow: 0.5 });
    for (let k = -3; k <= 3; k++) {   // sedem hrotov do vejára
      const a = k * 0.42, x = Math.sin(a), y = Math.cos(a);
      g.cyl(0.5, 0.02, 4.4, 4, light, { x: x * 4.1, y: 35.6 + y * 4.1, z: 0.3, rz: -a, glow: 0.6 });
    }
    // Pravá ruka s fakľou vysoko nad hlavou.
    g.cyl(1.05, 0.7, 10.4, 6, skin, { x: -3.5, y: 36, z: 0.3, rz: 0.24, ...lit });
    g.cyl(0.45, 0.6, 3, 6, shade, { x: -4.8, y: 42, z: 0.3, ...lit });
    g.cyl(0.7, 1.9, 1.1, 8, '#ffc928', { x: -4.8, y: 44, z: 0.3, glow: 0.7 });
    g.ball(1.7, 1, '#ff9a1f', { x: -4.8, y: 46.4, z: 0.3, s: [1, 1.5, 1], glow: 2 });
    g.ball(0.9, 0, '#ffe066', { x: -4.8, y: 47.6, z: 1.2, s: [1, 1.6, 1], glow: 2 });
    // Ľavá ruka drží tabuľku pred telom.
    g.cyl(0.9, 0.7, 5, 6, skin, { x: 2.7, y: 29.4, z: 0.8, rz: 0.5, rx: 0.4, ...lit });
    g.box(3.6, 5.2, 0.8, light, { x: 3.7, y: 27.8, z: 2.3, rz: -0.22, ry: 0.15, glow: 0.4 });
    for (const dy of [-1.1, 0.1, 1.3]) g.box(2.3, 0.35, 0.2, shade, { x: 3.7 + dy * 0.22, y: 27.8 + dy, z: 2.8, rz: -0.22, ry: 0.15 });
  });
}

// Dillí: brána Červenej pevnosti z červeného pieskovca. Veľký lomený oblúk, dve osemhranné veže s altánkami,
// nad bránou rad siedmich bielych kupoliek a cimburie po stranách. V noci jemne podsvietená.
function redfort(g) {
  const red = '#c4503a', deep = '#9c3a2c', cream = '#f6e2bd', white = '#fff6e4', dark = '#4a2420', lit = { glow: 0.3 }, trim = { glow: 0.6 };
  g.box(35, 1.6, 11.4, deep, { y: 0.6 });
  for (const s of [-1, 1]) {   // bočné múry
    g.box(8, 13, 7, red, { x: s * 13.4, y: 7.9, ...lit });
    g.box(8.3, 0.8, 7.3, cream, { x: s * 13.4, y: 14.6, ...trim });
    for (let k = 0; k < 4; k++) g.box(1.3, 1.6, 1, red, { x: s * (10.4 + k * 2), y: 15.8, z: 3, ...lit });
    for (const x of [13.2, 15.8]) {
      pointed(g, s * x, 4, 1, 4.4, 3.52, cream, lit);
      pointed(g, s * x, 4, 0.65, 3.9, 3.54, dark, { glow: 0.5 });
    }
  }
  // Stredná brána s oblúkom a dverami.
  g.box(13, 22, 8, red, { y: 12.4, ...lit });
  g.box(13.6, 1.1, 8.6, cream, { y: 23.9, ...trim });
  pointed(g, 0, 1.4, 5, 18, 4.02, cream, { glow: 0.8 });
  pointed(g, 0, 1.4, 3.9, 16.4, 4.04, deep, lit);
  pointed(g, 0, 1.4, 2.4, 8, 4.06, dark, { glow: 0.9 });
  for (let k = -3; k <= 3; k++) {   // rad kupoliek nad bránou
    g.box(1.1, 1.6, 1.1, cream, { x: k * 1.85, y: 25.2, z: 3.2, ...trim });
    cupola(g, k * 1.85, 26, 3.2, 0.95, 1.8, 6, white, { glow: 0.9 });
  }
  for (const s of [-1, 1]) {   // veže s altánkami
    const at = { x: s * 8.6, z: 2.2 };
    g.cyl(3.4, 3, 28, 8, red, { ...at, y: 15, ...lit });
    for (const y of [12, 21]) g.cyl(3.6, 3.6, 0.7, 8, cream, { ...at, y, ...trim });
    g.cyl(3.2, 4.1, 1, 8, cream, { ...at, y: 29.3, ...trim });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.box(0.55, 3.8, 0.55, cream, { x: at.x + Math.cos(a) * 2.5, y: 31.7, z: at.z + Math.sin(a) * 2.5, ...trim });
    }
    g.cyl(4, 2.7, 0.9, 8, deep, { ...at, y: 34, ...lit });
    cupola(g, at.x, 34.4, at.z, 3, 4.2, 8, white, { glow: 0.9 });
    g.cyl(0.35, 0.02, 2, 4, '#ffd23f', { ...at, y: 39.4, glow: 0.8 });
  }
}

/** w, d, h = kváder pre kameru a test letovej dráhy; flat = pol strany rovného terénu pod stavbou. */
export const LANDMARKS = {
  clock: { w: 12, d: 12, h: 50, flat: 20, draw: clock },
  lattice: { w: 23, d: 23, h: 48, flat: 24, draw: lattice },
  mill: { w: 44, d: 18, h: 32, flat: 24, draw: mill },
  mosque: { w: 31, d: 16, h: 38, flat: 22, draw: mosque },
  sail: { w: 24, d: 12, h: 54, flat: 14, draw: sail },
  liberty: { w: 20, d: 20, h: 52, flat: 20, draw: liberty },
  redfort: { w: 36, d: 13, h: 41, flat: 22, draw: redfort },
};

const valid = (at) => (at && LANDMARKS[at.kind] && Number.isFinite(at.x) && Number.isFinite(at.z) ? LANDMARKS[at.kind] : null);

/** Kváder dominanty { x, z, w, d, h } alebo null. */
export function landmarkBox(at) {
  const m = valid(at);
  return m ? { x: at.x, z: at.z, w: m.w, d: m.d, h: m.h } : null;
}

/** Obdĺžnik rovného terénu pod dominantou (scenery.js ho dá do shape.mark, tam nerastú ani stromy) alebo null. */
export function landmarkFlat(at) {
  const m = valid(at);
  return m ? { x0: at.x - m.flat, x1: at.x + m.flat, z0: at.z - m.flat, z1: at.z + m.flat } : null;
}

/** Pridá dominantu do siete g na terén v jej bode. */
export function addLandmark(g, at) {
  const m = valid(at);
  if (m) g.at(at.x, heightAt(at.x, at.z), at.z, 0, () => m.draw(g));
}
