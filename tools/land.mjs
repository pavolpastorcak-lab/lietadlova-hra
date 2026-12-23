// Prevod obrysov pevnín pre glóbus (jednorazovo, hra ho nepotrebuje):
//   node tools/land.mjs <ne_50m_land.geojson> [tolerancia v stupňoch] [najmenší ostrov v stupňoch²]
// Zdroj: Natural Earth 1:50m land (voľné dielo), github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_land.geojson
// Výstup: data/globe/land.json = { scale, polys: [[obrys, diera…]] }; kruh = [lon, lat, Δlon, Δlat, …] v stupňoch × scale.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [, , source, tolArg, minArg] = process.argv;
if (!source) { console.error('Použitie: node tools/land.mjs <ne_50m_land.geojson>'); process.exit(1); }
const TOL = Number(tolArg) || 0.1;
const MIN_AREA = Number(minArg) || 0.2;
const SCALE = 100;

// Plocha v stupňoch² opravená o zbiehanie poludníkov.
function area(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]) * Math.cos(((r[i][1] + r[j][1]) * Math.PI) / 360);
  }
  return Math.abs(a / 2);
}

// Douglas–Peucker.
function thin(pts) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const k = Math.cos(((pts[a][1] + pts[b][1]) * Math.PI) / 360);
    const ax = pts[a][0] * k, ay = pts[a][1];
    const dx = pts[b][0] * k - ax, dy = pts[b][1] - ay, len = dx * dx + dy * dy;
    let max = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] * k - ax, py = pts[i][1] - ay;
      const t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d > max) { max = d; idx = i; }
    }
    if (max > TOL) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Uzavretý kruh sa rozdelí v bode najďalej od začiatku, aby mal Douglas–Peucker dva konce.
function ring(r) {
  const p = r.slice(0, -1);
  let far = 0, max = 0;
  p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > max) { max = d; far = i; } });
  return [...thin(p.slice(0, far + 1)), ...thin([...p.slice(far), p[0]]).slice(1, -1)];
}

function pack(r) {
  const out = [];
  let px = 0, py = 0;
  for (const [lon, lat] of r) {
    const x = Math.round(lon * SCALE), y = Math.round(lat * SCALE);
    if (out.length && x === px && y === py) continue;
    out.push(x - px, y - py);
    px = x; py = y;
  }
  return out;
}

const geo = JSON.parse(readFileSync(source, 'utf8'));
const polys = [];
for (const f of geo.features) {
  const g = f.geometry;
  for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) polys.push(p);
}
const out = polys.filter((p) => area(p[0]) >= MIN_AREA)
  .map((p) => p.filter((r, i) => i === 0 || area(r) >= MIN_AREA).map((r) => pack(ring(r))))
  .filter((p) => p[0].length >= 6);
const dir = new URL('../data/globe/', import.meta.url);
mkdirSync(dir, { recursive: true });
const json = `{"scale":${SCALE},"polys":[\n${out.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`;
writeFileSync(new URL('land.json', dir), json);
console.log(`${fileURLToPath(new URL('land.json', dir))}: ${out.length} pevnín, ${(json.length / 1024).toFixed(0)} kB`);
