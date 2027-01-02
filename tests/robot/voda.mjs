// Voda (W2a): Maldivy. Mólo a budovy na vode, pristátie medzi bójkami so spŕškou, výplata na móle, nástup po lávke,
// vzlet z hladiny, prestávka, hangár so zamknutými suchými lietadlami a glóbus. Rozpočet a vety v každej časti.
// `voda3d` = kontroly (v celom behu); `voda` = aj zábery navyše (súmrak, noc, dážď, tri okná), len --only=voda.
// VODA=letisko,pristatie,vyplata,nastup,vzlet,oddych,hangar,globus = len tieto časti.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, readSave, until as waitFor, waitScene } from './drive.mjs';
import { hangarSpots } from './shop.mjs';
import { boardingState, mapPin } from './play.mjs';
import { atPort, icon, pendingStore } from './pending.mjs';
import { save5 } from './saves.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { pull, startTakeoff, state as takeoffState } from './takeoff3dLook.mjs';
import { advance, hold, put, startLanding, state as landingState, until } from './landing3dLook.mjs';
import { tapPart } from './landing3dParts.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const WINDOWS = [[1280, 800], [1024, 900], [1600, 720]];
const none = { capacity: 0, range: 0, engine: 0 };
const wet = (over = {}) => save5({ saveVersion: 12, location: 'mle', coins: 900, owned: ['zelene', 'hydro'], activePlane: 'hydro', fuel: 3200,
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, hydro: { ...none, range: 1 } }, ...over });

export const wetSave = wet();
let extra = false;   // zábery navyše (scenár voda)

async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS && !extra) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `voda-${name}.png`), await game.screenshot());
}

async function budget(game, ctx, what) {
  const c = await cost(game);
  ctx.check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
}

// Ikona je v px okna, ťuk robota v herných súradniciach plátna (pri inom okne sa líšia).
async function tapIcon(game) {
  const b = await icon(game), r = await game.run((R) => { const c = R.game.canvas.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height }; });
  await game.tap((((b.x0 + b.x1) / 2 - r.x) * 1280) / r.w, (((b.y0 + b.y1) / 2 - r.y) * 800) / r.h);
}

const listen = (game) => game.run(async (R) => { await R.listen(); R.played.length = 0; });
const heard = (game, keys) => game.run((R, k) => k.filter((x) => R.played.includes(x)), keys);

async function port(game, ctx, q, save = wet()) {
  await game.goto(q, save);
  await atPort(game);
  await game.pause(1200);
}

// Čas dňa na tej istej stránke (bez nového načítania): 0 = deň, 0.5 = súmrak, 1 = noc.
const clock = (game, k) => game.run((R, x) => { const d = R.scene().world.day; d.t = x ? d.s.day + d.s.toEvening * x : 0; d.hold = true; d.apply(); }, k);

async function portPart(game, ctx) {
  await port(game, ctx, { stoj: '1' });
  const looks = [['den', 0], ['noc', 1]];
  if (extra) looks.push(['sumrak', 0.5], ['dazd', 0]);
  for (const [what, share] of looks) {
    await clock(game, share);
    if (what === 'dazd') {   // vynútený dážď: počasie mesta v pamäti a letisko znova
      await game.run(async (R) => { await R.load(); R.mods.data.destination('mle').weather = 'rain'; R.scene().scene.restart(); });
      await atPort(game);
    }
    await game.pause(900);
    const own = await game.run((R) => { const w = R.scene().world; return { land: w.land.visible, radar: w.radarBox.visible, place: w.place.water?.level }; });
    ctx.check(!own.land && !own.radar && own.place < 0, `mólo ${what}: bez autobusov, fontán a radaru (${JSON.stringify(own)})`);
    await budget(game, ctx, `mólo ${what}`);
    await shot(game, `molo-${what}`);
  }
}

async function landingPart(game, ctx) {
  await port(game, ctx, { stoj: '1' });
  await game.run((R) => R.load());
  await listen(game);
  await startLanding(game, { from: 'dxb', to: 'mle', plane: 'hydro', extra: { skyTo: 0 } });   // zábery za dňa
  await game.pause(700);
  await hold(game, true);
  const snap = async (name) => { await budget(game, ctx, `pristátie na vode, ${name}`); await shot(game, `pristatie-${name}`); };
  const side = (d) => game.run((R, v) => { Object.assign(R.scene().run, { d: v, vd: 0, side: 1 }); }, d);
  await put(game, -250, 13);
  await advance(game, 60);
  await snap('1-priblizenie');
  await until(game, (s) => s.ask === 'flaps', 'klapky');
  await tapPart(game);
  await until(game, (s) => s.x > -162, 'stred');
  await side(4);
  if ((await until(game, (s) => s.ask === 'gear' || s.out.gear, 'kolesá')).ask) await tapPart(game);
  await until(game, (s) => s.x > -107, 'prah');
  await side(0);
  await advance(game, 420);
  await snap('2-prah');
  await until(game, (s) => s.phase === 'roll', 'dosadnutie');
  await advance(game, 260);
  await snap('3-sprska');
  await advance(game, 900);
  await snap('4-dojazd');
  await advance(game, 900);
  const { lever } = await landingState(game);
  await game.drag(lever.x, lever.y, lever.x, lever.bottom + 40);
  await until(game, (s) => s.state === 'stand', 'zastavenie');
  await advance(game, 1700);
  await new Promise((r) => setTimeout(r, 700));
  await snap('5-mola-s-cislami');
  await hold(game, false);
  const said = await heard(game, ['st_land_steer_water', 'st_stand_water', 'st_land_steer', 'st_stand']);
  ctx.check(said.join() === 'st_land_steer_water,st_stand_water', `vety pri vode: ${said.join(', ')}`);
}

const ready = (game, key) => waitFor(game, (R, k) => R.scene()?.sys.settings.key === k && !!R.scene().robotState().ready, key, key);

async function payoutPart(game, ctx) {
  for (const [what, q] of extra ? [['den', { stoj: '1' }], ['noc', { cas: 'vecer', stoj: '1' }]] : [['den', {}]]) {
    await game.goto(q, wet({ due: { from: 'dxb', to: 'mle', passengers: 8, smiles: 4, stars: 3 } }));
    await ready(game, 'Payout3d');
    await game.pause(1100);
    const at = await game.run((R) => R.scene().robotState());
    ctx.check(at.piles?.length > 0, `výplata na móle ${what}: ${at.piles?.length} kôpky mincí`);
    await budget(game, ctx, `výplata na móle ${what}`);
    await shot(game, `vyplata-${what}`);
  }
}

async function boardingPhase(game, phase) {
  for (let i = 0; i < 1200; i++) {
    const s = await boardingState(game);
    if (s.phase === phase) return s;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`nástup nie je vo fáze ${phase}`);
}

async function boarding(game, ctx, q, what) {
  await game.run((R, r) => { Object.entries(r).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); },
    pendingStore({ from: 'mle', to: 'dxb', plane: 'hydro', capacity: 8 }));
  await game.goto(q, wet());
  await atPort(game);
  await listen(game);
  await tapIcon(game);
  const st = await boardingPhase(game, 'stairs');
  await game.pause(700);
  await shot(game, `nastup-${what}-1-lavka`);
  await budget(game, ctx, `nástup ${what}, lávka`);
  return st;
}

async function boardingPart(game, ctx) {
  const st = await boarding(game, ctx, {}, 'den');
  ctx.check(st.kind === 'gangway', `k hydroplánu vedie lávka (${st.kind})`);
  await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
  const gate = (await boardingPhase(game, 'gate')).gate;
  await game.pause(500);
  await shot(game, 'nastup-den-2-brana');
  await game.tap(gate.x, gate.y);
  await boardingPhase(game, 'walk');
  await game.pause(3500);
  await budget(game, ctx, 'nástup, chôdza po móle');
  await shot(game, 'nastup-den-3-chodza');
  const said = await heard(game, ['st_boarding_water', 'boarding']);
  ctx.check(said[0] === 'st_boarding_water', `veta pri lávke: ${said.join(', ')}`);
  if (!extra) return;
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    await boarding(game, ctx, {}, `okno-${w}`);
    await port(game, ctx, {});
    await shot(game, `molo-okno-${w}`);
  }
  await game.viewport();
  await boarding(game, ctx, { cas: 'vecer', stoj: '1' }, 'noc');
}

async function takeoffPart(game, ctx) {
  await port(game, ctx, { stoj: '1' });
  await game.run((R) => R.load());
  await startTakeoff(game, { from: 'mle', to: 'dxb', plane: 'hydro' });
  await game.pause(500);
  await shot(game, 'vzlet-1-start');
  await hold(game, true);
  await pull(game);
  for (let i = 0; i < 400 && !((await takeoffState(game))?.phase === 'run' && (await takeoffState(game)).x > -8); i++) await advance(game, 33);
  await shot(game, 'vzlet-2-pena');
  await budget(game, ctx, 'vzlet z vody');
  for (let i = 0; i < 100 && (await takeoffState(game))?.y < 4; i++) await advance(game, 33);
  await shot(game, 'vzlet-3-hore');
  await hold(game, false);
}

async function restPart(game, ctx) {
  await port(game, ctx, {});
  await game.run((R) => { R.scene().scene.start('Rest'); });
  await ready(game, 'Rest3d');
  await game.pause(1500);
  await budget(game, ctx, 'prestávka na vode');
  await shot(game, 'prestavka');
}

async function hangarPart(game, ctx) {
  await port(game, ctx, {});
  await game.run((R) => { R.scene().scene.start('Hangar'); });
  await waitScene(game, 'Hangar');
  await game.pause(900);
  await listen(game);
  await shot(game, 'hangar');
  const spots = () => game.run((R) => R.scene().robotState());
  for (const id of ['zelene', 'modre']) {
    const card = (await spots()).cards[id];
    await game.tap(card.x, card.y);
    await game.pause(600);
  }
  const s = await readSave(game), said = await heard(game, ['st_water_only']), now = await spots();
  ctx.check(s.coins === 900 && s.activePlane === 'hydro' && s.owned.length === 2 && now.look === null && said.length === 1,
    `suché lietadlá na vode: mince ${s.coins}, aktívne ${s.activePlane}, zaznelo ${said}, prezeranie ${now.look}`);
  const dry = await game.run(() => document.querySelectorAll('#hangar .card.dry .wave').length);
  ctx.check(dry === 3, `tri suché karty majú vlnku (${dry})`);
  await shot(game, 'hangar-tuknute');
}

async function globePart(game, ctx) {
  const states = [
    ['bez-hydroplanu', { location: 'bts', owned: ['zelene'], activePlane: 'zelene', planes: { zelene: { capacity: 0, range: 5, engine: 0 } } }, 'locked', 'need_water'],
    ['v-hangari', { location: 'dxb', activePlane: 'zelene' }, 'locked', 'use_hydro'],
    ['s-hydroplanom', { location: 'dxb' }, 'open', null],
  ];
  await game.goto({}, wet(states[0][1]));
  for (const [what, over, want, say] of states) {
    if (what !== states[0][0]) {   // ďalší stav na tej istej stránke: save v pamäti a glóbus znova
      await game.run((R, s) => { Object.assign(R.mods.save.get(), s); R.scene().scene.restart(); }, wet(over));
    }
    await waitScene(game, 'Map');
    await game.pause(1200);
    await game.run(async (R) => { await R.listen(); const c = R.scene().steer; c.reset(); c.view = { lon: 73.5, lat: 8 }; c.z = R.scene().cfg.zoom.open; });
    await game.pause(700);
    await listen(game);
    const at = await mapPin(game, 'mle');
    await shot(game, `globus-${what}`);
    if (say) { await game.tap(at.x, at.y); await game.pause(900); }
    const said = await heard(game, ['need_water', 'use_hydro', 'need_hydro']);
    ctx.check(at.state === want && said.join() === (say || ''), `Maldivy ${what}: ${at.state}, zaznelo ${said.join(', ') || 'nič'}`);
  }
}

// Bez 3D (volá scenár bez-3d): mapa sa na vode otvorí, starý hangár nepustí suché lietadlo a z vody sa dá odletieť.
export async function waterFlat(game, ctx) {
  await game.run((R) => {
    const s = R.mods.save.get();
    Object.assign(s, { location: 'mle', activePlane: 'hydro', coins: 5000, fuel: 3200 });
    s.planes.hydro.range = 1;   // na let do Dubaja (3000 km)
    R.mods.save.save();
    R.scene().scene.start('Hangar');
  });
  await waitScene(game, 'Hangar');
  await game.pause(800);
  await listen(game);
  const cards = await hangarSpots(game);
  for (const id of ['zelene', 'modre']) {
    await game.tap(cards[id].x, cards[id].y);
    await game.pause(700);
  }
  const s = await readSave(game), said = await heard(game, ['st_water_only']);
  ctx.check(s.activePlane === 'hydro' && s.coins === 5000 && !s.owned.includes('modre') && said.length > 0,
    `bez 3D na vode starý hangár nepustí suché lietadlo (aktívne ${s.activePlane}, mince ${s.coins}, vlastnené ${s.owned})`);
  await shot(game, 'bez3d-hangar');
  await drive(game, ctx, { to: 'Map' });
  ctx.to = 'dxb';
  await drive(game, ctx, { to: 'Airport' });
  ctx.check(ctx.entries.Airport.data.from === 'mle' && ctx.entries.Airport.data.to === 'dxb', `bez 3D sa z vody dá odletieť (${ctx.entries.Airport.data.from} → ${ctx.entries.Airport.data.to})`);
  await game.tap(70, 70);
  await waitScene(game, 'Map', 15000);
}

const PARTS = { letisko: portPart, pristatie: landingPart, vyplata: payoutPart, nastup: boardingPart, vzlet: takeoffPart, oddych: restPart, hangar: hangarPart, globus: globePart };

export async function voda3d(game, ctx) {
  const only = (process.env.VODA || '').split(',').filter(Boolean);
  await atPort(game);
  for (const [name, part] of Object.entries(PARTS)) if (!only.length || only.includes(name)) await part(game, ctx);
}

export async function voda(game, ctx) {
  extra = true;
  await voda3d(game, ctx);
}
