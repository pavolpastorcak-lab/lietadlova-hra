// Váženie kufrov (M2) v hale: priveľa a vrátiť, tlačidlo domov uprostred, nápoveda pri nečinnosti, rovnováha a
// pokračovanie pásom; okrajové okná a pokazené dáta. Semienko je pevné (odložené odbavenie pri páse), takže úloha je
// vždy tá istá: 5 vecí, závažie 6, kufor 10. Snímky (ROBOT_SHOTS=1) idú do out/m2-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stepUntil, timed } from './drive.mjs';
import { cost, inHall } from './hall.mjs';
import { atPort, goHome, record, tapIcon, pendingStore } from './pending.mjs';
import { PLAYERS, hallState } from './play.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
export const SEED = 10;
export const weighStore = (extra) => pendingStore({ done: ['checkin'], seed: SEED, smiles: 3, ...extra });
export const fullStore = () => weighStore({ plane: 'cervene', capacity: 14 });
export const brokenWeigh = { rewrite: (name, body) => (name === '/data/hall/weigh.json' ? Buffer.from('{"skip":3}') : body) };

async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `m2-${name}.png`), await game.screenshot());
}

/** Počká na fázu váženia ('play' = prijíma ťuky). */
async function scale(game, phase = 'play') {
  for (let i = 0; i < 300; i++) {
    const st = await hallState(game);
    if (st.weigh?.phase === phase) return st;
    await game.pause(100);
  }
  throw new Error(`váženie neprišlo do fázy ${phase} (${JSON.stringify((await hallState(game)).weigh)})`);
}

const inPhase = (R, phase) => { const s = R.scene(); return !!(s && s.sys.settings.key === 'Hall' && s.live && s.robotState().weigh?.phase === phase); };
const outs = (st) => st.weigh.items.map((o) => (o.out ? 1 : 0)).join('');
const heard = async (game, key) => (await game.run((R) => R.played)).filter((k) => k === key).length;
const tapItem = async (game, i) => {
  const o = (await scale(game)).weigh.items[i];
  await game.tap(o.x, o.y);
  await game.pause(700);
};

export async function vaha(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.listen());
  // Nafúknutie (900 ms) a presun kamery (1400 ms) sú krátke: hodiny hry stoja a posúvajú sa po krokoch, aby ich záťaž neprepásla.
  let row, way;
  await timed(game, async (wait) => {
    await tapIcon(game);
    await stepUntil(game, wait, inPhase, 'puff', 'váženie: kufor sa nafukuje', 120000);   // limit v hernom čase, hala sa medzitým načíta
    await wait(600);
    await shot(game, 'nafuknuty');
    row = await cost(game);
    await stepUntil(game, wait, inPhase, 'pan', 'váženie: kamera ide k váhe');
    await wait(700);
    way = await cost(game);
  });
  let st;
  check([row, way].every((c) => c.calls <= 20 && c.triangles <= 56000), `v rade ${row.calls}/${row.triangles}, pri presune ${way.calls}/${way.triangles}`);

  st = await scale(game);
  await game.pause(800);
  st = await scale(game);
  await shot(game, 'tazky-14');
  const ids = st.weigh.items.map((o) => o.id).join();
  check(st.people.length === 14 && st.weigh.items.length === 5 && st.weigh.sum > st.weigh.target && outs(st) === '00000',
    `14 cestujúcich, ťažký kufor: ${ids}, ${st.weigh.sum} proti ${st.weigh.target}`);
  check(st.weigh.items.every((o) => o.w >= 110 && o.h >= 110), 'plochy vecí aspoň 110 px');
  check(await heard(game, 'weigh_heavy') === 1 && await heard(game, 'st_bags') === 0, 'znie pokyn váženia, pokyn k pásu ešte nie');
  const c = await cost(game);
  check(c.calls <= 20 && c.triangles <= 56000, `váha: ${c.calls} vykreslení, ${c.triangles} trojuholníkov`);

  // dlaň, druhý prst a ťuk mimo
  const [a, b] = st.weigh.items;
  await game.tap(1250, 120);
  await game.down(640, 780);
  await game.palm(a.x, a.y);
  await game.palmUp();
  await game.up();
  check(outs(await scale(game)) === '00000', 'ťuk mimo a prst po dlani nič nevyberú');
  await game.down(a.x, a.y);
  await game.palm(b.x, b.y);
  await game.palmUp();
  await game.up();
  await game.pause(700);
  check(outs(await scale(game)) === '10000', 'druhý prst sa neráta');
  await tapItem(game, 0);
  check(outs(await scale(game)) === '00000', 'ťuk na vec v košíku ju vráti');

  // okrajové okná: kreslenie sedí s dotykom
  for (const [w, h] of [[1600, 720], [1024, 900]]) {
    await game.viewport(w, h);
    await game.pause(500);
    await tapItem(game, 1);
    check(outs(await scale(game)) === '01000', `okno ${w}×${h}: ťuk vyberie vec`);
    await shot(game, `okno-${w}x${h}`);
    await tapItem(game, 1);
  }
  await game.viewport(1280, 800);
  await game.pause(500);

  // priveľa: kufor stúpne, hlas raz, posledná vec ostáva
  const d0 = (await scale(game)).weigh.tilt;
  await tapItem(game, 2);
  const d1 = (await scale(game)).weigh.tilt;
  await tapItem(game, 0);
  st = await scale(game);
  check(d0 > d1 && d1 !== 0 && st.weigh.tilt < 0, `rameno sa hýbe pri každom ťuku: ${d0.toFixed(0)}, ${d1.toFixed(0)}, ${st.weigh.tilt.toFixed(0)} px`);
  check(st.weigh.sum < st.weigh.target && await heard(game, 'weigh_light') === 1, `priveľa vybraté (${st.weigh.sum} proti ${st.weigh.target}), zaznel weigh_light`);
  await shot(game, 'prilis');
  for (const i of [1, 3, 4]) await tapItem(game, i);
  st = await scale(game);
  check(outs(st).split('').filter((x) => x === '0').length === 1, `aspoň jedna vec ostáva v kufri (${outs(st)})`);
  for (const i of [1, 3]) await tapItem(game, i);
  await tapItem(game, 0);
  await tapItem(game, 0);
  check(await heard(game, 'weigh_light') === 1, 'weigh_light najviac raz za úlohu');

  // domov uprostred váženia: nič sa neuložilo, potom to isté zadanie od začiatku
  await goHome(game);
  const rec = await record(game);
  check(rec.done.join() === 'checkin' && rec.smiles === 3 && rec.seed === SEED, `domov pri váhe: hotové ${rec.done.join()}, úsmevy ${rec.smiles}`);
  await tapIcon(game);
  st = await scale(game);
  check(st.weigh.items.map((o) => o.id).join() === ids && outs(st) === '00000', 'po návrate to isté váženie od začiatku');
  check((await cost(game)).geometries === c.geometries, 'po návrate pamäť grafiky nenarástla');

  // nápoveda pri nečinnosti dovedie k rovnováhe
  let hinted = 0;
  for (let i = 0; i < 6; i++) {
    await game.pause(7000);
    st = await hallState(game);
    if (st.weigh?.phase !== 'play') break;
    check(st.weigh.hint >= 0, `nápoveda pulzuje na veci ${st.weigh.hint}`);
    if (!hinted++) await shot(game, 'napoveda');
    const o = st.weigh.items[st.weigh.hint];
    await game.tap(o.x, o.y);
    await game.pause(150);
    if ((await hallState(game)).weigh?.phase !== 'play') break;
  }
  st = await scale(game, 'win');
  await game.pause(700);
  st = await hallState(game);
  await shot(game, 'rovnovaha');
  check(hinted > 0 && st.weigh.sum === st.weigh.target, `rovnováha po ${hinted} nápovedách`);
  for (let i = 0; i < 300 && (await hallState(game)).weigh; i++) await game.pause(100);
  st = await inHall(game, 'bags');
  const played = await game.run((R) => R.played);
  check(!st.weigh && st.smiles === 3 && st.bags.every((x) => !x.done) && played.lastIndexOf('st_bags') > played.lastIndexOf('weigh_ok'),
    `po vážení pás: kufre všetky, úsmevy ${st.smiles}, pokyn až po weigh_ok`);
  await shot(game, 'pas');
  for (let i = 0; i < 40 && (await inHall(game)).station === 'bags'; i++) await PLAYERS.Hall(game);
  st = await inHall(game, 'security');
  check(st.smiles === 17, `14 kufrov na páse, úsmevy ${st.smiles}`);
  await goHome(game);
}

// Pokazený weigh.json: hala beží ďalej, kufre idú rovno na pás.
export async function vahaPokazena(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await tapIcon(game);
  let st = await inHall(game, 'bags');
  check(!st.weigh, 'pokazený weigh.json: pri páse sa neváži');
  await game.drag(st.bags[0].x, st.bags[0].y, st.belt.x, st.belt.y);
  await game.pause(1400);
  st = await inHall(game);
  check(st.smiles === 4, `kufor na páse, úsmevy ${st.smiles}`);
  const logged = game.problems.filter((p) => p.includes('[váha]'));
  check(logged.length === 1, `chyba váženia v konzole (${logged.length}×)`);
  logged.forEach((p) => game.problems.splice(game.problems.indexOf(p), 1));
  await goHome(game);
}
