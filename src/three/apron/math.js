// Uvoľňovanie v 3D bez Three (C1): plocha vo svete, rozloženie vozidiel na dieliky, záber pre okno,
// premietanie, trafenie prstom a to, koľko z vozidla vidno. Z tohto modulu berie kreslenie, dotyk, robot aj Node test.
import { basis, project } from '../boarding/math.js';
import { frameOf } from '../hall/math.js';

export const GROUND = 0.12;   // betón stojiska
export const HEADING = { up: Math.PI, down: 0, right: Math.PI / 2, left: -Math.PI / 2 };   // predok modelu = +z
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ROUND = 0.45;           // polomer zaobleného rohu vláčika v políčkach
const TURNS = 48;             // koľko natočení sa overuje pri hľadaní záberu

/** Rozmery dielikov v metroch: dĺžka, šírka, výška. Autobus a kamión majú dĺžku podľa počtu políčok. */
export const SIZE = {
  car: { l: 3.62, w: 2.65, h: 2.15 }, van: { l: 3.6, w: 2.6, h: 2.45 },
  bus: { w: 2.6, h: 2.6 }, truck: { w: 2.6, h: 2.6 },
  tractor: { l: 3.2, w: 2.3, h: 2.2 }, cart: { l: 2.9, w: 2.3, h: 1.85 },
};

export const cellAt = (place, n, x, y) => [place.x + (x + 0.5 - n / 2) * place.cell, place.z + (y + 0.5 - n / 2) * place.cell];

/**
 * Lomená čiara vo svete cez dané body so zaoblenými rohmi. at[i] = dĺžka po čiare k i-temu bodu (v rohu k stredu oblúka).
 */
export function polyline(points, radius) {
  const out = [points[0]], at = [0];
  let len = 0;
  const push = (p) => { const q = out[out.length - 1]; len += Math.hypot(p[0] - q[0], p[1] - q[1]); out.push(p); };
  for (let i = 1; i < points.length; i++) {
    const [px, pz] = points[i - 1], [x, z] = points[i], next = points[i + 1];
    const a = [Math.sign(x - px), Math.sign(z - pz)];
    const b = next && [Math.sign(next[0] - x), Math.sign(next[1] - z)];
    if (!b || (a[0] === b[0] && a[1] === b[1])) { push([x, z]); at.push(len); continue; }
    const start = [x - a[0] * radius, z - a[1] * radius], mid = [start[0] + b[0] * radius, start[1] + b[1] * radius];
    push(start);
    for (let k = 1; k <= 8; k++) {   // štvrťkruh okolo stredu `mid`
      const t = (k / 8) * (Math.PI / 2);
      push([mid[0] - b[0] * radius * Math.cos(t) + a[0] * radius * Math.sin(t), mid[1] - b[1] * radius * Math.cos(t) + a[1] * radius * Math.sin(t)]);
      if (k === 4) at.push(len);
    }
  }
  return { points: out, at, length: len };
}

/** Bod a smer na čiare vo vzdialenosti s od začiatku (za koncom a pred začiatkom sa pokračuje rovno). */
export function poseAt(line, s) {
  const p = line.points;
  let done = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], len = Math.hypot(bx - ax, bz - az);
    if (len > 1e-9 && (s <= done + len || i === p.length - 1)) {
      const t = (s - done) / len;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, ry: Math.atan2(bx - ax, bz - az) };
    }
    done += len;
  }
  return { x: p[0][0], z: p[0][1], ry: 0 };
}

/** Dieliky vozidla: auto a dlhé sú jeden celok, vláčik ťahač a vozíky. s = poloha stredu na čiare `line`. */
export function layout(v, place, n) {
  const cells = v.cells || [[v.x, v.y]], c = place.cell;
  const [dx, dy] = DIRS[v.dir];
  const world = cells.map(([x, y]) => cellAt(place, n, x, y)).reverse();   // od chvosta k predku
  if (v.kind === 'train') {
    const line = polyline(world, c * ROUND);
    const parts = cells.map((_, i) => {
      const type = i ? 'cart' : 'tractor';
      return { type, ...SIZE[type], s: line.at[cells.length - 1 - i] };
    });
    return { line, parts, head: parts[0].s, forward: [dx, dy] };
  }
  const single = cells.length === 1;
  const mid = [(world[0][0] + world[world.length - 1][0]) / 2, (world[0][1] + world[world.length - 1][1]) / 2];
  const half = single ? c / 2 : (cells.length * c) / 2;
  const line = polyline([[mid[0] - dx * half, mid[1] - dy * half], [mid[0] + dx * half, mid[1] + dy * half]], 0);
  const size = single ? SIZE[v.kind] : { ...SIZE[v.kind], l: cells.length * c - 0.35 };
  return { line, parts: [{ type: v.kind, ...size, cells: cells.length, s: half }], head: half, forward: [dx, dy] };
}

/** Kvádre dielikov na mieste (stred, natočenie, rozmery) posunuté o `d` metrov po čiare. */
export const boxes = (lay, d = 0) => lay.parts.map((p) => ({ ...poseAt(lay.line, p.s + d), l: p.l, w: p.w, h: p.h, type: p.type }));

/** Bod vo vlastných súradniciach kvádra (x naprieč, y hore, z dopredu) → svet. */
export function toWorld(b, x, y, z) {
  const s = Math.sin(b.ry), c = Math.cos(b.ry);
  return [b.x + x * c + z * s, GROUND + y, b.z - x * s + z * c];
}

export const corners = (b) => [-1, 1].flatMap((i) => [-1, 1].flatMap((k) => [0, 1].map((j) => toWorld(b, (i * b.w) / 2, j * b.h, (k * b.l) / 2))));

/** Záber pri natočení `yaw`; fit = { dist, shift } z fitView. */
export const shotOf = (cfg, yaw, fit) => ({
  x: cfg.place.x, y: 0, z: cfg.place.z, dist: fit.dist, shift: fit.shift, yaw, pitch: cfg.camera.pitch, fov: cfg.camera.fov,
});

/** Bod sveta → pixely okna (kamera má obraz posunutý o shot.shift doprava). */
export function screen(shot, p, w, h) {
  const s = project(shot, p, w, h);
  return { x: s.x + shot.shift, y: s.y };
}

/** Plochy tlačidiel v px okna: domov a lampa v hernej ploche, otočenie v rohu okna. */
export function buttonRects(cfg, w, h) {
  const f = frameOf(w, h), B = cfg.buttons;
  const game = ([x, y, size]) => ({ x0: f.x + (x - size / 2) * f.k, y0: f.y + (y - size / 2) * f.k, x1: f.x + (x + size / 2) * f.k, y1: f.y + (y + size / 2) * f.k });
  return [game(B.home), game(B.lamp), { x0: w - B.turn, y0: h - B.turn, x1: w, y1: h }];
}

/** Body obrysu najväčšej plochy (rohy políčok pri zemi aj vo výške vozidiel). */
export function envelope(cfg, size, cut) {
  const out = [];
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      if (Math.min(x, size - 1 - x) + Math.min(y, size - 1 - y) < cut) continue;
      const [cx, cz] = cellAt(cfg.place, size, x, y), h = cfg.place.cell / 2;
      for (const i of [-h, h]) for (const k of [-h, h]) for (const j of [cfg.camera.low, cfg.camera.high]) out.push([cx + i, GROUND + j, cz + k]);
    }
  }
  return out;
}

// Najväčší posun doprava, pri ktorom sú pri danej vzdialenosti všetky body na obrazovke a mimo tlačidiel.
function shiftFor(cfg, dist, pts, w, h) {
  const { pad, shiftMax } = cfg.camera, rects = buttonRects(cfg, w, h);
  let lo = -shiftMax, hi = shiftMax;
  const banned = [];
  for (let t = 0; t < TURNS; t++) {
    const shot = shotOf(cfg, (t * 2 * Math.PI) / TURNS, { dist, shift: 0 });
    for (const p of pts) {
      const s = project(shot, p, w, h);
      if (s.y < pad || s.y > h - pad) return null;
      lo = Math.max(lo, pad - s.x); hi = Math.min(hi, w - pad - s.x);
      if (lo > hi) return null;
      for (const r of rects) if (s.y > r.y0 && s.y < r.y1) banned.push([r.x0 - s.x, r.x1 - s.x]);
    }
  }
  for (let shift = Math.floor(hi / 5) * 5; shift >= lo; shift -= 5) {
    if (!banned.some(([a, b]) => shift > a && shift < b)) return shift;
  }
  return null;
}

const fits = new Map();

/**
 * Vzdialenosť a posun obrazu pre okno. Vzdialenosť je podľa najväčšej plochy, rovnaká pre všetky stupne a natočenia
 * (vozidlá sú vždy rovnako veľké). Posun podľa plochy tejto hádanky (area = { size, cut }): malá plocha sa odsunie
 * viac doprava a lietadlo vľavo je v zábere celé.
 */
export function fitView(cfg, w, h, area) {
  const big = cfg.tiers.reduce((a, t) => (t.size - t.cut / 2 > a.size - a.cut / 2 ? t : a));
  const { size, cut } = area || big;
  const key = `${w}x${h} ${size} ${cut}`;
  if (fits.has(key)) return fits.get(key);
  const pts = envelope(cfg, big.size, big.cut);
  let lo = cfg.camera.minDist, hi = 400;
  for (let i = 0; i < 16; i++) {
    const m = (lo + hi) / 2;
    if (shiftFor(cfg, m, pts, w, h) == null) lo = m; else hi = m;
  }
  const fit = { dist: hi, shift: shiftFor(cfg, hi, envelope(cfg, size, cut), w, h) ?? 0 };
  fits.set(key, fit);
  return fit;
}

// Lúč z kamery cez pixel okna.
function rayAt(shot, sx, sy, w, h) {
  const b = basis(shot), u = ((sx - shot.shift - w / 2) / (h / 2)) * b.tan, v = ((h / 2 - sy) / (h / 2)) * b.tan;
  return { o: b.pos, d: [0, 1, 2].map((i) => -b.back[i] + b.right[i] * u + b.up[i] * v) };
}

// Vzdialenosť po lúči k natočenému kvádru, alebo Infinity.
function hitBoxAt(ray, b) {
  const s = Math.sin(b.ry), c = Math.cos(b.ry);
  const local = (x, y, z) => [x * c - z * s, y, x * s + z * c];
  const o = local(ray.o[0] - b.x, ray.o[1] - GROUND, ray.o[2] - b.z), d = local(...ray.d);
  const min = [-b.w / 2, 0, -b.l / 2], max = [b.w / 2, b.h, b.l / 2];
  let near = 0, far = Infinity;
  for (let i = 0; i < 3; i++) {
    const inv = 1 / (d[i] || 1e-9);
    const a = (min[i] - o[i]) * inv, z = (max[i] - o[i]) * inv;
    near = Math.max(near, Math.min(a, z)); far = Math.min(far, Math.max(a, z));
  }
  return near <= far ? near : Infinity;
}

/**
 * Ktoré vozidlo je pod prstom: to, ktoré tam naozaj vidno (najbližšie po lúči), inak najbližšie do `near` px.
 * list = [{ boxes }] ; vracia index alebo -1.
 */
export function pick(shot, list, sx, sy, w, h, near) {
  const ray = rayAt(shot, sx, sy, w, h);
  let best = -1, t = Infinity;
  list.forEach((v, i) => v.boxes.forEach((b) => { const d = hitBoxAt(ray, b); if (d < t) { t = d; best = i; } }));
  if (best >= 0) return best;
  let gap = near;
  list.forEach((v, i) => v.boxes.forEach((b) => {
    const r = screenBounds(shot, b, w, h);
    const d = Math.hypot(Math.max(r.x0 - sx, 0, sx - r.x1), Math.max(r.y0 - sy, 0, sy - r.y1));
    if (d < gap) { gap = d; best = i; }
  }));
  return best;
}

export function screenBounds(shot, b, w, h) {
  const r = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of corners(b)) {
    const s = screen(shot, p, w, h);
    r.x0 = Math.min(r.x0, s.x); r.x1 = Math.max(r.x1, s.x); r.y0 = Math.min(r.y0, s.y); r.y1 = Math.max(r.y1, s.y);
  }
  return r;
}

/** Aký podiel strechy vozidla i kamera vidí a kde na obrazovke je jeho viditeľný stred (na ťuk a lampu). */
export function seen(shot, list, i, w, h) {
  let all = 0, open = 0, sx = 0, sy = 0;
  for (const b of list[i].boxes) {
    for (const u of [-0.3, 0, 0.3]) {
      for (const v of [-0.35, 0, 0.35]) {
        const s = screen(shot, toWorld(b, u * b.w, b.h * 0.92, v * b.l), w, h);
        all++;
        if (pick(shot, list, s.x, s.y, w, h, 0) === i) { open++; sx += s.x; sy += s.y; }
      }
    }
  }
  return { share: open / all, x: open ? sx / open : null, y: open ? sy / open : null };
}
