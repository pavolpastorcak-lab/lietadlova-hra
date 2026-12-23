// Tvar veci v röntgene (čisté, bez Three a DOM). Jeden recept z data/hall/items.json má štyroch odberateľov:
// obrys na obrazovke (ui/hall/xrayScreen.js), 3D vec (three/hall/xrayItem.js), výber prstom a viditeľnosť (tu).
// Jednotky sú herné px, stred veci je (0, 0), y smeruje nadol.

export const CELL = 3;   // hustota masky

const arcPoints = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
});
const circle = (cx, cy, rx, ry = rx) => arcPoints(cx, cy, rx, ry, 0, Math.PI * 2, 20).slice(0, -1);

function rrect(x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2), q = Math.PI / 2;
  const corner = (cx, cy, from) => arcPoints(cx, cy, k, k, from, from + q, k > 8 ? 4 : 2);
  return [...corner(x + w - k, y + k, -q), ...corner(x + w - k, y + h - k, 0), ...corner(x + k, y + h - k, q), ...corner(x + k, y + k, 2 * q)];
}

// Hrubá lomená čiara ako jeden mnohouholník: ľavá strana tam, guľatý koniec, pravá strana späť.
function stroke(points, width) {
  const half = width / 2, n = points.length;
  const dir = points.slice(1).map((p, i) => {
    const dx = p[0] - points[i][0], dy = p[1] - points[i][1], len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  });
  const side = (i, s) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 2, i)];
    let nx = -(a[1] + b[1]), ny = a[0] + b[0];
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    const cos = Math.max(0.5, nx * -b[1] + ny * b[0]);   // lom: najviac dvojnásobné predĺženie
    return [points[i][0] + (s * nx * half) / cos, points[i][1] + (s * ny * half) / cos];
  };
  const cap = (i, d) => {
    const a = Math.atan2(d[1], d[0]);
    return arcPoints(points[i][0], points[i][1], half, half, a + Math.PI / 2, a - Math.PI / 2, 4).slice(1, -1);
  };
  const left = points.map((_, i) => side(i, 1)), right = points.map((_, i) => side(i, -1));
  return [...left, ...cap(n - 1, dir[n - 2]), ...right.reverse(), ...cap(0, [-dir[0][0], -dir[0][1]])];
}

const pairs = (list) => Array.from({ length: list.length / 2 }, (_, i) => [list[i * 2], list[i * 2 + 1]]);

/** Jeden diel z dát → { color, outer, holes }. */
export function part([kind, color, ...v]) {
  const out = (outer, holes = []) => ({ color, outer, holes });
  if (kind === 'poly') return out(pairs(v[0]));
  if (kind === 'circle') return out(circle(v[0], v[1], v[2]));
  if (kind === 'ellipse') return out(circle(v[0], v[1], v[2], v[3]));
  if (kind === 'rrect') return out(rrect(...v));
  if (kind === 'path') return out(stroke(pairs(v[1]), v[0]));
  if (kind === 'ring') return out(circle(v[1], v[2], v[3] + v[0] / 2), [circle(v[1], v[2], v[3] - v[0] / 2)]);
  if (kind === 'frame') { const [x, y, w, h, r, t] = v; return out(rrect(x, y, w, h, r), [rrect(x + t, y + t, w - 2 * t, h - 2 * t, Math.max(2, r - t / 2))]); }
  if (kind === 'arc') {
    const [width, cx, cy, r, a0, a1] = v, rad = Math.PI / 180;
    return out(stroke(arcPoints(cx, cy, r, r, a0 * rad, a1 * rad, 14), width));
  }
  throw new Error(`neznámy diel "${kind}"`);
}

function inPolygon(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
export const inPart = (p, x, y) => inPolygon(p.outer, x, y) && !p.holes.some((h) => inPolygon(h, x, y));

function hullOf(points) {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => list.reduce((h, p) => {
    while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
    h.push(p);
    return h;
  }, []).slice(0, -1);
  return [...half(s), ...half([...s].reverse())];
}

/** Recept veci → diely, rozmery, obal a maska. palette = items.json palette. */
export function shapeOf(def, palette) {
  const paint = (p) => ({ ...p, color: p.color === 'c' ? def.c : palette[p.color] || p.color });
  const body = def.body.map((d) => paint(part(d))), detail = (def.detail || []).map((d) => paint(part(d)));
  const all = [...body, ...detail], points = all.flatMap((p) => p.outer);
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const w = Math.ceil((box.x1 - box.x0) / CELL), h = Math.ceil((box.y1 - box.y0) / CELL);
  const mask = new Uint8Array(w * h), samples = [];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = box.x0 + (i + 0.5) * CELL, y = box.y0 + (j + 0.5) * CELL;
      if (!all.some((p) => inPart(p, x, y))) continue;
      mask[j * w + i] = 1;
      if (i % 3 === 1 && j % 3 === 1) samples.push([x, y]);
    }
  }
  return { id: def.id, body, detail, box, hull: hullOf(points), mask, w, h, samples };
}

// --- poloha na obrazovke: { x, y, a } ---

export function toLocal(pose, x, y) {
  const c = Math.cos(pose.a), s = Math.sin(pose.a), dx = x - pose.x, dy = y - pose.y;
  return [c * dx + s * dy, c * dy - s * dx];
}
export function toScreen(pose, lx, ly) {
  const c = Math.cos(pose.a), s = Math.sin(pose.a);
  return [pose.x + c * lx - s * ly, pose.y + s * lx + c * ly];
}

/** Bod obrazovky leží na veci (podľa tvaru, nie obalu). */
export function hits(shape, pose, x, y) {
  const [lx, ly] = toLocal(pose, x, y);
  const i = Math.floor((lx - shape.box.x0) / CELL), j = Math.floor((ly - shape.box.y0) / CELL);
  return i >= 0 && j >= 0 && i < shape.w && j < shape.h && shape.mask[j * shape.w + i] === 1;
}

/** Rozmery otočenej veci okolo jej stredu: { x0, x1, y0, y1 }. */
export function extent(shape, a) {
  const c = Math.cos(a), s = Math.sin(a), box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const [x, y] of shape.hull) {
    const rx = c * x - s * y, ry = s * x + c * y;
    box.x0 = Math.min(box.x0, rx); box.x1 = Math.max(box.x1, rx);
    box.y0 = Math.min(box.y0, ry); box.y1 = Math.max(box.y1, ry);
  }
  return box;
}

/**
 * Vec pod prstom. list = [{ shape, x, y, a, gone }] zdola nahor. Vrchná podľa tvaru, potom s rezervou, potom
 * podľa obalu, nakoniec najbližšia do `reach` px. -1 = nič.
 */
export function pickAt(list, x, y, reach = 96) {
  const top = (test) => { for (let i = list.length - 1; i >= 0; i--) if (!list[i].gone && test(list[i])) return i; return -1; };
  const near = (o, r) => [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]].some(([dx, dy]) => hits(o.shape, o, x + dx, y + dy));
  for (const test of [(o) => hits(o.shape, o, x, y), (o) => near(o, 9), (o) => inPolygon(o.shape.hull, ...toLocal(o, x, y))]) {
    const i = top(test);
    if (i >= 0) return i;
  }
  let best = -1, dist = reach;
  list.forEach((o, i) => {
    if (o.gone) return;
    const [lx, ly] = toLocal(o, x, y);
    for (const [sx, sy] of o.shape.samples) {
      const d = Math.hypot(sx - lx, sy - ly);
      if (d <= dist) { dist = d; best = i; }
    }
  });
  return best;
}

/** Aká časť veci č. i nie je pod vecami nad ňou (tam ju prst vezme). */
export function visible(list, i) {
  const o = list[i], above = list.slice(i + 1).filter((u) => !u.gone);
  let free = 0;
  for (const [lx, ly] of o.shape.samples) {
    const [x, y] = toScreen(o, lx, ly);
    if (!above.some((u) => hits(u.shape, u, x, y))) free++;
  }
  return free / o.shape.samples.length;
}

/** Bod obrazovky, kde je vec č. i navrchu, čo najbližšie k jej stredu; null = celá zakrytá. */
export function freePoint(list, i) {
  const o = list[i], above = list.slice(i + 1).filter((u) => !u.gone);
  let best = null, dist = Infinity;
  for (const [lx, ly] of o.shape.samples) {
    const d = Math.hypot(lx, ly);
    if (d >= dist) continue;
    const [x, y] = toScreen(o, lx, ly);
    if (!above.some((u) => hits(u.shape, u, x, y))) { best = [x, y]; dist = d; }
  }
  return best;
}
