// Hydroplán (W1): dáta, pravidlo „kam len s plavákmi“, hláška, save 11 → 12 s celým postupom, záloha a model.
// Spustenie: node tests/hydro.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
globalThis.location = { search: '' };
console.warn = () => {};

const json = (key) => JSON.parse(readFileSync(new URL(`../data/${key}.json`, import.meta.url)));
const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, economy, routes, backup] = await Promise.all(['data', 'save', 'economy', 'routes', 'backup'].map(load));
data.collect({ cache: { json: { get: json } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const planes = all.planes, [zelene, modre, cervene, hydro] = planes;
const mle = data.destination('mle'), stops = all.economy.trip.maxStops;
const top = (p) => p.range.at(-1).value;

// 1) Dáta: štvrté lietadlo, jediné s plavákmi, sedadlá 8/10/12, dolet 2600/3200/4000.
assert.deepEqual(planes.map((p) => p.id), ['zelene', 'modre', 'cervene', 'hydro']);
assert.deepEqual(planes.filter((p) => p.water).map((p) => p.id), ['hydro']);
assert.deepEqual([hydro.cost, hydro.capacity.map((c) => c.value), hydro.range.map((r) => r.value)], [5000, [8, 10, 12], [2600, 3200, 4000]]);
assert.ok(json('parent').planeNames.hydro && json('port/landing').visitor.byPlane.hydro);

// 2) Vodné miesta (Maldivy, od W3 aj Bled a Loch Ness) dosiahne len hydroplán a ostatné trasy ich otvorenie nemení
// (porovnanie so zatvorenými).
assert.deepEqual([mle.needs, mle.closed, mle.needVoice], ['water', undefined, 'need_water']);
const wet = all.destinations.filter((d) => d.needs), isWet = (id) => wet.some((d) => d.id === id);
assert.deepEqual(wet.map((d) => d.id), ['mle', 'bled', 'ness', 'gei', 'vik', 'van', 'baj']);
wet.forEach((d) => { d.closed = true; });
assert.deepEqual(planes.map((p) => routes.flyable('mle', p)), [false, false, false, false]);
const ids = all.destinations.map((d) => d.id);
const ways = () => planes.flatMap((p) => p.range.flatMap((r) => ids.map((from) =>
  [...routes.plan(from, r.value, stops, p).entries()].filter(([to]) => !isWet(to)).map(([to, way]) => `${p.id}:${r.value}:${from}>${to}=${way}`).join())));
const before = ways();
wet.forEach((d) => { delete d.closed; });
assert.deepEqual(planes.map((p) => routes.flyable('mle', p)), [false, false, false, true]);
assert.equal(routes.plan('sll', top(cervene), stops, cervene).has('mle'), false);
assert.deepEqual(routes.plan('sll', hydro.range[0].value, stops, hydro).get('mle'), ['sll', 'mle'], 'zo Salály hneď po kúpe');
assert.equal(ids.some((from) => routes.plan(from, top(cervene), stops, cervene).has('mle')), false);
assert.deepEqual(ways(), before, 'ostatné trasy otvorenie vodných miest nemení');

// 3) Save 11 s celým postupom, presne ako ho zapisuje v107: po načítaní je iná len verzia a pribudne prázdny hydroplán.
const cities = ids.filter((id) => !isWet(id));
const full = {
  saveVersion: 11, coins: 4321,
  planes: { zelene: { capacity: 2, range: 5, engine: 1 }, modre: { capacity: 2, range: 2, engine: 1 }, cervene: { capacity: 2, range: 2, engine: 1 } },
  activePlane: 'cervene', owned: ['zelene', 'modre', 'cervene'], unlocked: cities, location: 'dxb', fuel: 1700,
  bestStars: { 'bts-lon': 7, 'tbs-dxb': 5 },
  trip: { route: ['bts', 'tbs', 'dxb', 'sll'], at: 2, plane: 'cervene', passengers: 12, smiles: 9 },
  due: { from: 'tbs', to: 'dxb', passengers: 12, smiles: 9, stars: 2 },
  album: { visits: Object.fromEntries(cities.map((id, i) => [id, 1 + (i % 7)])), kept: Object.fromEntries(cities.map((id, i) => [id, 1 + (i % 3)])) },
  pilot: { level: 9, step: 2 }, decor: { lampa: 3, strom: 1 },
  build: { open: { bridge: 3, lot2: 3, lights: 2, fire: 1 }, got: { bridge: 2, lot2: 3 }, spots: { bridge: 'bridge', lot2: 'lot2', b1: 'fire' } },
  terminal: 2,
};
const copy = () => structuredClone(full);
const zero = { capacity: 0, range: 0, engine: 0 };
const want = { ...copy(), saveVersion: 12, planes: { ...copy().planes, hydro: zero } };
assert.equal(save.SAVE_VERSION, 12);
store.set(save.KEY, JSON.stringify(copy()));
save.load(all);
const disk = JSON.parse(store.get(save.KEY));
assert.deepEqual(Object.keys(disk).sort(), Object.keys(want).sort());
for (const key of Object.keys(want)) assert.deepEqual(disk[key], want[key], `save.${key}`);
assert.equal(store.has(`${save.KEY}.bak`), false);
assert.deepEqual([economy.activePlane().id, disk.owned.includes('hydro')], ['cervene', false]);
assert.equal(economy.needVoice(mle), 'need_water');

// 4) Záloha: v107 sa obnoví celá, dnešná s hydroplánom tiež; staršia hra dnešnú odmietne ako novšiu (verzia 12).
const file = (s) => JSON.stringify({ app: 'lietadla', backupVersion: 1, save: s, extra: {} });
assert.deepEqual(backup.read(file(copy()), all).save, want);
const bought = { ...structuredClone(want), owned: [...want.owned, 'hydro'], activePlane: 'hydro', trip: null, due: null, fuel: 2600 };
assert.deepEqual(backup.read(file(structuredClone(bought)), all).save, bought);
store.set(save.KEY, JSON.stringify(bought));
save.load(all);
assert.deepEqual([economy.activePlane().id, economy.needVoice(mle)], ['hydro', 'use_hydro'], 's hydroplánom sa výzva na jeho kúpu neozve');
const lost = { ...structuredClone(bought), trip: { route: ['bts', 'sll', 'mle'], at: 1, plane: 'cervene', passengers: 8, smiles: 0 }, location: 'sll' };
assert.equal(backup.read(file(lost), all).save.trip, null, 'cesta na vodu bez plavákov sa zahodí');

// 6) Viktóriino jazero (W4): pri dolete 3200 dve suché zastávky; celá cesta tankovaním, mincami a výplatami.
const trip = await load('trip');
const way = routes.plan('bts', 3200, stops, hydro).get('vik');
assert.deepEqual(way, ['bts', 'cai', 'sll', 'vik']);
assert.ok(way.slice(0, -1).every((id) => !data.destination(id).needs), 'zastávky sú suché');
assert.equal(routes.plan('bts', 2600, stops, hydro).has('vik'), false);
assert.deepEqual(routes.plan('bts', 4000, stops, hydro).get('vik'), ['bts', 'cai', 'vik']);
assert.deepEqual(routes.plan('bts', 2600, stops, hydro).get('gei'), ['bts', 'gei'], 'fjord hneď po kúpe');
assert.deepEqual([2600, 4000].map((r) => routes.plan('bts', r, stops, hydro).get('baj')), [['bts', 'mos', 'ast', 'baj'], ['bts', 'ast', 'baj']], 'Bajkal');
store.set(save.KEY, JSON.stringify({ ...structuredClone(bought), planes: { ...want.planes, hydro: { capacity: 0, range: 1, engine: 0 } }, location: 'bts', fuel: 3200, coins: 1000 }));
save.load(all);
assert.equal(economy.planeRange(hydro), 3200);
let args = trip.depart({ from: 'bts', to: way[1], route: way, passengers: 10, smiles: 5 }), coins = 1000, paid = 0;
for (let i = 1; i < way.length; i++) {
  const km = routes.km(way[i - 1], way[i]), fuel = save.get().fuel;
  assert.deepEqual([args.from, args.to], [way[i - 1], way[i]]);
  assert.ok(trip.land({ ...args, smiles: 5, stars: 3 }), `pristátie ${way[i]}`);
  assert.deepEqual([save.get().location, save.get().fuel], [way[i], Math.max(0, fuel - km)]);
  const pay = trip.settle().pay.total;
  coins += pay; paid += pay;
  assert.equal(save.get().coins, coins, `výplata v ${way[i]}`);
  if (i === way.length - 1) break;
  if (trip.step().state === 'fuel') {
    const got = economy.refuel(hydro, trip.need());
    assert.ok(got.coins > 0 && got.km > 0, `tankovanie v ${way[i]}`);
    coins -= got.coins;
  }
  assert.equal(save.get().coins, coins);
  args = trip.leg();
  assert.ok(args, `z ${way[i]} sa dá letieť ďalej`);
}
assert.deepEqual([save.get().trip, save.get().location, paid > 0], [null, 'vik', true]);
assert.deepEqual([routes.legCost('vik', 'bts', 3200), routes.reachable('vik', 'bts', 0, hydro), routes.nearest('vik', hydro)], [0, true, 'nbo'], 'domov vždy priamo');

// 5) Model: do 3500 trojuholníkov, plaváky dole, kolesá stoja na zemi a pri zdvihnutom nose (0,18 rad) nič neprejde pod ňu.
const THREE = await import('../src/three/three.js');
const { makePlaneParts } = await import('../src/three/plane.js');
const shapes = json('port/models'), pal = json('port/palette');
assert.equal(hydro.model.type, 'kacica');
const P = { ...shapes.find((m) => m.id === 'kacica'), livery: hydro.model.livery }, parts = makePlaneParts(P, pal);
const geos = [parts.geo, parts.gear, ...parts.props.map((p) => p.geo)];
const tris = geos.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
assert.ok(tris <= 3500, `trojuholníky ${tris}`);
const points = (g) => Array.from({ length: g.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i));
const wheels = points(parts.gear), body = points(parts.geo);
const low = (list) => Math.min(...list.map((v) => v.y));
assert.ok(low(wheels) >= -0.02 && low(wheels) <= 0.06, `kolesá na zemi ${low(wheels)}`);
assert.ok(low(body) > low(wheels) + 0.1, `plaváky nad zemou ${low(body)}`);
// Nos hore ako pri vzlete: uhol z port/takeoff.json, otáča sa okolo stredu modelu na zemi (hero.js → rotation.x).
const up = json('port/takeoff').run.noseUp, axis = new THREE.Vector3(1, 0, 0);
const raised = (list) => low(list.map((v) => v.clone().applyAxisAngle(axis, -up)));
assert.ok(raised(wheels) >= -0.1, `zadné kolesá pri vzlete ${raised(wheels)}`);
assert.ok(raised(body) > 0, `trup a plaváky ostávajú nad zemou ${raised(body)}`);

// 6) Hláška má hlas a lietadlo bez synovej kresby má obrázky z kódu.
assert.ok(data.get('voice').need_water && data.get('voice').use_hydro, 'hlasy k vodnému mestu');
const art = json('planeArt');
assert.deepEqual(Object.keys(hydro.art), Object.keys(hydro.sprites));
Object.values(hydro.art).forEach((name) => assert.ok(art.icons[name], name));
assert.equal(planes.filter((p) => p.art).length, 1, 'ostatné tri majú kresby syna');

console.log('OK: hydroplán — dáta, vodné miesto len s plavákmi, save 11 → 12 pole po poli, záloha.');
