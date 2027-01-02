// Ozdoby za prvú návštevu mesta (N6): práve raz, aj spätne, nezávisle od stavieb, v zápise s výplatou.
// Spustenie: node tests/gifts.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { save5 } from './robot/saves.mjs';

let store = new Map(), writes = 0;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); writes += 1; },
  removeItem: (k) => { store.delete(k); writes += 1; },
};
globalThis.location = { search: '' };
console.warn = () => {};

const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, trip, builds] = await Promise.all(['data', 'save', 'trip', 'builds'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const cfg = data.get('port/builds'), album = data.get('souvenirs');

const start = (state) => {
  store = new Map([[save.KEY, JSON.stringify(state)]]);
  save.lockWrites(false);
  save.load(all);
  writes = 0;
  return save.get();
};
const disk = () => JSON.parse(store.get(save.KEY));
const owned = { ...save5({ coins: 500 }), saveVersion: 10, decor: { lampa: 1 },
  build: { open: { lights: 1 }, got: { lights: 1 }, spots: { lights: 'lights' } } };

assert.deepEqual(album.gifts, { kef: 'snehuliak', goh: 'iglu', nyc: 'taxik', del: 'slon', nbo: 'zirafa', mle: 'slnecnik' });
for (const city of Object.keys(album.gifts)) assert.ok(all.destinations.some((d) => d.id === city), city);
const visited = { ...owned, album: { visits: { kef: 3, nbo: 1, par: 2 } }, decor: { lampa: 2 }, build: undefined };
let g = start(visited);
assert.equal(builds.sync(g, cfg, album), true);
assert.deepEqual(g.decor, { lampa: 2, snehuliak: 1, zirafa: 1 });
const after = JSON.stringify(g);
assert.equal(builds.sync(g, cfg, album), false);
assert.equal(JSON.stringify(g), after);
g = start(visited);
assert.equal(builds.sync(g, null, album), true);   // bez dát stavieb
assert.equal(g.decor.snehuliak, 1);
// položená a vrátená do krabice: nestratí sa ani nezdvojí
g = start(visited);
builds.sync(g, cfg, album);
const small = cfg.spots.find((p) => p.size === 'small').id;
assert.equal(builds.put(g, cfg, 'snehuliak', small), true);
builds.sync(g, cfg, album);
assert.equal(builds.stock(g, cfg).decor.snehuliak, undefined);
assert.equal(builds.store(g, cfg, small), true);
builds.sync(g, cfg, album);
assert.deepEqual([g.decor.snehuliak, builds.stock(g, cfg).decor.snehuliak], [1, 1]);
// Maldivy pred W2b (testovacia v109): slnečník príde spätne, práve jeden, druhé otvorenie nič nemení.
g = start({ ...owned, saveVersion: 12, album: { visits: { mle: 4, nbo: 1 }, kept: {} }, decor: { zirafa: 1 }, build: { open: {}, got: {}, spots: {} } });
assert.equal(builds.sync(g, cfg, album), true);
assert.deepEqual(g.decor, { zirafa: 1, slnecnik: 1 });
assert.equal(builds.sync(g, cfg, album), false);
assert.deepEqual(g.decor, { zirafa: 1, slnecnik: 1 });
// výplata prvého úseku do mesta (aj zastávka): ozdoba je v tom istom zápise; druhá návšteva nič nepridá
g = start({ ...owned, album: { visits: {} }, decor: {} });
const land = (to) => { save.get().due = { from: 'bts', to, passengers: 6, smiles: 3, stars: 2 }; writes = 0; assert.ok(trip.settle()); };
land('goh');
assert.equal(writes, 1, 'výplata je jeden zápis');
assert.deepEqual([disk().decor.iglu, disk().album.visits.goh], [1, 1]);
land('goh');
assert.equal(disk().decor.iglu, 1);
// karta ozdoby stojí vo výplate tam, kde tabuľka poličky ukazuje stavbu: polička mesta s ozdobou stavbu nemá
for (const city of Object.keys(album.gifts)) {
  const shelf = album.collections.find((c) => c.cities.includes(city)).id;
  assert.ok(!cfg.items.some((i) => i.shelf === shelf), `${city}: polička ${shelf} má stavbu, karta ozdoby by ju prekryla`);
}

console.log('gifts: OK');
