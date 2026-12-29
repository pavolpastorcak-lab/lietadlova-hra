// 3D odbavovacia hala (D3). Každý scenár si najprv overí, že naozaj beží scéna Hall: inak by záložné
// staré letisko prešlo potichu. Snímky (ROBOT_SHOTS=1) idú do out/hala-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, checkFlight, waitScene, until } from './drive.mjs';
import { atPort, goHome, lostGoingHome, record, tapIcon, tapTerminal } from './pending.mjs';
import { PLAYERS, hallState } from './play.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');

/** Najväčšie lietadlo s najviac miestami (14 cestujúcich). */
export const bigSave = save5({ planes: { cervene: { capacity: 2, range: 3, engine: 0 } }, activePlane: 'cervene', owned: ['zelene', 'modre', 'cervene'] });

export async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `hala-${name}.png`), await game.screenshot());
}

/** Počká, kým hala prijíma dotyky (a voliteľne je na stanici `station`). */
export async function inHall(game, station) {
  for (let i = 0; i < 300; i++) {
    const st = await hallState(game);
    if (st.ready && (!station || st.station === station)) return st;
    await game.pause(100);
  }
  const s = await game.snap();
  throw new Error(`hala neprijíma dotyky${station ? ` na stanici ${station}` : ''} (scéna ${s.scene})`);
}

/** Spotreba poslednej snímky haly. */
export const cost = (game) => game.run((R) => {
  const i = R.scene().world.renderer.info;
  return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures };
});

// Celý let cez halu: výplata a save ako bez haly pri rovnakých úsmevoch.
export async function halaLet(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  await drive(game, ctx, { to: 'Hall' });
  const before = ctx.entries.Hall.save;
  const { from, to } = ctx.entries.Hall.data;
  await inHall(game, 'checkin');
  await game.pause(600);
  await shot(game, 'checkin-4');
  ctx.log(`  check-in: ${JSON.stringify(await cost(game))}`);
  const st = await toBags(game);
  await game.pause(800);
  await shot(game, 'bags-4');
  // slučky letiska a pásu (nezapisujú sa medzi prehraté hlasy)
  const loops = await game.run((R) => R.mods.audio.activeLoops());
  ctx.check(loops === 2, `pri páse hrá ruch letiska aj pás (slučky ${loops})`);
  await game.down(st.bags[2].x, st.bags[2].y);
  await game.move(st.belt.x, st.belt.y);
  await game.pause(150);
  await shot(game, 'drag-4');
  await game.up();
  await drive(game, ctx, { to: 'Boarding' });
  await drive(game, ctx, { to: 'Hangar' });
  const heard = await game.run((R) => R.played);
  ctx.check(['st_checkin', 'st_bags', 'st_security', 'st_boarding', 'st_gate'].every((k) => heard.includes(k)), `v hale aj vonku zazneli hlasy všetkých staníc (${[...new Set(heard)].join(', ')})`);
  const after = ctx.entries.Hangar.save;
  const payout = ctx.entries.Payout.data;
  await drive(game, ctx, { to: 'Map' });
  await checkFlight(game, ctx, { from, to, before, after, payout });
}

/** Ťuká, kým nie je check-in hotový a hala nestojí pri páse (prípadné váženie sa dohrá). */
export async function toBags(game) {
  for (let i = 0; i < 40; i++) {
    const st = await inHall(game);
    if (st.station === 'bags' && !st.weigh) return st;
    await PLAYERS.Hall(game);
  }
  throw new Error('check-in v hale sa nedokončil');
}

// Najviac cestujúcich: všetky stanice, spotreba kreslenia a snímky (aj ťah nad pásom).
export async function halaPlna(game, ctx) {
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  const build = await buildTime(game);
  ctx.log(`  prvé postavenie haly ${build.first} ms, ďalší vstup ${build.again} ms (14 cestujúcich, tento PC)`);
  ctx.check(build.first <= 1000 && build.again <= 300, 'postavenie do 1 s, ďalší vstup do 300 ms');
  await drive(game, ctx, { to: 'Hall' });
  const st = await inHall(game, 'checkin');
  ctx.check(st.people.length === 14, `cestujúcich ${st.people.length}`);
  await game.pause(500);
  await shot(game, `checkin-14${ctx.tag || ''}`);
  const a = await cost(game);
  const bagsSt = await toBags(game);
  await game.pause(800);
  await shot(game, `bags-14${ctx.tag || ''}`);
  const b = await cost(game);
  const bag = bagsSt.bags[7];
  await game.down(bag.x, bag.y);
  await game.move((bag.x + bagsSt.belt.x) / 2, (bag.y + bagsSt.belt.y) / 2);
  await game.move(bagsSt.belt.x, bagsSt.belt.y);
  await game.pause(200);
  await shot(game, `drag-14${ctx.tag || ''}`);
  const c = await cost(game);
  await game.up();
  ctx.log(`  spotreba: check-in ${JSON.stringify(a)}, batožina ${JSON.stringify(b)}, ťah ${JSON.stringify(c)}`);
  ctx.check([a, b, c].every((x) => x.calls <= 20 && x.triangles <= 56000), `najviac 20 vykreslení a 56 000 trojuholníkov`);
  await game.pause(1200);
  await shot(game, `smiles-14${ctx.tag || ''}`);
  await drive(game, ctx, { to: 'Boarding' });
  await shot(game, `po-hale-nastup${ctx.tag || ''}`);
  const rec = ctx.entries.Boarding.data.carry;
  ctx.check(rec.done.join() === 'checkin,bags,security' && rec.smiles === 17, `po hale: hotové ${rec.done.join()}, úsmevy ${rec.smiles}`);
}

/** Od vzletu po výplatu a späť na mapu: celá slučka so 14 cestujúcimi, let sa neskracuje. */
export async function doVyplaty(game, ctx) {
  const before = ctx.entries.Hall.save;
  const { from, to } = ctx.entries.Hall.data;
  await drive(game, ctx, { to: 'Hangar' });
  const after = ctx.entries.Hangar.save, payout = ctx.entries.Payout.data;
  await drive(game, ctx, { to: 'Map' });
  await checkFlight(game, ctx, { from, to, before, after, payout });
}

/** Ako dlho trvá prvé postavenie haly a ďalší vstup (skutočné ms, v tomto prehliadači na PC). */
export const buildTime = (game) => game.run(async () => {
  const now = window.__realNow || (() => performance.now());
  const get = (p) => import(new URL(p, document.baseURI).href);
  const [view, port, people, hall, math] = await Promise.all(
    ['src/three/hall/view.js', 'src/systems/port3d.js', 'src/systems/hallPeople.js', 'src/systems/hall.js', 'src/three/hall/math.js'].map(get));
  const { renderer } = port.get().world, cfg = hall.config();
  const draw = (v) => {
    const who = people.crowd(5, 14, cfg.people, cfg.bags);
    v.setCrowd(who, []);
    v.setCamera(math.fit(math.stationPoints(cfg.hall, 'checkin', 14), cfg.hall.views.checkin, innerWidth, innerHeight, math.safeArea(cfg.hall, innerWidth, innerHeight)), innerWidth, innerHeight);
    who.people.forEach((p, i) => { v.place(0, i, { x: i, y: 0, z: 0 }, 1); v.place(1, i, { x: i, y: 0, z: 2 }, 1); });
    v.render();
    renderer.getContext().finish();
  };
  let t = now();
  const v = await view.hallView(renderer);
  draw(v);
  const first = now() - t;
  v.clear();
  t = now();
  draw(await view.hallView(renderer));
  const again = now() - t;
  v.clear();
  return { first: Math.round(first), again: Math.round(again) };
});

const sameCrowd = (a, b) => a.seed === b.seed && a.signature === b.signature;

// Odchod domov uprostred check-inu aj po ňom, zatvorenie hry, 10 návštev: vždy tí istí ľudia, pamäť nerastie.
export async function halaDomov(game, ctx) {
  const { check } = ctx;
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Hall' });
  const first = await inHall(game, 'checkin');
  await game.tap(first.people[0].x, first.people[0].y);
  await game.pause(300);
  check((await inHall(game)).people.filter((p) => p.done).length === 1, 'jeden ťuk = jedna letenka');
  await goHome(game);
  let rec = await record(game);
  check(rec.done.length === 0 && rec.seed === first.seed, `domov uprostred check-inu: záznam drží semienko ${rec.seed}`);
  await tapIcon(game);
  let st = await inHall(game, 'checkin');
  check(sameCrowd(st, first) && st.people.every((p) => !p.done), 'po návrate tí istí ľudia, check-in od začiatku');

  st = await toBags(game);
  await game.drag(st.bags[0].x, st.bags[0].y, st.belt.x, st.belt.y);
  await game.pause(1400);
  check((await inHall(game)).smiles === 1, 'jeden kufor na páse = jeden úsmev');
  await goHome(game);
  rec = await record(game);
  check(rec.done.join() === 'checkin' && rec.smiles === 0, `domov uprostred batožiny: hotové ${rec.done.join()}, úsmevy ${rec.smiles}`);
  await tapIcon(game);
  st = await inHall(game, 'bags');
  check(sameCrowd(st, first) && st.smiles === 0 && st.bags.every((b) => !b.done), 'po návrate tí istí ľudia pri páse, kufre všetky');

  await game.goto({ stoj: '1', cas: 'vecer' });
  await atPort(game);
  const night = await game.run((R) => R.scene().world.night);
  await tapTerminal(game);
  st = await inHall(game, 'bags');
  check(sameCrowd(st, first), 'po zatvorení hry medzi stanicami pokračuje hala s tými istými ľuďmi');
  await game.pause(600);
  await shot(game, 'vecer');

  const memory = [];
  for (let i = 0; i < 10; i++) {
    await goHome(game);
    await tapIcon(game);
    await inHall(game, 'bags');
    await game.pause(300);
    memory.push(await cost(game));
  }
  const g = memory.map((m) => m.geometries), t = memory.map((m) => m.textures);
  check(g[9] === g[0] && t[9] === t[0], `po 10 vstupoch pamäť grafiky nerastie: geometrie ${g[0]} → ${g[9]}, textúry ${t[0]} → ${t[9]}`);
  await goHome(game);
  const later = await game.run((R) => R.scene().world.night);
  check(night > 0.5 && Math.abs(later - night) < 0.01, `večer: noc letiska pred halou ${night.toFixed(2)}, po hale ${later.toFixed(2)}`);
  await game.run((R) => R.load());
  check(await game.run((R) => R.mods.audio.activeLoops() === 0), 'po odchode z haly nehrajú slučky');
}

// Dlaň, druhý prst, ťuk mimo a kufor pustený mimo pásu; v úspornom stupni kvality (?kvalita=4).
export async function halaDotyk(game, ctx) {
  const { check } = ctx;
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Hall' });
  let st = await inHall(game, 'checkin');
  check(await game.run((R) => R.scene().world.lite && !R.scene().view.decor.visible), 'úsporný stupeň: hala beží bez ozdôb');
  const [a, b] = st.people;
  const done = async () => (await inHall(game)).people.filter((p) => p.done).length;
  await game.tap(640, 780);
  await game.tap(1250, 200);
  check(await done() === 0, 'ťuk mimo cestujúcich nič neurobí');
  await game.down(640, 780);             // dlaň leží prvá
  await game.palm(a.x, a.y);
  await game.palmUp();
  await game.up();
  check(await done() === 0, 'prst po dlani sa neráta');
  await game.down(a.x, a.y);
  await game.palm(b.x, b.y);
  await game.palmUp();
  await game.up();
  await game.pause(300);
  st = await inHall(game);
  check(st.people[0].done && !st.people[1].done, 'druhý prst počas ťuku sa neráta');

  st = await toBags(game);
  await game.pause(600);
  await shot(game, 'usporne');
  const bag = st.bags[0];
  const same = async () => { const n = await inHall(game); return !n.bags[0].done && Math.hypot(n.bags[0].x - bag.x, n.bags[0].y - bag.y) < 2; };
  await game.drag(bag.x, bag.y, 640, 780);
  await game.pause(500);
  check(await same(), 'kufor pustený mimo pásu sa vrátil k majiteľovi');
  await game.tap(st.belt.x, st.belt.y);
  check(await same(), 'ťuk na pás kufor neodošle');
  await game.down(bag.x, bag.y);
  await game.move(st.belt.x, st.belt.y);
  await game.palm(st.bags[1].x, st.bags[1].y);
  await game.palm(640, 780);
  await game.palmUp();
  await game.up();
  await game.pause(1500);
  st = await inHall(game);
  check(st.bags[0].done && !st.bags[1].done && st.smiles === 1, `s dlaňou na displeji šiel na pás len držaný kufor (úsmevy ${st.smiles})`);
}

const lose = (game) => game.run((R) => { R.ext = R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context'); R.ext.loseContext(); });

// Strata grafiky uprostred batožiny: staré letisko od batožiny. Po obnovení sa hala znova otvorí a kreslí.
export async function halaStrata(game, ctx) {
  const { check } = ctx;
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Hall' });
  let st = await toBags(game);
  const first = st;
  await game.drag(st.bags[0].x, st.bags[0].y, st.belt.x, st.belt.y);
  await game.pause(1400);
  await lose(game);
  await waitScene(game, 'Airport');
  await game.pause(900);
  let rec = await record(game);
  check(rec.done.join() === 'checkin' && rec.smiles === 0 && await game.run(() => document.getElementById('hall').style.display === 'none'),
    'strata grafiky: staré letisko s tým istým letom od batožiny, hala skrytá');
  await game.run((R) => R.ext.restoreContext());
  await game.pause(1500);
  await game.tap(70, 70);
  await atPort(game);
  await tapIcon(game);
  st = await toBags(game);
  await game.pause(600);
  const c = await cost(game);
  await shot(game, 'po-obnove');
  check(sameCrowd(st, first) && c.triangles > 10000, `po obnovení grafiky hala znova kreslí (${c.triangles} trojuholníkov) s tými istými ľuďmi`);
  await game.drag(st.bags[1].x, st.bags[1].y, st.belt.x, st.belt.y);
  await game.pause(1400);
  check((await inHall(game)).smiles === 1, 'po obnovení sa dá hrať ďalej');
  await lostGoingHome(game, ctx, 'hala');
}
