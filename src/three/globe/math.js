// Výpočty glóbusu bez Three: premietanie, medze otáčania a zoomu, plochy značiek a zásah prstom.
// Pohľad { lon, lat } je stred obrazovky v stupňoch, s = pixely na jeden radián v strede (polomer gule na obrazovke).
export const RAD = Math.PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Uhol v stupňoch do <-180, 180). */
export const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Bod na jednotkovej guli: x = východ, y = sever, z = k divákovi pre lon 0, lat 0. */
export function unit(lon, lat) {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
}

/** Natočenie tak, aby bol (view.lon, view.lat) v strede; rovnaké ako rotation (lat, -lon, 0, 'XYZ') vo view.js. */
export function turn([x, y, z], view) {
  const L = view.lon * RAD, P = view.lat * RAD;
  const x1 = Math.cos(L) * x - Math.sin(L) * z, z1 = Math.sin(L) * x + Math.cos(L) * z;
  return [x1, Math.cos(P) * y - Math.sin(P) * z1, Math.sin(P) * y + Math.cos(P) * z1];
}

/** Poloha mesta na obrazovke w×h. z = koľko je bod otočený k divákovi (≤ 0 = odvrátená strana). */
export function project(geo, view, s, w, h) {
  const [x, y, z] = turn(unit(geo.lon, geo.lat), view);
  return { x: w / 2 + x * s, y: h / 2 - y * s, z };
}

/** Medze otáčania z polôh miest: okraj `margin`, šírka nikdy mimo latCap. */
export function limits(cities, cfg) {
  const lons = cities.map((c) => c.geo.lon), lats = cities.map((c) => c.geo.lat);
  return {
    lonMin: Math.min(...lons) - cfg.margin, lonMax: Math.max(...lons) + cfg.margin,
    latMin: Math.max(cfg.latCap[0], Math.min(...lats) - cfg.margin), latMax: Math.min(cfg.latCap[1], Math.max(...lats) + cfg.margin),
  };
}

/** Najbližší okraj vodorovných medzí, keď je pohľad mimo nich; inak null. Vodorovne sa dá točiť dokola. */
export function backTo(lon, lim) {
  const mid = (lim.lonMin + lim.lonMax) / 2, half = (lim.lonMax - lim.lonMin) / 2;
  const off = wrap(lon - mid);
  return Math.abs(off) <= half + 1e-6 ? null : lon - off + Math.sign(off) * half;
}

/** Najväčší zoom (herné px na radián): aspoň cfg.max a toľko, aby sa plochy bodiek dvoch najbližších miest rozišli. */
export function maxZoom(cities, zoom, marks) {
  let need = zoom.max;
  cities.forEach((a, i) => cities.slice(i + 1).forEach((b) => {
    const dx = Math.abs(wrap(b.geo.lon - a.geo.lon)) * RAD * Math.cos(((a.geo.lat + b.geo.lat) / 2) * RAD);
    const dy = Math.abs(b.geo.lat - a.geo.lat) * RAD;
    const d = Math.max(dx, dy);
    if (d > 1e-4) need = Math.max(need, (marks.dot / d) * 1.08);
  }));
  return need;
}

// Úrovne značky: 0 = bodka, 1 = malá vlajka, 2 = vlajka na špendlíku. Plocha na ťuk [pol šírky, nahor, nadol].
const shape = (level, marks) => (level === 2 ? marks.big : level === 1 ? marks.small : [marks.dot / 2, marks.dot / 2, marks.dot / 2]);

/** Plocha na ťuk značky v pixeloch; m = mierka herných jednotiek. */
export function box(p, level, m, marks) {
  const [half, up, down] = shape(level, marks);
  return { x0: p.x - half * m, x1: p.x + half * m, y0: p.y - up * m, y1: p.y + down * m };
}

const cross = (a, b, gap) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;

// Každá značka dostane najväčšiu úroveň, pri ktorej sa jej plocha neprekrýva so susednou. Zo dvoch značiek ustúpi
// najprv tá s nižším `rank` (zamknuté < treba natankovať < voľné < „tu stojíš"), aby voľné mestá mali vlajku.
function fit(points, m, marks, gap) {
  const level = points.map((p) => p.top ?? 2);   // zamknuté mesto najviac malá vlajka
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = level[i], b = level[j];
        if ((!a && !b) || !cross(box(points[i], a, m, marks), box(points[j], b, m, marks), gap)) continue;
        const ri = points[i].rank || 0, rj = points[j].rank || 0;
        if (ri < rj && a) level[i] = a - 1;
        else if (rj < ri && b) level[j] = b - 1;
        else {
          if (a >= b) level[i] = a - 1;
          if (b >= a) level[j] = b - 1;
        }
        again = true;
      }
    }
  }
  return level;
}

/** Úrovne s rezervou: hore sa ide až keď je miesta o marks.hys viac, aby značky pri pomalom otáčaní neblikali. */
export function levels(points, m, marks, prev = []) {
  const now = fit(points, m, marks, 0), roomy = fit(points, m, marks, marks.hys * m);
  return now.map((l, i) => {
    const was = prev[i];
    if (was === undefined || was === null || was > l) return l;
    return was < roomy[i] ? roomy[i] : was;
  });
}

/** Značky, ktorých plocha obsahuje bod (x, y), zoradené od najbližšej. */
export function hits(points, level, x, y, m, marks) {
  return points.map((p, i) => ({ p, i, b: box(p, level[i], m, marks) }))
    .filter(({ b }) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1)
    .sort((a, b) => Math.hypot((a.b.x0 + a.b.x1) / 2 - x, (a.b.y0 + a.b.y1) / 2 - y)
      - Math.hypot((b.b.x0 + b.b.x1) / 2 - x, (b.b.y0 + b.b.y1) / 2 - y))
    .map(({ i }) => i);
}

/**
 * Čo spraví ťuk: null (nič), { pick: i } alebo { zoom: [i…] }. Zhluk (viac plôch pod prstom alebo bodka) sa len
 * priblíži a nikdy nevyberie náhodné mesto. Osamelú bodku pri najväčšom priblížení už vyberie, inak by nešla vybrať.
 */
export function tapAction(found, level, atMax) {
  if (!found.length) return null;
  if (found.length === 1 && (level[found[0]] > 0 || atMax)) return { pick: found[0] };
  return { zoom: found };   // pri najväčšom priblížení sa aspoň vycentruje, tam sa plochy rozídu
}

/** data/globe/land.json → [[obrys, diera…]], kruh = [[lon, lat]…]. */
export function decode(land) {
  return land.polys.map((poly) => poly.map((flat) => {
    const ring = [];
    for (let i = 0, x = 0, y = 0; i < flat.length; i += 2) {
      x += flat[i]; y += flat[i + 1];
      ring.push([x / land.scale, y / land.scale]);
    }
    return ring;
  }));
}

function inRing(ring, lon, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if ((ay > lat) !== (by > lat) && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** Je bod na pevnine? (rozkódované obrysy) */
export const onLand = (polys, lon, lat) => polys.some(([outer, ...holes]) => inRing(outer, lon, lat) && !holes.some((h) => inRing(h, lon, lat)));

/**
 * Kam priblížiť po ťuku na zhluk: stred vybraných miest a zoom (herné px), pri ktorom už ani jedno nie je bodka
 * (aspoň factor-krát bližšie, najviac zMax).
 */
export function splitView(cities, members, z, zMax, factor, marks) {
  const picked = members.map((i) => cities[i].geo);
  const first = picked[0].lon;
  const view = {
    lon: first + picked.reduce((s, g) => s + wrap(g.lon - first), 0) / picked.length,
    lat: picked.reduce((s, g) => s + g.lat, 0) / picked.length,
  };
  const split = (s) => {
    const all = cities.map((c) => project(c.geo, view, s, 0, 0));
    const front = all.map((p, i) => i).filter((i) => all[i].z > marks.limbTap);
    const level = levels(front.map((i) => all[i]), 1, marks);
    return members.every((i) => level[front.indexOf(i)] > 0);
  };
  let next = Math.min(zMax, z * factor);
  while (next < zMax && !split(next)) next = Math.min(zMax, next * 1.1);
  return { view, z: next };
}
