// Krajina: rovina pod letiskom, kopce okolo, hory v diaľke, jazero a políčka.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { noise, smooth, pick, rand, clamp } from './util.js';

let L;

/** Výška terénu v bode. Používa ju aj kamera (aby nešla pod zem) a stromy. */
export function heightAt(x, z) {
  const f = L.terrain.flat;
  const dx = Math.max(f.x0 - x, x - f.x1, 0);
  const dz = Math.max(f.z0 - z, z - f.z1, 0);
  const d = Math.hypot(dx, dz);
  const r = Math.hypot(x, z);
  let h = 0;
  if (d > 0) {
    const up = smooth(0, 90, d);
    h = up * (5 + 30 * noise(x * 0.014 + 7, z * 0.014 + 3) + 7 * noise(x * 0.05, z * 0.05));
    h += smooth(230, 390, r) * (18 + 78 * noise(x * 0.012 + 40, z * 0.012) ** 1.4);
    // Príletový koridor: v osi dráhy ostáva údolie, aby lietadlo nešlo cez kopec.
    const side = Math.abs(z - L.runway.z);
    h *= 1 - 0.85 * smooth2(70, 25, side) * (1 - smooth(260, 380, Math.abs(x)));
  }
  const k = L.lake;
  const ld = Math.hypot(x - k.x, (z - k.z) * 1.3) + noise(x * 0.08, z * 0.08) * 8;
  h = h * smooth(k.r * 0.9, k.r * 2.1, ld) - 4 * smooth2(k.r + 5, k.r - 8, ld);
  return h;
}
function smooth2(a, b, x) { return a < b ? smooth(a, b, x) : 1 - smooth(b, a, x); }

export function makeTerrain(layout, pal) {
  L = layout;
  const { radius: R, cell } = L.terrain;
  const g = new Geo();
  const n = Math.ceil(R / cell);
  const pts = new Map();
  const at = (i, j) => {
    const key = `${i},${j}`;
    if (!pts.has(key)) {
      const x = (i + (rand() - 0.5) * 0.55) * cell;
      const z = (j + (rand() - 0.5) * 0.55) * cell;
      pts.set(key, new THREE.Vector3(x, heightAt(x, z) - 0.02, z));
    }
    return pts.get(key);
  };
  const pos = [];
  const cols = [];
  const tri = (a, b, c) => {
    const x = (a.x + b.x + c.x) / 3; const y = (a.y + b.y + c.y) / 3; const z = (a.z + b.z + c.z) / 3;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    cols.push(colorFor(x, y, z, pal, Math.min(a.y, b.y, c.y)));
  };
  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      if (Math.hypot(i + 0.5, j + 0.5) > n) continue;
      const a = at(i, j); const b = at(i, j + 1); const c = at(i + 1, j); const d = at(i + 1, j + 1);
      if ((i + j) & 1) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); }
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.add(geom, (k) => cols[k], { jitter: 0.045 });
  // Hladina jazera so svetlejším okrajom
  g.disc(L.lake.x, L.lake.z, L.lake.r * 1.35, -0.75, pal.waterLight, 26, { s: [1, 0.8, 1] });
  g.disc(L.lake.x, L.lake.z, L.lake.r * 0.86, -0.68, pal.water, 22, { s: [1, 0.78, 1] });
  return g;
}

function colorFor(x, y, z, pal, low) {
  if (low < -0.5 && y < 1.2) return pal.sand;
  const r = Math.hypot(x, z);
  if (y > 62) return pal.snow;
  if (y > 40 + 8 * noise(x * 0.05, z * 0.05)) return pick(pal.rock);
  const f = L.terrain.flat;
  const inside = x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1;
  if (!inside && y < 24 && r > 150 && r < 330) {
    const p = noise(x * 0.022 + 90, z * 0.022 + 20);
    if (p > 0.72) return pal.field[Math.floor(clamp(noise(x * 0.01, z * 0.01) * 3, 0, 2))];
  }
  return y > 9 ? pick(pal.hill) : pick(pal.grass);
}


