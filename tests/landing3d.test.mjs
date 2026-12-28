// Dráha a kamera 3D pristátia (L3): rezerva lietadla nad skutočnou krajinou všetkých miest (stromy, domy, veža, stožiar, rukáv),
// zastavenie na dráhe, rolovanie bez dotyku vozidiel a kužeľov, zábery v štyroch oknách, pokazené dáta. Bez prehliadača.
// Navádzanie a brzdenie stráži tests/landing.test.mjs. Spustenie: node tests/landing3d.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../src/three/three.js';
import * as places from '../src/systems/places.js';
import { buildScenery } from '../src/three/scenery.js';
import { heightAt } from '../src/three/terrain.js';
import { makePlaneParts } from '../src/three/plane.js';
import { camPose, toGame, toWindow } from '../src/three/takeoff/math.js';
import * as L from '../src/three/landing/math.js';
import { brakeSpeed, stops } from '../src/scenes/touchdown/rules.js';

globalThis.location = { search: '' };
const flight3d = await import('../src/systems/flight3d.js');
const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/landing'), rules = json('airport').landing, layout = json('port/layout'), pal = json('port/palette'), types = json('port/places');
const FOV = layout.camera.fov, RZ = layout.runway.z, GROUND = 0.12, S = cfg.stands, WINDOWS = [[1280, 800], [1280, 752], [1600, 720], [1024, 900]];

// 1) Dáta: úplné, pokazené spadnú pri kontrole (pristane sa starým pristátím, let a vzlet ostanú v 3D).
flight3d.checkLanding(cfg);
for (const [change, what] of [[(c) => delete c.approach.v, /approach\.v/], [(c) => { c.guide.good = 'zelená'; }, /guide\.good/], [(c) => { c.tries.length = 2; }, /tries\.2/], [(c) => { c.camera.park = null; }, /camera\.park/]]) {
  const copy = structuredClone(cfg);
  change(copy);
  assert.throws(() => flight3d.checkLanding(copy), what);
}

// 2) Lietadlá: spodné body krídel, motorov, kolies a chvosta zo skutočných sietí (každý tretí vrchol).
const PLANES = json('port/models').map((P) => {
  const k = makePlaneParts(P, pal), at = [];
  for (const g of [k.geo, k.gear]) for (let i = 0, a = g.attributes.position; i < a.count; i += 3) at.push([a.getX(i), a.getY(i), a.getZ(i)]);
  const cells = new Map();   // z buniek 1 × 1 stačí najnižší bod
  for (const p of at) { const key = `${Math.round(p[0])}|${Math.round(p[2])}`; if (!cells.has(key) || cells.get(key)[1] > p[1]) cells.set(key, p); }
  return { id: P.id, length: P.length, span: P.wing.span, mid: (k.noseZ + k.tailZ) / 2, nose: k.noseZ, low: [...cells.values()], gearFixed: !!P.gearFixed, top: P.gear + P.radius + P.fin.height };
});
const at = new THREE.Vector3(), turn = new THREE.Euler(0, 0, 0, 'YXZ');
const world = (run, p) => at.set(...p).applyEuler(turn.set(-run.pitch, run.yaw, run.bank)).add({ x: run.x, y: GROUND + run.y, z: RZ + run.d });

const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Polohy lietadla (každá ôsma snímka) pri danom správaní až po dosadnutie. */
function fly(act, seed, gearFixed = false) {
  const run = L.createRun(cfg, { level: 2, runwayZ: RZ, taxiZ: layout.taxiway.z, rnd: random(seed), gearFixed }), out = [];
  for (let i = 0; run.phase !== 'roll' && i < 9000; i++) {
    run.step(1 / 60, act(run), 1);
    for (const e of run.events.splice(0)) if (e.type === 'cloud') { for (let k = 0; k < 24; k++) { run.step(1 / 60); out.push({ ...run }); } run.events.length = 0; run.again(); }   // oblak sa zatvára 0,35 s
    if (i % 8 === 0) out.push({ ...run });
  }
  return out;
}
const best = (o) => (Math.abs(o.d) < 0.6 ? 0 : -Math.sign(o.d)), worst = (o) => Math.sign(o.d) || 1, hard = (o) => (Math.abs(o.d) > 20 ? 0 : worst(o));
const PATHS = [[best, 5], [best, 8], [worst, 5], [worst, 8], [() => 0, 5], [() => 0, 8], [hard, 3]].map(([act, seed]) => fly(act, seed));
assert.ok(PATHS.some((p) => p.some((s) => s.d > 20)) && PATHS.some((p) => p.some((s) => s.d < -20)), 'obe strany až na okraj');

// 3) Krajina každého mesta: najvyšší bod v bunkách 2 × 2 (vrcholy vecí a budov), rukáv pri prahu.
const CELL = 2, cell = (v) => Math.floor(v / CELL);
function heights(dest) {
  const w = { layout, pal, scene: new THREE.Scene(), place: places.spec(types, pal, dest, 'sun') };
  for (const _ of buildScenery(w)) { /* naraz */ }
  const map = new Map(), put = (x, y, z) => { const k = cell(x) * 1000 + cell(z); if (!(map.get(k) >= y)) map.set(k, y); };
  for (const m of [w.meshes.things, w.meshes.extra, ...Object.values(w.buildings)]) {
    const a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) if (a.getY(i) > 0.8) put(a.getX(i) + m.position.x, a.getY(i), a.getZ(i) + m.position.z);
  }
  const f = w.place.flag;
  if (f) for (let x = -f.height * f.aspect; x <= f.height * f.aspect; x += 1) put(f.x + x, f.mast, f.z);
  const s = cfg.sock;
  for (let r = 0; r <= s.length; r++) for (let k = -r; k <= r; k++) for (const e of [-1, 1]) put(s.x + k, s.pole + 1.5, s.z + e * Math.sqrt(r * r - k * k));   // rukáv sa môže točiť
  for (const m of Object.values(w.meshes)) m.geometry.dispose();
  return map;
}
const full = process.argv.includes('--mesta');
const cities = json('destinations'), reserve = { plane: Infinity, sight: Infinity, camera: Infinity };
const seen = new Set();
const pick = cities.filter((d) => { const k = JSON.stringify([d.place, types.cities?.[d.id] || 0]); if (full || !seen.has(k)) { seen.add(k); return true; } return false; });
const camera = (run, p, w, h, name) => {
  const s = L.shots(cfg, run, p, RZ, GROUND)[name];
  return camPose(...L.poseArgs(s, w, h), FOV, w, h);
};
for (const dest of pick) {
  const map = heights(dest);
  const roof = (x, z) => { let y = heightAt(x, z); for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) y = Math.max(y, map.get((cell(x) + i) * 1000 + cell(z) + k) ?? -99); return y; };
  for (const p of PLANES) for (const path of PATHS) for (const s of path) {
    if (s.phase === 'flare' && s.y < 7) continue;   // dosadá na dráhu
    for (const q of p.low) {
      const v = world(s, q), c = v.y - roof(v.x, v.z);
      if (c < reserve.plane) { reserve.plane = c; reserve.at = [dest.id, p.id, s.phase, ...[s.x, s.y, s.d, v.x, v.y, v.z].map((n) => n.toFixed(0))].join(' '); }
    }
  }
  for (const p of PLANES) for (const [w, h] of WINDOWS) for (const path of PATHS) for (let i = 0; i < path.length; i += 3) {
    const s = path[i];
    if (!['approach', 'around', 'flare'].includes(s.phase)) continue;
    const pose = camera(s, p, w, h, 'approach');
    reserve.camera = Math.min(reserve.camera, pose.pos[1] - roof(pose.pos[0], pose.pos[2]));
    for (let a = 0.15; a < 1; a += 0.05) {
      const q = [s.x, GROUND + s.y + 2.5, RZ + s.d].map((v, k) => v + (pose.pos[k] - v) * a), c = q[1] - roof(q[0], q[2]);
      if (c < reserve.sight) { reserve.sight = c; reserve.sightAt = `${dest.id} ${p.id} x ${s.x.toFixed(0)}`; }
    }
  }
}
assert.ok(reserve.plane >= 1.5, `lietadlo nad krajinou aspoň 1,5 (${reserve.plane.toFixed(1)}: ${reserve.at})`);
assert.ok(reserve.camera >= 8 && reserve.sight >= 1, `kamera nad krajinou ${reserve.camera.toFixed(1)}, výhľad ${reserve.sight.toFixed(1)} (${reserve.sightAt})`);

// 4) Oblet je krátky a návrat na priblíženie do 8 s aj s oblakom.
assert.ok(cfg.around.cloudAt + 0.35 + 0.45 + 0.2 < 8);

// 5) Brzdenie: lietadlo nikdy nejde dozadu a zastaví pred koncom dráhy, aj keď sa nebrzdí.
const LEVERS = { 'hneď': () => 0, 'po 5 s': (t) => (t < 5 ? 1 : 0), 'pomaly': (t) => Math.max(0, 1 - t / 6), 'vôbec': () => 1, 'napoly': () => 0.5 }, ends = {};
for (const [name, lever] of Object.entries(LEVERS)) {
  const run = L.createRun(cfg, { level: 0, runwayZ: RZ, taxiZ: layout.taxiway.z, rnd: random(5) });
  while (run.phase !== 'roll') run.step(1 / 60, best(run));
  let speed = 1, last = run.x, t = 0;
  for (; t < 40 && run.phase === 'roll'; t += 1 / 60) {
    speed = brakeSpeed(speed, lever(t), 1 / 60, rules);
    run.step(1 / 60, 0, speed);
    assert.ok(run.x >= last - 1e-9, 'nikdy nie dozadu');
    last = run.x;
    if (stops(lever(t), speed, rules)) run.stop();
  }
  for (let i = 0; i < 60; i++) run.step(1 / 60);
  ends[name] = { x: run.x, t };
  for (const p of PLANES) assert.ok(run.x + p.nose < layout.runway.x1 - 20 && run.x - (p.length - p.nose) > layout.runway.x0, `${p.id}, páka ${name}: celé na dráhe (x ${run.x.toFixed(0)})`);
}

// 6) Stojiská: čísla mimo kužeľov a vozidiel, lietadlo pri rolovaní ani na stojisku nezachytí nič z plochy.
const base = heights(cities[0]);
const things = [...base].map(([k, y]) => { const z = ((k % 1000) + 1500) % 1000 - 500; return { x: (Math.round((k - z) / 1000) + 0.5) * CELL, z: (z + 0.5) * CELL, y }; }).filter((q) => q.x > -34 && q.x < 100 && q.z > -22 && q.z < 40);
for (const x of S.xs) {
  assert.ok(!things.some((q) => q.y > 0.9 && Math.abs(q.x - x) < S.half + 0.5 && Math.abs(q.z - S.z) < S.half + 0.5), `na čísle x ${x} nič nestojí`);
  assert.ok(x - S.half > layout.apron.x0 && x + S.half < layout.apron.x1 && S.z + S.half < layout.apron.z1, 'číslo je celé na ploche');
}
S.xs.forEach((x, i) => assert.ok(!i || x - S.xs[i - 1] > 2 * S.half + 4, 'medzi číslami je medzera'));
const parkSec = [];
for (const p of PLANES) S.xs.forEach((x, i) => {
  const run = L.createRun(cfg, { level: 0, runwayZ: RZ, taxiZ: layout.taxiway.z, rnd: random(5) });
  Object.assign(run, { phase: 'stand', x: ends['vôbec'].x, y: 0, d: 0, pitch: 0, bank: 0, gear: 1 });
  run.toStand(i, p, 1778);   // najširšie okno 1600×720
  let t = 0, gap = Infinity, where = '';
  for (; t < 12 && run.phase !== 'parked'; t += 1 / 60) {
    run.step(1 / 60);
    if (run.phase !== 'taxi' || Math.round(t * 60) % 6) continue;
    for (const q of p.low) {
      const v = world(run, q);
      for (const o of things) if (Math.abs(o.x - v.x) < 1.4 && Math.abs(o.z - v.z) < 1.4 && v.y - o.y < gap) { gap = v.y - o.y; where = `${o.x} ${o.z} výška ${o.y.toFixed(1)}`; }
    }
  }
  assert.equal(run.phase, 'parked');
  assert.ok(gap > 0.1, `${p.id} na x ${x}: nezachytí nič z plochy (${gap.toFixed(1)} pri ${where})`);
  assert.ok(Math.abs(run.x - x) < 0.01 && Math.abs(RZ + run.d - p.mid - S.z) < 0.01 && Math.abs(run.yaw - Math.PI) < 0.01, 'stojí stredom na čísle, nosom k terminálu');
  parkSec.push(t);
});
assert.ok(Math.max(...parkSec) <= 6.5, `na stojisko do ${Math.max(...parkSec).toFixed(1)} s`);

// 7) Obraz v štyroch oknách: lietadlo mimo šípok, tlačidla a páky, prah dráhy viditeľný, čísla celé, prázdna obloha nikde.
const box = (b, size) => [b.x - size / 2, b.y - size / 2, b.x + size / 2, b.y + size / 2];
const B = cfg.buttons, OVER = [box(B.left, B.size), box(B.right, B.size), box(B.part, B.part.size)];
const inside = ([x, y], [a, b, c, d], m = 6) => x > a - m && x < c + m && y > b - m && y < d + m;
const outline = (s, p) => [[0, 2, p.nose], [0, 2, p.nose - p.length], [0, p.top, p.nose - p.length], [p.span / 2, 2, 0], [-p.span / 2, 2, 0], [0, 0, 0]].map((q) => world(s, q).toArray());
for (const [w, h] of WINDOWS) for (const p of PLANES) {
  for (const path of PATHS) for (const s of path) {
    if (s.phase !== 'approach' && s.phase !== 'flare') continue;
    const pose = camera(s, p, w, h, 'approach');
    for (const q of [...outline(s, p), [layout.runway.x0, 0.2, RZ - 7], [layout.runway.x0, 0.2, RZ + 7], [layout.runway.x1, 0.2, RZ]]) {
      const g = toGame(pose, toWindow(pose, q));
      if (q[0] - pose.pos[0] < 5) continue;   // prah už je za kamerou
      for (const o of OVER) assert.ok(!inside(g, o), `${p.id} ${w}×${h}: šípky nekryjú lietadlo ani dráhu (x ${s.x.toFixed(0)}, bod ${g.map(Math.round)})`);
    }
  }
  const run = { x: ends['vôbec'].x, y: 0, d: 0, pitch: 0, bank: 0, yaw: Math.PI / 2 }, low = { ...run, x: ends['hneď'].x };
  const stands = camera(run, p, w, h, 'stands');
  for (const x of S.xs) for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
    const [sx, sy] = toWindow(stands, [x + a * S.half, 0.2, S.z + b * S.half]);
    assert.ok(sx > 10 && sx < w - 10 && sy > 10 && sy < h - 10, `čísla celé na obraze ${w}×${h}`);
  }
  for (const s of [run, low]) for (const q of outline(s, p)) { const [sx, sy] = toWindow(stands, q); assert.ok(sx > 0 && sx < w && sy > 0 && sy < h, `${p.id} na dráhe je pri číslach celé na obraze ${w}×${h} (${sx.toFixed(0)}, ${sy.toFixed(0)})`); }
  // Preskočený kus rolovania: na konci odchodu z dráhy ani na začiatku pojazdovej lietadlo na obraze nie je.
  S.xs.forEach((x, i) => {
    const park = camPose(...L.poseArgs(L.shots(cfg, run, p, RZ, GROUND, i).park, w, h), FOV, w, h);
    const hidden = (s) => outline(s, p).every((q) => { const [sx, sy] = toWindow(park, q); return sx < 0 || sx > w || sy < 0 || sy > h; });
    for (const from of [ends['hneď'].x, 0, 20, ends['vôbec'].x + 8]) assert.ok(hidden({ ...run, x: from }), `${p.id}: dráha (x ${from.toFixed(0)}) je pri stojisku ${i + 1} mimo obrazu ${w}×${h}`);
    assert.ok(hidden({ ...run, x: x + w / Math.min(w / 1280, h / 800) / 2 * cfg.camera.park.size * S.edge + p.length / 2 + 3, d: layout.taxiway.z - RZ, yaw: Math.PI * 1.5 }), `${p.id}: na pojazdovú príde spoza okraja ${w}×${h}`);
    for (const q of outline({ ...run, x, d: S.z + p.mid - RZ, yaw: Math.PI }, p)) { const [sx, sy] = toWindow(park, q); assert.ok(sx > 0 && sx < w && sy > 0 && sy < h, `${p.id} na stojisku ${i + 1} celé na obraze ${w}×${h}`); }
  });
}
console.log(`landing3d.test.mjs OK (${pick.length} krajín; lietadlo nad vecami ${reserve.plane.toFixed(1)}: ${reserve.at}; kamera ${reserve.camera.toFixed(1)}, výhľad ${reserve.sight.toFixed(1)}; zastaví na x ${Object.entries(ends).map(([k, e]) => `${k} ${e.x.toFixed(0)}`).join(', ')}; stojisko ${Math.min(...parkSec).toFixed(1)}–${Math.max(...parkSec).toFixed(1)} s)`);
