// Album suvenírov (S1): pravidlá stupňov, pripísanie práve raz po úsekoch, save 6 → 7, pokazený záznam,
// záloha a obnova, dáta, modely, rozloženie albumu a hlasy. Spustenie: node tests/album.test.mjs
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
const [data, save, trip, backup, album, { cleanAlbum }] = await Promise.all(
  ['data', 'save', 'trip', 'backup', 'album', 'albumData'].map(load));
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const all = Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)]));
const cfg = json('souvenirs'), T = cfg.tiers;

const KEY = save.KEY;
const start = (state) => {
  store = new Map([[KEY, JSON.stringify(state)]]);
  save.lockWrites(false);
  save.load(all);
  writes = 0;
};
const disk = () => JSON.parse(store.get(KEY));
const reload = () => { save.lockWrites(false); save.load(all); };
const visits = () => disk().album.visits;

// 1) Dáta: 9 zbierok = všetky mestá okrem Bratislavy, každé raz; prahy rastú od prvej návštevy.
const listed = cfg.collections.flatMap((c) => c.cities);
assert.equal(cfg.collections.length, 11);
assert.deepEqual([...listed].sort(), all.destinations.map((d) => d.id).filter((id) => id !== 'bts').sort());
assert.equal(new Set(listed).size, listed.length);
assert.deepEqual([T.length, T[0], T[0] < T[1] && T[1] < T[2]], [3, 1, true]);

// Figúrky: najviac 700 trojuholníkov s podstavcom, smalt najviac štvrtina plochy figúrky, zmestia sa do bunky.
const { buildSouvenir } = await import('../src/three/souvenirs/shape.js');
const look = json('port/album'), recipes = { ...json('souvenirs/models-a'), ...json('souvenirs/models-b'), ...json('souvenirs/models-c') };
assert.deepEqual(Object.keys(recipes).sort(), [...listed].sort(), 'model pre každé mesto');
const area = (g) => {
  const p = g?.attributes.position.array || [];
  let sum = 0;
  for (let i = 0; i < p.length; i += 9) {
    const [a, b, c] = [0, 1, 2].map((k) => p[i + 3 + k] - p[i + k]), [d, e, f] = [0, 1, 2].map((k) => p[i + 6 + k] - p[i + k]);
    sum += Math.hypot(b * f - c * e, c * d - a * f, a * e - b * d) / 2;
  }
  return sum;
};
const stand = area(buildSouvenir({ parts: [] }, look).metal);
for (const [id, recipe] of Object.entries(recipes)) {
  assert.ok(listed.includes(id), `model bez mesta: ${id}`);
  const made = buildSouvenir(recipe, look), share = area(made.enamel) / (area(made.metal) - stand + area(made.enamel));
  // rozmery celej figúrky: kov aj smalt
  const { min, max } = [made.metal, made.enamel].filter(Boolean)
    .map((g) => (g.computeBoundingBox(), g.boundingBox)).reduce((a, b) => a.union(b));
  assert.ok(made.triangles <= 700, `${id}: ${made.triangles} trojuholníkov`);
  assert.ok(share <= 0.25, `${id}: smalt ${Math.round(share * 100)} %`);
  assert.ok(max.y <= 1.2 && min.y >= -0.1 && Math.max(-min.x, max.x, -min.z, max.z) <= 0.65, `${id}: rozmery`);
}

// Hlasy: názov každého suveníru a vety albumu majú záznam aj nahrávku.
const voice = data.get('voice');
// Mesto s `needs` (Maldivy) sa ešte nedá získať: namiesto `sou_` povie silueta, prečo sa tam zatiaľ neletí (`needVoice`).
const shut = (id) => all.destinations.find((d) => d.id === id).needs;
const spoken = [...listed.filter((id) => !shut(id)).map((id) => `sou_${id}`), ...listed.filter(shut).map((id) => all.destinations.find((d) => d.id === id).needVoice),
  ...['new', 'silver', 'gold', 'shelf', 'open', 'missing'].map((k) => `alb_${k}`)];
for (const key of spoken) {
  assert.ok(voice[key]?.text && voice[key].file === `voice/sk/${key}.wav`, `data/voice: ${key}`);
  assert.ok(existsSync(new URL(`../assets/audio/${voice[key].file}`, import.meta.url)), `chýba nahrávka ${key}`);
}

// 2) Pravidlá (s vlastnými prahmi, aby ladenie prahov test nerozbilo).
const P = [1, 3, 6];
assert.deepEqual([0, 1, 2, 3, 5, 6, 40].map((n) => album.tier(n, P)), [0, 1, 1, 2, 2, 3, 3]);
assert.deepEqual([0, 1, 2, 3, 5, 6].map((n) => album.dots(n, P)),
  [{ have: 0, need: 1 }, { have: 0, need: 2 }, { have: 1, need: 2 }, { have: 0, need: 3 }, { have: 2, need: 3 }, null]);
const sever = { visits: { sto: 7, fin: 3 } };
assert.equal(album.shelfTier(sever, ['sto', 'fin', 'mos'], P), 0);
assert.equal(album.shelfTier({ visits: { ...sever.visits, mos: 1 } }, ['sto', 'fin', 'mos'], P), 1);
const rules = { tiers: P, collections: cfg.collections.map(({ tiers, ...c }) => c) };   // bez vlastných prahov poličiek
const after = (before, city) => {
  const s = { album: { visits: { ...before } } }, out = album.outcome(s.album, album.visit(s, city, rules), rules);
  if (!out) return null;
  const { row, home, ...rest } = out;
  return rest;
};
assert.deepEqual(after({}, 'lon'), { city: 'lon', n: 1, tier: 1, up: 1, shelf: false });
assert.deepEqual(after({ lon: 1 }, 'lon'), { city: 'lon', n: 2, tier: 1, up: 0, shelf: false });
assert.deepEqual(after({ lon: 2 }, 'lon'), { city: 'lon', n: 3, tier: 2, up: 2, shelf: false });
assert.deepEqual(after({ lon: 5 }, 'lon'), { city: 'lon', n: 6, tier: 3, up: 3, shelf: false });
assert.deepEqual(after({ sto: 1, fin: 4 }, 'mos'), { city: 'mos', n: 1, tier: 1, up: 1, shelf: true });
assert.equal(after({ sto: 1, fin: 4, mos: 1 }, 'mos').shelf, false, 'plná polica sa ohlási len raz');
assert.equal(after({}, 'bts'), null, 'Bratislava nemá suvenír, lebo nie je v zbierkach');
// visit prežije chýbajúci aj pokazený album.
for (const bad of [undefined, null, 3, [], {}, { visits: null }, { visits: { lon: 'x', par: 2 } }]) {
  const s = { album: bad };
  assert.deepEqual(album.visit(s, 'lon', rules), { city: 'lon', n: 1, was: 0 }, JSON.stringify(bad));
}

// 3) Pripísanie práve raz: priamy let.
const home = save5({ coins: 500, fuel: 2600, planes: { zelene: { capacity: 1, range: 5, engine: 0 } } });
start(home);
assert.deepEqual(disk().album, { visits: {}, kept: {} });
const flight = { from: 'bts', to: 'lon', passengers: 6, smiles: 3, stars: 4 };
assert.equal(trip.land(flight), true);
assert.deepEqual(visits(), {}, 'pristátie ešte nepripisuje');
reload();   // hra zavretá pred výplatou
writes = 0;
const paid = trip.settle();
assert.deepEqual([paid.souvenir, visits(), writes, disk().due], [{ city: 'lon', n: 1, was: 0 }, { lon: 1 }, 1, null], 'mince aj album jedným zápisom');
reload();
assert.deepEqual([trip.settle(), trip.land(flight), visits()], [null, false, { lon: 1 }]);
// Domov do Bratislavy sa zaráta (suvenír nemá podľa dát).
trip.land({ ...flight, from: 'lon', to: 'bts' });
assert.deepEqual(trip.settle().souvenir, { city: 'bts', n: 1, was: undefined });

// 4) Cesta so zastávkami: každý úsek pripíše svoje mesto.
start(home);
const route = ['bts', 'tbs', 'dxb', 'sll'];
let leg = trip.depart({ from: 'bts', to: 'tbs', route, passengers: 6, smiles: 0 });
route.slice(1).forEach((to, i) => {
  if (i) { save.get().fuel = 2600; leg = trip.leg(); }   // dotankované na zastávke
  assert.equal(trip.land({ ...leg, stars: 1 }), true);
  reload();
  trip.settle();
  assert.deepEqual(Object.keys(visits()), route.slice(1, i + 2));
});
assert.deepEqual(visits(), { tbs: 1, dxb: 1, sll: 1 });

// 5) Save v6 s rozletenou cestou a nevyplateným úsekom: nič sa nestratí, album začína prázdny, dlh sa zaráta raz.
const trip6 = { route: ['bts', 'ath', 'cai'], at: 1, plane: 'zelene', passengers: 4, smiles: 0 };
const due6 = { from: 'bts', to: 'ath', passengers: 4, smiles: 2, stars: 3 };
const old = { ...save5({ coins: 90, location: 'ath', fuel: 800 }), saveVersion: 6, trip: trip6, due: due6 };
start(old);
const kept = (s) => ({ v: s.saveVersion, coins: s.coins, at: s.location, fuel: s.fuel, way: s.trip, due: s.due, album: s.album,
  zelene: s.planes.zelene, owned: s.owned, unlocked: s.unlocked, stars: s.bestStars });
assert.deepEqual(kept(disk()), kept({ ...old, saveVersion: 12, album: { visits: {}, kept: {} } }));
trip.settle();
assert.deepEqual([visits(), disk().trip, disk().coins > 90], [{ ath: 1 }, trip6, true]);

// 6) Pokazený záznam: vypadnú len zlé hodnoty, neznáme mesto a zvyšok postupu ostanú.
for (const [raw, good] of [
  [{ visits: { lon: 2, par: 0, ber: -1, rim: 1.5, ath: '3', xxx: 4 } }, { lon: 2, xxx: 4 }],
  [null, {}], ['x', {}], [[1], {}], [{ visits: [3] }, {}], [{}, {}],
]) {
  assert.deepEqual(cleanAlbum(raw), { visits: good, kept: {} }, JSON.stringify(raw));
  start({ ...old, saveVersion: 7, due: null, album: raw });
  assert.deepEqual([visits(), disk().coins, disk().trip, store.has(`${KEY}.bak`)], [good, 90, trip6, false], JSON.stringify(raw));
}

// 7) Záloha a obnova.
const file = (s) => JSON.stringify({ app: 'lietadla', backupVersion: 1, save: s, extra: {} });
const full = { ...old, saveVersion: 7, due: null, album: { visits: { lon: 6, fin: 1 } } };
start(full);
const made = backup.create().text;
const stored = { ...full.album, kept: { lon: 3, fin: 1 } };   // migrácia zapamätá stupne podľa prahov 1/3/6
assert.deepEqual(JSON.parse(made).save.album, stored);
start(home);
assert.equal(backup.restore(backup.read(made, all)), true);
reload();
assert.deepEqual(visits(), full.album.visits);
assert.equal(backup.undo(), true);
reload();
assert.deepEqual(visits(), {});
assert.deepEqual(backup.read(file(old), all).save.album, { visits: {}, kept: {} }, 'záloha v6 nemá album');
for (const bad of [null, [], { visits: [] }, { visits: { lon: 'x' } }, { visits: { lon: -1 } }, {}]) {
  assert.deepEqual(backup.read(file({ ...full, album: bad }), all), { ok: false, error: 'damaged' }, JSON.stringify(bad));
}
assert.deepEqual(backup.read(file({ ...full, saveVersion: 13 }), all), { ok: false, error: 'newer' });

// 8) Vlajky a rozloženie albumu: každé mesto má vlajku a bunku dosť veľkú pre prst, nič sa neprekrýva.
const flags = json('flags').flags;
for (const city of listed) assert.ok(flags[all.destinations.find((d) => d.id === city).flag], `vlajka ${city}`);
const math = await import('../src/three/souvenirs/math.js');
math.check(look, cfg);
const sheet = math.layout(look, cfg);
assert.deepEqual([sheet.shelves.length, sheet.cells.length, sheet.pages], [11, 37, 3]);
assert.deepEqual(sheet.shelves.filter((s) => s.page === 2).map((s) => s.id), ['jazera', 'fjordy'], 'Bled, Loch Ness, Geiranger a Viktóriino jazero sú na tretej strane');
assert.deepEqual(sheet.shelves.filter((s) => s.page === 1).map((s) => s.id), ['atlantik', 'dialky'], 'Island, Grónsko, New York, Dillí, Nairobi a Maldivy sú na druhej strane (plná: 6 políčok)');
for (const [i, c] of sheet.cells.entries()) {
  assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 1280 && c.y + c.h <= 800, `bunka ${c.city} v obraze`);
  assert.ok(c.w >= 96 && c.h >= 96, `bunka ${c.city} dosť veľká pre prst`);
  for (const d of sheet.cells.slice(i + 1).filter((x) => x.page === c.page)) assert.ok(!(c.x < d.x + d.w && d.x < c.x + c.w && c.y < d.y + d.h && d.y < c.y + c.h), `${c.city} × ${d.city}`);
}
assert.throws(() => math.check({ ...look, button: {} }, cfg));
// Miesta ozdôb (N6, W2b): strana 2 vpravo od poličiek, dosť veľké pre prst, nič neprekrývajú.
const side = math.giftLayout(look, cfg, sheet.shelves);
assert.deepEqual(side.cells.map((c) => `${c.city}:${c.id}:${c.page}`), ['kef:snehuliak:1', 'goh:iglu:1', 'nyc:taxik:1', 'del:slon:1', 'nbo:zirafa:1', 'mle:slnecnik:1']);
assert.equal(side.boxes.length, 2);
for (const b of side.boxes) {
  assert.ok(b.x >= 0 && b.x + b.w <= 1280 && b.y >= 0 && b.y + b.h <= 800, 'trávnik ozdôb v obraze');
  for (const s of sheet.shelves.filter((q) => q.page === b.page)) assert.ok(!(b.x < s.x + s.w + 8 && s.x - 8 < b.x + b.w && b.y < s.y + s.h && s.y < b.y + b.h), `trávnik × ${s.id}`);
}
assert.ok(side.cells.every((c) => c.w >= 96 && c.h >= 96), 'miesto ozdoby dosť veľké pre prst');
// Šípky listovania: dosť veľké, mimo poličiek svojej strany, ozdôb aj domčeka, na obraze.
const apart = (a, b) => !(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
const homeButton = { x: 15, y: 15, w: 110, h: 110 };
assert.deepEqual([0, 1].map((page) => math.arrows(look, page, 2).map((a) => a.dir)), [[1], [-1]]);
assert.deepEqual(math.arrows(look, 0, 1), [], 'jedna strana šípku nemá');
for (const page of [0, 1]) for (const a of math.arrows(look, page, 2)) {
  assert.ok(a.w >= 96 && a.x >= 0 && a.x + a.w <= 1280, 'šípka dosť veľká a na obraze');
  const taken = [homeButton, ...sheet.shelves.filter((s) => s.page === page).map((s) => ({ x: s.x - 8, y: s.y, w: s.w + 16, h: s.h })),
    ...(page === 0 ? [math.decorLayout(look, ['a']).box] : [])];
  assert.ok(taken.every((box) => apart(a, box)), `šípka na strane ${page + 1} nič neprekrýva`);
}
// 12 ozdôb (W6): dnešné poličky a tretia strana plná (jazera a fjordy po 3 mestá). Len skúšobné dáta, v hre nie sú.
const w6 = { ...cfg, collections: [...cfg.collections.filter((c) => c.id !== 'jazera' && c.id !== 'fjordy'), { id: 'jazera', cities: ['x1', 'x2', 'x3'] }, { id: 'fjordy', cities: ['x4', 'x5', 'x6'] }],
  gifts: { ...cfg.gifts, ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`x${i}`, `o${i}`])) } };
const big = math.layout(look, w6), lawns = math.giftLayout(look, w6, big.shelves);
assert.deepEqual([big.pages, lawns.cells.length, lawns.cells.filter((c) => c.page === 1).length, lawns.cells.filter((c) => c.page === 2).length], [3, 12, 6, 6]);
for (let page = 0; page < 3; page++) {
  const frames = big.shelves.filter((s) => s.page === page).map((s) => ({ x: s.x - 8, y: s.y, w: s.w + 16, h: s.h }));
  const grass = lawns.boxes.filter((b) => b.page === page);
  for (const b of grass) assert.ok(b.x >= 0 && b.x + b.w <= 1280 && b.y >= 0 && b.y + b.h <= 800 && frames.every((f) => apart(b, f)), `strana ${page + 1}: trávnik v obraze a mimo poličiek`);
  const arrows = math.arrows(look, page, 3);
  assert.equal(arrows.length, page === 1 ? 2 : 1);
  for (const a of arrows) assert.ok([homeButton, ...frames, ...grass, ...(page === 0 ? [math.decorLayout(look, ['a']).box] : [])].every((box) => apart(a, box)), `strana ${page + 1}: šípka nič neprekrýva`);
  assert.ok([...frames, ...grass].every((box) => apart(homeButton, box)), `strana ${page + 1}: domček voľný`);
}

// Druhá strana, keď bude plná (2 poličky po 3 mestá, napr. po N3 a N5): len skúšobné dáta, v hre nie sú.
const filled = { ...cfg, collections: [...cfg.collections.filter((c) => c.id !== 'atlantik' && c.id !== 'dialky' && c.id !== 'jazera' && c.id !== 'fjordy'),
  { id: 'atlantik', cities: ['kef', 'goh', 'x1'] }, { id: 'dialky', cities: ['x2', 'x3', 'x4'] }] };
const two = math.layout(look, filled), second = two.cells.filter((c) => c.page === 1);
assert.deepEqual([two.pages, second.length, new Set(second.map((c) => c.y)).size], [2, 6, 2]);
assert.ok(second[0].w >= 1.4 * sheet.cells[0].w && second[0].unit >= 1.4 * look.sheet.unit, 'druhá strana má väčšie bunky');
for (const [i, c] of second.entries()) {
  assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 1280 && c.y + c.h <= 800, `plná strana 2: ${c.city} v obraze`);
  assert.ok([homeButton, ...math.arrows(look, 1, 2)].every((box) => apart(box, { x: c.x - 8, y: c.y, w: c.w + 16, h: c.h })), `plná strana 2: ${c.city} mimo šípky a domova`);
  for (const d of second.slice(i + 1)) assert.ok(apart(c, d), `plná strana 2: ${c.city} × ${d.city}`);
}

console.log('OK: album — pravidlá, raz za úsek, save 6→7, pokazený záznam, záloha, dáta, modely, hlasy a rozloženie.');
