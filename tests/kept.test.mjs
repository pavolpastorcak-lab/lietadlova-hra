// S4: zvýšené prahy nič nezoberú (save 10, album.kept). Prechod zo save 1 až 9 aj zo zálohy, žiadna druhá oslava,
// prahy po poličkách, cena prvej stavby, koľko podôb sa dá kúpiť a vylepšenie. Spustenie: node tests/kept.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { save5, OLD_SAVES } from './robot/saves.mjs';

let store = new Map(), writes = 0;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); writes += 1; },
  removeItem: (k) => { store.delete(k); writes += 1; },
};
globalThis.location = { search: '' };
console.warn = () => {};

const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, trip, backup, album, builds, { keepOld }] = await Promise.all(
  ['data', 'save', 'trip', 'backup', 'album', 'builds', 'albumData'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const sou = data.get('souvenirs'), cfg = data.get('port/builds');
const home = (id) => sou.collections.find((c) => c.id === id);
const tiersOf = (city) => album.tiersOf(sou, city);

const KEY = save.KEY;
const start = (state) => {
  store = new Map(state ? [[KEY, JSON.stringify(state)]] : []);
  save.lockWrites(false);
  save.load(all);
  writes = 0;
  return save.get();
};
const disk = () => JSON.parse(store.get(KEY));
const file = (x) => JSON.stringify({ app: 'lietadla', backupVersion: 1, save: x, extra: {} });
const tierNow = (city) => album.cityTier(save.get().album, city, tiersOf(city));

// 1) Prahy po poličkách: každá má vlastné, rastúce, od 1; bez vlastných platia spoločné.
for (const c of sou.collections) assert.deepEqual([c.tiers.length, c.tiers[0], c.tiers[0] < c.tiers[1] && c.tiers[1] < c.tiers[2]], [3, 1, true], c.id);
assert.deepEqual(album.tiersOf({ tiers: [1, 3, 6], collections: [{ id: 'a', cities: ['x'] }] }, 'x'), [1, 3, 6]);

// 2) Save 9 so striebrom a zlatom podľa 1/3/6: po migrácii nič neklesne, aj keď sú dnes prahy vyššie.
const visits = { alg: 3, rak: 6, cai: 7, sto: 3, fin: 1, lon: 12, ber: 2 };
const had = { alg: 2, rak: 3, cai: 3, sto: 2, fin: 1, lon: 3, ber: 1 };
const v9 = { ...save5({ coins: 70 }), saveVersion: 9, album: { visits }, pilot: { level: 1, step: 0 }, decor: {}, build: { open: {}, got: {}, spots: {} } };
assert.ok(album.tier(visits.alg, tiersOf('alg')) < had.alg, 'test má význam len pri vyšších prahoch');
let s = start(v9);
assert.deepEqual([disk().saveVersion, disk().album.kept, disk().coins], [11, had, 70]);
assert.deepEqual(Object.keys(had).map(tierNow), Object.values(had));
assert.equal(album.shelfTier(s.album, home('sever').cities, home('sever').tiers), 0, 'Moskva ešte chýba');

// 3) Ani ešte vyššie prahy nič nezoberú a ďalšia návšteva nič neoslávi druhýkrát.
const steep = { ...sou, collections: sou.collections.map((c) => ({ ...c, tiers: [1, 30, 60] })) };
for (const city of Object.keys(had)) {
  const got = album.visit(s, city, steep), out = album.outcome(s.album, got, steep);
  assert.deepEqual([out.tier, out.up, out.shelf], [had[city], 0, false], city);
  assert.equal(s.album.kept[city], had[city], city);
}
assert.equal(album.dots(7, [1, 30, 60], 2).have, 0, 'bodky nikdy záporné');
assert.equal(album.dots(7, [1, 3, 6], 3), null);
// Polička, ktorú mal striebornú, sa po návšteve pri nových prahoch neohlási znova; prvá návšteva posledného mesta áno.
s = start({ ...v9, album: { visits: { alg: 3, rak: 3, cai: 3 } } });
assert.equal(album.outcome(s.album, album.visit(s, 'cai', sou), sou).shelf, false);
s = start({ ...v9, album: { visits: { alg: 1, rak: 1 } } });
const first = album.outcome(s.album, album.visit(s, 'cai', sou), sou);
assert.deepEqual([first.shelf, first.row, first.up, first.home], [true, 1, 1, 'pust']);
// Strieborná polička: oslávi sa raz, keď dosiahne striebro posledné mesto.
s = start({ ...v9, album: { visits: { alg: 1, rak: 1, cai: 1 } } });
s.album = { visits: { alg: 9, rak: 9, cai: tiersOf('cai')[1] - 1 }, kept: { alg: 2, rak: 2, cai: 1 } };
const silver = album.outcome(s.album, album.visit(s, 'cai', sou), sou);
assert.deepEqual([silver.shelf, silver.row, silver.up], [true, 2, 2]);
assert.equal(album.outcome(s.album, album.visit(s, 'cai', sou), sou).shelf, false);

// 4) Výplata zapíše stupeň tým istým jedným zápisom.
s = start({ ...v9, location: 'lon', album: { visits: { lon: 3 } }, due: { from: 'bts', to: 'lon', passengers: 4, smiles: 0, stars: 0 } });
trip.settle();
assert.deepEqual([writes, disk().album], [1, { visits: { lon: 4 }, kept: { lon: 2 } }]);

// 5) Všetky staré verzie sa načítajú (1 až 4 z pripravených save, 5 až 9 postupne).
const olds = [...OLD_SAVES.map((v) => v.stary), save5({ coins: 5 })];
for (let v = 6; v <= 9; v++) {
  olds.push({ ...save5({ coins: v }), saveVersion: v, trip: null, due: null, ...(v >= 7 ? { album: { visits: { rim: 6 } } } : {}),
    ...(v >= 8 ? { pilot: { level: 0, step: 1 }, decor: {} } : {}), ...(v >= 9 ? { build: { open: { lights: 2 }, got: { lights: 1 }, spots: { lights: 'lights' } } } : {}) });
}
assert.deepEqual(olds.map((o) => o.saveVersion), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
for (const old of olds) {
  s = start(old);
  const kept = old.saveVersion >= 7 ? { rim: 3 } : {};
  assert.deepEqual([disk().saveVersion, disk().coins, disk().album.kept], [11, old.coins, kept], `v${old.saveVersion}`);
  if (old.build) assert.deepEqual(disk().build, old.build, 'kúpené stavby a odomknutie ostávajú');
  const read = backup.read(file(old), all);
  assert.deepEqual([read.ok, read.save.saveVersion, read.save.album.kept], [true, 11, kept], `záloha v${old.saveVersion}`);
}
// Poškodený album neprekáža ani migrácii; nezmysel v zálohe sa odmietne.
assert.deepEqual(keepOld(null), { visits: {}, kept: {} });
assert.deepEqual(keepOld({ visits: { lon: 6 }, kept: { par: 3, ber: 9 } }), { visits: { lon: 6 }, kept: { par: 3, lon: 3 } });
s = start(v9);
for (const bad of [{ lon: 4 }, { lon: 0 }, { lon: 'x' }, [], 3]) {
  assert.deepEqual(backup.read(file({ ...disk(), album: { visits: {}, kept: bad } }), all), { ok: false, error: 'damaged' }, JSON.stringify(bad));
}

// 6) Ceny a podoby: prvá stavba v hre je lacnejšia, kúpiť sa dá najviac toľko podôb, koľko má model.
assert.deepEqual([cfg.firstPrice, cfg.price], [120, [300, 1000, 2000]]);
const three = { ...cfg, items: cfg.items.map((i) => ({ ...i, forms: 3 })) };
s = start({ ...v9, build: { open: { fire: 3, lights: 2 }, got: {}, spots: {} } });
s.coins = 10000;
assert.deepEqual(builds.offers(s, three).map((o) => [o.id, o.have, o.price]), [['lights', 0, 120], ['fire', 0, 120]]);
assert.equal(builds.upgrade(s, three, 'fire'), false, 'nekúpená sa nevylepšuje');
assert.equal(builds.buy(s, three, 'fire', 'b1'), true);
assert.deepEqual([s.coins, builds.price(s, three, 'fire'), builds.price(s, three, 'lights')], [9880, 1000, 300]);
const one = { ...cfg, items: cfg.items.map((i) => ({ ...i, forms: 1 })) };
assert.equal(builds.upgrade(s, one, 'fire'), false, 'model má len prvú podobu');
assert.equal(builds.upgrade(s, three, 'fire'), true);
assert.equal(builds.upgrade(s, three, 'fire'), true);
assert.equal(builds.upgrade(s, three, 'fire'), false, 'tri podoby sú strop');
assert.deepEqual([s.coins, s.build.got.fire], [6880, 3]);
assert.deepEqual(builds.offers(s, three).map((o) => o.id), ['lights']);
s.build.open.lights = 2;
assert.equal(builds.buy(s, three, 'lights', 'lights'), true);
assert.equal(builds.store(s, three, 'lights'), true);
assert.equal(builds.upgrade(s, three, 'lights'), false, 'v zásobe sa nevylepšuje');
assert.deepEqual(builds.offers(s, three), []);
assert.equal(builds.put(s, three, 'lights', 'lights'), true);
s.coins = 999;
assert.equal(builds.upgrade(s, three, 'lights'), false, 'málo mincí');
assert.deepEqual([s.coins, s.build.got.lights], [999, 1]);

// Parkovisko od K1 zarába podľa podoby (1/2/3 mince), aj to, ktoré syn kúpil a vylepšil skôr. Save sa nemení.
const { buildBonus } = await load('economy');
assert.deepEqual(cfg.items.find((i) => i.id === 'lot2').bonus, [1, 2, 3]);
for (const [tier, coins] of [[1, 1], [2, 2], [3, 3]]) {
  s = start({ ...v9, build: { open: { lot2: tier }, got: { lot2: tier }, spots: { lot2: 'lot2' } } });
  assert.equal(buildBonus(s, three), coins);
}

// Strop bonusu nesmie nič orezať: dnes stavby dajú spolu najviac 9, strop 11 necháva miesto na dve mince z K2.
const most = cfg.items.filter((i) => !i.decor).reduce((sum, i) => sum + (i.bonus?.[2] ?? cfg.bonus.perBuilding), 0);
assert.ok(most <= cfg.bonus.max && cfg.bonus.max === 11, `stavby dajú ${most}, strop ${cfg.bonus.max}`);

console.log('OK: kept — prahy po poličkách, nič sa nestratí, save 1 až 9 aj záloha, ceny a vylepšenie.');
