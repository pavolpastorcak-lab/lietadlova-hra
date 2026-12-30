// Let (L1), vzlet (L2) a pristátie (L3) v 3D: dáta a jediné rozhodnutie, čo z toho ide v 3D (vzor systems/clear.js). V 3D sa letí
// predvolene; `?let3d=0` pustí starý let (na skúšanie náhrady). Bez 3D, po chybe alebo s pokazenými dátami ide starý
// vzlet, let a pristátie. Pokazený vzlet ani pristátie let nevypnú; pristátie potrebuje oblak a páku z dát vzletu.
import * as port3d from './port3d.js';

const wanted = () => new URLSearchParams(location.search).get('let3d') !== '0';
let cfg = null, registered = false, up = null, upRegistered = false, down = null, downRegistered = false;

export function queueLoad(scene) {
  if (!wanted()) return;
  scene.load.text('flight3d', './data/port/flight.json');   // ako text: pokazený súbor nezhodí hru
  scene.load.text('takeoff3d', './data/port/takeoff.json');
  scene.load.text('landing3d', './data/port/landing.json');
}

// Tvar dát: číslo = číslo, pole = toľko čísel, text = farba. Chýbajúca hodnota by inak spravila prázdny obraz bez chyby.
const N = 0, C = '';
const SHAPE = {
  camera: { dist: N, height: N, handoffMs: N, near: N, far: N, rear: { yaw: N, pitch: N, dist: N, ahead: N, up: N } },
  plane: { length: N, bankOpen: N, openSec: N, bankVy: N, bankMax: N, propSpin: N, lift: [N, N], night: { lift: N, lamps: N } },
  turbulence: {
    full: N, roll: N, rollHz: [N, N], pitch: N, pitchHz: [N, N], bob: N, bobHz: [N, N], camX: N, camY: N, camHz: [N, N],
    wisps: { from: N, everyMs: N, ms: N, size: N, z: N, alpha: N, color: C },
  },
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

const SHOT = { yaw: N, pitch: N, len: N, x: N, y: N, ahead: N };
const HAND = { x: N, y: N, width: N, tilt: N, look: N, dist: N, drop: N };   // knipel alebo barany
const TAKEOFF = {
  budget: { reserve: N },
  run: { x0: N, vmax: N, tau: N, creep: N, creepTo: N, xLimit: N, brake: N, dist: N, vLift: N, rotateSec: N, noseUp: N, shake: N, roll: N },
  climb: { sec: N, height: N, pitch: N, cloudAt: N, gearAt: N, gearSec: N },
  camera: { up: N, toLiftSec: N, start: SHOT, liftoff: SHOT, end: SHOT },
  cloud: { closeSec: N, openSec: N, puffs: N, maxSec: N, clear: C, dusk: C, rain: C, snow: C, night: C, light: C },
  handoff: { yaw: N, dist: N, ms: N },
  lever: { x: N, top: N, bottom: N, hit: N, base: C, baseEdge: C, slot: C, stalk: C, stalkEdge: C, knob: C, knobDark: C, knobLight: C, goal: C, goalEdge: C, tick: C, shine: C },
};

const TRY = { from: N, to: N, wind: N, tol: N, hold: N, pull: N }, AT = { x: N, y: N };
// Prístroje majú kontrolu zvlášť: chyba v ich dátach vypne len ich, nie 3D pristátie.
const B = 'boolean';
const GAUGES = { on: B, size: N, att: AT, alt: AT, bankMax: N, pitchMax: N, pitchUnits: N, heightMax: N, strip: N, sweep: [N, N], colors: { rim: C, edge: C, sky: C, ground: C, line: C, mark: C, dial: C, tick: C, strip: C, needle: C } };
const LANDING = {
  approach: { x0: N, y0: N, xDecide: N, yDecide: N, v: N, flareDist: N, pitch: N, flarePitch: N },
  steer: { v: N, tau: N, tapSec: N, max: N, bank: N, yaw: N, hintSec: N },
  wind: { levels: [N, N, N], wave: N, waveSpeed: N, streaks: [N, N, N] },
  tries: [TRY, TRY, { ...TRY, autoSec: N }],
  parts: { flapsAt: N, gearAt: N, nextSec: N, repeatSec: N, urgeSec: N, askMinSec: N, blinkSec: [N, N, N], handSec: N, voiceMaxSec: N, moveSec: N, flapAngle: N },
  around: { climb: N, climbTau: N, v: N, vTau: N, turnAt: N, turn: N, bank: N, pitch: N, cloudAt: N },
  reward: { first: N, perfect: N, perfectAt: N },
  brake: { v: N, xLimit: N, k: N, shake: N },
  stands: { xs: [N, N, N], z: N, half: N, digit: N, digit2: N, edge: N, leaveSec: N, leaveV: N, turnR: N, v: N, turnV: N, slow: N, endSec: N },
  camera: { up: N, follow: N, toRollSec: N, toStandsSec: N, toParkSec: N, approach: { pitch: N, len: N, lenBySpan: N, ...AT }, roll: SHOT, stands: { pitch: N, size: N, ...AT, at: [N, N, N] }, park: { pitch: N, size: N, ...AT, z: N } },
  guide: { x0: N, x1: N, half: N, lift: N, good: C, bad: C, edge: C, dark: C, alpha: N, wind: C },
  controls: { colors: { base: C, dome: C, boot: C, bar: C, stalk: C, grip: C, top: C, button: C, light: C, screen: C }, stick: HAND, wheel: HAND, wheelBig: HAND },
  sock: { x: N, z: N, pole: N, length: N, color: C, white: C },
  pads: { face: C, edge: C, digit: C, busy: C, dark: C, lit: C },
  number: { min: N, max: N, oneDigit: N, remember: N, extra: N },
  digits: { box: { y: N, size: N, gap: N }, tile: { y: N, size: N, step: N, offsets: [] }, flySec: N, litSec: N },
  visitor: { z: N, shadow: C, byPlane: {} },
  buttons: { size: N, left: AT, right: AT, part: { ...AT, size: N }, base: C, edge: C, arrow: C, active: C, hint: C, metal: C, tire: C, accent: C, hand: C },
  smiles: { sec: N, rise: N, gap: N },
  budget: { calls: N, hide: [] },
};

// Medzihra „Pohľad zozadu“ (M5) má kontrolu zvlášť: chyba v jej dátach vypne len ju, nie 3D let.
const REAR = {
  at: N, gapSec: N, sec: N, speed: N, followMs: N, lift: N, start: [N, N], box: { minX: N, maxX: N, minY: N, maxY: N }, reach: { x: N, y: N },
  windowSec: N, stars: [], closing: N, showSec: N, popSec: N, bank: N, bankVx: N, invulnMs: N,
  shot: { yaw: N, pitch: N, dist: N, ahead: N, up: N }, precip: [N, N, N],
};
export function checkRear(data) {
  check(data, REAR, 'flight.rear');
  if (!data.stars.length || !data.stars.every((s) => s?.length === 3 && s.every(Number.isFinite))) throw new Error('flight.rear.stars: chýba alebo má zlý tvar');
}

export const checkTakeoff = (data) => check(data, TAKEOFF, 'takeoff');
export const checkLanding = (data) => check(data, LANDING, 'landing');
export const checkGauges = (data) => check(data, GAUGES, 'landing.gauges');

/** Vyhodí chybu s menom prvej zlej hodnoty. */
export function check(data, shape = SHAPE, path = 'flight') {
  for (const [k, want] of Object.entries(shape)) {
    const v = data?.[k], name = `${path}.${k}`;
    if (want === N ? !Number.isFinite(v) : want === C ? !/^#[0-9a-f]{6}$/i.test(v) : want === B ? typeof v !== B : typeof v !== 'object' || v === null) throw new Error(`${name}: chýba alebo má zlý tvar`);
    if (typeof want === 'object') check(v, want, name);
  }
}

export function collect(scene) {
  if (!wanted()) return;
  try {
    const all = JSON.parse(scene.cache.text.get('flight3d'));
    check(all);
    try { checkRear(all.rear); } catch (error) { console.error('[medzihra] vypínam, letí sa bez nej', error); all.rear = null; }
    cfg = all;
  } catch (error) {
    fail(error);
  }
  try {
    const all = JSON.parse(scene.cache.text.get('takeoff3d'));
    checkTakeoff(all);
    up = all;
  } catch (error) {
    failTakeoff(error);
  }
  try {
    const all = JSON.parse(scene.cache.text.get('landing3d'));
    checkLanding(all);
    down = all;
    try { checkGauges(all.gauges); } catch (error) { console.error('[prístroje] vypínam, pristáva sa bez nich', error); all.gauges = null; }
  } catch (error) {
    failLanding(error);
  }
}

export function fail(error) {
  console.error('[let] vypínam 3D, letí sa v 2D', error);
  cfg = null;
}

export function failTakeoff(error) {
  console.error('[vzlet] vypínam 3D vzlet, vzlieta sa v 2D', error);
  up = null;
}

export function failLanding(error) {
  console.error('[pristátie] vypínam 3D pristátie, pristáva sa v 2D', error);
  down = null;
}

/** Po načítaní 3D letiska: scény (potrebujú Three, preto až za behu). */
export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const { default: Flight3d } = await import('../scenes/Flight3d.js');
    scene.scene.add('Flight3d', Flight3d);
    registered = true;
  } catch (error) {
    fail(error);
    return;
  }
  if (up && !upRegistered) {
    try {
      const { default: Takeoff3d } = await import('../scenes/Takeoff3d.js');
      scene.scene.add('Takeoff3d', Takeoff3d);
      upRegistered = true;
    } catch (error) {
      failTakeoff(error);
    }
  }
  if (!down || downRegistered) return;
  try {
    const { default: Touchdown3d } = await import('../scenes/Touchdown3d.js');
    scene.scene.add('Touchdown3d', Touchdown3d);
    downRegistered = true;
  } catch (error) {
    failLanding(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();
/** Scéna letu po vzlete. */
export const sceneKey = () => (ready() ? 'Flight3d' : 'Flight');

export const takeoffConfig = () => up;
/** Vzlietne sa v 3D (do 3D letu), inak starým vzletom. */
export const takeoffReady = () => upRegistered && !!up && ready();

export const landingConfig = () => down;
/** Pristane sa v 3D (po 3D lete), inak starým pristátím. */
export const landingReady = () => downRegistered && !!down && !!up && ready();
