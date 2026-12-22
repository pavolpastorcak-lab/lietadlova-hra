// Scenár „jeden celý let": mapa → letisko → … → hangár → mapa a kontroly po ňom.
import { PLAYERS } from './play.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STALL_MS = 15000;          // hra nekreslí snímky (skutočný čas)
const LOAD_MS = 60000;           // načítanie hry (skutočný čas)

// Strop herného času na scénu (s) a kam smie scéna prejsť.
const SCENES = {
  Map: { sec: 20, next: ['Airport'] },
  Airport: { sec: 90, next: ['Apron', 'Takeoff'] },
  Apron: { sec: 60, next: ['Takeoff'] },
  Takeoff: { sec: 30, next: ['Flight'] },
  Flight: { sec: 100, next: ['Touchdown'] },
  Touchdown: { sec: 45, next: ['Landing'] },
  Landing: { sec: 45, next: ['Payout'] },
  Payout: { sec: 30, next: ['Hangar'] },
  Hangar: { sec: 20, next: ['Map'] },
};

export class RobotFail extends Error {
  constructor(scene, message) { super(message); this.scene = scene; }
}

const readSave = (game) => game.run(async (R) => { await R.load(); return JSON.parse(JSON.stringify(R.mods.save.get())); });

async function waitForMap(game) {
  const start = Date.now();
  while (Date.now() - start < LOAD_MS) {
    const s = await game.snap();
    if (s.scene === 'Map') return s;
    await sleep(50);
  }
  throw new RobotFail('Preload', `hra sa nedostala na mapu do ${LOAD_MS / 1000} s`);
}

// sc = { from, to }. Vráti { before, payout, times, info }.
export async function playFlight(game, sc, log) {
  await waitForMap(game);
  const before = await readSave(game);
  if (before.location !== sc.from) throw new RobotFail('Map', `lietadlo stojí v "${before.location}", scenár začína v "${sc.from}"`);
  const info = await game.run((R) => ({ renderer: R.game.renderer.type, touch: R.game.device.input.touch }));
  if (!info.touch) throw new RobotFail('Map', 'hra nezistila dotykové ovládanie');

  let scene = 'Map', waiting = 'mapa', since = null, lastFrame = -1, frameAt = Date.now(), payout = null;
  const times = [];
  const startReal = Date.now();
  let startGame = null;
  for (;;) {
    const s = await game.snap();
    if (s.frame !== lastFrame) { lastFrame = s.frame; frameAt = Date.now(); }
    else if (Date.now() - frameAt > STALL_MS) throw new RobotFail(scene, `hra zamrzla (žiadna snímka ${STALL_MS / 1000} s), čakal som: ${waiting}`);
    since ??= s.now;
    startGame ??= s.now;

    if (s.scene && s.scene !== scene) {
      if (!SCENES[scene].next.includes(s.scene)) throw new RobotFail(scene, `neočakávaný prechod ${scene} → ${s.scene}`);
      const sec = (s.now - since) / 1000;
      times.push([scene, sec]);
      log(`  ${scene.padEnd(10)} ${sec.toFixed(1)} s herného času`);
      await game.up();
      scene = s.scene;
      since = s.now;
      waiting = `začiatok scény ${scene}`;
      if (scene === 'Payout') payout = await game.run((R) => R.scene().sys.settings.data);
      if (scene === 'Map') return { before, payout, times, info, gameSec: (s.now - startGame) / 1000, realSec: (Date.now() - startReal) / 1000 };
    }
    if ((s.now - since) / 1000 > SCENES[scene].sec) throw new RobotFail(scene, `prekročený strop ${SCENES[scene].sec} s, čakal som: ${waiting}`);
    if (s.scene && !s.going) {
      try { waiting = await PLAYERS[scene](game, sc) || waiting; }
      catch (e) {   // scéna sa mohla zmeniť uprostred čítania: rozhodne ďalší snímok
        const now = await game.snap();
        if (now.scene === scene && !now.going) throw new RobotFail(scene, `${e.message} (čakal som: ${waiting})`);
      }
    } else {
      await sleep(20);
    }
  }
}

// Kontroly po lete. Vráti zoznam { ok, text }.
export async function checkFlight(game, sc, { before, payout }) {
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
  }, { from: sc.from, to: sc.to, args: payout });

  const route = `${sc.from}-${sc.to}`;
  const stars = (payout && payout.stars) || 0;
  const best = before.bestStars[route] || 0;
  const wantBest = Math.max(best, stars);
  const gotBest = now.bestStars[route] || 0;
  const wantFuel = Math.max(0, before.fuel - exp.km);
  const out = [];
  const check = (ok, text) => out.push({ ok, text });
  check(!!payout && payout.passengers > 0, payout
    ? `argumenty výplaty: ${payout.passengers} cestujúcich, ${payout.smiles} smajlíkov, ${stars} hviezdičiek, kvíz na prvý pokus: ${payout.quizFirstTry ? 'áno' : 'nie'}`
    : 'scéna Payout nedostala argumenty');
  check(now.coins - before.coins === exp.pay.total, `mince ${before.coins} → ${now.coins}, očakávaný prírastok ${exp.pay.total} (základ ${exp.pay.base} + prepitné ${exp.pay.tip})`);
  check(now.location === sc.to, `poloha "${now.location}", očakávaná "${sc.to}"`);
  check(Math.abs(now.fuel - wantFuel) < 1e-6, `palivo ${before.fuel} → ${now.fuel}, trasa ${exp.km} km, očakávané ${wantFuel}`);
  check(gotBest === wantBest, `rekord hviezdičiek ${route}: ${gotBest}, očakávaný ${wantBest}`);
  check(exp.scene === 'Map', `hra je na scéne ${exp.scene}, očakávaná Map`);
  check(exp.loops === 0, `bežiace zvukové slučky na mape: ${exp.loops}`);
  return out;
}
