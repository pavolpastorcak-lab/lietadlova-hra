// Stavby v pozadí: domček so sedlovou strechou, dom s plochou strechou, jurta a mrakodrapy.
import * as THREE from './three.js';
import { heightAt } from './terrain.js';
import { rand, pick, range } from './util.js';

function openings(g, w, d, h, pal) {
  for (const s of [-1, 1]) {
    g.box(1.3, 2, 0.2, pal.wood, { y: 1, z: s * d / 2 });
    for (const k of [-1, 1]) {
      g.box(1.35, 1.25, 0.2, pal.glass, { x: k * w * 0.3, y: 1.9, z: s * d / 2, glow: rand() < 0.75 ? 0.9 : 0 });
      if (h > 4.4) g.box(1.2, 1.1, 0.2, pal.glass, { x: k * w * 0.3, y: 4, z: s * d / 2, glow: rand() < 0.6 ? 0.9 : 0 });
    }
    g.box(0.2, 1.2, 1.4, pal.glass, { x: s * w / 2, y: 2.1, glow: rand() < 0.6 ? 0.9 : 0 });
  }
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
    openings(g, w, d, h, pal);
  });
}

function flat(g, x, z, ry, pal) {
  const w = range(6, 8.5); const d = range(5, 6.5); const h = range(3.4, 6); const y = heightAt(x, z) - 0.2;
  const wall = pick(pal.houseWall);
  g.at(x, y, z, ry, () => {
    g.box(w, h, d, wall, { y: h / 2 });
    g.box(w + 0.4, 0.5, d + 0.4, pal.wallShade, { y: h + 0.15 });
    if (rand() < 0.35) g.ball(1.9, 1, wall, { y: h + 0.3, s: [1, 0.85, 1] });
    openings(g, w, d, h, pal);
  });
}

function yurt(g, x, z, ry, pal) {
  const r = range(3.4, 4.1); const y = heightAt(x, z) - 0.2;
  g.at(x, y, z, ry, () => {
    g.cyl(r, r, 2.6, 12, pal.yurt, { y: 1.3 });
    g.cyl(r + 0.05, r + 0.05, 0.45, 12, pal.accentRed, { y: 2.15 });
    g.cyl(r + 0.25, 0.8, 2.1, 12, pal.yurt, { y: 3.6 });
    g.cyl(0.95, 0.75, 0.45, 8, pal.accent, { y: 4.8 });
    g.box(1.6, 2, 0.3, pal.accent, { y: 1, z: r - 0.05 });
    g.box(1.2, 1.7, 0.34, pal.wood, { y: 0.85, z: r });
  });
}

const HOMES = { house, flat, yurt };

export function addTown(g, L, pal, style = 'house') {
  const T = L.town; const out = []; const build = HOMES[style] || house;
  for (let k = 0; k < 900 && out.length < T.houses; k++) {
    const x = range(T.x0, T.x1); const z = range(T.z0, T.z1);
    if (out.some((h) => Math.hypot(h.x - x, h.z - z) < 13)) continue;
    build(g, x, z, pick([0, 0, Math.PI / 2, 0.25, -0.3]), pal);
    out.push({ x, z });
  }
  return out;
}

// New York: veža z troch zužujúcich sa poschodí s pásmi okien, na každej tretej drevená nádrž na vodu.
// Prostredná (hlavná) je najvyššia a má anténu.
function steppedTower(g, pal, { i, w, h, main }) {
  const parts = [[1, 0, 0.6], [0.76, 0.6, 0.85], [0.52, 0.85, 1]], color = pal.tower[i % pal.tower.length];
  for (const [k, from, to] of parts) g.box(w * k, h * (to - from), w * k * 0.85, color, { y: h * (from + to) / 2 });
  for (let f = 3; f < h - 2; f += 5) {
    const [k] = parts.find(([, , to]) => f < h * to);
    g.box(w * k + 0.25, 1.9, w * k * 0.85 + 0.25, pal.glass, { y: f, glow: rand() < 0.7 ? 0.8 : 0 });
  }
  g.box(w * 0.3, 1.6, w * 0.26, pal.trim, { y: h + 0.8 });
  if (main) g.cyl(1.1, 0, 12, 6, pal.trim, { y: h + 7.4, glow: 0.4 });
  else if (i % 3 === 1) {
    g.cyl(1.5, 1.5, 2.2, 8, '#9a6a45', { x: w * 0.22, y: h * 0.85 + 1.9 });
    g.cyl(1.7, 0.1, 1.3, 8, '#6f4a31', { x: w * 0.22, y: h * 0.85 + 3.65 });
  }
}

/** Rad mrakodrapov za mestečkom. T = towers z places.json: {x0, x1, z, n, h: [od, do], spire, style: 'steps'}. */
export function addTowers(g, pal, T) {
  const step = (T.x1 - T.x0) / T.n;
  for (let i = 0; i < T.n; i++) {
    const x = T.x0 + step * (i + 0.5) + range(-0.12, 0.12) * step;
    const z = T.z - (i % 2) * 9 + range(-1.5, 1.5);
    const h = range(T.h[0], T.h[1]); const w = range(6.5, Math.min(9.5, step * 0.85)); const d = w * 0.85;
    g.at(x, heightAt(x, z) - 0.5, z, 0, () => {
      if (T.style === 'steps') {
        const main = T.spire && i === T.n >> 1;
        steppedTower(g, pal, { i, w, h: main ? T.h[1] : h * 0.94, main });
        return;
      }
      g.box(w, h, d, pal.tower[i % pal.tower.length], { y: h / 2 });
      for (let f = 3; f < h - 2; f += 4.6) g.box(w + 0.25, 1.8, d + 0.25, pal.glass, { y: f, glow: rand() < 0.7 ? 0.8 : 0 });
      g.box(w * 0.6, 1.6, d * 0.6, pal.trim, { y: h + 0.8 });
      if (T.spire && i === T.n >> 1) g.cyl(1.1, 0, 14, 6, pal.trim, { y: h + 8.4 });
    });
  }
}
