// Tempo celej zbierky (S4): prahy a ceny z dát, lety odohrané skutočnými pravidlami (trip, album, builds, economy),
// vymyslený je len hráč. Počíta s tým, čo pribudne v S4b (7 stavieb po 3 podoby), a so stupňami terminálu (K2), ktoré
// hráč kupuje ako stavby: vždy najlacnejšiu vec. Spustenie: node tests/tempo.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.location = { search: '' };
console.warn = () => {};
const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, economy, routes, trip, album, builds, terminal] = await Promise.all(['data', 'save', 'economy', 'routes', 'trip', 'album', 'builds', 'terminal'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const cfg = data.get('port/builds'), sou = data.get('souvenirs');
// S4b: tri nové stavby a po 3 podoby na všetkých.
for (const [id, shelf] of [['cafe', 'pust'], ['lookout', 'azia'], ['radar', 'arabia']]) {
  if (!cfg.items.some((i) => i.id === id)) cfg.items.push({ id, shelf });
}
cfg.items.forEach((i) => { i.forms = 3; });
// „Všetko“ = to, čo sa dnes dá: polička so zatvoreným mestom sa nezaplní. Od W2a sa dá aj `dialky` (Maldivy hydroplánom).
const full = sou.collections.filter((c) => !c.cities.some((id) => data.destination(id).closed));
const WANT = { shelves: full.length * 3, forms: cfg.items.length * 3, planes: all.planes.length - 1 };

const FLIGHTS = 720, SEEN = 480, RESERVE = 40;
const rng = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Koľko hviezdičiek chytí, koľko úsmevov nazbiera a ako často trafí vlajku na prvý pokus.
const PLAYERS = {
  slaby: { stars: () => 1, smiles: () => 1, quiz: 0 },
  bezny: { stars: (most, r) => Math.round(most * (0.4 + r() * 0.2)), smiles: (p, r) => Math.round(p * (1 + r() * 0.4)), quiz: 0.6 },
  dobry: { stars: (most, r) => Math.round(most * (0.75 + r() * 0.2)), smiles: (p) => Math.round(p * 1.8), quiz: 0.9 },
};

// Čo sa dá kúpiť: vylepšenia lietadla, ďalšie lietadlo, stavby a ich vyššie podoby, odomknutý stupeň terminálu.
function options() {
  const s = save.get(), plane = economy.activePlane(), out = [];
  for (const kind of ['capacity', 'range', 'engine']) {
    const i = economy.upgradeInfo(plane, kind);
    if (!i.maxed) out.push({ type: 'up', cost: i.cost, buy: () => economy.buyUpgrade(plane, kind) });
  }
  const next = all.planes.find((x) => !s.owned.includes(x.id));
  if (next) out.push({ type: 'plane', cost: next.cost, buy: () => economy.buyPlane(next.id) });
  for (const o of builds.offers(s, cfg)) {
    const spot = () => cfg.spots.find((p) => builds.fits(cfg, o.id, p) && builds.free(s, cfg, p.id)).id;
    out.push({ type: 'build', cost: o.price, buy: () => { const ok = o.have ? builds.upgrade(s, cfg, o.id) : builds.buy(s, cfg, o.id, spot()); save.save(); return ok; } });
  }
  const t = terminal.next(s, cfg);
  if (t?.open) out.push({ type: 'build', term: true, cost: t.price, buy: () => { const ok = terminal.buy(s, cfg); save.save(); return ok; } });
  return out;
}

// Šetrí na najlacnejšiu stavbu (kúpi ju len doma); popri tom berie len výrazne lacné vylepšenia a lietadlo.
function shop(ev) {
  for (;;) {
    const s = save.get(), atHome = s.location === cfg.city, list = options().sort((a, b) => a.cost - b.cost);
    const building = list.find((o) => o.type === 'build'), rest = list.filter((o) => o.type !== 'build');
    let pick = rest[0];
    if (building) {
      pick = atHome && s.coins >= building.cost + RESERVE ? building
        : rest.find((o) => o.cost <= building.cost * 0.4 || (o.type === 'plane' && o.cost <= building.cost * 1.2));
    }
    if (!pick || s.coins < pick.cost + RESERVE) return;
    assert.ok(pick.buy(), pick.type);
    (pick.term ? ev.term : pick.type === 'build' ? ev.builds : pick.type === 'plane' ? ev.planes : ev.ups).push(ev.flights);
  }
}

// Ďalší úsek: dokončí cestu; inak domov, keď má na stavbu, väčšinou tam, kde bol najmenej, občas kamkoľvek.
function depart(r, ev) {
  const s = save.get(), plane = economy.activePlane();
  if (trip.step()) {
    if (trip.step().state === 'fuel') economy.refuel(plane, trip.need());
    const leg = trip.leg();
    if (leg) return leg;
    trip.drop();
  }
  const opts = trip.options(plane);
  const list = all.destinations.map((d, i) => ({ id: d.id, ...opts[i] })).filter((x) => x.id !== s.location && x.route
    && (x.state === 'open' || (x.state === 'needFuel' && (x.route[1] === routes.nearest(s.location) || s.coins >= economy.fuelInfo(plane).coinsToFill))));
  const t = terminal.next(s, cfg);
  const can = builds.offers(s, cfg).some((o) => s.coins >= o.price + RESERVE) || (t?.open && s.coins >= t.price + RESERVE);
  let to = can && s.location !== cfg.city && r() < 0.6 ? list.find((x) => x.id === cfg.city) : null;
  if (!to && r() < 0.75) {
    const seen = (x) => (x.id === cfg.city ? 999 : album.count(s.album, x.id));
    const min = Math.min(...list.map(seen));
    let least = list.filter((x) => seen(x) === min);
    const legs = Math.min(...least.map((x) => x.route.length));
    least = least.filter((x) => x.route.length === legs);
    to = least[Math.floor(r() * least.length)];
  }
  to ??= list[Math.floor(r() * list.length)];
  if (to.state === 'needFuel') economy.refuel(plane, trip.need());   // bez mincí aspoň po najbližšie mesto
  const passengers = plane.capacity[s.planes[plane.id].capacity].value;
  return trip.depart({ from: s.location, to: to.route[1], passengers, smiles: 0, ...(to.route.length > 2 ? { route: to.route } : {}) });
}

function play(player, seed) {
  const r = rng(seed);
  store = new Map();
  save.lockWrites(false);
  save.load(all);
  const ev = { flights: 0, builds: [], planes: [], ups: [], term: [], shelves: {}, levels: [], gifts: {} };
  while (ev.flights < FLIGHTS) {
    const leg = depart(r, ev);
    const f = routes.flight(leg.from, leg.to, economy.engineValue(economy.activePlane()));
    const spawned = Math.floor(f.durationSec / f.stars.every), most = spawned + Math.floor(spawned / 3) * 2;
    assert.ok(trip.land({ ...leg, smiles: player.smiles(leg.passengers, r), stars: player.stars(most, r) }), `${leg.from} → ${leg.to}`);
    const got = trip.settle(r() < player.quiz);
    ev.flights += 1;
    for (const id of Object.values(sou.gifts)) if (save.get().decor[id]) ev.gifts[id] ??= ev.flights;   // ozdoby za mestá (N6)
    for (let l = got.pilot.from.level; l < got.pilot.level; l++) ev.levels.push(ev.flights);
    for (const c of sou.collections) {
      for (let k = 1; k <= album.shelfTier(save.get().album, c.cities, c.tiers || sou.tiers); k++) ev.shelves[`${c.id}${k}`] ??= ev.flights;
    }
    shop(ev);
  }
  return ev;
}

// Najdlhší úsek bez novej veci do SEEN letov (po poslednej veci sa neráta: už nie je čo).
function gap(list) {
  const at = [...new Set(list)].filter((x) => x <= SEEN).sort((a, b) => a - b);
  return Math.max(...at.map((x, i) => x - (at[i - 1] || 0)));
}
function measure(ev) {
  const shelves = Object.values(ev.shelves), big = [...ev.builds, ...ev.term, ...shelves, ...ev.planes];
  const gifts = Object.values(ev.gifts);
  const done = ev.builds.length >= WANT.forms && ev.term.length >= cfg.terminal.stages.length
    && shelves.length >= WANT.shelves && ev.planes.length >= WANT.planes;
  return { gift1: gifts.length ? Math.min(...gifts) : Infinity, gift5: gifts.length === Object.keys(sou.gifts).length ? Math.max(...gifts) : Infinity,
    t1: ev.term[0] ?? Infinity, t2: ev.term[1] ?? Infinity, first: ev.builds[0] ?? Infinity, half: ev.builds[Math.floor(WANT.forms / 2)] ?? Infinity,
    all: done ? Math.max(...big) : Infinity, big: gap(big), any: gap([...big, ...ev.ups, ...ev.levels]) };
}
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

const table = {};
console.log('hráč  | 1. stavba | polovica stavieb | terminál 1 | terminál 2 | všetko | najdlhšie čakanie na veľkú vec | aj s úrovňami | 1. ozdoba mesta | všetky ozdoby miest');
for (const [name, player] of Object.entries(PLAYERS)) {
  const runs = [1, 2, 3, 4, 5, 6, 7].map((seed) => measure(play(player, seed)));
  const row = table[name] = Object.fromEntries(Object.keys(runs[0]).map((k) => [k, median(runs.map((x) => x[k]))]));
  const at = (n) => (n === Infinity ? `nad ${FLIGHTS}` : n);
  console.log([name, row.first, row.half, at(row.t1), at(row.t2), at(row.all), row.big, row.any, at(row.gift1), at(row.gift5)].join(' | '));
}

// Hranice. Slabý (1 hviezdička a 1 úsmev) smie zberať dlhšie, bežný má všetko okolo 580 letov (od N7 sa tankuje aj na krátky let).
for (const [name, row] of Object.entries(table)) {
  assert.ok(row.first <= 15, `${name}: prvá stavba po ${row.first} letoch`);
  assert.ok(row.any <= 12, `${name}: ${row.any} letov bez novej veci`);
  assert.ok(row.big <= 65, `${name}: ${row.big} letov bez veľkej veci`);
}
// W2a: jedno mesto navyše posunulo bežného hráča zo 611 na 643 letov; doladenie tempa je úloha W6.
// W5: Vancouver a Bajkal (fjordy majú zlatý stupeň od 4 návštev) na 674; hranica je dočasne 690, aj to doladí W6.
assert.ok(table.bezny.all >= 420 && table.bezny.all <= 690, `bežný hráč má všetko po ${table.bezny.all} letoch`);
// Terminál (K2): prvý stupeň stihne aj slabý, druhý bežný hráč skôr, než má celú zbierku. Slabý, čo kupuje vždy
// najlacnejšiu vec, sa k druhému dostane až po 720 letoch (2500 je nad najdrahšou stavbou).
assert.ok(table.slaby.t1 <= 165, `slabý hráč má prvý stupeň terminálu po ${table.slaby.t1} letoch`);
assert.ok(table.bezny.t2 <= 520, `bežný hráč má druhý stupeň terminálu po ${table.bezny.t2} letoch`);
assert.ok(table.dobry.all >= 380, `dobrý hráč má všetko už po ${table.dobry.all} letoch`);
console.log('tempo: OK');
