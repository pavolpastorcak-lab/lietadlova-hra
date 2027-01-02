// 3D letisko (D1a). `letisko`: hlas, prsty, budovy, hangár, 10× na mapu a späť, meranie, strata kontextu, snímky.
// `bez-3d`: Three sa nenačíta a hra ide na mapu ako predtým. Snímky (ROBOT_SHOTS=1) idú do tests/robot/out/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, readSave, until, waitScene } from './drive.mjs';
import { holdCoins } from './parent.mjs';
import { badgeAirport, badgeHidden } from './pilot.mjs';
import { planePoint } from './play.mjs';
import { hangarSpots } from './shop.mjs';
import { hydroFlat } from './hydro.mjs';
import { waterFlat } from './voda.mjs';
import { save5 } from './saves.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const PLANES = { zelene: 'vrabcek', modre: 'lastovicka', cervene: 'albatros' };
const allPlanes = (activePlane) => save5({ coins: 50, activePlane, owned: Object.keys(PLANES) });
export const portSave = allPlanes('zelene');

// Snímky len s ROBOT_SHOTS=1 (ako v pocasie): pri prepisovaní veľa obrázkov niečo v počítači pozastaví robota.
const shot = async (game, name) => {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, name), await game.screenshot());
};
const scene = async (game) => (await game.snap()).scene;
// Prečíta stav sveta v stránke: fn(svet, robot).
const world = (game, fn, arg) => game.run((R, a) => new Function('w', 'R', 'x', `return (${a.fn})(w, R, x)`)(R.world, R, a.arg), { fn: String(fn), arg });
const keepWorld = (game) => game.run((R) => { R.world = R.scene().world; });
const atPort = async (game) => {
  await waitScene(game, 'Port');
  await keepWorld(game);
  await game.pause(600);   // opona
};
const camera = (game) => world(game, (w) => ({ ...w.rig.goal, focused: w.rig.focused }));
// Bod sveta → pixely obrazovky.
const screenOf = (game, at) => world(game, (w, R, p) => w.play.project(w.hero.pos.clone().set(...p)), at);
const toMap = async (game) => { await waitScene(game, 'Map'); await game.pause(300); };
const toPort = async (game) => {
  const b = await game.run((R) => { const c = R.mods.data.get('port/game').mapButton; return { x: c.x, y: c.y }; });
  await game.tap(b.x, b.y);
  await atPort(game);
};

// Vzorka obrazu 3D (mriežka jasov) hneď po nakreslení; tie = false nakreslí ju bez tieňov.
const sample = (game, shadows = true) => world(game, (w, R, on) => {
  const gl = w.renderer.getContext();
  w.day.sun.castShadow = on; w.shadows();
  w.renderer.render(w.scene, w.rig.cam);
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, all = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, all);
  w.day.sun.castShadow = true; w.shadows();
  const out = [];
  for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) { const i = (y * W + x) * 4; out.push(all[i] + all[i + 1] + all[i + 2]); }
  return out;
}, shadows);
// Podiel bodov vzorky, ktoré sa výrazne líšia.
const differs = (a, b) => a.filter((v, i) => Math.abs(v - b[i]) > 45).length / a.length;

async function gestures(game, ctx) {
  const step = await world(game, (w) => w.layout.camera.turnStep * Math.PI / 180);
  let a = await camera(game);
  await game.drag(700, 500, 500, 420);
  await game.pause(300);
  let b = await camera(game);
  ctx.check(Math.hypot(b.x - a.x, b.z - a.z) > 3 && Math.abs(b.dist - a.dist) < 1, `jeden prst posunul letisko o ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(0)} m`);

  await game.down(560, 500);
  await game.palm(720, 500);
  for (let i = 1; i <= 6; i++) { await game.move(560 - i * 30, 500 - i * 14); await game.palm(720 + i * 30, 500 + i * 14); }
  await game.palmUp();
  await game.up();
  await game.pause(300);
  const c = await camera(game);
  ctx.check(c.dist < b.dist * 0.75 && Math.abs(c.yaw - b.yaw) > 0.1, `dva prsty: priblíženie ${b.dist.toFixed(0)} → ${c.dist.toFixed(0)} m, pootočenie ${((c.yaw - b.yaw) * 180 / Math.PI).toFixed(0)}°`);

  const turn = await game.run(() => { const r = document.querySelector('#port button').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
  await game.tap(turn.x, turn.y);
  await game.pause(500);
  const d = await camera(game);
  ctx.check(turn.w >= 96 && Math.abs(d.yaw - c.yaw - step) < 0.01 && await scene(game) === 'Port', `tlačidlo otočenia (${turn.w} px) otočilo o krok`);

  await game.tap(640, 720);   // tráva
  await game.pause(2500);
  const home = await camera(game);
  const want = await world(game, (w) => w.layout.camera.home);
  ctx.check(Math.abs(home.x - want.x) < 0.5 && Math.abs(home.dist - want.dist) < 0.5 && !home.focused, 'ťuk do trávy ukáže celé letisko');
}

async function voices(game, ctx) {
  await game.run((R) => R.listen());
  const said = () => game.run((R) => R.played.filter((k) => k === 'st_home').length);
  await game.tap(640, 720);
  await game.pause(9000);
  ctx.check(await said() === 0, 'po dotyku 9 s ticho');
  await until(game, (R) => R.played.includes('st_home'), null, 'hlas st_home po nečinnosti', 20000);
  await game.pause(30000);
  ctx.check(await said() === 2, `pri nečinnosti sa ozve dvakrát a stíchne (${await said()}×)`);
  await game.tap(640, 720);
  await game.pause(14000);
  ctx.check(await said() === 3, 'po ďalšom dotyku sa smie ozvať znova');
}

async function buildings(game, ctx) {
  await game.pause(1500);
  const before = await camera(game);
  const T = await world(game, (w) => w.layout.terminal);
  const term = await screenOf(game, [T.x + 20, 5, T.z + 6]);
  // Poskok trvá 0,75 s a pri záťaži ho opakované pýtanie zvonka minie: najväčšiu zmenu mierky si zapisuje sama hra
  // po každom kroku sveta, od ťuku.
  await world(game, (w, R) => {
    const step = w.step.bind(w);
    R.bounce = 0;
    w.step = (dt) => { step(dt); R.bounce = Math.max(R.bounce, Math.abs(w.buildings.terminal.scale.y - 1)); };
  });
  await game.tap(term.x, term.y);
  const bounced = await until(game, (R) => R.bounce > 0.02, null, 'terminál poskočí', 5000);
  await world(game, (w) => { delete w.step; });
  await game.pause(1500);
  const after = await camera(game);
  ctx.check(bounced && Math.abs(after.dist - before.dist) < 0.5, 'ťuk na terminál bez rozrobeného letu: poskočí');
  await toMap(game);
  ctx.check(true, 'potom ide na mapu');
  await toPort(game);
  await game.pause(1500);

  const H = await world(game, (w) => w.layout.hangar);
  const hangar = await screenOf(game, [H.x - 9, 5, H.z + 9]);
  await game.tap(Math.min(1240, hangar.x), hangar.y);
  await waitScene(game, 'Hangar');
}

export async function letisko(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  const first = await game.run((R) => ({
    shown: document.getElementById('port').style.display, phaser: R.game.canvas.style.visibility,
    coins: document.querySelector('#port .coins b').textContent, plane: R.world.hero.cur.P.id,
    info: { ...R.world.renderer.info.render }, loop: R.world.renderer.info.render.frame,
  }));
  check(first.shown === 'block' && first.phaser === 'hidden' && first.coins === '50' && first.plane === 'vrabcek',
    `štart na letisku: lietadlo ${first.plane}, mince ${first.coins}`);
  ctx.log(`  plná kvalita: ${first.info.calls} vykreslení, ${first.info.triangles} trojuholníkov`);
  check(first.info.triangles < 62553 && first.info.calls < 32, 'menej trojuholníkov aj vykreslení ako prototyp (62 553 / 32)');

  await badgeAirport(game, check);
  await voices(game, ctx);
  await gestures(game, ctx);
  await buildings(game, ctx);

  // Hangár: prepnutie lietadla → na letisku stojí správny typ.
  await game.pause(600);
  const spots = await hangarSpots(game);
  await game.tap(spots.cervene.x, spots.cervene.y);
  await game.pause(1500);
  await game.tap(70, 70);
  await atPort(game);
  check((await world(game, (w) => w.hero.cur.P.id)) === 'albatros' && (await readSave(game)).activePlane === 'cervene',
    'po prepnutí v hangári stojí na letisku červené lietadlo (albatros)');

  // 10× letisko → glóbus → letisko: nič nepribúda a letisko sa na glóbuse nekreslí (počíta sa každé kreslenie jeho scény).
  await world(game, (w, R) => {
    const real = w.renderer.render.bind(w.renderer);
    R.airportDraws = 0;
    w.renderer.render = (s, c) => { if (s === w.scene) R.airportDraws += 1; real(s, c); };
  });
  const memory = () => world(game, (w) => ({ ...w.renderer.info.memory, programs: w.renderer.info.programs.length, objects: w.scene.children.length }));
  const quality = () => world(game, (w) => `stupeň ${w.perf.step + 1}, ${w.ratio}×`);
  const before = await memory(), sharp = await quality();
  let idle = 0;
  for (let i = 0; i < 10; i++) {
    await toMap(game);
    if (!i) await badgeHidden(game, check);
    const f = await game.run((R) => R.airportDraws);
    await game.pause(500);
    idle += await game.run((R) => R.airportDraws) - f;
    if (!i) {
      const info = await world(game, (w) => ({ ...w.renderer.info.render }));
      ctx.log(`  glóbus: ${info.calls} vykreslení, ${info.triangles} trojuholníkov`);
      check(info.calls <= 22 && info.triangles <= 62000, `glóbus do 22 vykreslení a 62 tis. trojuholníkov (${info.calls}, ${info.triangles})`);
    }
    await toPort(game);
  }
  const after = await memory();
  check(await quality() === sharp, `glóbus neznížil kvalitu letiska (${sharp} → ${await quality()})`);
  ctx.log(`  pamäť po 10 prechodoch: ${JSON.stringify(after)}`);
  check(JSON.stringify(before) === JSON.stringify(after), `10× na glóbus a späť: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  check(idle === 0, `na glóbuse sa letisko nekreslí (snímok navyše: ${idle})`);
  check(await game.run((R) => document.querySelectorAll('#port').length === 1 && document.querySelectorAll('#globe').length === 1
    && [...document.querySelectorAll('canvas')].filter((c) => !c.closest('.icon, #globe, #hangar')).length === 2
    && [...document.querySelectorAll('.icon canvas')].filter((c) => !c.closest('#globe, #hangar, .trip')).length === 4   // otočiť, minca, album a kladivko
    && document.querySelectorAll('#port .trip canvas').length === 2   // tlačidlo cesty: nádrž a lietadlo, vlajka len počas cesty
    && document.querySelectorAll('#globe .mark').length === R.mods.data.get('destinations').length
    && document.querySelectorAll('#hangar').length === 1 && getComputedStyle(document.querySelector('#hangar')).display === 'none'),
    'na stránke sú stále len dve 3D/2D plátna, jedna vrstva glóbusu, značka každého mesta a jedna skrytá vrstva hangára');

  // 120 Hz: kreslí sa každá druhá snímka, čas animácií ide ako hodiny. Skrytá stránka čas neposunie skokom.
  const hz = await world(game, (w) => {
    const real = w.frame.bind(w);
    w.last = 100000; const t0 = w.time; let drawn = 0;
    for (let i = 1; i <= 120; i++) if (real(100000 + i * 1000 / 120)) drawn++;
    const second = w.time - t0; const t1 = w.time;
    real(w.last + 60000);
    return { drawn, second, jump: w.time - t1 };
  });
  check(hz.drawn === 60 && Math.abs(hz.second - 1) < 0.03 && hz.jump <= 0.0501, `120 Hz: ${hz.drawn} snímok za ${hz.second.toFixed(2)} s; po minúte v pozadí skok ${hz.jump.toFixed(3)} s`);

  // Snímky: celé letisko a lietadlo zblízka pre všetky tri.
  for (const id of Object.keys(PLANES)) {
    await game.goto({ stoj: '1' }, allPlanes(id));
    await atPort(game);
    check((await world(game, (w) => w.hero.cur.P.id)) === PLANES[id], `${id} → ${PLANES[id]}`);
    await game.pause(1500);
    await shot(game, `letisko-${PLANES[id]}-cele.png`);
    const at = await planePoint(game);
    await game.tap(at.x, at.y);
    await game.run((R) => { R.scene().time.paused = true; });   // prechod na mapu počká, kým sa odfotí
    await game.pause(1600);
    check(await scene(game) === 'Port', 'kamera sa približuje, mapa ešte nie je');
    await shot(game, `letisko-${PLANES[id]}-zblizka.png`);
    await game.run((R) => { R.scene().time.paused = false; });
    await toMap(game);
    await shot(game, `letisko-mapa.png`);
  }

  // Strata grafiky: na mapu, po obnovení späť aj s tieňmi; druhá krátko po prvej už 3D vypne.
  await toPort(game);
  await game.pause(2500);
  const good = await sample(game);
  check(differs(good, await sample(game, false)) > 0.01, 'vzorka obrazu vidí tiene');
  await world(game, (w, R) => { R.ext = w.renderer.getContext().getExtension('WEBGL_lose_context'); R.ext.loseContext(); });
  await waitScene(game, 'Map');
  await game.pause(800);
  const button = () => game.run((R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('ic_airport_') && o.visible));
  check(!(await button()) && await game.run(() => document.getElementById('port').style.display === 'none'), 'strata grafiky: hra je na mape, tlačidlo letiska skryté');
  await game.run((R) => R.ext.restoreContext());
  await until(game, (R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('ic_airport_') && o.visible), null, 'tlačidlo letiska po obnovení grafiky');
  await toPort(game);
  await game.pause(2500);
  const back = await sample(game);
  check(differs(good, back) < 0.02, `po obnovení grafiky je obraz rovnaký aj s tieňmi (rozdiel ${(differs(good, back) * 100).toFixed(1)} % bodov)`);
  await shot(game, 'letisko-po-obnove.png');
  await toMap(game);
  await game.pause(800);
  check(await game.run((R) => R.snap().scene === 'Globe' && R.scene().markers().some((m) => m.front) && R.world.renderer.info.render.triangles > 10000),
    'po obnovení grafiky sa glóbus znova otvorí a kreslí');
  await toPort(game);
  await world(game, (w) => w.renderer.getContext().getExtension('WEBGL_lose_context').loseContext());
  await waitScene(game, 'Map');
  await game.run((R) => R.ext.restoreContext());
  await game.pause(1500);
  check(!(await button()), 'druhá strata krátko po prvej: 3D ostáva vypnuté');

  // Úsporný stupeň a meranie ?fps=1.
  await game.goto({ stoj: '1', fps: '1', kvalita: '4' }, allPlanes('zelene'));   // rovnaké lietadlo ako pri plnej kvalite
  await atPort(game);
  await game.pause(5000);
  const lite = await game.run((R) => ({
    info: { ...R.world.renderer.info.render }, trees: R.world.extraTrees.visible, shadow: R.world.day.sun.castShadow,
    text: document.querySelector('#port pre').textContent,
  }));
  ctx.log(`  úsporná kvalita: ${lite.info.calls} vykreslení, ${lite.info.triangles} trojuholníkov`);
  check(!lite.trees && !lite.shadow && lite.info.triangles < first.info.triangles - 5000, 'stupeň 4: menej stromov, bez tieňov');
  check(/kvalita 4\/5 úsporná/.test(lite.text) && /fps/.test(lite.text), `?fps=1 ukazuje meranie aj stupeň`);
  await shot(game, 'letisko-usporne.png');
}

export async function bez3d(game, ctx) {
  await waitScene(game, 'Map');
  ctx.check(await game.run(() => !document.getElementById('port') && !document.querySelector('[aria-label="Album suvenírov"]')), 'Three sa nenačítal: hra štartuje na mape, album nemá tlačidlo');
  ctx.check(!(await game.run((R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('ic_airport_') && o.visible))), 'tlačidlo letiska na mape nie je');
  ctx.to = 'lon';
  await drive(game, ctx, { to: 'Airport' });
  await game.tap(70, 70);
  await waitScene(game, 'Map', 15000);
  await game.pause(1000);
  ctx.check(await scene(game) === 'Map', 'domov vedie na mapu');

  // Bez 3D hrá starý hangár a zelenou bránou sa z neho ide na mapu.
  await game.run((R) => { R.scene().scene.start('Hangar'); });
  await waitScene(game, 'Hangar');
  await game.pause(600);
  const old = await hangarSpots(game);
  ctx.check(await scene(game) === 'Hangar' && !!old.zelene && !!old.cervene && await game.run(() => !document.getElementById('hangar')), 'bez 3D sa otvorí starý hangár s kartami lietadiel');
  await hydroFlat(game, ctx);
  await waterFlat(game, ctx);   // na Maldivách
  // Bez 3D je prestávka kreslená; rodič ju skončí podržaním na mieste mincí.
  await game.run((R) => {
    const now = Date.now();
    localStorage.setItem('lietadla.settings', JSON.stringify({ version: 1, rest: { after: 1, minutes: 0.5 } }));
    localStorage.setItem('lietadla.rest', JSON.stringify({ version: 1, after: 1, minutes: 0.5, flights: 0, last: now, rest: { start: now, seen: now, ms: 30000 } }));
    R.scene().scene.restart();
  });
  await waitScene(game, 'Rest');
  await game.pause(1500);
  ctx.check(await scene(game) === 'Rest' && !(await game.run((R) => R.scene().dawn)), 'bez 3D sa ukáže kreslená prestávka');
  await holdCoins(game);
  await waitScene(game, 'Map');
  ctx.check(await game.run(() => JSON.parse(localStorage.getItem('lietadla.rest')).rest) === null, 'podržanie ju skončí aj bez 3D');
}
