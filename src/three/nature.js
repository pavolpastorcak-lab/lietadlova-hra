// Stromy, domčeky v pozadí, lampy, vetromer a pozemná technika na stojisku.
import * as THREE from './three.js';
import { heightAt } from './terrain.js';
import { rand, pick, range, noise } from './util.js';

function pine(g, x, z, s, pal) {
  const y = heightAt(x, z) - 0.1; const c = pick(pal.leaf); const ry = rand() * 6;
  g.cyl(0.3 * s, 0.22 * s, 1.2 * s, 5, pal.trunk, { x, y: y + 0.6 * s, z });
  g.cyl(1.7 * s, 0.55 * s, 2.2 * s, 7, c, { x, y: y + 2.1 * s, z, ry });
  g.cyl(1.25 * s, 0, 2.4 * s, 7, c, { x, y: y + 4.1 * s, z, ry: ry + 0.4, jitter: 0.03 });
}

function round(g, x, z, s, pal) {
  const y = heightAt(x, z) - 0.1; const c = rand() < 0.07 ? pick(pal.blossom) : pick(pal.leafRound);
  g.cyl(0.32 * s, 0.24 * s, 1.7 * s, 5, pal.trunk, { x, y: y + 0.85 * s, z });
  g.ball(1.6 * s, 1, c, { x, y: y + 2.9 * s, z, ry: rand() * 6, s: [1, 0.95, 1], jitter: 0.06 });
  if (rand() < 0.5) g.ball(0.95 * s, 0, c, { x: x + 1.1 * s, y: y + 2.3 * s, z: z + 0.4 * s, ry: rand() * 6, jitter: 0.06 });
}

/** Je miesto voľné pre strom? Rezerva okolo dráhy, budov, ciest, jazera a stavebných miest. */
function freeFor(L) {
  const m = 5;
  const boxes = [
    [L.runway.x0 - 70, L.runway.z - 20, L.runway.x1 + 60, L.runway.z + 22],
    [L.taxiway.x0 - 12, L.taxiway.z - 10, L.taxiway.x1 + 12, L.runway.z],
    [L.apron.x0 - 12, L.apron.z0 - 20, L.apron.x1 + 8, L.apron.z1],
    ...L.lots.map((l) => [l.x0 - 2, l.z0 - 2, l.x1 + 4, l.z1 + 2]),
    ...L.roads.map((r) => [r.x0, r.z0, r.x1, r.z1]),
  ];
  return (x, z) => !boxes.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m)
    && Math.hypot(x - L.lake.x, (z - L.lake.z) * 1.2) > L.lake.r * 1.55;
}

/** extra = druhá sieť pre každý druhý strom v hájikoch (poradie náhody sa nemení). */
export function addTrees(g, L, pal, houses, extra = g) {
  const free = freeFor(L);
  const ok = (x, z) => free(x, z) && !houses.some((h) => Math.hypot(h.x - x, h.z - z) < 7);
  let n = 0;
  for (let k = 0; k < 4000 && n < 250; k++) {
    const r = 45 + 215 * Math.sqrt(rand()); const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    if (noise(x * 0.028 + 11, z * 0.028 + 5) < 0.52 || !ok(x, z)) continue; // rastú v hájikoch
    const y = heightAt(x, z);
    if (y > 38 || y < -0.3) continue;
    const s = range(0.9, 1.6) * (r > 150 ? 1.35 : 1);
    const to = n % 2 ? extra : g;
    if (noise(x * 0.02, z * 0.02 + 50) > 0.5) pine(to, x, z, s, pal); else round(to, x, z, s, pal);
    n++;
  }
  // Aleja pri ceste k terminálu
  for (let x = -30; x <= 14; x += 6.5) round(g, x, -39.9 - 9.2, 0.62, pal);
  for (let z = -32; z < 8; z += 7) round(g, -40 + 6, z, 0.62, pal);
}

function house(g, x, z, ry, pal) {
  const w = range(6, 8.5); const d = range(5, 6.5); const h = range(3, 5.4); const y = heightAt(x, z) - 0.2;
  const wall = pick(pal.houseWall); const roof = pick(pal.houseRoof);
  g.at(x, y, z, ry, () => {
    g.box(w, h, d, wall, { y: h / 2 });
    const e = 0.55; const t = 2.5;
    const tri = (px) => [new THREE.Vector3(px, h - 0.1, d / 2 + e), new THREE.Vector3(px, h + t, 0), new THREE.Vector3(px, h - 0.1, -d / 2 - e)];
    g.loft([tri(-w / 2 - e), tri(w / 2 + e)], roof, { flip: true, capStart: true, capEnd: true });
    g.box(0.9, 1.9, 0.9, pal.wallShade, { x: w * 0.25, y: h + 1.7, z: -0.9 });
    for (const s of [-1, 1]) {
      g.box(1.3, 2, 0.2, pal.wood, { y: 1, z: s * d / 2 });
      for (const k of [-1, 1]) {
        g.box(1.35, 1.25, 0.2, pal.glass, { x: k * w * 0.3, y: 1.9, z: s * d / 2, glow: rand() < 0.75 ? 0.9 : 0 });
        if (h > 4.4) g.box(1.2, 1.1, 0.2, pal.glass, { x: k * w * 0.3, y: 4, z: s * d / 2, glow: rand() < 0.6 ? 0.9 : 0 });
      }
      g.box(0.2, 1.2, 1.4, pal.glass, { x: s * w / 2, y: 2.1, glow: rand() < 0.6 ? 0.9 : 0 });
    }
  });
}

export function addTown(g, L, pal) {
  const T = L.town; const out = [];
  for (let k = 0; k < 900 && out.length < T.houses; k++) {
    const x = range(T.x0, T.x1); const z = range(T.z0, T.z1);
    if (out.some((h) => Math.hypot(h.x - x, h.z - z) < 13)) continue;
    house(g, x, z, pick([0, 0, Math.PI / 2, 0.25, -0.3]), pal);
    out.push({ x, z });
  }
  return out;
}

/** Lampy: stĺpy do siete, svetlo a svetelný kruh na zemi do zoznamov. */
export function addLamps(g, L, pal, lights, pools) {
  const lamp = (x, z, h, ry, r = 9) => {
    g.at(x, 0, z, ry, () => {
      g.cyl(0.16, 0.1, h, 6, pal.metalDark, { y: h / 2 });
      g.box(0.2, 0.18, 1.7, pal.metalDark, { y: h, z: 0.7 });
      g.box(0.5, 0.2, 1, pal.lamp, { y: h - 0.12, z: 1.2, glow: 2 });
    });
    const dx = Math.sin(ry) * 1.2; const dz = Math.cos(ry) * 1.2;
    lights.push({ x: x + dx, y: h - 0.3, z: z + dz, color: pal.lightWarm, size: 4.5 });
    pools.push({ x: x + dx * 3, z: z + dz * 3, r });
  };
  const a = L.apron;
  for (const x of [a.x0 + 8, 13, 38]) lamp(x, a.z0 + 1.5, 9, 0, 13);
  const l = L.lots[0];
  for (const x of [l.x0 + 6, l.x1 - 6]) { lamp(x, l.z0 - 1.4, 6.5, 0, 9); lamp(x, l.z1 + 1.4, 6.5, Math.PI, 9); }
  for (let x = -120; x <= 120; x += 30) lamp(x, L.roads[0].z0 - 1.3, 6.5, 0, 9);
}

/** Vetromer, cisterna, vozíky na kufre, schody, kužele: nech stojisko žije. */
export function addProps(g, L, pal) {
  const wx = -40; const wz = L.runway.z - 14;
  g.cyl(0.12, 0.09, 5, 6, pal.trim, { x: wx, y: 2.5, z: wz });
  for (let i = 0; i < 5; i++) g.cyl(0.62 - i * 0.09, 0.53 - i * 0.09, 0.85, 8, i & 1 ? pal.trim : pal.accentRed, { x: wx + 0.5 + i * 0.84, y: 4.8 - i * i * 0.03, z: wz, rz: -Math.PI / 2 - 0.03 * i });
  const wheels = (w, pts) => pts.forEach(([x, z]) => g.cyl(0.5, 0.5, 0.35, 10, pal.dark, { x, y: 0.5, z, rz: Math.PI / 2 }));
  g.at(26, 0.1, -14, 0.5, () => { // cisterna
    g.slab(2.4, 0.5, 7.4, 0.1, pal.metalDark, { y: 0.55 });
    g.slab(2.4, 2, 2, 0.3, pal.paintYellow, { y: 0.9, z: 2.7 });
    g.box(2.1, 0.8, 0.1, pal.glassDark, { y: 2.2, z: 3.68 });
    g.cyl(1.15, 1.15, 4.8, 12, pal.trim, { y: 2.1, z: -1.1, rx: Math.PI / 2 });
    g.cyl(1.18, 1.18, 0.5, 12, pal.accentRed, { y: 2.1, z: -1.1, rx: Math.PI / 2 });
    wheels(2, [[-1.1, 2.4], [1.1, 2.4], [-1.1, -1], [1.1, -1], [-1.1, -2.6], [1.1, -2.6]]);
  });
  g.at(-26, 0.1, -11, 0.25, () => { // ťahač s vozíkmi na kufre
    g.slab(1.7, 1, 2.6, 0.2, pal.accent, { y: 0.4 });
    g.box(1.5, 0.9, 0.2, pal.glassDark, { y: 1.7, z: 0.1 });
    wheels(1, [[-0.85, 0.8], [0.85, 0.8], [-0.85, -0.8], [0.85, -0.8]]);
    for (let i = 0; i < 2; i++) {
      const z = -3.6 - i * 3.4;
      g.box(1.9, 0.25, 2.7, pal.metal, { y: 0.75, z });
      g.box(0.12, 0.12, 1.1, pal.metalDark, { y: 0.7, z: z + 1.8 });
      const c = pal.bags;
      for (let k = 0; k < 6; k++) g.slab(0.8, 0.62, 0.72, 0.1, c[(k + i * 2) % 6], { x: k % 2 ? 0.45 : -0.45, y: 0.88 + (k > 3 ? 0.62 : 0), z: z - 0.85 + (k % 4 >> 1) * 0.9 + (k > 3 ? 0.4 : 0) });
      wheels(1, [[-0.85, z + 0.8], [0.85, z + 0.8], [-0.85, z - 0.8], [0.85, z - 0.8]]);
    }
  });
  for (const [x, z] of [[L.stand.x - 15, 8], [L.stand.x + 15, 8], [L.stand.x + 15, -4], [L.stand.x - 15, -1]]) {
    g.cyl(0.42, 0.06, 1.1, 8, pal.accent, { x, y: 0.75, z });
    g.box(0.9, 0.12, 0.9, pal.accent, { x, y: 0.18, z });
  }
}
