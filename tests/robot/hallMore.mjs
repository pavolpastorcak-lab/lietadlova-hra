// Hala (D3): kedy sa nepoužije (vypnutá, bez 3D, pokazené dáta), cesta so zastávkou a vzhľad. Vzhľad: širšie a vyššie okno (všetko vidno, tlačidlo domov nič nezakrýva)
// a prehľad 24 cestujúcich so všetkými druhmi kufrov (snímky len s ROBOT_SHOTS=1).
import { drive, waitScene } from './drive.mjs';
import { confirmFlight } from './globeHands.mjs';
import { select } from './globeRoute.mjs';
import { record } from './pending.mjs';
import { arrived, fly, press, refuel } from './stops.mjs';
import { inHall, shot, toBags } from './hall.mjs';

// Pokazené data/hall/hall.json: hra ostane pri starom odbavení.
export const brokenHall = { rewrite: (name, body) => (name === '/data/hall/hall.json' ? Buffer.from('{"layout":') : body) };
export const brokenXray = { rewrite: (name, body) => (name === '/data/hall/items.json' ? Buffer.from('{"items":[]}') : body) };
export async function halaPokazena(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Airport' });
  await drive(game, ctx, { to: 'Takeoff' });
  const logged = game.problems.filter((p) => p.includes('[hala]'));
  ctx.check(logged.length === 1, `pokazené dáta: staré odbavenie, chyba v konzole (${logged.length}×)`);
  logged.forEach((p) => game.problems.splice(game.problems.indexOf(p), 1));
}

// ?hala=1 bez 3D: staré odbavenie, scéna haly sa nezaregistruje.
export async function halaBez3d(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Airport' });
  ctx.check(await game.run((R) => !R.game.scene.keys.Hall), 'bez 3D: staré odbavenie, scéna haly nie je');
  await drive(game, ctx, { to: 'Takeoff' });
}

// Bez prepínača: server nesmie dostať ani jednu požiadavku na súbor haly. S prepínačom ich dostane (kontrola merania).
const served = [];
export const servedLog = { rewrite: (name, body) => { served.push(name); return body; } };
const hallFiles = () => served.filter((n) => /\/(data\/hall|three\/hall|scenes\/hall|scenes\/Hall|ui\/hall|systems\/hallPeople|systems\/xray)/.test(n));
export async function halaVypnuta(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Airport' });
  const off = hallFiles().length;
  ctx.check(served.length > 100 && off === 0 && await game.run((R) => !R.game.scene.keys.Hall && !document.getElementById('hall')),
    `bez prepínača sa z haly nenačítalo nič (${off} zo ${served.length} požiadaviek)`);
  await game.goto({ hala: '1' });
  for (let i = 0; i < 40 && !await game.run((R) => !!R.game?.scene?.keys.Hall); i++) await game.pause(500);
  ctx.check(hallFiles().length >= 10, `s prepínačom sa súbory haly načítajú (${hallFiles().length})`);
}

export async function halaZastavka(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Map');
  check(await select(game, 'cai'), 'výber Káhiry (cez Atény)');
  await confirmFlight(game);
  await inHall(game, 'checkin');
  const rec = await record(game);
  check(rec.to === 'ath' && rec.route.join() === 'bts,ath,cai', `hala: odbavenie má celú trasu (${rec.route.join('–')})`);
  await drive(game, ctx, { to: 'Takeoff' });
  await game.run((R) => R.listen());
  check(!(await record(game)), 'pri vzlete je odbavenie preč');
  await fly(game, ctx, { from: 'bts', to: 'ath', first: true });
  await arrived(game, ctx, 'ath', 'st_trip_fuel');
  await refuel(game, ctx);
  await press(game, 'go');
  await fly(game, ctx, { from: 'ath', to: 'cai', last: true });
}

// Plochy na ťuk v bodoch okna: koľko ich trčí z okna a koľko zasahuje pod tlačidlo domov.
const layout = (game) => game.run((R) => {
  const st = R.scene().robotState();
  const k = Math.min(innerWidth / 1280, innerHeight / 800), x0 = (innerWidth - 1280 * k) / 2, y0 = (innerHeight - 800 * k) / 2;
  const home = document.querySelector('#hall .home').getBoundingClientRect();
  const all = [...st.people, ...st.bags].map((z) => ({ l: x0 + (z.x - z.w / 2) * k, r: x0 + (z.x + z.w / 2) * k, t: y0 + (z.y - z.h / 2) * k, b: y0 + (z.y + z.h / 2) * k }));
  return {
    out: all.filter((z) => z.l < -1 || z.r > innerWidth + 1 || z.t < -1 || z.b > innerHeight + 1).length,
    home: all.filter((z) => z.l < home.right && z.r > home.left && z.t < home.bottom && z.b > home.top).length,
  };
});

async function windows(game, ctx, station) {
  for (const [w, h] of [[1600, 720], [1024, 900], [1280, 800]]) {
    await game.viewport(w, h);
    await game.pause(400);
    await inHall(game, station);
    const l = await layout(game);
    ctx.check(l.out === 0 && l.home === 0, `${station}, okno ${w}×${h}: mimo okna ${l.out}, pod tlačidlom domov ${l.home}`);
    await shot(game, `${station}-14-${w}x${h}`);
  }
}

// 24 ľudí v hale (viac, než hra pustí): každý druhý sa usmieva; smajlíky skryté, aby bolo vidno tváre.
const overview = (game, station, count) => game.run(async (R, [station, count]) => {
  const s = R.scene(), get = (p) => import(new URL(p, document.baseURI).href);
  const [{ crowd, looks }, { createActors }] = await Promise.all(['src/systems/hallPeople.js', 'src/scenes/hall/actors.js'].map(get));
  const c = s.cfg;
  s.who = crowd(7, count, c.people, c.bags);
  s.station = station;
  s.actors = createActors(c.hall.layout, s.who, station);
  s.actors.people.forEach((a, i) => { a.smile = i % 2; a.ticket = 0; });
  s.view.setCrowd(s.who, s.who.bags.map(() => null));
  s.framed = {};
  document.head.insertAdjacentHTML('beforeend', '<style>#hall .smile { display: none !important; }</style>');
  return { looks: new Set(s.who.people.map(looks)).size, kinds: new Set(s.who.bags.map((b) => b.kind)).size };
}, [station, count]);

export async function halaVzhlad(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Hall' });
  await inHall(game, 'checkin');
  await windows(game, ctx, 'checkin');
  await toBags(game);
  await windows(game, ctx, 'bags');
  // Všetky počty sedadiel na oboch staniciach (snímky na pozretie rozostupov).
  if (process.env.ROBOT_SHOTS) {
    for (const n of [4, 6, 8, 10, 12]) for (const station of ['checkin', 'bags']) {
      await overview(game, station, n);
      await game.pause(300);
      await shot(game, `pocet-${n}-${station}`);
    }
  }
  await overview(game, 'checkin', 14);
  await game.pause(500);
  await shot(game, 'usmevy-14');   // každý druhý sa usmieva, v tej veľkosti, v akej je v hre
  const o = await overview(game, 'checkin', 24);
  await game.pause(500);
  await shot(game, 'prehlad-24');
  ctx.check(o.looks === 24 && o.kinds === 5, `prehľad: ${o.looks} rôznych cestujúcich z 24, druhov kufrov ${o.kinds}`);
}
