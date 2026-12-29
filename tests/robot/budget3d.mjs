// Rozpočet kreslenia 3D cesty pri rôznom svetle (L5): 3 lietadlá × deň, súmrak, noc × dážď (z Londýna) a sneh
// (z Bratislavy na Vianoce): 3D vzlet, let aj pristátie. Ručný scenár: node tests/robot/run.mjs --only=rozpocet3d
// S ROBOT_SHOTS=1 namiesto merania uloží dvojice „letisko pred oblakom“ a „prvý obraz letu“ do out/svetlo3d-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitScene } from './drive.mjs';
import { cost } from './hall.mjs';
import { inFlight, pose } from './flight3dLook.mjs';
import { inLanding, startLanding } from './landing3dLook.mjs';
import { pin } from './light3d.mjs';
import { LIMIT } from './places.mjs';
import { atPort, goHome } from './pending.mjs';
import { pull, startTakeoff, state } from './takeoff3dLook.mjs';

const PLANES = ['zelene', 'modre', 'cervene'];
const LIGHTS = [['deň', 0], ['súmrak', 1], ['noc', 2]];
const NIGHT = [0, 0.6, 1];   // „noc“ v day.json pre polohy 0, 1, 2
const ITEMS = [['cloud', 800, 250], ['bird', 960, 560], ['star', 690, 520], ['star', 1120, 330], ['stormCloud', 780, 230], ['stormCloud', 1130, 600], ['cloud', 1170, 640]];

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const clock = (game, on) => game.run((R, x) => { window.__clock.hold(x); }, on);
async function pair(game, name, route) {
  const save = async (part) => { await clock(game, true); await game.pause(250); writeFileSync(join(OUT, `svetlo3d-${name}-${part}.png`), await game.screenshot()); await clock(game, false); };
  await startTakeoff(game, route);
  await pin(game, route.pos);
  await game.pause(600);
  await pull(game);
  for (let i = 0; i < 400 && (await state(game))?.phase !== 'climb'; i++) await game.pause(30);
  await save('1-letisko');
  await inFlight(game);
  await save('2-let');
  await goHome(game);
}

export async function rozpocet3d(game, ctx) {
  const worst = {};
  // Najvyššie hodnoty zvlášť pre každé svetlo; „noc“ overí, že pripnutie naozaj platilo.
  const measure = async (part, what, light, pos) => {
    const c = await cost(game), w = (worst[`${part}, ${light}`] ||= { calls: 0, triangles: 0 });
    const night = await game.run(async (R) => R.scene().view?.u.night.value ?? (await import(new URL('./src/three/material.js', location.href).href)).uniforms.night.value);
    if (Math.abs(night - NIGHT[pos]) > 0.02) ctx.check(false, `${part} ${what}: svieti noc ${night.toFixed(2)}, čakal som ${NIGHT[pos]}`);
    if (c.calls > w.calls) Object.assign(w, { calls: c.calls, at: what });
    if (c.triangles > w.triangles) Object.assign(w, { triangles: c.triangles, tat: what });
  };
  await waitScene(game, 'Port');
  for (const [weather, from, to, query] of [['dážď', 'lon', 'par', null], ['sneh', 'bts', 'zur', { season: 'xmas' }]]) {
    if (query) await game.goto({ let3d: '1', ...query });
    await atPort(game);
    await game.run((R) => R.load());
    if (process.env.ROBOT_SHOTS) {
      mkdirSync(OUT, { recursive: true });
      for (const [light, pos] of [['1-sumrak', 1], ['2-noc', 2]]) await pair(game, `${weather === 'sneh' ? 'sneh' : 'dazd'}-${light}`, { from, to, plane: 'zelene', pos });
      continue;
    }
    for (const plane of PLANES) {
      for (const [light, pos] of LIGHTS) {
        const what = `${plane}, ${weather}, ${light}`;
        await startTakeoff(game, { from, to, plane });
        await pin(game, pos);
        await game.pause(400);
        await measure('vzlet', `${what}, stojí`, light, pos);
        await pull(game);
        for (let i = 0; i < 200 && !((await state(game))?.speed > 0.6); i++) await game.pause(50);
        await measure('vzlet', `${what}, rozbeh`, light, pos);
        for (let i = 0; i < 400 && (await state(game))?.phase !== 'climb'; i++) await game.pause(30);
        await clock(game, true);
        await measure('vzlet', `${what}, stúpanie pred oblakom`, light, pos);
        await clock(game, false);
        await inFlight(game);
        await goHome(game);

        await game.run((R, o) => { R.scene().scene.start('Flight3d', { from: o.from, to: o.to, passengers: 4, smiles: 2, skyFrom: o.pos }); }, { from, to, pos });
        await inFlight(game);
        for (const share of [0.05, 0.55, 0.9]) {
          await pose(game, { share, items: ITEMS });
          await measure('let', `${what}, ${share * 100} % trasy`, light, pos);
        }
        await goHome(game);

        await startLanding(game, { from, to, plane, extra: { skyTo: pos } });
        await inLanding(game);
        await game.pause(800);
        await measure('pristátie', what, light, pos);
        await goHome(game);
      }
    }
  }
  for (const [part, w] of Object.entries(worst)) {
    ctx.check(w.calls <= LIMIT.calls && w.triangles <= LIMIT.tris,
      `${part}: najviac ${w.calls} vykreslení (${w.at}) a ${w.triangles} trojuholníkov (${w.tat}); strop ${LIMIT.calls} a ${LIMIT.tris}`);
  }
}
