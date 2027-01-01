// Ručné snímky veľkých cudzích letísk (K4, N3, N4): node tests/robot/run.mjs --only=letiska5
// Londýn, Paríž, Amsterdam, Istanbul, Dubaj, New York, Dillí a Nairobi (mestá: MESTA=ams,ist): letisko v troch oknách, večer, nástup rukávom (Lastovička) aj schodmi (Vrábček), uvoľňovanie,
// vzlet, pristátie, vlajky a výplata. Snímka „slnko“ je vynútená len na pozretie (v Londýne a Paríži v hre vždy prší).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atPort, goHome, pendingStore, tapIcon } from './pending.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { drive, until, waitScene } from './drive.mjs';
import { boardingState } from './play.mjs';
import { select } from './globeRoute.mjs';
import { save5 } from './saves.mjs';

const CITIES = (process.env.MESTA || 'lon,par,ams,ist,dxb,nyc,del,nbo').split(',');

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const WINDOWS = [[1280, 800], [1600, 720], [1024, 900]];
const SEATS = { zelene: 4, modre: 6, cervene: 10 };   // iný počet by hra zahodila ako neplatný záznam
export const airportsSave = save5({
  coins: 50, fuel: 2000, unlocked: ['bts', 'lon', 'par', 'ams', 'ist', 'dxb', 'cai', 'kef', 'goh', 'nyc', 'mct', 'del', 'sll', 'nbo'], owned: ['zelene', 'modre', 'cervene'],
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, modre: { capacity: 0, range: 1, engine: 0 }, cervene: { capacity: 0, range: 0, engine: 0 } },
});

const shot = async (game, name) => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `letiska5-${name}.png`), await game.screenshot());
};
async function windows(game, name) {
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    await game.pause(500);
    await shot(game, `${name}-${w}x${h}`);
  }
  await game.viewport();
}
// Vykreslenia a trojuholníky z prehliadača: strop letiska platí aj v cudzine.
async function budget(game, ctx, what) {
  const c = await cost(game);
  const hidden = await game.run((R) => Object.keys(R.scene().world.dropped || {}).join(', '));
  ctx.check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls}/${LIMIT.tris}), poistka skryla: ${hidden || 'nič'}`);
}
const port = async (game) => {
  await atPort(game);
  await game.run((R) => R.load());
  await until(game, (R) => R.scene().building === false, null, 'letisko mesta stojí');
  await game.pause(900);
};
const phase = async (game, want) => {
  for (let i = 0; i < 600; i++) {
    const st = await boardingState(game);
    if (st.phase === want) return st;
    await game.pause(60);
  }
  throw new Error(`nástup nie je vo fáze ${want}`);
};
// Vidno stojaci (zasunutý) rukáv? null = letisko ho nemá.
const standing = (game) => game.run((R) => {
  const g = R.scene().world.buildings.terminal.geometry;
  return g.userData.own ? g.drawRange.count !== g.userData.own : null;
});
// Mestá, kam sa z Bratislavy priamo nedá: odkiaľ sa pri snímke príletu letí (a kam späť), ktorým lietadlom a s akou
// nádržou. New York z Nuuku, Dillí z Maskatu a Nairobi zo Salalahu sú zároveň najbližšie mestá.
const FAR = {
  dxb: { origin: 'cai', plane: 'modre', fuel: 2600 },
  nyc: { origin: 'goh', back: 'goh', plane: 'cervene', fuel: 3200, route: true },
  del: { origin: 'mct', back: 'mct', plane: 'modre', fuel: 2600, route: true },
  nbo: { origin: 'sll', back: 'sll', plane: 'cervene', fuel: 3200, route: true, small: true },   // bez nástupného mostíka
};
const backFrom = (city) => FAR[city]?.back || 'bts';
const wider = (plane) => ({ ...airportsSave.planes, [plane]: { capacity: 0, range: 2, engine: 0 } });
// Trasa na glóbuse z Bratislavy (so zastávkami). Po výbere sa glóbusom nehýbe, inak by sa odrezala vlajka.
async function route(game, ctx, city) {
  const { plane, fuel } = FAR[city];
  await game.goto({}, { ...airportsSave, location: 'bts', activePlane: plane, fuel, planes: wider(plane) });
  await waitScene(game, 'Map');
  await game.pause(900);
  ctx.check(await select(game, city), `${city} sa dá z Bratislavy pri ${fuel} km vybrať`);
  await game.pause(1500);
  await windows(game, `${city}-globus-trasa`);
}
// Podvečer a noc natvrdo podľa dennej fázy (0 deň, 0,5 podvečer, 1 noc).
const light = (game, phase) => game.run((R, p) => {
  const day = R.scene().world.day;
  Object.defineProperty(day, 'phase', { get: () => p, configurable: true });
  day.apply();
}, phase);

// Lietadlo stojí v `at`, hala je hotová a čaká nástup na let `from` → `to`.
async function board(game, at, from, to, plane, extra = {}) {
  if ((await game.snap()).scene === 'Boarding') await goHome(game);
  await game.run((R, a) => {
    Object.assign(R.mods.save.get(), a.patch);
    R.mods.save.save();
    for (const [k, v] of Object.entries(a.pending)) localStorage.setItem(k, JSON.stringify(v));
    R.scene().scene.start('Port');
  }, { patch: { location: at, activePlane: plane, due: null, ...extra }, pending: pendingStore({ from, to, plane, capacity: SEATS[plane] }) });
  await port(game);
  await shot(game, `${at}-bublina-${plane}`);
  await tapIcon(game);
  return phase(game, 'stairs');
}

async function looks(game, ctx, city) {
  await game.goto({ stoj: '1', kvalita: '1' }, { ...airportsSave, location: city, activePlane: 'modre' });
  await port(game);
  await budget(game, ctx, `${city} dážď`);
  await windows(game, `${city}-letisko`);
  await game.run(async (R, c) => {
    R.mods.data.destination(c).weather = 'sun';
    const port3d = await import(new URL('./src/systems/port3d.js', location.href).href);
    port3d.setPlace(c);
  }, city);
  await game.pause(900);
  await shot(game, `${city}-letisko-slnko`);
  for (const [phase, name] of [[0.5, 'podvecer'], [1, 'tma']]) {
    await light(game, phase);
    await game.pause(500);
    await shot(game, `${city}-${name}`);
  }
  await game.goto({ stoj: '1', kvalita: '1', cas: 'vecer' }, { ...airportsSave, location: city, activePlane: 'modre' });
  await port(game);
  await budget(game, ctx, `${city} noc`);
  await windows(game, `${city}-noc`);
  // Najhorší prípad: večer s najväčším lietadlom (trojuholníky) a s Vrábčekom (vykreslenia).
  for (const plane of ['cervene', 'zelene']) {
    await game.goto({ stoj: '1', kvalita: '1', cas: 'vecer' }, { ...airportsSave, location: city, activePlane: plane });
    await port(game);
    await budget(game, ctx, `${city} večer, ${plane}`);
    if (plane !== 'zelene') continue;
    // Vrábček v daždi (v Istanbule a Dubaji v hre neprší, je to len rezerva).
    await game.run(async (R, c) => {
      R.mods.data.destination(c).weather = 'rain';
      const port3d = await import(new URL('./src/systems/port3d.js', location.href).href);
      port3d.setPlace(c);
    }, city);
    await game.pause(900);
    await budget(game, ctx, `${city} večer v daždi, ${plane}`);
  }
}

export async function letiska5(game, ctx) {
  for (const city of CITIES) {
    // Stojaci rukáv: letisko s mostíkom ho pri nástupe skryje (false) a potom zase ukáže (true), malé ho nemá (null).
    const small = !!FAR[city]?.small, hidden = small ? null : false, shown = small ? null : true;
    await looks(game, ctx, city);
    if (FAR[city]?.route) await route(game, ctx, city);
    await game.goto({ kvalita: '1' }, { ...airportsSave, location: city });
    await port(game);
    // Odlet z mesta: rukáv (Lastovička) a schody (Vrábček), potom uvoľňovanie a vzlet.
    for (const [plane, ramp] of [['zelene', 'schody'], ['modre', 'rukav']]) {
      let st = await board(game, city, city, backFrom(city), plane);
      ctx.check((await standing(game)) === hidden, `${city} ${ramp}: pri nástupe stojaci rukáv nevidno`);
      ctx.check(st.kind === (ramp === 'rukav' && !small ? 'bridge' : 'stairs'), `${city} ${plane}: ${st.kind}`);
      await game.pause(700);
      await windows(game, `${city}-${ramp}`);
      st = await phase(game, 'stairs');
      await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
      st = await phase(game, 'gate');
      await game.pause(500);
      await budget(game, ctx, `${city} ${ramp} pristavené`);
      await windows(game, `${city}-${ramp}-brana`);
      st = await phase(game, 'gate');
      await game.tap(st.gate.x, st.gate.y);
      await phase(game, 'walk');
      await game.pause(2200);
      await shot(game, `${city}-${ramp}-chodza`);
    }
    await goHome(game);
    await port(game);
    ctx.check((await standing(game)) === shown, `${city}: po nástupe rukáv zase stojí`);
    await board(game, city, city, backFrom(city), 'modre');
    const st = await phase(game, 'stairs');
    await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
    const gate = await phase(game, 'gate');
    await game.tap(gate.gate.x, gate.gate.y);
    const seen = new Set();
    const snap = async (name, wait = 900) => {
      if (seen.has(name)) return;
      seen.add(name);
      await game.pause(wait);
      await shot(game, `${city}-${name}`);
    };
    await drive(game, ctx, { to: 'Flight3d', hook: async (scene) => {
      if (scene === 'Apron3d' && !seen.has('uvolnovanie')) {
        await snap('uvolnovanie');
        ctx.check((await standing(game)) === hidden, `${city}: pri uvoľňovaní stojaci rukáv nevidno`);
      }
      if (scene === 'Takeoff3d') {
        const at = await game.run((R) => R.scene().robotState?.());
        const name = at?.phase === 'climb' ? 'vzlet-stupanie' : 'vzlet';
        if (at?.live && !seen.has(name)) {
          await snap(name, 100);
          ctx.check((await standing(game)) === shown, `${city}: pri vzlete (${name}) rukáv zase stojí`);
        }
      }
      return false;
    } });
    // Prílet do mesta: pristátie, vlajky a výplata.
    // Do ďalekého mesta sa letí z najbližšieho s väčšou nádržou, inak by hra záznam zahodila.
    const far = FAR[city], origin = far?.origin || 'bts', flies = far?.plane || 'modre';
    await game.goto({ kvalita: '1' }, { ...airportsSave, location: origin, ...(far && { planes: wider(flies) }) });
    await port(game);
    await board(game, origin, origin, city, flies, far ? { fuel: far.fuel } : {});   // palivo až po načítaní: prevod starého save ho nastaví nanovo
    await drive(game, ctx, { to: 'Hangar', hook: async (scene) => {
      if (scene === 'Touchdown3d') {
        const at = await game.run((R) => R.scene().robotState?.());
        if (at?.live && !at.cloud) await snap(at.stand?.active ? 'stojisko' : at.state === 'brake' ? 'brzdenie' : 'pristatie', 600);
      }
      if (scene === 'Landing3d') {
        const at = await game.run((R) => R.scene().robotState?.());
        if (at?.shown) await snap('vlajky', 1200);   // vlajky už vyšli na stožiare
        if (at?.label) await snap('krajina', 500);   // názov krajiny aj v jej jazyku
      }
      if (scene === 'Payout3d') await snap('vyplata', 1100);
      return false;
    } });
  }
  ctx.check(!game.problems.length, `bez chýb: ${game.problems.join(' | ')}`);
}
