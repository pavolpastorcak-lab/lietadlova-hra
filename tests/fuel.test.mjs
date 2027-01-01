// Palivo aj na krátky let (N7): domov je vždy voľný, do najbližšieho mesta treba palivo a bez mincí ho nádrž doplní
// zadarmo, takže sa nikdy neuviazne. Všetky mestá, lietadlá a dolety; cesta a odbavenie z v100; nová hra.
// Spustenie: node tests/fuel.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { save5 } from './robot/saves.mjs';

let store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
globalThis.location = { search: '' };
console.warn = () => {};

const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, economy, routes, trip, pending] = await Promise.all(['data', 'save', 'economy', 'routes', 'trip', 'pending'].map(load));
data.collect({ cache: { json: { get: (key) => JSON.parse(readFileSync(new URL(`../data/${key}.json`, import.meta.url))) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations', 'airport'].map((k) => [k, data.get(k)]));
const ids = all.destinations.map((d) => d.id), km = routes.km, perCoin = all.economy.fuel.kmPerCoin;
const owned = all.planes.map((p) => p.id);

const start = (state, extra = []) => {
  store = new Map([...(state ? [[save.KEY, JSON.stringify(state)]] : []), ...extra]);
  save.lockWrites(false);
  save.load(all);
};
const plane = () => economy.activePlane();
const pin = (id) => economy.pinState(data.destination(id), plane());
const tap = () => economy.refuel(plane(), trip.need());   // ťuk na nádrž (mapa, glóbus, zastávka)
const put = (over, id = 'zelene', level = 0) => {
  const s = save.get();
  Object.assign(s, { activePlane: id, owned: [...owned], trip: null, due: null, ...over });
  s.planes[id] = { capacity: 0, range: level, engine: 0 };
};

// 1) Nová hra: plná nádrž, do prvého mesta sa letí hneď, netreba tankovať.
start(null);
assert.deepEqual([save.get().location, save.get().coins, economy.fuelInfo(plane()).missing, trip.need()], ['bts', 0, 0, 0], 'nová hra začína s plnou nádržou');
const first = routes.nearest('bts');
assert.deepEqual([pin(first), ids.some((id) => pin(id) === 'needFuel')], ['open', false]);

// 2) Doma s prázdnou nádržou nie je voľné žiadne mesto, ani najbližšie.
put({ location: 'bts', fuel: 0, coins: 0 });
assert.deepEqual([first, pin(first), ids.filter((id) => id !== 'bts' && pin(id) === 'open')], ['ber', 'needFuel', []]);

// 3) Bratislava → Berlín: presné sumy. Zadarmo len to, čo chýba, mince ostanú; s dosť mincami sa platí ako vždy.
const NEAR = km('bts', 'ber');
for (const [fuel, coins, paid, after] of [[0, 0, 0, NEAR], [0, 5, 0, NEAR], [0, 10, 0, NEAR], [0, 11, 11, 550], [0, 100, 18, 900],
  [450, 0, 0, NEAR], [450, 1, 0, NEAR], [450, 5, 5, 700], [450, 100, 9, 900], [NEAR, 0, 0, NEAR]]) {
  start(save5({ fuel, coins, planes: { zelene: { capacity: 0, range: 0, engine: 0 } } }));   // dolet 900
  const res = tap();
  assert.deepEqual([res.coins, save.get().coins, save.get().fuel, pin('ber')], [paid, coins - paid, after, 'open'], `palivo ${fuel}, mincí ${coins}`);
}

// 4) Najbližšie mesto za doletom (Káhira – Atény, Ulanbátar – Astana): plná nádrž stačí; po lete je prázdna.
for (const [here, id] of [['cai', 'zelene'], ['uln', 'zelene'], ['nbo', 'cervene']]) {
  start(save5());
  put({ location: here, fuel: 0, coins: 0 }, id);
  const to = routes.nearest(here), max = economy.planeRange(plane());
  assert.ok(km(here, to) > max, `${here}: najbližšie mesto je za doletom`);
  assert.deepEqual([pin(to), trip.need(), tap(), pin(to), save.get().coins], ['needFuel', max, { coins: 0, km: max }, 'open', 0], `${here} → ${to}`);
  assert.equal(trip.land({ from: here, to, passengers: 4 }), true);
  assert.equal(save.get().fuel, 0);
}

// 5) Nikdy sa neuviazne: každé mesto × lietadlo × dolet × prázdna a poloprázdna nádrž × 0, 5 a veľa mincí.
start(save5());
let cases = 0;
for (const p of all.planes) {
  p.range.forEach(({ value: range }, level) => {
    for (const here of ids) {
      for (const fuel of [0, Math.floor(range / 2)]) {
        for (const coins of [0, 5, 10000]) {
          put({ location: here, fuel, coins }, p.id, level);
          const tag = `${p.id} ${range} km, ${here}, palivo ${fuel}, mincí ${coins}`;
          const near = routes.nearest(here), cost = routes.legCost(here, near, range);
          assert.equal(cost, near === 'bts' ? 0 : Math.min(km(here, near), range), tag);
          if (here !== 'bts') assert.equal(pin('bts'), 'open', `${tag}: domov je voľný bez tankovania`);
          assert.equal(pin(near), fuel >= cost ? 'open' : 'needFuel', tag);
          const need = trip.need(), res = tap(), s = save.get();
          assert.equal(pin(near), 'open', `${tag}: po ťuku na nádrž sa dá letieť`);
          if (need - fuel > coins * perCoin) assert.deepEqual([res, s.fuel, s.coins], [{ coins: 0, km: cost - fuel }, cost, coins], `${tag}: zadarmo presne chýbajúce`);
          if (!coins) {
            const farther = ids.filter((id) => id !== here && id !== 'bts' && km(here, id) > Math.max(cost, fuel) && id !== near && pin(id) === 'open');
            assert.deepEqual(farther, [], `${tag}: ďalej sa zadarmo netankuje`);
            assert.deepEqual(tap(), { coins: 0, km: 0 }, `${tag}: druhý ťuk nič nepridá`);
          }
          cases += 1;
        }
      }
    }
  });
}

// 6) Zastávky: na každej ponúknutej ceste sa bez mincí a s prázdnou nádržou dá pokračovať aj do najbližšieho mesta.
let stops = 0, near = 0;
for (const p of all.planes) {
  p.range.forEach(({ value: range }, level) => {
    for (const from of ids) {
      for (const [, way] of routes.plan(from, range, all.economy.trip.maxStops)) {
        for (let at = 1; at < way.length - 1; at++) {
          put({ location: way[at], fuel: 0, coins: 0 }, p.id, level);
          save.get().trip = { route: way, at, plane: p.id, passengers: 4, smiles: 0 };
          tap();
          const tag = `${p.id} ${range} km, ${way} po úsek ${at}`;
          assert.equal(trip.step()?.state, 'go', tag);
          assert.ok(trip.leg(), tag);
          assert.equal(pin(routes.nearest(way[at])), 'open', tag);
          stops += 1;
          if (way[at + 1] === routes.nearest(way[at])) near += 1;
        }
      }
    }
  });
}
assert.ok(near > 0, 'sú aj zastávky, kde je ďalší úsek do najbližšieho mesta');

// 7) Rozletená cesta z v100, ktorej ďalší úsek bol zadarmo: teraz sa natankuje (aj zadarmo) a doletí.
const WAY = ['bts', 'tbs', 'dxb', 'mct'];
const old = save5({ saveVersion: 11, coins: 3, location: 'dxb', fuel: 40, planes: { zelene: { capacity: 1, range: 5, engine: 0 } },
  trip: { route: WAY, at: 2, plane: 'zelene', passengers: 6, smiles: 0 }, due: null });
start(old);
assert.deepEqual([trip.step(), trip.leg(), pin('mct')], [{ to: 'mct', state: 'fuel' }, null, 'needFuel']);
const kept = (s) => [s.coins, s.location, s.trip, s.unlocked, s.planes, s.album, s.pilot, s.build, s.decor, s.bestStars];
const before = kept(JSON.parse(store.get(save.KEY)));
assert.deepEqual(tap(), { coins: 0, km: km('dxb', 'mct') - 40 });
assert.deepEqual(kept(JSON.parse(store.get(save.KEY))), before, 'tankovanie zadarmo mení len palivo');
assert.equal(trip.land(trip.leg()), true);
assert.deepEqual([save.get().location, save.get().fuel, save.get().trip], ['mct', 0, null]);

// 8) Rozrobené odbavenie z v100 do najbližšieho mesta bez paliva: zahodí sa len postup v hale, save sa nemení.
const record = (to, done = ['checkin', 'bags']) => [pending.KEY, JSON.stringify({ version: 1, from: 'bts', to, plane: 'zelene', capacity: 4, done, smiles: 2 })];
start(save5({ saveVersion: 11, coins: 70, fuel: 100 }), [record('ber')]);
const disk = store.get(save.KEY);
assert.equal(pending.read(), null);
assert.deepEqual([store.has(pending.KEY), store.get(save.KEY)], [false, disk], 'lietadlo stojí doma, mince ani palivo sa nezmenili');
start(save5({ saveVersion: 11, coins: 70, fuel: NEAR }), [record('ber')]);
assert.deepEqual(pending.read()?.done, ['checkin', 'bags'], 's dosť palivom odbavenie ostane');

console.log(`OK: palivo — ${cases} priamych prípadov a ${stops} zastávok (z toho ${near} do najbližšieho mesta), nikde sa neuviazne`);
