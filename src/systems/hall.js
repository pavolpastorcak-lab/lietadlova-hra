// Nové 3D odbavenie (D3 hala, D5 nástup vonku): dáta a jediné rozhodnutie, ktorá scéna hrá ktorú stanicu.
// Bez 3D, po chybe alebo s pokazenými dátami hrá staré letisko zboku.
import * as data from './data.js';
import * as port3d from './port3d.js';
import * as weigh from './weigh.js';

const SCENES = { checkin: 'Hall', bags: 'Hall', security: 'Hall', boarding: 'Boarding', gate: 'Boarding' };
export const STATIONS = Object.keys(SCENES).filter((id) => SCENES[id] === 'Hall');   // stanice vo vnútri haly
const FILES = {   // ako text: pokazený súbor nezhodí hru
  hall: 'hall/hall', people: 'hall/people', bags: 'hall/bags', xray: 'hall/xray', items: 'hall/items', boarding: 'port/boarding',
};
const WEIGH = 'hall/weigh';   // zvlášť: pokazené váženie nesmie vypnúť halu
let cfg = null, registered = false;

export function queueLoad(scene) {
  [...Object.values(FILES), WEIGH].forEach((k) => scene.load.text(k, `./data/${k}.json`));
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
  try {
    const read = (k) => JSON.parse(scene.cache.text.get(k));
    const all = Object.fromEntries(Object.entries(FILES).map(([name, key]) => [name, read(key)]));
    check(all);
    cfg = all;
    port3d.setBridges(all.boarding?.bridge?.cities);
  } catch (error) {
    console.error('[hala] vypínam, odbavenie beží na starom letisku', error);
  }
}

// Až po overení vecí (zlé items.json hlási hala sama). Vlastný try: pokazené váženie halu nevypne.
function addWeigh(text) {
  try {
    const rules = JSON.parse(text);
    weigh.check(rules, cfg.items);
    cfg.weigh = rules;
  } catch (error) {
    console.error('[váha] vypínam, kufre idú rovno na pás', error);
  }
}

export function fail(error) {
  console.error('[hala] vypínam, odbavenie beží na starom letisku', error);
  cfg = null;
}

/** Po načítaní 3D letiska: scény a kreslenie odbavenia (potrebujú Three, preto až za behu). */
export async function load(scene) {
  if (!cfg || !port3d.ready() || registered) return;
  try {
    const [{ default: Hall }, xray, { default: Boarding }, outside] = await Promise.all([
      import('../scenes/Hall.js'), import('./xray.js'), import('../scenes/Boarding.js'), import('../three/boarding/math.js'), import('../three/hall/view.js'),
    ]);
    xray.check(cfg.xray, cfg.items);   // až tu: ich moduly potrebujú Three
    outside.check(cfg.boarding);
    addWeigh(scene.cache.text.get(WEIGH));
    scene.scene.add('Hall', Hall);
    scene.scene.add('Boarding', Boarding);
    registered = true;
  } catch (error) {
    fail(error);
  }
}

export const config = () => cfg;
export const ready = () => registered && !!cfg && port3d.ready();

/** done = počet hotových staníc: scéna nového odbavenia, ktorá hrá ďalšiu, inak null (staré letisko). */
export function sceneFor(done) {
  if (!ready()) return null;
  const next = data.get('airport').stations[done];
  return SCENES[next?.id] || null;
}
