// Rezerva lietadiel nad postavenými vecami: priblíženie s najväčším vybočením a náklonom na obe strany, vyrovnanie,
// dojazd a rolovanie na stojisko, oblet po minutí dráhy a vzlet. Každá stavba v každej podobe na každom mieste, kde
// môže stáť, terminál v každom stupni a každá ozdoba na každom malom mieste. Dráhy sú z kódu hry, tvary zo skutočných modelov (výškové mapy,
// bunka 0,5). Rezerva = zvislá vzdialenosť bodu lietadla od vrchu veci pod ním.
// Spustenie: node tests/flightClear.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../src/three/three.js';
import { makePlaneParts } from '../src/three/plane.js';
import { buildingModel } from '../src/three/build/models.js';
import { terminal } from '../src/three/terminal.js';
import { buildDecor } from '../src/three/souvenirs/shape.js';
import { addLandmark, landmarkFlat } from '../src/three/landmarks.js';
import { addAnimals, animalFlats } from '../src/three/animals.js';
import * as places2 from '../src/systems/places.js';
import { makeTerrain } from '../src/three/terrain.js';
import { Geo } from '../src/three/geo.js';
import { createRun as landing } from '../src/three/landing/math.js';
import { createRun as takeoff } from '../src/three/takeoff/math.js';

console.warn = () => {};
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
const layout = json('port/layout'), builds = json('port/builds'), pal = json('port/palette'), decor = json('decor/models');
const land = json('port/landing'), off = json('port/takeoff'), shapes = json('port/models');
// RESERVE = veľkosť bunky výškovej mapy (menej než to test nerozlíši). WIDTHS = bežná a najširšia šírka okna v herných px.
const RESERVE = 0.5, WIDTHS = [1280, 1800], CELL = 0.5, GROUND = 0.12, runwayZ = layout.runway.z;
const ctx = { L: layout, pal, look: builds.look };

// Body na povrchu geometrie, najviac `step` od seba.
function* surface(geo, step) {
  const p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count;
  const at = (i) => new THREE.Vector3().fromBufferAttribute(p, idx ? idx.getX(i) : i);
  for (let i = 0; i + 2 < n; i += 3) {
    const a = at(i), b = at(i + 1), c = at(i + 2);
    const k = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / step));
    for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) {
      yield a.clone().multiplyScalar(u / k).addScaledVector(b, v / k).addScaledVector(c, (k - u - v) / k);
    }
  }
}

// Miesto = výšková mapa všetkého, čo tam môže stáť (s menom veci, ktorá je v bunke najvyššie).
const places = new Map();
function add(spot, what, geos) {
  if (!places.has(spot)) places.set(spot, { cells: new Map(), top: 0, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 });
  const place = places.get(spot);
  for (const geo of geos) for (const p of surface(geo, CELL / 2)) {
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {   // okraj o jednu bunku
      const key = (cx + i) * 4096 + (cz + j), was = place.cells.get(key);
      if (!was || was.h < p.y) place.cells.set(key, { h: p.y, what });
    }
    place.top = Math.max(place.top, p.y);
    place.x0 = Math.min(place.x0, p.x - CELL); place.x1 = Math.max(place.x1, p.x + CELL);
    place.z0 = Math.min(place.z0, p.z - CELL); place.z1 = Math.max(place.z1, p.z + CELL);
  }
}
const big = builds.spots.filter((s) => s.size === 'big'), small = builds.spots.filter((s) => s.size === 'small');
for (const it of builds.items) for (let tier = 1; tier <= it.forms; tier++) {
  if (it.at) { add(it.at, `${it.id} ${tier}`, buildingModel(it.id, { ...ctx, tier })); continue; }
  for (const s of big) add(s.id, `${it.id} ${tier} na ${s.id}`, buildingModel(it.id, { ...ctx, tier }).map((g) => g.translate(s.x, 0, s.z)));
}
const k = builds.look.decorScale;
for (const [id, recipe] of Object.entries(decor)) for (const s of small) {
  add(s.id, `${id} na ${s.id}`, [buildDecor(recipe).geometry.scale(k, k, k).translate(s.x, 0, s.z)]);
}
// Terminál v každom stupni (K2) na svojom mieste.
[undefined, ...builds.terminal.stages.map((d) => d.shape)].forEach((shape, i) => {
  add('terminal', `terminál ${i}`, [terminal(layout, pal, shape).translate(layout.terminal.x, 0, layout.terminal.z)]);
});
// Veľké cudzie letiská (K4): vyššia strecha, dominanta za mestom a zasunutý rukáv.
const towns = json('port/places'), abroad = towns.cities, bridges = json('port/boarding').bridge.cities, dests = json('destinations');
for (const [city, tier] of Object.entries(bridges)) {
  const { terminal: shape, landmark } = abroad[city], g = new Geo();
  const town = places2.spec(towns, pal, dests.find((d) => d.id === city), 'sun').shape;   // aj more a rovina pod mrakodrapmi
  assert.equal(!!town.flat, !!abroad[city].towers, `${city}: rovina pod mrakodrapmi`);   // zlé volanie spec by dalo len mark
  makeTerrain(layout, pal, { ...town, mark: landmarkFlat(landmark) });   // dominanta stojí na výške terénu mesta
  addLandmark(g, landmark);
  add('terminal', `terminál ${city}`, [terminal(layout, pal, shape).translate(layout.terminal.x, 0, layout.terminal.z)]);
  add(`landmark ${city}`, `dominanta ${city}`, [g.build()]);
  add('bridge', `stojaci rukáv ${city}`, buildingModel('bridge', { ...ctx, tier }));
}
// Zvieratá v krajine (N5, žirafy) stoja pri dráhe aj popri priblížení: rezerva platí aj nad nimi.
let herds = 0;
for (const dest of dests) {
  const spec = places2.spec(towns, pal, dest, 'sun');
  if (!spec?.animals) continue;
  const g = new Geo();
  makeTerrain(layout, pal, { ...spec.shape, marks: animalFlats(spec.animals) });
  addAnimals(g, spec.animals);
  add(`animals ${dest.id}`, `zvieratá ${dest.id}`, [g.build()]);
  herds++;
}
assert.ok(herds > 0, 'Nairobi má žirafy');
const highest = Math.max(...[...places.values()].map((p) => p.top));

// Lietadlo: body povrchu vo vlastných súradniciach (podvozok vysunutý, čo je najnižšie).
const planes = json('planes').map((p) => {
  const P = { ...shapes.find((m) => m.id === p.model.type), livery: p.model.livery }, made = makePlaneParts(P, pal);
  const seen = new Map();
  // Takmer rovnaké body sa zlúčia, ostane z nich najnižší.
  const put = (v) => { const key = `${Math.round(v.x * 2)},${Math.round(v.y * 2)},${Math.round(v.z * 2)}`; if (!(seen.get(key)?.y <= v.y)) seen.set(key, v); };
  for (const geo of [made.geo, made.gear]) for (const v of surface(geo, 0.6)) put(v);
  for (const q of made.props) for (const v of surface(q.geo, 0.6)) put(v.add(q.pos));
  const list = [...seen.values()], box = new THREE.Box3().setFromPoints(list);
  return { id: p.id, P, points: list.flatMap((v) => [v.x, v.y, v.z]), radius: box.getSize(new THREE.Vector3()).length(), mid: (made.noseZ + made.tailZ) / 2 };
});

const worst = new Map();   // „lietadlo fáza“ → { clear, what, x, d }
const euler = new THREE.Euler(), m = new THREE.Matrix4();
function pose(plane, phase, q) {
  const px = q.x, py = GROUND + q.y, pz = runwayZ + q.d, r = plane.radius;
  assert.ok(Number.isFinite(px + py + pz + q.pitch + q.yaw + q.bank), `${phase}: poloha lietadla nie je číslo`);
  if (py - r > highest) return;
  const key = `${plane.id} ${phase}`;
  let best = worst.get(key);
  if (!best) worst.set(key, best = { clear: Infinity, what: '—' });
  const near = [...places.values()].filter((p) => px + r > p.x0 && px - r < p.x1 && pz + r > p.z0 && pz - r < p.z1 && py - r - p.top < best.clear);
  if (!near.length) return;
  const e = m.makeRotationFromEuler(euler.set(-q.pitch, q.yaw, q.bank, 'YXZ')).elements, v = plane.points;
  for (let i = 0; i < v.length; i += 3) {
    const x = e[0] * v[i] + e[4] * v[i + 1] + e[8] * v[i + 2] + px;
    const y = e[1] * v[i] + e[5] * v[i + 1] + e[9] * v[i + 2] + py;
    const z = e[2] * v[i] + e[6] * v[i + 1] + e[10] * v[i + 2] + pz;
    const cell = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
    for (const p of near) {
      const c = p.cells.get(cell);
      if (c && y - c.h < best.clear) Object.assign(best, { clear: y - c.h, what: c.what, x: Math.round(px), d: Math.round(q.d) });
    }
  }
}

const A = land.approach, S = land.steer, STEP = 1 / 120;
const slope = (A.yDecide - A.y0) / (A.xDecide - A.x0), sides = [-1, 0, 1];
// Dosadnúť sa dá len zo zeleného pásu, na poslednom pokuse najviac odtiaľ, kam šípka pretlačí ťah k osi.
const reach = Math.ceil(Math.max(...land.tries.map((t) => t.tol), S.v / land.tries.at(-1).pull));
for (const plane of planes) {
  // Priblíženie: každá odchýlka, akú šípky dovolia (±steer.max), s plným náklonom na obe strany aj rovno.
  for (let x = A.x0; x <= A.xDecide; x += 0.5) for (let d = -S.max; d <= S.max; d += 1) for (const s of sides) {
    pose(plane, 'priblíženie', { x, y: A.y0 + slope * (x - A.x0), d, pitch: A.pitch, bank: s * S.bank, yaw: Math.PI / 2 - s * S.yaw });
  }
  const start = (d, s, attempt) => {
    const run = landing(land, { level: 0, gearFixed: !!plane.P.gearFixed, runwayZ, taxiZ: layout.taxiway.z, rnd: () => 0.5 });
    Object.assign(run, { attempt, t: run.sec - STEP / 2, d, vd: s * S.v, bank: s * S.bank });
    run.step(STEP, s);
    return run;
  };
  for (let d = -S.max; d <= S.max; d += 1) for (const s of sides) {
    // Oblet: bez klapiek na prvom pokuse; kreslí sa, kým ho nezakryje oblak.
    const around = start(d, s, 0);
    assert.equal(around.phase, 'around');
    while (around.t < land.around.cloudAt + 1) { around.step(1 / 30); pose(plane, 'oblet', around); }
    if (Math.abs(d) > reach) continue;
    const run = start(d, s, land.tries.length - 1);
    while (run.phase === 'flare') { run.step(1 / 30); pose(plane, 'vyrovnanie', run); }
  }
  // Dojazd a cesta na každé stojisko (po vyrovnaní je lietadlo na osi; v širokom okne príde po pojazdovej z väčšej diaľky).
  for (const width of WIDTHS) for (let pad = 0; pad < 3; pad++) {
    const run = start(0, 0, land.tries.length - 1);
    for (let i = 0; run.phase !== 'parked' && i < 3000; i++) {
      run.step(1 / 30, 0, Math.max(0, 1 - i / 200));
      if (run.phase !== 'flare') pose(plane, 'zem', run);
      if (run.phase === 'roll' && run.t > 4) { run.stop(); run.toStand(pad, { length: plane.P.length, mid: plane.mid }, width); }
    }
    assert.equal(run.phase, 'parked');
  }
  // Vzlet: z rozbehu aj zo stúpania, po osi dráhy.
  const up = takeoff(off);
  for (let i = 0; i < 90; i++) { up.step(1 / 30, true, 1); pose(plane, 'vzlet', { ...up, d: 0, bank: 0, yaw: Math.PI / 2 }); }
  up.decide();
  while (up.phase !== 'climb' || up.t < off.climb.sec) { up.step(1 / 30, true, 1); pose(plane, 'vzlet', { ...up, d: 0, bank: 0, yaw: Math.PI / 2 }); }
}

const bad = [];
for (const [key, w] of worst) {
  console.log(`${key}: ${w.clear === Infinity ? 'nad ničím' : `rezerva ${w.clear.toFixed(1)} (${w.what}, x ${w.x}, odchýlka ${w.d})`}`);
  if (w.clear < RESERVE) bad.push(`${key}: ${w.clear.toFixed(1)} ${w.what}`);
}
assert.deepEqual(bad, [], `rezerva pod ${RESERVE}`);
console.log('flightClear: OK');
