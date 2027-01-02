// Prechod zo zverejnenej verzie (PRECHOD_ZAKLAD, predvolene v100 = 9b08f6e; v107 = 14a2ef6) na dnešný priečinok
// v stavoch, ktoré richSave v prechod-verzie nemá. Čo smie migrácia zmeniť, je v MIGRATED (prechodVerzie.mjs).
// Ručné, po častiach: --only=v100-stav,v100-usek,v100-odbavenie (bohatý save s cestou v zastávke: prechod-verzie
// s rovnakým PRECHOD_ZAKLAD). v100-stav: plné poličky, stavby, ozdoby, prázdna nádrž v najvzdialenejšom meste,
// záloha z v100, postavený terminál (oba stupne, porovná sa aj nakreslená sieť). v100-usek: rozletená cesta, dieťa nemá palivo ani mince.
// v100-odbavenie: rozrobené odbavenie. Všetky dohrávajú bez siete.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drive, flight, until, waitScene } from './drive.mjs';
import { PLAYERS } from './play.mjs';
import { NEXT, button, press } from './stops.mjs';
import { NEW_CACHE, ROOT, cacheNames, diff, goOffline, oldTree, openPort, saved, settled, storage, switchToNew, takeover } from './prechodStary.mjs';
import { played } from './prechodZmes.mjs';
import { atPort, record, tapIcon } from './pending.mjs';
import { MIGRATED } from './prechodVerzie.mjs';

const BASE = process.env.PRECHOD_ZAKLAD || '9b08f6e';
export const v100Server = { cacheControl: 'max-age=600', get root() { return oldTree(BASE); } };
const source = (root, file) => readFileSync(join(root, ...file.split('/')), 'utf8');
const oldJson = (name) => JSON.parse(source(oldTree(BASE), `data/${name}.json`));
const oldCache = () => `lietadla-${/CACHE_VERSION = '([^']+)'/.exec(source(oldTree(BASE), 'sw.js'))[1]}`;
const oldName = () => oldCache().replace('lietadla-', '');
const saveVersion = (root) => Number(/SAVE_VERSION = (\d+)/.exec(source(root, 'src/systems/save.js'))[1]);
const migration = () => MIGRATED[`${saveVersion(oldTree(BASE))} → ${saveVersion(ROOT)}`] || [];
// Rozdiely nad rámec migrácie (diff samotného save nemá pred sebou „lietadla.save.").
const unexpected = (lines) => {
  const allowed = new Set(migration().flatMap((l) => [l, l.replace('lietadla.save.', '')]));
  return lines.filter((l) => !allowed.has(l));
};

// Ozdoba mesta, ktorá po starej verzii pribudla (slnečník za Maldivy): príde, len ak ho starý save už navštívil.
const gifted = (old) => {
  const had = oldJson('souvenirs').gifts || {}, now = JSON.parse(source(ROOT, 'data/souvenirs.json')).gifts;
  return Object.entries(now).filter(([city]) => !had[city] && old.album?.visits?.[city] >= 1).map(([, id]) => `lietadla.save.decor.${id}: (nie je) → 1`);
};

async function installed(game, ctx) {
  await waitScene(game, 'Port');
  await settled(game, `${oldName()} sa nenainštalovala`);
  const names = await cacheNames(game), version = saveVersion(oldTree(BASE));
  ctx.check(await openPort(game) === version && names.join() === oldCache(), `beží zverejnená ${oldName()} (save ${version}, cache ${names.join(', ')})`);
}

async function upgrade(game, ctx) {
  const before = await storage(game);
  const install = switchToNew(ctx.server);
  await openPort(game);
  await install.waitHeld();
  install.release();
  await takeover(game);
  await openPort(game);
  const names = await cacheNames(game), all = played(diff(before, await storage(game))), gifts = gifted(saved(before)), changed = unexpected(all).filter((l) => !gifts.includes(l));
  changed.forEach((l) => ctx.log(`    NEČAKANÝ ROZDIEL ${l}`));
  ctx.check(names.join() === NEW_CACHE && !changed.length && [...migration(), ...gifts].every((l) => all.includes(l)),
    `po prechode cache ${names.join(', ')}, uložený stav: ${all.length - changed.length - gifts.length} rozdielov z migrácie, nové ozdoby ${gifts.length}, iných ${changed.length}`);
  return before;
}

// Stav poskladaný v pamäti v100 a zapísaný jej vlastným save.
async function prepare(game, build, arg) {
  await game.run((R, a) => {
    const s = R.mods.save.get(), { data, routes } = R.mods;
    for (const p of data.get('planes')) s.planes[p.id] = { capacity: p.capacity.length - 1, range: p.range.length - 1, engine: p.engine.length - 1 };
    s.owned = data.get('planes').map((p) => p.id);
    s.activePlane = 'cervene';
    new Function('s', 'data', 'routes', 'x', `(${a.build})(s, data, routes, x)`)(s, data, routes, a.arg);
    R.mods.save.save();
  }, { build: String(build), arg });
  await openPort(game);
  return saved(await storage(game));
}

// Všetko, čo sa dá vo v100 mať: zlaté poličky, stavby v tretej podobe, ozdoby; lietadlo v Ulanbátare bez paliva a mincí.
function everything(s, data) {
  const S = data.get('souvenirs'), B = data.get('port/builds');
  for (const c of S.collections) for (const city of c.cities) { s.album.visits[city] = (c.tiers || S.tiers)[2]; s.album.kept[city] = 3; }
  const big = B.spots.filter((p) => p.size === 'big').map((p) => p.id), small = B.spots.filter((p) => p.size === 'small').map((p) => p.id);
  s.build = { open: {}, got: {}, spots: {} };
  s.bestStars = Object.fromEntries(data.get('destinations').filter((d) => d.id !== 'bts').map((d, i) => [`bts-${d.id}`, 20 + i % 10]));
  for (const it of B.items) { s.build.open[it.id] = 3; s.build.got[it.id] = 3; s.build.spots[it.at || big.shift()] = it.id; }
  s.decor = Object.fromEntries(data.get('economy').pilot.decor.map((id) => [id, 2]));
  data.get('economy').pilot.decor.forEach((id, i) => { s.build.spots[small[i]] = id; });
  s.terminal = B.terminal.stages.length;   // najvyšší stupeň tak, ako ho ukladá terminal.buy
  Object.assign(s, { location: 'uln', fuel: 0, coins: 0, pilot: { level: 40, step: 1 }, unlocked: data.get('destinations').map((d) => d.id) });
}

const withBackup = (game, arg) => game.run(async (R, text) => {
  const backup = await import(new URL('./src/systems/backup.js', location.href).href);
  if (text === null) return backup.create().text;
  const all = Object.fromEntries(['planes', 'economy', 'destinations'].map((k) => [k, R.mods.data.get(k)]));
  const file = backup.read(text, all);
  return file.ok ? backup.restore(file) : file.error;
}, arg);

// Zmení v save len to, čo dostane, a otvorí letisko, kde lietadlo stojí.
const move = async (game, patch) => {
  await game.run((R, p) => { Object.assign(R.mods.save.get(), p); R.mods.save.save(); }, patch);
  await openPort(game);
};

// Domovské letisko, ako je naozaj nakreslené: odtlačok vrcholov a farieb siete terminálu a siete vecí (stavby, ozdoby).
async function drawn(game) {
  await until(game, (R) => !!R.scene().construction && !!R.scene().world?.buildings?.terminal, null, 'domovské letisko so stavaním');
  return game.run((R) => {
    const w = R.scene().world;
    const print = ({ geometry: g }) => {
      let h = 0x811c9dc5;
      for (const name of ['position', 'color']) for (const v of g.attributes[name]?.array || []) h = Math.imul(h ^ Math.round(v * 100), 0x01000193);
      g.computeBoundingBox();
      return `${g.attributes.position.count} vrcholov, výška ${g.boundingBox.max.y.toFixed(1)}, ${(h >>> 0).toString(16)}`;
    };
    return { terminal: print(w.buildings.terminal), things: print(w.meshes.things) };
  });
}

// Záloha z novej hry tak, ako ju zapíše dnešný kód (bez prehliadača, s úložiskom v pamäti).
async function newerBackup() {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const [save, backup] = await Promise.all([import('../../src/systems/save.js'), import('../../src/systems/backup.js')]);
  const data = Object.fromEntries(['planes', 'economy', 'destinations', 'flights'].map((n) => [n, JSON.parse(source(ROOT, `data/${n}.json`))]));
  save.load(data);
  return backup.create().text;
}

export async function v100Stav(game, ctx) {
  await installed(game, ctx);
  await prepare(game, everything);
  const seen = {};
  let low, lowBackup;
  for (const stage of [1, 2]) {
    await move(game, { location: 'bts', terminal: stage });
    seen[stage] = await drawn(game);
    if (stage === 1) { low = saved(await storage(game)); lowBackup = await withBackup(game, null); }
  }
  ctx.check(seen[1].terminal !== seen[2].terminal, `${oldName()} kreslí stupeň terminálu 1 (${seen[1].terminal}) a 2 (${seen[2].terminal}) inak`);
  await move(game, { location: 'uln' });
  const old = saved(await storage(game));
  const backup = await withBackup(game, null);
  const builds = oldJson('port/builds').items.length, cities = oldJson('destinations').length - 1;
  ctx.check(old.location === 'uln' && old.fuel === 0 && old.coins === 0 && Object.keys(old.build.got).length === builds && Object.keys(old.bestStars).length === cities && old.terminal === 2,
    `${oldName()}: terminál ${old.terminal}, ${Object.keys(old.album.visits).length} miest v albume, ${Object.keys(old.build.got).length} stavieb, Ulanbátar, nádrž aj mince prázdne`);
  const untouched = await storage(game);
  const refused = await withBackup(game, await newerBackup());
  const moved = played(diff(untouched, await storage(game)));
  ctx.check(refused === 'newer' && !moved.length, `záloha z novej hry sa v ${oldName()} odmietne (${refused}), postup ostal (${moved.length} rozdielov)`);
  await upgrade(game, ctx);
  ctx.check(saved(await storage(game)).terminal === 2, 'po prechode ostal stupeň terminálu 2');
  const shelves = await game.run((R) => {
    const { data, save } = R.mods, S = data.get('souvenirs');
    return import(new URL('./src/systems/album.js', location.href).href)
      .then((a) => Object.fromEntries(S.collections.map((c) => [c.id, a.shelfTier(save.get().album, c.cities, c.tiers || S.tiers)])));
  });
  const had = new Set(oldJson('souvenirs').collections.map((c) => c.id));
  ctx.check(Object.entries(shelves).every(([id, t]) => t === (had.has(id) ? 3 : 0)), `staré poličky ostali zlaté, nové sú prázdne: ${JSON.stringify(shelves)}`);
  await goOffline(game, ctx);
  await openPort(game);
  await waitScene(game, 'Map');   // ťukne na lietadlo; na mieste tlačidla z mapy má letisko album
  const near = await game.run((R) => ({ to: R.mods.routes.nearest('uln'), km: R.mods.routes.km('uln', R.mods.routes.nearest('uln')), tank: R.mods.data.get('economy').fuel.tank }));
  await game.tap(near.tank.x, near.tank.y);
  await game.pause(2500);
  const fueled = saved(await storage(game));
  ctx.check(fueled.fuel === near.km && fueled.coins === 0, `prázdna nádrž v Ulanbátare: zadarmo ${fueled.fuel} km do ${near.to}, mince ${fueled.coins}`);
  ctx.to = near.to;
  await flight(game, ctx);
  const end = saved(await storage(game));
  ctx.check(end.location === near.to && JSON.stringify(end.build) === JSON.stringify(old.build), `bez siete doletel do ${near.to}, stavby a ozdoby na mieste`);
  await openPort(game);
  ctx.check(await withBackup(game, backup) === true, `záloha z ${oldName()} sa v novej verzii dá obnoviť`);
  await openPort(game);
  const back = unexpected(diff(old, saved(await storage(game)))).filter((l) => !gifted(old).includes(`lietadla.save.${l}`));
  ctx.check(!back.length, `po obnove je save ako vo ${oldName()} (${back.join('; ') || 'bez rozdielov'})`);

  await move(game, { location: 'bts' });   // ručne v teste: lietadlo domov, nech je vidno stavby z v100
  for (const stage of [2, 1]) {
    if (stage === 1) {
      ctx.check(await withBackup(game, lowBackup) === true, `záloha z ${oldName()} so stupňom 1 sa dá obnoviť`);
      await openPort(game);
      const other = unexpected(diff(low, saved(await storage(game)))).filter((l) => !gifted(low).includes(`lietadla.save.${l}`));
      ctx.check(!other.length && saved(await storage(game)).terminal === 1, `save so stupňom 1 je ako vo ${oldName()} (${other.join('; ') || 'bez rozdielov'})`);
    }
    const now = await drawn(game);
    ctx.check(now.terminal === seen[stage].terminal, `stupeň ${stage}: terminál sa kreslí ako vo ${oldName()} (${now.terminal})`);
    ctx.check(now.things === seen[stage].things, `stupeň ${stage}: stavby a ozdoby na letisku ako vo ${oldName()} (${now.things} / ${oldName()} ${seen[stage].things})`);
    if (stage === 2) {
      const out = new URL('./out/', import.meta.url);
      mkdirSync(out, { recursive: true });
      writeFileSync(new URL('v100-terminal.png', out), await game.screenshot());
    }
  }
}

export async function v100Usek(game, ctx) {
  await installed(game, ctx);
  const old = await prepare(game, (s, data, routes) => {
    const route = ['bts', 'ath', routes.nearest('ath')];
    Object.assign(s, { location: 'ath', fuel: 0, coins: 0, unlocked: [...new Set([...s.unlocked, ...route])],
      trip: { route, at: 1, plane: 'cervene', passengers: 6, smiles: 0 } });
  });
  const to = old.trip?.route[2];
  await atPort(game);
  // Do v105 bol ďalší úsek cesty zadarmo, od v106 (N7) treba palivo aj na krátky let.
  const paid = Number(oldName().slice(1)) >= 106;
  ctx.check(!!to && to !== 'bts' && (await button(game)).state === (paid ? 'fuel' : 'go'), `${oldName()}: cesta ${old.trip?.route.join('–')}, ďalší úsek s prázdnou nádržou ${paid ? 'pýta palivo' : 'je zadarmo'}`);
  await upgrade(game, ctx);
  await goOffline(game, ctx);
  await openPort(game);
  await atPort(game);
  ctx.check((await button(game)).state === 'fuel', 'po aktualizácii tlačidlo cesty pýta natankovať');
  await press(game, 'fuel');
  for (let i = 0; i < 60 && (await button(game)).state !== 'go'; i++) await game.pause(100);
  const km = await game.run((R, a) => R.mods.routes.km('ath', a), to), fueled = saved(await storage(game));
  ctx.check(fueled.fuel === km && fueled.coins === 0 && (await button(game)).state === 'go', `dotankované zadarmo: ${fueled.fuel} km, mince ${fueled.coins}`);
  await press(game, 'go');
  await waitScene(game, 'Takeoff');
  await drive(game, ctx, { to: 'Port', next: NEXT });
  await game.pause(1500);
  const end = saved(await storage(game));
  ctx.check(end.location === to && !end.trip && !end.due && end.coins > 0, `bez siete doletel do ${end.location} a dostal ${end.coins} mincí`);
}

export async function v100Odbavenie(game, ctx) {
  await installed(game, ctx);
  ctx.to = 'ber';
  await drive(game, ctx, { to: 'Airport' });
  for (let i = 0; i < 80 && ((await record(game))?.done.length || 0) < 2; i++) await PLAYERS.Airport(game);
  await openPort(game, { stoj: '1' });
  const rec = await record(game);
  ctx.check(rec?.done.length >= 2, `${oldName()}: rozrobené odbavenie ${JSON.stringify(rec)}`);
  await upgrade(game, ctx);
  await goOffline(game, ctx);
  await openPort(game);
  await atPort(game);
  await tapIcon(game);
  await waitScene(game, 'Airport');
  await drive(game, ctx, { to: 'Hangar' });
  const paid = ctx.entries.Payout.data, end = saved(await storage(game));
  ctx.check(paid.passengers === rec.capacity && paid.smiles >= rec.smiles && !(await record(game)) && end.location === 'ber' && !end.due,
    `bez siete sa pokračovalo a doletelo: ${paid.passengers} cestujúcich, úsmevy ${paid.smiles}, ${end.location}`);
}
