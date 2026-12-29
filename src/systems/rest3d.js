// Prestávka na 3D letisku (H3): dáta a jediné rozhodnutie, či sa hrá v 3D (vzor systems/arrival.js).
// Bez 3D, po chybe, po strate grafiky alebo s pokazenými dátami ostáva kreslená scéna Rest.
import * as port3d from './port3d.js';

let cfg = null, registered = false;

export function queueLoad(scene) {
  scene.load.text('restLook', './data/port/rest.json');   // ako text: pokazený súbor nezhodí hru
}

export function collect(scene) {
  try {
    cfg = JSON.parse(scene.cache.text.get('restLook'));
  } catch (error) {
    fail(error);
  }
}

export function fail(error) {
  console.error('[rest3d] vypínam 3D prestávku, hrá kreslená', error);
  cfg = null;
}

/** Po načítaní 3D letiska: kontrola dát a scény (potrebuje Three, preto až za behu). */
export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const [math, { default: Rest3d }] = await Promise.all([import('../three/rest/math.js'), import('../scenes/Rest3d.js')]);
    math.check(cfg);
    scene.scene.add('Rest3d', Rest3d);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();
