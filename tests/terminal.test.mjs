// Väčší terminál (K2): zamknutý → mince chýbajú → kúpa, ceny z dát, +1 minca za stupeň do výplaty, migrácia save
// zo zverejnenej v66 (verzia 6) aj z verzie 10, záloha, tvar a plocha na ťuk, stropy trojuholníkov.
// Spustenie: node tests/terminal.test.mjs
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
const [data, save, backup, economy, terminal] = await Promise.all(['data', 'save', 'backup', 'economy', 'terminal'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const cfg = data.get('port/builds'), [first, second] = cfg.terminal.stages;
assert.deepEqual([first.badge, first.price, second.badge, second.price], [6, 600, 20, 2500]);

const KEY = save.KEY;
const start = (state) => {
  store = new Map(state ? [[KEY, JSON.stringify(state)]] : []);
  save.lockWrites(false);
  save.load(all);
  writes = 0;
  return save.get();
};
const disk = () => JSON.parse(store.get(KEY));
const pilot = (badge) => ({ level: badge - 1, step: 0 });   // na odznaku je level + 1

// 1) Zamknutý → odomknutý bez mincí → kúpa; potom druhý stupeň a koniec.
let s = start();
assert.equal(s.terminal, 0);
s.coins = 100000;
s.pilot = pilot(first.badge - 1);
assert.deepEqual([terminal.next(s, cfg).open, terminal.ready(s, cfg), terminal.buy(s, cfg), s.coins, s.terminal], [false, false, false, 100000, 0]);
s.pilot = pilot(first.badge);
s.coins = first.price - 1;
assert.deepEqual([terminal.next(s, cfg).open, terminal.ready(s, cfg), terminal.buy(s, cfg), s.coins, s.terminal], [true, false, false, first.price - 1, 0]);
s.coins = first.price + 40;
assert.deepEqual([terminal.buy(s, cfg), s.coins, s.terminal], [true, 40, 1]);
s.coins = 100000;
assert.deepEqual([terminal.next(s, cfg).stage, terminal.next(s, cfg).open, terminal.buy(s, cfg)], [2, false, false]);
s.pilot = pilot(second.badge);
assert.deepEqual([terminal.buy(s, cfg), s.coins, s.terminal], [true, 100000 - second.price, 2]);
assert.deepEqual([terminal.next(s, cfg), terminal.ready(s, cfg), terminal.buy(s, cfg), s.terminal], [null, false, false, 2]);
assert.deepEqual(s.build, { open: {}, got: {}, spots: {} }, 'terminál nie je medzi stavbami: nedá sa zdvihnúť ani odložiť');

// 2) Výplata: +1 za stupeň rovnakou cestou ako stavby, spolu najviac bonus.max.
for (const [n, extra] of [[0, 0], [1, 1], [2, 2]]) {
  s = start();
  s.terminal = n;
  assert.equal(economy.buildBonus(s, cfg), extra, `stupeň ${n}`);
  assert.equal(economy.payout(4, 0, 0).build, extra);
}
s.build = { open: {}, got: Object.fromEntries(cfg.items.map((i) => [i.id, 3])), spots: {} };
const spot = { bridge: 'bridge', lot2: 'lot2', lights: 'lights', fire: 'b1', cafe: 'b2', lookout: 'b3', radar: 'b4' };
s.build.spots = Object.fromEntries(Object.entries(spot).map(([id, at]) => [at, id]));
assert.equal(economy.buildBonus(s, cfg), cfg.bonus.max, 'strop platí aj s terminálom');
assert.equal(economy.buildBonus({ ...s, terminal: 0 }, cfg), 9, 'všetky stavby na najvyššom stupni dajú 9');

// 3) Bez dát alebo so zlým číslom: žiadna karta, žiadny bonus, save ostane.
for (const bad of [undefined, {}, { terminal: { stages: [] } }]) {
  const x = { coins: 9999, terminal: 1, pilot: pilot(99) };
  assert.deepEqual([terminal.next(x, bad), terminal.ready(x, bad), terminal.buy(x, bad), terminal.bonus(x, bad), terminal.shapeOf(x, bad), x.coins, x.terminal],
    [null, false, false, 0, undefined, 9999, 1]);
}
assert.equal(terminal.built({ terminal: 7 }, cfg), 2);
assert.equal(start({ ...save5(), saveVersion: 11, terminal: -3 }).terminal, 0);
assert.equal(start({ ...save5(), saveVersion: 11, terminal: 'x' }).terminal, 0);

// 4) Zverejnená v66 zapisuje verziu 6, predošlá testovacia verziu 10: nič sa nestratí a nič sa nekúpi samo.
const progress = { pilot: pilot(first.badge + 2), album: { visits: { lon: 6, ber: 3 }, kept: {} }, decor: { lampa: 2 } };
const olds = [
  { ...save5({ coins: first.price + 5, location: 'bts', fuel: 800, bestStars: { 'bts-lon': 7 } }), saveVersion: 6 },
  { ...save5({ coins: first.price + 5 }), saveVersion: 10, ...progress, build: { open: { lights: 1 }, got: { lights: 1 }, spots: { lights: 'lights' } } },
];
const file = (x) => JSON.stringify({ app: 'lietadla', backupVersion: 1, save: x, extra: {} });
for (const old of olds) {
  const v = `v${old.saveVersion}`, after = start(old);
  assert.deepEqual([after.saveVersion, after.terminal, after.coins, after.location, after.fuel, after.bestStars], [12, 0, old.coins, old.location, old.fuel, old.bestStars], v);
  if (old.build) assert.deepEqual([after.pilot, after.album.visits, after.decor, after.build], [old.pilot, old.album.visits, old.decor, old.build], v);
  assert.equal(disk().saveVersion, 12);
  const read = backup.read(file(old), all);
  assert.deepEqual([read.ok, read.save.saveVersion, read.save.terminal, read.save.coins], [true, 12, 0, old.coins], `záloha ${v}`);
}
// Dieťa s úrovňou nad 6 a mincami: karta je hneď pripravená, kúpa až ťukom.
s = start(olds[1]);
assert.deepEqual([terminal.ready(s, cfg), s.terminal, s.coins], [true, 0, first.price + 5]);

// 5) Záloha s terminálom sa prijme a obnoví, poškodená hodnota nie.
s = start();
Object.assign(s, { terminal: 2, coins: 11 });
save.save();
const made = backup.create().text;
start();
assert.equal(backup.restore(backup.read(made, all)), true);
save.load(all);
assert.deepEqual([save.get().terminal, save.get().coins], [2, 11]);
for (const bad of [-1, 1.5, 'x', null, {}]) {
  assert.deepEqual(backup.read(file({ ...save.get(), terminal: bad }), all), { ok: false, error: 'damaged' }, JSON.stringify(bad));
}
assert.deepEqual(backup.read(file({ ...save.get(), saveVersion: 13 }), all), { ok: false, error: 'newer' });

// 6) Tvar: stupne sa líšia, žiadny nemá viac trojuholníkov než základ; plocha na ťuk kryje celú budovu a krídlo.
const { terminal: shapeGeo, terminalBoxes } = await import('../src/three/terminal.js');
const layout = json('port/layout'), palette = json('port/palette'), T = layout.terminal;
const shapes = [undefined, first.shape, second.shape];
const geos = shapes.map((shape) => shapeGeo(layout, palette, shape));
const tris = geos.map((g) => g.attributes.position.count / 3);
assert.equal(tris[0], cfg.terminal.maxTris, 'základ sa nezmenil');
for (const [i, n] of tris.entries()) assert.ok(n <= cfg.terminal.maxTris, `stupeň ${i}: ${n} trojuholníkov`);
const bounds = geos.map((g) => { g.computeBoundingBox(); return g.boundingBox; });
assert.ok(bounds[1].max.y > bounds[0].max.y + 3 && bounds[2].max.x > bounds[1].max.x + 10, 'poschodie a krídlo pribudnú');
shapes.forEach((shape, i) => {
  const boxes = terminalBoxes(layout, shape), b = bounds[i];
  assert.equal(boxes.length, i === 2 ? 2 : 1);
  assert.ok(T.x + b.max.x <= Math.max(...boxes.map((k) => k.x + k.w / 2)) + 1, `stupeň ${i}: ťuk po pravý okraj (podnož smie o kúsok presahovať)`);
  if (i === 2) {
    const [, wing] = boxes, t = layout.tower;
    assert.ok(wing.x - wing.w / 2 < T.x + T.width / 2 && wing.h >= b.min.y, 'krídlo nadväzuje na budovu');
    assert.ok(wing.z + wing.d / 2 > t.z + 6.5 || wing.x - wing.w / 2 > t.x + 6.5 || wing.x + wing.w / 2 < t.x - 6.5, 'ťuk na krídlo spredu patrí terminálu');
  }
});
console.log(`terminál: ${tris.join(' / ')} trojuholníkov (strop ${cfg.terminal.maxTris})`);
console.log('OK: väčší terminál — zámok, kúpa, bonus, migrácia 6 a 10 → 11, záloha, tvar.');
