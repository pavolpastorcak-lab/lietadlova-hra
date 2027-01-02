// Node test prehľadu hrania s mockom localStorage: node tests/stats.test.mjs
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
const stats = await import('../src/systems/stats.js');
const backup = await import('../src/systems/backup.js');
const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));

assert.equal(stats.KEY, backup.EXTRA_KEYS[1], 'prehľad je kľúč, ktorý ide do zálohy');

const at = (y, m, d, h = 12, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s).getTime();
const raw = () => JSON.parse(store.get(stats.KEY));
// Hrá `sec` sekúnd s tikom každú sekundu, vráti čas posledného tiku.
const play = (from, sec) => { for (let i = 1; i <= sec; i++) stats.tick(from + i * 1000); return from + sec * 1000; };
// Čistý začiatok merania (modul drží prírastky v pamäti).
const reset = (now) => { stats.hide(now); store = new Map(); writes = 0; stats.pause(false, now); stats.show(now); };

// 1) Čas a lety za deň, zápis najviac raz za 15 s.
let t = at(2026, 3, 10);
reset(t);
play(t, 14);
assert.equal(writes, 0, 'pred 15 s sa nezapisuje');
play(t + 14000, 1);
assert.equal(writes, 1);
assert.deepEqual(raw().days['2026-03-10'], { flights: 0, sec: 15 });
play(t + 15000, 60);
assert.equal(writes, 5, '60 s = 4 ďalšie zápisy');
assert.equal(raw().since, '2026-03-10');
stats.addFlight(t + 75000);
assert.deepEqual(raw().days['2026-03-10'], { flights: 1, sec: 75 });
assert.deepEqual(raw().total, { flights: 1, sec: 75 });

// 2) Uspatý tablet: medzera sa oreže, hodiny dozadu neodpočítajú.
t += 75000;
stats.tick(t + 3 * 3600000);
stats.tick(t);
stats.flush(t);
assert.equal(raw().total.sec, 75 + stats.MAX_STEP_MS / 1000);

// 3) Skrytá stránka a prestávka sa nerátajú, pri skrytí sa zapíše.
t = at(2026, 3, 11);
reset(t);
play(t, 10);
stats.hide(t + 10000);
assert.equal(raw().total.sec, 10, 'pri skrytí sa zapíše');
play(t + 10000, 100);
stats.show(t + 3600000);
play(t + 3600000, 5);
stats.flush(t + 3605000);
assert.equal(raw().total.sec, 15);
stats.pause(true, t + 3605000);
assert.equal(stats.tick(t + 3606000), false, 'počas prestávky sa nehrá');
play(t + 3605000, 100);
stats.pause(false, t + 3705000);
assert.equal(stats.tick(t + 3706000), true);
stats.flush(t + 3706000);
assert.equal(raw().total.sec, 16);

// 4) Polnoc rozdelí dni podľa miestneho času.
t = at(2026, 3, 11, 23, 59, 50);
reset(t);
play(t, 20);
stats.flush(t + 20000);
assert.equal(raw().days['2026-03-11'].sec, 9);
assert.equal(raw().days['2026-03-12'].sec, 11);
assert.equal(raw().total.sec, 20);

// 5) 60 dní: staršie sa zahodia, spolu ostáva. Zmena času (koniec marca) deň nepreskočí.
const days = {};
for (let back = 0; back <= 70; back++) days[stats.dayKey(at(2026, 4, 1), back)] = { flights: 1, sec: 60 };
assert.equal(Object.keys(days).length, 71, 'každý deň má vlastný kľúč');
reset(at(2026, 4, 1));
store.set(stats.KEY, JSON.stringify({ version: 1, since: '2026-01-01', days, total: { flights: 500, sec: 30000 } }));
stats.addFlight(at(2026, 4, 1));
assert.equal(Object.keys(raw().days).length, stats.KEEP_DAYS);
assert.ok(raw().days[stats.dayKey(at(2026, 4, 1), 59)]);
assert.equal(raw().days[stats.dayKey(at(2026, 4, 1), 60)], undefined);
assert.deepEqual(raw().total, { flights: 501, sec: 30000 });
assert.equal(raw().since, '2026-01-01');

// 6) Súhrn: 7 dní od najstaršieho po dnešok, chýbajúci deň = 0.
store.set(stats.KEY, JSON.stringify({ version: 1, since: '2026-03-01', total: { flights: 20, sec: 5000 },
  days: { '2026-03-25': { flights: 9, sec: 900 }, '2026-03-26': { flights: 1, sec: 100 }, '2026-04-01': { flights: 2, sec: 200 } } }));
const sum = stats.summary(at(2026, 4, 1));
assert.equal(sum.week.length, 7);
assert.deepEqual(sum.week.map((d) => d.sec), [100, 0, 0, 0, 0, 0, 200]);
assert.deepEqual(sum.sum, { flights: 3, sec: 300 });
assert.equal(sum.today.flights, 2);
assert.deepEqual(sum.total, { flights: 20, sec: 5000 });

// 7) Poškodené = odznova bez pádu; zlé dni sa vyhodia.
for (const text of ['', 'ahoj', 'null', '[]', '{"days":5}', '{"days":{},"total":{"flights":-1,"sec":0}}', '{"days":{},"total":null}']) {
  reset(at(2026, 4, 1));
  store.set(stats.KEY, text);
  assert.equal(stats.summary(at(2026, 4, 1)).total.flights, 0, text);
  stats.addFlight(at(2026, 4, 1));
  assert.deepEqual(raw().total, { flights: 1, sec: 0 }, text);
}
store.set(stats.KEY, JSON.stringify({ since: 7, total: { flights: 1, sec: 1 }, days: { x: { flights: 1, sec: 1 }, '2026-04-01': { flights: 'a' } } }));
assert.deepEqual(stats.summary(at(2026, 4, 1)).today.sec, 0);
assert.equal(stats.summary(at(2026, 4, 1)).since, '2026-04-01');
broken = true;
assert.doesNotThrow(() => { stats.addFlight(at(2026, 4, 1)); stats.summary(at(2026, 4, 1)); });
broken = false;

// 8) Zámok po obnove zálohy: nič sa nezapíše, obnovený prehľad ostane.
reset(at(2026, 4, 2));
store.set(stats.KEY, 'obnovene');
writes = 0;
save.lockWrites(true);
play(at(2026, 4, 2), 40);
stats.addFlight(at(2026, 4, 2, 12, 1));
stats.hide(at(2026, 4, 2, 12, 2));
assert.equal(writes, 0);
assert.equal(store.get(stats.KEY), 'obnovene');
save.lockWrites(false);

// 9) Počítadlo kontrol (D4): starý prehľad bez neho aj poškodená hodnota = 0, lety a čas ostanú; zápis ho nesie ďalej.
reset(at(2026, 4, 3));
const old = { version: 1, since: '2026-03-01', days: { '2026-04-02': { flights: 2, sec: 100 } }, total: { flights: 7, sec: 700 } };
for (const bad of [undefined, -1, 1.5, '4', null, {}]) {
  store.set(stats.KEY, JSON.stringify({ ...old, checks: bad }));
  assert.equal(stats.checks(at(2026, 4, 3)), 0, `hodnota ${JSON.stringify(bad)}`);
  stats.addCheck(at(2026, 4, 3));
  assert.equal(raw().checks, 1);
  assert.deepEqual(raw().total, old.total, 'lety a čas ostali');
  assert.deepEqual(raw().days, old.days);
}
stats.addCheck(at(2026, 4, 3));
assert.equal(stats.checks(at(2026, 4, 3)), 2);
stats.addFlight(at(2026, 4, 3));
assert.equal(raw().checks, 2, 'zápis letu počítadlo nestratí');
save.lockWrites(true);
stats.addCheck(at(2026, 4, 3));
assert.equal(raw().checks, 2, 'po obnove zálohy sa nezapisuje');
save.lockWrites(false);
// záloha ho nesie ako surový reťazec; stará záloha bez neho sa prečíta ako 0
const file = JSON.parse(backup.create(new Date(at(2026, 4, 3))).text);
assert.equal(JSON.parse(file.extra[stats.KEY]).checks, 2);
assert.equal(stats.summary(at(2026, 4, 3)).total.flights, 8);

// 10) Vyriešené uvoľňovania (C1): nevynulujú sa s novým dňom ani keď staré dni z prehľadu vypadnú; starý prehľad
// bez počítadla = 0 a ostatné ostane.
reset(at(2026, 4, 3));
store.set(stats.KEY, JSON.stringify({ ...old, checks: 3, roads: 12 }));
assert.equal(stats.roads(at(2026, 4, 4)), 12, 'na druhý deň');
assert.equal(stats.roads(at(2027, 1, 1)), 12, 'o rok');
stats.addRoad(at(2027, 1, 1));
assert.equal(raw().roads, 13);
assert.equal(JSON.parse(backup.create(new Date(at(2027, 1, 1))).text).extra[stats.KEY], store.get(stats.KEY), 'záloha nesie počítadlo');
assert.equal(raw().checks, 3);
assert.deepEqual(raw().total, old.total);
reset(at(2026, 4, 3));
store.set(stats.KEY, JSON.stringify(old));   // prehľad zo staršej verzie
assert.equal(stats.roads(at(2026, 4, 3)), 0);
stats.addRoad(at(2026, 4, 3));
assert.equal(raw().roads, 1);
assert.deepEqual(raw().total, old.total);
assert.deepEqual(raw().days, old.days);

// 11) Navštívené miesta zo save: trasy, poloha a domov, neznáme id sa neráta.
const destinations = json('destinations'), total = destinations.filter((d) => !d.closed).length;   // zatvorené mesto sa neráta (od W2a sú otvorené všetky)
assert.deepEqual(stats.visited(save5(), destinations), { count: 1, total });
assert.deepEqual(stats.visited(save5({ location: 'par', bestStars: { 'bts-lon': 3, 'lon-par': 2, 'xx-ber': 1 } }), destinations),
  { count: 4, total });

console.log('OK: stats.test.mjs');
