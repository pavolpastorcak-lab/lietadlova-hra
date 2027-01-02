// Trasy z dvoch miest: vzdialenosť (haversine zo `geo`) a parametre letu zo stupňov `flights.byKm`.
// Počasie a vietor patria cieľu (destinations[].flightWeather / wind). Bratislava je dosiahnuteľná vždy.
import * as data from './data.js';

export const HOME = 'bts';
const R = 6371;
const rad = (x) => (x * Math.PI) / 180;

// Vzdialenosť medzi dvoma mestami v km, zaokrúhlená na 10.
export function km(a, b) {
  const p = data.destination(a), q = data.destination(b);
  if (!p || !q || !p.geo || !q.geo) return 0;
  const dLat = rad(q.geo.lat - p.geo.lat), dLon = rad(q.geo.lon - p.geo.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(p.geo.lat)) * Math.cos(rad(q.geo.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round((2 * R * Math.asin(Math.sqrt(h))) / 10) * 10;
}

// Vodné mesto (needs) je len cieľ: nikdy nie je najbližšie mesto ani zastávka, suché trasy ho nevidia.
// Smie tam lietadlo `plane` (záznam z planes.json) vôbec letieť? `closed` = zatiaľ nikto. `needs` (Maldivy: "water") =
// len lietadlo s touto vlastnosťou. Inak mesto nie je cieľ, zastávka ani najbližšie mesto. Bez lietadla = obyčajné.
export function flyable(id, plane) {
  const d = data.destination(id);
  return !d?.closed && (!d?.needs || !!plane?.[d.needs]);
}

// Dosiahnuteľné z `from` s doletom `range` (Bratislava vždy).
export function reachable(from, to, range, plane) {
  return to === HOME || (flyable(to, plane) && km(from, to) <= range);
}

// Úsek, ktorý sa smie letieť: v dolete, domov a do najbližšieho mesta vždy.
export const legal = (from, to, range, plane) => from !== to && (reachable(from, to, range, plane) || to === nearest(from, plane));

// Koľko km paliva stojí let: domov nič, inak vzdialenosť, najviac plná nádrž (najbližšie mesto môže byť za doletom).
export const legCost = (a, b, range) => (b === HOME ? 0 : Math.min(km(a, b), range));

// Koľko km musí byť v nádrži na úsek i uloženej trasy (legCost); null = úsek sa letieť nesmie.
// ranges = dolety lietadla po dnešný stupeň (posledný platí). Dlhší je len skrátený posledný úsek (treba plnú nádrž),
// a to len na trase, ktorú plan() pri niektorom z doletov sám ponúkne.
export function legFuel(route, i, ranges, plane) {
  const a = route[i], b = route[i + 1], range = ranges[ranges.length - 1];
  if (legal(a, b, range, plane)) return legCost(a, b, range);
  const max = data.get('economy').trip.maxStops;
  return i === 1 && route.length === 3 && offered(route, ranges, max, plane) ? range : null;
}

// Výber mesta sa pýta na ten istý úsek pri každom cieli: výsledok sa pamätá, trasy sa nerátajú dookola.
const known = new Map();
function offered(route, ranges, max, plane) {
  const key = `${route}|${ranges}|${max}|${plane?.id}`;
  if (!known.has(key)) known.set(key, ranges.some((r) => String(plan(route[0], r, max, plane).get(route[route.length - 1])) === String(route)));
  return known.get(key);
}

// Dve zastávky a cieľ je najbližšie mesto druhej (posledný krátky skok): druhá sa vynechá a z prvej sa letí rovno do
// cieľa, aj keď je to ďalej ako dolet (vtedy treba plnú nádrž).
const skipFree = (way, plane) => (way.length === 4 && nearest(way[2], plane) === way[3] ? [way[0], way[1], way[3]] : way);

// Trasy z mesta `from` do všetkých miest, kam sa dá dostať s najviac `maxStops` zastávkami: Map id → [from, …zastávky, id].
// Najmenej zastávok, z nich najmenej km, pri zhode poradie v dátach. Po vrstvách: k mestu s n úsekmi vedie najkratšia
// trasa cez mesto, ktoré je najmenej n − 1 úsekov ďaleko. Hotová trasa prejde ešte cez skipFree.
export function plan(from, range, maxStops, plane) {
  const ids = data.get('destinations').filter((d) => flyable(d.id, plane)).map((d) => d.id), found = new Map();
  let layer = new Map([[from, { len: 0, route: [from] }]]);
  for (let legs = 1; legs <= maxStops + 1 && layer.size; legs++) {
    const next = new Map();
    for (const [a, { len, route }] of layer) {
      if (a !== from && data.destination(a).needs) continue;   // z vodného mesta sa ďalej nepokračuje
      const close = nearest(a, plane);
      for (const b of ids) {
        if (b === from || found.has(b) || layer.has(b) || !(b === close || reachable(a, b, range, plane))) continue;
        const sum = len + km(a, b);
        if (!next.has(b) || sum < next.get(b).len) next.set(b, { len: sum, route: [...route, b] });
      }
    }
    layer = new Map(ids.filter((id) => next.has(id)).map((id) => [id, next.get(id)]));
    layer.forEach((v, id) => found.set(id, v.route));
  }
  found.forEach((way, id) => found.set(id, skipFree(way, plane)));
  return found;
}

// Najbližšie mesto od `from` (iné než `from`); pri rovnosti prvé v dátach.
export function nearest(from, plane) {
  let best = null, bd = Infinity;
  data.get('destinations').forEach((d) => {
    if (d.id === from || d.needs || !flyable(d.id, plane)) return;
    const k = km(from, d.id);
    if (k < bd) { bd = k; best = d.id; }
  });
  return best;
}

// Parametre letu v tvare, aký čaká Flight: base + stupeň podľa km + počasie cieľa + from, to, km.
// engine = násobič času letu z motora (1 = základ). Časy (durationSec, every, stormCloudEvery, wind.every a
// wind.durationSec, faces.recoverSec) sa vynásobia, speed vydelí: počet prekážok a hviezd na let ostane rovnaký.
export function flight(from, to, engine = 1) {
  const f = data.get('flights');
  const a = from || HOME;
  const d = km(a, to);
  const tier = f.byKm.find((t) => t.upTo === undefined || d <= t.upTo);
  const dest = data.destination(to) || {};
  const { upTo, ...tierData } = tier;
  const out = { ...f.base, ...tierData, from: a, to, km: d };
  if (dest.flightWeather) out.weather = dest.flightWeather;
  if (dest.wind) out.wind = dest.wind;
  return engine === 1 ? out : applyEngine(out, engine);
}

function applyEngine(o, v) {
  const r = { ...o, durationSec: o.durationSec * v, speed: o.speed / v };
  r.obstacles = o.obstacles.map((x) => ({ ...x, every: x.every * v }));
  r.stars = { ...o.stars, every: o.stars.every * v };
  if (o.faces) r.faces = { ...o.faces, recoverSec: o.faces.recoverSec * v };
  if (o.weather) r.weather = { ...o.weather, stormCloudEvery: o.weather.stormCloudEvery * v };
  if (o.wind) r.wind = { ...o.wind, every: o.wind.every * v, durationSec: o.wind.durationSec * v };
  return r;
}
