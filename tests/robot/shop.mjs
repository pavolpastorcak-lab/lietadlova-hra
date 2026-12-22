// Scenáre bez letu: palivo na mape, hangár, staré save a všetky hádanky.
// Očakávané čísla sú napísané natvrdo, aby hra nekontrolovala samu seba.
import { drive, readSave, until, waitScene } from './drive.mjs';
import { PLAYERS, mapPin } from './play.mjs';
import { OLD_SAVES, save5 } from './saves.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const coinText = (game) => game.run((R) => {
  const t = R.scene().children.list.find((o) => o.type === 'Text' && o.depth === 101);
  return t ? Number(t.text) : null;
});

// Dolet 2000 km, v nádrži 100 km: Londýn (cez 1200 km) chce natankovať.
export const tankSave = (coins) => save5({ planes: { zelene: { capacity: 0, range: 4, engine: 0 } }, coins, fuel: 100 });

export async function palivo(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  const pin = () => game.run((R) => {
    const z = R.scene().zones.find((o) => o.d.id === 'lon');
    return { state: z.state, drop: !!z.drop, scene: R.snap().scene };
  });
  const tapTank = async () => {
    const t = await game.run((R) => { const c = R.mods.data.get('economy').fuel.tank; return { x: c.x, y: c.y }; });
    await game.tap(t.x, t.y);
    await game.pause(1800);
  };
  const tapPin = async () => {
    const at = await mapPin(game, 'lon');
    await game.tap(at.x, at.y);
    await game.pause(900);
  };
  const state = async (what, coins, fuel, open) => {
    const s = await readSave(game), p = await pin();
    ctx.check(s.coins === coins && s.fuel === fuel && p.state === (open ? 'open' : 'needFuel') && p.drop === !open && await coinText(game) === coins,
      `${what}: mince ${s.coins}, palivo ${s.fuel} km, špendlík ${p.state}${p.drop ? ' s kvapkou' : ''}`);
  };

  await state('bez mincí', 0, 100, false);
  await tapPin();
  ctx.check((await pin()).scene === 'Map', 'ťuk na špendlík s kvapkou nikam neodletí');
  await tapTank();
  await state('ťuk na nádrž bez mincí nič nezmení', 0, 100, false);

  await game.goto({}, tankSave(10));
  await waitScene(game, 'Map');
  await tapTank();
  await state('10 mincí natankuje 500 km', 0, 600, false);

  await game.goto({}, tankSave(100));
  await waitScene(game, 'Map');
  await tapTank();
  await state('plná nádrž stojí 38 mincí', 62, 2000, true);
  await tapTank();
  await state('ťuk na plnú nádrž nič neúčtuje', 62, 2000, true);

  await drive(game, ctx, { to: 'Airport' });
  const args = ctx.entries.Airport.data;
  ctx.check(args.from === 'bts' && args.to === 'lon', `po natankovaní sa dá odletieť: ${args.from} → ${args.to}`);
}

export const hangarStart = { scene: 'Apron', level: 'p1', next: 'Hangar' };
export const hangarSave = save5({ planes: { zelene: { capacity: 0, range: 0, engine: 0 } }, fuel: 900 });

// Polohy panelov a lietadiel v hangári (z hry).
export const hangarSpots = (game) => game.run((R) => {
  const panels = R.mods.data.get('sprites').hangarPanels;
  const picker = R.scene().children.list.filter((o) => o.type === 'Container' && o.y === 120);
  const planes = R.mods.data.get('planes');
  const out = { capacity: panels.capacity, range: panels.range, engine: panels.engine };
  planes.forEach((p, i) => { out[p.id] = picker[i] ? { x: picker[i].x, y: picker[i].y } : null; });
  return out;
});

// Ceny, ktoré hangár práve ukazuje: panely upgradov a nevlastnené lietadlá.
const hangarPrices = (game) => game.run((R) => {
  const panels = R.mods.data.get('sprites').hangarPanels, list = R.scene().children.list;
  const price = (o) => { const t = o && o.list.filter((c) => c.type === 'Text' && /^\d+$/.test(c.text)).pop(); return t ? Number(t.text) : null; };
  const out = {};
  Object.entries(panels).forEach(([k, p]) => { out[k] = price(list.find((o) => o.type === 'Container' && o.x === p.x && o.y === p.y)); });
  R.mods.data.get('planes').forEach((pl, i) => { out[pl.id] = price(list.filter((o) => o.type === 'Container' && o.y === 120)[i]); });
  return out;
});

export async function hangar(game, ctx) {
  const toHangar = async () => {
    await drive(game, ctx, { to: 'Hangar', next: { Apron: ['Hangar'] } });
    await game.pause(400);
    return hangarSpots(game);
  };
  const owned = (s) => ({ coins: s.coins, fuel: s.fuel, plane: s.activePlane, owned: s.owned, zelene: s.planes.zelene });
  const tap = async (p, wait = 600) => { await game.tap(p.x, p.y); await game.pause(wait); };

  let at = await toHangar();
  let before = await readSave(game);
  for (const key of ['capacity', 'range', 'engine', 'modre', 'cervene', 'zelene']) await tap(at[key]);
  ctx.check(same(await readSave(game), before) && (await game.snap()).scene === 'Hangar', 'bez mincí sa nič nekúpi a ostáva sa v hangári');
  await drive(game, ctx, { to: 'Map' });

  await game.goto(hangarStart, { ...hangarSave, coins: 4000 });
  const buy = async (key, want, what) => {
    at = await toHangar();
    await game.tap(at[key].x, at[key].y);
    await game.tap(at[key].x, at[key].y);   // dvojťuk: kúpiť sa smie len raz
    await drive(game, ctx, { to: 'Port', hook: async () => true });   // odchod po kúpe robí hra sama, na letisko
    const s = owned(await readSave(game));
    ctx.check(same(s, want), `${what}: mince ${s.coins}, palivo ${s.fuel}, zelené ${JSON.stringify(s.zelene)}`);
    await game.goto(hangarStart);
  };
  const green = (capacity, range, engine) => ({ capacity, range, engine });
  await buy('capacity', { coins: 3800, fuel: 900, plane: 'zelene', owned: ['zelene'], zelene: green(1, 0, 0) }, 'sedadlá za 200');
  await buy('range', { coins: 3700, fuel: 1100, plane: 'zelene', owned: ['zelene'], zelene: green(1, 1, 0) }, 'dolet za 100 aj s plnou nádržou');
  await buy('engine', { coins: 3400, fuel: 1100, plane: 'zelene', owned: ['zelene'], zelene: green(1, 1, 1) }, 'motor za 300');

  at = await toHangar();
  await game.tap(at.modre.x, at.modre.y);
  await game.tap(at.modre.x, at.modre.y);
  await game.pause(2000);
  let s = owned(await readSave(game));
  ctx.check(same(s, { coins: 1900, fuel: 1500, plane: 'modre', owned: ['zelene', 'modre'], zelene: green(1, 1, 1) }),
    `modré lietadlo za 1500: mince ${s.coins}, aktívne ${s.plane}, palivo ${s.fuel}`);
  await tap((await hangarSpots(game)).zelene, 1200);
  s = owned(await readSave(game));
  ctx.check(s.plane === 'zelene' && s.fuel === 1100 && s.coins === 1900, `prepnutie na zelené zadarmo: aktívne ${s.plane}, palivo orezané na ${s.fuel}`);
  before = await readSave(game);
  await tap((await hangarSpots(game)).cervene, 1200);
  ctx.check(same(await readSave(game), before), 'na červené lietadlo (3500) nie sú mince: nič sa nezmení');

  await game.goto(hangarStart);   // obnovenie stránky: kúpené musí ostať
  await toHangar();
  const after = await readSave(game);
  ctx.check(same(after, before), 'po obnovení stránky je save rovnaký');
  const prices = await hangarPrices(game);
  ctx.check(same(prices, { capacity: 500, range: 200, engine: 600, zelene: null, modre: null, cervene: 3500 }) && await coinText(game) === 1900,
    `hangár po obnovení ukazuje ďalšie ceny ${JSON.stringify(prices)}`);
  await drive(game, ctx, { to: 'Map' });
}

export async function stareSave(game, ctx) {
  for (const [i, v] of OLD_SAVES.entries()) {
    if (i) await game.goto({}, v.stary);
    await waitScene(game, 'Map');
    const s = await readSave(game), w = v.chcem;
    const got = { coins: s.coins, location: s.location, zelene: s.planes.zelene, fuel: s.fuel };
    const bak = await game.run(() => localStorage.getItem('lietadla.save.bak'));
    ctx.check(same(got, w) && s.saveVersion === 5 && s.activePlane === 'zelene' && same(s.owned, ['zelene']) && bak === null,
      `${v.name}: mince ${s.coins}, mesto ${s.location}, dolet ${s.planes.zelene.range}, palivo ${s.fuel}, verzia ${s.saveVersion}${bak === null ? '' : ', odložený ako poškodený'}`);
    ctx.check(s.bestStars['bts-lon'] === 5 && await coinText(game) === w.coins, `${v.name}: rekord ostal a počítadlo ukazuje ${w.coins}`);
    ctx.to = await game.run((R) => R.scene().zones.find((z) => z.state === 'open' && z.d.id !== R.mods.save.get().location).d.id);
    await drive(game, ctx, { to: 'Airport' });
    ctx.check(ctx.entries.Airport.data.from === w.location, `${v.name}: dá sa odletieť z ${w.location} do ${ctx.to}`);
  }
}

export const puzzleStart = { scene: 'Apron', level: 'p1', next: 'Map' };

// Každá hádanka z puzzles.json sa dá dohrať ťukaním na vozidlá s voľnou cestou.
export async function hadanky(game, ctx) {
  await waitScene(game, 'Apron');
  const levels = await game.run(async (R) => { await R.load(); return R.mods.data.get('puzzles').map((p) => ({ id: p.id, pieces: p.pieces.length })); });
  ctx.check(levels.length > 0, `hádaniek v dátach: ${levels.length}`);
  for (const [i, level] of levels.entries()) {
    if (i) await game.goto({ ...puzzleStart, level: level.id });
    await waitScene(game, 'Apron');
    const count = await until(game, (R) => R.scene().board && R.scene().board.pieces.length, null, `hádanka ${level.id}`);
    for (let k = 0; k < 40 && await game.run((R) => !!R.scene() && R.scene().sys.settings.key === 'Apron' && !R.scene().done); k++) await PLAYERS.Apron(game);
    const left = await game.run((R) => (R.scene() && R.scene().sys.settings.key === 'Apron' ? R.scene().board.pieces.length : 0));
    await waitScene(game, 'Map', 20000);
    ctx.check(count === level.pieces && left === 0, `${level.id}: ${count} vozidiel, ostalo ${left}, návrat na mapu`);
  }
}
