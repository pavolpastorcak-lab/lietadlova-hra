// Zmes verzií (O2): stránka v66 beží, keď cache prevezme nová verzia. zmes-a = uprostred hrania, zmes-b-data a
// zmes-b-obrazky = uprostred štartu (brána v stránke podrží požiadavky, kým nová verzia prevezme), stary-save =
// kód v66 nad save verzie 10 z novej verzie (C) a zápis starej stránky cez novší save pri dvoch oknách (D).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drive, flight, readSave, until, waitScene } from './drive.mjs';
import { NEXT } from './stops.mjs';
import { select } from './globeRoute.mjs';
import { confirmFlight } from './globeHands.mjs';
import { bezHydro, ROOT, checkMigration, diff, old, oldTree, openPort, saved, storage, switchToNew, takeover, version } from './prechodStary.mjs';
import { buildBridge, installed, openPin } from './prechod.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function snapshot(game, name, ctx) {
  mkdirSync(join(ROOT, 'tests', 'robot', 'out'), { recursive: true });
  writeFileSync(join(ROOT, 'tests', 'robot', 'out', `${name}.png`), await game.screenshot());
  ctx.log(`    snímka tests/robot/out/${name}.png`);
}
// Čo hra v zmesi hlásila: zapíše sa ako nález a zo zoznamu problémov scenára sa vyberie.
function findings(game, ctx, what) {
  const problems = game.problems.splice(0), warnings = game.warnings.splice(0);
  [...new Set(problems)].forEach((p) => ctx.log(`    ${what}, chyba: ${p.split('\n')[0]}`));
  [...new Set(warnings)].forEach((w) => ctx.log(`    ${what}, ${w}`));
  return { problems, warnings };
}

export async function oneOldFlight(game, ctx, to) {
  const d = await old('drive.mjs');
  await d.waitScene(game, 'Map');
  ctx.to = to;
  await d.flight(game, ctx);
}

// Po úplnom zatvorení a otvorení musí bežať čistá nová verzia s celým postupom.
async function cleanStart(game, ctx, before) {
  await game.closeApp();
  const v = await openPort(game);
  const after = await storage(game);
  ctx.check(v === 12, `po zatvorení a otvorení beží čistá nová verzia (save ${v})`);
  checkMigration(ctx, before, after, 'po zmesi');
  await flight(game, Object.assign(ctx, { to: await openPin(game) }));
  findings(game, ctx, 'čistý štart');
}

export async function zmesA(game, ctx) {
  await installed(game, ctx);
  await oneOldFlight(game, ctx, 'ber');
  const install = switchToNew(ctx.server);
  ctx.check(await openPort(game) === 6, 'stránka v66 beží, nová verzia sa sťahuje');
  await install.waitHeld();
  install.release();
  await takeover(game);
  findings(game, ctx, 'pred prevzatím');
  await game.run((R) => R.listen());
  const count = (await readSave(game)).coins, seen = game.responses.length;
  await oneOldFlight(game, ctx, 'bts');
  const taken = [...new Set(game.responses.slice(seen).map((r) => new URL(r.url).pathname))];
  ctx.log(`    po prevzatí si stránka v66 počas letu vypýtala ${taken.length} súborov: ${taken.slice(0, 10).join(', ')}`);
  const s = await readSave(game);
  ctx.check(s.coins > count && s.location === 'bts' && s.saveVersion === 6, `v66 na cache novej verzie odletela celý let (mince ${count} → ${s.coins})`);
  findings(game, ctx, 'v66 po prevzatí');
  await snapshot(game, 'zmes-a', ctx);
  await cleanStart(game, ctx, await storage(game));
}

// Brána: XHR, ktorých adresa obsahuje `part`, čakajú na __release() (Phaser nimi ťahá dáta aj obrázky).
const gate = (part) => `(() => {
  const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send, held = [];
  XMLHttpRequest.prototype.open = function (m, u, ...r) { this.__u = String(u); return open.call(this, m, u, ...r); };
  XMLHttpRequest.prototype.send = function (...a) {
    if (this.__u.includes(${JSON.stringify(part)}) && !window.__go) { held.push({ u: this.__u, f: () => send.apply(this, a) }); return undefined; }
    return send.apply(this, a);
  };
  window.__held = held;
  window.__release = () => { window.__go = true; const all = held.splice(0); all.forEach((h) => h.f()); return all.map((h) => h.u); };
})();`;

const midStart = (part, name) => async (game, ctx) => {
  await installed(game, ctx);
  await oneOldFlight(game, ctx, 'ber');
  const before = await storage(game);
  const install = switchToNew(ctx.server);
  const { identifier } = await game.send('Page.addScriptToEvaluateOnNewDocument', { source: gate(part) });
  await game.goto();
  await until(game, () => window.__held.length > 0, null, 'brána nič nepodržala', 60000);
  await install.waitHeld();
  install.release();
  await takeover(game);
  const seen = game.responses.length;
  const held = await game.run(() => window.__release());
  await game.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  ctx.log(`    brána: ${held.length} požiadaviek „${part}“ odišlo až po prevzatí novou verziou`);
  let scene = null;
  try { scene = (await waitScene(game, 'Port', 90000)).scene; } catch (e) { ctx.log(`    hra sa nedostala na letisko: ${e.message}`); }
  await sleep(1500);
  const state = await game.run((R) => ({ scene: R.snap().scene, canvas3d: !!document.querySelector('#port'), canvases: document.querySelectorAll('canvas').length }));
  ctx.check(!!state.scene && !['Boot', 'Preload'].includes(state.scene), `syn nevidí čiernu ani zaseknutú obrazovku (scéna ${state.scene}, 3D letisko ${state.canvas3d ? 'áno' : 'nie'})`);
  const after = game.responses.slice(seen).map((r) => new URL(r.url).pathname).filter((p) => /\.(js|json)$/.test(p));
  ctx.log(`    po prevzatí stránka v66 dostala z novej verzie ${after.length} súborov js/json: ${after.slice(0, 12).join(', ')}${after.length > 12 ? ' …' : ''}`);
  await snapshot(game, name, ctx);
  if (scene) {
    try {
      await oneOldFlight(game, ctx, 'bts');
      ctx.log('    v zmiešanom stave sa dal odletieť celý let');
    } catch (e) { ctx.log(`    v zmiešanom stave sa let nedal dohrať: ${e.message}`); await snapshot(game, `${name}-let`, ctx); }
  }
  findings(game, ctx, 'zmes pri štarte');
  const mixed = await storage(game), m = saved(mixed), b = saved(before);
  ctx.check(m.coins >= b.coins && diff(bezHydro(m.planes), bezHydro(b.planes)).length === 0 && !mixed['lietadla.save.bak'], `postup v zmesi ostal (mince ${b.coins} → ${m.coins}, verzia ${m.saveVersion})`);
  // Ak zmiešaná stránka save už zmigrovala, porovnanie ide od stavu pred zmesou.
  await cleanStart(game, ctx, m.saveVersion === 6 ? mixed : before);
};
export const zmesData = midStart('/data/', 'zmes-b-data');
export const zmesObrazky = midStart('/assets/sprites/', 'zmes-b-obrazky');

// Plná nádrž ťukom na nádrž na výbere cieľa (bez nej druhý let za sebou nedoletí).
async function fill(game) {
  await waitScene(game, 'Map');
  const tank = await game.run((R) => R.mods.data.get('economy').fuel.tank);
  await game.tap(tank.x, tank.y);
  await game.pause(2500);
}

// Počítadlo času hrania beží samo, do porovnania nepatrí.
export const played = (lines) => lines.filter((l) => !/^lietadla\.stats\.[\w.-]*sec: /.test(l));

// Skutočný save hraný v bežiacom strome (od v10): lety, album, úroveň, stavba a rozletená cesta v zastávke.
export async function richSave(game, ctx, version = 12) {
  await fill(game);
  await flight(game, Object.assign(ctx, { to: 'ber' }));
  await fill(game);
  await flight(game, Object.assign(ctx, { to: 'zur' }));
  await fill(game);
  await flight(game, Object.assign(ctx, { to: 'bts' }));   // stavia sa len doma
  await openPort(game);
  await game.run((R) => { const s = R.mods.save.get(); s.coins += 700; s.build.open.bridge = 1; R.mods.save.save(); });
  ctx.log('    ručne v teste: +700 mincí a odomknutý most (stavba ide cez kladivko)');
  await openPort(game);
  await until(game, (R) => !!R.scene().construction, null, 'kladivko');
  await buildBridge(game);
  await game.tapElement('#port .hammer');
  await game.pause(500);
  await fill(game);
  const goal = await until(game, (R) => (R.scene().zones || []).find((z) => z.state === 'open' && z.route?.length === 3)?.d.id, null, 'cieľ so zastávkou');
  await select(game, goal);
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  await drive(game, ctx, { to: 'Takeoff' });
  await drive(game, ctx, { to: 'Port', next: NEXT });
  await game.pause(1500);
  const V = await storage(game), v = saved(V);
  ctx.check(v.saveVersion === version && !!v.trip && Object.keys(v.album.visits).length >= 3 && v.pilot.level >= 1 && v.build.spots.bridge === 'bridge',
    `save z novej verzie: album ${Object.keys(v.album.visits).join(', ')}, úroveň ${v.pilot.level}, most, cesta ${v.trip?.route.join('–')} v zastávke`);

  return V;
}

// C a D. Server a stránka bez service workera: ten istý profil, raz dnešný strom, raz v66.
export async function staryKodNovySave(game, ctx) {
  const toOld = () => { ctx.server.live.root = oldTree(); };
  const toNew = () => { ctx.server.live.root = null; };
  const V = await richSave(game, ctx), v = saved(V);

  // C: v66 ho načíta a zapíše.
  toOld();
  ctx.check(await openPort(game) === 6, 'v66 otvorila save verzie 10 a naštartovala');
  const W = await storage(game);
  const onLoad = played(diff(V, W));
  onLoad.forEach((l) => ctx.log(`    v66 po načítaní zmenila: ${l}`));
  ctx.check(!W['lietadla.save.bak'] && !onLoad.length, `v66 save iba načítala a zapísala späť (${onLoad.length} rozdielov)`);
  const kept = saved(W).trip;
  const d = await old('drive.mjs'), stops = await old('stops.mjs');
  if (kept) {
    if ((await stops.button(game)).state === 'fuel') await stops.refuel(game, ctx);
    await stops.press(game, 'go');
    await d.waitScene(game, 'Takeoff');
    await d.drive(game, ctx, { to: 'Hangar', next: stops.NEXT });
    await d.drive(game, ctx, { to: 'Map' });
    ctx.log('    v66 cestu z novej verzie zachovala a doletela ju');
  } else {
    ctx.log('    v66 rozletenú cestu z novej verzie zahodila');
    await oneOldFlight(game, ctx, 'ber');
  }
  const X = await storage(game);
  toNew();
  ctx.check(await openPort(game) === 12, 'nová verzia save po v66 znova otvorila');
  const Y = await storage(game);
  const whole = diff(V, Y);
  whole.forEach((l) => ctx.log(`    V (pred v66) → po v66 a znova v novej: ${l}`));
  const lost = ['album', 'pilot', 'decor', 'build', 'planes', 'owned', 'unlocked'].flatMap((k) => diff(v[k], saved(Y)[k], k));
  ctx.check(!lost.length && !Y['lietadla.save.bak'], `album, úroveň, ozdoby, stavby a lietadlá po v66 celé (stratené: ${lost.join('; ') || 'nič'})`);
  const fixed = played(diff(X, Y));
  fixed.forEach((l) => ctx.log(`    nová verzia po v66 zmenila: ${l}`));
  ctx.check(!fixed.length, `nová verzia na save po v66 nič neopravovala (${fixed.length} rozdielov)`);

  // D (známe riziko, nie je to kontrola): stará stránka drží v pamäti save 6, druhé okno medzitým zapísalo 10.
  toOld();
  await game.run(() => { localStorage.clear(); });
  await openPort(game);
  await oneOldFlight(game, ctx, 'ber');
  await openPort(game);
  const mine = await storage(game);
  await game.run((R, s) => localStorage.setItem('lietadla.save', s), Y['lietadla.save']);   // druhé okno s novou verziou
  await game.run((R) => R.mods.save.save());   // ľubovoľná akcia starej stránky
  const Z = await storage(game);
  diff(Y['lietadla.save'], Z['lietadla.save']).forEach((l) => ctx.log(`    D: stará stránka prepísala ${l}`));
  toNew();
  await openPort(game);
  const end = await readSave(game);
  ctx.log(`    D nameraný dôsledok: album ${Object.keys(end.album.visits).join(', ') || 'prázdny'}, úroveň ${end.pilot.level}, stavby ${Object.keys(end.build.spots).join(', ') || 'žiadne'}, mince ${end.coins} (stará stránka mala ${saved(mine).coins}, nové okno ${saved(Y).coins})`);
  findings(game, ctx, 'stary-save');
  ctx.check(await version(game) === 12, 'po D sa nová verzia otvorí');
}
