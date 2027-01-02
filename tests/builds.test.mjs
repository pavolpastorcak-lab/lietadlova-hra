// Stavanie na letisku (S3): dáta a miesta, odomykanie poličkou (len rastie), kúpa jedným zápisom, presun a zásoba,
// bonus, migrácia 8 → 9 a záloha, 0 mincí nikdy neuviazne, tempo ceny a stropy trojuholníkov modelov.
// Spustenie: node tests/builds.test.mjs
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
const [data, save, trip, backup, economy, routes, builds, check] = await Promise.all(
  ['data', 'save', 'trip', 'backup', 'economy', 'routes', 'builds', 'buildData'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const cfg = data.get('port/builds'), album = data.get('souvenirs'), price = cfg.price[0], first = cfg.firstPrice;

const KEY = save.KEY;
const start = (state) => {
  store = new Map(state ? [[KEY, JSON.stringify(state)]] : []);
  save.lockWrites(false);
  save.load(all);
  writes = 0;
  return save.get();
};
const disk = () => JSON.parse(store.get(KEY));
const cities = (shelf) => album.collections.find((c) => c.id === shelf).cities;
const full = (shelf, n = 1) => Object.fromEntries(cities(shelf).map((c) => [c, n]));

// 1) Dáta: bez chýb, miesta sa neprekrývajú (ani s pevnými stavbami), každá stavba má kam.
const errors = [];
check.checkBuilds({ 'port/builds': cfg, souvenirs: album, destinations: all.destinations }, errors);
assert.deepEqual(errors, []);
const box = (p) => { const [w, d] = p.size ? cfg.sizes[p.size] : [p.w, p.d]; return { x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z - d / 2, z1: p.z + d / 2 }; };
cfg.spots.forEach((p, i) => cfg.spots.slice(i + 1).forEach((q) => {
  const a = box(p), b = box(q);
  assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, `miesta ${p.id} a ${q.id} sa prekrývajú`);
}));
const count = (size) => cfg.spots.filter((p) => p.size === size).length;
assert.deepEqual([count('big'), count('small')], [5, 14]);
for (const it of cfg.items) assert.ok(cfg.spots.some((p) => builds.fits(cfg, it.id, p)), `${it.id} nemá miesto`);

// 1b) Chýbajúci aj nečitateľný súbor: hra beží ďalej bez stavieb alebo bez ozdôb a save ostane, aký bol.
const owned = { ...save5({ coins: 500 }), saveVersion: 10, album: { visits: full('juh') }, decor: { lampa: 1 },
  build: { open: { lights: 1 }, got: { lights: 1 }, spots: { lights: 'lights' } } };
for (const key of ['port/builds', 'souvenirs', 'decor/models']) {
  for (const broken of [undefined, '{"items": [', '[null]']) {
    data.collect({ cache: { json: { get: (k) => (k === key ? undefined : json(k)) }, text: { get: (k) => (k === key ? broken : JSON.stringify(json(k))) } } });
    const s = start(owned), before = JSON.stringify(s);
    builds.sync(s, data.get('port/builds'), data.get('souvenirs'));
    builds.placed(s, data.get('port/builds'));
    assert.equal(JSON.stringify(s), before, `${key} ${broken}: save sa zmenil`);
    if (broken !== '[null]') assert.equal(data.get(key), null, key);
  }
}
data.collect({ cache: { json: { get: (key) => json(key) } } });

// 2) Odomknutie: plná polička, a neskôr pridané mesto v zbierke nič nezoberie.
let s = start();
assert.deepEqual(s.build, { open: {}, got: {}, spots: {} });
s.album = { visits: full('stred') };
assert.equal(builds.sync(s, cfg, album), true);
assert.deepEqual(s.build.open, { bridge: 1 });
const more = { ...album, collections: album.collections.map((c) => (c.id === 'stred' ? { ...c, cities: [...c.cities, 'xxx'] } : c)) };
assert.equal(builds.sync(s, cfg, more), false);
assert.deepEqual(s.build.open, { bridge: 1 }, 'pridané mesto stavbu nezoberie');
assert.equal(builds.sync(s, undefined, album) || builds.sync(s, cfg, undefined), false, 'bez dát ticho');
s.album = { visits: full('stred', 3) };   // striebro stredu od 3 návštev
builds.sync(s, cfg, album);
assert.deepEqual(s.build.open, { bridge: 2 }, 'striebro sa zapíše');

// 3) Kúpa: bez mincí, zamknutá ani na zlé miesto nič nezmení; druhá kúpa tej istej neprejde.
s.coins = first - 1;   // prvá stavba v hre je lacnejšia
const before = JSON.stringify(s);
assert.equal(builds.buy(s, cfg, 'bridge', 'bridge'), false);
s.coins = price * 3;
for (const [id, where] of [['lot2', 'lot2'], ['bridge', 'b1'], ['bridge', 'x'], ['balony', 's1']]) assert.equal(builds.buy(s, cfg, id, where), false, `${id} na ${where}`);
assert.equal(JSON.stringify({ ...s, coins: first - 1 }), before);
assert.equal(builds.buy(s, cfg, 'bridge', 'bridge'), true);
assert.equal(builds.buy(s, cfg, 'bridge', 'bridge'), false);
assert.deepEqual([s.coins, s.build.got, s.build.spots], [price * 3 - first, { bridge: 1 }, { bridge: 'bridge' }]);

// 4) Presun, vrátenie do zásoby a ozdoby (len toľko kusov, koľko má).
s.build.open.fire = 1;
s.coins = price;
assert.equal(builds.buy(s, cfg, 'fire', 'b1'), true);
assert.equal(builds.put(s, cfg, 'fire', 'b2', 'b1'), true);
assert.deepEqual(builds.placed(s, cfg).map((p) => [p.id, p.spot.id]), [['bridge', 'bridge'], ['fire', 'b2']]);
assert.equal(economy.buildBonus(s, cfg), 2 * cfg.bonus.perBuilding);
assert.equal(builds.store(s, cfg, 'b2'), true);
assert.deepEqual([builds.stock(s, cfg).buildings, economy.buildBonus(s, cfg)], [['fire'], cfg.bonus.perBuilding]);
assert.equal(builds.put(s, cfg, 'fire', 'b3'), true);
assert.equal(builds.put(s, cfg, 'fire', 'b4'), false, 'stavba je len jedna');
s.decor = { balony: 2 };
assert.deepEqual([builds.put(s, cfg, 'balony', 's1'), builds.put(s, cfg, 'balony', 's2'), builds.put(s, cfg, 'balony', 's3')], [true, true, false]);
assert.equal(builds.put(s, cfg, 'balony', 'b1', 's1'), false, 'ozdoba nepatrí na veľké');
assert.equal(builds.put(s, cfg, 'balony', 's2', 's1'), false, 'obsadené');
assert.equal(builds.put(s, cfg, 'balony', 's3', 's1'), true);
assert.deepEqual(builds.stock(s, cfg).decor, {});
assert.equal(economy.buildBonus(s, cfg), 2 * cfg.bonus.perBuilding, 'ozdoby bonus nedávajú');
assert.equal(economy.buildBonus(s, { ...cfg, bonus: { perBuilding: 9, max: 10 } }), 10);
assert.equal(economy.buildBonus(s, null), 0);
// Iný bonus podľa stupňa len zmenou dát (S4); stavba bez vlastného zoznamu má perBuilding.
const tiered = { ...cfg, items: cfg.items.map((i) => (i.id === 'bridge' ? { ...i, bonus: [1, 2, 3] } : i)) };
s.build.got.bridge = 3;
assert.equal(economy.buildBonus(s, tiered), 3 + cfg.bonus.perBuilding);
assert.equal(economy.buildBonus(s, cfg), 2 * cfg.bonus.perBuilding);
s.build.got.bridge = 1;

// 5) Neznáme miesto a vec: sú v zásobe, zo save sa nemažú. Pokazené hodnoty vypadnú.
const odd = { open: { bridge: 1, hrad: 1 }, got: { bridge: 1, fire: 1 }, spots: { b99: 'fire', bridge: 'bridge', s4: 'ufo' } };
s = start({ ...save5(), saveVersion: 10, build: odd });
assert.deepEqual(s.build, odd);
assert.deepEqual([builds.placed(s, cfg).map((p) => p.id), builds.stock(s, cfg).buildings], [['bridge'], ['fire']]);
assert.equal(builds.put(s, cfg, 'fire', 'b1'), true);
assert.deepEqual(Object.values(s.build.spots).filter((v) => v === 'fire'), ['fire'], 'starý záznam miesta zmizne');
s = start({ ...save5(), saveVersion: 10, build: { open: { bridge: 'x', lot2: 2 }, got: 7, spots: { b1: 5 } } });
assert.deepEqual(s.build, { open: { lot2: 2 }, got: {}, spots: {} });

// 6) Migrácia 8 → 9 a záloha.
const v8 = { ...save5({ coins: 90, location: 'ath', fuel: 800 }), saveVersion: 8, album: { visits: full('juh') }, pilot: { level: 2, step: 1 }, decor: { lampa: 1 } };
s = start(v8);
assert.deepEqual([disk().saveVersion, disk().build, disk().coins, disk().album.visits, disk().decor],
  [12, { open: {}, got: {}, spots: {} }, 90, v8.album.visits, v8.decor]);
assert.equal(builds.sync(s, cfg, album), true, 'plná polička zo starého save stavbu odomkne');
assert.deepEqual(s.build.open, { lights: 1 });
const file = (x) => JSON.stringify({ app: 'lietadla', backupVersion: 1, save: x, extra: {} });
assert.deepEqual(backup.read(file(v8), all).save.build, { open: {}, got: {}, spots: {} }, 'záloha v8 nemá build');
assert.equal(backup.read(file({ ...disk(), build: odd }), all).ok, true);
for (const bad of [null, [], {}, { open: {}, got: {} }, { open: { a: 0 }, got: {}, spots: {} }, { open: {}, got: {}, spots: { a: 1 } }]) {
  assert.deepEqual(backup.read(file({ ...disk(), build: bad }), all), { ok: false, error: 'damaged' }, JSON.stringify(bad));
}

// 7) Výplata odomkne stavbu tým istým zápisom ako suvenír.
const visits = full('stred');
delete visits[cities('stred')[0]];
s = start({ ...save5({ location: cities('stred')[0] }), saveVersion: 10, album: { visits }, due: { from: 'bts', to: cities('stred')[0], passengers: 4, smiles: 0, stars: 0 } });
assert.ok(s.due, 'dlh sa načítal');
trip.settle();
assert.deepEqual([writes, disk().build.open], [1, { bridge: 1 }]);

// 7b) Bonus za stavby vo výplate: v tip aj v total, na priamom lete aj na každom úseku cesty práve raz.
const standing = { open: { bridge: 1, lights: 1 }, got: { bridge: 1, lights: 1 }, spots: { bridge: 'bridge', lights: 'lights' } };
const plain = economy.payout(4, 0, 0);
start({ ...save5(), saveVersion: 10, build: standing });
assert.deepEqual(economy.payout(4, 0, 0), { base: plain.base, tip: 2, total: plain.base + 2, build: 2 });
const direct = () => {
  s = start({ ...save5({ coins: 10 }), saveVersion: 10, build: standing });
  assert.equal(trip.land({ from: 'bts', to: 'ber', passengers: 4, smiles: 1, stars: 2 }), true);
  const paid = trip.settle();
  assert.equal(paid.pay.build, 2);
  assert.equal(disk().coins, 10 + paid.pay.total);
  assert.equal(trip.settle(), null, 'druhé vyplatenie nič nedá');
  assert.equal(disk().coins, 10 + paid.pay.total);
};
direct();
s = start({ ...save5({ coins: 0 }), saveVersion: 10, build: standing, trip: { route: ['bts', 'ber', 'lon'], at: 0, plane: 'zelene', passengers: 4, smiles: 0 } });
assert.ok(s.trip, 'cesta sa načítala');
let sum = 0;
for (const [from, to] of [['bts', 'ber'], ['ber', 'lon']]) {
  assert.equal(trip.land({ from, to, trip: true, passengers: 4, smiles: 0, stars: 0 }), true);
  const paid = trip.settle();
  assert.equal(paid.pay.build, 2, `úsek ${from}-${to}`);
  sum += paid.pay.total;
}
assert.equal(disk().coins, sum);
start({ ...save5(), saveVersion: 10, build: { ...standing, spots: {} } });
assert.equal(economy.payout(4, 0, 0).build, 0, 'stavba v zásobe nedáva nič');

// 7c) Kúpa a prerušenie: jeden zápis, po znovuotvorení hry jedna zrážka, druhá kúpa neprejde.
s = start({ ...save5({ coins: first + 40 }), saveVersion: 10, build: { open: { fire: 1 }, got: {}, spots: {} } });
assert.equal(builds.buy(s, cfg, 'fire', 'b1'), true);
save.save();
assert.equal(writes, 1);
const kept = disk();
s = start(kept);
assert.deepEqual([s.coins, s.build.got, s.build.spots], [40, { fire: 1 }, { b1: 'fire' }]);
s.coins = price * 2;
assert.equal(builds.buy(s, cfg, 'fire', 'b2'), false, 'druhá kúpa tej istej');
assert.equal(s.coins, price * 2);

// 8) Po kúpe bez mincí a bez paliva je po ťuku na nádrž vždy kam letieť.
for (const location of all.destinations.map((d) => d.id)) {
  start({ ...save5({ coins: 0, location, fuel: 0 }), saveVersion: 10 });
  economy.refuel(economy.activePlane(), trip.need());
  assert.ok(trip.options(economy.activePlane()).some((o, i) => o.state === 'open' && all.destinations[i].id !== location), `uviazol v ${location}`);
}

// 9) Tempo: šetriaci hráč (bez kvízu, chytí len polovicu hviezdičiek, úsmevy od polovice cestujúcich) má na
// prvú stavbu do 15 letov.
s = start();
let flights = 0;
while (s.coins < first && flights < 40) {
  const plane = economy.activePlane(), options = trip.options(plane);
  const to = all.destinations.filter((d, i) => d.id !== s.location && options[i].route?.length === 2 && (options[i].state === 'open' || d.id === routes.nearest(s.location)));
  assert.ok(to.length, `niet kam z ${s.location}`);
  const next = to[flights % to.length].id;
  economy.refuel(plane, trip.need());
  const f = routes.flight(s.location, next, economy.engineValue(plane)), spawned = Math.floor(f.durationSec / f.stars.every);
  const passengers = plane.capacity[0].value, stars = Math.round((spawned + Math.floor(spawned / 3) * 2) * 0.5);
  assert.equal(trip.land({ from: s.location, to: next, passengers, smiles: passengers / 2, stars }), true);
  trip.settle();
  flights += 1;
  s = save.get();
}
assert.ok(flights <= 15, `prvá stavba až po ${flights} letoch`);
console.log(`prvá stavba po ${flights} letoch`);

// 10) Stropy trojuholníkov (rozpočet letiska) pre každú stavbu a ozdobu.
const { buildingModel, lampsOf } = await import('../src/three/build/models.js');
const { buildDecor } = await import('../src/three/souvenirs/shape.js');
const ctx = { L: json('port/layout'), pal: json('port/palette'), look: cfg.look };
const tris = (g) => g.attributes.position.count / 3;
// Každá podoba: strop trojuholníkov, pôdorys a obrys iný než predošlá (výšková mapa po 2 × 2 jednotkách).
const outline = (list) => {
  const map = new Map();
  for (const g of list) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const cell = `${Math.floor(p.getX(i) / 2)},${Math.floor(p.getZ(i) / 2)}`;
      map.set(cell, Math.max(map.get(cell) || 0, p.getY(i)));
    }
  }
  return map;
};
const changed = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((k) => Math.abs((a.get(k) || 0) - (b.get(k) || 0)) >= 1.5).length;
const room = (it) => {
  if (!it.at) return { x0: -8, x1: 8, z0: -6, z1: 6 };
  const p = cfg.spots.find((q) => q.id === it.at), more = { lot2: 3.5, bridge: 2 }[it.id] ?? 0.8;   // parkovisko má vjazd od cesty, strecha mosta presahuje hore
  return { x0: p.x - p.w / 2 - more, x1: p.x + p.w / 2 + more, z0: p.z - p.d / 2 - more, z1: p.z + p.d / 2 + more };
};
for (const it of cfg.items) {
  assert.equal(it.forms, cfg.price.length, it.id);
  let before = null;
  const counts = [];
  for (let tier = 1; tier <= it.forms; tier++) {
    const list = buildingModel(it.id, { ...ctx, tier }), n = list.reduce((sum, g) => sum + tris(g), 0), a = room(it);
    assert.ok(n > 0 && n <= cfg.limits.tris[it.id], `${it.id} ${tier}: ${n}`);
    counts.push(n);
    for (const g of list) {
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      assert.ok(min.x >= a.x0 - 0.01 && max.x <= a.x1 + 0.01 && min.z >= a.z0 - 0.01 && max.z <= a.z1 + 0.01, `${it.id} ${tier} presahuje miesto`);
    }
    const now = outline(list);
    if (before) assert.ok(changed(before, now) >= 4, `${it.id} ${tier}: obrys ako predošlá podoba (${changed(before, now)})`);
    before = now;
  }
  console.log(`${it.id}: ${counts.join(' / ')} trojuholníkov (strop ${cfg.limits.tris[it.id]})`);
}
assert.ok(cfg.items.reduce((sum, i) => sum + cfg.limits.tris[i.id], 0) <= 6600, 'stropy stavieb spolu');
const recipes = json('decor/models');
const kinds = [...data.get('economy').pilot.decor, ...Object.values(album.gifts)];
assert.deepEqual(Object.keys(recipes).sort(), [...kinds].sort(), 'každá ozdoba má recept a každý recept sa dá získať');
for (const id of kinds) assert.ok(buildDecor(recipes[id]).triangles <= cfg.limits.tris.decor, id);
assert.equal(lampsOf('lights', ctx.L, ctx.pal).length, ctx.L.approach.count * 5);

// 11) Zväčšená ozdoba nepresiahne svoje miesto a miesto nezasahuje na cestu, plochu, lampu, dom ani strom.
const [{ buildScenery }, places, THREE] = await Promise.all(
  ['three/scenery', 'systems/places', 'three/three'].map((m) => import(`../src/${m}.js`)));
const k = cfg.look.decorScale, [sw, sd] = cfg.sizes.small;
for (const id of kinds) {
  const g = buildDecor(recipes[id]).geometry;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert.ok(k * Math.max(-min.x, max.x) <= sw / 2 && k * Math.max(-min.z, max.z) <= sd / 2, `${id} presahuje miesto`);
}
const bts = all.destinations.find((d) => d.id === cfg.city);
const world = { layout: ctx.L, pal: ctx.pal, scene: new THREE.Scene(), place: { ...places.spec(json('port/places'), ctx.pal, bts, 'sun'), flag: null } };
for (const _ of buildScenery(world));
const things = ['things', 'extra'].flatMap((n) => {
  const p = world.meshes[n].geometry.attributes.position;
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]).filter((v) => v[1] > 0.4);
});
for (const p of cfg.spots.filter((q) => q.size === 'small')) {
  const a = box(p);
  for (const r of [...ctx.L.roads, ...ctx.L.lots, ctx.L.apron]) assert.ok(a.x1 <= r.x0 || r.x1 <= a.x0 || a.z1 <= r.z0 || r.z1 <= a.z0, `${p.id} zasahuje na plochu`);
  assert.ok(!things.some(([x, , z]) => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1), `v mieste ${p.id} niečo stojí`);
}
assert.equal(buildingModel('hrad', ctx), null);

console.log('builds: OK');
