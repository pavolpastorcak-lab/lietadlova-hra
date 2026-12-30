// Hranie vzletu v 3D (L2): cesta so zastávkou s oboma vzletmi, páka (polovica, dlaň, stiahnutie,
// po rozhodnutí), skrytie hry, zmena okna, domov, pamäť, poruchy v každej fáze a pokazené dáta. Vzhľad: takeoff3dLook.mjs.
import { checkFlight, drive, readSave, stepUntil, timed, until, waitScene } from './drive.mjs';
import { atPort, goHome, lostGoingHome, pendingStore, record } from './pending.mjs';
import { button, press, refuel } from './stops.mjs';
import { inFlight } from './flight3dLook.mjs';
import { inTakeoff, pull, startTakeoff, state, worstBudget } from './takeoff3dLook.mjs';

const NEXT = { Takeoff: ['Takeoff3d', 'Flight3d'], Takeoff3d: ['Flight3d'], Payout: ['Port'], Port: ['Takeoff', 'Takeoff3d'] };
export const brokenTakeoff = { rewrite: (name, body) => (name === '/data/port/takeoff.json' ? Buffer.from('{"run":{"x0":-63}}') : body) };
const takeLogged = (game, tag) => { const l = game.problems.filter((p) => p.includes(tag)); l.forEach((p) => game.problems.splice(game.problems.indexOf(p), 1)); return l.length; };

const disk = (game) => game.run(() => JSON.parse(localStorage.getItem('lietadla.save')));
const loops = (game) => game.run((R) => R.mods.audio.activeLoops());
const key = (game) => game.run((R) => R.scene()?.sys.settings.key);
const gpu = (game) => game.run((R) => { const i = R.scene().world.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length }; });
const left = (game) => game.run((R) => ({
  throttle: !!document.getElementById('throttle'), cloud: !!document.getElementById('cloudWipe'),
  canvas: R.game.canvas.style.visibility, hall: document.getElementById('hall')?.style.display ?? 'none',
}));
const clean = (l) => !l.throttle && !l.cloud && l.canvas === '' && l.hall === 'none';

// Letisko po vzlete ako pred ním: lietadlo na stojisku, kamera voľná, stromy, nič z vrstiev vzletu.
async function restored(game, ctx, what) {
  const s = await game.run((R) => {
    const w = R.scene().world, h = w.hero, k = h.cur, cam = w.rig.cam;
    return {
      hero: h.state === 'stand' && !h.calm && h.engine == null && Math.hypot(h.pos.x - k.home.x, h.pos.z - k.home.z) < 0.01 && Math.abs(h.yaw - Math.PI) < 0.01 && h.pitch === 0 && h.bank === 0 && h.gearK === 1,
      camera: w.beforeRender == null && !cam.view?.enabled && !w.locked,
      trees: w.extraTrees.visible === (!w.lite && !w.dropped?.extra),   // s Albatrosom ich skryje poistka rozpočtu
    };
  });
  const l = { ...await left(game), canvas: '' };   // na letisku je plátno Phaseru skryté správne
  ctx.check(s.hero && s.camera && s.trees && clean(l), `${what}: letisko ako pred vzletom (lietadlo ${s.hero}, kamera ${s.camera}, stromy ${s.trees}, vrstvy preč ${clean(l)})`);
}

/** Cesta so zastávkou: vzlet z Bratislavy, let, výplata, na zastávke ďalší vzlet z iného mesta, cieľ. */
export async function vzlet3d(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.listen());
  await startTakeoff(game, { to: 'rim', route: ['bts', 'rim', 'ath'] });
  let s = await disk(game);
  check(await loops(game) <= 1, `motor nebeží dvakrát (slučky: ${await loops(game)})`);
  check(await key(game) === 'Takeoff3d' && s.trip?.at === 0, `vzlet v 3D, cesta zapísaná (úsek ${s.trip && s.trip.at + 1} z ${s.trip && s.trip.route.length - 1})`);
  await drive(game, ctx, { to: 'Port', next: NEXT });
  s = await disk(game);
  const heard = await game.run((R) => R.played), hint = await game.run((R) => R.mods.data.get('airport').takeoff.hintVoice);
  check([hint, 'sfx_takeoff'].every((k) => heard.includes(k)), `zaznela výzva aj vzlet (${heard.join(', ')})`);
  check(!!ctx.entries.Flight3d && !ctx.entries.Flight && s.location === 'rim' && s.trip?.at === 1, `3D let doletel na zastávku ${s.location}, cesta čaká na úsek ${s.trip && s.trip.at + 1}`);
  await atPort(game);
  check(await loops(game) === 0, 'na zastávke nehrá motor ani iná slučka');
  await restored(game, ctx, 'zastávka');

  if ((await button(game)).state === 'fuel') await refuel(game, ctx);
  await press(game, 'go');
  await inTakeoff(game);
  const rebuilt = await game.run(async () => !(await import(new URL('./src/systems/port3d.js', location.href).href)).stale('rim'));
  check(rebuilt, 'druhý vzlet stojí na letisku mesta, kde lietadlo je (Rím)');
  const before = await readSave(game);
  await drive(game, ctx, { to: 'Hangar', next: NEXT });
  const after = ctx.entries.Hangar.save, payout = ctx.entries.Payout.data;
  await drive(game, ctx, { to: 'Map', next: NEXT });
  await checkFlight(game, ctx, { from: 'rim', to: 'ath', before, after, payout });
  await worstBudget(game, ctx);
}

/** Páka, dlaň, skrytie, zmena okna, domov a pamäť. */
export async function vzlet3dPlyn(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.load());
  await game.run((R, store) => Object.entries(store).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), pendingStore());
  await startTakeoff(game, { to: 'rim', route: ['bts', 'rim', 'ath'] });
  const trip = JSON.stringify((await disk(game)).trip);
  check(await record(game) === null, 'vzlietnutím rozrobené odbavenie končí');

  // Ťah do polovice s dlaňou na obraze: platí len prvý prst, páka po pustení ostane.
  let { lever } = await state(game);
  const mid = lever.bottom - 0.6 * (lever.bottom - lever.top);
  await game.down(lever.x, lever.y);
  await game.move(lever.x, mid);
  await game.palm(lever.x, lever.top);
  await game.move(lever.x, mid);
  await game.palmUp();
  await game.up();
  await until(game, (R) => R.mods.audio.activeLoops() === 1, null, 'motor po prvom dotyku');
  await game.pause(4000);
  check(await loops(game) === 1, 'beží práve jeden motor');
  let a = await state(game);
  check(Math.abs(a.throttle - 0.6) < 0.03 && a.phase === 'roll' && a.x > -63 && a.x <= -53.5, `polovičný plyn: páka ${a.throttle.toFixed(2)}, lietadlo popolezie a čaká (x ${a.x.toFixed(1)})`);
  await game.drag(a.lever.x, a.lever.y, a.lever.x, a.lever.bottom + 40);
  await game.pause(2500);
  a = await state(game);
  await game.pause(800);
  let b = await state(game);
  check(a.throttle === 0 && b.speed < 0.05 && Math.abs(b.x - a.x) < 0.5, `stiahnutá páka: stojí (x ${b.x.toFixed(1)}, rýchlosť ${b.speed.toFixed(2)})`);

  // Skrytá hra počas rozbehu: nič sa nehýbe, po návrate žiadny skok.
  const hide = () => game.run((R) => {
    const raf = window.requestAnimationFrame, held = [];
    window.requestAnimationFrame = (fn) => held.push(fn);
    R.show = () => { window.requestAnimationFrame = raf; held.forEach((fn) => raf(fn)); R.game.events.emit('visible'); };
    R.game.events.emit('hidden');
  });
  const show = () => game.run((R) => { R.show(); });
  let c;
  await inTakeoff(game);
  // Od ťahu po oblak stoja hodiny a posúva ich len `wait`: stúpanie trvá 1,25 s hry a zaťažený počítač ho inak prepasie.
  await timed(game, async (wait) => {
    await pull(game);
    await wait(700);
    await hide();
    await wait(100);
    a = await state(game);
    await wait(3000);
    b = await state(game);
    await show();
    await wait(100);
    c = await state(game);
    check(a.phase === 'roll' && b.x === a.x && c.x >= b.x && c.x - b.x < 8, `skrytá hra počas rozbehu stojí (x ${a.x.toFixed(1)} → ${b.x.toFixed(1)} → ${c.x.toFixed(1)})`);

    // Po rozhodnutí o vzlete páka už nebrzdí; skrytá hra zastaví stúpanie aj oblak.
    await stepUntil(game, wait, (R) => R.scene().robotState().phase === 'climb', null, 'stúpanie');
    await hide();
    await wait(100);
    a = await state(game);
    await wait(3000);
    b = await state(game);
    await show();
    await wait(100);
    c = await state(game);
    check(b.y === a.y && b.x === a.x && c.x >= b.x && c.x - b.x < 8, `skrytá hra počas stúpania stojí (výška ${a.y.toFixed(1)} → ${b.y.toFixed(1)} → ${c.y.toFixed(1)})`);
    await game.drag(c.lever.x, c.lever.y, c.lever.x, c.lever.bottom);
    b = await state(game);
    check(!b.lever.grabbed && b.x >= c.x, 'po rozhodnutí je páka zamknutá a vzlet pokračuje');
    for (let i = 0; i < 200 && (await state(game)).cloud !== 'closing'; i++) await wait(50);
    await hide();
  });
  await game.pause(3000);
  check(await key(game) === 'Takeoff3d' && !!(await left(game)).cloud, 'skrytá hra pod oblakom počká');
  // Meria sa herný čas: hodiny stoja a posúva ich len `wait`, takže vyťažený počítač let neposunie dopredu.
  // Chybu (let beží pod oblakom alebo po návrate preskočí skrytý čas) by to stále chytilo.
  await timed(game, async (wait) => {
    await show();
    await stepUntil(game, wait, (R) => { const s = R.scene(); return s?.sys.settings.key === 'Flight3d' && !!s.live && !document.getElementById('cloudWipe'); },
      null, 'let po oblaku', 60000);
    const e = await game.run((R) => R.scene().elapsed);
    check(e < 1.5, `let začína od začiatku trate (${e.toFixed(2)} s)`);
  });
  await goHome(game);

  // Zmena okna uprostred rozbehu: záber aj páka sa prepočítajú.
  await startTakeoff(game, { plane: 'cervene' });
  await pull(game, 0.6);
  await game.viewport(1024, 900);
  await game.pause(400);
  a = await state(game);
  const win = await game.run(() => { const r = document.querySelector('#throttle rect').getBoundingClientRect(); return { w: innerWidth, h: innerHeight, lever: { left: r.left, right: r.right } }; });
  check(a.plane.x0 >= 0 && a.plane.y1 <= win.h && a.plane.x1 <= win.lever.left && win.lever.right <= win.w, `okno ${win.w}×${win.h}: lietadlo aj páka celé na obraze (páka od ${Math.round(win.lever.left)})`);
  await game.viewport(1280, 800);
  await game.pause(400);

  // Domov počas rozbehu: letisko ako predtým, cesta aj odbavenie ako po domov dnes.
  await goHome(game);
  await game.pause(600);
  await restored(game, ctx, 'domov z rozbehu');
  const now = await disk(game);
  check(now.trip && now.trip.at === 0 && now.location === 'bts' && await loops(game) === 0, 'domov: cesta ostáva rozletená, nič nehrá');
  check(trip !== 'null' && await record(game) === null, 'domov zo vzletu rozrobené odbavenie neobnoví');

  // Oblak zmizne poistkou priskoro (pri zakrývaní aj kým sa skladá let): obraz neostane prázdny a let beží.
  for (const [what, ready] of [['pri zakrývaní', (R) => !!R.scene().cloud], ['pri skladaní letu', (R) => R.scene().sys.settings.key === 'Flight3d' && !!R.scene().cover]]) {
    await startTakeoff(game);
    await game.run((R, src) => {
      const done = new Function('R', `return (${src})(R)`);
      const tick = () => { if (done(R)) (R.scene().cloud || R.scene().cover).remove(); else requestAnimationFrame(tick); };
      tick();
    }, ready.toString());
    await pull(game);
    await inFlight(game);
    await game.pause(900);
    check(await game.run((R) => !document.getElementById('cloudWipe') && document.getElementById('portCurtain').style.display === 'none' && R.scene().elapsed > 0), `oblak zrušený ${what}: let beží, nič nezakrýva obraz`);
    await goHome(game);
  }

  // Plný plyn: rozhodnutie o vzlete v tom istom čase ako v starom vzlete (tests/data: 136. snímka po 60 za sekundu).
  await startTakeoff(game);
  let decided = 0, flying = 0;
  await timed(game, async (wait) => {
    await game.run((R) => { R.scene().throttle = 1; });
    const at = () => game.run((R) => { const s = R.scene(), key = s.sys.settings.key; return { key, live: !!s.live, phase: key === 'Takeoff3d' ? s.run.phase : null }; });
    for (let t = 0; t < 30000 && !flying; t += 50) {
      await wait(50);
      const now = await at();
      if (!decided && now.phase && now.phase !== 'roll') decided = t + 50;
      if (now.key === 'Flight3d' && now.live) flying = t + 50;
    }
  });
  const prep = await game.run((R) => R.scene().prepMs);
  check(Math.abs(decided - 136 / 60 * 1000) <= 150, `plný plyn: rozhodnutie po ${(decided / 1000).toFixed(2)} s (starý vzlet ${(136 / 60).toFixed(2)} s)`);
  check(flying > decided && flying - decided < 4500, `od rozhodnutia po bežiaci let ${((flying - decided) / 1000).toFixed(2)} s herného času (z toho skladanie letu na tomto počítači ${prep} ms skutočného)`);
  await goHome(game);

  // Obrátená páka (brzda pre L3): začína hore, ťahá sa dole, mimo rúčky nereaguje.
  await startTakeoff(game);
  const brake = await game.run(async (R) => {
    const { createThrottle } = await import(new URL('./src/ui/throttle.js', location.href).href);
    const input = new Phaser.Events.EventEmitter(), cfg = R.scene().cfg.lever, values = [];
    input.hitZone = (x, y, w, h) => new Phaser.Geom.Rectangle(x - w / 2, y - h / 2, w, h);
    const lever = createThrottle(document.createElement('div'), input, cfg, { goal: 'bottom', onChange: (v) => values.push(v) });
    const drag = (from, ...to) => { input.emit('dragStart', { x: cfg.x, y: from }); for (const y of to) input.emit('drag', { x: cfg.x, y }); input.emit('dragEnd'); };
    drag(cfg.bottom, cfg.top);
    drag(cfg.top, (cfg.top + cfg.bottom) / 2, cfg.bottom + 80);
    const out = { values, end: lever.value };
    lever.remove();
    return out;
  });
  check(brake.values.join() === '0.5,0' && brake.end === 0, `obrátená páka: z hora dole (${brake.values.join(', ')}), mimo rúčky nič`);
  await goHome(game);

  const memory = [];
  for (let i = 0; i < 5; i++) {
    await startTakeoff(game);
    await pull(game);
    await inFlight(game);
    await goHome(game);
    memory.push(await gpu(game));
  }
  check(Object.keys(memory[1]).every((k) => memory[1][k] === memory[4][k]), `po 5 vzletoch pamäť grafiky nerastie: ${JSON.stringify(memory[1])} → ${JSON.stringify(memory[4])}`);
  await restored(game, ctx, 'po piatich vzletoch');
}

// Porucha v danej fáze. fresh = nová stránka (druhá strata grafiky hneď po prvej by 3D vypla úplne).
async function fault(game, ctx, what, when, want, how = 'lose') {
  const { check } = ctx;
  await game.goto({ let3d: '1' });
  await atPort(game);
  await game.run((R) => R.load());
  await startTakeoff(game, { to: 'rim', route: ['bts', 'rim', 'ath'] });
  const trip = JSON.stringify((await disk(game)).trip);
  await game.run((R, o) => {
    const scene = R.scene(), world = scene.world;
    const boom = () => {
      if (o.how === 'lose') world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
      else scene.stage.place = () => { throw new Error('skúšobná chyba vzletu'); };
    };
    const ready = {
      start: () => true, roll: () => scene.robotState().x > -60, climb: () => scene.robotState().phase !== 'roll',
      cloud: () => !!scene.cloud, flight: () => R.scene().sys.settings.key === 'Flight3d' && R.scene().opening,
    }[o.when];
    const tick = () => { if (ready()) boom(); else requestAnimationFrame(tick); };
    tick();
  }, { when, how });
  if (when === 'roll') await pull(game, 0.8);
  else if (when !== 'start') await pull(game);
  await waitScene(game, `${want}2d`);
  await game.pause(900);
  const l = await left(game), s = await disk(game);
  const n = await loops(game);   // po páde do starého vzletu hrá práve jeho motor, v lete najviac hukot letu
  check(clean(l) && JSON.stringify(s.trip) === trip && (want === 'Takeoff' && how === 'lose' && when !== 'start' ? n === 1 : n <= 1), `${what}: ${want}, vrstvy preč, cesta ako pred poruchou, slučky ${n}`);
  if (want === 'Takeoff') check(await game.run((R) => !!R.scene().lever?.root && R.scene().throttle === 0), `${what}: starý vzlet od začiatku`);
  await drive(game, ctx, { to: 'Touchdown', next: { Takeoff: ['Flight3d'] } });
  const end = ctx.entries.Touchdown.data;
  check(end.from === 'bts' && end.to === 'rim', `${what}: ten istý úsek doletel (${end.from} – ${end.to})`);
}

export async function vzlet3dStrata(game, ctx) {
  await fault(game, ctx, 'strata pred odlepením', 'roll', 'Takeoff');
  await fault(game, ctx, 'strata po rozhodnutí', 'climb', 'Flight');
  await fault(game, ctx, 'strata pod oblakom', 'cloud', 'Flight');
  await fault(game, ctx, 'strata pri príprave letu', 'flight', 'Flight');
  await fault(game, ctx, 'chyba v kreslení', 'roll', 'Takeoff', 'throw');
  ctx.check(takeLogged(game, '[vzlet]') === 1, 'chyba vzletu je v konzole raz, let ostal v 3D');

  // Domov a strata grafiky, keď sa už zaťahuje opona: ide sa domov, nezačne sa nový let.
  await game.goto({ let3d: '1' });
  await atPort(game);
  await game.run((R) => R.load());
  await startTakeoff(game);
  await lostGoingHome(game, ctx, 'vzlet');
  ctx.check(clean(await left(game)) && await loops(game) === 0, 'po ňom nič nehrá a vrstvy vzletu sú preč');
}

/** Pokazené dáta vzletu (v scenári po pokazených dátach letu): server podstrčí dobrý let a zlý vzlet; starý vzlet, 3D let. */
export async function vzlet3dPokazeny(game, ctx) {
  if (!ctx.server) { ctx.log('  preskočené: pri --url sa dáta na serveri nedajú meniť'); return; }
  ctx.server.live.rewrite = brokenTakeoff.rewrite;
  await game.goto({ let3d: '1' });
  Object.keys(ctx.entries).forEach((k) => delete ctx.entries[k]);
  await atPort(game);
  await game.run((R) => { R.scene().scene.start('Takeoff', { from: 'bts', to: 'zur', passengers: 4, smiles: 2 }); });
  await waitScene(game, 'Takeoff');
  await drive(game, ctx, { to: 'Touchdown', next: { Takeoff: ['Flight3d'] } });
  ctx.check(!ctx.entries.Takeoff3d && !!ctx.entries.Flight3d && !ctx.entries.Flight, 'pokazené dáta vzletu: starý vzlet a 3D let');
  const n = takeLogged(game, '[vzlet]'), flight = takeLogged(game, '[let]');
  ctx.check(n === 1 && flight === 0, `chyba dát vzletu je v konzole raz (${n}×), dáta letu sú v poriadku`);
}
