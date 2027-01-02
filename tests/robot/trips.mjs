// Scenáre s letom: Londýn, nová hra, zahraničie, veľká mapa, chyby dieťaťa, domov, Vianoce.
import { drive, flew, flight, newCheckin, readSave, until, waitScene, spent, CHECKIN } from './drive.mjs';
import { PLAYERS, airportState, tapGlobe } from './play.mjs';
import { leverHandle } from './playFlight.mjs';
import { createChaos } from './chaos.mjs';
import { save5 } from './saves.mjs';

export async function londyn(game, ctx) {
  ctx.to = 'lon';
  await flight(game, ctx);
  newCheckin(ctx);
  flew(ctx, '3d');
  const { album } = await readSave(game);
  ctx.check(album.visits.lon === 1, `album: prvý Londýn zapísaný raz (${JSON.stringify(album.visits)})`);
}

// Úplne nová hra bez save: prvý let dieťaťa na mesto, ktoré je hneď otvorené.
export async function novaHra(game, ctx) {
  await waitScene(game, 'Map');
  const s = await readSave(game);
  ctx.check(s.coins === 0 && s.location === 'bts' && s.saveVersion === 12, `nová hra: ${s.coins} mincí v "${s.location}", save verzie ${s.saveVersion}`);
  const max = await game.run((R) => R.mods.economy.planeRange(R.mods.economy.activePlane()));
  ctx.check(s.fuel === max, `nová hra začína s plnou nádržou (${s.fuel} km)`);
  await game.run((R) => R.listen());
  // Bez zastávky (z.route má len glóbus; cesty so zastávkou hrá stops.mjs).
  ctx.to = await game.run((R) => R.scene().zones.find((z) => z.state === 'open' && z.d.id !== R.mods.save.get().location && (!z.route || z.route.length === 2)).d.id);
  await flight(game, ctx);
  newCheckin(ctx);
  flew(ctx, '3d');
  ctx.check(!(await game.run((R) => R.played.includes('st_fuel_need'))), 'prvý let: hra o tankovaní nepovie ani slovo');
}

// Odlet zo zahraničia: po slovenskom pokyne musí naozaj zaznieť aj veta v jazyku mesta.
async function fromAbroad(game, ctx, lang) {
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  let waited = false;
  const hook = async (scene) => {
    if (CHECKIN.includes(scene) && !waited) {   // dieťa počúva pokyn a až potom ťuká
      waited = true;
      await until(game, (R, k) => R.played.includes(k), `st_checkin_${lang}`, `zvuk st_checkin_${lang}`);
    }
    if (scene === 'Boarding' && !ctx.ramp) {   // čím sa nastupuje: rukáv alebo schody
      ctx.ramp = await game.run((R) => { const q = R.scene().robotState?.(); return q?.ready ? `${q.kind} ${q.tier}` : undefined; });
      // Pri rukáve dieťa dopočuje aj vetu v jazyku mesta, až potom ťahá.
      if (ctx.ramp?.startsWith('bridge')) await until(game, (R, k) => R.played.includes(k), `st_bridge_${lang}`, `zvuk st_bridge_${lang}`);
    }
    if (/^Landing/.test(scene) && ctx.flags === undefined) {
      await game.pause(600);
      ctx.flags = await game.run((R) => {
        const s = R.scene();
        if (s.sys.settings.key === 'Landing3d') return s.robotState().ready ? s.robotState().flags.length : undefined;
        return s.children.list.filter((o) => o.texture && o.texture.key.startsWith('flag_')).length || undefined;
      });
    }
    return false;
  };
  const result = await flight(game, ctx, { hook });
  const played = await game.run((R) => R.played);
  ctx.check(played.includes('st_checkin') && played.includes(`st_checkin_${lang}`), `cudzie hlásenie (${lang}): zaznelo po slovenskom`);
  return result;
}

export async function zahranicieTam(game, ctx) {
  ctx.to = 'par';
  await fromAbroad(game, ctx, 'en');
  ctx.check(ctx.flags === 4, `cudzí cieľ: kvíz so 4 vlajkami (${ctx.flags})`);
}

export async function zahranicieDomov(game, ctx) {
  ctx.to = 'bts';
  const { payout } = await fromAbroad(game, ctx, 'fr');
  const bridge = await game.run((R) => R.played.includes('st_bridge'));
  const local = await game.run((R) => R.played.indexOf('st_bridge_fr') > R.played.indexOf('st_bridge'));
  ctx.check(ctx.ramp === 'bridge 2' && bridge && local, `z veľkého letiska rukávom (${ctx.ramp}), veta o rukáve ${bridge ? 'zaznela' : 'nezaznela'}, po francúzsky ${local ? 'po nej' : 'nie'}`);
  ctx.check(ctx.flags === 1 && !payout.quizFirstTry, `pristátie v Bratislave bez kvízu (vlajok: ${ctx.flags})`);
  flew(ctx, '3d');
}

export const mapSave = save5({
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, cervene: { capacity: 0, range: 0, engine: 0 } },
  activePlane: 'cervene', owned: ['zelene', 'cervene'], fuel: 2000,
});

// Veľká mapa: glóbus, posun prstom (aj s dlaňou), let na mesto, ktoré je len na mape svet.
export async function mapa(game, ctx) {
  ctx.to = 'mos';
  await waitScene(game, 'Map');
  const view = () => game.run((R) => {
    const s = R.scene(), c = s.cameras.main;
    return { view: s.viewName, x: c.scrollX, y: c.scrollY, maxX: c.getBounds().width - 1280, maxY: c.getBounds().height - 800, has: s.zones.some((z) => z.d.id === 'mos') };
  });
  const start = await view();
  ctx.check(start.view === 'europa' && !start.has, 'mapa sa otvorí na Európe, Moskva tam nie je');
  await tapGlobe(game);
  await waitScene(game, 'Map');
  const world = await view();
  ctx.check(world.view === 'svet' && world.has, 'glóbus prepne na svet s Moskvou');

  await game.drag(900, 500, 600, 350);
  await game.pause(300);
  const moved = await view();
  ctx.check(Math.abs(moved.x - world.x - 300) < 3 && Math.abs(moved.y - world.y - 150) < 3, `posun prstom: kamera ${world.x.toFixed(0)},${world.y.toFixed(0)} → ${moved.x.toFixed(0)},${moved.y.toFixed(0)}`);

  await game.down(900, 500);
  await game.move(825, 460);
  await game.palm(200, 600);
  await game.palm(600, 200);
  await game.palmUp();
  await game.palm(400, 700);
  await game.move(750, 420);
  await game.palm(100, 300);
  await game.up();
  await game.pause(300);
  const palm = await view();
  ctx.check(Math.abs(palm.x - moved.x - 150) < 3 && Math.abs(palm.y - moved.y - 80) < 3, `dlaň pri posune: kamera ide len za prvým prstom (${palm.x.toFixed(0)}, ${palm.y.toFixed(0)})`);

  for (let i = 0; i < 3; i++) await game.drag(100, 100, 1200, 750);
  const low = await view();
  for (let i = 0; i < 5; i++) await game.drag(1200, 750, 100, 100);
  const high = await view();
  ctx.check(low.x === 0 && low.y === 0 && high.x === high.maxX && high.y === high.maxY, `posun sa zastaví na okrajoch (${low.x},${low.y} a ${high.x},${high.y})`);

  const { payout } = await flight(game, ctx);
  const back = await view();
  ctx.check(payout.passengers === 10, `červené lietadlo viezlo ${payout.passengers} cestujúcich`);
  ctx.check(back.view === 'svet', 'po návrate sa otvorí mapa sveta (lietadlo stojí v Moskve)');
  await tapGlobe(game);
  await waitScene(game, 'Map');
  ctx.check((await view()).view === 'europa', 'glóbus prepne späť na Európu');
}

export const childSave = save5({ coins: 500, fuel: 1400 });

export async function chyby(game, ctx) {
  ctx.to = 'lon';
  const hook = createChaos(game, ctx);
  const { before, payout } = await flight(game, ctx, { hook });
  const kmPerCoin = await game.run((R) => R.mods.data.get('economy').fuel.kmPerCoin);
  const paid = childSave.coins - before.coins, filled = before.fuel - childSave.fuel;
  ctx.check(paid === Math.ceil(filled / kmPerCoin), `na mape sa minulo len za palivo: ${paid} mince za ${filled} km`);
  const hangar = ctx.entries.Hangar.save, end = await readSave(game);
  const cost = await spent(game, hangar, end);
  ctx.check(hangar.coins - end.coins === cost && end.coins >= 0, `v hangári ubudlo ${hangar.coins - end.coins} mincí, nákupy stáli ${cost}`);
  ctx.check(ctx.wrongFlag === true && payout.quizFirstTry === false, 'po zlej vlajke nie je bonus za prvý pokus');
  const want = ['Map', 'Airport:checkin', 'Airport:bags', 'Airport:security', 'Airport:boarding', 'Airport:gate',
    'Apron3d', 'Takeoff', 'Flight', 'brake', 'stand', 'Landing', 'Payout', 'Hangar'];
  const missing = want.filter((k) => !hook.done.has(k));
  ctx.check(!missing.length, missing.length ? `chyby sa nevyskúšali v: ${missing.join(', ')}` : 'chyby sa vyskúšali v každej scéne slučky');
}

// Domov na letisku, pri vzlete a uprostred letu: nič sa neúčtuje, nič nehrá, dá sa odletieť znova.
export async function domov(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  const start = await readSave(game);
  const home = async (where) => {
    await game.up();
    await game.tap(70, 70);
    await waitScene(game, 'Port', 15000);   // domov je 3D letisko
    await waitScene(game, 'Map', 15000);
    await game.pause(1500);
    const s = await readSave(game);
    const loops = await game.run((R) => R.mods.audio.activeLoops());
    ctx.check(s.coins === start.coins && s.location === start.location && s.fuel === start.fuel && loops === 0,
      `domov ${where}: na letisku a z neho na mape, mince ${s.coins}, poloha ${s.location}, palivo ${s.fuel}, slučky ${loops}`);
  };
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(500);
  await home('z letiska');
  await drive(game, ctx, { to: 'Takeoff' });
  const h = await leverHandle(game);
  await game.drag(h.x, h.y, h.x, h.y - 180);
  await game.pause(500);
  await home('pri vzlete');
  await drive(game, ctx, { to: 'Flight' });
  for (let i = 0; i < 40; i++) await PLAYERS.Flight(game);
  await home('uprostred letu');
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(500);
  await PLAYERS.Airport(game);
  const st = await airportState(game);
  ctx.check(st.id === 'bags', `po návratoch domov sa dá letieť znova (letisko je na stanici "${st.id}")`);
}

// Vianoce: čo má byť s ozdobami a čo bez nich.
async function season(game, ctx, on) {
  ctx.to = 'ber';
  const seen = {};
  const look = async (key, fn) => { if (seen[key] === undefined) seen[key] = await game.run(fn); };
  const hook = async (scene) => {
    if (scene === 'Airport') {
      const st = await airportState(game);
      await look('stromček', (R) => R.scene().children.list.some((o) => o.texture && o.texture.key === 'env_vianoce_stromcek'));
      if (st.id === 'bags') await look('darčeky', (R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('bag_darcek')));
    }
    if (scene === 'Takeoff') await look('sneh pri vzlete', (R) => !!R.scene().snow);
    if (scene === 'Flight') await look('sneh v lete', (R) => !!R.scene().snow);
    if (scene === 'Touchdown') await look('sneh pri pristátí', (R) => !!R.scene().snow);
    return false;
  };
  await flight(game, ctx, { hook });
  for (const key of ['stromček', 'darčeky', 'sneh pri vzlete', 'sneh v lete', 'sneh pri pristátí']) {
    ctx.check(seen[key] === on, `${key}: ${seen[key] === undefined ? 'nevidel som' : seen[key] ? 'je' : 'nie je'}`);
  }
}

export const vianoceAno = (game, ctx) => season(game, ctx, true);
export const vianoceNie = (game, ctx) => season(game, ctx, false);
