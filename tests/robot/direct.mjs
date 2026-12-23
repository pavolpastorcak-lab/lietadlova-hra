// Priamy let (Z2): domov ani zavretie hry na pristátí nestratí výplatu a nič sa nezdvojí.
// priamy-zem s 3D, priamy-bez3d s plochou mapou. Bežný dohraný priamy let (aj s bonusom za kvíz) hrajú londyn a mapa.
import { drive, until, waitScene } from './drive.mjs';
import { disk, flights, same } from './stops.mjs';
import { close, restart, short } from './stopsBreaks.mjs';
import { save5 } from './saves.mjs';

export const directSave = save5({ coins: 20, fuel: 1500 });
// Prestávka po veľa letoch: počítadlo sa zapisuje, ale do scenára nezasiahne.
export const directStore = { 'lietadla.settings': { version: 1, rest: { after: 90, minutes: 30 } } };

const FIRST = { from: 'bts', to: 'lon', passengers: 4, smiles: 3 };
const BACK = { from: 'lon', to: 'bts', passengers: 4, smiles: 2 };

const counted = (game) => game.run(() => (JSON.parse(localStorage.getItem('lietadla.rest')) || { flights: 0 }).flights);
// Všetko, čo nesmie pribudnúť dvakrát: save, lety v prehľade a počítadlo prestávky.
const state = async (game) => ({ save: await disk(game), flights: await flights(game), rest: await counted(game) });
const worth = (game, due) => game.run((R, d) => R.mods.economy.payout(d.passengers, d.smiles, d.stars,
  R.mods.routes.flight(d.from, d.to).payMult, false).total, due);

// Od výberu cieľa vzletom až na pristátie: nič sa nevyplatilo, dlh je zapísaný.
async function fly(game, ctx, args) {
  await waitScene(game, 'Map');
  const before = await state(game);
  await restart(game, 'Takeoff', args);
  await waitScene(game, 'Takeoff');
  await drive(game, ctx, { to: 'Landing', hook: short(game) });
  const now = await state(game);
  const len = await game.run((R, a) => R.mods.routes.km(a.from, a.to), args);
  const { due } = now.save;
  ctx.check(!!due && due.from === args.from && due.to === args.to && due.passengers === args.passengers && due.smiles >= args.smiles
    && now.save.location === args.to && now.save.fuel === Math.max(0, before.save.fuel - len) && now.save.coins === before.save.coins
    && now.flights === before.flights && now.rest === before.rest,
  `${args.from}-${args.to}: pristátie zapísalo polohu, palivo a dlh ${JSON.stringify(due)}, mince ešte nie`);
  return now;
}

// Po výplate: presná suma bez bonusu za kvíz, rekord, let a počítadlo prestávky práve raz.
async function paidOnce(game, ctx, landed, how) {
  const { due, coins } = landed.save;
  const pay = await worth(game, due);
  const now = await state(game);
  const route = [due.from, due.to].join('-'), back = [due.to, due.from].join('-');
  const best = now.save.bestStars[route] ?? now.save.bestStars[back] ?? 0;
  ctx.check(now.save.due === null && now.save.coins === coins + pay && best >= due.stars
    && now.flights === landed.flights + 1 && now.rest === landed.rest + 1,
  `${how}: výplata +${now.save.coins - coins} (očakávané ${pay}), lety ${now.flights}, do prestávky ${now.rest}`);
  return now;
}

async function directBreaks(game, ctx) {
  const { check } = ctx;
  // Ikona domov na pristátí.
  const first = await fly(game, ctx, FIRST);
  const args = ctx.entries.Landing.data;
  await restart(game, 'Landing', args);
  await game.pause(500);
  check(same(await state(game), first), 'druhý vstup do pristátia nič nezmenil');
  await game.tap(70, 70);
  await waitScene(game, 'Payout');
  const paid = await paidOnce(game, ctx, first, 'domov z pristátia');

  // Opakovaný vstup do výplaty aj celé pristátie s výplatou ešte raz.
  await restart(game, 'Payout', { ...args, quizFirstTry: true });
  await waitScene(game, 'Hangar');
  check(same(await state(game), paid), 'druhý vstup do výplaty nič nepridal');
  await restart(game, 'Landing', args);
  await until(game, (R) => R.snap().scene === 'Landing' && !R.snap().going, null, 'pristátie ešte raz');
  await drive(game, ctx, { to: 'Hangar', next: { Landing: ['Hangar'] } });   // prázdna výplata len preblikne
  check(same(await state(game), paid), 'pristátie a výplata toho istého letu ešte raz nič nezmenili');

  // Zavretie hry na pristátí: po otvorení príde výplata, po ďalšom zavretí už nič.
  await drive(game, ctx, { to: 'Map' });
  const second = await fly(game, ctx, BACK);
  await close(game);
  await waitScene(game, 'Payout');
  const reopened = await paidOnce(game, ctx, second, 'zavretie pri pristátí');
  await close(game);
  await waitScene(game, 'Map');
  await game.pause(800);
  check(same(await state(game), reopened), 'zavretie pri výplate: mince ani let sa nezdvojili');
}

export const priamyZem = directBreaks;
export const priamyBez3d = directBreaks;
