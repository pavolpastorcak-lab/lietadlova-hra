// Hranie pristátia v 3D (L3, L6): celý úsek z letu po výplatu, povinné klapky a kolesá, oblety a tretí pokus, šípky,
// skrytie hry, okno, domov, obsadené stojisko, pamäť, poruchy v každej fáze a pokazené dáta. Vzhľad a rozpočet: landing3dLook.mjs.
import { checkFlight, drive, readSave, stepUntil, timed, until, waitScene } from './drive.mjs';
import { atPort, goHome, lostGoingHome } from './pending.mjs';
import { startFlight } from './flight3dLook.mjs';
import { inLanding, startLanding, state } from './landing3dLook.mjs';
import { gauges, gaugesBroken, gaugesClear, lit, watch } from './landing3dParts.mjs';

export const brokenLanding = { rewrite: (name, body) => (name === '/data/port/landing.json' ? Buffer.from('{"approach":{"x0":-255}}') : body) };
const takeLogged = (game, tag) => { const l = game.problems.filter((p) => p.includes(tag)); l.forEach((p) => game.problems.splice(game.problems.indexOf(p), 1)); return l.length; };
const loops = (game) => game.run((R) => R.mods.audio.activeLoops());
const key = (game) => game.run((R) => R.scene()?.sys.settings.key);
const gpu = (game) => game.run((R) => { const i = R.scene().world.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length }; });
const inPhase = (R, x) => { const s = R.scene(); return s.sys.settings.key === 'Touchdown3d' && s.robotState().phase === x && !s.cloud; };
const phase = (game, name, ms) => until(game, inPhase, name, `fáza ${name}`, ms);
const set = (game, more) => game.run((R, o) => { Object.assign(R.scene().run, o); }, more);
// Tesne pred rozhodnutím, na osi a s vysunutými klapkami aj kolesami.
const NEAR = { t: 11.5, d: 0.5, out: { flaps: true, gear: true } };

// Letisko po pristátí ako pred ním.
async function restored(game, ctx, what) {
  const s = await game.run((R) => {
    const w = R.scene().world, h = w.hero, k = h.cur, cam = w.rig.cam, kinds = Object.values(w.fleet.kinds);
    return {
      hero: h.state === 'stand' && !h.calm && h.engine == null && Math.hypot(h.pos.x - k.home.x, h.pos.z - k.home.z) < 0.01 && h.pitch === 0 && h.bank === 0 && h.gearK === 1,
      camera: w.beforeRender == null && !cam.view?.enabled && !w.locked,
      parts: w.extraTrees.visible === !w.lite && w.radar.visible && w.pools.visible && w.lights.mesh.visible && kinds.every((m) => m.visible) && !w.day.hold,
      layers: !document.getElementById('steer') && !document.getElementById('gauges') && !document.getElementById('throttle') && !document.getElementById('cloudWipe') && document.getElementById('hall').style.display === 'none',
    };
  });
  ctx.check(s.hero && s.camera && s.parts && s.layers, `${what}: letisko ako pred pristátím (lietadlo ${s.hero}, kamera ${s.camera}, diely a hodiny ${s.parts}, vrstvy preč ${s.layers})`);
}

/** Celý úsek: koniec 3D letu, oblak, priblíženie skutočnými ťukmi, brzda, stojisko, vystúpenie, výplata. */
export async function pristatie3d(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.listen());
  const before = await readSave(game);
  await startFlight(game, { from: 'bts', to: 'rim' });
  await watch(game);
  await game.run((R) => { const s = R.scene(); s.elapsed = s.flight.durationSec * 0.93; });
  await drive(game, ctx, { to: 'Touchdown' });
  check(await key(game) === 'Touchdown3d', 'po 3D lete je pristátie v 3D');
  const given = ctx.entries.Touchdown.data, first = await inLanding(game);
  check(first.phase === 'approach' && first.trimmed.most <= 22, `priblíženie beží, najviac ${first.trimmed.most} vykreslení`);
  check(await game.run(async () => !(await import(new URL('./src/systems/port3d.js', location.href).href)).stale('rim')), 'stojí letisko cieľa (Rím)');
  check(await loops(game) === 1, `hrá práve jeden motor (slučky: ${await loops(game)})`);
  let last = first;
  await drive(game, ctx, { to: 'Landing', hook: async () => { const s = await state(game); if (s?.live) last = s; return false; } });
  const seen = await lit(game, ctx, 'po 3D lete', '1. pokus flaps');
  check(seen.draws > 0 && seen.draws <= 22 && seen.bits === 0, `skutočné snímky najviac ${seen.draws} vykreslení, konfety pri stojisku ${seen.bits}`);
  const got = ctx.entries.Landing.data, max = await game.run((R) => R.mods.data.get('economy').trip.maxSmiles);
  check(last.attempt === 0 ? got.smiles >= Math.min(max, given.smiles + 1) : got.smiles === given.smiles, `odmena pri dosadnutí: úsmevy ${given.smiles} → ${got.smiles} (pokus ${last.attempt + 1}, najviac ${max})`);
  check(['from', 'to', 'passengers', 'stars', 'flightSmiles'].every((k) => got[k] === given[k]) && !('handoff' in got) && !('only2d' in got), 'ostatné údaje letu prešli bez zmeny');
  await drive(game, ctx, { to: 'Hangar' });
  const after = ctx.entries.Hangar.save, payout = ctx.entries.Payout.data;
  const heard = await game.run((R) => R.played);
  check(['st_land_steer', 'st_land_flaps', 'sfx_gear', 'sfx_touchdown', 'st_brake'].every((k) => heard.includes(k)) && heard.some((k) => /^num_\d$/.test(k)), `zazneli výzvy, vysunutie, dosadnutie, brzda aj číslo stojiska (${heard.join(', ')})`);
  await drive(game, ctx, { to: 'Map' });
  check(after.location === 'rim' && payout.to === 'rim' && after.coins > before.coins, `doletel do Ríma, mince ${before.coins} → ${after.coins}`);
  await checkFlight(game, ctx, { from: 'bts', to: 'rim', before, after, payout });

  // Vrábček má knipel, väčšie lietadlá barany; šípka ich natočí a po pustení sa vrátia.
  check(first.control.kind === 'stick' && first.control.shown, `Vrábček pristával knipelom (${first.control.kind})`);
  for (const [plane, kind] of [['zelene', 'stick'], ['modre', 'wheel'], ['cervene', 'wheelBig']]) {
    await startLanding(game, { to: 'rim', plane });
    const { buttons } = await state(game), { left } = buttons;
    await game.down(left.x, left.y);
    await game.pause(500);
    const held = (await state(game)).control, a = await gauges(game);
    await game.up();
    await game.down(buttons.right.x, buttons.right.y);
    await game.pause(900);
    const b = await gauges(game);
    await game.up();
    await game.pause(900);
    const free = (await state(game)).control;
    check(held.kind === kind && held.shown && held.lean < -0.9 && Math.abs(free.lean) < 0.1, `${plane}: ${held.kind}, natočenie ${held.lean.toFixed(2)} → ${free.lean.toFixed(2)}`);
    // Náklon lietadla doľava = horizont v prístroji doprava (+), a naopak.
    check(a.values && b.values && a.tilt < -3 && a.roll > 3 && b.tilt > 3 && b.roll < -3, `${plane}: horizont ide proti krídlam (krídla ${a.tilt.toFixed(0)}° a ${b.tilt.toFixed(0)}°, horizont ${a.roll.toFixed(0)}° a ${b.roll.toFixed(0)}°)`);
    await gaugesClear(game, ctx, plane);
    await goHome(game);
  }
}

/** Bez dotyku: dva oblety a tretí pokus pristane sám. Potom šípky, skrytie, okno, domov a zlé stojisko. */
export async function pristatie3dOblet(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.load());
  await game.run((R) => R.listen());
  await watch(game);
  await startLanding(game, { to: 'zur' });
  const built = await gpu(game);
  for (const attempt of [0, 1]) {
    await timed(game, async (wait) => {   // čaká sa v herných hodinách; po rozsvietení tlačidla rovno skok k rozhodnutiu
      await stepUntil(game, wait, (R) => R.scene().robotState().ask === 'flaps', null, 'tlačidlo klapiek');
      await set(game, { t: 11.5 });
      await stepUntil(game, wait, inPhase, 'around', 'fáza around', 30000);
      const a = await gauges(game);
      await wait(1500);
      const b = await gauges(game);
      check(a.values && b.values && b.angle > a.angle && !b.over.length, `${attempt + 1}. oblet: ručička stúpa (${a.angle.toFixed(0)}° → ${b.angle.toFixed(0)}°), prístroje nič neprekrývajú (${b.over.join(' ')})`);
    });
    const s = await state(game);
    check(s.attempt === attempt && s.flap === 0 && !s.out.flaps, `${attempt + 1}. pokus bez dotyku: oblet, klapky sa samy nevysunuli (${s.flap})`);
    await until(game, (R, n) => { const q = R.scene().robotState(); return q.attempt === n && !q.cloud && q.ask === 'flaps'; }, attempt + 1, 'nový pokus', 20000);
    const b = await state(game);
    check(b.phase === 'approach' && b.x < -200 && b.urge >= 1, `${attempt + 2}. pokus od začiatku (x ${b.x.toFixed(0)}), tlačidlo bliká silnejšie (${b.urge})`);
  }
  await lit(game, ctx, 'po oblete', '2. pokus flaps');
  await phase(game, 'roll', 30000);
  let s = await state(game);
  check(!(await gauges(game)).shown, 'po dosadnutí prístroje zmiznú');
  check(s.attempt === 2 && s.smiles === 2 && Math.abs(s.d) < 7 && s.flap === 1, `tretí pokus vysunie a pristane sám, bez odmeny navyše (úsmevy ${s.smiles}, od osi ${s.d.toFixed(1)})`);
  check(JSON.stringify(await gpu(game)) === JSON.stringify(built), 'počas troch pokusov na grafike nič nevzniklo');
  const heard = await game.run((R) => R.played);
  check(heard.filter((k) => k === 'st_land_noflaps').length === 2 && !heard.includes('st_land_again'), `oblet povie, že chýbali klapky (${heard.join(', ')})`);

  // Brzda a stojiská: zlé číslo nič nepokazí.
  await game.drag(s.lever.x, s.lever.y, s.lever.x, s.lever.bottom + 40);
  await until(game, (R) => R.scene().robotState().pads, null, 'čísla stojísk', 20000);
  await game.pause(900);
  s = await state(game);
  check(s.busy !== s.target && s.nums[s.busy] === null && s.nums.filter(Number.isInteger).length === 2, `jedno stojisko obsadené bez čísla (${JSON.stringify(s.nums)}, správne ${s.target})`);
  for (const [i, what] of [[s.busy, 'obsadené'], [3 - s.busy - s.target, 'zlé voľné']]) {
    await game.tap(...s.pads[i]);
    await game.pause(300);
    check((await state(game)).state === 'stand', `${what} stojisko sa len zatrasie`);
  }
  await game.tap(...s.pads[s.target]);
  await waitScene(game, 'Landing', 20000);
  await game.pause(500);
  check(await loops(game) === 0, 'po pristátí nehrá motor');
  await drive(game, ctx, { to: 'Port' });
  await atPort(game);

  // Šípky: podržanie posúva, pustenie zastaví, obe naraz = posledná, opustenie okna = pustenie.
  await startLanding(game, { to: 'rim', plane: 'cervene' });
  const { left, right, part } = (await state(game)).buttons;
  await set(game, { d: 0, vd: 0, side: 1 });
  await game.down(left.x, left.y);
  await game.pause(700);
  s = await state(game);
  check(s.s === -1 && s.d < -0.5, `ľavá šípka tlačí vľavo (${s.d.toFixed(1)})`);
  await game.run((R) => { dispatchEvent(new Event('blur')); });
  await game.pause(250);
  check((await state(game)).s === 0, 'opustená hra šípku pustí');
  await game.up();
  await game.down(right.x, right.y);
  await game.pause(500);
  check((await state(game)).s === 1, 'pravá šípka tlačí vpravo');
  await game.up();
  await timed(game, async (wait) => {
    await stepUntil(game, wait, (R) => R.scene().robotState().ask === 'flaps', null, 'tlačidlo klapiek');
    await game.down(part.x, part.y);
    await game.up();
    await wait(1200);
    s = await state(game);
  });
  check(s.flap === 1 && s.gear === 0, `ťuk vysunie klapky (${s.flap}), kolesá ešte nie (${s.gear})`);

  // Skrytá hra stojí, zmena okna prepočíta záber.
  await game.run((R) => {
    const raf = window.requestAnimationFrame, held = [];
    window.requestAnimationFrame = (fn) => held.push(fn);
    R.show = () => { window.requestAnimationFrame = raf; held.forEach((fn) => raf(fn)); R.game.events.emit('visible'); };
    R.game.events.emit('hidden');
  });
  await game.pause(200);
  const a = await state(game);
  await game.pause(2500);
  const b = await state(game);
  await game.run((R) => { R.show(); });
  await game.pause(150);
  const c = await state(game);
  check(b.x === a.x && c.x - b.x < 6, `skrytá hra stojí (x ${a.x.toFixed(1)} → ${b.x.toFixed(1)} → ${c.x.toFixed(1)})`);
  await timed(game, async (wait) => {   // zmena okna trvá skutočný čas: so stojacimi hodinami lietadlo medzitým nedoletí k dráhe
    await game.viewport(1024, 900);
    await wait(300);
    const win = await game.run(() => { const r = [...document.querySelectorAll('#steer > div')].map((n) => n.getBoundingClientRect()).filter((q) => q.width); return { w: innerWidth, h: innerHeight, inside: r.every((q) => q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight) }; });
    check(win.inside, `okno ${win.w}×${win.h}: šípky aj tlačidlo celé na obraze`);
    await game.viewport(1280, 800);
    await stepUntil(game, wait, (R) => R.scene().robotState().ask === 'gear', null, 'tlačidlo kolies');
    await stepUntil(game, wait, inPhase, 'around', 'oblet bez kolies', 30000);
  });
  s = await state(game);
  check(s.gear === 0 && s.flap === 1, `kolesá sa samy nevysunuli, klapky ostali (${s.flap}, ${s.gear})`);
  await until(game, (R) => { const q = R.scene().robotState(); return q.attempt === 1 && !q.cloud && q.ask === 'gear'; }, null, 'druhý pokus pýta rovno kolesá', 20000);
  const told = await game.run((R) => R.played);
  check(told.includes('st_land_gear') && told.includes('st_land_nogear'), 'zazneli výzva na kolesá aj veta, že chýbali');
  const save = await readSave(game);
  await goHome(game);
  await game.pause(700);
  await restored(game, ctx, 'domov z priblíženia');
  const now = await readSave(game);
  check(now.coins === save.coins && now.location === save.location && await loops(game) === 0, 'domov uprostred pristátia: nič sa neúčtuje, nič nehrá');
}

/** Desať pristátí po sebe: pamäť grafiky nerastie, letisko sa vráti do pôvodného stavu. */
export async function pristatie3dPamat(game, ctx) {
  await atPort(game);
  await game.run((R) => R.load());
  const memory = [];
  for (let i = 0; i < 10; i++) {
    await startLanding(game, { to: ['zur', 'rim'][i % 2], plane: ['zelene', 'modre', 'cervene'][i % 3] });
    if (i % 5 === 1) { await set(game, NEAR); await phase(game, 'roll'); await game.pause(1000); }
    await goHome(game);
    memory.push(await gpu(game));
  }
  ctx.check(JSON.stringify(memory[5]) === JSON.stringify(memory[9]) || Object.keys(memory[3]).every((k) => memory[9][k] <= memory[3][k]), `po 10 pristátiach pamäť grafiky nerastie: ${JSON.stringify(memory[3])} → ${JSON.stringify(memory[9])}`);
  await game.pause(700);
  await restored(game, ctx, 'po desiatich pristátiach');
}

// Porucha v danej fáze: pred dosadnutím staré pristátie od začiatku, po ňom rovno vystupovanie s odmenou.
async function fault(game, ctx, what, when, want, how = 'lose') {
  const { check } = ctx;
  await game.goto({ let3d: '1' });
  await atPort(game);
  await game.run((R) => R.load());
  await game.run((R) => { R.mods.save.get().location = 'bts'; });   // predošlá porucha doletela do Ríma, let z cudzieho mesta by nič neplatil
  const args = { to: 'rim', smiles: 2, stars: 5 };
  if (when === 'closing' || when === 'prepare') {
    await startFlight(game, { from: 'bts', to: 'rim' });
    await game.run((R) => { const s = R.scene(); s.elapsed = s.flight.durationSec - 0.4; });
  } else await startLanding(game, args);
  await game.run((R, o) => {
    const boom = () => {
      const s = R.scene();
      if (o.how === 'lose') s.world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
      else s.stage.place = () => { throw new Error('skúšobná chyba pristátia'); };
    };
    const is = (k) => R.scene().sys.settings.key === k, st = () => R.scene().robotState();
    const ready = {
      closing: () => is('Flight3d') && R.scene().closing, prepare: () => is('Touchdown3d') && !R.scene().live && !!R.scene().cloud,
      approach: () => st().x > -230, cloud: () => st().phase === 'around' && !!R.scene().cloud, roll: () => st().phase === 'roll', stand: () => st().state === 'stand',
    }[o.when];
    const tick = () => { if (ready()) boom(); else requestAnimationFrame(tick); };
    tick();
  }, { when, how });
  if (when === 'cloud') await set(game, { t: 11, d: 15 });
  if (when === 'roll' || when === 'stand') await set(game, NEAR);
  if (when === 'stand') {
    await phase(game, 'roll');
    const { lever } = await state(game);
    await game.drag(lever.x, lever.y, lever.x, lever.bottom + 40);
  }
  await waitScene(game, want === 'Touchdown' ? 'Touchdown2d' : want, 25000);
  await game.pause(500);
  const s = await game.run((R) => ({ key: R.scene().sys.settings.key, args: R.scene().args || R.scene().sys.settings.data, layers: !document.getElementById('steer') && !document.getElementById('gauges') && !document.getElementById('cloudWipe') && !document.getElementById('throttle') && document.getElementById('hall').style.display === 'none' && R.game.canvas.style.visibility === '' }));
  check(s.key === want && s.layers && s.args.to === 'rim' && !('only2d' in s.args), `${what}: ${s.key}, vrstvy preč (${s.layers}), let do ${s.args.to}`);
  if (want === 'Landing') check(s.args.smiles > 2, `${what}: odmena ostala (úsmevy 2 → ${s.args.smiles})`);
  ctx.entries = {};
  let flat = null;   // čísla v 2D náhrade: tri, z 3D sa neberie nič
  await drive(game, ctx, { to: 'Payout', hook: async () => { flat ||= await game.run((R) => { const q = R.scene(); return q.sys.settings.key === 'Touchdown' && q.stands?.pads.map((p) => p.n); }); return false; } });
  if (want === 'Touchdown') check(flat?.length === 3 && flat.every(Number.isInteger), `${what}: 2D pristátie má tri čísla (${flat})`);
  check(ctx.entries.Payout.data.to === 'rim', `${what}: hra došla k výplate`);
}

export async function pristatie3dStrata(game, ctx) {
  await fault(game, ctx, 'strata pri zakrývaní letu', 'closing', 'Touchdown');
  await fault(game, ctx, 'strata pri príprave pristátia', 'prepare', 'Touchdown');
  await fault(game, ctx, 'strata na priblížení', 'approach', 'Touchdown');
  await fault(game, ctx, 'strata pod oblakom obletu', 'cloud', 'Touchdown');
  await fault(game, ctx, 'strata po dosadnutí', 'roll', 'Landing');
  await fault(game, ctx, 'strata pri stojiskách', 'stand', 'Landing');
  await fault(game, ctx, 'chyba v kreslení', 'approach', 'Touchdown', 'throw');
  ctx.check(takeLogged(game, '[pristátie]') === 1, 'chyba pristátia je v konzole raz');
  await game.goto({ let3d: '1' });
  await atPort(game);
  await game.run((R) => R.load());
  await startLanding(game);
  await lostGoingHome(game, ctx, 'pristátie');
  ctx.check(await loops(game) === 0, 'po ňom nič nehrá');

  await gaugesBroken(game, ctx);

  // Pokazené dáta pristátia: 3D let a staré pristátie.
  if (!ctx.server) { ctx.log('  preskočené: pri --url sa dáta na serveri nedajú meniť'); return; }
  ctx.server.live.rewrite = brokenLanding.rewrite;
  await game.goto({ let3d: '1' });
  ctx.entries = {};
  await atPort(game);
  await startFlight(game, { from: 'bts', to: 'zur' });
  await game.run((R) => { const s = R.scene(); s.elapsed = s.flight.durationSec * 0.95; });
  await drive(game, ctx, { to: 'Landing' });
  ctx.check(!ctx.entries.Touchdown3d && !!ctx.entries.Touchdown, 'pokazené dáta pristátia: 3D let a staré pristátie');
  const n = takeLogged(game, '[pristátie]');
  ctx.check(n === 1 && takeLogged(game, '[let]') === 0 && takeLogged(game, '[vzlet]') === 0, `chyba dát pristátia je v konzole raz (${n}×), ostatné sú v poriadku`);
}
