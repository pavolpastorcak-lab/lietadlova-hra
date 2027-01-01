// Prerušená cesta so zastávkami (G3). cesta-zavretie (do pristátia) a cesta-zavretie-zem: hra sa zavrie
// v každom bode, nič sa nestratí ani nezdvojí;
// cesta-nula: bez mincí sa neuviazne; cesta-opustenie: iný cieľ a iné lietadlo; cesta-prestavka; cesta-bez3d: plochá mapa.
import { drive, readSave, until, waitScene } from './drive.mjs';
import { PLAYERS } from './play.mjs';
import { confirmFlight } from './globeHands.mjs';
import { select } from './globeRoute.mjs';
import { hangarSpots } from './shop.mjs';
import { atPort, icon, record, tapIcon } from './pending.mjs';
import { NEXT, arrived, button, disk, flights, fly, km, press, refuel, same, voices } from './stops.mjs';
import { shot } from './stopsLook.mjs';
import { save5 } from './saves.mjs';

// Rozletená cesta Bratislava – Atény – Káhira; lietadlo stojí v Aténach.
export const atStop = (over = {}, trip = {}) => ({ ...save5({ location: 'ath', coins: 40, owned: ['zelene', 'cervene'],
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, cervene: { capacity: 0, range: 0, engine: 0 } }, ...over }),
saveVersion: 6, trip: { route: ['bts', 'ath', 'cai'], at: 1, plane: 'zelene', passengers: 4, smiles: 0, ...trip }, due: null });
export const close = async (game, save) => { await game.goto({ stoj: '1' }, save); };
const gist = ({ coins, fuel, location, trip, due }) => ({ coins, fuel, location, trip, due });
// Spustí scénu tak, ako keby sa hra vrátila na jej začiatok.
export const restart = (game, key, args) => game.run((R, a) => { R.scene().scene.start(a.key, a.args); }, { key, args });

export async function cestaZavretie(game, ctx) {
  const { check } = ctx;
  // Odbavenie prvého úseku: záznam drží celú trasu.
  await waitScene(game, 'Map');
  await select(game, 'cai');
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  for (let i = 0; i < 60 && !(await record(game)).done.length; i++) await PLAYERS.Airport(game);
  await close(game);
  await atPort(game);
  check(!!(await icon(game)) && same((await record(game)).route, ['bts', 'ath', 'cai']) && (await button(game)).state === null, 'zavretie pri odbavení: ikona ostala a záznam má celú trasu');
  await tapIcon(game);
  await waitScene(game, 'Airport');
  await drive(game, ctx, { to: 'Takeoff' });

  // Vzduch: pred pristátím sa po otvorení letí ten istý úsek znova.
  const start = gist(await disk(game));
  for (const scene of ['Takeoff', 'Flight', 'Touchdown']) {
    if (scene !== 'Takeoff') await drive(game, ctx, { to: scene });
    await game.pause(400);
    await close(game);
    await atPort(game);
    const now = gist(await disk(game));
    check(same(now, start) && (await button(game)).state === 'go' && !(await icon(game)), `zavretie v scéne ${scene}: stav bez zmeny, úsek sa dá letieť znova`);
    await press(game, 'go');
    await waitScene(game, 'Takeoff');
  }

}

export const groundSave = atStop({ location: 'bts', coins: 40 }, { at: 0, smiles: 3 });
export async function cestaZavretieZem(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await press(game, 'go');
  await waitScene(game, 'Takeoff');
  const start = gist(await disk(game));
  // Pristátie: poloha, palivo a dlh naraz; opakovaný vstup nič nepridá, po otvorení príde výplata.
  await drive(game, ctx, { to: 'Landing' });
  const landed = gist(await disk(game)), len = await km(game, 'bts', 'ath');
  check(landed.location === 'ath' && landed.fuel === start.fuel - len && landed.trip.at === 1 && !!landed.due && landed.coins === start.coins, `pristátie zapísalo polohu, palivo a dlh ${JSON.stringify(landed.due)}`);
  await restart(game, 'Landing', ctx.entries.Landing.data);
  await game.pause(500);
  check(same(gist(await disk(game)), landed), 'druhý vstup do pristátia nič nezmenil');
  const owe = () => game.run((R, d) => { const s = R.mods.save.get(); s.coins = d.coins; s.due = d.due; R.mods.save.save(); }, landed);
  for (const scene of ['Globe', 'Map', 'Port', 'Airport', 'Hall', 'Boarding']) {
    await owe();
    await restart(game, scene, ['Airport', 'Hall', 'Boarding'].includes(scene) ? { from: 'ath', to: 'ist' } : {});
    await until(game, (R) => R.mods.save.get().due === null && /^Payout/.test(R.snap().scene), null, `výplata namiesto scény ${scene}`);
  }
  check(!(await record(game)), 'kým je úsek nevyplatený, výber cieľa, letisko ani odbavenie sa neotvoria, najprv je výplata');
  await owe();
  const count = await flights(game), seen = (await disk(game)).album.visits.ath || 0;
  await close(game);
  await waitScene(game, 'Payout');
  const paid = gist(await disk(game));
  const pay = await game.run((R, d) => R.mods.economy.payout(d.passengers, d.smiles, d.stars, R.mods.routes.flight(d.from, d.to).payMult, false).total, landed.due);
  check(paid.coins - landed.coins === pay && paid.due === null && await flights(game) === count + 1, `zavretie pri pristátí: výplata prišla po otvorení (+${pay})`);
  await close(game);
  await atPort(game);
  check(same(gist(await disk(game)), paid) && await flights(game) === count + 1 && (await button(game)).state === 'fuel', 'zavretie pri výplate: mince ani let sa nezdvojili');
  check((await disk(game)).album.visits.ath === seen + 1, `album: úsek zarátal návštevu práve raz (${seen} → ${seen + 1})`);

  // Zastávka: natankované ostane natankované.
  const full = await refuel(game, ctx);
  await close(game);
  await atPort(game);
  check(same(gist(await disk(game)), gist(full)) && (await button(game)).state === 'go', 'zavretie po natankovaní: palivo aj mince ostali');
  await press(game, 'go');
  await waitScene(game, 'Takeoff');

  // Posledný úsek: domov z pristátia vedie cez výplatu, cesta skončí.
  await drive(game, ctx, { to: 'Landing' });
  const end = gist(await disk(game));
  check(end.trip === null && end.location === 'cai' && !!end.due, 'pristátie v cieli cestu ukončilo, dlh ostal');
  await game.pause(400);
  await game.tap(70, 70);
  await waitScene(game, 'Payout');
  const done = gist(await disk(game));
  check(done.due === null && done.coins > end.coins, `domov z pristátia: výplata +${done.coins - end.coins}`);
  await drive(game, ctx, { to: 'Hangar' });
}

export const emptySave = atStop({ coins: 0, fuel: 390 });
export async function cestaNula(game, ctx) {
  const { check } = ctx;
  const len = await (async () => { await atPort(game); return km(game, 'ath', 'cai'); })();
  for (const coins of [0, 3]) {
    await close(game, atStop({ coins, fuel: 390 }));
    await atPort(game);
    await press(game, 'fuel');
    for (let i = 0; i < 60 && (await button(game)).state !== 'go'; i++) await game.pause(100);
    const s = await disk(game);
    check(s.fuel === len && s.coins === coins && (await button(game)).state === 'go', `${coins} mincí: nádrž sa doplnila presne na úsek (${s.fuel} km), mince ostali ${s.coins}`);
  }
  // To isté nádržou na glóbuse; bez cesty dá zadarmo len po najbližšie mesto (z Atén Istanbul).
  const near = await km(game, 'ath', 'ist');
  await close(game, atStop({ coins: 0, fuel: 390 }));
  await waitScene(game, 'Map');
  const tank = await game.run((R) => R.mods.data.get('economy').fuel.tank);
  await game.tap(tank.x, tank.y);
  await game.pause(1800);
  check((await disk(game)).fuel === len, 'nádrž na glóbuse doplní to isté');
  await close(game, { ...atStop({ coins: 0, fuel: 390 }), trip: null });
  await waitScene(game, 'Map');
  await game.tap(tank.x, tank.y);
  await game.pause(1800);
  const dry = await disk(game);
  check(dry.fuel === near && dry.coins === 0, `bez cesty a bez mincí sa doplní len po najbližšie mesto (${dry.fuel} km)`);
  await game.tap(tank.x, tank.y);
  await game.pause(1800);
  check((await disk(game)).fuel === near && (await disk(game)).coins === 0, 'druhý ťuk na nádrž už nič nepridá');
  // Let s práve natankovaným palivom doletí a lietadlo ostane s prázdnou nádržou.
  await close(game, atStop({ coins: 0, fuel: len }));
  await atPort(game);
  await press(game, 'go');
  const after = await fly(game, ctx, { from: 'ath', to: 'cai', last: true });
  check(after.fuel === 0 && after.coins > 0, `v cieli palivo ${after.fuel}, zarobené ${after.coins}`);
  await skratenyUsek(game, ctx);
}

// Bratislava – Zürich – Lisabon (L5): druhá zastávka vypadla a posledný úsek je dlhší ako dolet. Na zastávke svieti
// to isté tankovanie ako inde, po ňom (aj zadarmo) hneď zelené „letíme ďalej“. Všetko skutočnými ťukmi.
const atZurich = (coins) => atStop({ location: 'zur', coins, fuel: 650, planes: { zelene: { capacity: 0, range: 2, engine: 0 } } }, { route: ['bts', 'zur', 'lis'] });
async function skratenyUsek(game, ctx) {
  const { check } = ctx;
  for (const coins of [3, 0]) {
    await close(game, atZurich(coins));
    await atPort(game);
    await press(game, 'fuel');
    for (let i = 0; i < 60 && (await button(game)).state !== 'go'; i++) await game.pause(100);
    const s = await disk(game);
    check(s.fuel === 1300 && s.coins === coins && (await button(game)).state === 'go' && same(s.trip.route, ['bts', 'zur', 'lis']),
      `dlhý úsek, ${coins} mincí: plná nádrž (${s.fuel} km) zadarmo, mince ${s.coins}, tlačidlo ponúka let`);
  }
  // To isté nádržou na glóbuse.
  await close(game, atZurich(0));
  await waitScene(game, 'Map');
  const tank = await game.run((R) => R.mods.data.get('economy').fuel.tank);
  await game.tap(tank.x, tank.y);
  await game.pause(1800);
  check((await disk(game)).fuel === 1300, 'dlhý úsek: nádrž na glóbuse doplní tiež plnú');
  await select(game, 'lis');
  await confirmFlight(game);
  await waitScene(game, 'Takeoff');
  check(same((await disk(game)).trip.route, ['bts', 'zur', 'lis']), 'dlhý úsek: ťuk na cieľ na glóbuse pokračuje v ceste vzletom');
  await close(game, atZurich(0));
  await atPort(game);
  await press(game, 'fuel');
  await press(game, 'go');
  const after = await fly(game, ctx, { from: 'zur', to: 'lis', last: true });
  check(after.fuel === 0 && after.location === 'lis', `po dlhom úseku je lietadlo v ${after.location}, palivo ${after.fuel}`);
}

export async function cestaOpustenie(game, ctx) {
  const { check } = ctx;
  const toHangar = async () => {
    const at = await game.run((R) => { const w = R.scene().world, H = w.layout.hangar; return w.play.screen(w.hero.pos.clone().set(H.x - 9, 5, H.z + 9)); });
    await game.tap(Math.min(1240, at.x), at.y);
    await waitScene(game, 'Hangar');
    await game.pause(600);
    return hangarSpots(game);
  };
  const pick = async (id) => {
    const at = (await toHangar())[id];
    await game.tap(at.x, at.y);
    await game.pause(1200);
    await game.tap(70, 70);
    await atPort(game);
  };
  // Iný cieľ: cesta skončí až potvrdením, nie výberom.
  await atPort(game);
  check((await button(game)).state === 'go', 'zastávka s plnou nádržou: rovno letíme ďalej');
  await waitScene(game, 'Map');
  await select(game, 'ist');
  check(!!(await disk(game)).trip, 'výber iného mesta cestu nezruší');
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  await game.pause(500);
  check((await disk(game)).trip === null && (await record(game)).to === 'ist', 'potvrdenie iného mesta cestu zrušilo a začalo odbavenie');
  await game.tap(70, 70);
  await atPort(game);
  check((await button(game)).state === null && !!(await icon(game)), 'na letisku je už len rozrobené odbavenie');

  // Iné lietadlo cestu pozastaví, po návrate k pôvodnému sa dá pokračovať.
  await close(game, atStop());
  await atPort(game);
  await pick('cervene');
  check((await button(game)).state === null && !!(await disk(game)).trip, 'iné lietadlo: tlačidlo nie je, cesta čaká');
  await pick('zelene');
  check((await button(game)).state !== null && !!(await disk(game)).trip, 'pôvodné lietadlo: tlačidlo je späť');

  // Let iným lietadlom cestu zruší, aj keď vedie do cieľa cesty.
  await close(game, atStop({ activePlane: 'cervene', fuel: 2000 }));
  await waitScene(game, 'Map');
  await select(game, 'cai');
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  await game.pause(500);
  const s = await disk(game), rec = await record(game);
  check(s.trip === null && rec.to === 'cai' && rec.plane === 'cervene' && !rec.route, 'let iným lietadlom do cieľa cesty: cesta zrušená, bežné odbavenie');
}

export async function cestaPrestavka(game, ctx) {
  await atPort(game);
  await press(game, 'go');
  await waitScene(game, 'Takeoff');
  await drive(game, ctx, { to: 'Rest', next: { Payout: ['Port', 'Rest'], Port: ['Rest'] } });
  const s = gist(await disk(game));
  ctx.check(s.location === 'ath' && s.trip.at === 1 && s.due === null && s.coins > 40, 'prestávka prišla na zastávke až po výplate');
  await until(game, (R) => R.scene().dawn, null, 'svitanie', 40000);
  await game.pause(500);
  await game.run((R) => R.listen());
  const z = await game.run((R) => { const r = R.scene().zone; return { x: r.centerX, y: r.centerY }; });
  await game.tap(z.x, z.y);
  await arrived(game, ctx, 'ath', 'st_trip_fuel');
  ctx.check(same(gist(await disk(game)), s), 'prestávka cestu nezmenila');
}

export const flatSave = atStop({ fuel: 300 });
export async function cestaBez3d(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Map');
  await game.pause(800);
  const pins = await game.run((R) => R.scene().zones.filter((z) => z.state === 'open').map((z) => z.d.id));
  check((await button(game)).state === 'fuel' && !pins.includes('cai'), 'plochá mapa na zastávke: tlačidlo natankovať');
  await shot(game, 'mapa-tankovat');
  await refuel(game, ctx);
  await game.pause(900);
  await shot(game, 'mapa-letiet');
  await press(game, 'go');
  await fly(game, ctx, { from: 'ath', to: 'cai', last: true });
  await waitScene(game, 'Hangar');
  await drive(game, ctx, { to: 'Map' });
  check((await button(game)).state === null, 'po ceste tlačidlo na mape nie je');
  // Prvý úsek končí späť na mape; zavretie pri pristátí najprv vyplatí.
  await close(game, atStop({ location: 'bts' }, { at: 0 }));
  await waitScene(game, 'Map');
  await press(game, 'go');
  await waitScene(game, 'Takeoff');
  await drive(game, ctx, { to: 'Landing' });
  const landed = await disk(game);
  await close(game);
  await waitScene(game, 'Payout');
  await drive(game, ctx, { to: 'Map', next: NEXT });
  const s = await readSave(game);
  check(s.coins > landed.coins && s.due === null && s.location === 'ath' && (await button(game)).state !== null, `zavretie pri pristátí bez 3D: výplata +${s.coins - landed.coins}, mapa s tlačidlom cesty`);
}
