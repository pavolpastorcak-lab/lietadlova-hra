// Prerušená aktualizácia (O2): sieť vypadne počas inštalácie novej verzie. vypadok-subory = uprostred základných
// súborov (PRECACHE), vypadok-hlasy = až počas sťahovania hlasov, vypadok-prva = pri úplne prvej inštalácii.
// Výpadok = server pretrhne každé ďalšie spojenie (pri prvej inštalácii len hlasy, inak by sa nenačítala ani hra).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flight, until, waitScene } from './drive.mjs';
import { NEW_CACHE, OLD_CACHE, ROOT, cacheNames, checkMigration, goOffline, openPort, saved, settled, storage, takeover, voiceCache } from './prechodStary.mjs';
import { installed } from './prechod.mjs';
import { oneOldFlight } from './prechodZmes.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VOICE = Object.values(JSON.parse(readFileSync(join(ROOT, 'data', 'voice.json'), 'utf8'))).map((v) => v.file);
const PATHS = new Set(VOICE.map((f) => `/assets/audio/${f}`));
// Odteraz server nič nekazí a zapisuje, ktoré hlasy sa od neho pýtali.
const listen = (live) => { const asked = []; live.drop = (path) => { if (PATHS.has(path)) asked.push(path); return false; }; return asked; };
const entries = (game, name) => game.run(async (R, n) => (await caches.has(n) ? (await (await caches.open(n)).keys()).length : null), name);

// Server podáva novú verziu a po splnení `when` pretrhne všetko. Vráti funkciu, ktorá sieť vráti.
async function outage(game, ctx, when) {
  const live = ctx.server.live;
  let cut = false;
  game.tolerate(true);
  live.dropped.length = 0;
  live.root = ROOT;
  live.drop = (path) => { cut ||= when(path); return cut; };
  ctx.check(await openPort(game) === 6, 'hra beží z v66, nová verzia sa začala sťahovať');
  for (let i = 0; i < 2400 && !live.dropped.length; i++) await sleep(50);
  if (!live.dropped.length) throw new Error('k výpadku vôbec nedošlo');
  return () => { live.drop = null; game.tolerate(false); game.problems.splice(0); };
}

export async function vypadokSubory(game, ctx) {
  await installed(game, ctx);
  await oneOldFlight(game, ctx, 'ber');
  const before = await storage(game);
  const full = await entries(game, OLD_CACHE);
  let n = 0;
  const restore = await outage(game, ctx, () => ++n > 150);
  await sleep(3000);
  await settled(game, 'po výpadku ostala inštalácia visieť');
  const names = await cacheNames(game);
  ctx.log(`    po výpadku: cache ${names.join(', ')}; ${OLD_CACHE} ${await entries(game, OLD_CACHE)} súborov (pred ${full}), ${NEW_CACHE} ${await entries(game, NEW_CACHE) ?? 'nie je'}`);
  ctx.check(names.includes(OLD_CACHE) && await entries(game, OLD_CACHE) === full, 'cache v66 ostala celá');
  ctx.check(await openPort(game) === 6, 'aj bez siete sa otvorí v66');
  await oneOldFlight(game, ctx, 'bts');
  ctx.check(saved(await storage(game)).location === 'bts', 'vo v66 sa bez siete dá odletieť celý let');

  restore();
  const played = await storage(game);
  await openPort(game);
  await takeover(game);
  ctx.check(await openPort(game) === 11, 'po obnovení siete sa inštalácia dokončila a beží nová verzia');
  checkMigration(ctx, played, await storage(game), 'po prerušenej inštalácii');
  const v = await voiceCache(game);
  ctx.check(!v.missing.length && !v.different.length, `zvuky kompletné: ${v.total - v.missing.length} z ${v.total}`);
  ctx.check(saved(before).coins <= saved(played).coins, 'postup počas výpadku neubudol');
}

export async function vypadokHlasy(game, ctx) {
  await installed(game, ctx);
  await oneOldFlight(game, ctx, 'ber');
  const before = await storage(game);
  const full = await entries(game, OLD_CACHE);
  let n = 0;
  const restore = await outage(game, ctx, (path) => PATHS.has(path) && ++n > 100);
  ctx.log('    sieť vypadla po 100 stiahnutých hlasoch');
  await sleep(5000);
  await settled(game, 'po výpadku ostala inštalácia visieť');
  const names = await cacheNames(game);
  const lost = await voiceCache(game);
  ctx.log(`    po výpadku: cache ${names.join(', ')}; v ${NEW_CACHE} je ${lost.total - lost.missing.length} z ${lost.total} hlasov`);
  ctx.check(names.includes(OLD_CACHE) && await entries(game, OLD_CACHE) === full, 'nová verzia s neúplnými zvukmi nenahradila v66, cache v66 ostala celá');
  ctx.check(await openPort(game) === 6, 'aj bez siete ide ďalej v66');

  restore();
  const asked = listen(ctx.server.live);
  ctx.check(await openPort(game) === 6, '1. otvorenie s internetom ide ešte z v66, inštalácia sa skúša znova');
  await takeover(game);
  ctx.check(await openPort(game) === 11, '2. otvorenie beží z novej verzie');
  ctx.check(asked.length === lost.missing.length, `druhý pokus stiahol len chýbajúce hlasy (${asked.length} požiadaviek, chýbalo ${lost.missing.length})`);
  const v = await voiceCache(game);
  ctx.check(!v.missing.length && !v.different.length, `zvuky kompletné: ${v.total - v.missing.length} z ${v.total}`);
  checkMigration(ctx, before, await storage(game), 'po výpadku pri hlasoch');
}

// Server drží sw.js, kým hra nie je na letisku: prvá inštalácia sa potom dá prerušiť presne pri hlasoch.
export const firstServer = {
  get hold() {
    let release;
    const gate = new Promise((r) => { release = r; });
    return Object.assign((path) => (path === '/sw.js' ? gate : null), { release });
  },
};

export async function vypadokPrva(game, ctx) {
  const live = ctx.server.live, { hold } = live;
  await waitScene(game, 'Port');
  let n = 0;
  game.tolerate(true);
  live.drop = (path) => PATHS.has(path) && ++n > 100;
  live.hold = null;
  hold.release();
  await settled(game, 'prvá inštalácia sa nedokončila');
  const first = await voiceCache(game);
  ctx.check((await cacheNames(game)).includes(NEW_CACHE) && first.missing.length > 0, `prvá inštalácia s výpadkom prešla s neúplnými zvukmi (chýba ${first.missing.length} z ${first.total})`);
  ctx.check(await openPort(game) === 11, 'nová hra sa otvorí');
  ctx.to = 'ber';
  await flight(game, ctx);
  ctx.check(true, 'aj s chýbajúcimi hlasmi sa dá odletieť celý let');
  // Nesťahované hlasy smú hlásiť len sieťovú chybu, výnimka v hre nie.
  const seen = game.problems.splice(0), other = seen.filter((p) => !/assets\/audio\//.test(p));
  other.slice(0, 8).forEach((p) => ctx.log(`    v konzole: ${p.slice(0, 200)}`));
  ctx.check(!other.some((p) => p.startsWith('výnimka')), `v konzole počas výpadku ${seen.length} hlásení, mimo hlasov ${other.length}, bez výnimky`);

  const asked = listen(live);
  game.tolerate(false);
  await openPort(game);
  let later = await voiceCache(game);
  for (let i = 0; i < 40 && later.missing.length; i++) { await sleep(3000); later = await voiceCache(game); }
  ctx.check(!later.missing.length && !later.different.length, `po otvorení s internetom doplnené: ${later.total - later.missing.length} z ${later.total}`);
  ctx.check(asked.length === first.missing.length, `doplnenie stiahlo len chýbajúce (${asked.length} požiadaviek)`);
  await goOffline(game, ctx);
  game.tolerate(true);
  ctx.check(await openPort(game) === 11, 'hra sa potom otvorí aj bez siete');
}
