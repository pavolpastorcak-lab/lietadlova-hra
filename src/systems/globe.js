// Glóbus ako výber cieľa: dáta data/globe/*.json a jediná 3D scéna po celý beh. Keď niečo z toho zlyhá,
// ciele sa vyberajú na plochej mape ako predtým (letisko funguje ďalej).
import * as port3d from './port3d.js';

const FILES = { view: 'globe/view', land: 'globe/land', borders: 'globe/borders' };   // ako text: pokazený súbor nesmie zhodiť hru
let cfg = null, land = null, borders = null, mod = null, view = null, building = null, broken = false;

export function fail(error) {
  console.error('[glóbus] vypínam, ciele sa vyberajú na mape', error);
  broken = true;
}

export function queueLoad(scene) {
  Object.values(FILES).forEach((k) => scene.load.text(k, `./data/${k}.json`));
}

/** Overí to, bez čoho by sa glóbus nedal postaviť alebo ovládať. Vyhodí chybu s menom chýbajúcej veci. */
export function check(c, l) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/globe: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  ['space', 'stars', 'atmosphere', 'sea'].forEach((k) => need(typeof c?.colors?.[k] === 'string', `colors.${k}`));
  ['land', 'forest', 'desert', 'rock', 'ice'].forEach((k) => need(c.colors[k]?.length, `colors.${k}`));
  need(Array.isArray(c.areas) && c.areas.every((a) => c.colors[a[4]]), 'areas');
  nums(c.light, 'light', ['sunI', 'hemiI']);
  nums(c.mesh, 'mesh', ['cell', 'fine', 'seaDetail', 'lift']);
  need(c.mesh.cell > 0, 'mesh.cell');
  nums(c.atmosphere, 'atmosphere', ['size', 'strength']);
  nums(c.ice, 'ice', ['north', 'south', 'ragged']);
  nums(c.zoom, 'zoom', ['globe', 'open', 'openMax', 'max', 'double', 'cluster']);
  nums(c.limits, 'limits', ['margin', 'returnMs', 'returnRate']);
  need(c.limits.latCap?.length === 2, 'limits.latCap');
  nums(c.control, 'control', ['friction', 'maxSpin', 'doubleTapMs', 'doubleTapPx', 'flyMs', 'minCos']);
  nums(c.markers, 'markers', ['minPx', 'hys', 'limb', 'limbTap', 'dot', 'farScale']);
  need(c.markers.big?.length === 3 && c.markers.small?.length === 3, 'markers.big/small');
  nums(c.plane, 'plane', ['length', 'below', 'pitch', 'heading']);
  need(Number.isFinite(c.stars), 'stars');
  nums(c.route, 'route', ['groundAlpha', 'groundWidth', 'width', 'edge', 'height', 'lean', 'maxBend', 'steps', 'drawMs', 'armMs', 'others']);
  need(c.route.steps >= 2 && c.route.drawMs > 0, 'route.steps/drawMs');
  ['color', 'casing', 'ground'].forEach((k) => need(typeof c.route[k] === 'string', `route.${k}`));
  need(c.route.area?.length === 4 && c.route.area.every(Number.isFinite), 'route.area');
  nums(c.route.button, 'route.button', ['x', 'y', 'size', 'pulse', 'pulseMs']);
  need(l?.scale > 0 && l.polys?.length, 'land.polys');
}

/** Hranice sú len ozdoba: keď chýbajú alebo sú zlé, glóbus beží bez nich. */
export function checkBorders(c, b) {
  const B = c?.borders;
  const ok = B && ['width', 'lift', 'step', 'edgeAlpha'].every((k) => Number.isFinite(B[k])) && B.step > 0
    && typeof B.color === 'string' && typeof B.edge === 'string'
    && B.fade?.length && B.fade.every((s) => s.length === 2 && s.every(Number.isFinite))
    && b?.scale > 0 && b.lines?.length && b.lines.every((l) => l.length >= 4 && l.length % 2 === 0);
  if (!ok) throw new Error('data/globe: chýbajú alebo sú zlé hranice (borders.json, view.json → borders)');
}

export function collect(scene) {
  const read = (k) => JSON.parse(scene.cache.text.get(k));
  try {
    const c = read(FILES.view), l = read(FILES.land);
    check(c, l);
    cfg = c;
    land = l;
  } catch (error) {
    fail(error);
    return;
  }
  try {
    const b = read(FILES.borders);
    checkBorders(cfg, b);
    borders = b;
  } catch (error) {
    console.error('[glóbus] hranice sa nenačítali, glóbus beží bez nich', error);
  }
}

/** Po načítaní letiska: modul scény (potrebuje Three, preto až za behu). */
export async function load() {
  if (!port3d.ready() || broken) return;
  try {
    mod = await import('../three/globe/view.js');
  } catch (error) {
    fail(error);
  }
}

export const ready = () => port3d.ready() && !broken && !!(cfg && land && mod);
/** Scéna, na ktorej sa vyberá cieľ. */
export const picker = () => (ready() ? 'Globe' : 'Map');
export const config = () => cfg;
export const scene3d = () => view;

/** Postaví scénu pri prvom otvorení (za oponou), potom vracia tú istú. Chybu vyhodí volajúcemu. */
export function build() {
  building ||= (async () => {
    const made = new mod.GlobeView(port3d.get().world.renderer, cfg, land, borders);
    await made.compile();
    view = made;
  })();
  return building;
}
