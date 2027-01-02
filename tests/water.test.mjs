// Vodné miesta (W2a Maldivy, W3 Bled a Loch Ness): pokazený save nič nestratí, z vody vzlietne len hydroplán, voda nikdy nie je zastávka
// a móla sedia pod všetkým, čo na nich stojí. Spustenie: node tests/water.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };
globalThis.location = { search: '' };
const warned = [];   // „poškodený save“ by znamenal stratu postupu
console.warn = (...a) => { warned.push(a.join(' ')); };

const json = (key) => JSON.parse(readFileSync(new URL(`../data/${key}.json`, import.meta.url)));
const load = (m) => import(`../src/systems/${m}.js`);
const [data, save, economy, routes, backup] = await Promise.all(['data', 'save', 'economy', 'routes', 'backup'].map(load));
const { pickLevel } = await import('../src/scenes/apron/pick.js');
data.collect({ cache: { json: { get: json } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const top = (p) => p.range[p.range.length - 1].value;
const [, , cervene, hydro] = all.planes, stops = all.economy.trip.maxStops, ids = all.destinations.map((d) => d.id);

// 1) Maldivy sú otvorené, majú typ okolia s vodou a hlasy.
const mle = data.destination('mle'), places = data.get('port/places');
const wet = all.destinations.filter((d) => d.needs), wetIds = wet.map((d) => d.id), types = wet.map((d) => places.types[d.place].water);
assert.deepEqual([wetIds, mle.place], [['mle', 'bled', 'ness', 'gei', 'vik', 'van', 'baj'], 'maldivy']);
for (const d of wet) assert.deepEqual([d.closed, d.needs, d.needVoice, d.needVoiceOwned], [undefined, 'water', 'need_water', 'use_hydro'], d.id);
assert.ok(!json('port/places').types.bled && json('port/water').types.bled, 'jazerá sú v data/port/water.json');
const water = places.types.maldivy.water;
assert.ok(water.draft > 0 && water.level < 0);
const said = wetIds.flatMap((id) => [`dest_${id}`, `land_${id}`, `sou_${id}`]);
// Slovinské a nórske stanovištia (Uganda a Kanada hovoria anglicky, na Bajkale sa po rusky nahrávky nerobili).
const slovene = ['sl', 'no'].flatMap((lang) => ['checkin', 'bags', 'security', 'gate', 'boarding_water', 'takeoff'].map((k) => `st_${k}_${lang}`));
for (const key of [...said, ...slovene, 'need_water', 'use_hydro', 'st_boarding_water', 'st_boarding_water_en', 'st_stand_water', 'st_land_steer_water', 'st_water_only']) {
  const v = data.get('voice')[key];
  assert.ok(v, key);
  assert.ok(readFileSync(new URL(`../assets/audio/${v.file}`, import.meta.url)).length > 1000, `súbor ${v.file}`);
}

// 2) Zlý save: na vode so suchým lietadlom. S vlastneným hydroplánom sa vyberie on, nič iné sa nemení.
const base = () => ({ saveVersion: 12, coins: 777, planes: {}, activePlane: 'cervene', owned: ['zelene', 'cervene'], unlocked: ids, location: 'mle', fuel: 9999 });
const read = (s) => { store.set(save.KEY, JSON.stringify(s)); save.load(all); return save.get(); };
const due = { from: 'sll', to: 'mle', passengers: 8, smiles: 3, stars: 2 };
let s = read({ ...base(), owned: ['zelene', 'cervene', 'hydro'], due });
assert.deepEqual([s.activePlane, s.location, s.coins, s.due], ['hydro', 'mle', 777, due]);
assert.equal(s.fuel, hydro.range[0].value, 'palivo podľa nádrže hydroplánu');

// Bez hydroplánu: Bratislava; nevyplatený let aj rozletená cesta platia odtiaľ, mince ostávajú.
const trip = { route: ['bts', 'sll', 'mle', 'dxb', 'lon'], at: 2, plane: 'cervene', passengers: 8, smiles: 3 };
s = read({ ...base(), due, trip });
assert.deepEqual([s.location, s.activePlane, s.coins], ['bts', 'cervene', 777]);
assert.deepEqual(s.due, { ...due, to: 'bts' });
assert.deepEqual(s.trip, { ...trip, route: ['bts', 'dxb', 'lon'], at: 0 });
assert.equal(s.fuel, economy.planeRange(cervene));
s = read({ ...base(), due: { ...due, from: 'bts' } });
assert.deepEqual([s.location, s.due], ['bts', { ...due, from: 'mle', to: 'bts' }]);
// Záloha prejde tou istou opravou.
const file = JSON.stringify({ app: 'lietadla', backupVersion: 1, save: { ...base(), due }, extra: {} });
assert.deepEqual([backup.read(file, all).save.location, backup.read(file, all).save.due.to], ['bts', 'bts']);
// Dobrý save na vode ostáva, ako bol.
s = read({ ...base(), activePlane: 'hydro', owned: ['zelene', 'hydro'], fuel: 2000, due });
assert.deepEqual([s.location, s.activePlane, s.fuel, s.due], ['mle', 'hydro', 2000, due]);

assert.deepEqual(warned.filter((w) => w.includes('save')), []);

// 3) Na vode sa suché lietadlo nedá vybrať ani kúpiť; kúpa neodpočíta mince.
s.coins = 100000;
assert.equal(economy.canUse(hydro), true);
assert.equal(economy.canUse(cervene), false);
assert.equal(economy.setActivePlane('zelene'), false);
assert.equal(economy.buyPlane('cervene'), false);
assert.deepEqual([s.activePlane, s.coins, s.owned], ['hydro', 100000, ['zelene', 'hydro']]);
s.location = 'sll';
assert.equal(economy.setActivePlane('zelene'), true);
assert.equal(economy.buyPlane('cervene'), true);
assert.ok(s.coins < 100000 && s.activePlane === 'cervene');

// 4) Voda nie je najbližšie mesto ani zastávka a neuvoľňuje sa na nej.
for (const plane of all.planes) {
  for (const from of ids) {
    for (const r of plane.range) {
      for (const [to, way] of routes.plan(from, r.value, stops, plane)) {
        assert.ok(way.slice(1, -1).every((c) => !wetIds.includes(c)), `${plane.id} ${from}>${to}: ${way}`);
      }
    }
  }
}
for (const id of wetIds) {
  assert.equal(ids.some((from) => routes.legal(from, id, 0, hydro)), false, `${id}: ani ako najbližšie mesto za doletom`);
  for (const to of ids) assert.equal(pickLevel(id, to), null, `uvoľňovanie na vode ${id} ${to}`);
}
for (const w of types) assert.deepEqual([w.level, w.draft], [water.level, water.draft], 'všetky vodné miesta majú rovnakú hladinu a ponor (móla sú spoločné)');

// 5) Móla: pod vlajkami, mincami, bránou, cestou k lietadlu aj zaparkovanou lávkou; plaváky na ne nenarazia.
const layout = json('port/layout'), decks = layout.pier.decks, shape = json('port/models').find((m) => m.id === 'kacica');
const onDeck = (x, z, r = 0) => [[-r, -r], [r, -r], [-r, r], [r, r]].every(([dx, dz]) => decks.some(([x0, z0, x1, z1]) => x + dx >= x0 && x + dx <= x1 && z + dz >= z0 && z + dz <= z1));
const arrival = await import('../src/three/arrival/math.js'), pay = json('port/arrival'), quiz = all.economy.quiz.options;
for (const slot of arrival.flagSlots(shape, layout.stand, pay, quiz)) assert.ok(onDeck(slot.x, slot.z, 0.6), `stožiar ${slot.x},${slot.z}`);
for (const side of [-1, 1]) for (const [x, , z] of arrival.pileCoins(shape, layout.stand, pay, side, 8)) assert.ok(onDeck(x, z, pay.coins.radius), `minca ${x},${z}`);
const math = await import('../src/three/boarding/math.js'), ways = await import('../src/three/boarding/way.js'), board = json('port/boarding');
const door = math.doorOf(shape, layout.stand, board, 0.12 - water.draft), way = ways.gangwayWay(shape, door, board);
way.path.pts.slice(0, way.path.foot + 1).forEach(([x, , z]) => assert.ok(onDeck(x, z, 0.5), `cestujúci ${x},${z}`));
for (let i = 0; i < way.path.foot; i++) {   // aj medzi bodmi idú po móle
  const a = way.path.pts[i], b = way.path.pts[i + 1];
  for (let k = 0; k <= 1; k += 0.05) assert.ok(onDeck(a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k, 0.3), `úsek ${i}`);
}
assert.ok(onDeck(way.gate.x, way.gate.z, 0.5) && onDeck(way.st.foot + way.park.dx, way.st.z + way.park.dz, 0.4) && onDeck(way.st.end + way.park.dx, way.st.z + way.park.dz, 0.4), 'brána a zaparkovaná lávka');
assert.ok(onDeck(way.st.foot, way.st.z, 0.5) && way.st.sill > 0.12 && way.st.run > 2, 'lávka má pätu na móle a stúpa k dverám');
// Plaváky sú ponorené: hladina ich pretína v 35 až 50 % výšky. Státie, nástup, rozbeh, dojazd, prestávka, výplata aj
// cudzí hydroplán sedia na tej istej výške GROUND − draft.
const { floatSpan, floatFoam } = await import('../src/three/floats.js');
const floor = 0.12 - water.draft, [low, high] = floatSpan(shape.floats), under = (water.level - floor - low) / (high - low);
assert.ok(under >= 0.35 && under <= 0.5, `ponor plaváka ${(under * 100).toFixed(1)} %`);
const foam = floatFoam(shape, water.level - floor, water.spray), fp = foam.attributes.position, fn = foam.attributes.normal;
assert.ok(fp.count > 100);
for (let i = 0; i < fp.count; i++) {   // pena leží na hladine, hľadí hore a nesiaha pod mólo
  assert.ok(Math.abs(floor + fp.getY(i) - water.level - 0.07) < 1e-5 && fn.getY(i) >= 0, 'pena na hladine');
  assert.ok(Math.abs(fp.getX(i)) < shape.floats.x + 1.05);
}
console.log(`plavák: ${(under * 100).toFixed(1)} % pod hladinou`);

const float = shape.floats, wide = float.x + 1.05, zs = layout.stand.noseZ + shape.length * (shape.wing.at + 0.07);
const stands = json('port/landing').stands, landing = { ...stands, ...stands.water };
for (const x of landing.xs) assert.deepEqual(decks.filter(([x0, z0, x1, z1]) => x + landing.half > x0 && x - landing.half < x1 && landing.z + landing.half > z0 && landing.z - landing.half < z1), [], `číslo pri móle ${x} pod mólom`);
for (const [x, z] of [[layout.stand.x, zs], ...landing.xs.map((x) => [x, landing.z - 1])]) {
  const hit = decks.filter(([x0, z0, x1, z1]) => x + wide > x0 && x - wide < x1 && z + 1.9 > z0 && z - 5.5 < z1);
  assert.deepEqual(hit, [], `plaváky v móle pri x ${x}`);
}

// Okolie Maldív (W2b): chatky a loďky stoja na vode mimo móla, pristávacieho pásma, rolovania a stojísk; slnečníky na ostrove.
const L = layout, isle = (x, z, r, k) => L.pier.islands.some(([ix, iz, ir]) => Math.hypot(x - ix, z - iz) < ir * k - r);
assert.ok(water.huts.length && water.boats.length && water.umbrellas.length && water.umbrella.length);
for (const [list, r] of [[water.huts, 4.4], [water.boats, 4.7]]) {
  for (const [x, z] of list) {
    assert.ok(!L.pier.decks.some(([x0, z0, x1, z1]) => x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1), `mólo × ${x},${z}`);
    assert.ok(z + r < -4, `${x},${z} je za mólom, mimo bójok a ciest lietadiel`);
    assert.ok(!L.pier.islands.some(([ix, iz, ir]) => Math.hypot(x - ix, z - iz) < ir * 1.05 + r), `ostrov × ${x},${z}`);
  }
}
for (const [x, z] of water.umbrellas) assert.ok(isle(x, z, 1, 0.9) && isle(x + 5, z + 0.9, 0, 1), `slnečník s lehátkom ${x},${z} stojí na piesku`);

// 6) Jazerá (W3): na jazere je výška presne 0 ako na rovine mora (kamera, let, splash sa nemenia), inde nikdy pod 0;
// móla, stojiská, bójky, stavby a Nessie ležia na jazere a žiadny strom v ňom nestojí. Maldivy breh nemajú.
assert.equal(places.types.maldivy.shape.shore, undefined);
const terrain = await import('../src/three/terrain.js'), flora = await import('../src/three/flora.js');
const { Geo } = await import('../src/three/geo.js'), stand = layout.stand, pal = json('port/palette');
for (const d of wet.filter((x) => x.id !== 'mle')) {
  const T = places.types[d.place], w = T.water;
  terrain.setTerrain(layout, T.shape);
  for (let x = -430; x <= 430; x += 8) for (let z = -430; z <= 430; z += 8) {
    const h = terrain.heightAt(x, z);
    assert.ok(terrain.inShore(x, z) ? h === 0 : h >= 0, `${d.id}: výška ${h} pri ${x},${z}`);
  }
  const on = [...decks.flatMap(([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]), [stand.x, stand.noseZ],
    [layout.pier.buoys.x0, layout.runway.z + 8], [layout.pier.buoys.x1, layout.runway.z + 8], ...w.huts, ...w.boats, ...w.marks.map((m) => [m.x, m.kind === 'falls' ? m.z + 10.4 * (m.s ?? 1) : m.z])];   // vodopád sa zadnou polovicou opiera o stenu
  if (w.creature) on.push([w.creature.x, w.creature.z]);
  for (const [x, z] of on) assert.ok(terrain.inShore(x, z), `${d.id}: ${x},${z} je na jazere`);
  for (const [list, r] of [[w.huts, 4.4], [w.boats, 4.7], [w.marks.map((m) => [m.x, m.z]), 16]]) {
    for (const [x, z] of list) {
      assert.ok(!decks.some(([x0, z0, x1, z1]) => x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1), `${d.id}: mólo × ${x},${z}`);
      assert.ok(z + r < -4, `${d.id}: ${x},${z} je za mólom, mimo bójok a ciest lietadiel`);
    }
  }
  const c = w.creature;
  if (c) assert.ok(!decks.some(([x0, z0, x1, z1]) => c.x + 8 * (c.s ?? 1) > x0 && c.x - 11 * (c.s ?? 1) < x1 && c.z + 7 * (c.s ?? 1) > z0 && c.z - 7 * (c.s ?? 1) < z1) && c.z < layout.taxiway.z - 14 && c.x < layout.apron.x0 - 8, `${d.id}: Nessie mimo móla a ciest lietadiel`);
  const g = new Geo(), extra = new Geo();
  flora.addTrees(g, layout, { ...pal, ...T.pal }, [], extra, T.trees);
  assert.ok(g.p.length + extra.p.length > 1000, `${d.id}: stromy na brehu`);
  for (const list of [g.p, extra.p]) for (let i = 0; i < list.length; i += 3) assert.ok(Math.hypot((list[i] - T.shape.shore.x) / T.shape.shore.rx, (list[i + 2] - T.shape.shore.z) / T.shape.shore.rz) > 0.94, `${d.id}: strom vo vode ${list[i]},${list[i + 2]}`);
}

// Stavby na brehu majú kvádre pre kameru (world.solids), na mori žiadne navyše.
const { solids } = await import('../src/three/world.js'), houses = [];
for (const [type, ids] of [['bled', ['islandChurch', 'cliffCastle']], ['ness', ['ruin']], ['gei', ['falls', 'falls', 'village']], ['vik', ['village', 'village', 'hippos']], ['van', ['totem', 'towers']], ['baj', ['village', 'seals']]]) {
  const list = solids(houses, places.types[type]);
  assert.deepEqual(list.map((s) => s.id), ids, type);
  for (const { box: b } of list) assert.ok([b.min.x, b.min.z, b.max.x, b.max.y, b.max.z].every(Number.isFinite) && b.min.x < b.max.x && b.min.z < b.max.z && b.max.y >= 5, `${type}: kváder`);
}
assert.equal(solids(houses, places.types.maldivy), houses);

// Zvieratká (W4): spoločné pravidlo z dát — vykukujú aj v noci, prvýkrát pár sekúnd po príchode.
for (const id of ['ness', 'vik', 'van', 'baj']) {
  const c = places.types[id].water.creature;
  assert.ok(c.night === true && c.firstSec > 0 && c.firstSec <= 3, `${id}: pravidlo zvieratiek`);
}
// Fjord (W4): strmé steny len na vzdialenej strane; pri osi dráhy ostáva voda a do 70 m od nej sa stena nedvíha.
const { shape: fjord } = places.types.gei, { wall, ...open } = fjord.shore, z0 = layout.runway.z;
assert.ok(wall >= 30);
const profile = (shape) => {
  terrain.setTerrain(layout, shape);
  const out = [];
  for (let x = -430; x <= 430; x += 6) for (let z = z0 - 70; z <= z0 + 70; z += 5) out.push(terrain.heightAt(x, z));
  return out;
};
assert.deepEqual(profile(fjord), profile({ ...fjord, shore: open }), 'stena nie je pri dráhe');
terrain.setTerrain(layout, fjord);
for (let x = -262; x <= 250; x += 4) for (const z of [z0 - 8, z0, z0 + 8]) assert.equal(terrain.heightAt(x, z), 0, `prílet a vzlet po vode ${x},${z}`);
assert.ok([-200, -100, 0, 100, 200].every((x) => terrain.heightAt(x, -210) > 22), 'stena za jazerom');
// Kamera za stenou (otočenie, krajný posun, každé oddialenie): stojisko aj bójky ostávajú vidno
// a stena kameru ani nenadvihne (world.floorAt drží 4 m nad terénom).
const cam = layout.camera;
const pitchAt = (d) => {
  const t = cam.pitchByDist; let i = 1;
  while (i < t.length - 1 && d > t[i][0]) i++;
  const [d0, p0] = t[i - 1], [d1, p1] = t[i];
  return p0 + (p1 - p0) * Math.min(1, Math.max(0, (d - d0) / (d1 - d0)));
};
const seen = [[layout.stand.x, 3, layout.stand.noseZ], [layout.pier.buoys.x0, 1, z0 + 8], [layout.pier.buoys.x1, 1, z0 + 8]], blind = [];
const xs = [cam.pan.x0, -50, 0, 50, cam.pan.x1], targets = [[cam.home.x, cam.home.z], ...xs.map((x) => [x, cam.pan.z0]), ...xs.map((x) => [x, -45])];
for (const [tx, tz] of targets) {
  for (let dist = cam.minDist; dist <= cam.maxDist; dist += 5) {
    for (let n = 0; n < 32; n++) {
      for (const fit of [0.92, 1.15]) {   // 0,92 = široký displej, 1,15 = užšie okno (camera.resize)
        const yaw = n * Math.PI / 16, pitch = Math.max(pitchAt(dist), cam.minPitch), d = dist * fit;
        const ex = tx + Math.sin(yaw) * Math.cos(pitch) * d, ez = tz + Math.cos(yaw) * Math.cos(pitch) * d;
        const ey = 3 + Math.sin(pitch) * d, where = `cieľ ${tx},${tz} yaw ${n} dist ${dist} fit ${fit}`;
        if (ey < terrain.heightAt(ex, ez) + 4) blind.push(`${where}: kamera v stene`);
        for (const [x, y, z] of seen) {
          for (let k = 0.04; k < 1; k += 0.02) {
            if (ey + (y - ey) * k < terrain.heightAt(ex + (x - ex) * k, ez + (z - ez) * k)) { blind.push(`${where} → ${x},${z}`); break; }
          }
        }
      }
    }
  }
}
assert.deepEqual(blind.slice(0, 5), [], 'stena fjordu nezakrýva mólo ani bójky a kamera do nej nevojde');

// Vancouver a Bajkal (W5): z Bratislavy sa do Vancouveru nedá, z New Yorku s najväčšou nádržou priamo; na Bajkal vedie
// cesta od prvej nádrže. Kvíz neponúkne dve skoro rovnaké vlajky. Mrakodrapy stoja na suchu.
for (const r of hydro.range) {
  assert.equal(routes.plan('bts', r.value, stops, hydro).has('van'), false, `do Vancouveru z Bratislavy pri ${r.value}`);
  assert.ok(routes.plan('bts', r.value, stops, hydro).has('baj'), `na Bajkal pri ${r.value}`);
}
assert.ok(routes.km('nyc', 'van') <= top(hydro));
assert.deepEqual(routes.plan('nyc', top(hydro), stops, hydro).get('van'), ['nyc', 'van']);
const { buildOptions } = await import('../src/scenes/landing/rules.js');
for (const [id, banned] of [['baj', ['flag_sk', 'flag_si']], ['van', ['flag_at']], ['mos', ['flag_sk', 'flag_si']]]) {
  let n = 1;
  const rng = () => (n = (n * 48271) % 2147483647) / 2147483647, flag = data.destination(id).flag;
  for (let i = 0; i < 400; i++) {
    const keys = buildOptions(data.destination(id), all.destinations, all.economy.quiz, rng);
    assert.ok(keys.filter((k) => k === flag).length === 1 && !keys.some((k) => banned.includes(k)), `kvíz ${id}: ${keys}`);
  }
}
const town = places.types.van;
terrain.setTerrain(layout, town.shape);
assert.ok(town.towers.x1 - town.towers.x0 > 100);
for (let x = town.towers.x0; x <= town.towers.x1; x += 4) for (const dz of [-11, 0, 2]) assert.equal(terrain.inShore(x, town.towers.z + dz), false, `mrakodrap vo vode ${x}`);

console.log('OK: voda — zlý save bez strát, z vody len hydroplán, voda nie je zastávka.');
