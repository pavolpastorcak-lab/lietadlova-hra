// Stavby na jazere: kostolík na ostrovčeku, hrad na skale, zrúcanina (W3), vodopád, dedinka (style red/hut)
// oddychujúce hrochy (W4), totem a tulene (W5). Miesto z dát (data/port/water.json → water.marks [{kind, x, z, ry, s, style}]),
// kresba tu.
// Idú do siete `things`, teda nestoja vykreslenie navyše.

import * as THREE from './three.js';
import { hippo, seal } from './creatures.js';

const ROCK = ['#9ea3ab', '#8f949d'], GRASS = '#6fae4c', BUSH = '#3f8a47';

/** Sedlová strecha pozdĺž osi x (y = spodok strechy). */
function roof(g, x, y, z, w, d, rise, color) {
  const slope = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2) + 0.5;
  for (const s of [-1, 1]) g.box(w, 0.4, len, color, { x, y: y + rise / 2, z: z + (s * d) / 4, rx: s * slope });
  g.box(w - 0.4, rise * 0.7, d * 0.5, color, { x, y: y + rise * 0.35, z });
}
/** Okrúhla veža s kužeľovou strechou (y = spodok). */
function turret(g, x, y, z, r, h, wall, top) {
  g.cyl(r, r * 0.92, h, 10, wall, { x, y: y + h / 2, z });
  g.cyl(r * 1.3, 0.05, r * 1.9, 10, top, { x, y: y + h + r * 0.95, z });
  g.box(r * 0.45, r * 0.8, 0.3, '#3d3340', { x, y: y + h * 0.65, z: z + r * 0.94 });
}
const bush = (g, x, y, z, r) => g.ball(r, 0, BUSH, { x, y: y + r * 0.6, z, s: [1, 0.85, 1], jitter: 0.06 });

function islandChurch(g, pal, water) {
  g.cyl(14, 12, 1.6, 14, ROCK[0], { y: 0.5, jitter: 0.05 });
  g.cyl(12.6, 10.5, 1.6, 14, GRASS, { y: 2, jitter: 0.04 });
  for (let i = 0; i < 9; i++) g.box(6.4, 0.5, 1.3, pal.trim, { y: 2.6 - i * 0.28, z: 9.6 + i * 0.85 });   // schody k vode
  g.box(9, 6, 6.4, '#fbf3e2', { x: -2.6, y: 5.8, z: -1 });
  roof(g, -2.6, 8.8, -1, 10, 7.4, 3.6, water.roof);
  for (const k of [-5.2, -2.6, 0]) g.box(1.1, 2.2, 0.2, '#6b5a78', { x: k, y: 5.8, z: 2.25, glow: 0.9 });
  g.box(4.2, 15, 4.2, '#fbf3e2', { x: 4, y: 10.3, z: -1 });
  g.box(4.8, 0.5, 4.8, pal.trim, { x: 4, y: 18, z: -1 });
  g.box(1.4, 2, 0.2, '#6b5a78', { x: 4, y: 15.6, z: 1.15 });
  g.cyl(1.25, 1.25, 0.15, 12, '#3d3340', { x: 4, y: 12.4, z: 1.15, rx: Math.PI / 2 });
  g.cyl(0.95, 0.95, 0.2, 12, '#fff6d6', { x: 4, y: 12.4, z: 1.2, rx: Math.PI / 2 });
  g.cyl(3.4, 0.05, 8, 4, water.roof, { x: 4, y: 22.2, z: -1, ry: Math.PI / 4 });
  g.ball(0.5, 0, pal.coin, { x: 4, y: 26.6, z: -1 });
  for (const [x, z, r] of [[-9, 4, 2.2], [9, 3, 2.6], [8, -7, 2], [-8, -6, 2.4], [0, -9, 2]]) bush(g, x, 2.6, z, r);
}

function cliffCastle(g, pal, water) {
  g.cyl(17, 11, 9, 9, ROCK[1], { y: 4, jitter: 0.12 });
  g.cyl(11.5, 9, 9, 8, ROCK[0], { x: -0.8, y: 12.5, ry: 0.5, jitter: 0.1 });
  g.cyl(9.6, 9.2, 1, 8, GRASS, { x: -0.8, y: 17.4, ry: 0.5 });
  for (const [x, z, r] of [[-13, 7, 3.2], [12, 9, 2.6], [15, -3, 2.4], [-15, -4, 2.2]]) bush(g, x, 2.6, z, r);
  const y = 17.8, wall = '#f2e6cc';
  g.box(12, 6, 7, wall, { x: -0.8, y: y + 3 });
  roof(g, -0.8, y + 6, 0, 12.6, 8, 3, water.roof);
  turret(g, -8, y, 2.5, 2.3, 10, wall, water.roof);
  turret(g, 6.6, y, 1.5, 2.6, 8, wall, water.roof);
  turret(g, 1.5, y, -3, 1.9, 13, wall, water.roof);
  g.box(2.2, 3, 0.3, '#6f4a30', { x: -0.8, y: y + 1.5, z: 3.6 });
  for (const k of [-4.4, 2.8]) g.box(1.2, 1.5, 0.3, '#6b5a78', { x: k, y: y + 3.6, z: 3.55, glow: 0.9 });
}

function ruin(g, pal) {
  g.cyl(18, 13, 2.4, 11, ROCK[1], { y: 0.9, jitter: 0.1 });
  g.cyl(13.5, 11, 1.6, 11, '#5f8f4c', { y: 2.5, jitter: 0.05 });
  const stone = '#a7a49b', dark = '#6a675f', y = 3;
  g.box(6.4, 14, 6.4, stone, { x: -4, y: y + 7, z: -1, jitter: 0.04 });
  for (const [x, z, h] of [[-6.4, -3.4, 3.2], [-1.6, -3.4, 1.4], [-6.4, 1.4, 2], [-1.6, 1.4, 0.8]]) g.box(1.7, h, 1.7, stone, { x, y: y + 14 + h / 2, z });
  for (const [k, h] of [[-5.4, 10], [-2.6, 6]]) g.box(1, 2, 0.3, dark, { x: k, y: y + h, z: 2.25 });
  for (const [x, h, w] of [[1.4, 6.5, 2.6], [4, 3, 2.6], [9.4, 5, 2.4]]) g.box(w, h, 1.6, stone, { x, y: y + h / 2, z: 0, jitter: 0.08 });
  g.box(3.2, 1.4, 1.6, stone, { x: 7, y: y + 5.4, z: 0, rz: -0.18 });   // zvyšok oblúka nad bránou
  g.box(2.6, 3.4, 1.6, stone, { x: -10, y: y + 1.7, z: 2, ry: 0.6 });
  for (const [x, z, r] of [[-11, -5, 2.4], [10, -6, 2.8], [3, 7, 1.6], [-8, 8, 1.8]]) bush(g, x, 2.8, z, r);
}

// Prúd vody po skale: body [výška, z, šírka] zhora dolu, vždy kúsok pred stenou.
const FLOW = [[39, -9, 7], [39, 0.5, 7.5], [27.4, 1.2, 8.5], [27.4, 4.7, 9], [14.4, 5.6, 10], [14.4, 9.3, 10.5], [0.3, 10.4, 12.5]];
function ribbon(g, dx, k, lift, color) {
  for (let i = 1; i < FLOW.length; i++) {
    const [[y0, z0, w0], [y1, z1, w1]] = [FLOW[i - 1], FLOW[i]];
    const a = [dx - (w0 * k) / 2, y0 + lift, z0 + lift], b = [dx + (w0 * k) / 2, y0 + lift, z0 + lift];
    const c = [dx - (w1 * k) / 2, y1 + lift, z1 + lift], d = [dx + (w1 * k) / 2, y1 + lift, z1 + lift];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...d, ...a, ...d, ...b], 3));
    g.add(geo, color, { glow: 0.3 });
  }
}

function falls(g, pal) {
  const rock = pal.rock, hill = pal.hill || pal.grass;
  const cliff = (r0, r1, h, color, x, y, z, sx = 1.5) => g.cyl(r0, r1, h, 8, color, { x, y: y + h / 2, z, ry: Math.PI / 8, s: [sx, 1, 0.8], jitter: 0.1 });
  cliff(13, 11.5, 14, rock[0], 0, 0, 0);   // široká stena v troch stupňoch
  cliff(10.5, 9.5, 13, rock[1] || rock[0], 0, 14, -3);
  cliff(8, 7, 11, rock[0], 0, 27, -5.5);
  cliff(10, 6.5, 21, hill[0], -18, 0, -5, 1.2);   // zelené plecia splývajú so svahom
  cliff(10, 6, 28, hill[1] || hill[0], 17, 0, -7, 1.2);
  cliff(7, 6.5, 1.2, pal.grass[0], 0, 37.6, -5.5);
  ribbon(g, 0, 1, 0, '#f4fbff');
  ribbon(g, 1.4, 0.22, 0.12, '#c9ecf6');
  for (const [x, z, r] of [[-7, 11.5, 2.4], [-3.2, 12.8, 3], [1, 13.6, 3.2], [5, 12.4, 2.8], [8.4, 11.2, 2], [-1, 15.8, 1.6], [3.4, 15.4, 1.5]]) g.ball(r, 1, '#ffffff', { x, y: 0.4, z, s: [1, 0.6, 1], glow: 0.3 });
  for (const [x, y, z, r] of [[-19, 21, -4, 3], [-24, 12, 1, 2.6], [18, 28, -6, 3], [23, 14, 0, 2.8], [-9.5, 27, 2, 2], [10, 14, 7, 2.2], [-6, 38.6, -7, 2.4], [6, 38.6, -8, 2.2], [-14, 1, 8, 2.8], [15, 1, 8, 2.6]]) bush(g, x, y - 0.6, z, r);
}

// červené domčeky s bielymi oknami (fjord), okrúhle chatky so slamenou strechou (Uganda) alebo zrubové domy (Bajkal)
function village(g, pal, water, m) {
  g.cyl(15.5, 13, 2.2, 12, m.style === 'hut' ? '#cdb886' : ROCK[1], { y: 0.4, jitter: 0.07 });
  g.cyl(13.8, 12.5, 1.2, 12, pal.grass[0], { y: 1.9, jitter: 0.04 });
  const y = 2.4;
  for (const [x, z, s, ry] of [[-7.5, -2, 1, 0.25], [1.5, 2.5, 1.15, -0.1], [8.8, -3.5, 0.9, -0.35]]) {
    g.at(x, y, z, ry, () => {
      if (m.style === 'hut') {
        g.cyl(3.1, 2.9, 3.4, 10, '#d9a86a', { y: 1.7 });
        g.cyl(4.3, 0.1, 4, 10, water.roof, { y: 5.2 });
        g.box(1.4, 2.2, 0.3, '#6f4a30', { y: 1.1, z: 3 });
        g.box(0.8, 0.8, 0.3, '#3d3340', { x: 1.8, y: 2.2, z: 2.4, ry: 0.65, glow: 0.9 });
        return;
      }
      const wood = m.style === 'wood', z = wood ? 2.6 : 2.5;
      g.box(6.4, 4.4, 5, wood ? '#b57f45' : '#c8443a', { y: 2.2 });
      if (wood) for (const h of [0.9, 2.1, 3.3]) g.box(6.7, 0.22, 5.2, '#7a5236', { y: h });   // zruby
      roof(g, 0, 4.4, 0, 7.2, 6, wood ? 3.2 : 2.6, water.roof);
      for (const k of [-1.9, 1.9]) {
        g.box(1.5, 1.6, 0.25, '#ffffff', { x: k, y: 2.4, z });
        g.box(0.95, 1.05, 0.3, '#5a6f8a', { x: k, y: 2.4, z: z + 0.02, glow: 0.9 });
        if (wood) g.box(2.1, 0.4, 0.3, '#ffffff', { x: k, y: 3.45, z: z + 0.04 });   // vyrezávaná rímsa nad oknom
      }
      g.box(1.4, 2.4, 0.3, wood ? '#6f4a30' : '#ffffff', { y: 1.2, z: z + 0.02 });
    }, s);
  }
  for (const [x, z, r] of [[-12, 4, 1.7], [11, 5, 2], [4, -9, 2.2], [-3, -10, 1.8]]) bush(g, x, 2, z, r);
}

// dva hrochy, ktoré sa nehýbu: z vody trčí chrbát, uši a oči
function hippos(g) {
  for (const [x, z, ry, s, deep] of [[-4, -1, 0.7, 0.95, 0.9], [6, 4, 2.5, 0.65, 0.6]]) g.at(x, -deep, z, ry, () => hippo(g, 0), s);
}

// dva tulene, ktoré oddychujú na skalách (Bajkal)
function seals(g) {
  for (const [x, z, ry, s] of [[-4, -1, -0.5, 0.9], [7, 3.5, -1.15, 0.68]]) {
    g.ball(6 * s, 0, ROCK[0], { x, y: 0.2, z, s: [1.2, 0.4, 1], jitter: 0.1 });
    g.at(x, 2.7 * s, z, ry, () => seal(g, 0), s * 0.8);
  }
}

// totem na ostrovčeku so smrekmi (Vancouver): veselé tváre nad sebou a navrchu vták s roztiahnutými krídlami
function totem(g, pal) {
  const WOOD = '#b85c34', SEA = '#2f9fa0', SUN = '#f0bf4a', INK = '#3a2a24';
  g.cyl(13, 11, 2.2, 12, ROCK[1], { y: 0.4, jitter: 0.07 });
  g.cyl(11.5, 10.4, 1.2, 12, pal.grass[0], { y: 1.9, jitter: 0.04 });
  const eyes = (y, z, k = 0.95) => {
    for (const s of [-1, 1]) {
      g.ball(0.72, 0, '#ffffff', { x: s * k, y, z });
      g.ball(0.36, 0, INK, { x: s * k, y, z: z + 0.6 });
    }
  };
  [WOOD, SEA, WOOD].forEach((color, i) => {
    const y = 2.4 + i * 5.4;
    g.cyl(2.3, 2.3, 5, 10, color, { y: y + 2.5 });
    g.cyl(2.55, 2.55, 0.45, 10, INK, { y: y + 5.2 });
    eyes(y + 3.5, 2.05);
    g.cyl(0.8, 0.1, 1.5, 6, i === 1 ? WOOD : SUN, { y: y + 2.3, z: 2.8, rx: Math.PI / 2 });
    g.box(2.6, 0.55, 0.6, i === 1 ? '#ffffff' : INK, { y: y + 1, z: 2.1 });
  });
  const top = 18.6;
  for (const s of [-1, 1]) {
    g.box(7, 1.8, 0.9, SUN, { x: s * 4.4, y: top + 0.4, rz: s * 0.24 });
    g.box(5, 1.2, 1, SEA, { x: s * 4.6, y: top - 0.9, rz: s * 0.24 });
    g.box(3, 0.9, 1.1, WOOD, { x: s * 4.2, y: top - 1.9, rz: s * 0.24 });
  }
  g.ball(2.2, 1, WOOD, { y: top + 2 });
  eyes(top + 2.6, 1.75, 0.85);
  g.cyl(0.9, 0.05, 2.4, 6, SUN, { y: top + 1.4, z: 3, rx: Math.PI / 2 });
  for (const [x, z, h] of [[-8, -3, 10], [8.2, -4, 12], [-7, 5.5, 6.5]]) {
    g.cyl(0.45, 0.4, 1.6, 6, '#6f4a30', { x, y: 3, z });
    g.cyl(h * 0.3, 0.05, h, 7, '#2c5e40', { x, y: 3.6 + h / 2, z, jitter: 0.05 });
  }
  for (const [x, z, r] of [[7, 5, 1.8], [-3, -8, 2], [4, 8, 1.4]]) bush(g, x, 2, z, r);
}

// kvádre pre kameru (aby cez stavbu nepreletela): šírka, hĺbka, výška
const KINDS = {
  islandChurch: { draw: islandChurch, w: 26, d: 24, h: 27 },
  cliffCastle: { draw: cliffCastle, w: 32, d: 24, h: 34 },
  ruin: { draw: ruin, w: 30, d: 22, h: 20 },
  falls: { draw: falls, w: 50, d: 24, h: 41 },
  village: { draw: village, w: 30, d: 24, h: 12 },
  hippos: { draw: hippos, w: 24, d: 16, h: 5 },
  totem: { draw: totem, w: 26, d: 22, h: 24 },
  seals: { draw: seals, w: 24, d: 18, h: 8 },
};

const valid = (list) => (Array.isArray(list) ? list : []).filter((m) => m && KINDS[m.kind] && Number.isFinite(m.x) && Number.isFinite(m.z));

export function addMarks(g, list, pal, water) {
  for (const m of valid(list)) g.at(m.x, water.level, m.z, m.ry || 0, () => KINDS[m.kind].draw(g, pal, water, m), m.s ?? 1);
}

export function markBoxes(list) {
  return valid(list).map((m) => {
    const k = KINDS[m.kind], s = m.s ?? 1, w = (k.w * s) / 2, d = (k.d * s) / 2;
    return { id: m.kind, box: { min: { x: m.x - w, z: m.z - d }, max: { x: m.x + w, z: m.z + d, y: k.h * s } } };
  });
}
