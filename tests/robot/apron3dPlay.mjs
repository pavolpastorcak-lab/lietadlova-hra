// Hranie uvoľňovania v 3D (C1): prechod z nástupu, otáčanie prstom aj tlačidlom, zablokované vozidlo, dlaň, pomoc,
// domov a návrat, záloha, strata grafiky, pokazené dáta, pamäť grafiky. Vzhľad a snímky: apron3d.mjs.
import { drive, waitScene } from './drive.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { atPort, goHome, lostGoingHome, pendingStore, tapIcon } from './pending.mjs';
import { bigSave } from './hall.mjs';
import { save5 } from './saves.mjs';
import { boardingState } from './play.mjs';
import { FLIGHT_PLAYERS } from './playFlight.mjs';
import { apronState, enter, inApron, shot, solved } from './apron3d.mjs';

const roads = (game) => game.run(() => JSON.parse(localStorage.getItem('lietadla.stats')).roads);
const layout = (st) => st.vehicles.map((v) => `${v.i}:${v.kind}:${v.dir}`).join();
const free = (st) => st.vehicles.filter((v) => v.free && v.share > 0.3).sort((a, b) => b.share - a.share)[0];
const blocked = (st) => st.vehicles.filter((v) => !v.free && v.share > 0.3).sort((a, b) => b.share - a.share)[0];
const turnButton = (game) => game.tapElement('#hall > .a3turn');

const warm = (game) => game.run(async () => (await import(new URL('./src/systems/clear.js', location.href).href)).warm());
// Čo na 3D letisku stojí a koľko geometrií drží grafika. Cudzie lietadlo patrí zobrazenému letisku (K3), neráta sa.
const leftovers = (game) => game.run(async (R) => {
  const { world } = (await import(new URL('./src/systems/port3d.js', location.href).href)).get();
  const own = R.scene().foreign ? 1 : 0;
  return { parts: world.scene.children.length - own, geos: world.renderer.info.memory.geometries };
});

/** Dohrá hádanku do vzletu. */
async function solve(game) {
  for (let i = 0; i < 200; i++) {
    const s = await game.snap();
    if (s.scene !== 'Apron3d') break;
    await FLIGHT_PLAYERS.Apron3d(game);
  }
  await waitScene(game, 'Takeoff');
  return game.run((R) => R.scene().sys.settings.data);
}

/** Od nástupu (schody, brána) po hádanku: tie isté scény ako dieťa, bez opony. */
async function fromBoarding(game) {
  await atPort(game);
  await tapIcon(game);
  await waitScene(game, 'Boarding');
  let st;
  for (let i = 0; i < 2000; i++) {
    const s = await game.snap();
    if (s.scene !== 'Boarding') break;
    st = await boardingState(game);
    if (st.phase === 'stairs') await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
    else if (st.phase === 'gate') await game.tap(st.gate.x, st.gate.y);
    else if (st.phase === 'leave') await shot(game, 'prechod-pred');
    await game.pause(150);
  }
  await waitScene(game, 'Apron3d');
}

export async function cesta3dHra(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Port');
  const clean = await leftovers(game);
  await fromBoarding(game);
  await shot(game, 'prechod-hned');
  check(await warm(game), 'hádanka bola nájdená už počas nástupu');
  check(await game.run(() => getComputedStyle(document.querySelector('#portCurtain')).display === 'none'), 'z nástupu do hádanky bez opony');
  await game.pause(500);
  await shot(game, 'prechod-pol');
  let st = await inApron(game);
  await game.pause(400);
  const c = await cost(game);
  check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `po nástupe so schodmi a bránou: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
  st = await inApron(game);
  await shot(game, 'po-nastupe');   // po dolete kamery: takto hádanku uvidí dieťa
  const count = st.vehicles.length, yaw = st.yaw;
  check(st.tier === 0 && count === 6, `prvá hádanka: stupeň ${st.tier}, ${count} vozidiel`);

  // Ťah začatý na vozidle otočí pohľad a vozidlo nepošle preč.
  const on = free(st);
  await game.drag(on.x, on.y, on.x - 300, on.y + 20);
  await game.pause(900);
  st = await inApron(game);
  check(Math.abs(st.yaw - yaw) > 0.5 && st.vehicles.length === count && st.mistakes === 0, `ťah otočil pohľad o ${(st.yaw - yaw).toFixed(2)} rad a nič neodišlo`);
  const still = st.yaw;
  await game.pause(700);
  check(Math.abs((await apronState(game)).yaw - still) < 0.01, 'pohľad ostane, kde ho pustil');
  await turnButton(game);
  await game.pause(900);
  st = await inApron(game);
  check(Math.abs(st.yaw - still - Math.PI / 4) < 0.01, `tlačidlo otočilo o ${(((st.yaw - still) * 180) / Math.PI).toFixed(0)}°`);

  // Dlaň leží prvá, druhý prst ťukne na voľné vozidlo: nič. Dlhé podržanie tiež nie je ťuk.
  const target = free(st);
  await game.down(200, 700);
  await game.palm(target.x, target.y);
  await game.palmUp();
  await game.up();
  await game.down(target.x, target.y);
  await game.pause(900);
  await game.up();
  await game.pause(300);
  check((await apronState(game)).vehicles.length === count, 'dlaň, druhý prst ani podržanie vozidlo nepošlú');

  const wall = blocked(st);
  await game.tap(wall.x, wall.y);
  await game.pause(700);
  st = await inApron(game);
  check(st.mistakes === 1 && st.vehicles.length === count, 'zablokované vozidlo ostalo');
  const go = free(st);
  await game.tap(go.x, go.y);
  await game.pause(100);
  check((await apronState(game)).vehicles.length === count - 1, 'po otočení ťuk pošle vozidlo preč');

  const data = await solve(game);
  check(data.smiles === 2 && data.passengers === 4, `vzlet po chybe: úsmevy ${data.smiles} (bez pridaného), cestujúci ${data.passengers}`);
  check(await roads(game) === 1, 'vyriešená hádanka sa zapísala');
  check((await leftovers(game)).parts === clean.parts, 'po vzlete neostali na letisku schody ani brána');

  // Dva okruhy nástup → hádanka → domov: na letisku ani v pamäti grafiky nič nepribúda.
  const rounds = [];
  for (let k = 0; k < 2; k++) {
    await game.run((R, s) => Object.entries(s).forEach(([key, v]) => localStorage.setItem(key, JSON.stringify(v))), pendingStore({ seed: 1234 }));
    await game.goto({}, save5());
    await fromBoarding(game);
    await inApron(game);
    await goHome(game);
    rounds.push(await leftovers(game));
    await tapIcon(game);
    await waitScene(game, 'Apron3d');
    await inApron(game);
    await goHome(game);
    rounds.push(await leftovers(game));
  }
  const [first, , third] = rounds;
  check(rounds.every((r) => r.parts === clean.parts), `po odchode domov je na letisku toľko dielov ako predtým (${rounds.map((r) => r.parts).join()} vs ${clean.parts})`);
  check(third.geos <= first.geos, `druhý okruh nepridal geometrie (${first.geos} → ${third.geos})`);

  // Najhorší prípad: zasnežená Bratislava, Albatros, 22 vozidiel a kulisy nástupu.
  const store = { ...pendingStore({ plane: 'cervene', capacity: 14, seed: 77 }), ...solved(35) };
  await game.run((R, s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), store);
  await game.goto({ season: 'xmas', kvalita: '1' }, bigSave);
  await fromBoarding(game);
  check(await warm(game), 'najťažší stupeň bol nájdený už počas nástupu');
  st = await inApron(game);
  await game.pause(500);
  await shot(game, 'po-nastupe-sneh');
  const worst = await cost(game);
  check(st.vehicles.length === 22 && worst.calls <= LIMIT.calls && worst.triangles <= LIMIT.tris,
    `sneh, Albatros, 22 vozidiel po nástupe: ${worst.calls} vykreslení, ${worst.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
}

export async function cesta3dPomoc(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Port');
  let st = await enter(game, { roads: 0 });
  const wall = blocked(st);
  for (let k = 0; k < 3; k++) {
    check(!(await apronState(game)).lamp, `po ${k} chybách lampa nie je`);
    await game.tap(wall.x, wall.y);
    await game.pause(700);
  }
  check((await apronState(game)).lamp, 'po 3 chybách je lampa');
  await game.tapElement('#hall > .a3lamp');
  await game.pause(900);
  st = await inApron(game);
  const ring = st.vehicles.find((v) => v.i === st.circled);
  check(ring && ring.free && ring.share > 0.3, 'lampa zakrúžkovala viditeľné voľné vozidlo');
  await game.tap(ring.x, ring.y);
  await game.pause(200);
  st = await apronState(game);
  check(!st.lamp && st.circled === null, 'po správnom ťuku lampa zmizne');

  // Najťažší stupeň: po čase sa pomoc ponúkne sama a hádanka sa dá dohrať.
  st = await enter(game, { roads: 35, seed: 77 });
  check(st.tier === 7 && st.vehicles.length === 22, `najťažší stupeň: ${st.vehicles.length} vozidiel`);
  await game.run((R) => R.scene().help.skip(30));
  await game.pause(300);
  check((await apronState(game)).lamp, 'po 25 s bez správneho ťuku je lampa');
  const data = await solve(game);
  check(data.smiles === 3, `bez chyby +1 úsmev (${data.smiles})`);
  check(await roads(game) === 36, 'počítadlo vyriešených 36');
}

export async function cesta3dNavrat(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Port');
  let st = await enter(game, { roads: 12 });
  const first = layout(st);
  const go = free(st);
  await game.tap(go.x, go.y);
  await game.pause(1500);
  await goHome(game);
  check(await roads(game) === 12, 'odchod domov hádanku nezaráta');
  await tapIcon(game);
  await waitScene(game, 'Apron3d');
  st = await inApron(game);
  check(layout(st) === first, 'po návrate tá istá hádanka od začiatku');

  const backup = await game.run(async () => (await import(new URL('./src/systems/backup.js', location.href).href)).create().text);
  check(JSON.parse(JSON.parse(backup).extra['lietadla.stats']).roads === 12, 'počítadlo je v zálohe');

  // Pamäť grafiky: desať odchodov a návratov nepridá geometrie.
  const geos = () => game.run((R) => R.scene().world.renderer.info.memory.geometries);
  let before = 0;
  for (let k = 0; k < 11; k++) {
    await goHome(game);
    await tapIcon(game);
    await waitScene(game, 'Apron3d');
    await inApron(game);
    await game.pause(200);
    if (k === 0) before = await geos();
  }
  const after = await geos();
  check(after <= before, `po 10 hádankách geometrií ${before} → ${after}`);

  // Strata grafiky: stará 2D hádanka toho istého letu.
  await game.run((R) => { R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
  await waitScene(game, 'Apron');
  check((await game.run((R) => R.scene().sys.settings.data)).args.smiles === 2, 'strata grafiky: 2D hádanka s tými istými úsmevmi');
  await enter(game, { roads: 12 });
  await lostGoingHome(game, ctx, 'hádanka');
}

export const brokenApron = { rewrite: (name, body) => (name === '/data/port/apron.json' ? Buffer.from('{"tiers":[]}') : body) };

export async function cesta3dPokazena(game, ctx) {
  await atPort(game);
  await tapIcon(game);
  await waitScene(game, 'Apron');
  const logged = game.problems.filter((p) => p.includes('[cesta]'));
  ctx.check(logged.length === 1, `pokazené dáta: stará 2D hádanka, chyba v konzole (${logged.length}×)`);
  logged.forEach((p) => game.problems.splice(game.problems.indexOf(p), 1));
  await drive(game, ctx, { to: 'Takeoff' });
}
