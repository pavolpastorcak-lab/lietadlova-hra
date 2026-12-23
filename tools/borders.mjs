// Prevod hraníc štátov pre glóbus (jednorazovo, hra ho nepotrebuje). Spúšťa sa po tools/land.mjs:
//   node tools/borders.mjs <ne_50m_admin_0_boundary_lines_land.geojson> [tolerancia v stupňoch]
// Zdroj: Natural Earth 1:50m boundary lines land (voľné dielo), github.com/nvkelso/natural-earth-vector
// Berie len bežné medzištátne hranice; sporné, neurčité a kontrolné línie vynechá (Krym preto ostáva bez čiary).
// Čiary sa orežú na zjednodušené pobrežie z data/globe/land.json, aby netrčali do vody.
// Výstup: data/globe/borders.json = { scale, lines: [[lon, lat, Δlon, Δlat, …]] } ako pevniny.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { thin } from './thin.mjs';
import { decode } from '../src/three/globe/math.js';

const KEEP = 'International boundary (verify)';
const STEP = 0.05;       // po koľkých stupňoch sa zisťuje, či je čiara nad pevninou
const SHORTEST = 0.15;   // kratšie útržky po orezaní sa zahodia

const [, , source, tolArg] = process.argv;
if (!source) { console.error('Použitie: node tools/borders.mjs <ne_50m_admin_0_boundary_lines_land.geojson>'); process.exit(1); }
const TOL = Number(tolArg) || 0.1;
const out = new URL('../data/globe/', import.meta.url);
const land = JSON.parse(readFileSync(new URL('land.json', out), 'utf8'));

// Obrysy s obdĺžnikom okolo, aby sa netestoval každý bod proti celému svetu.
const polys = decode(land).map((rings) => ({
  rings,
  x0: Math.min(...rings[0].map((p) => p[0])), x1: Math.max(...rings[0].map((p) => p[0])),
  y0: Math.min(...rings[0].map((p) => p[1])), y1: Math.max(...rings[0].map((p) => p[1])),
}));

// Lúč doprava: párny počet pretnutí všetkých kruhov = voda (diera sa ruší sama).
function onLand([x, y]) {
  return polys.some((p) => {
    if (x < p.x0 || x > p.x1 || y < p.y0 || y > p.y1) return false;
    let inside = false;
    for (const ring of p.rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i], [bx, by] = ring[j];
        if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      }
    }
    return inside;
  });
}

const span = (a, b) => Math.hypot((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]);
const length = (line) => line.reduce((s, p, i) => (i ? s + span(line[i - 1], p) : 0), 0);

// Časti čiary, ktoré vedú po pevnine.
function clip(line) {
  const parts = [];
  let run = onLand(line[0]) ? [line[0]] : null;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(span(a, b) / STEP));
    let last = a;
    for (let k = 1; k <= n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      const on = onLand(p);
      if (on && !run) run = [p];
      if (!on && run) { run.push(last); parts.push(run); run = null; }
      last = p;
    }
    if (run) run.push(b);
  }
  if (run) parts.push(run);
  return parts.filter((r) => r.length > 1 && length(r) >= SHORTEST);
}

function pack(line) {
  const flat = [];
  let px = 0, py = 0;
  for (const [lon, lat] of line) {
    const x = Math.round(lon * land.scale), y = Math.round(lat * land.scale);
    if (flat.length && x === px && y === py) continue;
    flat.push(x - px, y - py);
    px = x; py = y;
  }
  return flat;
}

const geo = JSON.parse(readFileSync(source, 'utf8'));
const dropped = {};
const lines = [];
for (const f of geo.features) {
  const kind = f.properties.FEATURECLA;
  if (kind !== KEEP) { dropped[kind] = (dropped[kind] || 0) + 1; continue; }
  const g = f.geometry;
  for (const line of g.type === 'LineString' ? [g.coordinates] : g.coordinates) {
    for (const part of clip(thin(line, TOL))) lines.push(pack(part));
  }
}
const json = `{"scale":${land.scale},"lines":[\n${lines.filter((l) => l.length >= 4).map((l) => JSON.stringify(l)).join(',\n')}\n]}\n`;
writeFileSync(new URL('borders.json', out), json);
const points = lines.reduce((s, l) => s + l.length / 2, 0);
console.log(`${fileURLToPath(new URL('borders.json', out))}: ${lines.length} čiar, ${points} bodov, ${(json.length / 1024).toFixed(0)} kB`);
console.log('vynechané:', Object.entries(dropped).map(([k, n]) => `${n}× ${k}`).join(', '));
