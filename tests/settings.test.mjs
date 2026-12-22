// Node test nastavení rodiča s mockom localStorage: node tests/settings.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { save5 } from './robot/saves.mjs';

let store = new Map(), broken = false, writes = 0;
const guard = () => { if (broken) throw new Error('úložisko nedostupné'); };
globalThis.localStorage = {
  getItem: (k) => { guard(); return store.has(k) ? store.get(k) : null; },
  setItem: (k, v) => { guard(); writes += 1; store.set(k, String(v)); },
  removeItem: (k) => { guard(); store.delete(k); },
};
console.warn = () => {};

const save = await import('../src/systems/save.js');
const settings = await import('../src/systems/settings.js');
const backup = await import('../src/systems/backup.js');
const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const data = { planes: json('planes'), flights: json('flights'), economy: json('economy'), destinations: json('destinations') };
const FULL = { voice: 1, sfx: 1 };
const raw = () => JSON.parse(store.get(settings.KEY));
const put = (text) => { store = new Map([[settings.KEY, text]]); writes = 0; };

assert.equal(settings.KEY, backup.EXTRA_KEYS[0], 'nastavenia sú kľúč, ktorý ide do zálohy');

// 1) Chýbajúce alebo poškodené = predvolené, čítanie nič nezapisuje.
assert.deepEqual(settings.volume(), FULL);
for (const text of ['', 'ahoj', 'a', 'null', '5', '"x"', '[1,2]', '{}', '{"volume":null}', '{"volume":5}',
  '{"volume":[0,0]}', '{"voice":1}', '{"volume":{"voice":"0","sfx":null}}', '{"volume":{"voice":true,"sfx":{}}}']) {
  put(text);
  assert.deepEqual(settings.volume(), FULL, text);
  assert.equal(writes, 0);
}

// 2) Orezanie na 0 až 1; nekonečno (1e999) je nezmysel = predvolené.
put('{"volume":{"voice":-3,"sfx":42}}');
assert.deepEqual(settings.volume(), { voice: 0, sfx: 1 });
put('{"volume":{"voice":0.3,"sfx":1e999}}');
assert.deepEqual(settings.volume(), { voice: 0.3, sfx: 1 });

// 3) Zápis: tvar, druhý posuvník ostáva, hodnota sa oreže, 0 ostane 0.
store = new Map();
assert.equal(settings.setVolume('voice', 0.4), true);
assert.deepEqual(raw(), { version: 1, volume: { voice: 0.4, sfx: 1 } });
assert.equal(settings.setVolume('sfx', 0), true);
assert.equal(settings.setVolume('voice', 2), true);
assert.deepEqual(settings.volume(), { voice: 1, sfx: 0 });

// 4) Neznáme polia (napr. budúca prestávka) sa zachovajú, aj vnútri volume.
put('{"version":1,"rest":{"after":5,"minutes":10},"volume":{"voice":0.2,"music":0.9}}');
settings.setVolume('sfx', 0.5);
assert.deepEqual(raw(), { version: 1, rest: { after: 5, minutes: 10 }, volume: { voice: 0.2, music: 0.9, sfx: 0.5 } });

// 5) Poškodený obsah sa pri zápise nahradí, plná pamäť hru nezhodí.
put('[1,2]');
assert.equal(settings.setVolume('voice', 0.5), true);
assert.deepEqual(raw(), { version: 1, volume: { voice: 0.5, sfx: 1 } });
broken = true;
assert.deepEqual(settings.volume(), FULL);
assert.equal(settings.setVolume('voice', 0.1), false);
broken = false;

// 6) Zámok po obnove zálohy: nič sa nezapíše.
put('{"volume":{"voice":0.7}}');
save.lockWrites(true);
assert.equal(settings.setVolume('voice', 0.1), false);
assert.equal(writes, 0);
assert.equal(store.get(settings.KEY), '{"volume":{"voice":0.7}}');
save.lockWrites(false);

// 6b) Prestávka: predvolená vypnutá 10 min, orezanie, zápis nezmaže hlasitosť.
for (const text of ['', '{"rest":null}', '{"rest":{"after":-1,"minutes":0}}', '{"rest":{"after":2.5,"minutes":"5"}}']) {
  put(text);
  assert.deepEqual(settings.rest(), { after: 0, minutes: 10 }, text);
}
put('{"rest":{"after":1000,"minutes":0.5}}');
assert.deepEqual(settings.rest(), { after: 99, minutes: 0.5 });
put('{"rest":{"after":3,"minutes":9999}}');
assert.deepEqual(settings.rest(), { after: 3, minutes: 180 });
put('{"volume":{"voice":0.7,"sfx":1}}');
assert.equal(settings.setRest({ after: 5 }), true);
assert.equal(settings.setRest({ minutes: 20 }), true);
assert.deepEqual(raw(), { version: 1, volume: { voice: 0.7, sfx: 1 }, rest: { after: 5, minutes: 20 } });
save.lockWrites(true);
assert.equal(settings.setRest({ after: 0 }), false);
save.lockWrites(false);
assert.equal(settings.rest().after, 5);

// 7) Záloha: nastavenia idú tam a späť; staršia záloha bez nich nechá dnešné.
store = new Map([[save.KEY, JSON.stringify(save5({ coins: 9 }))]]);
save.load(data);
settings.setVolume('voice', 0.25);
const file = backup.create().text;
assert.equal(JSON.parse(file).extra[settings.KEY], store.get(settings.KEY));
const restore = (text) => {
  const res = backup.read(text, data);
  assert.ok(res.ok, res.error);
  assert.equal(backup.restore(res), true);
  assert.equal(settings.setVolume('voice', 0.9), false, 'po obnove je zápis zamknutý');
  save.lockWrites(false);
  save.load(data);
};
settings.setVolume('voice', 0.8);
restore(file);
assert.equal(settings.volume().voice, 0.25, 'obnova vrátila hlasitosť zo zálohy');
settings.setVolume('voice', 0.6);
const old = JSON.parse(file);
old.extra = {};
restore(JSON.stringify(old));
assert.equal(settings.volume().voice, 0.6, 'záloha bez nastavení ich nemení');
delete old.extra;
restore(JSON.stringify(old));
assert.equal(settings.volume().voice, 0.6);

console.log('OK: settings.test.mjs');
