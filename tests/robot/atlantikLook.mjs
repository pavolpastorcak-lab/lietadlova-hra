// Ručné snímky Islandu a Grónska (N2): node tests/robot/run.mjs --only=atlantik  (CAST=letisko,let,globus)
// letisko = deň, podvečer, noc (Island v daždi aj vynútenom slnku); let = vzlet, pristátie, vlajky, výplata; globus = severné mestá.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atPort, pendingStore } from './pending.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { drive, until, waitScene } from './drive.mjs';
import { boardingState } from './play.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const PARTS = (process.env.CAST || 'letisko,let,globus').split(',');
export const atlantikSave = save5({
  coins: 50, fuel: 3200, unlocked: ['bts', 'lon', 'kef', 'goh'], owned: ['zelene', 'modre', 'cervene'],
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, modre: { capacity: 0, range: 2, engine: 0 }, cervene: { capacity: 0, range: 2, engine: 0 } },
});

const shot = async (game, name) => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `atlantik-${name}.png`), await game.screenshot());
};
const port = async (game) => {
  await atPort(game);
  await game.run((R) => R.load());
  await until(game, (R) => R.scene().building === false, null, 'letisko mesta stojí');
  await game.pause(900);
};
async function budget(game, ctx, what) {
  const c = await cost(game);
  const hidden = await game.run((R) => Object.keys(R.scene().world.dropped || {}).join(', '));
  ctx.check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls}/${LIMIT.tris}), poistka skryla: ${hidden || 'nič'}`);
}
// 0 = deň, 0.5 = podvečer, 1 = noc. Gejzír: čas sveta posunutý doprostred obláčika.
const light = (game, phase) => game.run((R, p) => {
  const day = R.scene().world.day;
  Object.defineProperty(day, 'phase', { get: () => p, configurable: true });
  day.apply();
}, phase);
const steam = (game) => game.run(async () => {
  const { uniforms } = await import(new URL('./src/three/material.js', location.href).href);
  uniforms.time.value = Math.ceil(uniforms.time.value / 9) * 9 + 2.4;
});

async function airports(game, ctx) {
  for (const city of ['kef', 'goh']) {
    await game.goto({ stoj: '1', kvalita: '1' }, { ...atlantikSave, location: city, activePlane: 'modre' });
    await port(game);
    for (const [phase, name] of [[0, 'den'], [0.5, 'podvecer'], [1, 'noc']]) {
      await light(game, phase);
      await game.pause(500);
      if (city === 'kef') await steam(game);
      await shot(game, `${city}-${name}`);
      await budget(game, ctx, `${city} ${name}`);
    }
    if (city === 'kef') {
      await light(game, 0);
      await game.run(async (R) => {
        R.mods.data.destination('kef').weather = 'sun';
        const port3d = await import(new URL('./src/systems/port3d.js', location.href).href);
        port3d.setPlace('kef');
      });
      await game.pause(900);
      await steam(game);
      await shot(game, 'kef-slnko');
    }
    // Najhorší prípad: noc s najväčším lietadlom (trojuholníky) a s Vrábčekom (vykreslenia).
    for (const plane of ['cervene', 'zelene']) {
      await game.goto({ stoj: '1', kvalita: '1', cas: 'vecer' }, { ...atlantikSave, location: city, activePlane: plane });
      await port(game);
      await budget(game, ctx, `${city} večer, ${plane}`);
      await shot(game, `${city}-noc-${plane}`);
    }
  }
}

// Let from → to: nástup schodmi, vzlet, pristátie, vlajky a výplata.
async function trip(game, ctx, from, to) {
  await game.goto({ kvalita: '1' }, { ...atlantikSave, location: from });
  await port(game);
  await game.run((R, a) => {
    Object.assign(R.mods.save.get(), a.patch);
    R.mods.save.save();
    for (const [k, v] of Object.entries(a.pending)) localStorage.setItem(k, JSON.stringify(v));
    R.scene().scene.start('Port');
  }, { patch: { location: from, activePlane: 'modre', due: null, fuel: 3200 }, pending: pendingStore({ from, to, plane: 'modre', capacity: 6 }) });
  await port(game);
  const icon = await game.run((R) => R.scene().overlay.icon.box);
  await game.tap((icon.x0 + icon.x1) / 2, (icon.y0 + icon.y1) / 2);
  const phase = async (want) => {
    for (let i = 0; i < 600; i++) {
      const st = await boardingState(game);
      if (st.phase === want) return st;
      await game.pause(60);
    }
    throw new Error(`nástup nie je vo fáze ${want}`);
  };
  let st = await phase('stairs');
  ctx.check(st.kind === (from === 'lon' ? 'bridge' : 'stairs'), `${from}: nástup ${st.kind} (Island a Grónsko majú schody)`);
  await game.pause(700);
  await shot(game, `${from}-schody`);
  st = await phase('stairs');
  await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
  st = await phase('gate');
  await game.tap(st.gate.x, st.gate.y);
  const seen = new Set();
  const snap = async (name, wait) => {
    if (seen.has(name)) return;
    seen.add(name);
    await game.pause(wait);
    await shot(game, `${name}`);
  };
  await drive(game, ctx, { to: 'Hangar', hook: async (scene) => {
    if (scene === 'Takeoff3d') {
      const at = await game.run((R) => R.scene().robotState?.());
      if (at?.live) await snap(at.phase === 'climb' ? `${from}-vzlet-stupanie` : `${from}-vzlet`, 100);
    }
    if (scene === 'Touchdown3d') {
      const at = await game.run((R) => R.scene().robotState?.());
      if (at?.live && !at.cloud) await snap(at.stand?.active ? `${to}-stojisko` : at.state === 'brake' ? `${to}-brzdenie` : `${to}-pristatie`, 600);
    }
    if (scene === 'Landing3d' && (await game.run((R) => R.scene().robotState?.()))?.shown) await snap(`${to}-vlajky`, 1200);
    if (scene === 'Payout3d') await snap(`${to}-vyplata`, 1100);
    return false;
  } });
}

// Glóbus s Reykjavíkom, Nuukom a severnými značkami v troch oknách.
async function globe(game, ctx) {
  for (const location of ['kef', 'goh', 'bts']) {
    await game.goto({}, { ...atlantikSave, location });
    await waitScene(game, 'Map');
    await game.pause(1200);
    await shot(game, `globus-z-${location}`);
  }
  for (const [lon, lat, name] of [[-35, 58, 'sever'], [-10, 55, 'europa']]) {
    await game.run((R, v) => { const s = R.scene(); s.steer.reset(); s.steer.view = { lon: v.lon, lat: v.lat }; }, { lon, lat });
    for (const [w, h] of [[1280, 800], [1600, 720], [1024, 900]]) {
      await game.viewport(w, h);
      await game.pause(900);
      await shot(game, `globus-${name}-${w}x${h}`);
    }
    await game.viewport();
  }
  const s = await game.run(async () => {
    const { renderer } = (await import(new URL('./src/systems/globe.js', location.href).href)).scene3d();
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  });
  ctx.check(s.calls <= 22 && s.triangles <= 62000, `glóbus: ${s.calls} vykreslení, ${s.triangles} trojuholníkov`);
}

export async function atlantik(game, ctx) {
  if (PARTS.includes('letisko')) await airports(game, ctx);
  if (PARTS.includes('let')) for (const [from, to] of [['lon', 'kef'], ['kef', 'goh'], ['goh', 'kef']]) await trip(game, ctx, from, to);
  if (PARTS.includes('globus')) await globe(game, ctx);
  ctx.check(!game.problems.length, `bez chýb: ${game.problems.join(' | ')}`);
}
