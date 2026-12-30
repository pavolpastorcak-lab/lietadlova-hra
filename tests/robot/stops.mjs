// Cesta so zastávkami (G3): spoločné ruky a kontroly + celé cesty z glóbusu. cesta-1: jedna zastávka, cesta-2: dve
// a dokončenie cez glóbus. Zavretie hry, mince, zrušenie, prestávka a hra bez 3D sú v stopsBreaks.mjs, vzhľad v stopsLook.mjs.
import { drive, flew, landed, readSave, until, waitScene, newCheckin } from './drive.mjs';
import { chosen, confirmFlight } from './globeHands.mjs';
import { select } from './globeRoute.mjs';
import { atPort, icon, record } from './pending.mjs';
import { save5 } from './saves.mjs';

// Prechody navyše, ktoré smie urobiť len rozletená cesta.
export const NEXT = { Payout: ['Port', 'Map'] };
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const flights = (game) => game.run(() => (JSON.parse(localStorage.getItem('lietadla.stats')) || { total: { flights: 0 } }).total.flights);
/** Save naozaj zapísaný v úložisku (nie len v pamäti hry). */
export const disk = (game) => game.run(() => JSON.parse(localStorage.getItem('lietadla.save')));
/** Hlasy (bez zvukov) od posledného volania R.listen(). */
export const voices = (game) => game.run((R) => R.played.filter((k) => !k.startsWith('sfx_')));
export const km = (game, from, to) => game.run((R, a) => R.mods.routes.km(a.from, a.to), { from, to });

/** Počká, kým hlas naozaj zaznie (mp3 sa prvý raz načítava, pri záťaži aj po ukázaní tlačidla). */
const heardVoice = (game, key) => until(game, (R, k) => R.played.includes(k), key, `hlas ${key}`);

/** Tlačidlo rozletenej cesty na letisku alebo na plochej mape: { state: 'fuel' | 'go' | null, ready, x, y }. */
export const button = (game) => game.run((R) => {
  const s = R.scene(), { x, y } = R.mods.data.get('port/game').hud.trip;
  if (s.sys.settings.key === 'Port') return { state: s.overlay.trip.state, ready: s.overlay.trip.ready, x, y };
  const t = s.trip;
  return { state: (t && t.zone && t.state) || null, ready: true, x, y };
});

/** Počká na tlačidlo v stave `want` a ťukne naň. */
export async function press(game, want) {
  let b = null;
  for (let i = 0; i < 60; i++) {
    b = await button(game);
    if (b.state === want && b.ready) break;
    await game.pause(100);
  }
  if (b.state !== want || !b.ready) throw new Error(`tlačidlo cesty je "${b.state}" (pripravené: ${b.ready}), čakal som "${want}"`);
  await game.pause(800);   // na mape je pripravenosť skrytá v scéne
  await game.tap(b.x, b.y);
}

/** Natankuje tlačidlom a overí mince a palivo; vráti save po tankovaní. */
export async function refuel(game, { check }) {
  const a = await readSave(game);
  await press(game, 'fuel');
  for (let i = 0; i < 60 && (await button(game)).state !== 'go'; i++) await game.pause(100);
  const b = await disk(game);
  const max = await game.run((R) => R.mods.economy.planeRange(R.mods.economy.activePlane()));
  check(b.fuel === max && a.coins - b.coins === Math.ceil((max - a.fuel) / 50) && (await button(game)).state === 'go',
    `${a.location}: natankované za ${a.coins - b.coins} mincí, palivo ${a.fuel} → ${b.fuel}, tlačidlo ponúka let`);
  return b;
}

/** M3: karta letu vo 3D výplate ukazuje práve odletený úsek, čas a rýchlosť typu a neprekrýva kôpky. */
export async function cardOk(game, { check }, from, to, how) {
  await until(game, (R) => R.scene()?.sys.settings.key === 'Payout3d' && !!R.scene().robotState().ready, null, 'výplata v 3D');
  const want = await game.run((R, a) => {
    const kmh = R.mods.economy.activePlane().kmh, km = R.mods.routes.km(a.from, a.to);
    return { kmh, km, min: Math.round(((km / kmh) * 60 + 20) / 5) * 5, shown: !!document.querySelector('.flightCard') };
  }, { from, to });
  const { card: c, piles } = await game.run((R) => R.scene().robotState());
  const covers = (z) => Math.abs(z.x - c.box.x) < (z.w + c.box.w) / 2 && Math.abs(z.y - c.box.y) < (z.h + c.box.h) / 2;
  check(!!c && want.shown && c.from === from && c.to === to && c.km === want.km && c.kmh === want.kmh && c.min === want.min && !piles.some(covers),
    `${how}: karta letu ${c ? `${c.from}–${c.to}, ${c.km} km, ${c.text}, ${c.kmh} km/h` : 'chýba'}, kôpky voľné`);
}

/** Odlieta úsek od vzletu po výplatu a overí mince, palivo, polohu, počet letov aj postup cesty. */
export async function fly(game, ctx, { from, to, last = false, first = false }) {
  const { check } = ctx;
  await waitScene(game, 'Takeoff');
  const before = await disk(game), count = await flights(game), home = game.flat ? 'Map' : 'Port';
  check(before.trip && before.trip.route[before.trip.at] === from && !before.due, `${from}–${to}: pri vzlete je cesta zapísaná (${before.trip && before.trip.route.join('–')}, úsek ${before.trip && before.trip.at + 1})`);
  if (!game.flat) {
    await drive(game, ctx, { to: 'Payout', next: NEXT });
    await cardOk(game, ctx, from, to, `${from}–${to}`);
  }
  await drive(game, ctx, { to: last ? 'Hangar' : home, next: NEXT });
  const p = ctx.entries.Payout.data, after = await disk(game);
  const want = await game.run((R, a) => R.mods.economy.payout(a.passengers, a.smiles, a.stars, R.mods.routes.flight(a.from, a.to).payMult, !!a.quizFirstTry).total, p);
  const len = await km(game, from, to);
  check(p.from === from && p.to === to && p.passengers === before.trip.passengers && after.coins - before.coins === want && after.due === null,
    `${from}–${to}: výplata +${after.coins - before.coins} (cestujúci ${p.passengers}, úsmevy ${p.smiles}, hviezdičky ${p.stars})`);
  const smiles = await landed(game, ctx, p, first ? before.trip.smiles : 0);
  check(smiles.ok, `${from}–${to}: úsmevy z letiska sa rátajú ${first ? 'v prvom úseku' : 'len v prvom úseku, tu nie'}: ${smiles.text}`);
  check(after.location === to && after.fuel === Math.max(0, before.fuel - len) && await flights(game) === count + 1, `${from}–${to}: lietadlo je v ${after.location}, palivo ${before.fuel} − ${len} → ${after.fuel}, prehľad +1 let`);
  check(last ? after.trip === null : after.trip.at === before.trip.at + 1 && after.trip.smiles === 0, last ? 'v cieli cesta skončila' : `cesta čaká na úsek ${after.trip.at + 1}`);
  return after;
}

/** Na zastávke: letisko mesta, správne tlačidlo a hlas, bez st_home a bez ikony odbavenia. */
export async function arrived(game, ctx, city, voice) {
  await atPort(game);
  await heardVoice(game, voice);
  const shown = await game.run((R) => R.scene().world.place?.id ?? null);
  const b = await button(game), heard = await voices(game);
  ctx.check(b.state === (voice === 'st_trip_go' ? 'go' : 'fuel') && heard[heard.length - 1] === voice && !heard.includes('st_home') && !(await icon(game)) && !(await record(game)),
    `zastávka ${city}${shown ? ` (letisko ${shown})` : ''}: tlačidlo ${b.state}, hlas ${heard[heard.length - 1]}, žiadne odbavenie`);
}

const routeOf = (game) => game.run((R) => { const s = R.scene(); return s.sel.route && s.sel.route.map((i) => s.cities[i].id); });

/** Vyberie na glóbuse mesto za doletom, overí trasu a hlasy a prejde odbavenie až po vzlet. */
async function setOut(game, ctx, route) {
  const { check } = ctx, goal = route[route.length - 1];
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  check(await select(game, goal) && same(await routeOf(game), route), `výber ${goal}: trasa ${(await routeOf(game) || []).join('–')}`);
  const said = await until(game, (R) => { const v = R.played.filter((k) => !k.startsWith('sfx_')); return v.includes('st_trip_via') && v; }, null, 'hlas st_trip_via');
  check(said.indexOf(`dest_${goal}`) >= 0 && said.indexOf(`dest_${goal}`) < said.indexOf('st_trip_via'), `najprv meno mesta, potom „cestou si natankujeme" (${said.join(', ')})`);
  check((await disk(game)).trip === null && !(await record(game)), 'samotný výber nič nezapísal');
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  await game.pause(500);
  const rec = await record(game);
  check(rec.from === route[0] && rec.to === route[1] && same(rec.route, route), `odbavenie má celú trasu (${(rec.route || []).join('–')}), prvý úsek do ${rec.to}`);
  await drive(game, ctx, { to: 'Takeoff' });
  check(!(await record(game)), 'pri vzlete je odbavenie preč a cesta zapísaná');
  await game.run((R) => { R.played = []; });
}

export const oneSave = save5({ coins: 30 });
export async function cesta1(game, ctx) {
  await setOut(game, ctx, ['bts', 'ath', 'cai']);
  newCheckin(ctx);
  await fly(game, ctx, { from: 'bts', to: 'ath', first: true });
  await arrived(game, ctx, 'ath', 'st_trip_fuel');
  // Nečinnosť: ozýva sa hlas cesty, nie pokyn ťuknúť na lietadlo.
  await game.run((R) => { R.played = []; });
  const wait = await game.run((R) => R.mods.data.get('port/game').voice);
  await game.pause(wait.idleMs * (wait.repeats + 1) + 3000);
  const idle = await voices(game);
  ctx.check(idle.length === wait.repeats && idle.every((k) => k === 'st_trip_fuel'), `pri nečinnosti ${idle.length}× st_trip_fuel, nikdy st_home`);
  await refuel(game, ctx);
  await heardVoice(game, 'st_trip_go');
  ctx.check((await voices(game)).pop() === 'st_trip_go', 'po natankovaní hlas st_trip_go');
  await press(game, 'go');
  await fly(game, ctx, { from: 'ath', to: 'cai', last: true });
  flew(ctx, '2d');
  await drive(game, ctx, { to: 'Port' });
  await atPort(game);
  ctx.check((await button(game)).state === null, 'po ceste je letisko ako predtým, bez tlačidla');
  const { visits } = (await disk(game)).album;
  ctx.check(visits.ath === 1 && visits.cai === 1, `album: zastávka aj cieľ po jednej návšteve (${JSON.stringify(visits)})`);
}

export const twoSave = save5({ coins: 200, fuel: 2600, planes: { zelene: { capacity: 0, range: 5, engine: 0 } } });
export async function cesta2(game, ctx) {
  await setOut(game, ctx, ['bts', 'tbs', 'dxb', 'sll']);
  await fly(game, ctx, { from: 'bts', to: 'tbs', first: true });   // celý: jediný dlhý nočný let v robotovi, neskracovať
  game.short = true;                                                // 2. a 3. úsek sú krátke
  await arrived(game, ctx, 'tbs', 'st_trip_fuel');
  await refuel(game, ctx);
  await press(game, 'go');
  await waitScene(game, 'Takeoff');
  await fly(game, ctx, { from: 'tbs', to: 'dxb' });
  // Z druhej zastávky cez glóbus: cieľ cesty pokračuje po uloženej trase bez odbavenia.
  await atPort(game);
  if ((await button(game)).state === 'fuel') await refuel(game, ctx);
  await waitScene(game, 'Map');
  ctx.check(await select(game, 'sll') && same(await routeOf(game), ['dxb', 'sll']), 'glóbus: cieľ cesty je dostupný zo zastávky');
  await game.pause(500);
  ctx.check((await chosen(game)).id === 'sll', 'cieľ je vybratý');
  await confirmFlight(game);
  await fly(game, ctx, { from: 'dxb', to: 'sll', last: true });
  flew(ctx, '3d');
}
