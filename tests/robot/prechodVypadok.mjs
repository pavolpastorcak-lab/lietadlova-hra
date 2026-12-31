// Prerušená aktualizácia (O2): sieť vypadne počas inštalácie novej verzie. vypadok-subory = uprostred základných
// súborov (PRECACHE), vypadok-hlasy = až počas sťahovania hlasov. Výpadok = server pretrhne každé ďalšie spojenie.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { until } from './drive.mjs';
import { NEW_CACHE, OLD_CACHE, ROOT, cacheNames, checkMigration, goOffline, openPort, saved, settled, storage, takeover, voiceCache } from './prechodStary.mjs';
import { installed } from './prechod.mjs';
import { oneOldFlight } from './prechodZmes.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VOICE = Object.values(JSON.parse(readFileSync(join(ROOT, 'data', 'voice.json'), 'utf8'))).map((v) => v.file);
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
  ctx.check(await openPort(game) === 10, 'po obnovení siete sa inštalácia dokončila a beží nová verzia');
  checkMigration(ctx, played, await storage(game), 'po prerušenej inštalácii');
  const v = await voiceCache(game);
  ctx.check(!v.missing.length && !v.different.length, `zvuky kompletné: ${v.total - v.missing.length} z ${v.total}`);
  ctx.check(saved(before).coins <= saved(played).coins, 'postup počas výpadku neubudol');
}

export async function vypadokHlasy(game, ctx) {
  await installed(game, ctx);
  await oneOldFlight(game, ctx, 'ber');
  const before = await storage(game);
  const voice = new Set(VOICE.map((f) => `/assets/audio/${f}`));
  let n = 0;
  const restore = await outage(game, ctx, (path) => voice.has(path) && ++n > 100);
  ctx.log('    sieť vypadla po 100 stiahnutých hlasoch');
  await sleep(5000);
  await settled(game, 'po výpadku ostala inštalácia visieť');
  const names = await cacheNames(game);
  const lost = await voiceCache(game);
  const activated = !names.includes(OLD_CACHE);
  ctx.log(`    po výpadku: cache ${names.join(', ')}; v ${NEW_CACHE} chýba ${lost.missing.length} z ${lost.total} hlasov`);
  if (lost.missing.length) ctx.log(`    chýbajú napríklad: ${lost.missing.slice(0, 10).join(', ')}`);
  ctx.check(!activated || !lost.missing.length, `nová verzia s neúplnými zvukmi nenahradila v66 (v66 cache ${activated ? 'ZMAZANÁ' : 'ostala'}, chýba ${lost.missing.length})`);

  restore();
  await openPort(game);
  if (!activated) await takeover(game);
  const version = await openPort(game);
  await sleep(20000);   // čas, keby si verzia chýbajúce zvuky dopĺňala
  await openPort(game);
  await sleep(5000);
  const later = await voiceCache(game);
  ctx.check(!later.missing.length, `po dvoch otvoreniach s internetom (save ${version}) chýba ${later.missing.length} hlasov`);
  checkMigration(ctx, before, await storage(game), 'po výpadku pri hlasoch');

  if (!later.missing.length) return;
  await goOffline(game, ctx);
  game.tolerate(true);
  // no-store: inak by to do 10 minút mohla zakryť HTTP cache prehliadača.
  const heard = await game.run(async (R, files) => {
    let ok = 0;
    for (const f of files) { try { if ((await fetch(`./assets/audio/${f}`, { cache: 'no-store' })).ok) ok++; } catch { /* ticho */ } }
    return ok;
  }, later.missing);
  ctx.log(`    bez internetu sa z chýbajúcich ${later.missing.length} hlasov dá prehrať ${heard}`);
  ctx.check(await openPort(game) === 10, 'hra sa bez internetu otvorí aj tak');
  await until(game, (R) => R.snap().scene === 'Port', null, 'letisko');
  game.problems.splice(0);
}
