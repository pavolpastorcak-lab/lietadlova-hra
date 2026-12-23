// Hala bez Three: rozmiestnenie, kamera, premietanie na obrazovku a plochy na ťuk. Z tohto modulu berie polohy
// kreslenie (view.js), dotyk, testovací robot aj Node test, takže sa nemôžu rozísť. Čísla: data/hall/hall.json.
import { MIN_HIT } from '../../systems/input.js';

export const PERSON = { w: 2.0, h: 3.65, front: 0.45 };   // obrys postavy pri výške 1
export const BAG = { w: 1.5, h: 2.05, front: 0.45 };      // obrys kufra pri veľkosti 1

/** Stredy a mierka hracej plochy 1280×800 v okne w×h (ako ui/hudParts.frame). */
export function frameOf(w, h) {
  const k = Math.min(w / 1280, h / 800);
  return { k, x: (w - 1280 * k) / 2, y: (h - 800 * k) / 2 };
}

export const centerX = (L, station) => (station === 'bags' ? L.bagsX : 0);

/** Miesta cestujúcich a ich kufrov: do oneRowMax v jednom rade, inak 2 rady posunuté voči sebe. */
export function places(L, n, station) {
  const one = n <= L.oneRowMax, cols = one ? n : Math.ceil(n / 2), cx = centerX(L, station);
  return Array.from({ length: n }, (_, i) => {
    const row = i < cols ? 0 : 1;
    const shift = one ? 0 : (row ? 1 : -1) * L.stagger * L.cell;
    const x = cx + ((i % cols) - (cols - 1) / 2) * L.cell + shift - L.bag.dx / 2;
    const z = one ? L.oneRowZ : L.rowZ[row];
    return { x, z, bag: { x: x + L.bag.dx, z: z + L.bag.dz } };
  });
}

export function personPoints(x, z, height) {
  const w = (PERSON.w / 2) * height, h = PERSON.h * height, f = z + PERSON.front * height;
  return [[x - w, 0, f], [x + w, 0, f], [x - w, h, z], [x + w, h, z]];
}

/** Trup a hlava postavy zvlášť: na kontrolu, že nezakrývajú to, čo je za ňou. */
export function coverPoints(x, z, height) {
  const part = (w, y0, y1) => [-w, w].flatMap((dx) => [y0, y1].map((y) => [x + dx * height, y * height, z]));
  return [part(0.62, 0, 2.1), part(0.78, 2.0, 3.45)];
}

export function bagPoints(x, y, z, size) {
  const w = (BAG.w / 2) * size, h = BAG.h * size, f = z + BAG.front * size;
  return [[x - w, y, f], [x + w, y, f], [x - w, y + h, z], [x + w, y + h, z]];
}

/** Hrany horného povrchu pásu. */
export function beltPoints(L) {
  const B = L.belt, cx = L.bagsX, d = B.depth / 2;
  return [[cx + B.from, B.y, B.z - d], [cx + B.to, B.y, B.z - d], [cx + B.from, B.y, B.z + d], [cx + B.to, B.y, B.z + d]];
}

/** Všetko, čo musí byť na stanici vidno (bez ohľadu na to, čo sa už odohralo). */
export function stationPoints(cfg, station, n, heights) {
  const L = cfg.layout, V = cfg.views[station], cx = centerX(L, station);
  const pts = [[cx - V.minW / 2, 0, L.rowZ[0]], [cx + V.minW / 2, 0, L.rowZ[0]]];
  places(L, n, station).forEach((p, i) => {
    pts.push(...personPoints(p.x, p.z, heights?.[i] ?? 1.07), ...bagPoints(p.bag.x, 0, p.bag.z, 1.12));
  });
  if (station === 'bags') pts.push(...beltPoints(L), [cx + L.belt.to + 2.4, V.top, L.belt.z]);
  else pts.push([cx - L.counter.w / 2, V.top, L.counter.z], [cx + L.counter.w / 2, V.top, L.counter.z]);
  return pts;
}

// --- kamera: pozerá sa spredu a zhora (bez natočenia) ---

export function basis(cam) {
  const s = Math.sin(cam.pitch), c = Math.cos(cam.pitch);
  return {
    pos: [cam.tx, cam.ty + cam.dist * s, cam.tz + cam.dist * c],
    fwd: [0, -s, -c], up: [0, c, -s], tan: Math.tan((cam.fov * Math.PI) / 360),
  };
}

/** Bod sveta → pixely okna. */
export function project(cam, [x, y, z], w, h) {
  const b = basis(cam);
  const dx = x - b.pos[0], dy = y - b.pos[1], dz = z - b.pos[2];
  const depth = dx * b.fwd[0] + dy * b.fwd[1] + dz * b.fwd[2];
  const f = h / 2 / b.tan / Math.max(0.1, depth);
  return { x: w / 2 + dx * f, y: h / 2 - (dy * b.up[1] + dz * b.up[2]) * f };
}

/** Lúč cez pixel okna → bod na vodorovnej rovine vo výške Y, alebo null. */
export function onPlane(cam, sx, sy, w, h, Y) {
  const b = basis(cam);
  const nx = ((sx - w / 2) / (h / 2)) * b.tan, ny = ((h / 2 - sy) / (h / 2)) * b.tan;
  const dir = [nx, b.fwd[1] + ny * b.up[1], b.fwd[2] + ny * b.up[2]];
  const t = (Y - b.pos[1]) / dir[1];
  return t > 0 ? { x: b.pos[0] + dir[0] * t, z: b.pos[2] + dir[2] * t } : null;
}

export function screenBox(cam, pts, w, h) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of pts) {
    const s = project(cam, p, w, h);
    box.x0 = Math.min(box.x0, s.x); box.x1 = Math.max(box.x1, s.x);
    box.y0 = Math.min(box.y0, s.y); box.y1 = Math.max(box.y1, s.y);
  }
  return box;
}

/** Voľná plocha okna: pod tlačidlom domov, s okrajmi. */
export function safeArea(cfg, w, h) {
  const f = frameOf(w, h), s = cfg.safe;
  return { x0: s.side * f.k, y0: f.y + s.top * f.k, x1: w - s.side * f.k, y1: h - s.bottom * f.k };
}

/** Najbližšia kamera, z ktorej sa všetky body zmestia do voľnej plochy; obraz je v nej vystredený. */
export function fit(points, view, w, h, area) {
  const cy = 1.2, cam = { tx: 0, ty: cy, tz: 0, dist: 0, pitch: view.pitch, fov: view.fov };
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[2]);
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, cy, (Math.min(...zs) + Math.max(...zs)) / 2];
  const place = (dist) => {
    Object.assign(cam, { tx: mid[0], ty: mid[1], tz: mid[2], dist });
    let box;
    for (let i = 0; i < 6; i++) {   // posun cieľa po rovine obrazu, kým obrys nesedí v strede plochy
      box = screenBox(cam, points, w, h);
      const b = basis(cam), per = (dist * b.tan) / (h / 2);
      const dx = (box.x0 + box.x1 - area.x0 - area.x1) / 2, dy = (box.y0 + box.y1 - area.y0 - area.y1) / 2;
      cam.tx += dx * per;
      cam.ty -= dy * per * b.up[1];
      cam.tz -= dy * per * b.up[2];
    }
    box = screenBox(cam, points, w, h);
    return box.x1 - box.x0 <= area.x1 - area.x0 + 0.5 && box.y1 - box.y0 <= area.y1 - area.y0 + 0.5;
  };
  let near = 6, far = 600;
  for (let i = 0; i < 24; i++) {
    const m = (near + far) / 2;
    if (place(m)) far = m; else near = m;
  }
  place(far);
  return { ...cam };
}

/** Plocha na ťuk a chytenie: obrys na obrazovke, aspoň 96 herných px v oboch smeroch. */
export function hitZone(box, k) {
  const x = (box.x0 + box.x1) / 2, y = (box.y0 + box.y1) / 2;
  return { x, y, w: Math.max(box.x1 - box.x0, MIN_HIT * k), h: Math.max(box.y1 - box.y0, MIN_HIT * k) };
}

/** Index plochy pod prstom s najbližším stredom; null položky (hotoví) sa preskočia; -1 = nič. */
export function pickZone(zones, x, y) {
  let best = -1, dist = Infinity;
  zones.forEach((z, i) => {
    if (!z || Math.abs(x - z.x) > z.w / 2 || Math.abs(y - z.y) > z.h / 2) return;
    const d = Math.hypot(x - z.x, y - z.y);
    if (d < dist) { best = i; dist = d; }
  });
  return best;
}

/** Plocha pásu na obrazovke s rezervou. */
export function beltZone(cam, cfg, w, h) {
  const k = frameOf(w, h).k, box = screenBox(cam, beltPoints(cfg.layout), w, h), D = cfg.drag;
  const y = (box.y0 + box.y1) / 2, high = Math.max(box.y1 - box.y0 + 2 * D.beltMargin * k, D.beltMinH * k);
  return { x: (box.x0 + box.x1) / 2, y, w: box.x1 - box.x0 + 2 * D.beltMargin * k, h: high };
}

export const inZone = (z, x, y) => Math.abs(x - z.x) <= z.w / 2 && Math.abs(y - z.y) <= z.h / 2;
