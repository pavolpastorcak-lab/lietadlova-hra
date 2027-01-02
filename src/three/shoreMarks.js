// Stavby na jazere (W3): kostolík na ostrovčeku, hrad na skale, zrúcanina na výbežku. Miesto z dát
// (data/port/water.json → water.marks [{kind, x, z, ry, s}]), kresba tu; W4 a W5 pridajú len ďalšie druhy.
// Idú do siete `things`, teda nestoja vykreslenie navyše.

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

// kvádre pre kameru (aby cez stavbu nepreletela): šírka, hĺbka, výška
const KINDS = {
  islandChurch: { draw: islandChurch, w: 26, d: 24, h: 27 },
  cliffCastle: { draw: cliffCastle, w: 32, d: 24, h: 34 },
  ruin: { draw: ruin, w: 30, d: 22, h: 20 },
};

const valid = (list) => (Array.isArray(list) ? list : []).filter((m) => m && KINDS[m.kind] && Number.isFinite(m.x) && Number.isFinite(m.z));

export function addMarks(g, list, pal, water) {
  for (const m of valid(list)) g.at(m.x, water.level, m.z, m.ry || 0, () => KINDS[m.kind].draw(g, pal, water), m.s ?? 1);
}

export function markBoxes(list) {
  return valid(list).map((m) => {
    const k = KINDS[m.kind], s = m.s ?? 1, w = (k.w * s) / 2, d = (k.d * s) / 2;
    return { id: m.kind, box: { min: { x: m.x - w, z: m.z - d }, max: { x: m.x + w, z: m.z + d, y: k.h * s } } };
  });
}
