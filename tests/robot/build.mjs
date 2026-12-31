// Stavanie na letisku (S3): kladivko → karta → miesto → cena → stojí; nič sa nestrhne pred ťukom na cenu, dvojitý
// ťuk kúpi raz, strata grafiky uprostred vráti letisko a po obnovení stránky stavba stojí.
import { until, waitScene } from './drive.mjs';
import { save5 } from './saves.mjs';

export const buildSave = save5({ saveVersion: 9, coins: 700, decor: { balony: 1 },
  build: { open: { bridge: 1, fire: 1 }, got: {}, spots: {} } });

const atPort = async (game) => { await waitScene(game, 'Port'); await game.pause(900); };
const card = (id) => `#port .build button[data-id="${id}"]`;
const stored = (game) => game.run(() => JSON.parse(localStorage.getItem('lietadla.save')));
const state = (game) => game.run((R) => {
  const s = R.scene(), w = s.world;
  return { ...(s.construction?.state() || {}), clouds: w.clouds.visible, locked: !!w.locked, busy: !!s.busy,
    cars: Object.values(w.fleet.kinds).map((m) => m.visible).join(''), shown: w.built.shown.length,
    meshes: w.scene.children.filter((m) => m.material === w.meshes.things.material).length, foreign: s.foreign?.state().visible };
});
// Bod v CSS px → herné súradnice, v ktorých ťuká robot.
async function tapAt(game, [x, y]) {
  const r = await game.run((R) => { const r = R.game.canvas.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  await game.tap(((x - r.l) * 1280) / r.w, ((y - r.t) * 800) / r.h);
}
const centre = (game, selector) => game.run((R, sel) => {
  const r = document.querySelector(sel).getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}, selector);
async function open(game) {
  await game.tapElement('#port .hammer');
  await game.pause(900);
}
// Vyber kartu a ťukni na prvé svietiace miesto.
async function choose(game, id) {
  await game.tapElement(card(id));
  await game.pause(200);
  const { pins } = await state(game);
  await tapAt(game, pins[0].at);
  await game.pause(900);   // cenové tlačidlo sa dá ťuknúť až po chvíli
}

// Cudzie lietadlo na druhej dráhe (K3): stojí od začiatku, zmestí sa do rozpočtu a rozbehne sa (robot nečaká na pokoj).
async function visitor(game, check) {
  // Pri zrýchlených hodinách by po 7 s odletelo skôr, než sa odmeria: počas scenára čaká na robota.
  await game.run(async (R) => {
    await R.load();
    R.mods.data.get('port/game').foreign.waitMs = 1e9;
    R.scene().scene.start('Port');
  });
  await game.pause(300);
  await atPort(game);
  const read = () => game.run((R) => {
    const { foreign, world } = R.scene(), { calls, triangles } = world.renderer.info.render;
    return { ...foreign?.state(), calls, triangles };
  });
  const still = await read();
  check(still.visible && !still.flying && still.calls <= 22 && still.triangles <= 62246,
    `cudzie lietadlo stojí na druhej dráhe (${still.calls} vykreslení, ${still.triangles} trojuholníkov)`);
  await game.run((R) => R.scene().foreign.go());
  await game.pause(1500);
  const run = await read();
  check(run.flying && run.x > still.x + 1, `a rozbieha sa (x ${Math.round(still.x)} → ${Math.round(run.x)})`);
}

export async function stavba(game, ctx) {
  await atPort(game);
  await visitor(game, ctx.check);
  const before = await state(game);
  await open(game);
  let s = await state(game);
  ctx.check(s.open && s.busy && s.locked && !s.clouds && !s.cars.includes('true') && s.foreign === false, 'kladivko otvorí stavanie bez mrakov, áut a cudzieho lietadla');
  await choose(game, 'bridge');
  s = await state(game);
  let saved = await stored(game);
  ctx.check(s.preview === 'bridge' && saved.coins === 700 && !Object.keys(saved.build.spots).length, 'náhľad s cenou, zatiaľ nič nestrhnuté');
  const price = await centre(game, '#port .build .big button');
  await tapAt(game, price);
  await tapAt(game, price);
  await game.pause(1500);
  saved = await stored(game);
  ctx.check(saved.coins === 580 && saved.build.spots.bridge === 'bridge', `dvojitý ťuk kúpil práve raz (mince ${saved.coins})`);
  await choose(game, 'fire');
  // Strata grafiky s otvoreným náhľadom: hra ide na mapu a po obnovení sa na to isté letisko dá vrátiť.
  await game.run((R) => { R.ext = R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context'); R.ext.loseContext(); });
  await waitScene(game, 'Map');
  const gone = await game.run(() => ({ tray: !!document.querySelector('#port .build, #port .hammer'), mode: !!document.querySelector('#port.building') }));
  saved = await stored(game);
  ctx.check(!gone.tray && !gone.mode && saved.coins === 580 && !saved.build.spots.b1, 'strata grafiky uprostred: police preč, hasiči nekúpení');
  await game.run((R) => R.ext.restoreContext());
  await until(game, (R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('ic_airport_') && o.visible), null, 'tlačidlo letiska po obnovení grafiky');
  const b = await game.run((R) => { const c = R.mods.data.get('port/game').mapButton; return { x: c.x, y: c.y }; });
  await game.tap(b.x, b.y);
  await atPort(game);
  s = await state(game);
  ctx.check(!s.open && !s.locked && !s.busy && s.clouds === before.clouds && s.cars === before.cars && s.meshes === before.meshes && s.shown === 1,
    `po obnovení grafiky letisko ako pred tým, bez dočasnej siete (${s.meshes}/${before.meshes})`);
  await game.goto({});
  await atPort(game);
  await until(game, (R) => !!R.scene().construction, null, 'kladivko po obnovení');
  s = await state(game);
  ctx.check(!s.open && s.clouds === before.clouds && s.cars === before.cars && !s.locked && s.shown === 1, 'po obnovení letisko ako pred tým a most stojí');
  await open(game);
  await game.tapElement(card('bridge'));   // postavené sa zdvihne
  await game.pause(900);   // tlačidlo krabice sa dá ťuknúť až po chvíli
  await game.tapElement('#port .build .big button');
  await game.pause(900);
  saved = await stored(game);
  ctx.check(!saved.build.spots.bridge && saved.build.got.bridge && saved.coins === 580, 'krabica vráti stavbu do zásoby zadarmo');
  await game.tapElement('#port .hammer');
  await game.pause(400);
  s = await state(game);
  ctx.check(!s.open && s.clouds === before.clouds && !s.locked && !s.busy, 'fajka zavrie stavanie a vráti letisko');
  await badge(game, ctx.check);
  await home(game, ctx.check);
  await upgrade(game, ctx.check);
  await terminal(game, ctx.check);
}

// Väčší terminál (K2): druhá karta; bez úrovne ukáže odznak, potom sa kúpi raz, vyrastie a po obnovení stojí.
async function terminal(game, check) {
  const port = async (coins, level) => {
    await game.run((R, a) => {
      Object.assign(R.mods.save.get(), { coins: a.coins, location: 'bts', pilot: { level: a.level, step: 0 } });
      R.mods.save.save();
      R.scene().scene.start('Port');
    }, { coins, level });
    await atPort(game);
    await until(game, (R) => !!R.scene().construction, null, 'kladivko pred terminálom');
    await open(game);
  };
  const shown = () => game.run((R) => {
    const cards = [...document.querySelectorAll('#port .build .tray button[data-id]')];
    const m = R.scene().world.buildings.terminal;
    m.geometry.computeBoundingBox();
    return { at: cards.findIndex((c) => c.dataset.id === 'terminal'), kind: cards.find((c) => c.dataset.id === 'terminal')?.dataset.kind,
      panel: !!document.querySelector('#port .build .panel'), top: m.geometry.boundingBox.max.y, scale: m.scale.y };
  });
  await port(700, 0);
  let t = await shown();
  check(t.at === 1 && t.kind === 'level', `terminál je druhá karta, bez úrovne zamknutá (${t.at}, ${t.kind})`);
  await game.tapElement(card('terminal'));
  await game.pause(300);
  t = await shown();
  let saved = await stored(game);
  check(t.panel && saved.coins === 700 && !saved.terminal, 'ťuk na zamknutý terminál: okno s odznakom, nič sa nekúpi');
  const low = t.top;
  await port(700, 5);
  t = await shown();
  saved = await stored(game);
  check(t.kind === 'buy' && !saved.terminal && saved.coins === 700, `s odznakom 6 je karta hneď pripravená a nič sa nekúpilo samo (${t.kind})`);
  await game.tapElement(card('terminal'));
  await game.pause(900);
  const price = await centre(game, '#port .build .big button');
  await tapAt(game, price);
  await tapAt(game, price);
  await until(game, (R) => !R.scene().busy && !R.scene().world.locked, null, 'po raste terminálu', 15000);
  await game.pause(400);
  t = await shown();
  saved = await stored(game);
  const s = await state(game);
  check(saved.coins === 100 && saved.terminal === 1 && !s.open && s.clouds, `dvojitý ťuk postavil terminál raz a stavanie sa zavrelo (mince ${saved.coins}, stupeň ${saved.terminal})`);
  check(t.top > low + 3 && t.scale === 1, `terminál vyrástol (výška ${low.toFixed(1)} → ${t.top.toFixed(1)})`);
  await game.goto({});
  await atPort(game);
  await until(game, (R) => !!R.scene().construction, null, 'kladivko po obnovení s terminálom');
  await open(game);
  t = await shown();
  check(t.top > low + 3 && t.kind === 'level', `po obnovení stojí väčší terminál a ďalší stupeň čaká na odznak (${t.kind})`);
  await game.tapElement('#port .hammer');
  await game.pause(400);
}

// Vylepšenie stojacej stavby: ťuk ju zdvihne, veľké tlačidlo so šípkou strhne cenu raz a ostane na mieste.
async function upgrade(game, check) {
  await game.run((R) => {
    Object.assign(R.mods.save.get(), { coins: 1200, location: 'bts', build: { open: { bridge: 2 }, got: { bridge: 1 }, spots: { bridge: 'bridge' } } });
    R.mods.save.save();
    R.scene().scene.start('Port');
  });
  await atPort(game);
  await until(game, (R) => !!R.scene().construction, null, 'kladivko pred vylepšením');
  await open(game);
  await game.tapElement(card('bridge'));
  await game.pause(900);
  const up = await centre(game, '#port .build .big button[data-big="up"]');
  await tapAt(game, up);
  await tapAt(game, up);
  await game.pause(1500);
  const saved = await stored(game);
  check(saved.coins === 200 && saved.build.got.bridge === 2 && saved.build.spots.bridge === 'bridge' && (await state(game)).shown === 1,
    `vylepšenie mosta: dvojitý ťuk strhol cenu raz (mince ${saved.coins}, podoba ${saved.build.got.bridge})`);
  await game.tapElement('#port .hammer');
  await game.pause(400);
}

// Odznak na kladivku: len keď sa dá niečo postaviť a sú na to mince.
async function badge(game, check) {
  const at = async (coins) => {
    await game.run((R, n) => { R.mods.save.get().coins = n; }, coins);
    await game.pause(300);
    return game.run(() => !!document.querySelector('#port .hammer .ready > *'));
  };
  const few = await at(10), many = await at(700);
  check(!few && many, `odznak na kladivku: pri 10 minciach ${few ? 'svieti' : 'nie je'}, pri 700 ${many ? 'svieti' : 'chýba'}`);
}

// Po lete domov: na letisko, keď je na dosah nová stavba a sú na ňu mince, inak do hangára ako doteraz.
async function home(game, check) {
  const land = async (coins, build) => {
    await game.run((R, a) => {
      Object.assign(R.mods.save.get(), { coins: a.coins, build: a.build, location: 'bts', due: { from: 'lon', to: 'bts', passengers: 2, smiles: 0, stars: 0 } });
      R.mods.save.save();
      R.scene().scene.start('Port');
    }, { coins, build });
    await until(game, (R) => R.scene()?.sys.settings.key === 'Payout3d' && !!R.scene().robotState().ready, null, 'výplata doma', 20000);
    for (const p of (await game.run((R) => R.scene().robotState())).piles) await game.tap(p.x, p.y);
    await until(game, (R) => ['Port', 'Hangar3d', 'Hangar'].includes(R.scene()?.sys.settings.key), null, 'po výplate doma', 20000);
    await game.pause(900);
    return game.run((R) => R.scene().sys.settings.key);
  };
  const fresh = await land(500, { open: { bridge: 1 }, got: {}, spots: {} });
  check(fresh === 'Port' && await game.run(() => !!document.querySelector('#port .hammer .ready')), `let domov s novou stavbou na dosah: ${fresh} s odznakom`);
  const poor = await land(0, { open: { bridge: 1, lot2: 1 }, got: { lot2: 1 }, spots: { lot2: 'lot2' } });
  check(poor !== 'Port', `let domov bez mincí na stavbu: ${poor}`);
  const only = await land(1200, { open: { bridge: 2 }, got: { bridge: 1 }, spots: { bridge: 'bridge' } });
  check(only !== 'Port', `let domov, keď sa dá len vylepšiť: ${only}`);
}
