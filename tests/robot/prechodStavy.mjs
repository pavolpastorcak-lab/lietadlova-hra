// Prechod z v66 so živým stavom (O2): rozletená cesta so zastávkou, pristátý nevyplatený let a rozrobené
// odbavenie. Každý vznikne hraním v kóde v66 a dokončí sa v novej verzii.
import { drive, flight, readSave, until, waitScene } from './drive.mjs';
import { fly, press, refuel, button } from './stops.mjs';
import { tapIcon, record, atPort } from './pending.mjs';
import { bezHydro, checkMigration, diff, old, openPort, saved, storage, switchToNew, takeover, version } from './prechodStary.mjs';
import { installed, upgrade } from './prechod.mjs';

const flights = (store) => JSON.parse(store['lietadla.stats'] || '{"total":{"flights":0}}').total.flights;
const KEPT = ['coins', 'planes', 'owned', 'activePlane', 'unlocked', 'location', 'fuel', 'bestStars'];
const same = (ctx, a, b, keys, what) => {
  const changed = keys.flatMap((k) => diff(a[k], b[k], k));
  ctx.check(!changed.length, `${what}: ${keys.join(', ')} bez zmeny${changed.length ? ` (ROZDIELY: ${changed.join('; ')})` : ''}`);
};

export async function prechodCesta(game, ctx) {
  await installed(game, ctx);
  const d = await old('drive.mjs'), globe = await old('globeRoute.mjs'), hands = await old('globeHands.mjs'), stops = await old('stops.mjs');
  await d.waitScene(game, 'Map');
  const goal = await until(game, (R) => (R.scene().zones || []).find((z) => z.state === 'open' && z.route?.length === 3)?.d.id, null, 'cieľ s jednou zastávkou');
  ctx.check(await globe.select(game, goal), `v66: vybraný cieľ ${goal} so zastávkou`);
  await hands.confirmFlight(game);
  await d.waitScene(game, 'Airport');
  await d.drive(game, ctx, { to: 'Takeoff' });
  await d.drive(game, ctx, { to: 'Port', next: stops.NEXT });
  await game.pause(1500);
  const s = await readSave(game);
  ctx.check(!!s.trip && s.trip.at === 1 && !s.due && s.trip.route[1] === s.location, `v66: cesta ${s.trip?.route.join('–')} stojí v zastávke ${s.location}, mince ${s.coins}`);

  const { before, after } = await upgrade(game, ctx);
  checkMigration(ctx, before, after, 'cesta so zastávkou');
  await atPort(game);
  if ((await button(game)).state === 'fuel') await refuel(game, ctx);
  await press(game, 'go');
  const route = saved(after).trip.route, count = flights(after);
  await fly(game, ctx, { from: route[1], to: route[2], last: true });
  const end = await storage(game);
  ctx.check(saved(end).trip === null && flights(end) === count + 1 && saved(end).album.visits[route[2]] === 1,
    `cesta z v66 doletela v novej verzii do ${route[2]}, vyplatená raz, suvenír v albume`);
}

export async function prechodDlh(game, ctx) {
  await installed(game, ctx);
  const d = await old('drive.mjs');
  const install = switchToNew(ctx.server);
  ctx.check(await openPort(game) === 6, '1. otvorenie po nahratí novej verzie beží ešte z v66');
  await install.waitHeld();
  await d.waitScene(game, 'Map');
  ctx.to = 'ber';
  await d.drive(game, ctx, { to: 'Takeoff' });
  install.release();
  await takeover(game);
  ctx.log('    nová verzia prevzala cache počas letu, stránka v66 letí ďalej');
  await d.drive(game, ctx, { to: 'Landing' });
  await game.pause(400);
  const before = await storage(game), s = saved(before);
  ctx.check(s.saveVersion === 6 && !!s.due && s.location === 'ber', `v66 zapísala pristátie s dlhom ${JSON.stringify(s.due)}, mince ${s.coins}`);

  await game.goto();   // hra sa zavrela pred výplatou, otvorí sa už nová verzia
  await waitScene(game, 'Payout');
  await game.pause(500);
  const after = await storage(game), a = saved(after);
  const pay = await game.run((R, due) => R.mods.economy.payout(due.passengers, due.smiles, due.stars, R.mods.routes.flight(due.from, due.to).payMult, false).total, s.due);
  ctx.check(await version(game) === 12 && a.due === null && a.coins - s.coins === pay, `dlh vyplatila nová verzia: +${a.coins - s.coins} (očakávané ${pay})`);
  ctx.check(a.album.visits.ber === 1 && flights(after) === flights(before) + 1, `album 0 → ${a.album.visits.ber}, prehľad +${flights(after) - flights(before)} let`);
  same(ctx, s, { ...a, planes: bezHydro(a.planes) }, ['planes', 'owned', 'activePlane', 'unlocked', 'location', 'fuel'], 'po výplate');
  diff(before, after).forEach((l) => ctx.log(`    rozdiel ${l}`));
  await openPort(game);
  const again = await storage(game);
  same(ctx, a, saved(again), [...KEPT, 'due', 'album'], 'ďalšie otvorenie dlh nevyplatí znova');
}

export async function prechodRozrobene(game, ctx) {
  await installed(game, ctx);
  const d = await old('drive.mjs'), play = await old('play.mjs'), pend = await old('pending.mjs');
  await d.waitScene(game, 'Map');
  ctx.to = 'ber';
  await d.drive(game, ctx, { to: 'Airport' });
  for (let i = 0; i < 80 && ((await pend.record(game))?.done.length || 0) < 2; i++) await play.PLAYERS.Airport(game);
  await openPort(game, { stoj: '1' });
  const rec = await record(game), s = await readSave(game);
  ctx.check(rec?.done.length >= 2, `v66: rozrobené odbavenie ${JSON.stringify(rec)}`);

  const { before, after } = await upgrade(game, ctx);
  checkMigration(ctx, before, after, 'rozrobené odbavenie');
  ctx.check(after['lietadla.pending'] === before['lietadla.pending'], 'záznam rozrobeného odbavenia ostal bez zmeny');
  await atPort(game);
  await tapIcon(game);
  const scene = (await waitScene(game, 'Airport')).scene;
  await drive(game, ctx, { to: 'Hangar' });
  const paid = ctx.entries.Payout.data, end = await readSave(game);
  ctx.check(paid.passengers === rec.capacity && paid.smiles >= rec.smiles && !(await record(game)),
    `pokračovalo sa v scéne ${scene}: ${paid.passengers} cestujúcich, úsmevy ${paid.smiles} (pred prechodom ${rec.smiles})`);
  ctx.check(end.location === 'ber' && end.due === null && end.coins > s.coins && end.album.visits.ber === 1, `let doletel a vyplatil sa raz (mince ${s.coins} → ${end.coins})`);
  await drive(game, ctx, { to: 'Map' });   // z hangára domov, až potom ďalší let
  await flight(game, Object.assign(ctx, { to: 'bts' }));
}
