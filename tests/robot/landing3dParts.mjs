// Časti robota 3D pristátia: stráženie tlačidla klapiek a kolies pri hraní (landing3d.mjs) a snímky ovládania
// (súčasť ručného scenára pristatie3d-vzhlad v landing3dLook.mjs).
import { goHome } from './pending.mjs';
import { advance, hold, put, startLanding, state, until } from './landing3dLook.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function tapPart(game) {
  const { part } = (await state(game)).buttons;
  await game.down(part.x, part.y);
  await game.up();
}

// Sleduje každú snímku: kedy sa tlačidlo rozsvietilo (čas pokusu) a či ho vtedy naozaj dostane prst, koľko vykreslení
// má snímka a koľko konfiet ostalo pri rolovaní na stojisko.
export const watch = (game) => game.run((R) => {
  const w = (R.watch = { lit: {}, blocked: 0, draws: 0, bits: 0 });
  const tick = () => {
    if (R.watch !== w) return;
    const s = R.scene();
    if (s?.sys.settings.key === 'Touchdown3d' && s.run) {
      const q = s.robotState(), el = document.querySelector('#steer .part'), css = el && getComputedStyle(el);
      if (css && css.display !== 'none' && css.opacity !== '0') {
        const r = el.getBoundingClientRect();
        if (el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) w.lit[`${q.attempt + 1}. pokus ${q.ask}`] ??= +s.run.t.toFixed(2);
        else w.blocked++;
      }
      w.draws = Math.max(w.draws, q.draws || 0);
      if (q.state === 'taxi' || q.state === 'done') w.bits = Math.max(w.bits, q.bits || 0);
    }
    requestAnimationFrame(tick);
  };
  tick();
});
// Pri ťuku 5 s po rozsvietení musí kolesám ostať 0,5 s: klapky najneskôr v 1,5 s pokusu.
export async function lit(game, ctx, what, key) {
  const w = await game.run((R) => R.watch);
  ctx.check(w.lit[key] <= 1.5 && !w.blocked, `${what}: tlačidlo svieti od ${w.lit[key]} s pokusu a hneď prijíma dotyk (nedostupné snímky: ${w.blocked})`);
  return w;
}


/** Tlačidlá, knipel a barany. Ťahá sa z landing3dLook.mjs, wants(časť) vyberá podľa LANDING_LOOK. */
export async function controlsLook(game, { check, wants, shot, measure }) {
  if (wants('ovladanie')) {
    await startLanding(game, { plane: 'modre', to: 'rim' });
    await hold(game, true);
    const B = (await state(game)).buttons;
    await put(game, -240, 12);
    await advance(game, 60);
    await shot(game, 'knipel-stred');
    for (const [side, d] of [['left', 12], ['right', -12]]) {
      await put(game, -235, d);
      await game.down(B[side].x, B[side].y);
      await advance(game, 450);
      await shot(game, `knipel-${side === 'left' ? 'vlavo' : 'vpravo'}`);
      await game.up();
      await advance(game, 500);
    }
    await put(game, -240, 13, { idle: 2.9 });
    await advance(game, 400);
    check((await state(game)).hint === -1, 'mimo zeleného pásu bez dotyku pulzuje šípka k osi');
    await sleep(350);
    await shot(game, 'napoveda-pulzuje-lava-sipka');
    await put(game, -213, 2);
    await shot(game, 'klapky-1-zasunute');
    await until(game, (s) => s.ask === 'flaps', 'klapky');
    await shot(game, 'klapky-2-tlacidlo');
    await game.down(B.part.x, B.part.y);
    await game.up();
    await advance(game, 1100);
    await put(game, -190, 2);
    await advance(game, 60);
    await shot(game, 'klapky-3-vysunute');
    await until(game, (s) => s.ask === 'gear', 'kolesá');
    await shot(game, 'kolesa-1-tlacidlo');
    await game.down(B.part.x, B.part.y);
    await game.up();
    await advance(game, 1100);
    await shot(game, 'kolesa-2-vysunute');
    // Tretí pokus: tlačidlá blikajú výrazne a ťuká na ne ruka.
    await put(game, -240, 2, { attempt: 2, ask: null, out: { flaps: false, gear: false }, flap: 0, gear: 0, gearFrom: 6.5 });
    await until(game, (s) => s.ask === 'flaps' && s.urge === 2, 'klapky na tretí pokus');
    await sleep(250);
    await shot(game, 'klapky-4-treti-pokus');
    await tapPart(game);
    await put(game, -169, 2);
    await until(game, (s) => s.ask === 'gear' && s.urge === 2, 'kolesá na tretí pokus');
    await sleep(250);
    await shot(game, 'kolesa-3-treti-pokus');
    await hold(game, false);
    await goHome(game);
  }
  // Knipel alebo barany podľa lietadla: vľavo, v strede, vpravo.
  if (wants('barany')) {
    const day = { from: 'bts', to: 'rim' }, night = { from: 'dxb', to: 'sto' }, wide = [1600, 720], tall = [1024, 900];
    for (const [name, o, win] of [
      ['lastovicka-den', { plane: 'modre', ...day }], ['albatros-den', { plane: 'cervene', ...day }], ['vrabcek-den', { plane: 'zelene', ...day }],
      ['lastovicka-noc-dazd', { plane: 'modre', ...night }], ['albatros-noc-dazd', { plane: 'cervene', ...night }],
      ['lastovicka-okno-1024x900', { plane: 'modre', ...day }, tall], ['albatros-okno-1024x900', { plane: 'cervene', ...day }, tall],
      ['lastovicka-okno-1600x720', { plane: 'modre', ...day }, wide], ['albatros-okno-1600x720', { plane: 'cervene', ...day }, wide],
    ]) {
      if (win) await game.viewport(...win);
      await startLanding(game, o);
      await game.pause(700);
      await hold(game, true);
      const B = (await state(game)).buttons;
      for (const [part, side, d] of [['1-vlavo', 'left', 7], ['2-stred', null, 1], ['3-vpravo', 'right', -7]]) {
        if (part !== '2-stred' && o.plane === 'zelene') continue;
        await put(game, -170, d);
        if (side) await game.down(B[side].x, B[side].y);
        await advance(game, 450);
        const { control } = await state(game);
        check(Math.abs(control.lean - ({ left: -1, right: 1 }[side] || 0)) < 0.03, `${name}: ${control.kind} natočené ${control.lean.toFixed(2)}`);
        await measure(`${name} ${part}`);
        await shot(game, `ovladanie-${name}-${part}`);
        await game.up();
        await advance(game, 600);
      }
      await hold(game, false);
      await goHome(game);
      if (win) await game.viewport(1280, 800);
    }
  }
}
