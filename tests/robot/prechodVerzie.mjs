// Prechod medzi dvoma verziami (ručné: --only=prechod-verzie). Starý strom je commit
// PRECHOD_ZAKLAD (predvolene 8a3afab = testovacia v94), nový je dnešný priečinok. Save sa nahrá hraním (dnešným
// robotom, hra oboch verzií sa ovláda rovnako), po prechode sa smie líšiť len o migráciu vymenovanú v MIGRATED. Meria aj štart z cache.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { drive, waitScene } from './drive.mjs';
import { NEXT, button, press, refuel } from './stops.mjs';
import { NEW_CACHE, ROOT, cacheNames, diff, goOffline, oldTree, openPort, saved, settled, storage, switchToNew, takeover, voiceCache } from './prechodStary.mjs';
import { played, richSave } from './prechodZmes.mjs';

const BASE = process.env.PRECHOD_ZAKLAD || '8a3afab';
const baseCache = () => `lietadla-${/CACHE_VERSION = '([^']+)'/.exec(readFileSync(join(oldTree(BASE), 'sw.js'), 'utf8'))[1]}`;
const saveVersion = (root) => Number(/SAVE_VERSION = (\d+)/.exec(readFileSync(join(root, 'src', 'systems', 'save.js'), 'utf8'))[1]);
// Presné rozdiely, ktoré smie urobiť migrácia medzi verziami save: musia prísť všetky a žiadne iné.
export const MIGRATED = {
  '10 → 11': ['lietadla.save.saveVersion: 10 → 11', 'lietadla.save.terminal: (nie je) → 0'],
  '11 → 12': ['lietadla.save.saveVersion: 11 → 12', 'lietadla.save.planes.hydro: (nie je) → {"capacity":0,"range":0,"engine":0}'],
};
export const baseServer = { cacheControl: 'max-age=600', get root() { return oldTree(BASE); } };

// Čas od obnovenia stránky po letisko (skutočné ms). Prvé meranie je na zahriatie, do mediánu nejde.
async function startTimes(game) {
  const ms = [];
  for (let i = 0; i < 8; i++) {
    const from = Date.now();
    await game.goto();
    await waitScene(game, 'Port');
    ms.push(Date.now() - from);
  }
  const rest = ms.slice(1).sort((a, b) => a - b);
  return { median: rest[Math.floor(rest.length / 2)], all: rest.join(', ') };
}

export async function prechodVerzie(game, ctx) {
  const old = baseCache();
  await waitScene(game, 'Port');
  await settled(game, 'stará verzia sa nenainštalovala');
  ctx.check((await cacheNames(game)).includes(old) && old !== NEW_CACHE, `beží stará verzia z ${BASE} (cache ${old})`);
  const from = saveVersion(oldTree(BASE)), to = saveVersion(ROOT);
  await richSave(game, ctx, from);
  await openPort(game);
  const slow = await startTimes(game);
  const before = await storage(game);

  const install = switchToNew(ctx.server);
  await openPort(game);
  await install.waitHeld();
  install.release();
  await takeover(game);
  await openPort(game);
  const after = await storage(game);
  const names = await cacheNames(game);
  ctx.check(names.includes(NEW_CACHE) && !names.includes(old), `po prechode cache ${names.join(', ')}`);
  const all = played(diff(before, after)), want = from === to ? [] : MIGRATED[`${from} → ${to}`];
  ctx.check(!!want && want.every((l) => all.includes(l)), `migrácia save ${from} → ${to}: ${want?.length ? want.join('; ') : 'bez zmeny tvaru'}`);
  const changed = all.filter((l) => !want?.includes(l));
  changed.forEach((l) => ctx.log(`    NEČAKANÝ ROZDIEL ${l}`));
  const s = saved(after);
  ctx.check(!changed.length && !after['lietadla.save.bak'], `celý save inak bez zmeny (album ${Object.keys(s.album.visits).join(', ')}, úroveň ${s.pilot.level}, stavby ${Object.keys(s.build.spots).join(', ')}, cesta ${s.trip?.route.join('–')})`);
  const v = await voiceCache(game);
  ctx.check(!v.missing.length && !v.different.length, `zvuky v ${NEW_CACHE}: ${v.total - v.missing.length} z ${v.total}, iné ${v.different.length}`);
  const fast = await startTimes(game);
  ctx.log(`    štart z cache po letisko, ${old}: medián ${slow.median} ms (${slow.all})`);
  ctx.log(`    štart z cache po letisko, ${NEW_CACHE}: medián ${fast.median} ms (${fast.all})`);
  // Hrubá poistka (rádové spomalenie); presné čísla čítaj z behu samostatne, pod záťažou kolíšu o stovky ms.
  ctx.check(fast.median <= slow.median * 1.5 + 300, `štart sa rádovo nespomalil (${slow.median} → ${fast.median} ms)`);

  await goOffline(game, ctx);
  await openPort(game);
  if ((await button(game)).state === 'fuel') await refuel(game, ctx);
  await press(game, 'go');
  await waitScene(game, 'Takeoff');
  await drive(game, ctx, { to: 'Port', next: NEXT });
  await game.pause(1500);
  const end = saved(await storage(game));
  ctx.check(!end.trip && end.location === s.trip.route[s.trip.route.length - 1], `rozletená cesta dokončená bez siete v novej verzii (${end.location})`);
}
