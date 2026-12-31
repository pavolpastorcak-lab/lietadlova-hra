// Hranie letu v 3D (L1): celá cesta s výplatou, dlaň, poloha obrazu, skrytie hry, domov uprostred,
// desať letov a pamäť, strata grafiky a chyba v kreslení uprostred letu, pokazené dáta. Vzhľad a rozpočet: flight3dLook.mjs.
import { checkFlight, drive, readSave, timed, waitScene } from './drive.mjs';
import { flightMistake } from './chaosFlight.mjs';
import { inFlight, startFlight } from './flight3dLook.mjs';
import * as light from './light3d.mjs';
import { atPort, goHome, tapIcon } from './pending.mjs';
import { FLIGHT_PLAYERS } from './playFlight.mjs';
import { checkFlash, watchTakeoff } from './takeoff3dLook.mjs';

const NEXT = { Apron3d: ['Takeoff3d'], Takeoff: ['Takeoff3d', 'Flight3d'], Takeoff3d: ['Flight3d'] };   // od L2 aj vzlet v 3D
export const brokenFlight = { rewrite: (name, body) => (name === '/data/port/flight.json' ? Buffer.from('{"camera":{"dist":120}}') : body) };

// Najväčšia odchýlka obrazu lietadla a vecí pri ňom od pravidiel (herné px), zmeraná skutočnou kamerou.
const offset = (game) => game.run((R) => {
  const s = R.scene(), v = s.view, c = v.camera, win = v.win, p = v.plane.root.position.clone();
  if (v.shake || v.turb?.env > 0) return 0;   // otras mohol prísť až po predošlom čítaní: overí sa v tom istom kroku ako meranie
  const off = (q, x, y) => { q.project(c); return Math.hypot((q.x * win.w) / 2 / win.k - (x - 640), (-q.y * win.h) / 2 / win.k - (y - 400)); };
  c.updateMatrixWorld();
  let worst = off(p, s.plane.x, s.plane.y);
  const count = {};
  for (const a of v.actors.live) {
    const n = count[a.kind] = (count[a.kind] ?? -1) + 1;
    if (a.x > 1080 || a.left || a.pop || a.kind === 'bird') continue;   // vták sa jemne pohupuje
    v.actors.meshes[a.kind].getMatrixAt(n, v.actors.o.matrix);
    worst = Math.max(worst, off(p.setFromMatrixPosition(v.actors.o.matrix), a.item.x, a.item.y));
  }
  return worst;
});
const shake = (game) => game.run((R) => R.scene().view.shake);
const gusting = (game) => game.run((R) => R.scene().view?.turb?.env > 0);
const hud = (game) => game.run(() => {
  const box = document.querySelector('#hall .flight');
  return box && { stars: Number(box.querySelector('b').textContent), sad: [...box.children].filter((n) => n.children.length === 2 && n.children[1].style.visibility === 'visible').length };
});
const gpu = (game) => game.run((R) => { const i = R.scene().world.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length }; });
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);
const text = (a) => Object.entries(a).map(([k, v]) => `${k} ${v}`).join(', ');

/** Celý let: hádanka, vzlet, 3D let so zberom a nárazom, výplata. */
export async function let3dLet(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.listen());
  const before = await readSave(game);
  const dusk = await light.pin(game, 1.2);   // medzi súmrakom a nocou
  await tapIcon(game);
  await waitScene(game, 'Apron3d');
  await watchTakeoff(game);
  await drive(game, ctx, { to: 'Flight3d', next: NEXT });
  await inFlight(game);
  await game.run((R) => R.scene().mid.skip());   // medzihru skúša let3d-zozadu; tu sa meria obraz pri pravidlách
  await light.checkStart(game, ctx, dusk, 1.2, [0, 1]);
  await checkFlash(game, ctx);
  await game.pause(500);
  const start = await gpu(game);
  await flightMistake(game, ctx, 'Flight3d');
  await inFlight(game);

  // Skrytá hra (iná aplikácia) let zastaví, po návrate pokračuje z toho istého miesta.
  const at = () => game.run((R) => R.scene().elapsed);
  await game.run((R) => {   // skrytá stránka v prehliadači nedostáva snímky
    const raf = window.requestAnimationFrame, held = [];
    window.requestAnimationFrame = (fn) => held.push(fn);
    R.show = () => { window.requestAnimationFrame = raf; held.forEach((fn) => raf(fn)); R.game.events.emit('visible'); };
    R.game.events.emit('hidden');
  });
  await game.pause(100);
  const hidden = await at();
  await game.pause(3000);
  const back = await at();
  await game.run((R) => { R.show(); });
  await game.pause(300);
  const later = await at();
  check(back === hidden && later > back && later - back < 1.2, `skrytá hra stojí (${hidden.toFixed(1)} → ${back.toFixed(1)} s), potom letí ďalej (${later.toFixed(1)} s)`);

  // Náraz: smutná tvár a zvuk, hviezdy neubudnú.
  const stars = (await hud(game)).stars;
  const { hit, shaken } = await timed(game, async (wait) => {   // otras trvá 250 ms: čítame presne 120 ms po náraze
    await game.run((R) => {
      const s = R.scene(), r = s.rules, item = { kind: 'cloud', x: r.plane.x + 90, y: r.plane.y, dx: 0, hit: { w: 150, h: 90 } };
      r.invuln = 0;
      r.items.push(item);
      s.view.react({ type: 'spawn', item });
    });
    await wait(120);
    return { hit: await hud(game), shaken: await shake(game) };
  });
  check(hit.sad >= 1 && hit.stars >= stars && shaken > 0, `náraz: smutných tvárí ${hit.sad}, hviezdy ${stars} → ${hit.stars}, obraz sa zatrasie`);

  let worst = 0, looks = 0, badHud = 0;
  const seen = light.watch(game);
  await drive(game, ctx, { to: 'Touchdown', hook: async () => {
    await seen.hook();
    if (looks++ % 12) return false;
    if (await shake(game) || await gusting(game)) return false;   // počas otrasu a turbulencie sa obraz hýbe zámerne
    const s = await game.run((R) => (R.scene().live ? R.scene().stars : null));
    if (s === null) return false;
    worst = Math.max(worst, await offset(game));
    if ((await hud(game)).stars < s) badHud++;
    ctx.gpu = await gpu(game);
    return false;
  } });
  check(worst > 0 && worst <= 3, `obraz sedí s pravidlami do ${worst.toFixed(2)} px (strop 3)`);
  check(badHud === 0, 'počítadlo hviezd ukazuje pozbierané hviezdy');
  check(same(start, ctx.gpu), `počas letu sa nič nevytvorilo: ${text(start)} → ${text(ctx.gpu)}`);
  const heard = await game.run((R) => R.played);
  check(['sfx_bump', 'sfx_star'].every((k) => heard.includes(k)), 'zaznel náraz aj hviezdička');
  await drive(game, ctx, { to: 'Landing', hook: async () => { await seen.hook(); return false; } });
  light.checkEnd(ctx, seen, { arrive: 2.2, look: 'night', rain: true });   // Londýn je trasa na súmrak: o krok ďalej
  await light.checkQuiz(game, ctx);
  await light.checkSaved(game, ctx);
  check(!!ctx.entries.Touchdown3d && await game.run((R) => R.scene().sys.settings.key === 'Landing3d' && !['steer', 'gauges', 'cloudWipe', 'throttle'].some((id) => document.getElementById(id))), 'po lete je pristátie v 3D a po ňom sú prvky letu preč (ďalej vlajky na letisku)');
  await drive(game, ctx, { to: 'Hangar' });
  const after = ctx.entries.Hangar.save, payout = ctx.entries.Payout.data;
  check(!ctx.entries.Flight, 'starý let sa nespustil');
  await drive(game, ctx, { to: 'Map' });
  await checkFlight(game, ctx, { from: 'bts', to: 'lon', before, after, payout });
  await light.rainNight(game, ctx);
}

// Hodnoty letiska, na ktoré let nesmie siahnuť.
const portState = (game) => game.run(async (R) => {
  const { uniforms: u } = await import(new URL('./src/three/material.js', location.href).href);
  const w = R.scene().world, r = w.renderer;
  return { night: w.night.toFixed(3), uNight: u.night.value.toFixed(3), warm: u.warm.value.getHexString(), points: Math.round(u.pointScale.value), ratio: r.getPixelRatio(), clear: r.getClearAlpha(), parts: w.scene.children.length, fog: w.scene.fog?.color.getHexString(), locked: !!w.locked };
});

export async function let3dDomov(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.load());
  const save = await readSave(game), before = await portState(game);
  await startFlight(game, { to: 'dxb', plane: 'zelene' });
  await game.run((R) => { const s = R.scene(); s.elapsed = s.flight.durationSec * 0.8; });   // tma nad púšťou
  for (let i = 0; i < 20; i++) await FLIGHT_PLAYERS.Flight(game);
  check(await game.run((R) => R.scene().view.u.night.value > 0.5), 'v lete je noc');
  await goHome(game);
  await game.pause(1500);
  const after = await portState(game), now = await readSave(game);
  check(same(before, after), `letisko je po nočnom lete rovnaké (${text(after)})`);
  check(now.coins === save.coins && now.location === save.location && now.fuel === save.fuel, 'domov uprostred letu: nič sa neúčtuje');
  check(await game.run((R) => R.mods.audio.activeLoops() === 0), 'po odchode z letu nehrajú slučky');

  const memory = [];
  for (let i = 0; i < 14; i++) {
    await startFlight(game, { to: ['zur', 'ath', 'dxb', 'sto'][i % 4], plane: ['zelene', 'modre', 'cervene'][i % 3] });
    await game.pause(300);
    memory.push(await gpu(game));
    await goHome(game);
  }
  // Prvé štyri lety raz postavia tri typy lietadiel a zrážky (Štokholm), potom už nesmie pribudnúť nič.
  check(same(memory[3], memory[13]), `po 10 letoch pamäť grafiky nerastie: ${text(memory[3])} → ${text(memory[13])}`);
}

const progress = (game) => game.run((R) => {
  const s = R.scene();
  return { scene: s.sys.settings.key, stars: s.stars, elapsed: s.elapsed, happy: s.rules.faces.smiling(), items: s.items.map((o) => `${o.kind} ${o.y.toFixed(1)}`), x: s.plane.x, y: s.plane.y };
});

// Uprostred letu s hviezdou a smutnou tvárou nastane porucha: starý let pokračuje z toho istého miesta a doletí.
// home = kam vedie domov: po strate grafiky plochá mapa, po chybe v lete ostáva 3D letisko.
async function breakdown(game, ctx, what, home, fault) {
  const { check } = ctx;
  await startFlight(game, { to: 'zur' });
  await game.run((R) => {
    const s = R.scene(), r = s.rules;
    s.elapsed = r.flight.durationSec * 0.6;
    r.invuln = 0;
    for (const [kind, w, h, dx] of [['star', 60, 60, 80], ['cloud', 150, 90, 100]]) { const item = { kind, x: r.plane.x + dx, y: r.plane.y, dx: 0, hit: { w, h } }; r.items.push(item); s.view.react({ type: 'spawn', item }); }
  });
  await game.pause(700);
  const a = await progress(game);
  await game.run((R) => {
    const r = R.scene().rules, step = r.step, F = R.game.scene.getScene('Flight'), create = F.create;
    R.rules = r;
    R.flightEnd = R.at = R.two = null;
    // Čas a poloha priamo v hre, pri poruche a pri štarte starého letu: čakanie robota (pod záťažou aj 2 s) sa neráta.
    R.spot = (of = r) => ({ elapsed: of.elapsed, x: of.plane.x, y: of.plane.y });
    F.create = function (args) { F.create = create; const out = create.call(this, args); R.two = R.spot(this.rules); return out; };
    // Úsmevy v okamihu konca letu: v tom istom kroku sa tvár môže usmiať až po udalosti finish.
    r.step = (delta) => { const events = step(delta); R.flightEnd = events.find((e) => e.type === 'finish') || R.flightEnd; return events; };
  });
  await fault();
  await waitScene(game, 'Flight2d');
  const b = await progress(game);
  check(a.stars >= 1 && b.stars >= a.stars && a.happy === 3 && b.happy >= 3, `${what}: hviezdy ${a.stars} → ${b.stars}, usmiatych ${a.happy} → ${b.happy} zo 4`);
  const { at, two } = await game.run((R) => ({ at: R.at, two: R.two }));
  check(!!at && !!two && two.elapsed >= at.elapsed && two.elapsed - at.elapsed < 2 && Math.hypot(two.x - at.x, two.y - at.y) < 60, `${what}: let pokračuje na ${two?.elapsed.toFixed(1)} s (pri poruche ${at?.elapsed.toFixed(1)}), lietadlo na mieste`);
  check(await game.run((R) => R.game.canvas.style.visibility === '' && document.getElementById('hall').style.display === 'none'), `${what}: 3D vrstva je skrytá, starý let vidno`);
  check(await game.run((R) => R.scene().rules === R.rules), `${what}: starý let má tie isté pravidlá`);
  await drive(game, ctx, { to: 'Touchdown' });
  const end = ctx.entries.Touchdown.data, done = await game.run((R) => R.flightEnd);   // robot po poruche ďalej naráža
  check(end.stars >= b.stars && !!done && end.flightSmiles === done.flightSmiles && !('carry' in end), `${what}: dolet v 2D, hviezdy ${end.stars}, úsmevy z letu ${end.flightSmiles} (pri konci letu ${done?.flightSmiles})`);
  await game.up();
  await game.pause(300);
  await game.tap(70, 70);
  await waitScene(game, home, 15000);
  await game.pause(1500);
  check(await game.run((R) => R.mods.audio.activeLoops() === 0), `${what}: po návrate domov nehrajú slučky`);
}

// Grafika sa stratí, keď sa už zaťahuje odchodová opona. Vráti, čo let v tej chvíli odovzdával; počet štartov starého letu je R.old.
async function lostCurtain(game, leave) {
  await game.goto({ let3d: '1' });
  await atPort(game);
  await game.run((R) => R.load());
  await startFlight(game, { to: 'zur' });
  await game.run((R) => {
    const s = R.scene(), close = s.closeCurtain, F = R.game.scene.getScene('Flight'), create = F.create;
    R.old = 0;
    F.create = function (a) { R.old++; return create.call(this, a); };
    const lose = () => {
      s.world.renderer.domElement.addEventListener('webglcontextlost', () => { R.lost = { scene: R.scene().sys.settings.key, going: !!s.__going || s.closing, leaving: !!s.leaving || !!s.next }; }, { capture: true, once: true });
      R.want = { stars: s.rules.stars, flightSmiles: s.rules.faces.smiling(), smiles: s.args.smiles };
      s.world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
    };
    s.closeCurtain = (...a) => { close.apply(s, a); lose(); };
    const tick = () => { if (s.closing) lose(); else if (R.scene() === s) requestAnimationFrame(tick); };   // koniec letu do 3D pristátia zakrýva oblak (L3)
    tick();
  });
  await leave();
}
const lost = (game) => game.run((R) => ({ ...R.lost, want: R.want, old: R.old }));

/** Koniec letu a domov so stratou grafiky počas opony: ten istý odchod, žiadny nový let, výplata raz. */
async function lostLeaving(game, ctx) {
  const { check } = ctx;
  ctx.entries = {};
  await lostCurtain(game, async () => {
    ctx.before = await readSave(game);
    await game.run((R) => {
      const s = R.scene(), r = s.rules, item = { kind: 'star', x: r.plane.x + 60, y: r.plane.y, dx: 0, hit: { w: 60, h: 60 } };
      r.items.push(item);
      s.view.react({ type: 'spawn', item });
    });
    await game.pause(400);
    await game.run((R) => { const s = R.scene(); s.elapsed = s.flight.durationSec - 0.3; });
  });
  await waitScene(game, 'Touchdown');
  const a = await lost(game), got = await game.run((R) => R.scene().args);
  check(a.scene === 'Flight3d' && a.going && a.leaving && a.old === 0, 'strata počas opony alebo oblaku: scéna už odchádzala, starý let sa nespustil');
  check(a.want.stars >= 1 && got.stars === a.want.stars && got.flightSmiles === a.want.flightSmiles && got.smiles === a.want.smiles + a.want.flightSmiles, `strata počas opony: pristátie dostalo hviezdy ${got.stars} (${a.want.stars}) a úsmevy z letu ${got.flightSmiles} (${a.want.flightSmiles})`);
  await drive(game, ctx, { to: 'Hangar' });
  const after = ctx.entries.Hangar.save, payout = ctx.entries.Payout.data;
  game.flat = true;   // bez grafiky je domovom mapa
  await drive(game, ctx, { to: 'Map' });
  await checkFlight(game, ctx, { from: 'bts', to: 'zur', before: ctx.before, after, payout });
  const now = await readSave(game);
  check(now.coins === after.coins && !now.due && await game.run((R) => R.old) === 0, `výplata raz: mince ${after.coins} → ${now.coins}, dlh ${now.due ? 'ostal' : 'žiadny'}`);

  await lostCurtain(game, async () => { await game.up(); await game.pause(300); await game.tap(70, 70); });
  await waitScene(game, 'Map', 15000);
  game.flat = false;
  const h = await lost(game);
  check(h.scene === 'Flight3d' && h.leaving && h.old === 0 && (await game.snap()).scene === 'Map', 'strata po ťuknutí na domov: mapa, starý let sa nespustil');
}

const takeLogged = (game, tag) => { const l = game.problems.filter((p) => p.includes(tag)); l.forEach((p) => game.problems.splice(game.problems.indexOf(p), 1)); return l.length; };

export async function let3dStrata(game, ctx) {
  await atPort(game);
  await game.run((R) => R.load());
  await breakdown(game, ctx, 'strata grafiky', 'Map', () => game.run((R) => { R.at = R.spot(); R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); }));
  await lostLeaving(game, ctx);
  await game.goto({ let3d: '1' });
  await atPort(game);
  await game.run((R) => R.load());
  await breakdown(game, ctx, 'chyba v kreslení', 'Port', () => game.run((R) => { R.scene().view.draw = () => { R.at ||= R.spot(); throw new Error('skúšobná chyba'); }; }));
  const n = takeLogged(game, '[let]');
  ctx.check(n === 1, `chyba je v konzole raz (${n}×)`);
}

export async function let3dPokazeny(game, ctx) {
  await atPort(game);
  await game.run((R) => { R.scene().scene.start('Takeoff', { from: 'bts', to: 'zur', passengers: 4, smiles: 2 }); });
  await waitScene(game, 'Takeoff');
  await drive(game, ctx, { to: 'Touchdown' });
  ctx.check(!!ctx.entries.Flight && !ctx.entries.Flight3d, 'pokazené dáta: letí starý let');
  const n = takeLogged(game, '[let]');
  ctx.check(n === 1, `chyba dát je v konzole raz (${n}×)`);
}
