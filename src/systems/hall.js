// 3D odbavovacia hala (D3): prepínač ?hala=1, dáta data/hall/*.json a rozhodnutie, či stanicu hrá hala alebo staré
// letisko. Bez prepínača sa nenačíta nič z haly (ani moduly, ani dáta) a hra sa správa ako bez nej.
import * as data from './data.js';
import * as port3d from './port3d.js';

export const STATIONS = ['checkin', 'bags', 'security'];   // stanice, ktoré hala vie (D5 pridá ďalšie)
const FILES = { hall: 'hall/hall', people: 'hall/people', bags: 'hall/bags', xray: 'hall/xray', items: 'hall/items' };   // ako text: pokazený súbor nezhodí hru
let cfg = null, registered = false;

export function enabled() {
  return typeof location !== 'undefined' && new URLSearchParams(location.search).get('hala') === '1';
}

export function queueLoad(scene) {
  if (enabled()) Object.values(FILES).forEach((k) => scene.load.text(k, `./data/${k}.json`));
}

/** Overí to, bez čoho by sa hala nedala postaviť alebo ovládať. Vyhodí chybu s menom chýbajúcej veci. */
export function check({ hall, people, bags }) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/hall: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  const list = (o, name, keys) => keys.forEach((k) => need(Array.isArray(o?.[k]) && o[k].length, `${name}.${k}`));
  const L = hall?.layout;
  nums(L, 'layout', ['bagsX', 'cell', 'stagger', 'wallZ', 'oneRowMax', 'oneRowZ']);
  need(L.rowZ?.length === 2 && L.rowZ.every(Number.isFinite), 'layout.rowZ');
  nums(L.bag, 'layout.bag', ['dx', 'dz']);
  nums(L.counter, 'layout.counter', ['z', 'w', 'h', 'd']);
  nums(L.belt, 'layout.belt', ['z', 'y', 'depth', 'from', 'to', 'speed', 'step']);
  need(L.belt.step > 0 && L.belt.from < L.belt.to, 'layout.belt');
  ['checkin', 'bags'].forEach((s) => nums(hall.views?.[s], `views.${s}`, ['pitch', 'fov', 'minW', 'top']));   // kontrola má vlastnú kameru
  nums(hall.safe, 'safe', ['top', 'side', 'bottom']);
  nums(hall.timing, 'timing', ['walkMs', 'jumpMs', 'toBeltMs', 'rideMs', 'backMs', 'doneMs']);
  nums(hall.drag, 'drag', ['y', 'beltMargin', 'beltMinH']);
  nums(hall, 'hall', ['smile']);
  nums(hall.light, 'light', ['sunI', 'hemiI']);
  need(hall.light.dir?.length === 3, 'light.dir');
  nums(people, 'people', ['childShare', 'beard', 'glasses', 'hat', 'gray']);
  list(people, 'people', ['skin', 'hats', 'hatColor', 'tops', 'pants', 'under', 'shoes', 'prints']);
  ['adult', 'child'].forEach((k) => {
    need(people.height?.[k]?.length === 2, `people.height.${k}`);
    list(bags, 'bags', [k]);
  });
  ['man', 'woman', 'boy', 'girl'].forEach((k) => ['styles', 'topKinds', 'bottomKinds'].forEach((g) => list(people[g], `people.${g}`, [k])));
  list(people.hair, 'people.hair', ['natural', 'gray']);
  need(people.hairBySkin?.length === people.skin.length
    && people.hairBySkin.every((row) => row.length === people.hair.natural.length && row.every((w) => w >= 0) && row.some((w) => w > 0)), 'people.hairBySkin');
  need(people.colors && people.ticket, 'people.colors/ticket');
  list(bags, 'bags', ['colors', 'trim']);
  need(bags.size?.length === 2 && bags.childSize?.length === 2 && bags.parts, 'bags.size/parts');
}

export function collect(scene) {
  if (!enabled()) return;
  try {
    const read = (k) => JSON.parse(scene.cache.text.get(k));
    const all = Object.fromEntries(Object.entries(FILES).map(([name, key]) => [name, read(key)]));
    check(all);
    cfg = all;
  } catch (error) {
    console.error('[hala] vypínam, odbavenie beží na starom letisku', error);
  }
}

export function fail(error) {
  console.error('[hala] vypínam, odbavenie beží na starom letisku', error);
  cfg = null;
}

/** Po načítaní 3D letiska: scéna a kreslenie haly (potrebujú Three, preto až za behu). */
export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const [{ default: Hall }, xray] = await Promise.all([import('../scenes/Hall.js'), import('./xray.js'), import('../three/hall/view.js')]);
    xray.check(cfg.xray, cfg.items);   // až tu: bez prepínača sa modul kontroly nenačíta
    scene.scene.add('Hall', Hall);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => enabled() && registered && !!cfg && port3d.ready();

/** done = počet hotových staníc: hrá ďalšiu z nich hala? */
export function takes(done) {
  if (!ready()) return false;
  const next = data.get('airport').stations[done];
  return !!next && STATIONS.includes(next.id);
}
