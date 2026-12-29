// 3D hangár (H1): dáta a jediné rozhodnutie, či sa hrá v 3D (vzor systems/hall.js). Bez 3D, po chybe,
// po strate grafiky alebo s pokazenými dátami hrá starý 2D hangár (scenes/Hangar.js).
import * as port3d from './port3d.js';

let cfg = null, registered = false;

export function queueLoad(scene) {
  scene.load.text('hangar3d', './data/port/hangar.json');   // ako text: pokazený súbor nezhodí hru
}

export function collect(scene) {
  try {
    cfg = JSON.parse(scene.cache.text.get('hangar3d'));
  } catch (error) {
    fail(error);
  }
}

export function fail(error) {
  console.error('[hangar] vypínam 3D hangár, hrá starý', error);
  cfg = null;
}

/** Po načítaní 3D letiska: kontrola dát a scéna (potrebujú Three, preto až za behu). */
export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const [math, { default: Hangar3d }] = await Promise.all([import('../three/hangar/math.js'), import('../scenes/Hangar3d.js')]);
    math.check(cfg);
    scene.scene.add('Hangar3d', Hangar3d);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();
