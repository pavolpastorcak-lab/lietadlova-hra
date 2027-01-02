// Jazerá (W3): Bled a Loch Ness. Letisko na vode na skutočnom jazere, Nessie, dážď a kvíz na Loch Ness,
// nástup na Blede po slovinsky, rozpočet vykreslenia. `jazera3d` = krátke kontroly v celom behu;
// `jazera` = aj zábery (čas dňa, tri okná, vzlet, výplata, hangár, album, glóbus), len --only=jazera.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until as waitFor, waitScene } from './drive.mjs';
import { boardingState, mapPin } from './play.mjs';
import { atPort, icon, pendingStore } from './pending.mjs';
import { save5 } from './saves.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { pull, startTakeoff, state as takeoffState } from './takeoff3dLook.mjs';
import { advance, hold, put, startLanding, state as landingState, until } from './landing3dLook.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const WINDOWS = [[1280, 800], [1024, 900], [1600, 720]];
export const lake = (at, over = {}) => save5({ saveVersion: 12, location: at, coins: 900, owned: ['zelene', 'hydro'], activePlane: 'hydro', fuel: 3200,
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, hydro: { capacity: 0, range: 1, engine: 0 } }, ...over });

export const lakeSave = lake('bled');
let extra = false, prefix = 'jazera';
/** Fjordy (fjordy.mjs) používajú tie isté pomôcky so svojím menom záberov. */
export const setup = (name, more = extra) => { prefix = name; extra = more; };

export async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS && !extra) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${prefix}-${name}.png`), await game.screenshot());
}

export async function budget(game, ctx, what) {
  const c = await cost(game);
  ctx.check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
}

export const listen = (game) => game.run(async (R) => { await R.listen(); R.played.length = 0; });
export const heard = (game, keys) => game.run((R, k) => R.played.filter((x) => k.includes(x)), keys);
export const ready = (game, key) => waitFor(game, (R, k) => R.scene()?.sys.settings.key === k && !!R.scene().robotState().ready, key, key);
export const clock = (game, k) => game.run((R, x) => { const d = R.scene().world.day; d.t = x ? d.s.day + d.s.toEvening * x : 0; d.hold = true; d.apply(); }, k);

export async function port(game, ctx, at) {
  await game.goto({ stoj: '1' }, lake(at));
  await atPort(game);
  await game.pause(1200);
}

// Iné jazero na tej istej stránke: save v pamäti a letisko znova.
export async function move(game, at) {
  await game.run((R, id) => { R.mods.save.get().location = id; R.scene().scene.restart(); }, at);
  await atPort(game);
  await game.pause(900);
}

export const scenery = (game) => game.run((R) => {
  const w = R.scene().world;
  return { land: w.land.visible, radar: w.radarBox.visible, level: w.place.water?.level, nessie: !!w.creature?.visible };
});

// Vynorí Nessie natrvalo (inak ju treba čakať `everySec` sekúnd).
export const summon = (game) => game.run((R) => { Object.assign(R.scene().world.place.water.creature, { everySec: 1e6, upSec: 1e6 }); });

export async function pier(game, ctx, at) {
  const own = await scenery(game);
  ctx.check(!own.land && !own.radar && own.level < 0 && (!['bled', 'gei'].includes(at) || !own.nessie), `${at}: letisko na vode bez autobusov a radaru (${JSON.stringify(own)})`);
  await budget(game, ctx, `${at}, mólo za dňa`);
  await shot(game, `${at}-den`);
  if (extra) {
    for (const [what, share] of [['sumrak', 0.5], ['noc', 1]]) {
      await clock(game, share);
      await game.pause(700);
      await budget(game, ctx, `${at}, mólo ${what}`);
      await shot(game, `${at}-${what}`);
    }
    await clock(game, 0);
  }
}

async function nessie(game, ctx) {
  await summon(game);
  await game.pause(3500);   // vynorenie trvá 2,5 s
  ctx.check((await scenery(game)).nessie, 'Nessie sa vynorí');
  await budget(game, ctx, 'Nessie vynorená');
  await shot(game, 'ness-nessie');
  await clock(game, 1);
  await game.pause(400);
  ctx.check((await scenery(game)).nessie, 'aj v noci Nessie vykukuje');
  await shot(game, 'ness-nessie-noc');
  await clock(game, 0);
}

async function rainLanding(game, ctx) {
  await game.run((R) => R.load());
  await startLanding(game, { from: 'lon', to: 'ness', plane: 'hydro', extra: { skyTo: 0 } });
  await game.pause(500);
  await hold(game, true);
  await put(game, -250, 13);
  await advance(game, 60);
  const wet = await game.run((R) => { const w = R.scene().world; return { rain: !!w.precip?.mesh.visible, nessie: !!w.creature?.visible }; });
  ctx.check(wet.rain && !wet.nessie, `pristátie na Loch Ness: prší, Nessie počas letu nie (${JSON.stringify(wet)})`);
  await budget(game, ctx, 'pristátie na Loch Ness v daždi');
  await shot(game, 'ness-pristatie');
  await hold(game, false);
}

async function quiz(game, ctx) {
  await listen(game);
  await game.run((R) => { const s = R.scene(); s.live = false; s.scene.start('Landing3d', { from: 'lon', to: 'ness', passengers: 8, smiles: 3, stars: 2, skyTo: 0 }); });
  await waitFor(game, (R) => R.scene()?.sys.settings.key === 'Landing3d' && !!R.scene().robotState().shown && !!R.scene().robotState().ready, null, 'vlajky');
  await game.pause(500);
  let s = await game.run((R) => R.scene().robotState());
  ctx.check(s.ask && s.raining && s.flags.length === 4 && s.flags.every((f) => f.right || f.key !== 'flag_gb'),
    `kvíz na Loch Ness: ${s.flags.map((f) => f.key).join(', ')}, prší ${s.raining}`);
  await budget(game, ctx, 'kvíz na Loch Ness');
  await shot(game, 'ness-kviz');
  const right = s.flags.find((f) => f.right);
  await game.tap(right.x, right.y);
  await game.pause(900);
  s = await game.run((R) => R.scene().robotState());
  ctx.check(right.key === 'flag_gb_sct' && s.done && s.label === 'Scotland', `správna škótska vlajka, názov ${s.label}`);
  await shot(game, 'ness-kviz-spravne');
}

export async function boardingPhase(game, phase) {
  for (let i = 0; i < 1200; i++) {
    const s = await boardingState(game);
    if (s.phase === phase) return s;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`nástup nie je vo fáze ${phase}`);
}

async function boarding(game, ctx) {
  await game.run((R, r) => { Object.entries(r).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); },
    pendingStore({ from: 'bled', to: 'ist', plane: 'hydro', capacity: 8 }));   // Dubaj je z Bledu mimo doletu
  await game.goto({}, lake('bled'));
  await atPort(game);
  await listen(game);
  const b = await icon(game), r = await game.run((R) => { const c = R.game.canvas.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height }; });
  await game.tap((((b.x0 + b.x1) / 2 - r.x) * 1280) / r.w, (((b.y0 + b.y1) / 2 - r.y) * 800) / r.h);
  const st = await boardingPhase(game, 'stairs');
  await waitFor(game, (R) => R.played.includes('st_boarding_water_sl'), null, 'slovinská veta pri lávke', 15000);
  const said = await heard(game, ['st_boarding_water', 'st_boarding_water_sl', 'st_boarding', 'st_boarding_en']);
  ctx.check(st.kind === 'gangway' && said.join() === 'st_boarding_water,st_boarding_water_sl', `nástup na Blede: ${st.kind}, ${said.join(', ')}`);
  await budget(game, ctx, 'nástup na Blede');
  await shot(game, 'bled-nastup-1');
  if (!extra) return;
  await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
  const gate = (await boardingPhase(game, 'gate')).gate;
  await game.tap(gate.x, gate.y);
  await boardingPhase(game, 'walk');
  await game.pause(3500);
  await shot(game, 'bled-nastup-2-chodza');
}

async function windows(game, ctx) {
  for (const at of ['bled', 'ness']) {
    await port(game, ctx, at);
    if (at === 'ness') { await summon(game); await game.pause(3000); }
    for (const [w, h] of WINDOWS.slice(1)) {
      await game.viewport(w, h);
      await game.pause(700);
      await shot(game, `${at}-okno-${w}`);
    }
    await game.viewport(1280, 800);
  }
}

async function takeoff(game, ctx) {
  await port(game, ctx, 'bled');
  await game.run((R) => R.load());
  await startTakeoff(game, { from: 'bled', to: 'ist', plane: 'hydro' });
  await game.pause(500);
  await shot(game, 'bled-vzlet-1');
  await hold(game, true);
  await pull(game);
  for (let i = 0; i < 400 && !((await takeoffState(game))?.phase === 'run' && (await takeoffState(game)).x > -8); i++) await advance(game, 33);
  await budget(game, ctx, 'vzlet z Bledu');
  await shot(game, 'bled-vzlet-2');
  for (let i = 0; i < 100 && (await takeoffState(game))?.y < 4; i++) await advance(game, 33);
  await shot(game, 'bled-vzlet-3');
  await hold(game, false);
}

async function landingBled(game, ctx) {
  await port(game, ctx, 'bled');
  await game.run((R) => R.load());
  await startLanding(game, { from: 'dxb', to: 'bled', plane: 'hydro', extra: { skyTo: 0 } });
  await game.pause(500);
  await hold(game, true);
  await put(game, -250, 13);
  await advance(game, 60);
  await budget(game, ctx, 'pristátie na Blede');
  await shot(game, 'bled-pristatie-1');
  await put(game, -100, 5);
  await advance(game, 600);
  await shot(game, 'bled-pristatie-2');
  await hold(game, false);
  await landingState(game);
}

async function payout(game, ctx) {
  for (const [at, what, q] of [['bled', 'den', { stoj: '1' }], ['ness', 'noc', { cas: 'vecer', stoj: '1' }]]) {
    await game.goto(q, lake(at, { due: { from: 'dxb', to: at, passengers: 8, smiles: 4, stars: 3 } }));
    await ready(game, 'Payout3d');
    await game.pause(1100);
    await budget(game, ctx, `výplata ${at} ${what}`);
    await shot(game, `${at}-vyplata-${what}`);
  }
}

async function hangar(game, ctx) {
  for (const at of ['bled', 'ness']) {
    await port(game, ctx, at);
    await game.run((R) => { R.scene().scene.start('Hangar'); });
    await waitScene(game, 'Hangar');
    await game.pause(900);
    await budget(game, ctx, `hangár ${at}`);
    await shot(game, `${at}-hangar`);
  }
}

async function album(game, ctx) {
  await game.goto({ stoj: '1' }, lake('bled', { album: { visits: { bled: 6, ness: 2 }, kept: {} } }));
  await atPort(game);
  await game.run((R) => { R.scene().scene.start('Album'); });
  await ready(game, 'Album');
  await game.pause(900);
  for (let page = 1; page < 3; page++) {
    const next = (await game.run((R) => R.scene().robotState())).arrows.find((a) => a.dir === 1);
    await game.tap(next.x, next.y);
    await game.pause(500);
  }
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    await game.pause(500);
    await shot(game, `album-${w}x${h}`);
  }
  await game.viewport(1280, 800);
  await game.pause(400);
  await listen(game);
  const s = await game.run((R) => R.scene().robotState());
  ctx.check(s.page === 2 && s.cells.map((c) => c.city).join() === 'bled,ness,baj,gei,vik,van', `album strana 3: ${s.cells.map((c) => c.city).join(', ')}`);
  for (const c of s.cells.slice(0, 2)) {
    await game.tap(c.x, c.y);
    await game.pause(900);
    await shot(game, `album-${c.city}-zblizka`);
    await game.tap(1150, 400);
    await game.pause(400);
  }
  const said = await heard(game, ['sou_bled', 'sou_ness']);
  ctx.check(said.join() === 'sou_bled,sou_ness', `vety suvenírov: ${said.join(', ')}`);
}

async function globe(game, ctx) {
  await game.goto({}, lake('tun'));
  await waitScene(game, 'Map');
  await game.pause(1200);
  await game.run((R) => { const s = R.scene(); R.picked = []; s.pick = (i) => R.picked.push(s.cities[i].id); const c = s.steer; c.reset(); c.view = { lon: 15.6, lat: 47.2 }; c.z = s.cfg.zoom.max; });
  await game.pause(900);
  await shot(game, 'globus');
  for (const id of ['bled', 'bts']) {
    await game.run((R) => { R.picked = []; });
    const pin = await mapPin(game, id);
    await game.tap(pin.x, pin.y);
    await game.pause(900);
    const got = await game.run((R) => R.picked.join());
    ctx.check(pin.level > 0 && got === id, `glóbus: ťuk na ${id} (úroveň ${pin.level}) vybral ${got || 'nič'}`);
  }
}

export async function jazera3d(game, ctx) {
  setup('jazera');
  await atPort(game);
  await game.pause(900);
  await pier(game, ctx, 'bled');
  await move(game, 'ness');
  await pier(game, ctx, 'ness');
  await nessie(game, ctx);
  await rainLanding(game, ctx);
  await quiz(game, ctx);
  await boarding(game, ctx);
}

export async function jazera(game, ctx) {
  extra = true;
  await jazera3d(game, ctx);
  for (const part of [windows, takeoff, landingBled, payout, hangar, album, globe]) await part(game, ctx);
}
