// Trasa letu na glóbuse bez Three: oblúk po úsekoch, pohľad, v ktorom ho vidno celý, a značky počas výberu.
// Trasa = zoznam miest [štart, …zastávky, cieľ]. Vzhľad a rozmery: data/globe/view.json → route.
import { RAD, clamp, unit, turn, project, box, levels } from './math.js';

const W = 1280, H = 800;   // herné súradnice (ui/hudParts.js)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const size = (a) => Math.hypot(...a);

/**
 * Úsek a → b po najkratšej ceste po guli: { angle, at(t) → { ground, air } }, t 0..1, body na jednotkovej guli.
 * ground leží na zemi. air sa dvíha a nakláňa na stálu stranu (sever): kamera hľadí kolmo na stred trasy a čisto
 * zvislý oblúk by vyzeral ako priamka. Pri protiľahlých bodoch (najkratších ciest je nekonečne veľa) ide cez sever.
 */
export function leg(from, to, R) {
  const a = unit(from.lon, from.lat), b = unit(to.lon, to.lat);
  let n = cross(a, b);
  if (size(n) < 1e-6) n = cross(a, [0, 1, 0]);
  if (size(n) < 1e-6) n = [1, 0, 0];
  const len = size(n);
  n = n.map((v) => v / len);
  const angle = Math.abs(Math.atan2(dot(cross(a, b), n), dot(a, b)));
  const side = cross(n, a), up = n[1] > 1e-6 || (n[1] > -1e-6 && n[0] > 0) ? 1 : -1;
  const bend = Math.min(angle, R.maxBend);
  return {
    angle,
    at(t) {
      const c = Math.cos(angle * t), s = Math.sin(angle * t), h = bend * Math.sin(Math.PI * t);
      const ground = a.map((v, i) => v * c + side[i] * s);
      return { ground, air: ground.map((v, i) => v * (1 + h * R.height) + n[i] * up * h * R.lean) };
    },
  };
}

/** Úseky trasy; stops = polohy miest { lon, lat } v poradí letu. */
export const track = (stops, R) => stops.slice(1).map((to, i) => leg(stops[i], to, R));

/** Body úsekov na obrazovke ({ x, y } v px, z v polomeroch gule k divákovi). grow 0..1 = koľko trasy je už nakreslenej. */
export function trace(legs, view, s, w, h, steps, grow = 1) {
  const put = (u) => { const [x, y, z] = turn(u, view); return { x: w / 2 + x * s, y: h / 2 - y * s, z }; };
  return legs.map((one, i) => {
    const part = clamp(grow * legs.length - i, 0, 1), out = { ground: [], air: [] };
    for (let k = 0; part > 0 && k <= steps; k++) {
      const p = one.at((part * k) / steps);
      out.ground.push(put(p.ground));
      out.air.push(put(p.air));
    }
    return out;
  });
}

const FIT_STEPS = 24, CLOSER = 1.06;

/**
 * Pohľad { view, z } na celú trasu: čo najbližšie (od zoom.open), aby oblúk, malé vlajky miest a lietadlo pod štartom
 * ostali vo voľnej ploche route.area (mimo HUD a tlačidla). Keď by sa vlajky blízkych miest prekryli, ide bližšie.
 * Trasu cez väčšinu gule naraz nevidno: vtedy celá guľa natočená tak, aby bolo vidno cieľ.
 */
export function routeView(stops, w, h, cfg, lim, zMax) {
  const { route: R, zoom, markers: M, plane: P } = cfg;
  const k = Math.min(w / W, h / H), m = Math.max(k, M.minPx / M.dot);
  const left = (w - W * k) / 2, top = (h - H * k) / 2, [ax, ay, bx, by] = R.area;
  const area = { x: left + ((ax + bx) / 2) * k, y: top + ((ay + by) / 2) * k, w: (bx - ax) * k, h: (by - ay) * k };
  const legs = track(stops, R), pad = (R.width / 2 + R.edge) * k;
  const geo = ([x, y, z]) => ({ lon: Math.atan2(x, z) / RAD, lat: clamp(Math.asin(clamp(y / Math.hypot(x, y, z), -1, 1)) / RAD, lim.latMin, lim.latMax) });
  const total = legs.reduce((sum, l) => sum + l.angle, 0);
  const along = (part) => {   // bod v danej časti celej dĺžky trasy
    let rest = part * total, i = 0;
    while (i < legs.length - 1 && rest > legs[i].angle) rest -= legs[i++].angle;
    return geo(legs[i].at(legs[i].angle ? clamp(rest / legs[i].angle, 0, 1) : 0).ground);
  };

  let last = null;   // pohľad z posledného pokusu: vycentrovaný na trasu, aj keď sa celá do plochy nezmestila
  const fit = (z) => {
    const s = z * k, far = clamp(z / zoom.open, M.farScale, 1), below = (P.below + P.length / 2) * far;
    let view = along(0.5);
    for (let i = 0; i < 8; i++) {
      const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      const add = (x0, x1, y0, y1) => { b.x0 = Math.min(b.x0, x0); b.x1 = Math.max(b.x1, x1); b.y0 = Math.min(b.y0, y0); b.y1 = Math.max(b.y1, y1); };
      trace(legs, view, s, w, h, FIT_STEPS).forEach((l) => l.air.forEach((p) => add(p.x - pad, p.x + pad, p.y - pad, p.y + pad)));
      const pts = stops.map((g) => project(g, view, s, w, h));
      pts.forEach((p, n) => { const c = box(p, 1, m, M); add(c.x0, c.x1, c.y0, n ? c.y1 : Math.max(c.y1, p.y + below * m)); });
      const dx = (b.x0 + b.x1) / 2 - area.x, dy = (b.y0 + b.y1) / 2 - area.y;
      const room = Math.abs(dx) + (b.x1 - b.x0) / 2 <= area.w / 2 && Math.abs(dy) + (b.y1 - b.y0) / 2 <= area.h / 2;
      if (room && pts.every((p) => p.z > M.limbTap)) return { view, z, flags: stopLevels(pts, m, M).every((l) => l > 0) };
      view = { lon: view.lon + dx / s / RAD / Math.max(cfg.control.minCos, Math.cos(view.lat * RAD)), lat: clamp(view.lat - dy / s / RAD, lim.latMin, lim.latMax) };
    }
    last = view;
    return null;
  };

  let best = null;
  for (let z = Math.min(zoom.open, zMax); !best && z > zoom.globe; z = Math.max(zoom.globe, z / CLOSER)) best = fit(z);
  best ??= fit(zoom.globe);
  if (!best) {   // nezmestí sa o kúsok (Nairobi – Nuuk): vycentrovaná, keď sú vidno všetky zastávky; inak k cieľu
    const seen = stops.every((g) => project(g, last, zoom.globe * k, w, h).z > M.limbTap);
    return { view: seen ? last : along(Math.max(0.5, 1 - (60 * RAD) / (total || 1))), z: zoom.globe };
  }
  for (let z = best.z; !best.flags && z < zMax;) {
    z = Math.min(zMax, z * CLOSER);
    const next = fit(z);
    if (!next) break;
    best = next;
  }
  return { view: best.view, z: best.z };
}

const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Miesta trasy: cieľ má vždy malú vlajku, ostatné len kým sa s ním (a medzi sebou) neprekryjú, inak bodku. */
function stopLevels(pts, m, M) {
  const taken = [], out = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const b = box(pts[i], 1, m, M);
    out[i] = taken.some((o) => meet(o, b)) ? 0 : 1;
    if (out[i]) taken.push(b);
  }
  return out;
}

/**
 * Veľkosti značiek počas výberu (všetky mestá, null = skryté). stops = indexy miest trasy: majú prednosť. Ostatné
 * najviac malá vlajka, tesne pri oblúku bodka. Mesto sa skryje, keď by aj bodka zasahovala do vlajky trasy alebo ležala
 * na oblúku (vyzerala by ako zastávka).
 * seen = indexy na privrátenej strane, line = body oblúka na obrazovke, prev = veľkosti z minulej snímky.
 */
export function routeLevels(pts, seen, stops, line, m, M, prev, pad) {
  const SPOT = 20 * m;   // polomer nakreslenej bodky (ui/globe/marks.js)
  const out = pts.map(() => null);
  const mine = stops.filter((i) => seen.includes(i)), rest = seen.filter((i) => !stops.includes(i));
  stopLevels(mine.map((i) => pts[i]), m, M).forEach((l, n) => { out[mine[n]] = l; });
  const flags = mine.map((i) => box(pts[i], out[i], m, M));
  levels(rest.map((i) => ({ ...pts[i], top: 1 })), m, M, rest.map((i) => prev[i])).forEach((l, n) => {
    const i = rest[n];
    const small = box(pts[i], 1, m, M);
    const onLine = line.some((p) => p.x > small.x0 - pad && p.x < small.x1 + pad && p.y > small.y0 - pad && p.y < small.y1 + pad);
    const free = (level) => !flags.some((f) => meet(f, box(pts[i], level, m, M)));
    const stop = line.some((p) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y) < SPOT + pad);
    out[i] = l && !onLine && free(1) ? 1 : !stop && free(0) ? 0 : null;
  });
  return out;
}
