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

const FREE = 2;   // od tohto ranku („tu stojíš" a voľné mestá) chce mesto aspoň malú vlajku
const SOFT = -1;   // zamknuté vodné miesto: nikomu neprekáža, vlajku má len keď je preň voľné miesto
const HERE = 3;   // rank miesta, kde lietadlo stojí; ako bodka nikomu neprekáža (nedá sa doň letieť, má krúžok)

/**
 * Ktorá značka ustúpi (vyššie číslo ostáva väčšie): zamknuté 0 < treba natankovať 1 < „tu stojíš" 3 < voľné 3 až 4,
 * bližšie voľné mesto pred vzdialenejším. „Tu stojíš" má navyše krúžok a lietadlo, preto ustupuje voľnému.
 */
export function ranks(cities, states, here) {
  const at = unit(cities[here].geo.lon, cities[here].geo.lat);
  return cities.map((c, i) => {
    if (i === here) return HERE;
    if (states[i] !== 'open') return states[i] === 'needFuel' ? 1 : c.needs ? SOFT : 0;
    const dot = unit(c.geo.lon, c.geo.lat).reduce((sum, v, n) => sum + v * at[n], 0);
    return 3 + 1 / (2 + Math.acos(clamp(dot, -1, 1)));
  });
}

// Každá značka dostane najväčšiu úroveň, pri ktorej sa jej plocha neprekrýva so susednou. Zo dvoch značiek ustúpi
// najprv tá s nižším `rank`; voľné mesto však neskončí ako bodka, kým sused ešte môže zmenšiť veľkú vlajku.
function fit(points, m, marks, gap) {
  const level = points.map((p) => p.top ?? 2);   // zamknuté mesto najviac malá vlajka
  const aside = (i) => !level[i] && (points[i].rank === HERE || points[i].rank === SOFT);
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = level[i], b = level[j];
        if ((!a && !b) || aside(i) || aside(j) || !cross(box(points[i], a, m, marks), box(points[j], b, m, marks), gap)) continue;
        const ri = points[i].rank || 0, rj = points[j].rank || 0;
        const [lo, hi] = ri <= rj ? [i, j] : [j, i];
        if (ri !== rj && level[lo] === 1 && level[hi] === 2 && points[lo].rank >= FREE) level[hi] = 1;
        else if (ri !== rj && level[lo]) level[lo] -= 1;
        else {
          if (a >= b) level[i] = a - 1;
          if (b >= a) level[j] = b - 1;
        }
        again = true;
      }
    }
  }
  points.forEach((p, i) => {   // vodné miesto dostane malú vlajku, keď sa zmestí; veľkú vlajku suseda zmenší, len ak mu to pomôže
    if (p.rank !== SOFT || level[i]) return;
    const mine = box(p, 1, m, marks), hit = points.map((q, j) => j).filter((j) => j !== i && cross(mine, box(points[j], level[j], m, marks), gap));
    if (!hit.every((j) => level[j] === 2 && !cross(mine, box(points[j], 1, m, marks), gap))) return;
    hit.forEach((j) => { level[j] = 1; });
    level[i] = 1;
  });
  return level;
}

/** Na ktorej strane mesta sedí odznak vodného miesta (true = vľavo); hit(vľavo, medzera) = niečo zakrýva. Od zakrytia
 *  uhne hneď, späť doprava ide až keď je tam miesta o gap viac, aby pri pomalom otáčaní nepreskakoval. */
export function seaSide(hit, wasLeft, gap) {
  const right = hit(false, 0), left = hit(true, 0);
  if (!wasLeft) return right && !left;
  return hit(false, gap) && !(left && !right);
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

/**
 * Priblíženie pri otvorení (herné px): zoom.open, alebo o toľko bližšie, aby mali vlajku všetky voľné mestá, ktoré
 * vtedy vidno, a podľa možnosti aj „tu stojíš" (najviac zoom.openMax); keď sa to nedá, aspoň najbližšie voľné. view = stred, k = herná jednotka v px.
 */
export function openZoom(cities, rank, view, k, w, h, zoom, marks) {
  const m = Math.max(k, marks.minPx / marks.dot);
  const inside = (p) => p.z > marks.limbTap && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
  const look = (z) => {
    const pts = cities.map((c) => project(c.geo, view, z * k, w, h));
    const seen = pts.map((p, i) => i).filter((i) => pts[i].z > marks.limbTap);
    const lv = levels(seen.map((i) => ({ ...pts[i], rank: rank[i], top: rank[i] > 0 ? 2 : 1 })), m, marks);
    return { flag: (i) => lv[seen.indexOf(i)] > 0, inside: (i) => inside(pts[i]) };
  };
  const free = cities.map((c, i) => i).filter((i) => rank[i] > HERE).sort((a, b) => rank[b] - rank[a]);
  const closest = free.find(look(zoom.open).inside);   // najbližšie voľné, ktoré pri bežnom priblížení vidno
  let all = null, nearest = null;
  for (let z = zoom.open; closest !== undefined && z <= zoom.openMax; z *= 1.08) {
    const s = look(z);
    if (free.filter(s.inside).every(s.flag)) {
      if (s.flag(rank.indexOf(HERE))) return z;
      all ??= z;
    }
    if (nearest === null && s.inside(closest) && s.flag(closest)) nearest = z;
  }
  return all ?? nearest ?? zoom.open;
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

// [lon, lat, Δlon, Δlat, …] × scale → [[lon, lat]…]
function points(flat, scale) {
  const out = [];
  for (let i = 0, x = 0, y = 0; i < flat.length; i += 2) {
    x += flat[i]; y += flat[i + 1];
    out.push([x / scale, y / scale]);
  }
  return out;
}

/** data/globe/land.json → [[obrys, diera…]], kruh = [[lon, lat]…]. */
export const decode = (land) => land.polys.map((poly) => poly.map((flat) => points(flat, land.scale)));
/** Ostrovčeky z data/globe/view.json → islands [[lon, lat, polomer°]] (v land.json sú primalé a chýbajú): zväčšené,
 * skoro okrúhle, pridané k rozkódovaným pevninám. rim = šírka pieskového okraja ako podiel polomeru (štvoruholníky
 * s kind 'desert'). Čítajú ich glóbus aj testy. */
export const withIslands = (polys, islands = [], rim = 0) => polys.concat(islands.flatMap(([lon, lat, r]) => {
  const ring = (k) => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2, far = r * k * (i % 2 ? 0.95 : 1.04);
    return [lon + far * Math.cos(a), lat + far * Math.sin(a)];
  });
  const inner = ring(1), outer = ring(1 + rim);
  const beach = inner.map((p, i) => Object.assign([[p, outer[i], outer[(i + 1) % 14], inner[(i + 1) % 14]]], { kind: 'desert' }));
  return [[inner], ...(rim ? beach : [])];
}));
/** data/globe/borders.json → [čiara], čiara = [[lon, lat]…]. */
export const decodeLines = (data) => data.lines.map((flat) => points(flat, data.scale));

/** Hodnota podľa priblíženia: body [x, y] zoradené podľa x, medzi nimi lineárne, mimo nich krajná. */
export function ramp(stops, x) {
  if (x <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [x0, y0] = stops[i - 1], [x1, y1] = stops[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return stops[stops.length - 1][1];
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
