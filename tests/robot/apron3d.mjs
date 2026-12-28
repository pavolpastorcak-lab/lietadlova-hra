// Uvoľňovanie cesty v 3D (C1). Let začína rozrobeným odbavením po nástupe (lietadla.pending), ťuk na ikonu vedie do hádanky.
// Snímky (ROBOT_SHOTS=1, len s --only=) idú do out/cesta3d-*.png.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitScene } from './drive.mjs';
import { KEY, pendingStore, tapIcon, atPort } from './pending.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
export const DONE = ['checkin', 'bags', 'security', 'boarding', 'gate'];
export const apronStore = (extra) => pendingStore({ done: DONE, seed: 1234, ...extra });
export const solved = (roads) => ({ 'lietadla.stats': { version: 1, since: '2026-12-01', days: {}, total: { flights: 0, sec: 0 }, checks: 0, roads } });

export const apronState = (game) => game.run((R) => {
  const s = R.scene();
  return s && s.sys.settings.key === 'Apron3d' ? s.robotState() : { ready: false, phase: null };
});

export async function inApron(game) {
  let st;
  for (let i = 0; i < 1200; i++) {
    st = await apronState(game);
    if (st.ready) return st;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`hádanka v 3D nenabehla (fáza ${st.phase}, scéna ${(await game.snap()).scene})`);
}

/** Nové načítanie hry s týmto počtom vyriešených a letom po nástupe, potom ťuk na ikonu. */
export async function enter(game, { roads = 0, query = {}, save, from = 'bts', to = 'lon', seed = 1234 } = {}) {
  const store = { ...apronStore({ from, to, seed }), ...solved(roads) };
  await game.run((R, s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), store);
  await game.goto(query || {}, save);
  await atPort(game);
  await tapIcon(game);
  await waitScene(game, 'Apron3d');
  return inApron(game);
}

let cleared = false;
export async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  if (!cleared) readdirSync(OUT).filter((f) => f.startsWith('cesta3d-')).forEach((f) => rmSync(join(OUT, f)));
  cleared = true;
  writeFileSync(join(OUT, `cesta3d-${name}.png`), await game.screenshot());
}

const setYaw = async (game, yaw) => {
  await game.run((R, v) => { const s = R.scene(); s.turnTo = null; s.spin = 0; s.yaw = v; }, yaw);
  await game.pause(250);
};

async function fourViews(game, name) {
  const { yaw } = await apronState(game);
  for (let k = 0; k < 4; k++) {
    await setYaw(game, yaw + (k * Math.PI) / 2);
    await shot(game, `${name}-${k}`);
  }
  await setYaw(game, yaw);
}

// Predvádzacia plocha: všetky druhy vozidiel predkom na juh, aby ich bolo vidno spredu, zboku a zozadu.
const SHOW = { cols: 7, rows: 7, cut: 0, depth: 1, free: 6, pieces: [
  { kind: 'car', dir: 'down', cells: [[0, 1]] },
  { kind: 'van', dir: 'down', cells: [[0, 4]] },
  { kind: 'bus', dir: 'down', cells: [[2, 4], [2, 3], [2, 2]] },
  { kind: 'truck', dir: 'down', cells: [[3, 2], [3, 1]] },
  { kind: 'train', dir: 'down', cells: [[4, 4], [4, 3], [4, 2], [4, 1]] },
  { kind: 'train', dir: 'right', cells: [[6, 6], [5, 6], [5, 5], [5, 4], [6, 4]] },
] };

// Zabočený vláčik s voľnou cestou hore (ťahač hore, vozíky za dvoma rohmi) a auto, ktorému stojí v ceste dodávka.
const BEND = { cols: 6, rows: 6, cut: 1, depth: 2, free: 2, pieces: [
  { kind: 'train', dir: 'up', cells: [[2, 2], [2, 3], [3, 3], [4, 3], [4, 4]] },
  { kind: 'car', dir: 'right', cells: [[1, 4]] },
  { kind: 'van', dir: 'up', cells: [[3, 4]] },
] };

/** Zhoda čistého výpočtu (trafenie prstom) s kamerou Three: stred plochy do 2 px. */
const cameraError = (game) => game.run((R) => {
  const s = R.scene(), w = s.world, st = s.robotState();
  let worst = 0;
  for (const car of s.standing()) {
    const b = car.boxes[0], p = w.hero.pos.clone().set(b.x, b.h, b.z).project(w.rig.cam);
    const real = { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
    const pure = s.robotProject([b.x, b.h, b.z]);
    worst = Math.max(worst, Math.hypot(real.x - pure.x, real.y - pure.y));
  }
  return { worst, n: st.vehicles.length };
});

export async function cesta3dVzhlad(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Port');
  let st = await enter(game, { roads: 0 });
  await game.pause(1200);
  await shot(game, 'vstup-1280');
  const err = await cameraError(game);
  check(err.worst < 2, `trafenie sedí s kamerou: ${err.worst.toFixed(2)} px (${err.n} vozidiel)`);
  const worst = { calls: 0, triangles: 0 };
  const measure = async (what) => {
    const c = await cost(game);
    worst.calls = Math.max(worst.calls, c.calls);
    worst.triangles = Math.max(worst.triangles, c.triangles);
    check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
  };
  await measure('prvý stupeň');
  if (!process.env.ROBOT_SHOTS) {
    for (const [w, h] of [[1600, 720], [1024, 900]]) {
      await game.viewport(w, h);
      st = await inApron(game);
      check(st.size.join() === `${w},${h}` && st.vehicles.every((v) => v.share > 0), `okno ${w}×${h}: vidno všetkých ${st.vehicles.length} vozidiel`);
    }
    await game.viewport();
    return;
  }

  await fourViews(game, 'stupen-prvy');
  await game.run((R, level) => R.scene().build(level, 0), SHOW);
  await game.viewport(1280, 800, 2);
  for (const [name, yaw] of [['spredu', 0], ['sikmo', Math.PI / 4], ['zboku', Math.PI / 2], ['zozadu', Math.PI]]) {
    await setYaw(game, yaw);
    await shot(game, `druhy-${name}`);
  }
  await game.viewport();

  await game.run((R, level) => R.scene().build(level, 3), BEND);
  await game.pause(600);
  let now = await inApron(game);
  const car = now.vehicles.find((v) => v.kind === 'car');
  await game.tap(car.x, car.y);
  await game.pause(230);
  check((await apronState(game)).mistakes === 1, 'zablokované auto ostalo a ráta sa omyl');
  await shot(game, 'zablokovane');
  await game.pause(900);
  now = await inApron(game);
  const train = now.vehicles.find((v) => v.kind === 'train');
  await game.tap(train.x, train.y);
  for (let k = 1; k <= 3; k++) {
    await game.pause(k === 1 ? 300 : 280);
    await shot(game, `vlacik-odchod-${k}`);
  }

  await enter(game, { roads: 12 });
  await game.run((R) => R.scene().help.skip(30));
  await game.pause(500);
  check((await apronState(game)).lamp, 'po 25 s bez ťuknutia je lampa');
  await game.tap(1190, 85);
  await game.pause(900);
  check((await apronState(game)).circled !== null, 'lampa zakrúžkovala vozidlo');
  await shot(game, 'lampa');
  // Krúžok okolo dlhého autobusu a okolo ťahača vláčika (predvádzacia plocha).
  await game.run((R, level) => { const s = R.scene(); s.help.correct(); s.build(level, 0); }, SHOW);
  for (const [name, kind] of [['autobus', 'bus'], ['vlacik', 'train']]) {
    await game.run((R, k) => { const s = R.scene(); s.view.circle(s.standing().find((c) => c.piece.kind === k).boxes[0], 0); }, kind);
    await game.pause(100);
    await shot(game, `lampa-${name}`);
  }

  for (const [name, roads] of [['stredny', 12], ['najtazsi', 35]]) {
    await enter(game, { roads });
    await game.pause(900);
    await shot(game, `stupen-${name}`);
    await measure(name);
    await fourViews(game, `stupen-${name}`);
  }
  for (const [w, h] of [[1600, 720], [1024, 900]]) {
    await game.viewport(w, h);
    await inApron(game);
    await game.pause(400);
    await shot(game, `okno-${w}x${h}`);
  }
  await game.viewport();

  await enter(game, { roads: 25, query: { season: 'xmas' } });
  await game.pause(900);
  await shot(game, 'sneh');
  await measure('sneh');
  await enter(game, { roads: 25, query: { cas: 'vecer' } });
  await game.pause(900);
  await shot(game, 'vecer');
  await setYaw(game, Math.PI);
  await shot(game, 'vecer-zozadu');
  await enter(game, { roads: 25, from: 'lon', to: 'par', save: ctx.rainSave });
  await game.pause(900);
  await shot(game, 'dazd');
  console.log(`[cesta3d] najviac ${worst.calls} vykreslení, ${worst.triangles} trojuholníkov`);
}
