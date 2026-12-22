// Node test prestávky s mockom localStorage: node tests/rest.test.mjs
import assert from 'node:assert/strict';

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
const rest = await import('../src/systems/rest.js');
const backup = await import('../src/systems/backup.js');

assert.ok(!backup.EXTRA_KEYS.includes(rest.KEY), 'priebeh prestávky nie je v zálohe');

const MIN = 60000;
const T = new Date(2026, 3, 10, 12).getTime();
const raw = () => JSON.parse(store.get(rest.KEY));
const on = (after = 3, minutes = 10) => { store = new Map(); settings.setRest({ after, minutes }); writes = 0; };

// 1) Vypnutá (predvolené): nič sa nezapisuje a nikdy sa neukáže.
assert.deepEqual(settings.rest(), { after: 0, minutes: 10 });
rest.flight(T); rest.beat(T); rest.flight(T);
assert.equal(rest.check(T), false);
assert.equal(rest.remaining(T), 0);
assert.equal(writes, 0);

// 2) Po 3 letoch, až na mape; po uplynutí pustí ďalej a počíta sa znova.
on(3, 10);
rest.flight(T);
rest.flight(T + MIN);
assert.equal(rest.check(T + MIN), false);
rest.flight(T + 2 * MIN);
assert.equal(raw().rest, null, 'let sám prestávku nespustí');
assert.equal(rest.check(T + 2 * MIN), true);
assert.equal(raw().flights, 0);
const start = T + 2 * MIN;
assert.equal(rest.remaining(start + 4 * MIN), 6 * MIN);
assert.equal(rest.check(start + 9 * MIN), true, 'po zatvorení a otvorení hry trvá');
rest.flight(start + 9 * MIN);
rest.beat(start + 9 * MIN);
assert.equal(raw().flights, 0, 'počas prestávky sa nič neráta');
assert.equal(rest.remaining(start + 10 * MIN), 0);
assert.equal(rest.check(start + 10 * MIN), false);
assert.equal(raw().rest, null);
assert.equal(raw().flights, 0);

// 3) Hodiny dozadu: uplynutý čas ostane, prestávka sa nepredĺži.
on(1, 10);
rest.flight(T);
assert.equal(rest.check(T), true);
rest.remaining(T + 4 * MIN);
assert.equal(rest.remaining(T - 24 * 60 * MIN), 6 * MIN, 'ostáva presne to, čo pred posunom');
assert.equal(rest.remaining(T - 24 * 60 * MIN + 2 * MIN), 4 * MIN, 'a ďalej ubúda');
assert.equal(rest.remaining(T - 24 * 60 * MIN + 6 * MIN), 0);
// dozadu so zatvorenou hrou (nikdy viac ako nastavená dĺžka)
on(1, 10);
rest.flight(T);
rest.check(T);
assert.equal(rest.check(T - 365 * 24 * 60 * MIN), true);
assert.ok(rest.remaining(T - 365 * 24 * 60 * MIN) <= 10 * MIN);

// 4) Hodiny dopredu: môže skončiť skôr.
on(1, 10);
rest.flight(T);
rest.check(T);
assert.equal(rest.check(T + 60 * MIN), false);

// 5) Keď sa aspoň `minutes` nehralo, lety sa vynulujú; kým sa hrá (beat), nie.
on(3, 10);
rest.flight(T);
rest.flight(T);
rest.flight(T + 10 * MIN);
assert.equal(raw().flights, 1, 'presne 10 minút bez hrania = odznova');
on(3, 10);
rest.flight(T);
for (let i = 1; i <= 25 * 60; i++) rest.beat(T + i * 1000);   // 25 minút hrania bez dolietaného letu
rest.flight(T + 25 * MIN);
assert.equal(raw().flights, 2, 'dlhý let ani nakupovanie počítadlo nevynuluje');
assert.ok(writes > 100 && writes < 400, `beat zapisuje riedko: ${writes}`);
on(2, 10);
rest.flight(T);
rest.flight(T);
assert.equal(rest.check(T + 11 * MIN), false, 'po dlhej pauze sa prestávka nezačne');
assert.equal(raw().flights, 0);

// 6) Zmena nastavenia vynuluje počítadlo aj bežiacu prestávku, vypnutie ju zruší.
on(3, 10);
rest.flight(T);
rest.flight(T);
settings.setRest({ after: 5 });
rest.beat(T);
assert.equal(raw().flights, 0);
rest.flight(T);
settings.setRest({ minutes: 20 });
rest.flight(T);
assert.equal(raw().flights, 1);
on(1, 10);
rest.flight(T);
rest.check(T);
settings.setRest({ after: 0 });
assert.equal(rest.remaining(T + MIN), 0);
assert.equal(store.has(rest.KEY), false);
settings.setRest({ after: 1 });
assert.equal(rest.check(T + MIN), false, 'po zapnutí sa nevráti stará prestávka');

// 7) Rodič ju skončí.
on(1, 10);
rest.flight(T);
rest.check(T);
rest.end(T + MIN);
assert.equal(rest.check(T + MIN), false);
assert.equal(raw().flights, 0);

// 8) Poškodené dáta a nedostupné úložisko hru nezhodia.
for (const text of ['', 'ahoj', 'null', '[]', '{"flights":"a"}', '{"after":1,"minutes":10,"flights":0,"last":0,"rest":{"start":"x"}}']) {
  on(1, 10);
  store.set(rest.KEY, text);
  assert.equal(rest.check(T), false, text);
  assert.equal(rest.remaining(T), 0, text);
}
on(1, 10);
store.set(rest.KEY, JSON.stringify({ version: 1, after: 1, minutes: 10, flights: 0, last: T, rest: { start: T, seen: T, ms: 999 * MIN } }));
assert.ok(rest.remaining(T) <= 10 * MIN, 'dlhšiu než nastavenú oreže');
broken = true;
assert.doesNotThrow(() => { rest.flight(T); rest.beat(T); rest.end(T); });
assert.equal(rest.check(T), false);
broken = false;

// 9) Zámok po obnove zálohy.
on(1, 10);
save.lockWrites(true);
rest.flight(T);
rest.beat(T);
assert.equal(writes, 0);
save.lockWrites(false);

console.log('OK: rest.test.mjs');
