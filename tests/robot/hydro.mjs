// Hydroplán (W1): karta v hangári (zamknutá, kúpa), obrázky z kódu, letisko, nástup schodmi aj pri postavenom rukáve,
// vzlet, let, pristátie, výplata a glóbus s Maldivami, k tomu rozpočet večer v daždi a v snehu. Len --only=hydroplan;
// s ROBOT_SHOTS=1 ukladá out/hydro-*.png. HYDRO=hangar,letisko,nastup,let,pristatie,vyplata,globus = len tieto časti.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, readSave, until as waitFor, waitScene } from './drive.mjs';
import { hangarSpots } from './shop.mjs';
import { boardingState, mapPin } from './play.mjs';
import { atPort, goHome, pendingStore, tapIcon } from './pending.mjs';
import { save5 } from './saves.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { withBridge } from './boarding.mjs';
import { pull, startTakeoff, state as takeoffState } from './takeoff3dLook.mjs';
import { inFlight, pose, startFlight } from './flight3dLook.mjs';
import { advance, hold, put, startLanding, state as landingState, until } from './landing3dLook.mjs';
import { tapPart } from './landing3dParts.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const WINDOWS = [[1280, 800], [1024, 900], [1600, 720]];
const none = { capacity: 0, range: 0, engine: 0 };
const three = { zelene: { capacity: 0, range: 3, engine: 0 }, modre: { ...none }, cervene: { ...none } };
const poor = save5({ coins: 30, planes: three, owned: ['zelene', 'modre', 'cervene'], fuel: 1500 });
const mine = (over = {}) => save5({ coins: 900, planes: { ...three, hydro: { ...none } }, owned: ['zelene', 'modre', 'cervene', 'hydro'], activePlane: 'hydro', fuel: 2600, ...over });

export const hydroSave = poor;

async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `hydro-${name}.png`), await game.screenshot());
}

async function budget(game, ctx, what) {
  const c = await cost(game);
  ctx.check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
}

const hangarState = (game) => game.run((R) => R.scene().robotState());
async function toHangar(game, save) {
  await game.goto({}, save);
  await atPort(game);
  await game.run((R) => { R.scene().scene.start('Hangar'); });
  await waitScene(game, 'Hangar');
  await game.pause(900);
}
const tapSpot = async (game, pick) => { const p = pick(await hangarState(game)); await game.tap(p.x, p.y); await game.pause(1200); };

// Dotykové plochy hangára v px okna a prekryvy medzi nimi (domov, mince, karty, panely).
const boxes = (game) => game.run(() => [...document.querySelectorAll('#hangar .card, #hangar .home, #hangar .coins, #hangar .panel, #hangar .buy, #hangar .gate')]
  .filter((n) => n.offsetParent !== null && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden')
  .map((n) => { const r = n.getBoundingClientRect(); return { what: n.classList.contains('card') ? 'karta' : n.className, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; })
  .filter((b) => b.w && b.h));
const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

async function layout(game, ctx, name, [w, h]) {
  const list = await boxes(game), cards = list.filter((b) => b.what === 'karta');
  const bad = list.flatMap((a, i) => list.slice(i + 1).filter((b) => meet(a, b)).map((b) => `${a.what}×${b.what}`));
  const out = list.filter((b) => b.x < 0 || b.y < 0 || b.x + b.w > w || b.y + b.h > h).map((b) => b.what);
  ctx.check(!bad.length && !out.length && cards.length === 4, `${name} ${w}×${h}: 4 karty po ${cards[0]?.w}×${cards[0]?.h} px, nič sa neprekrýva ani netrčí ${bad.concat(out).join(', ')}`);
}

async function hangarPart(game, ctx) {
  const art = await game.run((R) => ['side', 'air', 'top'].map((k) => R.game.textures.exists(`plane_hydro_${k}`)));
  ctx.check(art.every(Boolean), `obrázky hydroplánu kreslené kódom vznikli (side, air, top): ${art}`);
  if (process.env.ROBOT_SHOTS) {
    const urls = await game.run((R) => ['side', 'air', 'top'].map((k) => R.game.textures.get(`plane_hydro_${k}`).getSourceImage().toDataURL()));
    mkdirSync(OUT, { recursive: true });
    ['side', 'air', 'top'].forEach((k, i) => writeFileSync(join(OUT, `hydro-obrazok-${k}.png`), Buffer.from(urls[i].split(',')[1], 'base64')));
  }
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    await toHangar(game, poor);
    await layout(game, ctx, 'hangár s tromi lietadlami', [w, h]);
    await shot(game, `hangar-malo-minci-${w}`);
    await tapSpot(game, (s) => s.cards.hydro);
    const s = await hangarState(game);
    ctx.check(s.look === 'hydro' && s.buy?.price === 5000, `zamknutý hydroplán: ukazuje ${s.shown}, cena ${s.buy?.price}`);
    await budget(game, ctx, `hangár, prezretie hydroplánu ${w}×${h}`);
    await shot(game, `hangar-zamknuty-${w}`);
  }
  await game.viewport();
  await toHangar(game, { ...poor, coins: 6000 });
  await tapSpot(game, (s) => s.cards.hydro);
  const p = (await hangarState(game)).buy;
  await game.tap(p.x, p.y);
  await game.tap(p.x, p.y);   // dvojťuk: kúpiť sa smie len raz
  await game.pause(2000);
  await shot(game, 'hangar-kupeny');
  const s = await readSave(game);
  ctx.check(s.coins === 1000 && s.activePlane === 'hydro' && s.owned.length === 4 && s.fuel === 2600, `kúpa za 5000: mince ${s.coins}, aktívne ${s.activePlane}, palivo ${s.fuel}`);
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    await toHangar(game, mine());
    await layout(game, ctx, 'hangár so štyrmi lietadlami', [w, h]);
    await shot(game, `hangar-styri-${w}`);
  }
  await game.viewport();
}

async function portPart(game, ctx) {
  for (const [what, q, save] of [
    ['den', {}, mine()], ['noc', { cas: 'vecer', stoj: '1' }, mine()],
    ['noc-dazd-londyn', { cas: 'vecer', stoj: '1' }, mine({ location: 'lon' })],
    ['noc-sneh', { cas: 'vecer', stoj: '1', season: 'xmas' }, mine()],
  ]) {
    await game.goto(q, save);
    await atPort(game);
    await game.pause(1500);
    await budget(game, ctx, `letisko ${what}`);
    await shot(game, `letisko-${what}`);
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

async function boardingPart(game, ctx) {
  for (const [what, from, q, save] of [
    ['doma-rukav', 'bts', {}, withBridge(mine())],
    ['pariz', 'par', {}, mine({ location: 'par' })],
    ['doma-noc-sneh', 'bts', { cas: 'vecer', stoj: '1', season: 'xmas' }, withBridge(mine())],
  ]) {
    await game.goto(q, save);
    await game.run((R, r) => { Object.entries(r).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); },
      pendingStore({ from, to: from === 'bts' ? 'lon' : 'bts', plane: 'hydro', capacity: 8 }));
    await game.goto(q);
    await atPort(game);
    await tapIcon(game);
    const st = await boardingPhase(game, 'stairs');
    await game.pause(700);
    await shot(game, `nastup-${what}-1-schody`);
    await budget(game, ctx, `nástup ${what}, schody`);
    await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
    const gate = (await boardingPhase(game, 'gate')).gate;
    await game.pause(500);
    await shot(game, `nastup-${what}-2-brana`);
    await game.tap(gate.x, gate.y);
    await boardingPhase(game, 'walk');
    await game.pause(3500);
    await budget(game, ctx, `nástup ${what}, chôdza`);
    await shot(game, `nastup-${what}-3-chodza`);
    ctx.check(true, `nástup ${what}: hydroplán nastúpil schodmi`);
  }
}

async function flightPart(game, ctx) {
  for (const [what, from, q] of [['den', 'bts', { season: 'none' }], ['noc-dazd', 'sto', { cas: 'vecer', stoj: '1' }], ['noc-sneh', 'bts', { cas: 'vecer', stoj: '1', season: 'xmas' }]]) {
    await game.goto(q, mine());
    await atPort(game);
    await game.run((R) => R.load());
    await startTakeoff(game, { from, plane: 'hydro' });
    await game.pause(500);
    await shot(game, `vzlet-${what}-1-start`);
    await hold(game, true);
    await pull(game);
    for (let i = 0; i < 400 && !((await takeoffState(game))?.phase === 'run' && (await takeoffState(game)).x > -8); i++) await advance(game, 33);
    await shot(game, `vzlet-${what}-2-nos-hore`);
    await budget(game, ctx, `vzlet ${what}`);
    for (let i = 0; i < 100 && (await takeoffState(game))?.y < 4; i++) await advance(game, 33);
    await shot(game, `vzlet-${what}-3-hore`);
    await hold(game, false);
  }
  await game.goto({}, mine());
  await atPort(game);
  await startFlight(game, { to: 'zur', plane: 'hydro' });
  await pose(game, { share: 0.2 });
  await budget(game, ctx, 'let zboku');
  await shot(game, 'let-zboku-den');
  await startFlight(game, { from: 'sto', to: 'lon', plane: 'hydro' });
  await pose(game, { share: 0.7 });
  await budget(game, ctx, 'let zboku večer');
  await shot(game, 'let-zboku-vecer');
  await startFlight(game, { to: 'zur', plane: 'hydro', mid: true });
  await inFlight(game);
  await game.down(520, 380);
  await game.move(560, 420);
  for (let i = 0; i < 600 && await game.run((R) => R.scene().mid.phase) !== 'play'; i++) await game.pause(50);
  await game.pause(1500);
  await budget(game, ctx, 'let zozadu');
  await shot(game, 'let-zozadu');
  await game.up();
}

async function landingPart(game, ctx) {
  for (const [what, o, q] of [['den', { to: 'zur' }, {}], ['noc-dazd', { from: 'dxb', to: 'sto' }, {}], ['noc-sneh', { from: 'dxb', to: 'bts' }, { season: 'xmas' }]]) {
    await game.goto(q, mine());
    await atPort(game);
    await game.run((R) => R.load());
    await startLanding(game, { ...o, plane: 'hydro' });
    await game.pause(700);
    await hold(game, true);
    const snap = async (name) => { await budget(game, ctx, `pristátie ${what} ${name}`); await shot(game, `pristatie-${what}-${name}`); };
    const side = (d) => game.run((R, v) => { Object.assign(R.scene().run, { d: v, vd: 0, side: 1 }); }, d);
    await put(game, -250, 13);
    await advance(game, 60);
    await snap('1-daleko');
    await until(game, (s) => s.ask === 'flaps', 'klapky');
    await tapPart(game);
    await until(game, (s) => s.x > -162, 'stred');
    await side(5);
    if ((await until(game, (s) => s.ask === 'gear' || s.out.gear, 'kolesá')).ask) await tapPart(game);
    await until(game, (s) => s.x > -107, 'prah');
    await side(1);
    await advance(game, 420);
    await snap('2-prah');
    await until(game, (s) => s.phase === 'roll', 'dosadnutie');
    await advance(game, 200);
    await snap('3-dosadnutie');
    await advance(game, 1400);
    const { lever } = await landingState(game);
    await game.drag(lever.x, lever.y, lever.x, lever.bottom + 40);
    await until(game, (s) => s.state === 'stand', 'zastavenie');
    await advance(game, 1700);
    await new Promise((r) => setTimeout(r, 700));
    await snap('4-stojiska');
    await hold(game, false);
  }
}

const ready = (game, key) => waitFor(game, (R, k) => R.scene()?.sys.settings.key === k && !!R.scene().robotState().ready, key, key);

async function payoutPart(game, ctx) {
  for (const [what, q] of [['den', {}], ['noc', { cas: 'vecer', stoj: '1' }]]) {
    await game.goto(q, mine({ saveVersion: 11, location: 'dxb', due: { from: 'bts', to: 'dxb', passengers: 8, smiles: 4, stars: 3 } }));
    await ready(game, 'Payout3d');
    await game.pause(1100);
    const at = await game.run((R) => R.scene().robotState());
    ctx.check(at.piles?.length > 0, `výplata ${what}: ${at.piles?.length} kôpky mincí, ${JSON.stringify(at.show)}`);
    await budget(game, ctx, `výplata ${what}`);
    await shot(game, `vyplata-${what}`);
  }
}

async function globePart(game, ctx) {
  for (const [what, save] of [['s-hydroplanom', mine({ location: 'sll' })], ['bez-hydroplanu', { ...poor, location: 'sll' }]]) {
    await game.goto({}, save);
    await waitScene(game, 'Map');
    await game.pause(1200);
    await shot(game, `globus-${what}`);
    await game.run(async (R) => { await R.listen(); const c = R.scene().steer; c.reset(); c.view = { lon: 73.5, lat: 8 }; c.z = R.scene().cfg.zoom.open; });
    await game.pause(700);
    await game.run((R) => { R.played.length = 0; });
    const at = await mapPin(game, 'mle');
    await game.tap(at.x, at.y);
    await game.pause(900);
    const heard = await game.run((R) => R.played.filter((k) => k.startsWith('need')));
    ctx.check(at.state === 'locked' && (await game.snap()).scene !== 'Airport' && (what === 'bez-hydroplanu' ? heard.includes('need_hydro') : !heard.length),
      `Maldivy ${what}: ${at.state}, zaznelo ${heard.join(', ') || 'nič'}`);
    await shot(game, `globus-${what}-maldivy`);
  }
}

const PARTS = { hangar: hangarPart, letisko: portPart, nastup: boardingPart, let: flightPart, pristatie: landingPart, vyplata: payoutPart, globus: globePart };

export async function hydroplan(game, ctx) {
  const only = (process.env.HYDRO || '').split(',').filter(Boolean);
  await atPort(game);
  for (const [name, part] of Object.entries(PARTS)) if (!only.length || only.includes(name)) await part(game, ctx);
}

// Bez 3D (volá scenár bez-3d, stojí v starom hangári po odchode na mapu): kúpa hydroplánu a celý let s obrázkami z kódu.
export async function hydroFlat(game, ctx) {
  await game.run((R) => { R.scene().scene.start('Hangar'); });
  await waitScene(game, 'Hangar');
  await game.run((R) => { R.mods.save.get().coins = 6000; R.mods.save.save(); R.scene().scene.restart(); });
  await game.pause(800);
  const card = (await hangarSpots(game)).hydro;
  await game.tap(card.x, card.y);
  await game.pause(1800);
  const bought = await readSave(game);
  ctx.check(bought.activePlane === 'hydro' && bought.coins === 1000, `bez 3D sa hydroplán kúpi v starom hangári (mince ${bought.coins}, aktívne ${bought.activePlane})`);
  await shot(game, 'bez3d-hangar');
  await drive(game, ctx, { to: 'Map' });
  ctx.to = 'lon';
  const taken = new Set();
  await drive(game, ctx, {
    to: 'Hangar',
    hook: async (name) => {
      if (process.env.ROBOT_SHOTS && !taken.has(name)) { taken.add(name); await game.pause(1200); await shot(game, `bez3d-${name}`); }
      return false;
    },
  });
  const flown = await readSave(game);
  ctx.check(flown.location === 'lon' && flown.activePlane === 'hydro' && !flown.due, `bez 3D hydroplán doletel a dostal výplatu (${flown.location}, mince ${flown.coins})`);
  await drive(game, ctx, { to: 'Map' });
}
