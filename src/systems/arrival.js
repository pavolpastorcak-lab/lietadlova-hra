// 3D vlajky a výplata po pristátí (H2): dáta a jediné rozhodnutie, či sa hrajú v 3D (vzor systems/hangar3d.js).
// Bez 3D, po chybe, po strate grafiky alebo s pokazenými dátami ostávajú plochý Landing a Payout.
import * as port3d from './port3d.js';

let cfg = null, registered = false;

export function queueLoad(scene) {
  scene.load.text('arrival', './data/port/arrival.json');   // ako text: pokazený súbor nezhodí hru
}

export function collect(scene) {
  try {
    cfg = JSON.parse(scene.cache.text.get('arrival'));
  } catch (error) {
    fail(error);
  }
}

export function fail(error) {
  console.error('[arrival] vypínam 3D vlajky a výplatu, hrajú ploché', error);
  cfg = null;
}

/** Po načítaní 3D letiska: kontrola dát a scény (potrebujú Three, preto až za behu). */
export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const [math, { default: Landing3d }, { default: Payout3d }] = await Promise.all(
      [import('../three/arrival/math.js'), import('../scenes/Landing3d.js'), import('../scenes/Payout3d.js')]);
    math.check(cfg);
    scene.scene.add('Landing3d', Landing3d);
    scene.scene.add('Payout3d', Payout3d);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();
