// Node test rozrobeného odbavenia s mockom localStorage: node tests/pending.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { save5 } from './robot/saves.mjs';

let store = new Map(), broken = false, full = false, writes = 0;
const guard = () => { if (broken) throw new Error('úložisko nedostupné'); };
globalThis.localStorage = {
  getItem: (k) => { guard(); return store.has(k) ? store.get(k) : null; },
  setItem: (k, v) => { guard(); if (full) throw new Error('QuotaExceededError'); writes += 1; store.set(k, String(v)); },
  removeItem: (k) => { guard(); writes += 1; store.delete(k); },
};
console.warn = () => {};
globalThis.location = { search: '' };

const data = await import('../src/systems/data.js');
const save = await import('../src/systems/save.js');
const economy = await import('../src/systems/economy.js');
const pending = await import('../src/systems/pending.js');
const backup = await import('../src/systems/backup.js');

data.collect({ cache: { json: { get: (key) => JSON.parse(readFileSync(new URL(`../data/${key}.json`, import.meta.url))) } } });
const all = { planes: data.get('planes'), flights: data.get('flights'), economy: data.get('economy'), destinations: data.get('destinations') };
assert.ok(!backup.EXTRA_KEYS.includes(pending.KEY), 'rozrobený let nie je v zálohe');

// 1) Čistá kontrola platnosti.
const env = { here: 'bts', plane: 'zelene', capacity: 6, stations: ['a', 'b', 'c'], maxSmiles: 9, open: (to) => to === 'lon' };
const ok = { version: 1, from: 'bts', to: 'lon', plane: 'zelene', capacity: 6, done: ['a', 'b'], smiles: 6 };
assert.deepEqual(pending.valid(ok, env), ok);
assert.ok(pending.valid({ ...ok, done: [] , smiles: 0 }, env), 'nič nedokončené je tiež rozrobený let');
assert.ok(pending.valid({ ...ok, done: ['a', 'b', 'c'] }, env), 'všetky stanice hotové = ešte hádanka');
const bad = [null, 1, 'x', [], {}, { ...ok, version: 2 }, { ...ok, from: 'par' }, { ...ok, to: 'bts' }, { ...ok, to: 'xxx' }, { ...ok, to: 5 },
  { ...ok, plane: 'modre' }, { ...ok, capacity: 8 }, { ...ok, done: 'a' }, { ...ok, done: ['b'] }, { ...ok, done: ['a', 'c'] },
  { ...ok, done: ['a', 'b', 'c', 'd'] }, { ...ok, done: [null] }, { ...ok, smiles: -1 }, { ...ok, smiles: 1.5 }, { ...ok, smiles: 10 }, { ...ok, smiles: '6' }];
bad.forEach((raw) => assert.equal(pending.valid(raw, env), null, JSON.stringify(raw)));

// 1b) Semienko vzhľadu cestujúcich v 3D hale (D3): voliteľné; nezmyselné sa zahodí, záznam ostáva.
for (const seed of [0, 1, 123456789, 0xffffffff]) assert.equal(pending.valid({ ...ok, seed }, env).seed, seed);
for (const seed of [-1, 1.5, 0x100000000, '5', null, NaN, {}]) assert.deepEqual(pending.valid({ ...ok, seed }, env), ok, `semienko ${seed}`);
assert.ok(!('seed' in pending.valid(ok, env)), 'starý záznam bez semienka ostáva platný');

// 2) Zápis, čítanie, mazanie s dátami hry.
const start = (state = save5()) => { store = new Map([['lietadla.save', JSON.stringify(state)]]); save.lockWrites(false); save.load(all); writes = 0; };
const stored = () => (store.has(pending.KEY) ? JSON.parse(store.get(pending.KEY)) : null);
start();
assert.equal(pending.read(), null);
assert.equal(writes, 0, 'bez záznamu sa nič nezapisuje');
const rec = pending.start('bts', 'lon');
assert.deepEqual(rec, { version: 1, from: 'bts', to: 'lon', plane: 'zelene', capacity: 4, done: [], smiles: 0 });
assert.deepEqual(stored(), rec);
pending.write({ ...rec, done: ['checkin', 'bags'], smiles: 4 });
assert.deepEqual(pending.read().done, ['checkin', 'bags']);
assert.equal(pending.read().smiles, 4);
pending.clear();
assert.equal(stored(), null);

pending.write({ ...rec, seed: 77 });
assert.equal(pending.read().seed, 77, 'semienko prežije zápis a čítanie');
assert.equal(pending.check({ ...rec, seed: 77 }).seed, 77);
assert.equal(pending.check({ ...rec, from: 'par' }), null, 'záznam z argumentov prejde tou istou kontrolou');
pending.clear();

// 3) Neplatný záznam sa pri čítaní zmaže: poloha, sedadlá, lietadlo, palivo a dolet, poškodený text.
const gone = (what, change) => {
  start();
  pending.start('bts', 'lon');
  change();
  assert.equal(pending.read(), null, what);
  assert.equal(stored(), null, `${what}: záznam je preč`);
};
gone('iné miesto', () => { save.get().location = 'par'; });
gone('viac sedadiel', () => { save.get().planes.zelene.capacity = 1; });
gone('iné lietadlo', () => { save.get().coins = 9999; assert.ok(economy.buyPlane('modre')); });
gone('došlo palivo', () => { save.get().fuel = 0; save.get().location = 'bts'; store.set(pending.KEY, JSON.stringify({ ...stored(), to: 'par' })); });
for (const text of ['', 'ahoj', 'null', '[]', '{"version":1}', '{"version":1,"from":"bts"']) gone(`text ${text}`, () => store.set(pending.KEY, text));

// 4) Plné úložisko hru nezhodí a starý let neostane visieť namiesto nového.
start();
pending.start('bts', 'lon');
full = true;
assert.doesNotThrow(() => pending.start('bts', 'vie'));
assert.equal(stored(), null);
full = false;
broken = true;
assert.doesNotThrow(() => { pending.read(); pending.write(rec); pending.clear(); pending.start('bts', 'lon'); });
assert.equal(pending.read(), null);
broken = false;

// 5) Zámok po obnove zálohy: nič sa nezapíše ani nezmaže.
start();
pending.start('bts', 'lon');
save.lockWrites(true);
writes = 0;
pending.write({ ...rec, done: ['checkin'] });
pending.clear();
pending.start('bts', 'vie');
assert.equal(writes, 0);
save.lockWrites(false);

console.log('OK: pending.test.mjs');
