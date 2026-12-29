// Offline: service worker nainštaluje cache, sieť sa vypne aj pre neho, stránka sa obnoví a preletí celý let.
import { flew, flight, newCheckin, readSave, until, waitScene } from './drive.mjs';
import { PROBE } from './game.mjs';
import { exportCheck } from './parent.mjs';
import { inFlight, startFlight } from './flight3dLook.mjs';

// Zlyhá požiadavka na cestu, ktorá v cache nie je? (ak prejde, sieť nie je vypnutá a test nič nedokazuje)
const networkDead = (game) => game.run(async (R, path) => {
  try { await fetch(path, { cache: 'no-store' }); return false; } catch { return true; }
}, `./${PROBE}${Date.now()}`);

// Ako dlho worker obsluhuje požiadavky z cache (skutočné ms: Resource Timing virtuálne hodiny robota nemenia).
// Čas do letiska sa len vypíše (závisí od záťaže PC), kontroluje sa medián jednej požiadavky.
const MEDIAN_CAP_MS = 200;   // namerané: s ignoreSearch 438 až 1338 ms, bez neho 11 až 13 ms
const served = (game) => game.run(() => {
  const all = performance.getEntriesByType('resource').filter((e) => e.workerStart > 0).map((e) => e.duration).sort((a, b) => a - b);
  return { count: all.length, median: all[all.length >> 1] || 0 };
});

export async function offline(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  const voices = await game.run(async (R) => { await R.load(); return Object.values(R.mods.data.get('voice')).map((v) => v.file); });
  // Inštalácia cache aj s hlasmi beží v skutočnom čase.
  await until(game, async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(reg && reg.active && reg.active.state === 'activated' && navigator.serviceWorker.controller);
  }, null, 'service worker sa nenainštaloval', 90000);
  const cached = await game.run(async (R, files) => {
    const names = (await caches.keys()).filter((k) => k.startsWith('lietadla-'));
    const keys = await (await caches.open(names[0])).keys();
    const have = new Set(keys.map((r) => r.url));
    return { names, total: keys.length, missing: files.filter((f) => !have.has(new URL(`./assets/audio/${f}`, location.href).href)) };
  }, voices);
  ctx.check(cached.names.length === 1 && voices.length > 100 && !cached.missing.length, `cache ${cached.names.join(', ')}: ${cached.total} súborov, zvuky z voice.json ${voices.length - cached.missing.length} z ${voices.length} (chýba: ${cached.missing.join(', ') || 'nič'})`);

  if (ctx.server) {
    ctx.server.close();
    ctx.log('  server zastavený');
  } else {
    ctx.log(`  sieť vypnutá stránke aj service workeru (${await game.cutNetwork()})`);
  }
  ctx.check(await networkDead(game), 'sieť je naozaj preč (necachovaná cesta zlyhá)');

  game.responses.length = 0;
  const from = Date.now();
  await game.goto({ let3d: '0' });
  await waitScene(game, 'Port');
  ctx.check(true, `bez siete sa otvorilo 3D letisko za ${((Date.now() - from) / 1000).toFixed(1)} s`);
  const { count, median } = await served(game);
  ctx.check(count > 100 && median < MEDIAN_CAP_MS,
    `worker obslúžil z cache ${count} požiadaviek, medián ${Math.round(median)} ms (strop ${MEDIAN_CAP_MS} ms)`);
  await waitScene(game, 'Map');
  ctx.check(await game.run(() => !!navigator.serviceWorker.controller), 'po obnovení stránku obsluhuje service worker');
  await game.run((R) => R.listen());
  await flight(game, ctx);
  newCheckin(ctx);
  flew(ctx, '2d');
  await exportCheck(game, ctx);

  const played = await game.run((R) => R.played);

  // S ?let3d=0 sa z 3D letu, vzletu a pristátia nenačíta nič, len rozhodovač systems/flight3d.js; 3D (predvolene, aj ?let3d=1) ide celé bez siete.
  const parts = () => game.responses.filter((r) => /three\/flight\/|Flight3d\.js|ui\/flight\/|port\/flight\.json|Takeoff3d\.js|three\/takeoff\/|ui\/throttle\.js|ui\/cloudWipe\.js|port\/takeoff\.json|Touchdown3d\.js|three\/landing\/|ui\/steer\.js|touchdown\/(standGame|voices|smiles)\.js|ui\/standDigits\.js|port\/landing\.json/.test(r.url)).length;
  ctx.check(parts() === 0 && await game.run((R) => !R.game.scene.getScene('Flight3d')), `s ?let3d=0: ${parts()} súborov 3D letu, scéna neexistuje`);
  await game.goto({ let3d: '1' });
  await waitScene(game, 'Port');
  await startFlight(game, { from: 'lon', to: 'bts' });
  await game.pause(500);
  await inFlight(game);
  ctx.check(parts() === 33, `offline s ?let3d=1 letí 3D let, ${parts()} súborov z cache`);

  const direct = game.responses.filter((r) => !r.sw && !/^(blob|data):/.test(r.url) && !r.url.includes(PROBE));
  ctx.check(game.responses.length > 100 && !direct.length,
    `${game.responses.length} odpovedí po obnovení, mimo service workera: ${direct.length ? direct.slice(0, 5).map((r) => r.url).join(', ') : 'žiadna'}`);
  ctx.check(played.length > 0, `offline zazneli zvuky: ${played.length}`);
  ctx.check(await networkDead(game), 'sieť ostala vypnutá až do konca');
  ctx.check((await readSave(game)).location === 'lon', 'offline let zapísal polohu');
}
