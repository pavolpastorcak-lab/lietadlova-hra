// Prechod zo zverejnenej v66 na dnešnú verziu (O2, ručné: --only=prechod-postup,prechod-cesta,prechod-dlh,
// prechod-rozrobene). Save vzniká hraním v kóde v66 (jej vlastným robotom); server potom na tej istej adrese
// a s tým istým profilom podáva dnešný strom: prvé otvorenie ide z v66, druhé z novej, celý save sa porovná.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drive, flight, readSave, until, waitScene } from './drive.mjs';
import { openPage, exists } from './parent.mjs';
import { NEW_CACHE, OLD_CACHE, cacheNames, checkMigration, diff, goOffline, old, openPort, saved, settled,
  storage, switchToNew, takeover, version, voiceCache } from './prechodStary.mjs';

/** Nainštalovaná v66 na čistom profile: beží jej kód a jej cache. */
export async function installed(game, ctx) {
  await waitScene(game, 'Port');
  await settled(game, 'v66 sa nenainštalovala');
  const names = await cacheNames(game);
  ctx.check(await version(game) === 6 && names.join() === OLD_CACHE, `beží zverejnená v66 (save 6, cache ${names.join(', ')})`);
}

/** Server začne podávať dnešnú verziu: 1. otvorenie ešte z v66, potom prevzatie, 2. otvorenie z novej. */
export async function upgrade(game, ctx, { first = openPort, second = openPort, between } = {}) {
  const before = await storage(game);
  const install = switchToNew(ctx.server);
  const v1 = await first(game);
  await install.waitHeld();
  const opened = await storage(game);
  ctx.check(v1 === 6, `1. otvorenie po nahratí novej verzie beží ešte z v66 (save ${v1})`);
  diff(before, opened).forEach((l) => ctx.log(`    zmena pri 1. otvorení (ešte v66): ${l}`));
  if (between) await between();
  const last = await storage(game);
  install.release();
  await takeover(game);
  const v2 = await second(game);
  ctx.check(v2 === 12, `2. otvorenie beží z novej verzie (save ${v2}, cache ${(await cacheNames(game)).join(', ')})`);
  return { before: last, after: await storage(game) };
}

/** Prvé otvorené miesto na výbere cieľa (nie domov, ten nemá suvenír, ani kde lietadlo stojí), bez zastávky. */
export async function openPin(game) {
  await waitScene(game, 'Map');
  return until(game, (R) => {
    const here = R.mods.save.get().location;
    const z = (R.scene().zones || []).find((q) => q.state === 'open' && q.d.id !== here && q.d.id !== 'bts' && (!q.route || q.route.length === 2));
    return z && z.d.id;
  }, null, 'otvorené miesto');
}

const addCoins = (game, n) => game.run(async (R, k) => { await R.load(); R.mods.save.get().coins += k; R.mods.save.save(); }, n);

// Hra v66: lety, kúpa lietadla a sedadiel v hangári, iná hlasitosť. Mince do nákupu doplní test.
async function playOld(game, ctx) {
  const d = await old('drive.mjs'), shop = await old('shop.mjs');
  for (const to of ['ber', 'bts']) { ctx.to = to; await d.flight(game, ctx); }   // priame lety: nová hra doletí 900 km
  await addCoins(game, 6000);
  ctx.log('    ručne v teste: +6000 mincí na nákup (kúpa ide cez hangár v66)');
  await game.goto(shop.hangarStart);
  await d.drive(game, ctx, { to: 'Hangar', next: { Apron: ['Hangar'] } });
  await game.pause(600);
  const at = await shop.hangarSpots(game);
  await game.tap(at.modre.x, at.modre.y);
  await game.pause(2500);
  await game.tap(at.capacity.x, at.capacity.y);
  await d.drive(game, ctx, { to: 'Port', hook: async () => true });
  await game.goto();
  ctx.to = 'par';
  await d.flight(game, ctx);
  const s = await readSave(game);
  ctx.check(s.owned.join() === 'zelene,modre' && s.activePlane === 'modre' && s.planes.modre.capacity === 1 && s.location === 'par',
    `postup z v66: ${s.coins} mincí, lietadlá ${s.owned.join(', ')}, sedadlá ${s.planes.modre.capacity}, miesto ${s.location}`);
}

async function restore(game, ctx, file, path) {
  // „Zmena" po zálohe: iné mince, hlasitosť a prehľad, obnova ich musí vrátiť.
  await game.run((R) => {
    Object.assign(R.mods.save.get(), { coins: 1 });
    R.mods.save.save();
    localStorage.setItem('lietadla.settings', JSON.stringify({ version: 1, volume: { voice: 1, sfx: 1 } }));
    localStorage.setItem('lietadla.stats', JSON.stringify({ version: 1, since: '2026-01-01', days: {}, total: { flights: 0, sec: 0 } }));
  });
  await game.goto();
  await waitScene(game, 'Map');
  await openPage(game);
  await game.chooseFile('#backup-load', path);
  await exists(game, '#backup-confirm');
  await game.tapElement('#backup-confirm');
  await exists(game, '#backup-reload');
  const now = await storage(game);
  const want = { ...file.save, planes: { ...file.save.planes, hydro: { capacity: 0, range: 0, engine: 0 } }, saveVersion: 12, terminal: 0, album: { visits: {}, kept: {} }, pilot: { level: 0, step: 0 }, decor: {}, build: { open: {}, got: {}, spots: {} } };
  const changed = diff(want, saved(now));
  changed.forEach((l) => ctx.log(`    obnova, rozdiel save: ${l}`));
  ctx.check(!changed.length, 'záloha z v66 obnovená v novej verzii: celý save sedí (mince, lietadlá, miesto, rekordy + nové prázdne polia)');
  for (const key of ['lietadla.settings', 'lietadla.stats']) {
    ctx.check(!!file.extra[key] && now[key] === file.extra[key], `záloha z v66: ${key} obnovené bez zmeny (${now[key]})`);
  }
  await game.reloadBy(() => game.tapElement('#backup-reload'));
  await waitScene(game, 'Map');
  ctx.check((await readSave(game)).coins === file.save.coins, 'po obnovení stránky platí obnovený postup');
}

// Bez internetu: celý let, výplata so suvenírom, album a stavba v Bratislave.
async function offline(game, ctx) {
  await goOffline(game, ctx);
  ctx.check(await openPort(game) === 12, 'nová verzia sa otvorí bez internetu');
  await game.run((R) => R.listen());
  const to = await openPin(game);
  ctx.to = to;
  const f = await flight(game, ctx);
  const after = await readSave(game);
  ctx.check(after.album.visits[to] === 1, `bez internetu: celý let ${f.from}–${to}, výplata a suvenír v albume`);
  ctx.check(!!ctx.entries.Takeoff3d && !!ctx.entries.Flight3d, 'bez internetu sa letelo v 3D');

  await openPort(game);
  await new Promise((r) => setTimeout(r, 1500));   // tlačidlo berie ťuk až chvíľu po objavení (skutočný čas)
  await game.tapElement('[aria-label="Album suvenírov"]');
  const cell = await until(game, (R, city) => {
    const s = R.scene();
    return s?.sys.settings.key === 'Album' && s.robotState().ready && s.robotState().cells.find((c) => c.city === city);
  }, to, 'album', 30000);
  ctx.check(cell.tier === 1, `bez internetu: album sa otvorí, ${to} má bronzový suvenír`);

  await openPort(game);
  await game.run((R) => {
    const s = R.mods.save.get();
    Object.assign(s, { location: 'bts', coins: 700, build: { open: { bridge: 1 }, got: {}, spots: {} } });
    R.mods.save.save();
  });
  ctx.log('    ručne v teste: mince 700, poloha BTS a odomknutý most (stavanie bez internetu)');
  await openPort(game);
  await until(game, (R) => !!R.scene().construction, null, 'kladivko');
  await buildBridge(game);
  const s = await readSave(game);
  ctx.check(s.build.spots.bridge === 'bridge' && s.coins === 580, `bez internetu: most postavený za 120 (mince ${s.coins})`);
  await game.tapElement('#port .hammer');
  await game.pause(500);
}

export async function buildBridge(game) {
  await game.tapElement('#port .hammer');
  await game.pause(900);
  await game.tapElement('#port .build button[data-id="bridge"]');
  await game.pause(300);
  const pins = await game.run((R) => R.scene().construction.state().pins);
  const box = await game.run((R) => { const r = R.game.canvas.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  await game.tap(((pins[0].at[0] - box.l) * 1280) / box.w, ((pins[0].at[1] - box.t) * 800) / box.h);
  await game.pause(900);
  await game.tapElement('#port .build .big button');
  await game.pause(1500);
}

export async function prechodPostup(game, ctx) {
  await installed(game, ctx);
  // Malý prototyp má vlastný service worker a cache, tá musí prechod prežiť.
  await game.reloadBy(() => game.run(() => { location.href = './proto3d/'; return true; }));
  await until(game, async () => (await caches.keys()).some((k) => k.startsWith('proto3d-')), null, 'cache proto3d', 60000);
  await game.pause(3000);
  const proto = (await cacheNames(game)).filter((k) => k.startsWith('proto3d-'));
  await game.goto();
  await playOld(game, ctx);

  const parent66 = await old('parent.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'lietadla-robot-zaloha-'));
  try {
    await game.downloadsTo(dir);
    await waitScene(game, 'Map');
    await parent66.openPage(game);
    await game.dragSlider('#volume-voice', 0.4);
    await game.pause(500);
    const backup = await parent66.download(game, dir);
    await parent66.closePage(game);
    ctx.check(backup.file.save.saveVersion === 6 && !!backup.file.extra['lietadla.settings'] && !!backup.file.extra['lietadla.stats'],
      `záloha z v66: ${backup.name} (save ${backup.file.save.saveVersion}, nastavenia aj prehľad)`);

    const { before, after } = await upgrade(game, ctx);
    checkMigration(ctx, before, after, 'postup');
    const names = await cacheNames(game);
    ctx.check(!names.includes(OLD_CACHE) && names.includes(NEW_CACHE) && proto.every((p) => names.includes(p)),
      `cache po prechode: ${names.join(', ')} (stará cache hry preč, proto3d ostala)`);
    const v = await voiceCache(game);
    ctx.check(!v.missing.length && !v.different.length,
      `zvuky v ${NEW_CACHE}: ${v.total - v.missing.length} z ${v.total}, chýba ${v.missing.length}, iný obsah ${v.different.length}${v.missing.length ? ` (${v.missing.slice(0, 8).join(', ')})` : ''}`);
    await restore(game, ctx, backup.file, backup.path);
    await offline(game, ctx);
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
