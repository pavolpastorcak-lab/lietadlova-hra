// Veľké cudzie letiská (K4): zhoda dát, pokazené dáta = dnešný terminál, rozpočet, stojaci rukáv (skrytie
// pri nástupe, nedotýka sa lietadiel) a žiadny rukáv neprechádza vyšším terminálom. Bez prehliadača.
// Spustenie: node tests/airports.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as places from '../src/systems/places.js';
import * as math from '../src/three/boarding/math.js';
import * as ways from '../src/three/boarding/way.js';
import { armGeo, baseGeo } from '../src/three/boarding/bridge.js';
import { buildScenery } from '../src/three/scenery.js';
import { terminal } from '../src/three/terminal.js';
import { ROOFS } from '../src/three/roofs.js';
import { LANDMARKS, addLandmark, landmarkBox, landmarkFlat } from '../src/three/landmarks.js';
import { heightAt } from '../src/three/terrain.js';
import { terminalGeo, showStanding } from '../src/three/standing.js';
import { BuildLayer } from '../src/three/build/layer.js';
import { census, draws } from '../src/three/build/budget.js';
import { World, solids } from '../src/three/world.js';
import { Hero } from '../src/three/hero.js';
import { Fleet, Traffic } from '../src/three/cars.js';
import { Lot } from '../src/three/parking.js';
import { Fx } from '../src/three/fx.js';
import { paintMaterials, uniforms } from '../src/three/material.js';
import { Geo } from '../src/three/geo.js';
import * as THREE from '../src/three/three.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/places'), pal = json('port/palette'), layout = json('port/layout'), boarding = json('port/boarding');
const builds = json('port/builds'), cities = json('destinations'), models = json('port/models'), planes = json('planes');
const FLAG_TRIS = 128, FLAG_AND_RAIN = 2;   // vlajka a zrážky sa kreslia zvlášť (three/flag.js, precip.js)
// Toľko navyše nameria prehliadač večer oproti tomuto súčtu (robot letiska5, Londýn aj Paríž, K4).
const BROWSER_EXTRA = 712;

// 1) Mestá s veľkým terminálom = mestá so stojacim rukávom; strecha, dominanta a mesto existujú.
const big = Object.keys(cfg.cities).filter((id) => cfg.cities[id].terminal);
assert.deepEqual(big.slice().sort(), Object.keys(boarding.bridge.cities).sort(), 'places.json a boarding.json → bridge.cities');
for (const id of big) {
  const c = cfg.cities[id], tier = boarding.bridge.cities[id];
  assert.ok(cities.some((d) => d.id === id) && id !== builds.city, `${id}: cudzie mesto z destinations.json`);
  assert.ok(ROOFS[c.terminal.roof], `${id}: strecha`);
  assert.ok(LANDMARKS[c.landmark?.kind] && Number.isFinite(c.landmark.x) && Number.isFinite(c.landmark.z), `${id}: dominanta`);
  assert.ok(Number.isFinite(c.terminal.iconY) && [1, 2, 3].includes(tier), `${id}: iconY a podoba rukáva`);
}

// 2) Ostatné mestá a pokazené dáta: dnešný terminál, bez dominanty, nič nespadne.
const spec = (id, sky = 'sun', conf = cfg) => places.spec(conf, pal, cities.find((d) => d.id === id), sky);
for (const d of cities.filter((c) => !big.includes(c.id))) assert.ok(!('terminal' in spec(d.id)) && !('landmark' in spec(d.id)), d.id);
const plain = terminal(layout, pal, {}).attributes.position.count;   // väčší tvar bez strechy = dnešný oblúk
assert.equal(terminal(layout, pal, { roof: 'nieco' }).attributes.position.count, plain, 'neznáma strecha');
for (const bad of [undefined, null, { kind: 'nieco', x: 0, z: 0 }, { kind: 'clock' }]) {
  const g = new Geo();
  addLandmark(g, bad);
  assert.equal(g.p.length, 0);
  assert.equal(landmarkBox(bad), null);
}

// 3) Terminál s rukávom: strecha drží strop, rukáv je na konci siete a dá sa skryť.
for (const id of big) {
  const place = { ...spec(id), standing: boarding.bridge.cities[id] };
  const own = terminal(layout, pal, place.terminal).attributes.position.count;
  assert.ok(own / 3 <= builds.terminal.maxTris, `${id}: strecha má ${own / 3} trojuholníkov`);
  const mesh = new THREE.Mesh(terminalGeo(layout, pal, place));
  assert.equal(mesh.geometry.userData.own, own);
  assert.ok(mesh.geometry.attributes.position.count > own, `${id}: rukáv pribudol`);
  assert.equal(showStanding(mesh, true), false, 'po postavení je vidno');
  assert.equal(showStanding(mesh, false), true);
  assert.equal(mesh.geometry.drawRange.count, own);
  assert.equal(showStanding(mesh, false), false, 'druhé skrytie nič nemení (tiene sa neprepočítajú)');
  assert.equal(showStanding(mesh, true), true);
  assert.ok(solids([], place).some((s) => s.id === 'landmark'), `${id}: kamera dominantu obíde`);
}
assert.equal(showStanding(new THREE.Mesh(terminal(layout, pal)), false), false, 'doma sa nič neskrýva');

// Stavby na letisku hovoria, kedy rukáv nevidno: rovnako ako doma pri nástupe, uvoľňovaní a prestávke.
const said = (scene) => {
  const calls = [];
  BuildLayer.prototype.show.call({ w: { showBridge: (on) => calls.push(on) }, cfg: builds, fresh() { throw new Error('bez sveta'); }, mount() {} }, { scene });
  return calls;
};
const warn = console.warn;
console.warn = () => {};
assert.deepEqual([said('boarding'), said('apron'), said('rest'), said(undefined)], [[false], [false], [false], [true]]);
console.warn = warn;
let shadows = 0;
const me = { buildings: { terminal: new THREE.Mesh(terminalGeo(layout, pal, { ...spec('lon'), standing: 2 })) }, shadows: () => { shadows += 1; } };
for (const on of [false, false, true]) World.prototype.showBridge.call(me, on);
assert.equal(shadows, 2, 'tiene sa prepočítajú len pri zmene');

// 4) Rozpočet letiska: dážď a noc (kruhy svetla), každé lietadlo, všetky stromy aj mraky ostanú. Trojuholníky
// pod stropom; vykreslení nie je viac ako bez K4 (Node ráta aj neviditeľné, strop 22 stráži robot v prehliadači).
const before = structuredClone(cfg);
for (const id of big) { delete before.cities[id].terminal; delete before.cities[id].landmark; }   // mrakodrapy a more ostanú
function world(id, conf = cfg, sky = 'rain') {
  const place = { ...spec(id, sky, conf), standing: conf === cfg ? boarding.bridge.cities[id] || 0 : 0 };
  paintMaterials(pal);
  const w = { layout, pal, place, scene: new THREE.Scene(), opt: {}, coins: false, anims: { add() {} },
    day: { sun: { position: new THREE.Vector3(60, 90, 40), target: { position: new THREE.Vector3() } } },
    planes: planes.map((p) => ({ ...models.find((m) => m.id === p.model.type), livery: p.model.livery })) };
  for (const _ of buildScenery(w)) { /* naraz */ }
  w.fx = new Fx(w.scene, pal, { add() {} });
  w.fleet = new Fleet(w.scene, pal, { small: 24, van: 16, bus: 4 });
  w.traffic = new Traffic(layout, w.fleet);
  w.lots = [new Lot(w, layout.lots[0])];
  w.lots[0].fill(false);
  w.hero = new Hero(w);
  for (const _ of w.hero.build()) { /* naraz */ }
  return w;
}
uniforms.night.value = 1;
const limit = builds.budget, rows = [];
for (const id of big) {
  const w = world(id), old = world(id, before);
  const seen = planes.map((p, i) => {
    w.hero.show(i);
    old.hero.show(i);
    const t = census(w.scene) + FLAG_TRIS + BROWSER_EXTRA, d = draws(w.scene) + FLAG_AND_RAIN;
    assert.ok(t <= limit.triangles, `${id} ${p.id}: ${t} trojuholníkov (strop ${limit.triangles})`);
    assert.ok(d <= draws(old.scene) + FLAG_AND_RAIN, `${id} ${p.id}: K4 pridalo vykreslenie (${d})`);
    return `${p.id} ${t}/${d}`;
  });
  rows.push(`${id}: ${seen.join(', ')}`);

  // Dominanta (terén mesta je práve postavený) nestojí v mori ani v mestečku a celá je v kvádri pre kameru.
  const at = cfg.cities[id].landmark, box = landmarkBox(at), town = layout.town, g = new Geo();
  world(id);   // terén mesta nanovo: posledný bol postavený bez dominanty
  assert.ok(heightAt(at.x, at.z) >= 0, `${id}: dominanta stojí vo vode (${heightAt(at.x, at.z)})`);
  addLandmark(g, at);
  const y0 = heightAt(at.x, at.z), out = [];
  for (let i = 0; i < g.p.length; i += 3) {
    const dx = Math.abs(g.p[i] - at.x), dy = g.p[i + 1] - y0, dz = Math.abs(g.p[i + 2] - at.z);
    if (dx > box.w / 2 + 0.01 || dz > box.d / 2 + 0.01 || dy > box.h + 0.01) out.push([dx, dy, dz].map((v) => v.toFixed(1)));
  }
  assert.equal(out.length, 0, `${id}: dominanta trčí z kvádra ${box.w}×${box.d}×${box.h}: ${out[0]}`);
  // Rovina pod celým pôdorysom, nielen v strede; v Dubaji ostáva aj rovina pod mrakodrapmi.
  const level = (x, z, what) => assert.ok(Math.abs(heightAt(x, z) - y0) < 0.3, `${id}: ${what} nestojí na rovine (${heightAt(x, z).toFixed(2)})`);
  for (let i = 0; i < g.p.length; i += 3) level(g.p[i], g.p[i + 2], 'dominanta');
  const towers = cfg.cities[id].towers;
  if (towers) for (let x = towers.x0; x <= towers.x1; x += 4) for (const dz of [-12, -6, 0, 4]) level(x, towers.z + dz, 'mrakodrap');
  const apart = box.x + box.w / 2 < town.x0 - 4 || box.x - box.w / 2 > town.x1 + 4 || box.z + box.d / 2 < town.z0 - 4 || box.z - box.d / 2 > town.z1 + 4;
  assert.ok(apart, `${id}: dominanta zasahuje do domov mestečka`);
}

// Nové miesta (N2, N5): Island (dážď, gejzír), Grónsko (sneh, kryhy) a Keňa (žirafy) sa zmestia do toho istého rozpočtu.
// Gejzír = jediné vykreslenie navyše; kryhy sú v sieti zeme, žirafy v sieti vecí.
for (const [id, sky, extraDraws] of [['kef', 'rain', 1], ['goh', 'snow', 0], ['nbo', 'sun', 0]]) {
  const bare = structuredClone(cfg);
  delete bare.types[cities.find((d) => d.id === id).place].geyser;
  const w = world(id, cfg, sky), old = world(id, bare, sky);
  assert.equal(!!w.steam?.visible, extraDraws > 0, `${id}: para gejzíru`);
  const seen = planes.map((p, i) => {
    w.hero.show(i);
    old.hero.show(i);
    const t = census(w.scene) + FLAG_TRIS + BROWSER_EXTRA, d = draws(w.scene) + FLAG_AND_RAIN;
    assert.ok(t <= limit.triangles, `${id} ${p.id}: ${t} trojuholníkov (strop ${limit.triangles})`);
    assert.equal(d, draws(old.scene) + FLAG_AND_RAIN + extraDraws, `${id} ${p.id}: vykreslenia`);
    return `${p.id} ${t}/${d}`;
  });
  rows.push(`${id}: ${seen.join(', ')}`);
}
uniforms.night.value = 0;

// 5) Kolízie oboma smermi: hrany rukáva cez steny lietadla a terminálu aj ich hrany cez steny rukáva.
const tris = (geo, place = (v) => v, from = 0) => {
  const a = geo.attributes.position, out = [];
  for (let i = from; i < a.count; i += 3) out.push([0, 1, 2].map((j) => place(new THREE.Vector3().fromBufferAttribute(a, i + j))));
  return out;
};
const ray = new THREE.Ray(), hit = new THREE.Vector3();
function crossings(a, b) {
  let n = 0;
  for (const t of a) for (let k = 0; k < 3; k++) {
    const from = t[k], to = t[(k + 1) % 3], len = from.distanceTo(to);
    if (len < 1e-6) continue;
    ray.set(from, to.clone().sub(from).normalize());
    if (b.some(([p, q, r]) => ray.intersectTriangle(p, q, r, false, hit) && hit.distanceTo(from) <= len)) n += 1;
  }
  return n;
}
const both = (a, b) => crossings(a, b) + crossings(b, a);
const T = new THREE.Vector3(layout.terminal.x, 0, layout.terminal.z);
const toWorld = (v) => v.add(T);
const today = tris(terminal(layout, pal), toWorld);
// Obe podoby rukáva (2 aj 3 s druhým ramenom) so všetkými lietadlami a terminálom každého mesta s tou podobou.
for (const tier of [...new Set(Object.values(boarding.bridge.cities))].sort()) {
  const mine = big.filter((id) => boarding.bridge.cities[id] === tier);
  const w = world(mine[0]), all = w.buildings.terminal.geometry;
  const parked = tris(all, toWorld, all.userData.own);
  for (const [i, p] of planes.entries()) {
    const k = w.hero.planes[i], put = (v) => v.set(k.home.x - v.x, math.GROUND + v.y, k.home.z - v.z);
    const plane = k.g.children.filter((o) => o.isMesh && !o.isInstancedMesh && o.material.visible !== false && !o.material.transparent)
      .flatMap((o) => tris(o.geometry, (v) => put(v.add(o.position))));
    assert.equal(both(parked, plane), 0, `${p.id}: stojaci rukáv ${tier} zasahuje do lietadla`);
    const P = models.find((m) => m.id === p.model.type);
    if (!boarding.bridge.planes[P.id]) continue;
    // Skúška vie aj padnúť: rameno zatlačené 2 m do lietadla ho pretne.
    const way = ways.bridgeWay(P, math.doorOf(P, layout.stand, boarding), boarding, layout.bridge, tier);
    assert.ok(both(tris(armGeo(way, { dx: 2, dz: 0 }, pal).build()), plane) > 0, `${p.id}: kolízia sa nenašla`);
  }
  const docked = models.filter((m) => boarding.bridge.planes[m.id]).flatMap((P) => {
    const way = ways.bridgeWay(P, math.doorOf(P, layout.stand, boarding), boarding, layout.bridge, tier);
    return [...tris(baseGeo(way, layout, pal)), ...tris(armGeo(way, math.HOME_OFF, pal).build())];
  });
  for (const [what, list] of [['stojaci', parked], ['pristavený', docked]]) {
    const before = both(list, today);
    for (const id of mine) {
      const now = both(list, tris(terminal(layout, pal, spec(id).terminal), toWorld));
      assert.ok(now <= before, `${id}: ${what} rukáv prechádza terminálom (${now} hrán, dnes ${before})`);
      console.log(`${id}: ${what} rukáv ${tier} a terminál sa pretínajú v ${now} hranách (dnešný terminál ${before})`);
    }
  }
}

console.log(rows.join('\n'));
console.log('airports.test: OK (trojuholníky ako v prehliadači večer / vykreslenia s vlajkou a dažďom)');
