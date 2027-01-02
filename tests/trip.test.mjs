// Cesta so zastávkami (G3): trasy, výplata a palivo po úsekoch, zavretie hry v každom bode,
// migrácia, poškodené záznamy, záloha a priame lety bez zmeny. Spustenie: node tests/trip.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { save5 } from './robot/saves.mjs';

let store = new Map(), writes = 0, history = [];
const note = () => { writes += 1; history.push(new Map(store)); };
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); note(); },
  removeItem: (k) => { store.delete(k); note(); },
};
globalThis.location = { search: '' };
console.warn = () => {};

const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, economy, routes, trip, pending, backup] = await Promise.all(['data', 'save', 'economy', 'routes', 'trip', 'pending', 'backup'].map(load));
data.collect({ cache: { json: { get: (key) => JSON.parse(readFileSync(new URL(`../data/${key}.json`, import.meta.url))) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const ids = all.destinations.map((d) => d.id), km = routes.km, cfg = all.economy.trip;

const KEY = save.KEY;
const start = (state, extra = {}) => {
  store = new Map([[KEY, JSON.stringify(state)], ...Object.entries(extra)]);
  save.lockWrites(false);
  save.load(all);
  writes = 0; history = [];
};
const disk = () => JSON.parse(store.get(KEY));
const reload = () => { save.lockWrites(false); save.load(all); };   // hra sa zavrela a otvorila
// Zelené lietadlo s doletom 2 600 km: Maskat cez Tbilisi, Salála cez Tbilisi a Dubaj.
const far = (over = {}) => save5({ coins: 500, fuel: 2600, planes: { zelene: { capacity: 1, range: 5, engine: 0 } }, ...over });
const MCT = ['bts', 'tbs', 'mct'], SLL = ['bts', 'tbs', 'dxb', 'sll'];

// 1) Trasy proti hrubej sile a skrátené cesty: tests/shortcut.test.mjs.
const near = Object.fromEntries(ids.map((a) => [a, routes.nearest(a)]));
const from = (range) => ids.filter((id) => id !== 'bts' && !routes.plan('bts', range, cfg.maxStops).has(id)).length;
assert.equal(cfg.maxStops, 2);
assert.deepEqual([from(3200), from(2600), from(900)], [7, 9, 26], 'z Bratislavy: pri 3 200 km len sedem vodných miest nie (treba hydroplán), pri 2 600 km ani New York a Nairobi, pri 900 km 22 miest nie');
assert.deepEqual([routes.plan('bts', 2600, 2).get('mct'), routes.plan('bts', 2600, 2).get('sll')], [MCT, SLL]);
assert.equal(routes.plan('bts', 2600, 0).has('mct'), false, 'limit zastávok je z dát, nie z kódu');

// 2) Výber: priamy let má prednosť aj bez paliva, cez zastávku rozhoduje palivo na prvý úsek, bez trasy je zámok.
const option = (id) => trip.options(economy.activePlane())[ids.indexOf(id)];
start(far());
assert.deepEqual([option('tbs'), option('mct')], [{ state: 'open', route: ['bts', 'tbs'] }, { state: 'open', route: MCT }]);
start(far({ fuel: 1000 }));
assert.deepEqual([option('tbs'), option('mct')], [{ state: 'needFuel', route: ['bts', 'tbs'] }, { state: 'needFuel', route: MCT }]);
start(save5({ fuel: 900, planes: { zelene: { capacity: 0, range: 0, engine: 0 } } }));
assert.deepEqual(option('mct'), { state: 'locked', route: null });
start(far());
assert.equal(economy.pinState(data.destination('mct'), economy.activePlane()), 'locked', 'pravidlá plochej mapy sa nemenia');
// Maldivy (N5): ani s najväčším doletom a plnou nádržou; uložená cesta tam sa zahodí, poloha tam hru nezhodí.
start(save5({ fuel: 3200, owned: ['zelene', 'modre', 'cervene'], activePlane: 'cervene', planes: { zelene: { capacity: 0, range: 0, engine: 0 }, cervene: { capacity: 0, range: 3, engine: 0 } } }));
assert.deepEqual([option('mle'), economy.inRange(data.destination('mle'), economy.activePlane())], [{ state: 'locked', route: null }, false]);
start(far({ trip: { route: ['bts', 'sll', 'mle'], at: 0, plane: 'zelene', passengers: 6, smiles: 0 } }));
assert.equal(save.get().trip, null, 'cesta na Maldivy v zázname sa zahodí');
start(far({ location: 'mle' }));   // na vode bez hydroplánu sa stáť nedá (W2a): hra sa vráti do Bratislavy
assert.deepEqual([save.get().location, economy.pinState(data.destination('mle'), economy.activePlane()), economy.pinState(data.destination('bts'), economy.activePlane())], ['bts', 'locked', 'open']);
assert.ok(trip.options(economy.activePlane()).length === ids.length && routes.nearest('mle') !== 'mle');

// 3) Celá cesta s dvoma zastávkami, po každom kroku sa hra zavrie a otvorí.
start(far({ coins: 60 }));
let pass = trip.depart({ from: 'bts', to: 'tbs', route: SLL, passengers: 6, smiles: 9 });
assert.deepEqual(pass, { from: 'bts', to: 'tbs', passengers: 6, smiles: 9, trip: true });
assert.deepEqual([writes, disk().fuel, disk().location, disk().trip], [1, 2600, 'bts', { route: SLL, at: 0, plane: 'zelene', passengers: 6, smiles: 9 }]);
let coins = 60, fuel = 2600;
SLL.slice(1).forEach((to, i) => {
  const a = SLL[i], last = to === 'sll';
  reload();
  assert.deepEqual(trip.step(), { to, state: 'go' });
  pass = trip.leg();
  assert.deepEqual(pass, { from: a, to, passengers: 6, smiles: i ? 0 : 9, trip: true }, 'úsmevy z letiska len v prvom úseku');
  assert.deepEqual([trip.leg(to), trip.leg('sll'), trip.leg('lon')], [pass, pass, null], 'pokračuje len zastávka alebo cieľ');
  if (i === 0) assert.equal(trip.leg('dxb'), null, 'ďalšia zastávka cesty nie je najbližšia');
  // Pristátie: jeden zápis, opakovanie nič neurobí.
  writes = 0;
  const landed = { ...pass, smiles: pass.smiles + 4, stars: 3 + i };
  assert.equal(trip.land(landed), true);
  fuel -= km(a, to);
  assert.equal(writes, 1, 'pristátie je jeden zápis');
  const after = store.get(KEY);
  assert.deepEqual([disk().location, disk().fuel, disk().coins, disk().due], [to, fuel, coins, { from: a, to, passengers: 6, smiles: landed.smiles, stars: 3 + i }]);
  assert.deepEqual(disk().trip, last ? null : { route: SLL, at: i + 1, plane: 'zelene', passengers: 6, smiles: 0 });
  assert.equal(trip.land(landed), false);
  reload();
  assert.equal(trip.land(landed), false);
  assert.equal(store.get(KEY), after, 'druhé pristátie toho istého úseku nič nezmenilo');
  // Výplata: jeden zápis, druhá nič nedá.
  writes = 0;
  const first = i === 1, paid = trip.settle(first), f = routes.flight(a, to);
  const want = economy.payout(6, landed.smiles, 3 + i, f.payMult, first);
  assert.deepEqual(paid.pay, want);
  coins += want.total;
  assert.deepEqual([writes, disk().coins, disk().due, disk().bestStars[`${a}-${to}`]], [1, coins, null, 3 + i], 'mince, rekord a dlh jedným zápisom');
  assert.equal(trip.settle(true), null);
  reload();
  assert.equal(trip.settle(), null);
  assert.equal(disk().coins, coins);
  if (last) return;
  // Zastávka: tankovanie za mince raz, po zavretí hry sa znova neplatí.
  const next = trip.step();
  assert.equal(next.state, fuel >= Math.min(km(to, next.to), 2600) ? 'go' : 'fuel');   // aj najbližšie mesto chce palivo
  if (next.state === 'fuel') {
    assert.equal(trip.leg(), null, 'bez paliva sa neletí');
    const missing = 2600 - fuel;
    writes = 0;
    const res = economy.refuel(economy.activePlane(), trip.need());
    const price = Math.min(coins, Math.ceil(missing / 50));
    assert.deepEqual([res.coins, writes], [price, 1]);
    coins -= price;
    fuel += res.km;
    reload();
    assert.deepEqual([trip.step().state, trip.need(), disk().coins, disk().fuel], ['go', 0, coins, fuel]);
  }
});
assert.equal(trip.step(), null, 'v cieli cesta skončila');

// 4) V žiadnom zápise nie je polovičný stav: mince, dlh, poloha a postup idú spolu.
start(far({ coins: 0 }));
trip.land(trip.depart({ from: 'bts', to: 'tbs', route: MCT, passengers: 6, smiles: 2 }));
trip.settle();
history.map((h) => JSON.parse(h.get(KEY))).forEach((s) => {
  if (s.trip) assert.equal(s.trip.route[s.trip.at], s.location);
  assert.ok(s.due ? s.coins === 0 && s.location === 'tbs' && s.fuel < 2600 : s.location === 'bts' ? s.coins === 0 && s.fuel === 2600 : s.coins > 0);
});

// 5) Tankovanie na zastávke: 0, málo, presne a dosť mincí; bez cesty zadarmo len po najbližšie mesto.
const LEG = km('tbs', 'mct');
const stop = (over = {}) => far({ saveVersion: 6, location: 'tbs', fuel: 250, trip: { route: MCT, at: 1, plane: 'zelene', passengers: 6, smiles: 0 }, due: null, ...over });
const enough = Math.ceil((LEG - 250) / 50);
for (const [have, pay, after] of [[0, 0, LEG], [enough - 1, 0, LEG], [enough, enough, 250 + enough * 50], [500, 47, 2600]]) {
  start(stop({ coins: have }));
  assert.equal(trip.need(), LEG);
  const res = economy.refuel(economy.activePlane(), trip.need());
  assert.deepEqual([res.coins, disk().coins, disk().fuel, trip.step().state], [pay, have - pay, after, 'go'], `${have} mincí`);
  if (!have) assert.deepEqual(economy.refuel(economy.activePlane(), trip.need()), { coins: 0, km: 0 }, 'zadarmo len po najbližší úsek a len raz');
}
start(stop({ coins: 0, trip: null }));
const NEAR = km('tbs', near.tbs);
assert.deepEqual([near.tbs, trip.need()], ['gyd', NEAR]);
assert.deepEqual([economy.refuel(economy.activePlane(), trip.need()), disk().coins, disk().fuel], [{ coins: 0, km: NEAR - 250 }, 0, NEAR], 'mimo cesty zadarmo len po najbližšie mesto');
assert.deepEqual([trip.need(), economy.refuel(economy.activePlane(), trip.need())], [0, { coins: 0, km: 0 }], 'ďalej ako najbližšie mesto sa zadarmo netankuje');
start(stop({ coins: 0, location: 'dxb', trip: { route: ['bts', 'tbs', 'dxb', 'mct'], at: 2, plane: 'zelene', passengers: 6, smiles: 0 }, fuel: 0 }));
assert.deepEqual([near.dxb, trip.step().state, trip.need(), trip.leg()], ['mct', 'fuel', km('dxb', 'mct'), null], 'aj do najbližšieho mesta treba palivo');
assert.deepEqual([economy.refuel(economy.activePlane(), trip.need()), trip.step().state], [{ coins: 0, km: km('dxb', 'mct') }, 'go']);

// 6) Čo cestu zruší a čo nie. Väčší dolet: pokračuje sa po uloženej trase. Iné lietadlo ju pozastaví.
start(stop({ coins: 9000 }));
assert.ok(economy.buyUpgrade(economy.activePlane(), 'capacity') && trip.current());
assert.ok(economy.buyPlane('modre'));
assert.deepEqual([trip.current(), trip.step(), trip.leg(), trip.need()], [null, null, null, 0]);
assert.ok(disk().trip, 'iné lietadlo: cesta je pozastavená');
assert.ok(economy.setActivePlane('zelene'));
assert.equal(trip.step().to, 'mct');
start(stop({ fuel: 2600, location: 'tbs', trip: { route: ['tbs', 'dxb', 'mct'], at: 0, plane: 'zelene', passengers: 6, smiles: 0 } }));
assert.ok(km('tbs', 'mct') <= 2600);
assert.deepEqual(option('mct'), { state: 'open', route: ['tbs', 'dxb', 'mct'] }, 'cieľ rozletenej cesty má uloženú trasu, nie novú');
assert.deepEqual(trip.leg('mct').to, 'dxb');
start(stop());
trip.drop();
assert.equal(disk().trip, null);
start(stop());
assert.equal(trip.land({ from: 'tbs', to: 'lon', passengers: 6 }), true);
assert.deepEqual([writes, disk().location, disk().trip, disk().due.to], [1, 'lon', null, 'lon'], 'priamy let inam: cesta s inou polohou padne v tom istom zápise');
start(stop());
save.get().location = 'lon';
assert.equal(trip.current(), null);
assert.equal(disk().trip, null);

// 7) Poškodené záznamy sa zahodia, zvyšok save ostane; nikdy sa neodloží do .bak.
const T = stop().trip, D = { from: 'bts', to: 'tbs', passengers: 6, smiles: 5, stars: 4 };
const badTrips = [1, 'x', [], {}, { ...T, route: 'x' }, { ...T, route: ['bts', 'tbs'] }, { ...T, route: ['bts', 'tbs', 'xxx'] }, { ...T, route: ['bts', 'tbs', 'bts'] },
  { ...T, route: [null, 'tbs', {}] }, { ...T, at: 0 }, { ...T, at: 2 }, { ...T, at: -1 }, { ...T, at: 1.5 }, { ...T, at: '1' }, { ...T, plane: 'modre' }, { ...T, plane: null },
  { ...T, passengers: 0 }, { ...T, passengers: 999 }, { ...T, passengers: '6' }, { ...T, smiles: -1 }, { ...T, smiles: 1e6 }, { ...T, smiles: null }];
const badDues = [1, [], {}, { ...D, to: 'lon' }, { ...D, from: 'tbs' }, { ...D, from: 'xxx' }, { ...D, passengers: 999 }, { ...D, passengers: 0 },
  { ...D, smiles: 1e6 }, { ...D, stars: 1e6 }, { ...D, stars: -1 }, { ...D, stars: '4' }, { ...D, stars: 1.5 }];
for (const [bad, field, other, good] of [...badTrips.map((b) => [b, 'trip', 'due', D]), ...badDues.map((b) => [b, 'due', 'trip', T])]) {
  start(stop({ [field]: bad, [other]: good, coins: 77 }));
  const s = disk(), name = `${field} ${JSON.stringify(bad)}`;
  assert.deepEqual([s[field], s[other], s.coins, s.location, s.fuel, store.has(`${KEY}.bak`)], [null, good, 77, 'tbs', 250, false], name);
  const r = backup.read(JSON.stringify({ app: 'lietadla', backupVersion: 1, save: stop({ [field]: bad, coins: 77 }), extra: {} }), all);
  assert.ok(r.ok && r.save[field] === null && r.save.coins === 77, `záloha: ${name}`);
}
// Stropy neorežú žiadnu skutočnú výplatu: najviac cestujúcich, všetky úsmevy a každá hviezdička najdlhšieho letu.
const seats = Math.max(...all.planes.flatMap((p) => p.capacity.map((c) => c.value))), bags = data.get('airport').security.bags;
assert.ok(cfg.maxSmiles >= 2 * (seats + seats + bags + 1), 'úsmevy: kufre, kontrola, hádanka a tváre v lete s rezervou');
const F = all.flights, starsMax = Math.max(...F.byKm.map((t) => Math.ceil(t.durationSec / F.base.stars.every) * 3));
assert.ok(cfg.maxStars >= 2 * starsMax, `hviezdičky: najviac ${starsMax} za let`);

// 8) Save v5 zo skutočnej hry: viac lietadiel, odomknutia, rozrobené odbavenie bez `route`. Zmení sa len verzia a pribudnú null.
const old = { saveVersion: 5, coins: 1234, planes: { zelene: { capacity: 2, range: 4, engine: 1 }, modre: { capacity: 1, range: 1, engine: 0 }, cervene: { capacity: 0, range: 0, engine: 0 } },
  activePlane: 'modre', owned: ['zelene', 'modre'], unlocked: ['bts', 'lon', 'par'], location: 'par', fuel: 1375, bestStars: { 'bts-lon': 7, 'lon-par': 4 } };
const waiting = { version: 1, from: 'par', to: 'lon', plane: 'modre', capacity: 8, done: ['checkin', 'bags'], smiles: 8 };
start(old, { [pending.KEY]: JSON.stringify(waiting) });
const added = { saveVersion: 12, terminal: 0, trip: null, due: null, album: { visits: {}, kept: {} }, pilot: { level: 0, step: 0 }, decor: {}, build: { open: {}, got: {}, spots: {} } };
assert.deepEqual(disk(), { ...old, ...added, planes: { ...old.planes, hydro: { capacity: 0, range: 0, engine: 0 } } });
assert.deepEqual(pending.read(), waiting, 'rozrobené odbavenie bez trasy platí ďalej');
assert.deepEqual([trip.current(), trip.due(), store.has(`${KEY}.bak`)], [null, null, false]);
const restored = backup.read(JSON.stringify({ app: 'lietadla', backupVersion: 1, save: old, extra: {} }), all);
assert.deepEqual(restored.save, { ...old, ...added, planes: { ...old.planes, hydro: { capacity: 0, range: 0, engine: 0 } } });

// 9) Rozrobené odbavenie s trasou.
start(far());
const rec = pending.start('bts', 'tbs', MCT);
assert.deepEqual(rec.route, MCT);
assert.deepEqual(pending.read(), rec);
for (const route of [['bts', 'tbs'], ['bts', 'ist', 'mct'], ['tbs', 'bts', 'mct'], ['bts', 'tbs', 'tbs'], ['bts', 'tbs', 'xxx'], ['bts', 'tbs', 'rak'], 'bts', null]) {
  store.set(pending.KEY, JSON.stringify({ ...rec, route }));
  assert.equal(pending.read(), null, JSON.stringify(route));
}

// 10) Záloha, obnova a vrátenie s rozletenou cestou aj nevyplateným úsekom.
start(stop({ due: D, coins: 40 }));
const file = backup.create(), mine = store.get(KEY);
trip.settle();
trip.drop();
const played = store.get(KEY), parsed = backup.read(file.text, all);
assert.ok(parsed.ok);
assert.ok(backup.restore(parsed));
assert.equal(store.get(KEY), mine);
trip.drop(); trip.settle();
assert.equal(store.get(KEY), mine, 'zámok: stará hra v pamäti obnovenú cestu nezmaže');
reload();
assert.deepEqual([trip.due(), trip.current()], [D, T]);
assert.ok(backup.undo());
assert.equal(store.get(KEY), played);
reload();
assert.deepEqual([trip.due(), trip.current()], [null, null]);

// 11) Priame lety: depart nič nezapíše, pristátie založí dlh jedným zápisom a vyplatí sa práve raz. Čísla ako vo v64.
start(far({ coins: 60 }));
const direct = { from: 'bts', to: 'lon', passengers: 6, smiles: 9 };
assert.equal(trip.depart(direct), direct);
assert.equal(writes, 0);
const down = { ...direct, stars: 3 }, owed = { from: 'bts', to: 'lon', passengers: 6, smiles: 9, stars: 3 };
assert.equal(trip.land(down), true);
assert.equal(writes, 1, 'pristátie je jeden zápis');
assert.deepEqual([disk().location, disk().fuel, disk().coins, disk().trip, disk().due], ['lon', 2600 - 1320, 60, null, owed]);
let landedDisk = store.get(KEY);
reload();   // zavretie hry alebo domov na pristátí: dlh po otvorení ostáva
assert.deepEqual(trip.due(), owed);
assert.equal(trip.land(down), false);
assert.equal(store.get(KEY), landedDisk, 'druhé pristátie toho istého letu nič nezmenilo');
writes = 0;
assert.deepEqual(trip.settle(true).pay, { base: 36, tip: 17, total: 53, build: 0 });
assert.deepEqual([writes, disk().coins, disk().due, disk().bestStars['bts-lon']], [1, 113, null, 3]);
assert.equal(trip.settle(true), null);
reload();
writes = 0;
assert.equal(trip.land(down), false, 'po výplate ten istý let dlh znova nezaloží');
assert.equal(writes, 0);
assert.deepEqual(economy.payout(4, 0, 0, routes.flight('bts', 'zur').payMult), { base: 20, tip: 0, total: 20, build: 0 });
// Let, ktorý nesedí s polohou alebo by po načítaní o dlh prišiel, a skúška z URL: nezapíše sa nič a nespadne to.
for (const bad of [{ ...down, from: 'par' }, { ...down, to: 'bts' }, { ...down, to: 'xxx' }, { ...down, to: undefined }, { ...down, from: undefined },
  { ...down, passengers: undefined }, { ...down, passengers: 999 }, { ...down, smiles: 1e6 }, { ...down, stars: 1e6 }, {}]) {
  start(far());
  assert.equal(trip.land(bad), false, JSON.stringify(bad));
  assert.deepEqual([writes, disk().location, disk().fuel, disk().due], [0, 'bts', 2600, null], JSON.stringify(bad));
}
assert.deepEqual([trip.isFlight(down), trip.isFlight({ to: 'lon' }), trip.isFlight({}), trip.isFlight({ from: 'lon', to: 'lon' })], [true, false, false, false]);
// Nevyplatený dlh neprepíše ani ďalší let.
start(far());
trip.land(down);
landedDisk = store.get(KEY);
assert.equal(trip.land({ from: 'lon', to: 'par', passengers: 6 }), false);
assert.equal(store.get(KEY), landedDisk);
start(far({ coins: 10, fuel: 100 }));
assert.deepEqual([economy.refuel(economy.activePlane()), disk().coins, disk().fuel], [{ coins: 10, km: 500 }, 0, 600]);

console.log('OK: cesta so zastávkami');
