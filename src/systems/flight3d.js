// Let v 3D (L1): dáta a jediné rozhodnutie, či sa letí v 3D (vzor systems/clear.js). Zatiaľ len za ?let3d=1; pre všetkých sa
// zapne v L3 spolu so vzletom a pristátím, zmazaním podmienky v `wanted`. Bez 3D, po chybe alebo s pokazenými dátami letí starý let.
import * as port3d from './port3d.js';

const wanted = () => new URLSearchParams(location.search).get('let3d') === '1';
let cfg = null, registered = false;

export function queueLoad(scene) {
  if (wanted()) scene.load.text('flight3d', './data/port/flight.json');   // ako text: pokazený súbor nezhodí hru
}

// Tvar dát: číslo = číslo, pole = toľko čísel, text = farba. Chýbajúca hodnota by inak spravila prázdny obraz bez chyby.
const N = 0, C = '';
const SHAPE = {
  camera: { dist: N, height: N, handoffMs: N, near: N, far: N, rear: { yaw: N, pitch: N, dist: N, ahead: N, up: N } },
  plane: { length: N, bankOpen: N, openSec: N, bankVy: N, bankMax: N, gustRoll: N, gustSec: N, propSpin: N, lift: [N, N] },
  edge: { from: N, ramp: N, margin: N },
  actors: {
    slots: { cloud: N, bird: N, star: N }, duskTint: C, nightTint: C, tintMix: N,
    cloud: { w: N, h: N, depth: N, outline: N, top: C, bottom: C, line: C, stormTop: C, stormBottom: C, stormLine: C },
    bird: { w: N, h: N, depth: N, yaw: N, flap: N, outline: N, body: C, belly: C, wing: C, tip: C, beak: C, line: C },
    star: { w: N, h: N, depth: N, outline: N, face: C, side: C, line: C, sway: N, swaySec: N, glow: C, glowSize: N, glowAlpha: N },
  },
  land: {
    ground: N, water: N, back: N, ahead: N, strips: N, blocks: N, blockTris: N, liteTrees: N, mix: [N, N], coast: N,
    road: { at: N, half: N, wave: N }, river: { every: N, half: N }, lakes: { every: N, few: N, many: N }, peaks: { every: N },
    village: { every: N, chance: N, houses: [N, N], lit: N }, city: { depth: N }, trees: { perBlock: N, scale: [N, N] },
  },
  sky: { sunDir: [N, N, N], fog: [N, N], span: [N, N, N], clouds: { count: N, depth: N, w: [N, N], h: N, bottom: N, speed: N, white: N }, wave: { size: [N, N], share: N, alpha: N, fade: [N, N] } },
  weather: { box: [N, N, N], center: [N, N, N], drift: { rain: N, snow: N } },
  effects: {
    max: N, sparks: { count: N, dist: N, ms: N, size: N, color: C }, puff: { count: N, dist: N, ms: N, size: N, color: C, stormColor: C },
    trail: { everyMs: N, ms: N, size: [N, N], alpha: N, back: N, drift: N, color: C }, pulse: { scale: N, ms: N },
    shake: { ms: N, px: N }, blink: { ms: N, each: N, alpha: N }, wind: { z: N, width: N },
  },
};

/** Vyhodí chybu s menom prvej zlej hodnoty. */
export function check(data, shape = SHAPE, path = 'flight') {
  for (const [k, want] of Object.entries(shape)) {
    const v = data?.[k], name = `${path}.${k}`;
    if (want === N ? !Number.isFinite(v) : want === C ? !/^#[0-9a-f]{6}$/i.test(v) : typeof v !== 'object' || v === null) throw new Error(`${name}: chýba alebo má zlý tvar`);
    if (typeof want === 'object') check(v, want, name);
  }
}

export function collect(scene) {
  if (!wanted()) return;
  try {
    const all = JSON.parse(scene.cache.text.get('flight3d'));
    check(all);
    cfg = all;
  } catch (error) {
    fail(error);
  }
}

export function fail(error) {
  console.error('[let] vypínam 3D, letí sa v 2D', error);
  cfg = null;
}

/** Po načítaní 3D letiska: scéna (potrebuje Three, preto až za behu). */
export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const { default: Flight3d } = await import('../scenes/Flight3d.js');
    scene.scene.add('Flight3d', Flight3d);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();
/** Scéna letu po vzlete. */
export const sceneKey = () => (ready() ? 'Flight3d' : 'Flight');
