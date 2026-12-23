// Pevniny glóbusu: obrysy sa narežú na bunky po pár stupňoch a zložia z plôšok (ako terén letiska).
// Farba každej plôšky podľa oblastí v data/globe/view.json: tráva, les, púšť, hory, ľad.
import * as THREE from '../three.js';
import { decode, unit } from './math.js';

const noise = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Orezanie kruhu na obdĺžnik (Sutherland–Hodgman). */
function clip(ring, x0, y0, x1, y1) {
  let out = ring;
  for (const [axis, edge, side] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const inp = out;
    out = [];
    for (let i = 0; i < inp.length; i++) {
      const p = inp[i], q = inp[(i + 1) % inp.length];
      const pin = (p[axis] - edge) * side >= 0, qin = (q[axis] - edge) * side >= 0;
      if (pin) out.push(p);
      if (pin !== qin) {
        const t = (edge - p[axis]) / (q[axis] - p[axis]);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
    if (!out.length) break;
  }
  return out;
}

function flatArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  return Math.abs(a / 2);
}

// Trojuholníky jedného kusu pevniny v jednej bunke, ako trojice [lon, lat].
function piece(rings, cell, x, y, out) {
  const [outer, ...holes] = rings;
  const whole = cell * cell;
  const area = flatArea(outer) - holes.reduce((s, h) => s + flatArea(h), 0);
  if (area < 1e-4) return;
  if (!holes.length && area > whole - 1e-4) {   // celá bunka: stred sa pohne, aby plôšky neboli mriežka
    const mid = [x + cell * (0.3 + 0.4 * noise(x, y)), y + cell * (0.3 + 0.4 * noise(y, x))];
    const c = [[x, y], [x + cell, y], [x + cell, y + cell], [x, y + cell]];
    for (let i = 0; i < 4; i++) out.push([mid, c[i], c[(i + 1) % 4]]);
    return;
  }
  const v = rings.map((r) => r.map((p) => new THREE.Vector2(p[0], p[1])));
  const all = rings.flat();
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) out.push([all[a], all[b], all[c]]);
}

function triangles(polys, cell) {
  const out = [];
  for (const poly of polys) {
    const xs = poly[0].map((p) => p[0]), ys = poly[0].map((p) => p[1]);
    const x1 = Math.max(...xs), y1 = Math.max(...ys);
    for (let x = Math.floor(Math.min(...xs) / cell) * cell; x < x1; x += cell) {
      for (let y = Math.floor(Math.min(...ys) / cell) * cell; y < y1; y += cell) {
        const outer = clip(poly[0], x, y, x + cell, y + cell);
        if (outer.length < 3) continue;
        const holes = poly.slice(1).map((h) => clip(h, x, y, x + cell, y + cell)).filter((h) => h.length >= 3);
        piece([outer, ...holes], cell, x, y, out);
      }
    }
  }
  return out;
}

function kind(cfg, lon, lat) {
  const rough = (noise(lon, lat) - 0.5) * 2;
  if (lat > cfg.ice.north + rough * cfg.ice.ragged || lat < cfg.ice.south + rough * cfg.ice.ragged) return 'ice';
  for (const [x, y, rx, ry, name] of cfg.areas) {
    if (((lon - x) / rx) ** 2 + ((lat - y) / ry) ** 2 < 1 + rough * 0.3) return name;
  }
  return 'land';
}

/** land = data/globe/land.json, cfg = data/globe/view.json. Guľa má polomer 1, pevnina je o mesh.lift vyššie. */
export function landGeometry(land, cfg) {
  const list = triangles(decode(land), cfg.mesh.cell);
  const position = new Float32Array(list.length * 9), color = new Float32Array(list.length * 9);
  const shades = {};
  for (const name of ['land', 'forest', 'desert', 'rock', 'ice']) shades[name] = cfg.colors[name].map((c) => new THREE.Color(c));
  const r = 1 + cfg.mesh.lift;
  list.forEach((tri, n) => {
    const [a, b, c] = tri;
    const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) > 0;   // zvonku proti smeru hodín
    const lon = (a[0] + b[0] + c[0]) / 3, lat = (a[1] + b[1] + c[1]) / 3;
    const list2 = shades[kind(cfg, lon, lat)];
    const col = list2[Math.floor(noise(lat, lon) * list2.length)];
    (ccw ? tri : [a, c, b]).forEach((p, k) => {
      const [x, y, z] = unit(p[0], p[1]);
      position.set([x * r, y * r, z * r], n * 9 + k * 3);
      color.set([col.r, col.g, col.b], n * 9 + k * 3);
    });
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.computeVertexNormals();
  return geo;
}
