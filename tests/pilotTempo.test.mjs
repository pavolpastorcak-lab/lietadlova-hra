// Tempo hry (S2): 600 letov odohraných skutočnými save/economy/routes/trip/album, vymyslený je len hráč.
// Tvrdo stráži úrovne pilota; zbierky a lietadlá iba vypíše (ich prahy a ceny ladí S4).
// Spustenie: node tests/pilotTempo.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.location = { search: '' };
console.warn = () => {};
const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, economy, routes, trip, album] = await Promise.all(['data', 'save', 'economy', 'routes', 'trip', 'album'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const { collections, tiers } = json('souvenirs');

const FLIGHTS = 600, RESERVE = 40;   // toľko mincí si hráč nechá na palivo
const rng = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const binom = (r, n, p) => Array.from({ length: n }, () => (r() < p ? 1 : 0)).reduce((a, b) => a + b, 0);

// Nákup: najlacnejšia vec, alebo (saver) šetrí na ďalšie lietadlo.
function shop(saver, ev) {
  for (;;) {
    const s = save.get(), plane = economy.activePlane(), opts = [];
    for (const kind of ['capacity', 'range', 'engine']) {
      const i = economy.upgradeInfo(plane, kind);
      if (!i.maxed) opts.push({ cost: i.cost, buy: () => economy.buyUpgrade(plane, kind) });
    }
    const next = all.planes.find((x) => !s.owned.includes(x.id));
    if (next) opts.push({ cost: next.cost, plane: next.id, buy: () => economy.buyPlane(next.id) });
    opts.sort((a, b) => a.cost - b.cost);
    const pick = saver && next ? opts.find((o) => o.plane) : opts[0];
    if (!pick || s.coins < pick.cost + RESERVE) return;
    pick.buy();
    if (pick.plane) ev.plane[pick.plane] = ev.flights;
  }
}

// Ďalší úsek: dokončí rozletenú cestu, inak vyberie mesto (zberateľ to, kde bol najmenej).
function depart(r, collect) {
  const s = save.get(), plane = economy.activePlane();
  if (trip.step()) {
    if (trip.step().state === 'fuel') economy.refuel(plane, trip.need());
    const leg = trip.leg();
    if (leg) return leg;
    trip.drop();
  }
  const options = trip.options(plane);
  let list = all.destinations.map((d, i) => ({ id: d.id, ...options[i] })).filter((x) => x.id !== s.location && x.route
    && (x.state === 'open' || (x.state === 'needFuel' && (x.route[1] === routes.nearest(s.location) || s.coins >= economy.fuelInfo(plane).coinsToFill))));
  if (r() < collect) {
    const seen = (x) => (x.id === 'bts' ? 99 : album.count(s.album, x.id));
    const min = Math.min(...list.map(seen));
    list = list.filter((x) => seen(x) === min);
    const legs = Math.min(...list.map((x) => x.route.length));
    list = list.filter((x) => x.route.length === legs);
  }
  const to = list[Math.floor(r() * list.length)];
  if (to.state === 'needFuel') economy.refuel(plane, trip.need());   // bez mincí aspoň po najbližšie mesto
  const passengers = plane.capacity[s.planes[plane.id].capacity].value;
  return trip.depart({ from: s.location, to: to.route[1], passengers, smiles: binom(r, passengers, 0.9), ...(to.route.length > 2 ? { route: to.route } : {}) });
}

function play({ collect, saver }, seed) {
  const r = rng(seed);
  store = new Map();
  save.lockWrites(false);
  save.load(all);
  const ev = { flights: 0, levels: [], decor: [], plane: {}, shelf: {} };
  while (ev.flights < FLIGHTS) {
    const leg = depart(r, collect);
    const f = routes.flight(leg.from, leg.to, economy.engineValue(economy.activePlane()));
    const spawned = Math.floor(f.durationSec / f.stars.every);
    const stars = Math.round((spawned + Math.floor(spawned / 3) * 2) * (0.5 + r() * 0.3));
    assert.ok(trip.land({ ...leg, smiles: (leg.smiles || 0) + binom(r, leg.passengers, 0.7), stars }), `${leg.from} → ${leg.to}`);
    const got = trip.settle(r() < 0.6);
    ev.flights += 1;
    for (let l = got.pilot.from.level; l < got.pilot.level; l++) ev.levels.push(ev.flights);
    ev.decor.push(...got.pilot.decor);
    for (const c of collections) {
      for (let k = 1; k <= album.shelfTier(save.get().album, c.cities, tiers); k++) ev.shelf[`${c.id}${k}`] ??= ev.flights;
    }
    shop(saver, ev);
  }
  return ev;
}

const median = (a) => {
  const b = a.filter((v) => v !== undefined).sort((x, y) => x - y);
  return b.length ? b[Math.floor(b.length / 2)] : 'nikdy';
};
const PROFILES = [{ name: 'hľadá nové mestá, kupuje najlacnejšie', collect: 0.7, saver: false },
  { name: 'lieta náhodne, šetrí na lietadlo', collect: 0.2, saver: true }];

let levels = null;
for (const profile of PROFILES) {
  const runs = [1, 2, 3].map((seed) => play(profile, seed));
  // Úrovne od hráča nezávisia: rátajú sa len lety.
  for (const run of runs) {
    levels ??= run.levels;
    assert.deepEqual(run.levels, levels, profile.name);
    assert.equal(run.decor.length, run.levels.length, 'za každý postup jedna ozdoba');
  }
  const nth = (k, at) => median(runs.map((e) => collections.map((c) => e.shelf[`${c.id}${k}`]).filter(Boolean).sort((a, b) => a - b)[at]));
  console.log(`\n${profile.name} (${FLIGHTS} letov, medián z ${runs.length} behov):`);
  console.log(`  lietadlá po letoch: ${all.planes.slice(1).map((p) => `${p.id} ${median(runs.map((e) => e.plane[p.id]))}`).join(', ')}`);
  for (let k = 1; k <= tiers.length; k++) console.log(`  zbierky stupňa ${k}: prvá po ${nth(k, 0)}, všetkých ${collections.length} po ${nth(k, collections.length - 1)}`);
}

// Tvrdé hranice úrovní.
const gaps = levels.map((at, i) => at - (levels[i - 1] || 0));
const until = (n) => levels.filter((at) => at <= n).length + 1;   // číslo na odznaku po n letoch
assert.equal(levels[0], 2, 'prvá úroveň po 2 letoch');
assert.ok(Math.max(...gaps) <= 8, 'medzera najviac 8 letov');
assert.ok(FLIGHTS - levels.at(-1) < 8);
assert.ok(until(480) >= 60 && until(480) <= 65, `po 480 letoch odznak ${until(480)}`);
console.log(`\nodznak (po koľkých letoch): ${[2, 3, 4, 5, 8, 10, 20, 30, 40, 50, 63].map((n) => `${n}→${levels[n - 2]}`).join(', ')}`);
console.log(`po 480 letoch: odznak ${until(480)}\npilotTempo: OK`);
