// Scenáre bez letu: palivo na mape, hangár, staré save a všetky hádanky.
// Očakávané čísla sú napísané natvrdo, aby hra nekontrolovala samu seba.
import { drive, hangarUp, readSave, until, waitScene } from './drive.mjs';
import { PLAYERS, mapPin, coinText } from './play.mjs';
import { OLD_SAVES, save5 } from './saves.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Dolet 2000 km, v nádrži 100 km: Londýn (cez 1200 km) chce natankovať.
export const tankSave = (coins) => save5({ planes: { zelene: { capacity: 0, range: 4, engine: 0 } }, coins, fuel: 100 });

export async function palivo(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  const pin = async () => ({ ...(await mapPin(game, 'lon')), scene: (await game.snap()).scene });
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
  ctx.check(['Globe', 'Map'].includes((await pin()).scene), 'ťuk na špendlík s kvapkou nikam neodletí');
  // Aj do najbližšieho mesta (Berlín, 530 km) treba palivo; bez mincí ho nádrž doplní zadarmo, ďalej nie.
  const berlin = async () => (await mapPin(game, 'ber'));
  const dry = await berlin();
  ctx.check(dry.state === 'needFuel' && dry.drop && dry.level > 0, `bez paliva chce palivo aj najbližšie mesto, vlajka s kvapkou ostáva (${dry.state}, úroveň ${dry.level})`);
  await game.run(async (R) => { await R.listen(); R.played.length = 0; });
  await tapTank();
  await state('ťuk na nádrž bez mincí doplní len po najbližšie mesto', 0, 530, false);
  const full = await berlin();
  ctx.check(full.state === 'open' && !full.drop, `Berlín je po doplnení voľný (${full.state})`);
  ctx.check(await game.run((R) => R.played.includes('sfx_fuel')), 'doplnenie zadarmo je počuť (sfx_fuel)');
  await tapTank();
  await state('druhý ťuk bez mincí už nič nepridá', 0, 530, false);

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

const state = (game) => game.run((R) => R.scene().robotState());

// Polohy panelov a lietadiel v hangári (z hry); v 3D aj tlačidlo kúpy, odchod a domov.
export const hangarSpots = async (game) => (await hangarUp(game) === '3d'
  ? state(game).then((s) => ({ ...s.panels, ...s.cards, buy: s.buy, gate: s.gate, home: s.home }))
  : spots2d(game));
const spots2d = (game) => game.run((R) => {
  const panels = R.mods.data.get('sprites').hangarPanels;
  const picker = R.scene().children.list.filter((o) => o.type === 'Container' && o.y === 120);
  const planes = R.mods.data.get('planes');
  const out = { capacity: panels.capacity, range: panels.range, engine: panels.engine };
  planes.forEach((p, i) => { out[p.id] = picker[i] ? { x: picker[i].x, y: picker[i].y } : null; });
  return out;
});

// Ceny, ktoré hangár práve ukazuje: panely upgradov a nevlastnené lietadlá.
const hangarPrices = async (game) => (await hangarUp(game) === '3d'
  ? state(game).then((s) => Object.fromEntries(Object.entries({ ...s.panels, ...s.cards }).map(([k, v]) => [k, v?.price ?? null])))
  : prices2d(game));
const prices2d = (game) => game.run((R) => {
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
  const tapSpot = async (key, wait = 900) => { const p = (await hangarSpots(game))[key]; if (p) await tap(p, wait); };   // čo nie je vidno, to sa neťuká
  const inHangar = async () => ['Hangar', 'Hangar3d'].includes((await game.snap()).scene);

  let at = await toHangar();
  let before = await readSave(game);
  const in3d = await hangarUp(game) === '3d';
  for (const key of ['capacity', 'range', 'engine', 'modre', 'buy', 'cervene', 'buy', 'zelene']) await tapSpot(key, 600);
  ctx.check(same(await readSave(game), before) && await inHangar(), 'bez mincí sa nič nekúpi a ostáva sa v hangári');
  await drive(game, ctx, { to: 'Map' });

  await game.goto(hangarStart, { ...hangarSave, coins: 4000 });
  if (in3d) {
    await toHangar();
    before = await readSave(game);
    // Ťah prstom po ploche otočí lietadlo (6,5 tisíciny radiánu na bod) a nič nekúpi.
    const yaw = (await state(game)).yaw;
    await game.down(500, 420);
    for (let x = 525; x <= 700; x += 25) { await game.move(x, 420); await game.pause(60); }
    const turned = (await state(game)).yaw - yaw;
    await game.up();
    const dragged = await state(game);
    ctx.check(turned > 0.8 && turned < 1.6 && !dragged.look && !dragged.busy && same(await readSave(game), before), `ťah prstom o 200 bodov otočil lietadlo o ${turned.toFixed(2)} rad a nič nezmenil`);
    await tapSpot('modre');
    const seen = await state(game);
    await tapSpot('home');
    await waitScene(game, 'Port');
    ctx.check(seen.look === 'modre' && seen.shown === 'modre' && seen.buy?.price === 1500 && !seen.panels.capacity && same(await readSave(game), before),
      `prezretie nekúpeného lietadla a odchod nič nezmenia: ukazuje ${seen.shown}, cena ${seen.buy?.price}`);
    await game.goto(hangarStart);
  }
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

  await toHangar();
  if (in3d) await tapSpot('modre');   // v 3D karta lietadlo len ukáže, kúpi ho až tlačidlo s cenou
  at = (await hangarSpots(game))[in3d ? 'buy' : 'modre'];
  await game.tap(at.x, at.y);
  await game.tap(at.x, at.y);
  await game.pause(2000);
  let s = owned(await readSave(game));
  ctx.check(same(s, { coins: 1900, fuel: 1500, plane: 'modre', owned: ['zelene', 'modre'], zelene: green(1, 1, 1) }),
    `modré lietadlo za 1500: mince ${s.coins}, aktívne ${s.plane}, palivo ${s.fuel}`);
  await tap((await hangarSpots(game)).zelene, 1200);
  s = owned(await readSave(game));
  ctx.check(s.plane === 'zelene' && s.fuel === 1100 && s.coins === 1900, `prepnutie na zelené zadarmo: aktívne ${s.plane}, palivo orezané na ${s.fuel}`);
  before = await readSave(game);
  await tapSpot('cervene', 1200);
  await tapSpot('buy');
  ctx.check(same(await readSave(game), before), 'na červené lietadlo (3500) nie sú mince: nič sa nezmení');

  await game.goto(hangarStart);   // obnovenie stránky: kúpené musí ostať
  await toHangar();
  const after = await readSave(game);
  ctx.check(same(after, before), 'po obnovení stránky je save rovnaký');
  const prices = await hangarPrices(game);
  ctx.check(same(prices, { capacity: 500, range: 200, engine: 600, zelene: null, modre: null, cervene: 3500, hydro: 5000 }) && await coinText(game) === 1900,
    `hangár po obnovení ukazuje ďalšie ceny ${JSON.stringify(prices)}`);

  // Štvrté lietadlo (W1): hydroplán za 5000, ostatné ostanú ako boli.
  await game.run((R) => { R.mods.save.get().coins = 5200; R.mods.save.save(); R.scene().scene.restart(); });
  await game.pause(900);
  if (in3d) await tapSpot('hydro');
  at = (await hangarSpots(game))[in3d ? 'buy' : 'hydro'];
  await game.tap(at.x, at.y);
  await game.tap(at.x, at.y);
  await game.pause(2000);
  s = owned(await readSave(game));
  ctx.check(same(s, { coins: 200, fuel: 2600, plane: 'hydro', owned: ['zelene', 'modre', 'hydro'], zelene: green(1, 1, 1) }),
    `hydroplán za 5000: mince ${s.coins}, aktívne ${s.plane}, palivo ${s.fuel}, vlastnené ${s.owned.join(', ')}`);
  await drive(game, ctx, { to: 'Map' });
  if (in3d) await entries(game, ctx);
}

// Desať vstupov bez obnovenia stránky: pamäť nerastie, scéna ostáva v rozpočte a save sa nemení.
async function entries(game, ctx) {
  const before = await readSave(game), seen = [], nodes = [], widths = [], back = [];
  const seat = () => game.run(() => parseFloat(document.querySelector('#hangar .seats .icon')?.style.width));
  for (let i = 0; i < 10; i++) {
    await game.run((R) => { R.scene().scene.start('Hangar'); });
    await waitScene(game, 'Hangar');
    const id = ['zelene', 'modre', 'cervene'][i % 3];
    widths.push(await seat());   // hneď po vstupe: sedadlá aktívneho lietadla
    const card = (await state(game)).cards[id];
    await game.tap(card.x, card.y);
    await game.pause(900);
    seen.push((await state(game)).drawn);
    nodes.push(await game.run(() => document.querySelectorAll('#hangar canvas').length));
    if (id === 'cervene') {   // nekúpené: panely zmizli a po ťuku na vlastné sa kreslia znova
      const own = (await state(game)).cards.zelene;
      await game.tap(own.x, own.y);
      await game.pause(900);
      back.push(await seat() === widths[i]);
    }
    const home = (await state(game)).home;
    await game.tap(home.x, home.y);
    await waitScene(game, 'Port');
    if (id !== 'cervene') await game.run((R) => { R.mods.economy.setActivePlane('zelene'); });
  }
  const top = (k) => Math.max(...seen.map((d) => d[k])), a = seen[2], b = seen[9];
  ctx.check(!!ctx.entries.Hangar3d && top('calls') <= 20 && top('triangles') <= 56000,
    `3D hangár: najviac ${top('calls')} vykreslení a ${top('triangles')} trojuholníkov`);
  ctx.check(b.geometries <= a.geometries && b.textures <= a.textures, `pamäť po 10 vstupoch: geometrie ${a.geometries} → ${b.geometries}, textúry ${a.textures} → ${b.textures}`);
  ctx.check(nodes[9] <= nodes[3] && nodes[9] < 60, `plátna vrstvy hangára sa nehromadia: ${nodes[3]} → ${nodes[9]}`);   // rovnaké lietadlo v 4. a 10. vstupe
  ctx.check(widths[1] >= 40 && widths.slice(1).every((w) => w === widths[1]) && back.length === 3 && back.every(Boolean),
    `sedadlá v paneli sú rovnako veľké pri každom vstupe (${[...new Set(widths.slice(1))]} px) aj po návrate z prezerania`);
  ctx.check(same((await readSave(game)).coins, before.coins), 'prezeranie nestojí mince');
}

export async function stareSave(game, ctx) {
  for (const [i, v] of OLD_SAVES.entries()) {
    if (i) await game.goto({}, v.stary);
    await waitScene(game, 'Map');
    const s = await readSave(game), w = v.chcem;
    const got = { coins: s.coins, location: s.location, zelene: s.planes.zelene, fuel: s.fuel };
    const bak = await game.run(() => localStorage.getItem('lietadla.save.bak'));
    ctx.check(same(got, w) && s.saveVersion === 12 && s.terminal === 0 && same(s.build, { open: {}, got: {}, spots: {} }) && same(s.album, { visits: {}, kept: {} }) && same(s.pilot, { level: 0, step: 0 }) && same(s.decor, {}) && s.activePlane === 'zelene' && same(s.owned, ['zelene']) && bak === null,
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
