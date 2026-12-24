// Nástup vonku (D5): dáta, záber pre tri lietadlá a tri okná, schody k dverám, cesta mimo lietadla a vecí na
// stojisku, tempo a zhoda premietania s kamerou hry. Bez prehliadača. Spustenie: node tests/boarding.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as math from '../src/three/boarding/math.js';
import { makePlaneParts } from '../src/three/plane.js';
import { addLamps, addProps } from '../src/three/nature.js';
import { Geo } from '../src/three/geo.js';
import { Rig } from '../src/three/camera.js';
import { UNIT_H, flagWidth } from '../src/ui/flagPaint.js';
import * as THREE from '../src/three/three.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/boarding'), models = json('port/models'), layout = json('port/layout'), pal = json('port/palette');
const flags = json('flags').flags;
const WINDOWS = [[1280, 800], [1600, 720], [1024, 900]];
const PERSON = { h: 3.4 * cfg.figure * 1.07, r: 0.75 };   // najvyšší dospelý a polovica šírky s účesom

math.check(cfg);
const broken = (change, what) => { const c = structuredClone(cfg); change(c); assert.throws(() => math.check(c), what); };
broken((c) => { delete c.gate.x; }, /gate\.x/);
broken((c) => { c.walk.speed = 0; }, /walk/);
broken((c) => { delete c.planes.albatros; }, /planes\.albatros/);
assert.ok(cfg.walk.speed <= 4 && cfg.walk.stairSpeed < cfg.walk.speed, 'pokojná chôdza, po schodoch pomalšie');

// Body na povrchu sietí (aj vnútri trojuholníkov), v poradí svet.
function samples(geo, place, out) {
  const a = geo.attributes.position.array;
  for (let i = 0; i < a.length; i += 9) {
    const t = [0, 1, 2].map((j) => place(a[i + j * 3], a[i + j * 3 + 1], a[i + j * 3 + 2]));
    for (let u = 0; u <= 8; u++) for (let v = 0; v <= 8 - u; v++) out.push([0, 1, 2].map((d) => (t[0][d] * u + t[1][d] * v + t[2][d] * (8 - u - v)) / 8));
  }
  return out;
}

const things = new Geo();
addLamps(things, layout, pal, [], []);
addProps(things, layout, pal);
const props = samples(things.build(), (x, y, z) => [x, y, z], []);

const dest = [...new Set(json('destinations').map((d) => d.flag))].map((id) => flags[id]).filter(Boolean);
const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const report = [];

for (const P of models) {
  const door = math.doorOf(P, layout.stand, cfg), st = math.stairsOf(door, cfg), path = math.pathOf(P, door, st, cfg);
  const park = math.parkOf(P, cfg), zone = cfg.planes[P.id].zone;
  const k = makePlaneParts(P, pal);
  // Lietadlo stojí na stojisku otočené o pol kruhu.
  const place = (off) => (x, y, z) => [door.home.x - (x + off.x), math.GROUND + y + off.y, door.home.z - (z + off.z)];
  const plane = [];
  const zero = { x: 0, y: 0, z: 0 };
  samples(k.geo, place(zero), plane);
  samples(k.gear, place(zero), plane);
  for (const p of k.props) samples(p.geo, place(p.pos), plane);

  // 1) Schody siahajú k dverám.
  assert.ok(Math.abs(st.end - door.x) < 0.1 && Math.abs(st.sill - door.sill) < 1e-9 && st.foot < st.end - 2, `${P.id}: schody k dverám`);
  assert.ok(door.top - door.sill > 0.8, `${P.id}: dvere majú výšku ${(door.top - door.sill).toFixed(2)}`);

  // 2) Cesta: nič z lietadla ani zo stojiska nestojí v postave (pri dverách sa postava zmenšuje a vchádza).
  const plan = math.walkPlan(path, 14, cfg.walk);
  for (let u = 0; u < plan.one; u += 0.03) {
    const p = math.poseAt(plan, u);
    const near = p.left < cfg.walk.enterLen + 0.4;
    for (const q of plane) {
      if (near || q[1] < p.y + 0.15 || q[1] > p.y + PERSON.h) continue;
      const d = Math.hypot(q[0] - p.x, q[2] - p.z);
      assert.ok(d > PERSON.r, `${P.id}: cestujúci pri (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) zasahuje do lietadla, ${d.toFixed(2)}`);
    }
    for (const q of props) {
      if (q[1] < 0.3 || q[1] > p.y + PERSON.h) continue;
      assert.ok(Math.hypot(q[0] - p.x, q[2] - p.z) > 0.6, `${P.id}: cesta vedie cez vec na stojisku pri (${q[0].toFixed(1)}, ${q[2].toFixed(1)})`);
    }
  }

  // 3) Schody nepretínajú lietadlo: pristavené, zaparkované ani kdekoľvek, kam sa dajú dotiahnuť.
  const inside = (off) => plane.filter(([x, y, z]) => {
    const a = st.foot + off.dx, b = st.end - st.landing + off.dx, c = st.end + off.dx - 0.3;
    if (x < a || x > c || Math.abs(z - st.z - off.dz) > st.width / 2) return false;
    const floor = x > b ? st.sill : math.GROUND + (st.sill - math.GROUND) * (x - a) / (b - a);
    return y < floor + (off.dx || off.dz ? st.rail : 0.02);
  }).length;
  assert.equal(inside(math.HOME_OFF), 0, `${P.id}: pristavené schody`);
  assert.deepEqual(math.clampDrag(park, zone), park, `${P.id}: zaparkované schody sú v dosahu ťahania`);
  for (let dx = zone.dx; dx <= 0; dx += 0.5) {
    for (let dz = zone.dz[0]; dz <= zone.dz[1]; dz += 0.5) {
      const off = math.clampDrag({ dx, dz }, zone);
      if (Math.hypot(off.dx, off.dz) < 0.6) continue;   // tesne pri dverách už docvaknú
      assert.equal(inside(off), 0, `${P.id}: ťahané schody pri posune ${off.dx.toFixed(1)}, ${off.dz.toFixed(1)}`);
    }
  }
  assert.ok(Math.hypot(park.dx, park.dz) > cfg.snap.world * 1.5, `${P.id}: zaparkované sami nedocvaknú`);

  // 4) Tempo: celý nástup v limite, ľudia idú za sebou.
  for (let n = 1; n <= 14; n++) {
    const w = math.walkPlan(path, n, cfg.walk);
    assert.ok(w.total <= w.limit + 1e-9, `${P.id}: ${n} ľudí nastupuje ${w.total.toFixed(1)} s, limit ${w.limit}`);
    assert.ok(n === 1 || w.gap >= 0.35, `${P.id}: ${n} ľudí ide pritesne za sebou (${w.gap.toFixed(2)} s)`);
  }
  const four = math.walkPlan(path, 4, cfg.walk);

  // 5) Záber: tri okná.
  const sizes = [];
  for (const [w, h] of WINDOWS) {
    const shot = math.frameShot(math.shotPoints(P, door, st, cfg), cfg, layout.camera.fov, w, h);
    const f = { k: Math.min(w / 1280, h / 800) };
    f.x = (w - 1280 * f.k) / 2; f.y = (h - 800 * f.k) / 2;
    const box = (pts) => math.screenBox(shot, pts, w, h);
    const parts = { schody: box(math.stairsPoints(st, park)), ciel: box(math.stairsPoints(st)), brana: box(math.gatePoints(cfg.gate)) };
    const home = { x0: f.x + 15 * f.k, y0: f.y + 15 * f.k, x1: f.x + 125 * f.k, y1: f.y + 125 * f.k };
    for (const [name, b] of Object.entries(parts)) {
      assert.ok(b.x0 >= 0 && b.y0 >= 0 && b.x1 <= w && b.y1 <= h, `${P.id} ${w}x${h}: ${name} mimo obrazovky`);
      assert.ok((b.x1 - b.x0) / f.k >= 96 && (b.y1 - b.y0) / f.k >= 96, `${P.id} ${w}x${h}: ${name} ${((b.x1 - b.x0) / f.k).toFixed(0)}x${((b.y1 - b.y0) / f.k).toFixed(0)} px`);
      assert.equal(overlap(b, home), 0, `${P.id} ${w}x${h}: ${name} pod tlačidlom domov`);
    }
    for (const [a, b] of [['schody', 'ciel'], ['schody', 'brana'], ['ciel', 'brana']]) {
      assert.equal(overlap(parts[a], parts[b]), 0, `${P.id} ${w}x${h}: ${a} prekrýva ${b}`);
    }
    for (const def of dest) {
      const flag = box(math.flagPoints(cfg.flag, cfg.camera.yaw, flagWidth(def) / UNIT_H));
      assert.ok(flag.x0 >= 0 && flag.y0 >= 0 && flag.x1 <= w && flag.y1 <= h, `${P.id} ${w}x${h}: vlajka mimo`);
      assert.equal(overlap(flag, parts.brana), 0, `${P.id} ${w}x${h}: vlajka zakrýva bránu`);
    }
    const tall = box([[st.foot, math.GROUND, st.z], [st.foot, math.GROUND + 3.4 * cfg.figure, st.z]]);
    const dr = box([[door.x, door.sill, door.z], [door.x, door.top, door.z]]);
    sizes.push(`${w}x${h}: postava ${((tall.y1 - tall.y0) / f.k).toFixed(0)}, dvere ${((dr.y1 - dr.y0) / f.k).toFixed(0)}, brána ${((parts.brana.x1 - parts.brana.x0) / f.k).toFixed(0)}`);

    // 6) Premietanie z math je to isté, čo vidí kamera hry (three/camera.js).
    const rig = new Rig(layout, () => 0);
    rig.resize(w / h);
    Object.assign(rig.goal, { x: shot.x, y: shot.y, z: shot.z, dist: shot.dist / rig.fit, yaw: shot.yaw, pitch: shot.pitch });
    Object.assign(rig.now, rig.goal);
    rig.update(0.016);
    rig.cam.updateMatrixWorld();
    for (const p of [[door.x, door.sill, door.z], [cfg.gate.x, 2, cfg.gate.z], [st.foot + park.dx, 0.1, st.z + park.dz]]) {
      const v = new THREE.Vector3(...p).project(rig.cam), m = math.project(shot, p, w, h);
      assert.ok(Math.hypot((v.x + 1) / 2 * w - m.x, (1 - v.y) / 2 * h - m.y) < 1.5, `${P.id} ${w}x${h}: premietanie sa líši od kamery hry`);
    }
  }
  report.push(`${P.id}: dvere ${door.x.toFixed(2)}/${door.z.toFixed(2)}, prah ${door.sill.toFixed(2)}, cesta ${plan.length.toFixed(1)}, 4 ľudia ${four.total.toFixed(1)} s, 14 ľudí ${plan.total.toFixed(1)} s\n    ${sizes.join('\n    ')}`);
}

console.log(report.join('\n'));
console.log('boarding.test: OK');
