// Nástupný rukáv (K1): kedy hrá, pokazené dáta = schody, rameno a kabína mimo lietadla v celej zóne ťahania, cesta
// voľná, cestujúcich vidno celou chodbou, záber v troch oknách, strop trojuholníkov a tempo. Bez prehliadača.
// Spustenie: node tests/bridge.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as math from '../src/three/boarding/math.js';
import * as ways from '../src/three/boarding/way.js';
import { armGeo, baseGeo, bridgeParts, ghostGeo } from '../src/three/boarding/bridge.js';
import { makePlaneParts } from '../src/three/plane.js';
import { addLamps, addProps } from '../src/three/nature.js';
import { Geo } from '../src/three/geo.js';
import { UNIT_H, flagWidth } from '../src/ui/flagPaint.js';
import * as THREE from '../src/three/three.js';
import { readVoice } from './voiceFiles.mjs';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/boarding'), models = json('port/models'), layout = json('port/layout'), pal = json('port/palette');
const buildCfg = json('port/builds'), flags = json('flags').flags, voice = readVoice();
const WINDOWS = [[1280, 800], [1600, 720], [1024, 900]];
const MAX_TRIS = cfg.bridge.maxTris;   // rameno, kabína, rotunda s bránou a koruna spolu (schody majú 626, brána na zemi asi 100)
assert.ok(MAX_TRIS > 0);

// 1) Dáta a jediné rozhodnutie „rukáv alebo schody“.
math.check(cfg);
assert.ok(ways.ok(cfg), 'dáta rukáva sú v poriadku');
for (const change of [(c) => { delete c.bridge; }, (c) => { c.bridge.width = 'x'; }, (c) => { delete c.bridge.portal; },
  (c) => { c.bridge.planes.albatros.park = [1]; }, (c) => { delete c.bridge.planes.lastovicka.zone; }]) {
  const c = structuredClone(cfg);
  change(c);
  assert.equal(ways.ok(c), false);
  assert.doesNotThrow(() => math.check(c), 'pokazený rukáv nevypne nové odbavenie');
  assert.equal(ways.tierFor({ city: 'bts', plane: 'albatros', save: {}, buildCfg, cfg: c }), 0);
}
assert.ok(voice[cfg.bridge.voice]?.text, 'hlas rukáva je v data/voice');
const built = (tier) => ({ build: { open: { bridge: 3 }, got: { bridge: tier }, spots: { bridge: 'bridge' } } });
const tier = (o) => ways.tierFor({ city: 'bts', plane: 'albatros', save: built(2), buildCfg, cfg, ...o });
assert.deepEqual([tier({}), tier({ save: built(1) }), tier({ save: built(3) }), tier({ plane: 'lastovicka' })], [2, 1, 3, 2]);
assert.equal(tier({ plane: 'vrabcek' }), 0, 'Vrábček má schody');
assert.equal(tier({ city: 'mad' }), 0, 'v bežnom cudzom meste schody');
assert.deepEqual([tier({ city: 'lon', save: {} }), tier({ city: 'par' }), tier({ city: 'lon', plane: 'vrabcek' })], [2, 2, 0], 'veľké letisko má rukáv bez mosta doma, Vrábček schody');
assert.equal(tier({ save: {} }), 0, 'bez mosta schody');
assert.equal(tier({ save: { build: { open: { bridge: 1 }, got: { bridge: 1 }, spots: {} } } }), 0, 'most v zásobe: schody');
assert.equal(tier({ buildCfg: undefined }), 0);
assert.equal(tier({ city: 'lon', save: {}, cfg: { ...cfg, bridge: { ...cfg.bridge, cities: { lon: 2 } } } }), 2, 'mesto z dát (K4)');

// 2) Geometria.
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

function triangles(...geos) {
  const out = [];
  for (const g of geos) {
    const a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 9) out.push([0, 3, 6].map((k) => new THREE.Vector3(a[i + k], a[i + k + 1], a[i + k + 2])));
  }
  return out;
}
const ray = new THREE.Ray(), hit = new THREE.Vector3();
// Vidno bod z kamery? (nič z rukáva medzi ním a kamerou)
function seen(tris, p, eye) {
  ray.origin.set(...p);
  ray.direction.set(eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]).normalize();
  return !tris.some(([a, b, c]) => ray.intersectTriangle(a, b, c, false, hit));
}

const PERSON = { h: 3.4 * cfg.figure * 1.07, r: 0.6 };
const dest = [...new Set(json('destinations').map((d) => d.flag))].map((id) => flags[id]).filter(Boolean);
const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const report = [];

for (const P of models.filter((m) => cfg.bridge.planes[m.id])) {
  const door = math.doorOf(P, layout.stand, cfg), way = ways.bridgeWay(P, door, cfg, layout.bridge, 3);
  const { width, height, cabin } = way.dim;
  const k = makePlaneParts(P, pal), plane = [];
  const place = (off) => (x, y, z) => [door.home.x - (x + off.x), math.GROUND + y + off.y, door.home.z - (z + off.z)];
  const zero = { x: 0, y: 0, z: 0 };
  samples(k.geo, place(zero), plane);
  samples(k.gear, place(zero), plane);
  for (const p of k.props) samples(p.geo, place(p.pos), plane);

  // Koľko bodov lietadla je vnútri kabíny alebo ramena.
  const inside = (off) => {
    const q = ways.poseOf(way, off), s = Math.sin(q.turn), c = Math.cos(q.turn);
    const ux = Math.sin(q.yaw), uz = Math.cos(q.yaw), end = q.len - cabin / 2;
    return plane.filter(([x, y, z]) => {
      const dx = x - q.x, dz = z - q.z, u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) <= width / 2 + 0.15 && v >= -cabin / 2 && v <= cabin / 2 + 0.2 && y > way.sill - 0.25 && y < way.sill + height + 0.3) return true;
      const px = x - way.pivot.x, pz = z - way.pivot.z, d = px * ux + pz * uz, a = Math.abs(px * uz - pz * ux);
      const floor = ways.floorAt(way, q.len, d);
      return d > ways.ROTUNDA && d < end && a <= width / 2 && y > floor - 0.25 && y < floor + height + 0.25;
    }).length;
  };
  assert.equal(inside(math.HOME_OFF), 0, `${P.id}: pristavený rukáv sa dotýka lietadla`);
  assert.deepEqual(math.clampDrag(way.park, way.zone), way.park, `${P.id}: odsunutý rukáv je v dosahu ťahania`);
  for (let dx = way.zone.dx; dx <= 0; dx += 0.5) {
    for (let dz = way.zone.dz[0]; dz <= way.zone.dz[1]; dz += 0.4) {
      const off = math.clampDrag({ dx, dz }, way.zone);
      assert.equal(inside(off), 0, `${P.id}: rukáv pri posune ${off.dx.toFixed(1)}, ${off.dz.toFixed(1)} zasahuje do lietadla`);
    }
  }
  assert.ok(Math.hypot(way.park.dx, way.park.dz) > cfg.snap.world * 1.5, `${P.id}: odsunutý sám nedocvakne`);
  assert.ok(way.home.x + cabin / 2 + 0.2 <= door.x && way.home.x + cabin / 2 > door.x - 0.6, `${P.id}: kabína siaha k dverám`);

  // Ťahanie neprehadzuje počet vrcholov (sieť sa prepisuje na mieste) a obrys má tvar kabíny.
  const size = (off) => armGeo(way, off, pal).build().attributes.position.count;
  assert.equal(new Set([size(math.HOME_OFF), size(way.park), size({ dx: -9, dz: -6 }), size({ dx: 0, dz: 0.4 })]).size, 1);
  assert.ok(ghostGeo(way, pal).attributes.position.count > 100);

  // Cesta: hore alebo dole po ramene, mimo lietadla (pri dverách sa postava zmenšuje) aj vecí na stojisku.
  const plan = math.walkPlan(way.path, 14, cfg.walk);
  assert.ok(Math.abs(way.path.pts[0][1] - 3.3) < 1e-9 && Math.abs(way.path.pts.at(-1)[1] - door.sill) < 1e-9);
  for (let u = 0; u < plan.one; u += 0.03) {
    const p = math.poseAt(plan, u);
    if (p.left < cfg.walk.enterLen + 0.4) continue;
    for (const q of plane) {
      if (q[1] < p.y + 0.15 || q[1] > p.y + PERSON.h) continue;
      assert.ok(Math.hypot(q[0] - p.x, q[2] - p.z) > PERSON.r, `${P.id}: cestujúci pri (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) zasahuje do lietadla`);
    }
    for (const q of props) {
      if (q[1] < p.y + 0.1 || q[1] > p.y + PERSON.h) continue;
      assert.ok(Math.hypot(q[0] - p.x, q[2] - p.z) > PERSON.r, `${P.id}: cesta vedie cez vec na stojisku`);
    }
  }

  // Tempo: rovnaké limity ako pri schodoch.
  for (let n = 1; n <= 14; n++) {
    const w = math.walkPlan(way.path, n, cfg.walk);
    assert.ok(w.total <= w.limit + 1e-9 && (n === 1 || w.gap >= 0.35), `${P.id}: ${n} ľudí ${w.total.toFixed(1)} s, rozostup ${w.gap.toFixed(2)}`);
  }

  const sizes = [];
  for (const [w, h] of WINDOWS) {
    const shot = math.frameShot(way.shot, cfg, layout.camera.fov, w, h), eye = math.basis(shot).pos;
    const f = { k: Math.min(w / 1280, h / 800) };
    f.x = (w - 1280 * f.k) / 2; f.y = (h - 800 * f.k) / 2;
    const box = (pts) => math.screenBox(shot, pts, w, h);
    const parts = { kabina: box(way.points(way.park)), ciel: box(way.points(math.HOME_OFF)), brana: box(way.gatePoints) };
    const home = { x0: f.x + 15 * f.k, y0: f.y + 15 * f.k, x1: f.x + 125 * f.k, y1: f.y + 125 * f.k };
    for (const [name, b] of Object.entries(parts)) {
      assert.ok(b.x0 >= 0 && b.y0 >= 0 && b.x1 <= w && b.y1 <= h, `${P.id} ${w}x${h}: ${name} mimo obrazovky`);
      assert.ok((b.x1 - b.x0) / f.k >= 96 && (b.y1 - b.y0) / f.k >= 96, `${P.id} ${w}x${h}: ${name} malý cieľ`);
      assert.equal(overlap(b, home), 0, `${P.id} ${w}x${h}: ${name} pod tlačidlom domov`);
    }
    for (const [a, b] of [['kabina', 'ciel'], ['kabina', 'brana'], ['ciel', 'brana']]) {
      assert.equal(overlap(parts[a], parts[b]), 0, `${P.id} ${w}x${h}: ${a} prekrýva ${b}`);
    }
    const gw = box(way.gatePoints.slice(0, 4));   // samotná zelená brána bez šípky
    assert.ok((gw.x1 - gw.x0) / f.k >= 110 && (gw.y1 - gw.y0) / f.k >= 110, `${P.id} ${w}x${h}: brána je drobná`);
    for (const def of dest) {
      const flag = box(math.flagPoints(cfg.flag, cfg.camera.yaw, flagWidth(def) / UNIT_H));
      assert.ok(flag.x0 >= 0 && flag.y0 >= 0 && flag.x1 <= w && flag.y1 <= h, `${P.id} ${w}x${h}: vlajka mimo`);
      assert.equal(overlap(flag, parts.brana), 0, `${P.id} ${w}x${h}: vlajka zakrýva bránu`);
    }

    // Vlajku nezakryje rukáv ani koruna žiadnej podoby.
    for (const t of [1, 2, 3]) {
      const wt = { ...way, tier: t };
      const tris = triangles(baseGeo(wt, layout, pal), armGeo(wt, wt.park, pal).build());
      const pts = math.flagPoints(cfg.flag, cfg.camera.yaw);
      const mid = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length);
      const marks = pts.map((p) => p.map((v, i) => (v * 3 + mid[i]) / 4)).concat([mid]);
      const n = marks.filter((p) => seen(tris, p, eye)).length;
      assert.ok(n >= 4, `${P.id} ${w}x${h} podoba ${t}: vlajku zakrýva rukáv (${n}/5)`);
    }

    // Cestujúcich vidno celou cestou: hlavu aj hruď nezakryje strecha ani stena (stĺpik zakryje najviac kúsok).
    const tris = triangles(baseGeo(way, layout, pal), armGeo(way, math.HOME_OFF, pal).build());
    const right = math.basis(shot).right;
    for (let u = 0; u < plan.one; u += 0.1) {
      const p = math.poseAt(plan, u);
      if (p.left < cfg.walk.enterLen || Math.hypot(p.x - way.pivot.x, p.z - way.pivot.z) < ways.ROTUNDA + 0.9) continue;
      for (const [what, up] of [['hlavu', 2.15], ['hruď', 1.3]]) {
        const n = [-0.35, 0, 0.35].filter((s) => seen(tris, [p.x + right[0] * s, p.y + up, p.z + right[2] * s], eye)).length;
        assert.ok(n >= 2, `${P.id} ${w}x${h}: rukáv zakrýva ${what} pri (${p.x.toFixed(1)}, ${p.z.toFixed(1)}), ${n}/3`);
      }
    }
    const b = (name) => `${((parts[name].x1 - parts[name].x0) / f.k).toFixed(0)}x${((parts[name].y1 - parts[name].y0) / f.k).toFixed(0)}`;
    const c = (name) => [(parts[name].x0 + parts[name].x1) / 2, (parts[name].y0 + parts[name].y1) / 2];
    sizes.push(`${w}x${h}: brána ${b('brana')}, kabína ${b('kabina')}, ťah ${(Math.hypot(c('ciel')[0] - c('kabina')[0], c('ciel')[1] - c('kabina')[1]) / f.k).toFixed(0)} px`);
  }

  const tris = [1, 2, 3].map((t) => {
    const all = bridgeParts({ ...way, tier: t }, layout, pal);
    return (all.base.attributes.position.count + all.arm.attributes.position.count) / 3;
  });
  assert.ok(tris.every((n) => n <= MAX_TRIS), `${P.id}: rukáv má ${tris.join(', ')} trojuholníkov (strop ${MAX_TRIS})`);
  const four = math.walkPlan(way.path, 4, cfg.walk);
  report.push(`${P.id}: cesta ${plan.length.toFixed(1)}, 4 ľudia ${four.total.toFixed(1)} s, 14 ľudí ${plan.total.toFixed(1)} s, trojuholníky ${tris.join('/')}\n    ${sizes.join('\n    ')}`);
}

console.log(report.join('\n'));
console.log('bridge.test: OK');
