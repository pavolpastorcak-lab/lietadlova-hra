// Aktualizácia hry: server ako na ostrej adrese (max-age=600), stará verzia a hneď po nej nová.
// Pri prvom otvorení ide ešte stará, pri druhom už nová aj bez siete. Nepodarená inštalácia nechá starú.
// „Verzia" = značka, ktorú server pripíše do sw.js, src/main.js a na koniec mp3.
import { flew, flight, newCheckin, readSave, until, waitScene } from './drive.mjs';
import { PROBE } from './game.mjs';
import { save5 } from './saves.mjs';

const BROKEN = '/assets/icons/icon-512.png';   // súbor z PRECACHE, ktorý stránka sama nežiada

function rewrite(path, body, live) {
  if (path === '/sw.js') return String(body).replace(/(const CACHE_VERSION = '[^']+)'/, `$1-${live.tag}'`);
  if (path === '/src/main.js') return `${body}\nwindow.__ver = '${live.tag}';\n`;
  if (path.endsWith('.mp3')) return Buffer.concat([body, Buffer.from(live.tag)]);
  return body;
}

export const updateServer = { cacheControl: 'max-age=600', tag: 'a', rewrite };

// Nainštalovaný a pokojný service worker, ktorý stránku obsluhuje.
const settled = (game, what) => until(game, async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  return !!(reg && reg.active && reg.active.state === 'activated' && !reg.installing && !reg.waiting && navigator.serviceWorker.controller);
}, null, what, 90000);

const cacheNames = (game) => game.run(async () => (await caches.keys()).filter((k) => k.startsWith('lietadla-')).sort());

// Čo je naozaj uložené v cache danej verzie.
const stored = (game, name) => game.run(async (R, n) => {
  const c = await caches.open(n);
  const keys = await c.keys();
  const main = await (await c.match('./src/main.js')).text();
  const mp3 = keys.find((r) => r.url.endsWith('.mp3'));
  const bytes = new Uint8Array(await (await c.match(mp3)).arrayBuffer());
  return { total: keys.length, main: (/__ver = '(\w+)'/.exec(main) || [])[1], mp3: String.fromCharCode(bytes[bytes.length - 1]) };
}, name);

// Obnoví stránku a vráti značku verzie, ktorá sa naozaj spustila.
async function open(game) {
  await game.goto();
  await waitScene(game, 'Port');
  return game.run(() => window.__ver);
}

// Nová verzia sa nainštaluje a prevezme cache. Kým má stará verzia nedokončenú požiadavku, prehliadač novú
// podrží (pod záťažou to robot občas zažil); najneskôr po úplnom zatvorení hry ju prevziať musí.
async function takeover(game, ctx, oldName) {
  const taken = (ms) => until(game, async (R, old) => {
    const names = (await caches.keys()).filter((k) => k.startsWith('lietadla-'));
    return names.length === 1 && names[0] !== old;
  }, oldName, 'nová verzia neprevzala cache', ms);
  await until(game, async (R, old) => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!reg.waiting || !(await caches.keys()).includes(old);
  }, oldName, 'nová verzia sa nenainštalovala', 90000);
  try {
    await taken(20000);
  } catch {
    ctx.log('  poznámka: nová verzia čaká, kým stará dokončí požiadavky; zatváram hru úplne');
    await game.closeApp();
    await open(game);
    await taken(90000);
  }
}

export async function aktualizacia(game, ctx) {
  if (!ctx.server) { ctx.log('  preskočené: pri --url sa verzia na serveri nedá meniť'); return; }
  const { live } = ctx.server;
  await waitScene(game, 'Port');
  await settled(game, 'stará verzia sa nenainštalovala');
  const [oldName] = await cacheNames(game);
  const before = await stored(game, oldName);
  ctx.check(oldName.endsWith('-a') && before.main === 'a', `nainštalovaná stará verzia ${oldName} (${before.total} súborov)`);

  await game.goto({}, save5({ coins: 777 }));
  await waitScene(game, 'Port');
  ctx.check((await readSave(game)).coins === 777, 'postup pred aktualizáciou: 777 mincí');

  live.tag = 'b';
  live.fail = (path) => path === BROKEN;
  ctx.check(await open(game) === 'a', 'nová verzia je na serveri, prvé otvorenie ide ešte zo starej');
  await until(game, async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !reg.installing && !reg.waiting;
  }, null, 'pokazená inštalácia neskončila', 90000);
  for (let i = 0; i < 200 && !live.hits.length; i++) await new Promise((r) => setTimeout(r, 50));
  ctx.check(live.hits.length > 0, `inštalácia narazila na chybu servera (${live.hits[0] || 'nie'})`);
  ctx.check(await open(game) === 'a' && (await stored(game, oldName)).total === before.total, 'po nepodarenej inštalácii beží stará verzia a jej cache je celá');
  // Aj toto otvorenie skúša aktualizáciu na pozadí. Počkáme na ten pokus, kým server ešte kazí.
  await game.run(async () => { await (await navigator.serviceWorker.getRegistration()).update().catch(() => {}); });
  await settled(game, 'po nepodarenej inštalácii nie je service worker v pokoji');

  live.fail = null;
  ctx.check(await open(game) === 'a', 'server opravený: prvé otvorenie ešte zo starej verzie');
  await takeover(game, ctx, oldName);
  await settled(game, 'nová verzia sa neaktivovala');
  const [newName] = await cacheNames(game);
  const after = await stored(game, newName);
  ctx.check(newName.endsWith('-b') && after.main === 'b' && after.mp3 === 'b', `v cache ${newName} sú nové súbory (kód ${after.main}, hlas ${after.mp3}), nie staré z cache prehliadača`);
  ctx.check(await open(game) === 'b', 'pri druhom otvorení beží nová verzia');
  ctx.check((await readSave(game)).coins === 777, 'uložený postup ostal (777 mincí)');

  ctx.server.close();
  const dead = await game.run(async (R, path) => { try { await fetch(path, { cache: 'no-store' }); return false; } catch { return true; } }, `./${PROBE}${Date.now()}`);
  ctx.check(dead, 'sieť je preč (server zastavený)');
  ctx.check(await open(game) === 'b', 'nová verzia sa otvorí aj bez siete');
  await waitScene(game, 'Map');
  ctx.check(await game.run(() => !!navigator.serviceWorker.controller), 'bez siete sa dá prejsť na mapu');
  // Po aktualizácii musí z novej cache bez siete prejsť celý let.
  ctx.to = 'lon';
  await flight(game, ctx);
  newCheckin(ctx);
  flew(ctx, '3d');
}
