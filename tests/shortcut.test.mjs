// Trasy so zastávkami: každá dvojica miest, lietadlo a stupeň proti hrubej sile, vynechaná druhá zastávka (L5),
// palivo a mince na skrátenom úseku, cesta uložená vo v74 a záloha. Spustenie: node tests/shortcut.test.mjs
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
const [data, save, economy, routes, trip, pending, backup] = await Promise.all(['data', 'save', 'economy', 'routes', 'trip', 'pending', 'backup'].map(load));
data.collect({ cache: { json: { get: (key) => JSON.parse(readFileSync(new URL(`../data/${key}.json`, import.meta.url))) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const ids = all.destinations.map((d) => d.id), km = routes.km, max = all.economy.trip.maxStops;
const near = Object.fromEntries(ids.map((a) => [a, routes.nearest(a)]));
const flyable = ids.filter((id) => routes.flyable(id));   // Maldivy (`needs`) nie sú cieľ ani zastávka

// 1) Hrubá sila so starým pravidlom: všetky najkratšie trasy s najmenším počtom zastávok.
function brute(from, to, range) {
  let paths = [[from]];
  const len = (p) => p.slice(1).reduce((sum, id, i) => sum + km(p[i], id), 0);
  for (let stops = 0; stops <= max; stops++) {
    const next = [], done = [];
    for (const p of paths) {
      const a = p[p.length - 1];
      for (const b of flyable) if (!p.includes(b) && (b === 'bts' || b === near[a] || km(a, b) <= range)) (b === to ? done : next).push([...p, b]);
    }
    if (done.length) {
      const best = Math.min(...done.map(len));
      return { stops, km: best, ways: done.filter((p) => len(p) === best) };
    }
    paths = next;
  }
  return null;
}

const old = new Map(), shortened = new Set();
let checked = 0;
for (const plane of all.planes) {
  plane.range.forEach(({ value: range }, level) => {
    const ranges = plane.range.slice(0, level + 1).map((r) => r.value);
    for (const a of ids) {
      const plan = routes.plan(a, range, max);
      assert.ok(!plan.has(a));
      for (const b of ids) {
        if (a === b) continue;
        const key = `${range} ${a} ${b}`;
        if (!old.has(key)) old.set(key, brute(a, b, range));
        const want = old.get(key), r = plan.get(b);
        assert.equal(!!r, !!want, `${key}: dosiahnuteľné mestá sa nemenia`);
        checked += 1;
        if (!r) continue;
        assert.ok(r[0] === a && r[r.length - 1] === b && new Set(r).size === r.length, `${r}`);
        const len = r.slice(1).reduce((sum, id, i) => sum + km(r[i], id), 0);
        if (want.stops < 2) assert.deepEqual([r.length - 2, len], [want.stops, want.km], `${key}: priamy let a jedna zastávka bez zmeny`);
        else if (r.length === 3) {
          assert.ok(want.ways.some((p) => p[1] === r[1] && near[p[2]] === b), `${key}: vynechaná len zastávka pred voľným úsekom`);
          assert.ok(km(r[1], b) > range && near[r[1]] !== b, `${key}: skrátený úsek je nad doletom`);
          shortened.add(key);
        } else assert.ok(near[r[2]] !== b && want.ways.some((p) => String(p) === String(r)), `${key}: dve zastávky ostali len s plateným posledným úsekom`);
        r.slice(1).forEach((id, i) => assert.notEqual(routes.legFuel(r, i, ranges), null, `${key}: ${r} úsek ${i + 1}`));
      }
    }
  });
}

// 2) Z Bratislavy sa mení presne šesť ciest z plánu; Madrid – Lisabon s jednou zastávkou ostáva.
const way = (to, range) => routes.plan('bts', range, max).get(to).join('-');
assert.deepEqual([way('fin', 900), way('lis', 1100), way('ist', 1100), way('fin', 1100), way('lis', 1300), way('gyd', 1500), way('lis', 2000)],
  ['bts-ber-fin', 'bts-par-lis', 'bts-rim-ist', 'bts-ber-fin', 'bts-zur-lis', 'bts-ist-gyd', 'bts-mad-lis']);

// 3) Dlhý úsek je povolený len na trase, ktorú hra sama ponúkla.
const R = [900, 1100, 1300, 1500, 2000, 2600];   // Vrábček po stupňoch
const need = (route, level, i = 1) => routes.legFuel(route, i, R.slice(0, level));
assert.equal(need(['bts', 'zur', 'lis'], 3), 1300, 'celý dolet');
assert.equal(need(['bts', 'zur', 'lis'], 4), 1500, 'po kúpe väčšieho doletu platí ďalej, treba novú plnú nádrž');
assert.equal(need(['bts', 'zur', 'lis'], 5), km('zur', 'lis'), 'v dolete je to obyčajný úsek');
assert.equal(need(['bts', 'zur', 'lis'], 2), null, 'pri 1 100 km ju hra neponúkla');
assert.equal(need(['bts', 'zur', 'lis'], 3, 0), km('bts', 'zur'), 'prvý úsek ako dnes');
for (const bad of [['bts', 'ist', 'mct'], ['bts', 'tbs', 'rak'], ['zur', 'bts', 'lis'], ['bts', 'zur', 'par', 'lis']]) assert.equal(need(bad, 3, bad.length - 2), null, `${bad}`);

// 4) Cesta Bratislava – Zürich – Lisabon (Vrábček 1 300 km): zastávka, palivo, mince.
const KEY = save.KEY;
const start = (state) => { store = new Map([[KEY, JSON.stringify(state)]]); save.lockWrites(false); save.load(all); };
const disk = () => JSON.parse(store.get(KEY));
const vrabec = (over = {}) => save5({ coins: 60, fuel: 1300, planes: { zelene: { capacity: 0, range: 2, engine: 0 } }, ...over });
const WAY = ['bts', 'zur', 'lis'];
const option = (id) => trip.options(economy.activePlane())[ids.indexOf(id)];
start(vrabec());
assert.deepEqual(option('lis'), { state: 'open', route: WAY });
const rec = pending.start('bts', 'zur', WAY);
assert.deepEqual(pending.read(), rec, 'odbavenie so skrátenou trasou po zavretí hry ostane');
assert.equal(trip.land(trip.depart({ from: 'bts', to: 'zur', route: WAY, passengers: 4, smiles: 2 })), true);
trip.settle();
assert.ok(trip.current(), 'na zastávke sa cesta nezahodí');
assert.deepEqual([trip.step(), trip.need(), trip.leg()], [{ to: 'lis', state: 'fuel' }, 1300, null]);
assert.equal(economy.pinState(data.destination('lis'), economy.activePlane()), 'locked', 'mimo cesty je Lisabon zo Zürichu ďaleko');
assert.deepEqual(option('lis'), { state: 'needFuel', route: ['zur', 'lis'] });

const stop = (over = {}) => vrabec({ saveVersion: 6, location: 'zur', fuel: 1300 - km('bts', 'zur'), trip: { route: WAY, at: 1, plane: 'zelene', passengers: 4, smiles: 0 }, due: null, ...over });
const price = Math.ceil(km('bts', 'zur') / 50);
for (const [have, left] of [[0, 0], [3, 3], [price - 1, price - 1], [price, 0], [100, 100 - price]]) {
  start(stop({ coins: have }));
  economy.refuel(economy.activePlane(), trip.need());
  assert.deepEqual([disk().coins, disk().fuel, trip.step().state, trip.need()], [left, 1300, 'go', 0], `${have} mincí`);
  assert.equal(option('lis').state, 'open');
}
assert.deepEqual(trip.leg(), { from: 'zur', to: 'lis', passengers: 4, smiles: 0, trip: true });
assert.equal(trip.land(trip.leg()), true);
assert.deepEqual([disk().location, disk().fuel, disk().trip, disk().due.to], ['lis', 0, null, 'lis'], 'po dlhom úseku je nádrž prázdna');

// Kúpa väčšieho doletu na zastávke: cesta platí ďalej s plnou nádržou.
start(stop({ coins: 9000 }));
assert.ok(economy.buyUpgrade(economy.activePlane(), 'range'));
economy.fillTank(economy.activePlane());   // ako hangár: darček k doletu
assert.deepEqual([economy.planeRange(economy.activePlane()), disk().fuel, trip.step()], [1500, 1500, { to: 'lis', state: 'go' }]);

// 5) Cesta uložená vo v74 (aj s Madridom) sa doletí tak, ako je uložená.
const MADRID = ['bts', 'zur', 'mad', 'lis'];
start(stop({ coins: 100, trip: { route: MADRID, at: 1, plane: 'zelene', passengers: 4, smiles: 0 } }));
assert.deepEqual([trip.step(), trip.need()], [{ to: 'mad', state: 'fuel' }, km('zur', 'mad')]);
economy.refuel(economy.activePlane(), trip.need());
assert.equal(trip.land(trip.leg()), true);
trip.settle();
assert.deepEqual([disk().trip.route, disk().trip.at, trip.step()], [MADRID, 2, { to: 'lis', state: 'fuel' }]);   // Lisabon je najbližší, tiež chce palivo
economy.refuel(economy.activePlane(), trip.need());
assert.equal(trip.land(trip.leg()), true);
assert.equal(disk().trip, null);

// 6) Záloha so skrátenou cestou.
start(stop({ coins: 40 }));
const restored = backup.read(backup.create().text, all);
assert.ok(restored.ok);
assert.deepEqual([restored.save.trip.route, restored.save.saveVersion], [WAY, 11]);

console.log(`OK: skrátené trasy, ${checked} dvojíc × lietadlo × stupeň proti hrubej sile, ${shortened.size} skrátených`);
