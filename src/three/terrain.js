// Krajina: rovina pod letiskom, kopce okolo, hory v diaľke, jazerá, more a políčka. Parametre miesta (S) sú
// z data/port/places.json → shape; bez nich je to presne letisko v Bratislave.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { noise, smooth, pick, rand, clamp, lerp } from './util.js';

let L;
let S = {};
const BED = -3;   // dno jazera: len kreslená sieť, heightAt tam vracia 0

/** Nastaví sa pred každou stavbou: heightAt používa terén, stromy, domy, kamera aj dráha letu. */
export function setTerrain(layout, shape) { L = layout; S = shape || {}; }

/** Jazerá miesta (prázdne pole = žiadne). */
export const lakes = () => S.lakes || [L.lake];

/** Ako hlboko v mori je bod: > 0 za pobrežím (metre), -Infinity tam, kde more nie je. */
export function seaDepth(x, z) {
  if (!S.sea) return -Infinity;
  const a = S.sea.angle * Math.PI / 180;
  return x * Math.cos(a) + z * Math.sin(a) + (noise(x * 0.03 + 5, z * 0.03 + 9) - 0.5) * 24 - S.sea.dist;
}

/** Je bod na jazere (S.shore {x, z, rx, rz, low} = elipsa brehu)? Tam heightAt vracia 0 a zem sa kreslí pod hladinou. */
export const inShore = (x, z) => !!S.shore && shoreAt(x, z) < 1;
const shoreAt = (x, z) => Math.hypot((x - S.shore.x) / S.shore.rx, (z - S.shore.z) / S.shore.rz);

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
    h = up * (5 + 30 * noise(x * 0.014 + 7, z * 0.014 + 3) + 7 * noise(x * 0.05, z * 0.05)) * (S.hills ?? 1);
    h += smooth(230, 390, r) * (18 + 78 * noise(x * 0.012 + 40, z * 0.012) ** 1.4) * (S.mountains ?? 1);
    if (S.dunes) h += up * S.dunes * Math.abs(Math.sin(x * 0.06 + z * 0.025 + 5 * noise(x * 0.01, z * 0.01)));
    for (const p of S.peaks || []) { // štíty: kužele s nerovným povrchom
      const k = 1 - Math.hypot(x - p.x, z - p.z) / p.r;
      if (k > 0) h = Math.max(h, up * Math.min(p.h * k ** 1.2 * (0.84 + 0.32 * noise(x * 0.055, z * 0.055)), p.cap ?? Infinity)); // cap = zrezaný vrchol (sopka)
    }
    // Príletový koridor: v osi dráhy ostáva údolie, aby lietadlo nešlo cez kopec.
    const side = Math.abs(z - L.runway.z);
    h *= 1 - 0.85 * smooth2(70, 25, side) * (1 - smooth(260, 380, Math.abs(x)));
  }
  for (const f2 of [S.flat, S.mark, S.strip && pad(S.strip), ...(S.marks || [])]) { // rovina pod mrakodrapmi, dominantou a druhou dráhou
    if (f2) h *= smooth(0, 30, Math.hypot(Math.max(f2.x0 - x, x - f2.x1, 0), Math.max(f2.z0 - z, z - f2.z1, 0)));
  }
  for (const k of lakes()) {
    const ld = Math.hypot(x - k.x, (z - k.z) * 1.3) + noise(x * 0.08, z * 0.08) * 8;
    h = h * smooth(k.r * 0.9, k.r * 2.1, ld) - 4 * smooth2(k.r + 5, k.r - 8, ld);
  }
  const sea = seaDepth(x, z);
  if (sea > -90) h = lerp(h * (1 - smooth(-90, -12, sea) * 0.85), -4, smooth(-6, 7, sea));
  if (S.shore) {   // vodné miesto: jazero je rovné ako mólo, kopce sa dvíhajú až za brehom, na strane kamery ostávajú nízke
    const s = S.shore, out = (shoreAt(x, z) - 1) * Math.sqrt(s.rx * s.rz);
    h = out <= 0 ? 0 : Math.max(0, h) * smooth(0, 70, out) * lerp(1, s.low ?? 1, smooth(-20, 100, z - s.z));
    if (s.wall && out > 0) h = Math.max(h, wallAt(s, x, z, out));
  }
  return h;
}
// Strmé steny fjordu (shore.wall = výška, rise = na koľkých metroch): len na vzdialenej strane jazera, nikdy pri osi dráhy.
const wallAt = (s, x, z, out) => s.wall * smooth(0, s.rise ?? 50, out) * smooth(0, 60, s.z - z)
  * smooth(70, 110, Math.abs(z - L.runway.z)) * (0.8 + 0.4 * noise(x * 0.03, z * 0.03));
const pad = (s) => ({ x0: s.x0 - 16, x1: s.x1 + 16, z0: s.z - 20, z1: s.z + 20 });
function smooth2(a, b, x) { return a < b ? smooth(a, b, x) : 1 - smooth(b, a, x); }

export function makeTerrain(layout, pal, shape) {
  setTerrain(layout, shape);
  const { radius: R, cell } = L.terrain;
  const g = new Geo();
  const n = Math.ceil(R / cell);
  const pts = new Map();
  const at = (i, j) => {
    const key = `${i},${j}`;
    if (!pts.has(key)) {
      const x = (i + (rand() - 0.5) * 0.55) * cell;
      const z = (j + (rand() - 0.5) * 0.55) * cell;
      pts.set(key, new THREE.Vector3(x, inShore(x, z) ? BED : heightAt(x, z) - 0.02, z));
    }
    return pts.get(key);
  };
  const pos = [];
  const cols = [];
  const tri = (a, b, c) => {
    if (a.y === BED && b.y === BED && c.y === BED) return;   // dno jazera pod hladinou netreba kresliť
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
  for (const k of lakes()) {
    g.disc(k.x, k.z, k.r * 1.35, -0.75, pal.waterLight, 26, { s: [1, 0.8, 1] });
    g.disc(k.x, k.z, k.r * 0.86, -0.68, pal.water, 22, { s: [1, 0.78, 1] });
  }
  for (const p of S.peaks || []) if (p.crater) crater(g, p, pal);
  if (S.sea) sea(g, S.sea, pal);
  return g;
}

/** More: rovná hladina od pobrežia až za okraj krajiny, pri brehu svetlejší pás. */
function sea(g, s, pal) {
  const a = s.angle * Math.PI / 180;
  g.at(Math.cos(a) * s.dist, 0, Math.sin(a) * s.dist, -a, () => {
    g.rect(-14, -640, 8, 640, -0.72, pal.waterLight);
    g.rect(8, -640, 520, 640, -0.72, pal.water);
  });
  for (const [x, z, r, h = 0.9] of s.floes || []) { // kryhy a ľadové hory: [x, z, polomer, výška]
    g.disc(x, z, r * 1.25, -0.62, pal.waterLight, 7);
    g.cyl(r, r * (h > 2 ? 0.2 : 0.84), h, 6, pal.ice, { x, y: -0.7 + h / 2, z, ry: x + z });
  }
}

/** Kráter na zrezanom vrchole: nízky tmavý val (aj zdola vidno, že je to sopka) a tmavé dno. Pokojný, nič z neho nejde. */
function crater(g, p, pal) {
  const y = heightAt(p.x, p.z), r = p.crater;
  g.cyl(r * 1.7, r, 4.2, 11, pal.crater, { x: p.x, y: y + 0.1, z: p.z });   // nízky: kamera letiska sa smie priblížiť na 4 m nad kopec
  g.disc(p.x, p.z, r * 0.75, y + 2.35, pal.craterIn, 11);
}

function colorFor(x, y, z, pal, low) {
  if (low < -0.5 && y < 1.2) return pal.sand;
  const r = Math.hypot(x, z);
  if (y > (S.snowLine ?? 62)) return pal.snow;
  if (y > (S.rockLine ?? 40) + 8 * noise(x * 0.05, z * 0.05)) return pick(pal.rock);
  const f = L.terrain.flat;
  const inside = x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1;
  if (S.fields !== false && !inside && y < 24 && r > 150 && r < 330) {
    const p = noise(x * 0.022 + 90, z * 0.022 + 20);
    if (p > 0.72) return pal.field[Math.floor(clamp(noise(x * 0.01, z * 0.01) * 3, 0, 2))];
  }
  return y > 9 ? pick(pal.hill) : pick(pal.grass);
}


