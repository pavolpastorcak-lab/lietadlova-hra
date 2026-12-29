// Nástup vonku (D5): schody a brána prstom, omyly, domov a návrat, strata grafiky, starý záznam, iné mesto, pamäť.
// Lety začínajú rozrobeným odbavením po kontrole (store, pendingStore z pending.mjs). Snímky (ROBOT_SHOTS=1) idú do out/nastup-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { inApron } from './apron3d.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, stepUntil, timed, waitScene } from './drive.mjs';
import { boardingState } from './play.mjs';
import { HALL_DONE, KEY, atPort, goHome, lostGoingHome, record, tapIcon } from './pending.mjs';
import { cost, inHall } from './hall.mjs';
import { LIMIT } from './places.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');

async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `nastup-${name}.png`), await game.screenshot());
}

/** Počká, kým nástup prijíma dotyk v danej fáze. */
async function inBoarding(game, phase) {
  let st;
  for (let i = 0; i < 1200; i++) {
    st = await boardingState(game);
    if (st.phase === phase) return st;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`nástup nie je vo fáze ${phase} (je ${st.phase}, scéna ${(await game.snap()).scene})`);
}

const spot = (z) => `${Math.round(z.x)},${Math.round(z.y)}`;
const budget = (check, c, what) => check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);

async function dock(game) {
  const st = await inBoarding(game, 'stairs');
  await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
  return inBoarding(game, 'gate');
}

async function open(game, gate) {
  await game.tap(gate.x, gate.y);
  return inBoarding(game, 'walk');
}

// Celý nástup s omylmi: dlaň, schody vedľa, ťuk mimo brány, domov na schodoch, na bráne aj počas chôdze.
export async function nastupLet(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await tapIcon(game);
  let st = await inBoarding(game, 'stairs');
  const first = st, start = spot(st.stairs);
  check(st.passengers === 4 && st.smiles === 2, `nástup: ${st.passengers} cestujúci, úsmevy ${st.smiles}`);
  check(await game.run(() => [...document.querySelectorAll('#port > .coins, #port > button, #port > .trip')].every((n) => getComputedStyle(n).display === 'none')), 'počas nástupu je len tlačidlo domov');
  await game.pause(600);
  budget(check, await cost(game), 'schody');
  await shot(game, 'schody');

  await game.down(640, 780);                       // dlaň leží prvá
  await game.palm(st.stairs.x, st.stairs.y);
  await game.palm(st.target.x, st.target.y);
  await game.palmUp();
  await game.up();
  await game.drag(st.stairs.x, st.stairs.y, 640, 760);   // pustené ďaleko od dverí
  await game.pause(700);
  st = await inBoarding(game, 'stairs');
  check(spot(st.stairs) === start, `dlaň ani pustenie vedľa schody nepristaví (${spot(st.stairs)})`);
  await game.down(st.stairs.x, st.stairs.y);
  await game.move((st.stairs.x + st.target.x) / 2, (st.stairs.y + st.target.y) / 2);
  await shot(game, 'tahanie');
  await game.up();
  await game.pause(700);
  check((await inBoarding(game, 'stairs')).phase === 'stairs', 'z polovice cesty sa schody vrátia');

  await goHome(game);
  let rec = await record(game);
  check(rec.done.join() === HALL_DONE.join() && rec.seed !== undefined, `domov na schodoch: ${rec.done.length} hotové stanice, semienko ${rec.seed}`);
  await tapIcon(game);
  st = await inBoarding(game, 'stairs');
  check(st.signature === first.signature, 'po návrate tí istí cestujúci');

  st = await dock(game);
  rec = await record(game);
  check(rec.done.join() === [...HALL_DONE, 'boarding'].join() && rec.smiles === 2, 'schody pristavené: zapísané, úsmevy bez zmeny');
  await game.tap(640, 700);
  await game.pause(500);
  check((await boardingState(game)).phase === 'gate', 'ťuk mimo brány nič neurobí');
  await shot(game, 'brana');
  await goHome(game);
  await tapIcon(game);
  st = await inBoarding(game, 'gate');
  check(st.signature === first.signature, 'návrat rovno na bránu so schodmi pri dverách');

  await open(game, st.gate);
  await game.pause(3500);
  budget(check, await cost(game), 'chôdza');
  await shot(game, 'chodza');
  await goHome(game);
  rec = await record(game);
  check(rec.done.length === 4, 'domov počas chôdze: brána sa bude otvárať znova');
  const g = [];
  for (let i = 0; i < 4; i++) {
    await tapIcon(game);
    st = await inBoarding(game, 'gate');
    await game.pause(300);
    g.push((await cost(game)).geometries);
    if (i < 3) await goHome(game);
  }
  check(g[3] === g[0], `opakované vstupy nepridávajú geometrie (${g.join(', ')})`);
  await open(game, st.gate);
  await drive(game, ctx, { to: 'Takeoff' });
  const args = departed(ctx);
  check(args.passengers === 4 && args.smiles === 2 && args.to === 'lon', `po nástupe ide hádanka alebo vzlet: ${args.passengers} cestujúci, úsmevy ${args.smiles}`);
  check(await game.run(() => document.getElementById('hall').style.display === 'none'), 'po nástupe je vrstva skrytá');
}

// Rozrobené odbavenie z ostrej verzie v66 (bez semienka) po každej z piatich staníc pokračuje po aktualizácii.
// Prepínač ?hala už neexistuje: ?hala=0 nič nevypne. Od konca, aby sa z prvého záznamu dohralo až po vzlet.
const STATION_IDS = ['checkin', 'bags', 'security', 'boarding', 'gate'];
const RESUMES = [['Hall', 'bags'], ['Hall', 'security'], ['Boarding', 'stairs'], ['Boarding', 'gate'], ['Apron3d']];
export async function zaznamV66(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  const stats = { version: 1, since: '2026-10-01', days: {}, total: { flights: 7, sec: 700 } };
  await game.run((R, s) => localStorage.setItem('lietadla.stats', JSON.stringify(s)), stats);
  for (let done = 5; done >= 1; done--) {
    const old = { version: 1, from: 'bts', to: 'lon', plane: 'zelene', capacity: 4, done: STATION_IDS.slice(0, done), smiles: [0, 4, 7, 7, 7][done - 1] };
    await game.run((R, o) => localStorage.setItem(o.k, JSON.stringify(o.old)), { k: KEY, old });
    await game.goto({ stoj: '1', hala: '0' });
    await atPort(game);
    await tapIcon(game);
    const [scene, at] = RESUMES[done - 1];
    await waitScene(game, scene);
    if (scene === 'Hall') await inHall(game, at);
    if (scene === 'Boarding') await inBoarding(game, at);
    if (scene === 'Apron3d') {
      const st = await inApron(game);
      check(st.tier === 0 && st.solved === 0, `starý prehľad bez počítadla: najľahšia hádanka (stupeň ${st.tier})`);
    }
    const rec = await record(game);
    check(rec.done.join() === old.done.join() && rec.smiles === old.smiles && (scene === 'Apron3d' || rec.seed !== undefined),
      `záznam z v66 po ${STATION_IDS[done - 1]}: pokračuje ${scene}${at ? ` (${at})` : ''}, úsmevy ${rec.smiles}`);
  }
  await drive(game, ctx, { to: 'Takeoff' });
  const now = await game.run(() => JSON.parse(localStorage.getItem('lietadla.stats')));
  check(now.roads === 1 && now.total.flights === 7, `po vyriešení pribudlo počítadlo (${now.roads}), lety ostali (${now.total.flights})`);
  const args = departed(ctx);
  check(args.passengers === 4 && args.smiles === 7 && !!ctx.entries.Boarding, `od batožiny sa dohralo novým odbavením až po vzlet (úsmevy ${args.smiles})`);
}

/** Nadviaže na halu so 14 cestujúcimi a Vianocami: najťažší nástup sa zmestí do stropu letiska a dohrá sa. */
export async function nastupPlny(game, ctx) {
  const { check } = ctx;
  let st = await inBoarding(game, 'stairs');
  check(st.passengers === 14, `nástup: ${st.passengers} cestujúcich`);
  await game.pause(600);
  budget(check, await cost(game), '14 cestujúcich a sneh, schody');
  st = await dock(game);
  await game.pause(300);
  budget(check, await cost(game), '14 cestujúcich a sneh, brána');
  // Všetci sú naraz vonku len necelé 2 s herného času: hodiny stoja a posúvajú sa po krokoch, aby ich záťaž neprepásla.
  await timed(game, async (wait) => {
    await game.tap(st.gate.x, st.gate.y);
    st = await stepUntil(game, wait, (R) => {
      const s = R.scene(), q = s?.sys.settings.key === 'Boarding' && s.live ? s.robotState() : null;
      return q?.outside === 14 && q;
    }, null, 'všetci 14 naraz vonku');
    check(st.outside === 14, `všetci sú naraz vonku (${st.outside})`);
    budget(check, await cost(game), '14 cestujúcich a sneh, chôdza');
    await shot(game, 'plny');
  });
  await drive(game, ctx, { to: 'Takeoff' });
  const args = departed(ctx);
  check(args.passengers === 14 && args.smiles === 17, `do vzletu ide ${args.passengers} cestujúcich s ${args.smiles} úsmevmi`);
}

// S čím sa odchádza z nástupu (hádanka pred vzletom pridá ďalší úsmev, preto sa pozerá na jej vstup).
const departed = (ctx) => ctx.entries.Apron3d?.data || ctx.entries.Apron?.data.args || ctx.entries.Takeoff.data;
const lose = (game) => game.run((R) => { R.ext = R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context'); R.ext.loseContext(); });

// Záznam z v66 (bez semienka), iné mesto než postavené a strata grafiky na bráne.
export async function nastupPoruchy(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  // Iné mesto než to, čo stojí postavené: letisko sa prestaví za oponou.
  await game.run((R, k) => {
    R.mods.save.get().location = 'ber';
    const rec = JSON.parse(localStorage.getItem(k));
    localStorage.setItem(k, JSON.stringify({ ...rec, from: 'ber', to: 'lon' }));
  }, KEY);
  await game.run((R) => { R.scene().scene.start('Boarding', { from: 'ber', to: 'lon' }); });
  let st = await inBoarding(game, 'stairs');
  check((await record(game)).seed !== undefined && st.passengers === 4, 'starý záznam bez semienka pokračuje nástupom');
  await game.pause(600);
  await shot(game, 'berlin');
  st = await dock(game);
  await lose(game);
  await waitScene(game, 'Airport');
  await game.pause(900);
  const rec = await record(game);
  check(rec.done.length === 4 && rec.smiles === 2 && await game.run(() => document.getElementById('hall').style.display === 'none'),
    'strata grafiky: staré letisko od brány, vrstva skrytá');
  await game.run((R) => R.ext.restoreContext());
  await game.pause(1500);
  await game.tap(70, 70);
  await atPort(game);
  await tapIcon(game);
  st = await inBoarding(game, 'gate');
  check((await cost(game)).triangles > 10000, 'po obnovení grafiky sa nástup znova kreslí');
  await open(game, st.gate);
  await drive(game, ctx, { to: 'Takeoff' });
  check(departed(ctx).smiles === 2, 'vzlet s rovnakými úsmevmi');
  await game.goto();
  await atPort(game);
  await game.run((R) => { R.scene().scene.start('Boarding', { from: R.mods.save.get().location, to: 'lon', passengers: 4, smiles: 2 }); });
  await inBoarding(game, 'stairs');
  await lostGoingHome(game, ctx, 'nástup');
}
