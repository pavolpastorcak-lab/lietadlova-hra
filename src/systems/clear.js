// Uvoľňovanie cesty v 3D (C1): dáta, jediné rozhodnutie, či sa hrá v 3D, a hľadanie hádanky vopred po kúskoch.
// Bez 3D, po chybe alebo s pokazenými dátami hrá stará 2D hádanka (scenes/Apron.js).
import * as port3d from './port3d.js';
import * as stats from './stats.js';
import * as pending from './pending.js';
import * as jam from '../scenes/apron/jam.js';

let cfg = null, registered = false;
let job = null;   // { key, search, done, level, warm }

// Kým sa neschváli vzhľad, len s ?cesta3d=1.
const enabled = () => new URLSearchParams(location.search).get('cesta3d') === '1';

export function queueLoad(scene) {
  scene.load.text('apron3d', './data/port/apron.json');   // ako text: pokazený súbor nezhodí hru
}

export function collect(scene) {
  try {
    const all = JSON.parse(scene.cache.text.get('apron3d'));
    jam.check(all);
    cfg = all;
  } catch (error) {
    console.error('[cesta] vypínam, uvoľňuje sa v 2D', error);
  }
}

export function fail(error) {
  console.error('[cesta] vypínam, uvoľňuje sa v 2D', error);
  cfg = null;
}

/** Po načítaní 3D letiska: scéna (potrebuje Three, preto až za behu). */
export async function load(scene) {
  if (!enabled() || !cfg || !port3d.ready() || registered) return;
  try {
    const { default: Apron3d } = await import('../scenes/Apron3d.js');
    scene.scene.add('Apron3d', Apron3d);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();

/** Hádanka letu args: stupeň podľa počtu vyriešených, seed z rozrobeného letu (domov a späť = tá istá). */
export function plan(args) {
  const solved = stats.roads(Date.now()), rec = pending.read();
  const mine = rec && rec.from === args?.from && rec.to === args?.to ? rec : null;
  return { tier: jam.tierIndex(cfg.tiers, solved), seed: jam.seedOf(args, mine, solved), solved };
}

function jobFor(args) {
  const { tier, seed } = plan(args), key = `${tier}:${seed}`;
  if (job?.key !== key) job = { key, search: jam.search(cfg.tiers[tier], seed, cfg), done: false, level: null };
  return job;
}

function advance(j, ms) {
  if (j.done) return;
  const step = jam.run(j.search, ms);
  if (step.done) Object.assign(j, { done: true, level: step.value });
}

/**
 * Hľadanie vopred (počas nástupu), aby prvý obraz hádanky nezasekol. Vráti funkciu, ktorá ho pri každom zavolaní
 * posunie o kúsok (volá sa raz za snímku). Chyba vypne len hádanku v 3D, nástup beží ďalej.
 */
export function prepare(args) {
  const safe = (fn) => { try { return fn(); } catch (error) { fail(error); return null; } };
  const j = ready() ? safe(() => jobFor(args)) : null;
  return () => { if (j && cfg) safe(() => advance(j, cfg.workMs)); };
}

/** Hotový level (dopočíta zvyšok), alebo null, keď sa nenašiel. */
export function level(args) {
  const j = jobFor(args);
  j.warm = j.done;
  advance(j);
  return j.level;
}

/** Bola posledná hádanka hotová vopred (bez dopočítavania pri otvorení)? Pre robota. */
export const warm = () => !!job?.warm;
