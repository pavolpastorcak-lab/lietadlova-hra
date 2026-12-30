// Vzhľad a rozpočet 3D letu (L1). Bez ROBOT_SHOTS len meria; s ROBOT_SHOTS=1 (len s --only=) ukladá out/let3d-*.png.
// Let sa pre snímky spúšťa priamo a čas trasy sa posunie, prekážky sa postavia na dohodnuté miesta.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stepUntil, timed, waitScene } from './drive.mjs';
import { turbulencie } from './flight3dTurb.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const SHOTS = !!process.env.ROBOT_SHOTS;

/** Počká, kým 3D let naozaj letí. */
export async function inFlight(game) {
  for (let i = 0; i < 1200; i++) {
    const s = await game.run((R) => { const sc = R.scene(); return sc ? { key: sc.sys.settings.key, live: !!sc.live } : null; });
    if (s?.key === 'Flight3d' && s.live) return;
    if (s?.key === 'Flight') throw new Error('namiesto 3D letu beží starý let');
    await sleep(30);
  }
  throw new Error('3D let nenabehol');
}

/** Spustí 3D let priamo z aktuálnej scény. plane = id lietadla (len v pamäti), share = podiel trasy, y = výška lietadla.
 *  Medzihru „Pohľad zozadu“ preskočí, ak ju scenár neskúša (mid). */
export async function startFlight(game, { from = 'bts', to = 'zur', plane = 'zelene', mid = false } = {}) {
  await game.run((R, o) => {
    const s = R.mods.save.get();
    s.activePlane = o.plane;
    if (!s.owned.includes(o.plane)) s.owned.push(o.plane);
    const now = R.scene();
    now.live = false;   // predošlý let sa už neráta
    now.scene.start('Flight3d', { from: o.from, to: o.to, passengers: 4, smiles: 2 });
  }, { from, to, plane });
  await inFlight(game);
  if (!mid) await game.run((R) => R.scene().mid.skip());
}

/** Postaví scénu: podiel trasy, poloha lietadla (a prsta) a veci [druh, x, y], potom chvíľu letí.
 *  Let pri tom nedoletí (pod záťažou by hra prešla do pristátia skôr, než test začne ďalší záber); hold = čas letu stojí. */
export async function pose(game, { share, x = 470, y = 380, items = [], ms = 700, clear = true, hold = false }) {
  await game.run((R, o) => {
    const s = R.scene(), r = s.rules;
    s.mid?.skip();   // medzihra by záber prekryla (budget3d štartuje let priamo)
    if (o.share !== undefined) s.elapsed = r.flight.durationSec * o.share;
    r.realStep ||= r.step;
    const stop = o.hold ? r.elapsed : r.flight.durationSec - 0.4;
    r.step = (delta) => { r.elapsed = Math.min(r.elapsed, stop); return r.realStep(delta); };
    r.targetX = r.plane.x = o.x; r.targetY = r.plane.y = o.y;
    if (o.clear) { r.items.length = 0; s.view.actors.live.length = 0; }
    r.invuln = 1e6;
  }, { share, x, y, clear, hold });
  await game.pause(ms);
  await game.run((R, o) => {
    const s = R.scene(), r = s.rules, storm = s.view.actors.storm, H = { cloud: [150, 90], stormCloud: [150 * storm, 90 * storm], bird: [90, 50], star: [60, 60] };
    if (o.clear) { r.items.length = 0; s.view.actors.live.length = 0; }
    for (const [kind, px, py] of o.items) {
      const item = { kind, x: px, y: py, dx: 0, hit: { w: H[kind][0], h: H[kind][1] } };
      r.items.push(item);
      s.view.react({ type: 'spawn', item });
    }
  }, { items, clear });
  await game.pause(40);
}

let cleared = false;
export async function shot(game, name) {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  if (!cleared) readdirSync(OUT).filter((f) => f.startsWith('let3d-') && f.endsWith('.png')).forEach((f) => rmSync(join(OUT, f)));
  cleared = true;
  writeFileSync(join(OUT, `let3d-${name}.png`), await game.screenshot());
}

const MIX = [['cloud', 800, 250], ['bird', 960, 560], ['star', 690, 520], ['star', 1120, 330], ['cloud', 1170, 640]];
const STORM = [['stormCloud', 780, 230], ['stormCloud', 1130, 600], ['cloud', 1090, 260], ['star', 880, 470], ['bird', 720, 610]];

export async function let3dVzhlad(game, ctx) {
  const { check } = ctx, worst = { calls: 0, triangles: 0 };
  await waitScene(game, 'Port');
  const measure = async (what) => {
    const c = await cost(game);
    worst.calls = Math.max(worst.calls, c.calls); worst.triangles = Math.max(worst.triangles, c.triangles);
    check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
  };
  const only = (process.env.LET3D_LOOK || '').split(',').filter(Boolean);
  const scene = async (name, route, p) => {
    if (only.length && !only.some((o) => name.startsWith(o))) return;
    await startFlight(game, route);
    await pose(game, p);
    await measure(name);
    await shot(game, name);
  };
  const ber = { from: 'bts', to: 'ber', plane: 'zelene' }, zur = { from: 'bts', to: 'zur', plane: 'modre' }, dxb = { from: 'bts', to: 'dxb', plane: 'cervene' };
  const ath = { from: 'bts', to: 'ath', plane: 'cervene' };
  await scene('zaciatok-bratislava', ber, { share: 0.02, items: MIX });
  await scene('stred', zur, { share: 0.45, items: MIX });
  await scene('hory', zur, { share: 0.96, items: MIX });
  await scene('more-sumrak', ath, { share: 0.9, items: MIX });
  await scene('sever', { from: 'bts', to: 'sto', plane: 'modre' }, { share: 0.5, items: MIX });
  await scene('dazd-burka', { from: 'bts', to: 'lon', plane: 'zelene' }, { share: 0.85, items: STORM });
  await scene('noc-stred', dxb, { share: 0.6, items: MIX });
  await scene('koniec-pust-noc', dxb, { share: 0.985, items: MIX, ms: 500 });
  await scene('koniec-mesto-noc', { from: 'bts', to: 'ast', plane: 'modre' }, { share: 0.985, items: MIX, ms: 500 });
  if (SHOTS) await details(game, scene, measure, { ber, zur, dxb, ath });
  await game.goto({ let3d: '1', season: 'xmas' });
  await waitScene(game, 'Port');
  if (SHOTS) await scene('step-sneh', { from: 'bts', to: 'ast', plane: 'cervene' }, { share: 0.8, items: MIX });
  await scene('sneh-noc', { from: 'bts', to: 'ast', plane: 'cervene' }, { share: 0.93, items: [...MIX, ...STORM] });   // najhorší prípad: Albatros, sneh, noc, plno vecí
  const alps = { from: 'zur', to: 'bts', plane: 'zelene' };
  if (SHOTS) {
    await scene('sneh-den', alps, { share: 0.1, items: MIX });
    await game.viewport(1280, 800, 0.25);
    await scene('320-sneh', alps, { share: 0.1, items: MIX });
    await game.viewport();
  }
  await turbulencie(game, ctx, measure);
  await takeOver(game, ctx);
  console.log(`[let3d] najviac ${worst.calls} vykreslení, ${worst.triangles} trojuholníkov`);
}

async function details(game, scene, measure, R) {
  const at = (fn, arg) => game.run(fn, arg);
  // náraz a zber hviezdy
  await scene('naraz', R.zur, { share: 0.3, x: 520, items: [['star', 900, 300]] });
  await at((r) => { const s = r.scene(), q = s.rules; q.invuln = 0; const item = { kind: 'cloud', x: 640, y: 390, dx: 0, hit: { w: 150, h: 90 } }; q.items.push(item); s.view.react({ type: 'spawn', item }); });
  await timed(game, async (wait) => { await wait(200); await shot(game, 'naraz'); });   // hodiny stoja aj počas fotenia
  await scene('hviezda', R.ath, { share: 0.75, x: 520, items: [] });
  await at((r) => { const s = r.scene(), q = s.rules, item = { kind: 'star', x: 720, y: 360, dx: 0, hit: { w: 60, h: 60 } }; q.items.push(item); s.view.react({ type: 'spawn', item }); });
  await timed(game, async (wait) => { await wait(270); await shot(game, 'hviezda'); });
  // poryv vetra
  await scene('vietor', { from: 'bts', to: 'dub', plane: 'zelene' }, { share: 0.4, items: [['bird', 900, 300]] });
  for (let i = 0; i < 60; i++) {
    if (await at((r) => (r.scene().rules.wind.show?.alpha || 0) > 0.95)) break;
    await game.pause(200);
  }
  await game.pause(200);
  await shot(game, 'vietor');
  // tri okná a zmenšenina na 320 px
  for (const [w, h] of [[1600, 720], [1024, 900]]) {
    await game.viewport(w, h);
    await scene(`okno-${w}x${h}`, R.zur, { share: 0.5, items: MIX });
  }
  await game.viewport(1280, 800, 0.25);
  for (const [name, route, share, items] of [['den', R.ber, 0.02, MIX], ['more', R.ath, 0.9, MIX], ['noc', R.dxb, 0.6, MIX], ['burka', { from: 'bts', to: 'lon', plane: 'zelene' }, 0.85, STORM]]) {
    await scene(`320-${name}`, route, { share, items });
  }
  await game.viewport();
  // pohľad zozadu (pripravený pre L2 a L3)
  await scene('pred-otocenim', R.zur, { share: 0.9, items: [] });
  await at((r) => r.scene().view.lookRear());
  await game.pause(200);
  await measure('zozadu');
  await shot(game, 'zozadu');
}

/** Odovzdanie pre L2 a L3: let prevezme záber vzletu bez opony a sám sa otočí nabok, na konci odovzdá záber a svoj pohľad. */
export async function takeOver(game, { check }) {
  await startFlight(game, {});
  await game.run((R) => R.scene().view.lookRear());
  const look = () => game.run((R) => { const s = R.scene(); return { shot: { ...s.view.shot }, x: s.plane.x, y: s.plane.y, items: s.items.length, args: 'handoff' in s.args, dark: R.seen.dark, turn: !!s.view.turn }; });
  // Otočka trvá 0,8 s herného času (0,2 s skutočného): pri voľne bežiacich hodinách ju záťaž preskočí.
  const { taken, first, mid, last } = await timed(game, async (wait) => {
    const taken = await game.run(async (R) => {
      const v = R.scene().view, from = { ...v.shot }, s = R.scene(), curtain = s.overlay.curtain, seen = { dark: 0 };
      s.overlay.curtain = (a, c) => { seen.dark = Math.max(seen.dark, a); curtain.call(s.overlay, a, c); };
      R.seen = seen; R.undo = () => { s.overlay.curtain = curtain; };
      s.live = false;
      s.scene.start('Flight3d', { from: 'bts', to: 'zur', passengers: 4, smiles: 2, handoff: { shot: from } });
      return from;
    });
    await stepUntil(game, wait, (R) => { const s = R.scene(); return s?.sys.settings.key === 'Flight3d' && !!s.live; }, null, '3D let s prevzatým záberom', 120000);
    const first = await look();
    await wait(350);
    const mid = await look();
    await wait(1200);
    return { taken, first, mid, last: await look() };
  });
  await game.run((R) => R.undo());
  check(first.dark === 0 && last.dark === 0 && !first.args, 'prevzatie záberu: bez opony');
  check(first.shot.yaw > taken.yaw * 0.9 && mid.shot.yaw < first.shot.yaw && mid.shot.yaw > 0 && last.shot.yaw === 0 && !last.turn, `záber sa otočí nabok: ${[first, mid, last].map((s) => Math.round((s.shot.yaw * 180) / Math.PI)).join('° → ')}°`);
  check(first.x === 300 && first.y === 400 && mid.items === 0, `začína na 300, 400, počas otáčania nie je v obraze žiadna prekážka (${mid.items})`);
}
