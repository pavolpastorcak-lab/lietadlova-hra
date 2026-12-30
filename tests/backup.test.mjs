// Node test zálohy a obnovy s mockom localStorage: node tests/backup.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OLD_SAVES, save5 } from './robot/saves.mjs';

// localStorage v pamäti: počíta zápisy, vie jeden zlyhať a po každom si pamätá obsah (ako keby hra spadla).
let store = new Map(), writes = 0, failAt = 0, failKey = null, history = [];
function write(key, apply) {
  writes += 1;
  if (writes === failAt || key === failKey) throw new Error('QuotaExceededError');
  apply();
  history.push(new Map(store));
}
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => write(k, () => store.set(k, String(v))),
  removeItem: (k) => write(k, () => store.delete(k)),
};
console.warn = () => {};   // očakávané hlásenia o chybách

const save = await import('../src/systems/save.js');
const backup = await import('../src/systems/backup.js');
const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const data = { planes: json('planes'), flights: json('flights'), economy: json('economy'), destinations: json('destinations') };

const PENDING = 'lietadla.pending';   // rozrobený let (systems/pending.js)
const KEY = save.KEY, UNDO = backup.UNDO_KEY, [SETTINGS, STATS] = backup.EXTRA_KEYS;
const dump = () => Object.fromEntries(store);
const reset = () => { store = new Map(); writes = 0; failAt = 0; failKey = null; history = []; };
// Obnovenie stránky: zámok zmizne a hra si save prečíta nanovo.
const reload = () => { save.lockWrites(false); return save.load(data); };
// Hra s daným save a kľúčmi navyše, tak ako po štarte.
function start(state, extra = {}) {
  reset();
  store.set(KEY, JSON.stringify(state));
  Object.entries(extra).forEach(([k, v]) => store.set(k, v));
  reload();
  history = []; writes = 0;
}
const backupOf = (state, extra = {}, over = {}) => JSON.stringify({ app: 'lietadla', backupVersion: 1, created: '2026-12-20T10:00:00.000Z', save: state, extra, ...over });
const parsed = (text) => { const r = backup.read(text, data); assert.ok(r.ok, `záloha sa mala prijať: ${r.error}`); return r; };

const child = save5({ coins: 777, location: 'lon', fuel: 1200, bestStars: { 'bts-lon': 7 }, planes: { zelene: { capacity: 2, range: 3, engine: 1 } } });
const other = save5({ coins: 5, location: 'par', fuel: 300 });

// 1) Tam a späť: export → zmena → obnova = rovnaký save.
start(child, { [SETTINGS]: '{"voice":1}' });
const original = store.get(KEY);
const file = backup.create(new Date(2026, 11, 22, 15, 30));
assert.equal(file.name, 'lietadla-zaloha-2026-12-22.json');
assert.deepEqual(Object.keys(JSON.parse(file.text)), ['app', 'backupVersion', 'created', 'save', 'extra']);
assert.deepEqual(JSON.parse(file.text).extra, { [SETTINGS]: '{"voice":1}' });
assert.equal(save.addCoins(100), undefined);
const changed = store.get(KEY);
assert.notEqual(changed, original);
const before = dump(), res = parsed(file.text);
assert.deepEqual(dump(), before, 'čítanie zálohy nesmie nič zapísať');
assert.equal(backup.restore(res), true);
assert.equal(store.get(KEY), original);

// 2) Zámok: stará pamäť hry neprepíše obnovený save, kým sa stránka nenačíta nanovo.
assert.equal(save.writesLocked(), true);
assert.equal(save.get().coins, 877);
save.addCoins(50);
save.save();
assert.equal(store.get(KEY), original, 'save() po obnove nesmie zapisovať');
assert.equal(reload().coins, 777);
assert.equal(store.get(KEY), original, 'load() obnovený save nemení (inak by nesedel odklad)');

// 3) Vrátiť späť (a späť späť): zámok aj tu, nič sa nestratí.
assert.equal(backup.undoInfo(data).save.coins, 877);
assert.equal(backup.undo(), true);
assert.equal(store.get(KEY), changed);
assert.equal(save.writesLocked(), true);
save.save();
assert.equal(store.get(KEY), changed, 'save() po vrátení nesmie zapisovať');
reload();
assert.equal(backup.undoInfo(data).save.coins, 777);
assert.equal(backup.undo(), true);
assert.equal(store.get(KEY), original);

// 4) Dve obnovy po sebe bez hrania nezmažú pôvodný postup; po hraní sa odloží dnešok.
start(child);
const mine = store.get(KEY);
assert.equal(backup.restore(parsed(backupOf(other))), true);
reload();
assert.equal(backup.restore(parsed(backupOf(save5({ coins: 1 })))), true);
reload();
assert.equal(backup.undoInfo(data).save.coins, 777, 'po dvoch obnovách sa vracia pôvodný postup');
assert.equal(backup.restore(parsed(backupOf(save5({ coins: 1 })))), true);
assert.equal(JSON.parse(store.get(UNDO)).keys[KEY], mine);
reload();
save.addCoins(9);
const played = store.get(KEY);
assert.equal(backup.restore(parsed(backupOf(other))), true);
assert.equal(JSON.parse(store.get(UNDO)).keys[KEY], played, 'po hraní sa odloží dnešný postup');
// Po „Vrátiť späť" nová obnova odloží to, čo je práve v hre.
reload();
assert.equal(backup.undo(), true);
reload();
const now = store.get(KEY);
assert.equal(backup.restore(parsed(backupOf(save5({ coins: 2 })))), true);
assert.equal(JSON.parse(store.get(UNDO)).keys[KEY], now);

// 5) Kľúče navyše: čo v zálohe chýba, ostáva; Vrátiť späť obnoví presne pôvodný stav aj s chýbajúcimi.
start(child, { [STATS]: '{"old":1}' });
assert.equal(backup.restore(parsed(backupOf(other, { [SETTINGS]: '{"new":1}', 'lietadla.cudzie': 'x' }))), true);
assert.deepEqual([store.get(SETTINGS), store.get(STATS), store.has('lietadla.cudzie')], ['{"new":1}', '{"old":1}', false]);
reload();
assert.equal(backup.undo(), true);
assert.deepEqual([store.has(SETTINGS), store.get(STATS)], [false, '{"old":1}']);

// 6) Staré verzie save v zálohe prejdú tými istými migráciami ako load().
OLD_SAVES.forEach((v) => {
  start(child);
  assert.equal(backup.restore(parsed(backupOf(v.stary))), true, v.name);
  const s = reload(), w = v.chcem;
  assert.deepEqual({ coins: s.coins, location: s.location, zelene: s.planes.zelene, fuel: s.fuel }, w, v.name);
  assert.equal(s.saveVersion, 10);
});

// 7) Zlé súbory: zrozumiteľný dôvod a ani jeden zápis.
start(child);
const good = backupOf(child);
const bad = [
  ['nie JSON', 'ahoj', 'unreadable'], ['orezaný súbor', good.slice(0, 80), 'unreadable'],
  ['cudzí JSON', '{"name":"x"}', 'foreign'], ['pole', '[1,2]', 'foreign'], ['null', 'null', 'foreign'],
  ['holý save bez obalu', JSON.stringify(child), 'foreign'],
  ['novší save', backupOf({ ...child, saveVersion: 11 }), 'newer'],
  ['novšia záloha', backupOf(child, {}, { backupVersion: 2 }), 'newer'],
  ['bez save', backupOf(undefined), 'damaged'], ['verzia 0', backupOf({ ...child, saveVersion: 0 }), 'damaged'],
  ['verzia text', backupOf({ ...child, saveVersion: '5' }), 'damaged'],
  ['záporné mince', backupOf({ ...child, coins: -5 }), 'damaged'],
  ['nekonečné mince', good.replace('"coins":777', '"coins":1e999'), 'damaged'],
  ['mince text', backupOf({ ...child, coins: '777' }), 'damaged'],
  ['bez mincí', backupOf({ ...child, coins: undefined }), 'damaged'],
  ['bez lietadiel', backupOf({ ...child, planes: undefined }), 'damaged'],
  ['lietadlá ako pole', backupOf({ ...child, planes: [] }), 'damaged'],
  ['záporný upgrade', backupOf({ ...child, planes: { zelene: { capacity: -1 } } }), 'damaged'],
  ['owned text', backupOf({ ...child, owned: 'zelene' }), 'damaged'],
  ['rekordy ako pole', backupOf({ ...child, bestStars: [1] }), 'damaged'],
  ['záporné palivo', backupOf({ ...child, fuel: -1 }), 'damaged'],
  ['extra nie je text', backupOf(child, { [SETTINGS]: { a: 1 } }), 'damaged'],
];
assert.ok(bad[12][1].includes('1e999'), 'test nekonečných mincí musí naozaj meniť súbor');
const untouched = dump();
bad.forEach(([name, text, error]) => assert.deepEqual(backup.read(text, data), { ok: false, error }, name));
assert.deepEqual(dump(), untouched);
assert.equal(writes, 0);

// 8) Zlyhanie ktoréhokoľvek zápisu pri obnove: všetko ako predtým (aj starý odklad), zámok vypnutý.
function ready() {
  start(child, { [SETTINGS]: 'a', [STATS]: 'b' });
  assert.equal(backup.restore(parsed(backupOf(other))), true);
  reload(); save.addCoins(3);   // hralo sa, takže ďalšia obnova prepíše aj odklad
  store.set(PENDING, 'rozrobené');
  history = []; writes = 0;
}
const incoming = () => parsed(backupOf(save5({ coins: 42 }), { [SETTINGS]: 'c', [STATS]: 'd' }));
ready();
assert.equal(backup.restore(incoming()), true);
const steps = writes;
assert.equal(steps, 5, 'odklad, dva kľúče navyše, rozrobený let, save');
assert.ok(!store.has(PENDING), 'obnova zmaže rozrobený let');
for (let n = 1; n <= steps; n++) {
  ready();
  const was = dump(), res2 = incoming();
  failAt = n;
  assert.equal(backup.restore(res2), false, `zápis ${n}`);
  assert.deepEqual(dump(), was, `po zlyhaní zápisu ${n} sa nič nezmenilo`);
  assert.equal(save.writesLocked(), false, 'po nevydarenej obnove sa zámok vypne');
}

// 9) Hra spadne po ktoromkoľvek zápise: save je celý starý alebo celý nový a starý sa dá vrátiť.
ready();
const old = store.get(KEY), res3 = incoming(), fresh = JSON.stringify(res3.save);
assert.equal(backup.restore(res3), true);
history.forEach((state, i) => {
  store = new Map(state);
  reload();
  const got = store.get(KEY);
  assert.ok(got === old || got === fresh, `po zápise ${i + 1} je save celý`);
  if (got === fresh) assert.equal(JSON.parse(store.get(UNDO)).keys[KEY], old, `po zápise ${i + 1} sa dá vrátiť`);
});

// 10) To isté pre „Vrátiť späť".
function undoReady() { start(child); assert.equal(backup.restore(parsed(backupOf(other))), true); reload(); store.set(PENDING, 'rozrobené'); history = []; writes = 0; }
undoReady();
const current = store.get(KEY), target = JSON.parse(store.get(UNDO)).keys[KEY];
assert.equal(backup.undo(), true);
const undoHistory = history, undoSteps = writes;
assert.ok(!store.has(PENDING), '„Vrátiť späť“ zmaže rozrobený let');
undoHistory.forEach((state, i) => {
  store = new Map(state);
  reload();
  assert.equal(store.get(KEY), target, `po zápise ${i + 1} je vrátený stav celý`);
});
for (let n = 1; n <= undoSteps; n++) {
  undoReady();
  const was = dump();
  failAt = n;
  const ok = backup.undo();
  if (n < undoSteps) {
    assert.equal(ok, false, `vrátenie, zápis ${n}`);
    assert.deepEqual(dump(), was);
    assert.equal(save.writesLocked(), false);
  } else {   // zlyhal až posledný zápis (odklad): stav je vrátený, odklad ostal
    assert.equal(ok, true);
    assert.equal(store.get(KEY), target);
    assert.equal(JSON.parse(store.get(UNDO)).keys[KEY], target);
  }
}

// 11) Nemožný odklad (plná pamäť) a chýbajúci odklad nič nezmenia.
start(child);
const full = dump(), res4 = parsed(backupOf(other));
failKey = UNDO;
assert.equal(backup.restore(res4), false);
assert.deepEqual(dump(), full);
failKey = null;
assert.equal(backup.undoInfo(data), null);
assert.equal(backup.undo(), false);
assert.equal(save.writesLocked(), false);
assert.deepEqual(dump(), full);
assert.notEqual(current, target);

// 12) Spoločná kontrola: dvakrát po sebe dá to isté.
const once = save.normalize(structuredClone(OLD_SAVES[0].stary), data);
assert.equal(JSON.stringify(save.normalize(JSON.parse(JSON.stringify(once)), data)), JSON.stringify(once));

// 13) Dátum poslednej zálohy.
reset();
assert.equal(backup.lastSaved(), null);
backup.markSaved(new Date('2026-12-22T14:00:00.000Z'));
assert.equal(backup.lastSaved(), '2026-12-22T14:00:00.000Z');

console.log('backup test OK');
