// Vancouver a Bajkal (W5): mesto s mrakodrapmi za jazerom, veľryba v daždi, drevená dedinka a tulene, glóbus
// s ponukou New Yorku. `mesta3d` = krátke kontroly v celom behu; `mesta` = aj prílety, nástup, pristátie, výplata,
// hangár, album, glóbus a zábery, len --only=mesta.
import { until as waitFor, waitScene } from './drive.mjs';
import { boardingState, mapPin } from './play.mjs';
import { atPort, icon, pendingStore } from './pending.mjs';
import { advance, hold, put, startLanding, state as landingState } from './landing3dLook.mjs';
import { boardingPhase, budget, clock, heard, lake, listen, move, pier, port, ready, scenery, setup, shot, summon } from './jazera.mjs';
import { arrive } from './fjordy.mjs';

const WINDOWS = [[1280, 800], [1024, 900], [1600, 720]];
const BIG = { hydro: { capacity: 0, range: 2, engine: 0 }, zelene: { capacity: 0, range: 3, engine: 0 } };   // nádrž 4000
export const citySave = lake('van');
let extra = false;

const rains = (game) => game.run((R) => !!R.scene().world.precip?.mesh.visible);

// Zvieratko sa vynorí a nič nepresiahne strop (vo Vancouveri aj s dažďom).
async function animal(game, ctx, at, name) {
  await summon(game);
  await game.pause(3000);
  ctx.check((await scenery(game)).nessie, `${name} sa vynorí`);
  await budget(game, ctx, `${at}: ${name} hore`);
  await shot(game, `${at}-${name}`);
  if (!extra) return;
  await clock(game, 1);
  await game.pause(700);
  ctx.check((await scenery(game)).nessie, `aj v noci vykukuje ${name}`);
  await budget(game, ctx, `${at}: ${name} v noci`);
  await shot(game, `${at}-${name}-noc`);
  await clock(game, 0);
}

export async function mesta3d(game, ctx) {
  setup('mesta', extra);
  await atPort(game);
  await game.pause(900);
  ctx.check(await rains(game), 'vo Vancouveri prší');
  await pier(game, ctx, 'van');
  await animal(game, ctx, 'van', 'velryba');
  await move(game, 'baj');
  ctx.check(!(await rains(game)), 'na Bajkale neprší');
  await pier(game, ctx, 'baj');
  await animal(game, ctx, 'baj', 'tulen');
}

async function windows(game, ctx) {
  for (const [at, name] of [['van', 'velryba'], ['baj', 'tulen']]) {
    await port(game, ctx, at);
    await summon(game);
    await game.pause(3000);
    for (const [w, h] of WINDOWS.slice(1)) {
      await game.viewport(w, h);
      await game.pause(700);
      await shot(game, `${at}-okno-${w}-${name}`);
    }
    await game.viewport(1280, 800);
    await game.pause(400);
  }
}

// Nástup: po slovensky, vo Vancouveri aj po anglicky (na Bajkale sa po rusky nahrávky nerobili).
async function boarding(game, ctx) {
  for (const [at, to, want] of [['van', 'nyc', 'st_boarding_water,st_boarding_water_en'], ['baj', 'uln', 'st_boarding_water']]) {
    await game.run((R, r) => { Object.entries(r).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); },
      pendingStore({ from: at, to, plane: 'hydro', capacity: 8 }));
    await game.goto({}, lake(at, { planes: BIG, fuel: 4000 }));
    await atPort(game);
    await listen(game);
    const b = await icon(game), r = await game.run((R) => { const c = R.game.canvas.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height }; });
    await game.tap((((b.x0 + b.x1) / 2 - r.x) * 1280) / r.w, (((b.y0 + b.y1) / 2 - r.y) * 800) / r.h);
    const st = await boardingPhase(game, 'stairs');
    if (want.includes('_en')) await waitFor(game, (R) => R.played.includes('st_boarding_water_en'), null, 'anglická veta pri lávke', 15000);
    else await game.pause(4000);
    const said = await heard(game, ['st_boarding_water', 'st_boarding_water_en']);
    ctx.check(st.kind === 'gangway' && said.join() === want, `nástup ${at}: ${st.kind}, ${said.join(', ')}`);
    await budget(game, ctx, `nástup ${at}`);
    await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
    const gate = (await boardingPhase(game, 'gate')).gate;
    await game.tap(gate.x, gate.y);
    await boardingPhase(game, 'walk');
    await game.pause(3500);
    ctx.check(!!(await boardingState(game)), `${at}: cestujúci idú po móle`);
    await shot(game, `${at}-nastup`);
  }
}

async function landing(game, ctx) {
  for (const [at, from, sky, wet] of [['van', 'nyc', 0, true], ['baj', 'uln', 2, false]]) {
    await port(game, ctx, at);
    await game.run((R) => R.load());
    await startLanding(game, { from, to: at, plane: 'hydro', extra: { skyTo: sky } });
    await game.pause(500);
    await hold(game, true);
    await put(game, -300, 16);
    await advance(game, 60);
    ctx.check(await rains(game) === wet, `pristátie ${at}: ${wet ? 'prší' : 'neprší'}`);
    await budget(game, ctx, `pristátie ${at}`);
    await shot(game, `${at}-pristatie-1`);
    await put(game, -100, 5);
    await advance(game, 600);
    await shot(game, `${at}-pristatie-2`);
    await hold(game, false);
    await landingState(game);
  }
}

async function payout(game, ctx) {
  for (const [at, what, q] of [['van', 'den', { stoj: '1' }], ['baj', 'noc', { cas: 'vecer', stoj: '1' }]]) {
    await game.goto(q, lake(at, { due: { from: 'ber', to: at, passengers: 8, smiles: 4, stars: 3 } }));
    await ready(game, 'Payout3d');
    await game.pause(1100);
    await budget(game, ctx, `výplata ${at} ${what}`);
    await shot(game, `${at}-vyplata-${what}`);
  }
}

async function hangar(game, ctx) {
  for (const at of ['van', 'baj']) {
    await port(game, ctx, at);
    await game.run((R) => { R.scene().scene.start('Hangar'); });
    await waitScene(game, 'Hangar');
    await game.pause(900);
    await budget(game, ctx, `hangár ${at}`);
    await shot(game, `${at}-hangar`);
  }
}

async function album(game, ctx) {
  await game.goto({ stoj: '1' }, lake('van', { album: { visits: { bled: 1, ness: 3, baj: 6, gei: 2, vik: 1, van: 3 }, kept: {} } }));
  await atPort(game);
  await game.run((R) => { R.scene().scene.start('Album'); });
  await ready(game, 'Album');
  await game.pause(900);
  for (let page = 1; page < 3; page++) {
    const next = (await game.run((R) => R.scene().robotState())).arrows.find((a) => a.dir === 1);
    await game.tap(next.x, next.y);
    await game.pause(500);
  }
  await shot(game, 'album');
  await listen(game);
  const s = await game.run((R) => R.scene().robotState());
  ctx.check(s.page === 2 && s.cells.map((c) => c.city).join() === 'bled,ness,baj,gei,vik,van', `album strana 3: ${s.cells.map((c) => c.city).join(', ')}`);
  for (const c of s.cells.filter((x) => x.city === 'baj' || x.city === 'van')) {
    await game.tap(c.x, c.y);
    await game.pause(900);
    await shot(game, `album-${c.city}-zblizka`);
    await game.tap(1150, 400);
    await game.pause(400);
  }
  const said = await heard(game, ['sou_baj', 'sou_van']);
  ctx.check(said.join() === 'sou_baj,sou_van', `vety suvenírov: ${said.join(', ')}`);
}

// Glóbus: z Bratislavy sa do Vancouveru nedá — s najväčšou nádržou nadskočí New York (keď ho nevidno, glóbus sa
// otočí na obe), s menšou ostane nádrž. Bajkal a Ulanbátar sa dajú ťuknúť zvlášť.
async function toGlobe(game, save, view, zoom) {
  await game.goto({}, save);
  await waitScene(game, 'Map');
  await game.pause(1200);
  await game.run((R, o) => {
    const s = R.scene(), c = s.steer, point = s.point;
    R.via = null;
    s.point = (i, n) => { R.via = `${s.cities[i].id}>${s.cities[n].id}`; point.call(s, i, n); };
    c.reset(); c.view = o.view; c.z = s.cfg.zoom[o.zoom];
  }, { view, zoom });
  await game.pause(900);
}

async function globe(game, ctx) {
  for (const [name, view, zoom] of [['vidno', { lon: -98, lat: 45 }, 'open'], ['otocenie', { lon: -135, lat: 50 }, 'max'], ['nadrz', { lon: -98, lat: 45 }, 'open']]) {
    const save = name === 'nadrz' ? lake('bts') : lake('bts', { planes: BIG, fuel: 4000 });
    await toGlobe(game, save, view, zoom);
    const pin = await mapPin(game, 'van');
    await game.tap(pin.x, pin.y);
    await game.pause(name === 'otocenie' ? 2500 : 500);
    await shot(game, `globus-${name}`);
    const r = await game.run((R) => ({ via: R.via, sel: R.scene().selected, pins: R.scene().markers().filter((m) => (m.id === 'nyc' || m.id === 'van') && m.front && m.x > 0 && m.x < 1280 && m.y > 0 && m.y < 800).length }));
    ctx.check(name === 'nadrz' ? r.via === null && !r.sel : r.via === 'van>nyc' && !r.sel && r.pins === 2,
      `glóbus ${name}: ${r.via || 'nádrž'}, na očiach ${r.pins} z 2`);
  }
  await toGlobe(game, lake('ast'), { lon: 106, lat: 50 }, 'max');
  await shot(game, 'globus-bajkal');
  for (const id of ['baj', 'uln']) {
    const pin = await mapPin(game, id);
    await game.run((R) => { const s = R.scene(); R.picked = []; s.pick = (i) => R.picked.push(s.cities[i].id); });
    await game.tap(pin.x, pin.y);
    await game.pause(900);
    const got = await game.run((R) => R.picked.join());
    ctx.check(pin.level > 0 && got === id, `glóbus: ťuk na ${id} (úroveň ${pin.level}) vybral ${got || 'nič'}`);
  }
}

export async function mesta(game, ctx) {
  extra = true;
  await mesta3d(game, ctx);
  await arrive(game, ctx, 'ast', 'baj', 0);
  await arrive(game, ctx, 'nyc', 'van', 2);
  setup('mesta', extra);
  for (const part of [windows, boarding, landing, payout, hangar, album, globe]) await part(game, ctx);
}
