// „Dieťa robí chyby" od hádanky po státie, a ruky na to (náhodné ťuky, dlaň počas ťahania). Ostatné scény: chaos.mjs.
import { apronState } from './apron3d.mjs';
import { leverHandle } from './playFlight.mjs';

export const near = (a, b, tol = 4) => Math.abs(a - b) <= tol;

// Scéna ešte nie je pripravená na chybu: kým sa chyba `key` neurobila, hráč čaká (vráti true).
// Inak by hráč mohol stanicu dohrať medzi dvoma čítaniami stavu a chyba by sa nevyskúšala.
export async function hold(game, once, key) {
  if (once.done(key)) return false;
  await game.pause(100);
  return true;
}

// Náhodné ťuky a ťahy v aktuálnej scéne. Ľavý horný roh (domov) sa vynecháva, ten má vlastný scenár.
export async function noise(game, rng, n, { drags = true } = {}) {
  const { scene } = await game.snap();
  const point = () => {
    let x, y;
    do { x = 10 + rng() * 1260; y = 10 + rng() * 780; } while (x < 170 && y < 170);
    return [x, y];
  };
  for (let i = 0; i < n; i++) {
    const s = await game.snap();
    if (s.scene !== scene || s.going) return;
    const [x, y] = point();
    if (!drags || rng() < 0.65) await game.tap(x, y);
    else {
      const [x2, y2] = point();
      if (Math.hypot(x2 - x, y2 - y) < 60) continue;   // krátky ťah by bol ťuk (aj na domove)
      await game.drag(x, y, x2, y2, 4);
    }
    await game.pause(60);
  }
}

// Potiahne a počas toho položí dlaň (druhý dotyk) na domov, pohne ňou a zdvihne ju. Hra ju má ignorovať.
// Vráti sa s prvým prstom ešte na obrazovke v bode (x2, y2).
export async function dragWithPalm(game, x1, y1, x2, y2) {
  await game.down(x1, y1);
  await game.move((x1 + x2) / 2, (y1 + y2) / 2);
  await game.palm(70, 70);
  await game.palm(120, 300);
  await game.palm(70, 70);
  await game.palmUp();          // keby hra dlaň brala ako ťuk, skočila by na mapu
  await game.palm(640, 100);
  await game.move(x2, y2);
  await game.palm(200, 500);
}

/** Dlaň a druhý prst počas riadenia, potom náhodné ťuky. key = 'Flight' alebo 'Flight3d'. */
export async function flightMistake(game, { check, rng }, key) {
  await game.down(400, 220);
  await game.move(430, 220);
  await game.palm(900, 650);
  await game.palm(940, 690);
  await game.pause(900);
  const y = await game.run((R) => R.scene().plane.y);
  check(y < 425, `let: s dlaňou na obrazovke letí lietadlo za prvým prstom (y ${y.toFixed(0)}, prst 220, dlaň 690)`);
  await game.palmUp();
  await game.palm(70, 70);
  await game.palmUp();
  await game.pause(600);
  check((await game.snap()).scene === key, 'let: dlaň na ikone domov počas riadenia nič neurobila');
  await game.up();
  await noise(game, rng, 10);
}

export const FLIGHT_MISTAKES = {
  async Apron3d(game, { check, rng }, once) {
    if (once.done('Apron3d')) return false;
    const st = await apronState(game);
    if (!st.ready) return hold(game, once, 'Apron3d');
    once('Apron3d');
    const wall = st.vehicles.find((v) => !v.free && v.share > 0.3);
    if (wall) {
      await game.tap(wall.x, wall.y);
      await game.pause(700);
      const now = await apronState(game);
      check(now.mistakes === st.mistakes + 1 && now.vehicles.length === st.vehicles.length, 'hádanka: zablokované vozidlo sa nepohlo');
    } else check(false, 'hádanka: čakal som aspoň jedno zablokované vozidlo');
    await dragWithPalm(game, 500, 400, 800, 400);
    await game.up(); await game.palmUp();
    await game.pause(900);
    const turned = await apronState(game);
    check(turned.ready && Math.abs(turned.yaw - st.yaw) > 0.5 && turned.vehicles.length === st.vehicles.length,
      'hádanka: dlaň počas otáčania neprekáža a nič neodíde');
    await noise(game, rng, 6);
    return true;
  },

  async Takeoff(game, { check, rng }, once) {
    if (!once('Takeoff')) return false;
    const h = await leverHandle(game);
    await dragWithPalm(game, h.x, h.y, h.x, h.y - 195);
    await game.up(); await game.palmUp();
    const half = (await leverHandle(game)).value;
    await game.pause(2500);
    const s = await game.snap();
    const later = s.scene === 'Takeoff' ? (await leverHandle(game)).value : null;
    check(s.scene === 'Takeoff' && near(half, 0.5, 0.06) && later === half,
      `vzlet: pustená páka ostala na ${half.toFixed(2)} a lietadlo nevzlietlo`);
    await noise(game, rng, 6, { drags: false });
    return true;
  },

  async Flight(game, ctx, once) {
    if (!once('Flight')) return false;
    await flightMistake(game, ctx, 'Flight');
    return true;
  },

  async Touchdown(game, { check, rng }, once) {
    const state = await game.run((R) => R.scene().state);
    if (state === 'brake' && once('brake')) {
      await game.pause(600);
      const h = await leverHandle(game);
      await dragWithPalm(game, h.x, h.y, h.x, h.y + 195);
      await game.up(); await game.palmUp();
      await game.pause(2500);
      const after = await game.run((R) => ({ state: R.scene().state, value: R.scene().lever.value }));
      check(after.state === 'brake' && near(after.value, 0.5, 0.06), `pristátie: pustená páka ostala na ${after.value.toFixed(2)}, hra čaká`);
      await noise(game, rng, 5, { drags: false });
      return true;
    }
    if (state === 'stand' && once('stand')) {
      await game.pause(600);
      const wrong = await game.run((R) => { const st = R.scene().stands; return st.pads.filter((p, i) => i !== st.target).map((p) => ({ x: p.x, y: p.y })); });
      for (const p of wrong) await game.tap(p.x, p.y);
      await game.pause(500);
      check(await game.run((R) => R.scene().state === 'stand'), 'pristátie: zlé stojisko nič nepokazilo');
      await noise(game, rng, 5);
      return true;
    }
    if (state === 'brake') {   // s pákou dole sa na zastavenie čaká tu: hráč číta stav neskôr a ťukol by na stojisko skôr než chyba
      if (await game.run((R) => R.scene().lever.value > 0)) return false;
      await game.pause(100);
      return true;
    }
    return hold(game, once, 'stand');
  },
};
