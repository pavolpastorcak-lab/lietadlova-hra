// Jazda hrou: hrá scénu za scénou, kým nedôjde na cieľovú, a kontroly po lete.
import { PLAYERS } from './play.mjs';
import { LoadFail } from './netfail.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STALL_MS = 15000;          // hra nekreslí snímky (skutočný čas)
const LOAD_MS = 60000;           // načítanie hry (skutočný čas)

// Strop herného času na scénu (s) a kam smie scéna prejsť.
const SCENES = {
  Port: { sec: 40, next: ['Globe', 'Map', 'Hangar', 'Hall', 'Boarding'] },   // 3D letisko (domov)
  Globe: { sec: 90, next: ['Airport', 'Hall', 'Boarding', 'Port', 'Map'] },   // výber cieľa (Map len po výpadku 3D)
  Map: { sec: 40, next: ['Airport', 'Hall', 'Boarding', 'Port'] },
  Hall: { sec: 120, next: ['Boarding', 'Airport', 'Port', 'Map'] },   // 3D hala
  Boarding: { sec: 60, next: ['Apron', 'Apron3d', 'Takeoff', 'Takeoff3d', 'Airport', 'Port', 'Map'] },   // nástup vonku v 3D
  Airport: { sec: 120, next: ['Apron', 'Apron3d', 'Takeoff', 'Takeoff3d'] },
  Apron: { sec: 60, next: ['Takeoff', 'Takeoff3d'] },
  Apron3d: { sec: 180, next: ['Takeoff', 'Takeoff3d', 'Apron'] },   // uvoľňovanie v 3D, po chybe stará 2D
  Takeoff: { sec: 40, next: ['Flight', 'Takeoff3d', 'Flight3d'] },   // pri 3D vzlete len preblikne (presmeruje sa)
  Takeoff3d: { sec: 40, next: ['Flight', 'Takeoff', 'Flight3d'] },   // vzlet v 3D
  Flight: { sec: 100, next: ['Touchdown'] },
  Flight3d: { sec: 100, next: ['Touchdown', 'Touchdown3d'] },   // let v 3D
  Touchdown: { sec: 60, next: ['Landing'] },   // kam smie Landing a Payout, smie aj ich 3D (THREE_D)
  Touchdown3d: { sec: 110, next: ['Landing', 'Touchdown'] },   // pristátie v 3D, len po 3D lete; tri pokusy bez dotyku asi 60 s
  Landing: { sec: 60, next: ['Payout', 'Landing3d'] },   // pri 3D len preblikne (presmeruje sa)
  Landing3d: { sec: 60, next: ['Payout', 'Landing'] },   // vlajky na 3D letisku, po chybe plochý kvíz
  Payout: { sec: 30, next: ['Hangar', 'Payout3d'] },
  Payout3d: { sec: 30, next: ['Hangar', 'Payout'] },
  Hangar: { sec: 30, next: ['Port', 'Hangar3d'] },   // pri 3D len preblikne (presmeruje sa)
  Hangar3d: { sec: 30, next: ['Port', 'Hangar'] },   // 3D hangár, po chybe stará 2D
  Rest: { sec: 60, next: ['Port', 'Rest3d'] },   // prestávka (rest.mjs), prechod do nej povolí scenár cez `next`; pri 3D len preblikne
  Rest3d: { sec: 60, next: ['Port', 'Rest'] },   // prestávka na nočnom letisku, po chybe kreslená
};

export class RobotFail extends Error {
  constructor(scene, message) { super(message); this.scene = scene; }
}

// Hra sa po načítaní nerozbehla pre chybu v skripte alebo dátach: nečaká sa do stropu.
const checkStart = (game) => { if (game.loadError) throw new RobotFail('Preload', `hra sa nenačítala: ${game.loadError}`); };

export const readSave = (game) => game.run(async (R) => { await R.load(); return JSON.parse(JSON.stringify(R.mods.save.get())); });

// Počká (skutočný čas), kým fn v stránke nevráti niečo pravdivé, a vráti to.
export async function until(game, fn, arg, what, ms = 20000) {
  const start = Date.now();
  for (;;) {
    const value = await game.run(fn, arg);
    if (value) return value;
    if (Date.now() - start > ms) throw new RobotFail((await game.snap()).scene, `nedočkal som sa: ${what}`);
    await sleep(30);
  }
}

// Moduly hry pre čítanie stavu (po obnovení stránky ich treba načítať znova).
const loadMods = (game) => game.run(async (R) => { await R.load(); });

// Výber cieľa: s 3D glóbus, bez neho plochá mapa. Testy píšu 'Map' v oboch prípadoch.
export const PICKERS = ['Globe', 'Map'];
// Odbavenie: s 3D nová hala, inak staré letisko. Testy píšu 'Airport' v oboch prípadoch.
export const CHECKIN = ['Hall', 'Airport'];
// Vzlet, let a pristátie: predvolene v 3D, s ?let3d=0 alebo po chybe staré. 'Takeoff', 'Flight', 'Touchdown' = oboje, s '2d' len staré.
const ALIAS = {
  Map: PICKERS, Airport: CHECKIN, Hangar: ['Hangar', 'Hangar3d'], Hangar2d: ['Hangar'],
  Takeoff: ['Takeoff', 'Takeoff3d'], Takeoff2d: ['Takeoff'], Flight: ['Flight', 'Flight3d'], Flight2d: ['Flight'],
  Touchdown: ['Touchdown', 'Touchdown3d'], Touchdown2d: ['Touchdown'],
  Landing: ['Landing', 'Landing3d'], Payout: ['Payout', 'Payout3d'], Rest: ['Rest', 'Rest3d'],
};
const is = (now, want) => (ALIAS[want] ? ALIAS[want].includes(now) : now === want);
const has3d = (game) => game.run(async () => (await import(new URL('./src/systems/port3d.js', location.href).href)).ready());

// Obrazovky so starou a 3D verziou: s 3D sa čaká na novú scénu, kým sa postaví (stará len preblikne), bez 3D stačí stará.
const THREE_D = { Hangar: './src/systems/hangar3d.js', Landing: './src/systems/arrival.js', Payout: './src/systems/arrival.js', Rest: './src/systems/rest3d.js' };
const standsInPage = async (R, [base, path]) => {
  const sc = R.scene(), key = sc && sc.sys.settings.key;
  if (key === `${base}3d`) return sc.robotState().ready && '3d';
  if (key !== base) return false;
  return (await import(new URL(path, location.href).href)).ready() ? false : '2d';
};
export const hangarUp = (game) => until(game, standsInPage, ['Hangar', THREE_D.Hangar], 'hangár');   // '3d' alebo '2d'

// Počká na scénu (po načítaní alebo obnovení stránky). Keď sa čaká na výber cieľa a hra stojí na 3D letisku,
// ťukne na lietadlo tak ako dieťa.
export async function waitScene(game, scene, ms = LOAD_MS) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const s = await game.snap();
    if (is(s.scene, scene) && !s.going && (s.scene !== 'Globe' || await game.run((R) => !!R.scene().live))
      && (!THREE_D[scene] || await game.run(standsInPage, [scene, THREE_D[scene]]))) {   // glóbus a 3D obrazovky sa stavajú za oponou
      if (scene === 'Map' && s.scene === 'Map' && !game.flat && await has3d(game)) throw new RobotFail(s.scene, '3D funguje, ale namiesto glóbusu je plochá mapa');
      await loadMods(game);
      return s;
    }
    if (scene === 'Map' && s.scene === 'Port' && !s.going) await PLAYERS.Port(game);
    checkStart(game);
    await sleep(30);
  }
  throw new RobotFail('Preload', `hra sa nedostala na scénu ${scene} do ${ms / 1000} s`);
}

// Hrá od aktuálnej scény, kým nenastane scéna `to`. Voľby:
//   hook(scene): pred každým krokom hráča; ak vráti true, hráč tento krok vynechá (zlé ťuky, sledovanie).
//   next: { Scena: [povolené ďalšie] } navyše k bežným.
// Výsledky (časy, argumenty a save pri vstupe do scén) sa zbierajú do ctx.
export async function drive(game, ctx, { to, hook, next = {} }) {
  let s = await game.snap();
  for (let i = 0; !SCENES[s.scene] && i < 2000; i++) { checkStart(game); await sleep(30); s = await game.snap(); }
  if (!SCENES[s.scene]) throw new RobotFail('Preload', 'hra sa nespustila');
  await loadMods(game);
  let scene = s.scene, since = s.now, waiting = `začiatok scény ${scene}`, lastFrame = -1, frameAt = Date.now();
  let startGame = s.now;
  const startReal = Date.now();
  const finish = () => {
    ctx.gameSec += (s.now - startGame) / 1000;
    ctx.realSec += (Date.now() - startReal) / 1000;
  };
  while (!is(scene, to)) {
    s = await game.snap();
    if (s.frame !== lastFrame) { lastFrame = s.frame; frameAt = Date.now(); }
    else if (Date.now() - frameAt > STALL_MS) throw new RobotFail(scene, `hra zamrzla (žiadna snímka ${STALL_MS / 1000} s), čakal som: ${waiting}`);

    if (s.scene && s.scene !== scene) {
      const allowed = [...SCENES[scene].next, ...(next[scene] || []), ...(game.flat && scene === 'Hangar' ? ['Map'] : [])];   // bez 3D sa z hangára ide na mapu
      Object.keys(THREE_D).forEach((k) => { if (scene === `${k}3d`) allowed.push(...(next[k] || [])); });
      Object.keys(THREE_D).forEach((k) => { if (allowed.includes(k)) allowed.push(`${k}3d`); });   // kam smie stará obrazovka, smie aj 3D
      if (!allowed.includes(s.scene)) throw new RobotFail(scene, `neočakávaný prechod ${scene} → ${s.scene}`);
      ctx.log(`  ${scene.padEnd(10)} ${((s.now - since) / 1000).toFixed(1)} s herného času`);
      await game.up();
      scene = s.scene;
      since = s.now;
      waiting = `začiatok scény ${scene}`;
      const data = await game.run((R) => { const sc = R.scene(); return sc ? JSON.parse(JSON.stringify(sc.sys.settings.data || {})) : {}; });
      ctx.entries[scene] = { data, save: await readSave(game) };
      if (scene === 'Hall') ctx.entries.Airport = ctx.entries.Hall;
      Object.keys(THREE_D).forEach((k) => { if (scene === `${k}3d`) ctx.entries[k] = ctx.entries[scene]; });
      if (scene === 'Takeoff3d') ctx.entries.Takeoff = ctx.entries.Takeoff3d;   // argumenty odletu; entries.Flight sa neprepisuje
      if (scene === 'Touchdown3d') ctx.entries.Touchdown = ctx.entries.Touchdown3d;
      if (scene === 'Airport') ctx.entries.oldAirport = true;
      continue;
    }
    if ((s.now - since) / 1000 > SCENES[scene].sec) throw new RobotFail(scene, `prekročený strop ${SCENES[scene].sec} s, čakal som: ${waiting}`);
    if (!s.scene || s.going) { await sleep(20); continue; }
    try {
      if (hook && await hook(scene)) continue;
      waiting = await PLAYERS[scene](game, ctx) || waiting;
    } catch (e) {   // scéna sa mohla zmeniť uprostred čítania: rozhodne ďalší snímok
      if (e instanceof RobotFail || e instanceof LoadFail) throw e;
      const now = await game.snap();
      if (now.scene === scene && !now.going) throw new RobotFail(scene, `${e.message} (čakal som: ${waiting})`);
    }
  }
  finish();
  await waitScene(game, to);
}

// Koľko mincí stáli nákupy medzi dvoma save (podľa planes.json).
export const spent = (game, a, b) => game.run((R, x) => R.mods.data.get('planes').reduce((sum, p) => {
  const before = x.a.planes[p.id] || {}, after = x.b.planes[p.id] || {};
  ['capacity', 'range', 'engine'].forEach((k) => { for (let i = (before[k] || 0) + 1; i <= (after[k] || 0); i++) sum += p[k][i].cost; });
  return sum + (x.b.owned.includes(p.id) && !x.a.owned.includes(p.id) ? p.cost : 0);
}, 0), { a, b });

// Poistka proti tichému pádu na staré letisko: odbavenie prešlo halou aj nástupom vonku.
// Do haly sa mohlo prísť ešte pred jazdou (waitScene), preto sa pozerá na nástup a na to, že staré letisko neprišlo.
export const newCheckin = (ctx) => ctx.check(!!ctx.entries.Boarding && !ctx.entries.oldAirport, 'let prešiel novým odbavením (nástup vonku, bez starého letiska)');

// Ktorými scénami sa naozaj letelo: bez tejto kontroly by tichý návrat na starý let prešiel cez aliasy.
export function flew(ctx, way) {
  const e = ctx.entries, seen = ['Takeoff3d', 'Flight3d', 'Touchdown3d', 'Flight'].filter((k) => e[k]).join(', ') || 'žiadne';
  const ok = way === '3d' ? !!(e.Takeoff3d && e.Flight3d && e.Touchdown3d) && !e.Flight : !!e.Flight && !(e.Takeoff3d || e.Flight3d || e.Touchdown3d);
  ctx.check(ok, `${way === '3d' ? 'letelo sa v 3D' : 'letelo sa v 2D (?let3d=0)'}: scény ${seen}`);
}

// Smajlíky po pristátí: do pristátia ide letisko + let, vo výplate je navyše len odmena z 3D pristátia (2D nedáva nič).
export async function landed(game, ctx, payout, base) {
  const flight = payout.flightSmiles || 0, at = ctx.entries.Touchdown.data.smiles, out = ctx.entries.Landing.data.smiles;
  const in3d = ctx.entries.Touchdown === ctx.entries.Touchdown3d;
  const reward = !in3d ? [0] : await game.run(async () => {
    const r = (await (await fetch('./data/port/landing.json')).json()).reward;
    return [0, r.first, r.first + r.perfect];
  });
  return {
    ok: at === base + flight && payout.smiles === out && reward.includes(out - at),
    text: `pri pristátí ${at} = z letiska ${base} + z letu ${flight}, odmena za dosadnutie ${out - at} (${in3d ? '3D' : '2D'}, povolené ${reward.join('/')}), vo výplate ${payout.smiles}`,
  };
}

// Jeden celý let z mapy späť na mapu + kontroly. ctx.to = cieľ, na ktorý sa ťuká.
export async function flight(game, ctx, { hook } = {}) {
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Airport', hook });
  const before = ctx.entries.Airport.save;
  const { from, to } = ctx.entries.Airport.data;
  await drive(game, ctx, { to: 'Hangar', hook });
  const after = ctx.entries.Hangar.save;
  const payout = ctx.entries.Payout.data;
  await drive(game, ctx, { to: 'Map', hook });
  await checkFlight(game, ctx, { from, to, before, after, payout, noisy: !!(hook && hook.noisy) });
  return { from, to, before, after, payout };
}

// Kontroly po lete: mince o výplatu, poloha, palivo o km trasy, rekord, späť na mape bez slučiek.
// noisy = hral „dieťa robí chyby": jeho ťuk smie v hangári niečo kúpiť ešte pred zápisom stavu `after`.
export async function checkFlight(game, ctx, { from, to, before, after, payout, noisy = false }) {
  await game.pause(1500);
  const now = await readSave(game);
  const exp = await game.run((R, a) => {
    const { routes, economy, audio } = R.mods;
    const f = routes.flight(a.from, a.to);
    const p = a.args || {};
    return {
      pay: economy.payout(p.passengers || 0, p.smiles || 0, p.stars || 0, f.payMult, !!p.quizFirstTry),
      km: routes.km(a.from, a.to), loops: audio.activeLoops(), scene: R.snap().scene,
    };
  }, { from, to, args: payout });

  const route = `${from}-${to}`;
  const stars = (payout && payout.stars) || 0;
  const wantBest = Math.max(before.bestStars[route] || 0, stars);
  const gotBest = after.bestStars[route] || 0;
  const wantFuel = Math.max(0, before.fuel - exp.km);
  const { check } = ctx;
  check(!!payout && payout.passengers > 0, payout
    ? `${route}: ${payout.passengers} cestujúcich, ${payout.smiles} smajlíkov, ${stars} hviezdičiek, kvíz na prvý pokus: ${payout.quizFirstTry ? 'áno' : 'nie'}`
    : `${route}: scéna Payout nedostala argumenty`);
  const cost = noisy ? await spent(game, before, after) : 0;
  check(after.coins - before.coins === exp.pay.total - cost, `mince ${before.coins} → ${after.coins}, očakávaný prírastok ${exp.pay.total - cost} (základ ${exp.pay.base} + prepitné ${exp.pay.tip}${cost ? ` − nákup v hangári ${cost}` : ''})`);
  check(after.location === to, `poloha "${after.location}", očakávaná "${to}"`);
  check(Math.abs(after.fuel - wantFuel) < 1e-6, `palivo ${before.fuel} → ${after.fuel}, trasa ${exp.km} km, očakávané ${wantFuel}`);
  check(gotBest === wantBest, `rekord hviezdičiek ${route}: ${gotBest}, očakávaný ${wantBest}`);
  check(exp.scene === (game.flat ? 'Map' : 'Globe') && now.location === to, `hra je na scéne ${exp.scene}, očakávaný výber cieľa`);
  check(exp.loops === 0, `bežiace zvukové slučky na mape: ${exp.loops}`);
}

// Presný herný čas okolo dotykov: hodiny hry stoja a posúva ich len `wait`, aby zaťažený počítač neroztiahol okno,
// ktoré hra meria (dvojťuk, armMs, holdMs). Pri --speed=1 virtuálne hodiny nie sú a čaká sa ako inde.
export async function timed(game, body) {
  const held = await game.run(() => { window.__clock?.hold(true); return !!window.__clock; });
  const wait = held ? (ms) => game.run((R, x) => window.__clock.advance(x), ms) : (ms) => game.pause(ms);
  try { return await body(wait); } finally { if (held) await game.run(() => window.__clock.hold(false)); }
}

/** Vnútri `timed`: posúva herný čas po 100 ms, kým fn v stránke nevráti niečo pravdivé. Krátku fázu tak záťaž neprepasie. */
export async function stepUntil(game, wait, fn, arg, what, ms = 20000) {
  for (let t = 0; t <= ms; t += 100) {
    const value = await game.run(fn, arg);
    if (value) return value;
    await wait(100);
  }
  throw new RobotFail((await game.snap()).scene, `nedočkal som sa: ${what}`);
}

/** `n` ťukov na bod, medzi nimi `gap` ms herného času. Vráti ich rozpätie a `read()` prečítané pri stojacich hodinách. */
export const timedTaps = (game, { x, y }, n, gap = 90, read = null) => timed(game, async (wait) => {
  const from = (await game.snap()).now;
  for (let i = 0; i < n; i++) {
    if (i) await wait(gap);
    await game.tap(x, y);
  }
  return { ms: Math.round((await game.snap()).now - from), seen: read && await read() };
});
