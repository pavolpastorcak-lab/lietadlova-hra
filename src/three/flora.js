// Stromy: smrek, listnáč, palma, cyprus, akácia. Rastú v hájikoch mimo letiska, pri ceste k terminálu je aleja.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { heightAt, lakes, inShore } from './terrain.js';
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

/** Vejár siedmich listov, každý z dvoch trojuholníkov z oboch strán. */
function fronds(s) {
  const pos = []; const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; const c = Math.cos(a) * s; const d = Math.sin(a) * s;
    const at = (u, y, v) => [u * c - v * d, y * s, u * d + v * c];
    const o = [0, 0, 0]; const l = at(1.7, 0.7, 0.75); const t = at(3.4, -0.8, 0); const r = at(1.7, 0.7, -0.75);
    for (const [p, q, w] of [[o, l, t], [o, t, r], [o, t, l], [o, r, t]]) pos.push(...p, ...q, ...w);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

export function palm(g, x, z, s, pal) {
  const y = heightAt(x, z) - 0.1; const h = 4.6 * s; const lean = 0.8 * s; const c = pick(pal.palm);
  g.at(x, y, z, rand() * 6, () => {
    g.cyl(0.34 * s, 0.2 * s, h, 5, pal.trunk, { x: lean / 2, y: h / 2, rz: -Math.atan2(lean, h) });
    g.add(fronds(s), c, { x: lean, y: h });
    g.ball(0.45 * s, 0, pal.wood, { x: lean, y: h - 0.2 * s });
  });
}

function cypress(g, x, z, s, pal) {
  const y = heightAt(x, z) - 0.1; const c = pick(pal.cypress); const ry = rand() * 6;
  g.cyl(0.25 * s, 0.2 * s, 0.8 * s, 5, pal.trunk, { x, y: y + 0.4 * s, z });
  g.cyl(0.6 * s, 1.05 * s, 1.5 * s, 7, c, { x, y: y + 1.45 * s, z, ry });
  g.cyl(1.05 * s, 0, 4.6 * s, 7, c, { x, y: y + 4.5 * s, z, ry });
}

/** Akácia (savana): krátky kmeň, dve vetvy do V a široká plochá koruna. */
function acacia(g, x, z, s, pal) {
  const y = heightAt(x, z) - 0.1; const c = pick(pal.acacia); const ry = rand() * 6;
  g.at(x, y, z, ry, () => {
    g.cyl(0.38 * s, 0.24 * s, 2.4 * s, 5, pal.trunk, { y: 1.2 * s });
    for (const k of [-1, 1]) g.cyl(0.22 * s, 0.14 * s, 2.3 * s, 4, pal.trunk, { x: 0.65 * k * s, y: 3.15 * s, rz: -0.6 * k });
    g.cyl(3.3 * s, 2.3 * s, 0.75 * s, 9, c, { y: 4.45 * s, jitter: 0.05 });
    g.cyl(2.3 * s, 0.7 * s, 0.55 * s, 9, c, { y: 5.1 * s, jitter: 0.05 });
  });
}

const KINDS = { pine, round, palm, cypress, acacia };

/** Druh podľa pomerov {pine: 0.8, round: 0.2}. */
function mixed(mix) {
  const all = Object.entries(mix);
  let r = rand() * all.reduce((sum, [, v]) => sum + v, 0);
  for (const [name, v] of all) if ((r -= v) < 0) return KINDS[name];
  return KINDS[all[0][0]];
}

/** Je miesto voľné pre strom? Rezerva okolo dráhy, budov, ciest, jazier a mrakodrapov. */
function freeFor(L, flat) {
  const m = 5;
  const boxes = [
    [L.runway.x0 - 70, L.runway.z - 20, L.runway.x1 + 60, L.runway.z + 22],
    [L.taxiway.x0 - 12, L.taxiway.z - 10, L.taxiway.x1 + 12, L.runway.z],
    [L.apron.x0 - 12, L.apron.z0 - 20, L.apron.x1 + 8, L.apron.z1],
    ...L.lots.map((l) => [l.x0 - 2, l.z0 - 2, l.x1 + 4, l.z1 + 2]),
    ...L.roads.map((r) => [r.x0, r.z0, r.x1, r.z1]),
    ...[flat].flat().filter(Boolean).map((r) => [r.x0, r.z0, r.x1, r.z1]),   // jeden obdĺžnik alebo viac
  ];
  const water = lakes();
  return (x, z) => !boxes.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m)
    && water.every((k) => Math.hypot(x - k.x, (z - k.z) * 1.2) > k.r * 1.55);
}

/**
 * extra = druhá sieť pre každý druhý strom v hájikoch (úsporný režim ju skryje; poradie náhody sa nemení).
 * cfg = trees z places.json ({count, mix, alley}); bez neho smreky a listnáče ako v Bratislave.
 * strip = druhá dráha: stromy v jej páse sa nakreslia do zahodenej siete, takže ostatné ostanú, kde boli.
 */
export function addTrees(g, L, pal, houses, extra = g, cfg = null, flat = null, strip = null) {
  const free = freeFor(L, flat);
  const bin = strip && new Geo();
  const cleared = (x, z) => strip && x > strip.x0 - 8 && x < strip.x1 + 8 && Math.abs(z - strip.z) < strip.width / 2 + 6;
  const ok = (x, z) => free(x, z) && !houses.some((h) => Math.hypot(h.x - x, h.z - z) < 7);
  const count = cfg?.count ?? 250;
  let n = 0;
  for (let k = 0; k < 4000 && n < count; k++) {
    const r = 45 + 215 * Math.sqrt(rand()); const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    if (noise(x * 0.028 + 11, z * 0.028 + 5) < 0.52 || !ok(x, z)) continue; // rastú v hájikoch
    const y = heightAt(x, z);
    if (y > (cfg?.treeLine ?? 38) || y < -0.3 || inShore(x, z)) continue;   // treeLine: v savane nerastú stromy na hore; ani v jazere
    const s = range(0.9, 1.6) * (r > 150 ? 1.35 : 1);
    const to = cleared(x, z) ? bin : n % 2 ? extra : g;
    const tree = cfg?.mix ? mixed(cfg.mix) : (noise(x * 0.02, z * 0.02 + 50) > 0.5 ? pine : round);
    tree(to, x, z, s, pal);
    n++;
  }
  // Aleja pri ceste k terminálu (na vode žiadna: alley false)
  if (cfg?.alley === false) return;
  const alley = KINDS[cfg?.alley] || round;
  for (let x = -30; x <= 14; x += 6.5) alley(g, x, -39.9 - 9.2, 0.62, pal);
  for (let z = -32; z < 8; z += 7) alley(g, -40 + 6, z, 0.62, pal);
}
