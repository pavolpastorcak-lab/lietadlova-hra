// Úroveň pilota (S2): prahy, poradie ozdôb, zápis práve raz s výplatou (aj po úsekoch), save 7 → 8, pokazené hodnoty,
// záloha a obnova, odznak. Spustenie: node tests/pilot.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
const [data, save, trip, backup, pilot, clean] = await Promise.all(['data', 'save', 'trip', 'backup', 'pilot', 'pilotData'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const cfg = all.economy.pilot;

const KEY = save.KEY;
const start = (state) => {
  store = new Map([[KEY, JSON.stringify(state)]]);
  save.lockWrites(false);
  save.load(all);
  writes = 0;
};
const disk = () => JSON.parse(store.get(KEY));
const reload = () => { save.lockWrites(false); save.load(all); };
const now = () => [disk().pilot, disk().decor];

// 1) Dáta: medzery sa predlžujú od 2 po najviac 8 a 12 rôznych druhov ozdôb.
assert.equal(cfg.gaps[0], 2);
assert.ok(cfg.gaps.every((g, i) => !i || g >= cfg.gaps[i - 1]) && cfg.gaps.at(-1) <= 8, 'medzery');
assert.deepEqual([cfg.decor.length, new Set(cfg.decor).size], [12, 12]);

// 2) Pravidlá (s vlastnými prahmi, aby ladenie dát test nerozbilo).
const P = { gaps: [2, 3], decor: ['a', 'b'] };
const s = {};
const run = (n, c = P) => Array.from({ length: n }, () => pilot.flight(s, c));
assert.deepEqual(run(2).map((r) => [r.level, r.step, r.decor]), [[0, 1, []], [1, 0, ['a']]]);
assert.deepEqual(run(3).at(-1), { from: { level: 1, step: 2 }, level: 2, step: 0, decor: ['b'] });
assert.deepEqual([run(3).at(-1).decor, s.decor], [['a'], { a: 2, b: 1 }], 'poradie dokola');
// Kratšie prahy úroveň neuberú, dlhšie tiež nie; prebytok letov sa dorovná jednou výplatou.
s.pilot = { level: 3, step: 7 };
assert.deepEqual(run(1, { gaps: [9], decor: ['a'] })[0].level, 3);
s.pilot = { level: 1, step: 6 };
assert.deepEqual(run(1, P)[0], { from: { level: 1, step: 6 }, level: 3, step: 1, decor: ['b', 'a'] });
// Pokazené dáta: lety sa rátajú ďalej, nič nespadne; po oprave sa dorovná.
s.pilot = { level: 0, step: 0 };
for (const bad of [undefined, {}, { gaps: [], decor: ['a'] }, { gaps: [0], decor: ['a'] }, { gaps: [2], decor: [] }]) assert.equal(run(1, bad)[0].level, 0);
assert.deepEqual([s.pilot.step, run(1)[0].level], [5, 2]);
assert.deepEqual([pilot.badge({ level: 0, step: 1 }, P), pilot.badge({ level: 4, step: 0 }, P), pilot.badge(null, P), pilot.badge({ level: 1, step: 1 }, {})],
  [{ number: 1, part: 0.5 }, { number: 5, part: 0 }, { number: 1, part: 0 }, null]);

// 3) Práve raz s výplatou: jeden zápis, druhý vstup, obnovenie ani pristátie bez výplaty nič nepridajú.
const home = save5({ coins: 500, fuel: 2600, planes: { zelene: { capacity: 1, range: 5, engine: 0 } } });
start(home);
assert.deepEqual(now(), [{ level: 0, step: 0 }, {}]);
const flight = { from: 'bts', to: 'lon', passengers: 6, smiles: 3, stars: 4 };
assert.equal(trip.land(flight), true);
assert.deepEqual(now(), [{ level: 0, step: 0 }, {}], 'pristátie ešte neráta');
reload();   // hra zavretá pred výplatou
writes = 0;
assert.deepEqual(trip.settle().pilot, { from: { level: 0, step: 0 }, level: 0, step: 1, decor: [] });
assert.deepEqual([writes, disk().due], [1, null], 'mince, album aj úroveň jedným zápisom');
reload();
assert.deepEqual([trip.settle(), trip.land(flight), now()[0]], [null, false, { level: 0, step: 1 }]);
// Let domov sa ráta a druhý let je prvý postup.
trip.land({ ...flight, from: 'lon', to: 'bts' });
assert.deepEqual(trip.settle().pilot.decor, [cfg.decor[0]]);
assert.deepEqual(now(), [{ level: 1, step: 0 }, { [cfg.decor[0]]: 1 }]);

// 4) Cesta so zastávkami: každý úsek je let.
start(home);
const route = ['bts', 'tbs', 'dxb', 'sll'];
let leg = trip.depart({ from: 'bts', to: 'tbs', route, passengers: 6, smiles: 0 });
route.slice(1).forEach((to, i) => {
  if (i) { save.get().fuel = 2600; leg = trip.leg(); }
  assert.equal(trip.land({ ...leg, stars: 1 }), true);
  reload();
  trip.settle();
});
assert.deepEqual(now()[0], { level: 1, step: 1 });

// 5) Save v7 s rozletenou cestou a nevyplateným úsekom: nič sa nestratí, úroveň začína od nuly, dlh sa zaráta raz.
const trip7 = { route: ['bts', 'ath', 'cai'], at: 1, plane: 'zelene', passengers: 4, smiles: 0 };
const due7 = { from: 'bts', to: 'ath', passengers: 4, smiles: 2, stars: 3 };
const old = { ...save5({ coins: 90, location: 'ath', fuel: 800 }), saveVersion: 7, trip: trip7, due: due7, album: { visits: { lon: 3 } } };
start(old);
const kept = ({ saveVersion, pilot: p, decor, build, ...rest }) => rest;
assert.equal(disk().saveVersion, 12);
assert.deepEqual(now(), [{ level: 0, step: 0 }, {}]);
assert.deepEqual([disk().coins, disk().trip, disk().due, disk().album], [90, trip7, due7, { ...old.album, kept: { lon: 2 } }]);   // save 10 zapamätá stupeň
assert.deepEqual(kept(disk()).planes.zelene, old.planes.zelene);
trip.settle();
assert.deepEqual([now()[0], disk().trip, disk().coins > 90], [{ level: 0, step: 1 }, trip7, true]);

// 6) Pokazený záznam: nahradí sa len zlá hodnota, neznámy druh a zvyšok postupu ostanú, do .bak sa neodkladá.
for (const [raw, good] of [
  [{ pilot: { level: 4, step: -1 }, decor: { lampa: 2, zahon: 0, strom: 1.5, xxx: 3, plot: '2' } }, [{ level: 4, step: 0 }, { lampa: 2, xxx: 3 }]],
  [{ pilot: null, decor: null }, [{ level: 0, step: 0 }, {}]],
  [{ pilot: 'x', decor: [1] }, [{ level: 0, step: 0 }, {}]],
  [{ pilot: { level: 1e9, step: 2 }, decor: {} }, [{ level: 0, step: 2 }, {}]],
]) {
  start({ ...old, saveVersion: 8, due: null, ...raw });
  assert.deepEqual([now(), disk().coins, disk().trip, store.has(`${KEY}.bak`)], [good, 90, trip7, false], JSON.stringify(raw));
}

// 7) Záloha a obnova.
const file = (state) => JSON.stringify({ app: 'lietadla', backupVersion: 1, save: state, extra: {} });
const full = { ...old, saveVersion: 8, due: null, pilot: { level: 12, step: 3 }, decor: { lampa: 2, balony: 1 } };
start(full);
const made = backup.create().text;
assert.deepEqual([JSON.parse(made).save.pilot, JSON.parse(made).save.decor], [full.pilot, full.decor]);
start(home);
assert.equal(backup.restore(backup.read(made, all)), true);
reload();
assert.deepEqual(now(), [full.pilot, full.decor]);
assert.equal(backup.undo(), true);
reload();
assert.deepEqual(now(), [{ level: 0, step: 0 }, {}]);
const { save: from7 } = backup.read(file(old), all);
assert.deepEqual([from7.pilot, from7.decor], [{ level: 0, step: 0 }, {}], 'záloha v7 nemá úroveň');
for (const bad of [{ pilot: null }, { pilot: { level: 'x', step: 0 } }, { pilot: { level: 1, step: -1 } }, { decor: [] }, { decor: { lampa: 0 } }]) {
  assert.deepEqual(backup.read(file({ ...full, ...bad }), all), { ok: false, error: 'damaged' }, JSON.stringify(bad));
}
assert.deepEqual(backup.read(file({ ...full, saveVersion: 13 }), all), { ok: false, error: 'newer' });
assert.deepEqual(clean.cleanDecor({ a: 1 }), { a: 1 });

// Ikona albumu vo výplate: plná veľkosť, keď je roh voľný, menšia, keď by zakryla mincu, a vždy aspoň 64 px.
const { dockSpot } = await import('../src/three/arrival/math.js');
const coin = (cx, cy, r = 45) => ({ x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r });
const B = { size: 112, margin: 18 };
assert.deepEqual(dockSpot(B, [], 800), { size: 112, margin: 18 });
assert.deepEqual(dockSpot(B, [coin(400, 500)], 800), { size: 112, margin: 18 });
const near = dockSpot(B, [coin(145, 515)], 600);
assert.ok(near.size < 112 && Math.hypot(145 - near.margin - near.size / 2, 515 - (600 - near.margin - near.size / 2)) >= near.size / 2 + 45 + 6, `ikona sa zmenší: ${JSON.stringify(near)}`);
assert.deepEqual(dockSpot(B, [coin(60, 540)], 600), { size: 64, margin: 8 });

// Hlasy úrovne a poličky ozdôb.
const voice = data.get('voice');
for (const key of ['lvl_up', 'deco_open']) {
  assert.ok(voice[key]?.text && voice[key].file === `voice/sk/${key}.wav`, `data/voice: ${key}`);
  assert.ok(existsSync(new URL(`../assets/audio/${voice[key].file}`, import.meta.url)), `chýba nahrávka ${key}`);
}

console.log('pilot: OK');
