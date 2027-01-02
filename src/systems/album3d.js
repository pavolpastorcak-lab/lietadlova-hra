// Album suvenírov (S1): dáta a jediné rozhodnutie, či sa album a predstavenie ukážu (vzor systems/hangar3d.js).
// Bez 3D, po chybe alebo s pokazenými dátami nie sú vidieť; návštevy sa do save počítajú vždy (systems/trip.js).
// Ozdoby letiska (S2) majú vlastné čítanie: pokazené recepty vypnú len ich, album ostane.
import * as port3d from './port3d.js';

const FILES = { album3d: 'port/album', souvenirs: 'souvenirs', souvenirs_a: 'souvenirs/models-a', souvenirs_b: 'souvenirs/models-b', souvenirs_c: 'souvenirs/models-c' };
let cfg = null, registered = false;

export function queueLoad(scene) {
  Object.entries({ ...FILES, decor: 'decor/models' }).forEach(([key, path]) => scene.load.text(key, `./data/${path}.json`));   // ako text: chyba nezhodí hru
}

export function collect(scene) {
  try {
    const [album, souvenirs, ...models] = Object.keys(FILES).map((key) => JSON.parse(scene.cache.text.get(key)));
    cfg = { album, souvenirs, models: Object.assign({}, ...models), decor: decorRecipes(scene) };
  } catch (error) {
    fail(error);
  }
}

function decorRecipes(scene) {
  try {
    return JSON.parse(scene.cache.text.get('decor'));
  } catch (error) {
    console.error('[pilot] ozdoby sa nedajú načítať', error);
    return {};
  }
}

export function fail(error) {
  console.error('[album] vypínam album a predstavenie suveníru', error);
  cfg = null;
}

export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const [math, { default: Album }] = await Promise.all([import('../three/souvenirs/math.js'), import('../scenes/Album.js')]);
    math.check(cfg.album, cfg.souvenirs);
    scene.scene.add('Album', Album);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();
