// Druhá runway na pohľad (K3): miesto a rozmery z dát, terén a stromy pod ňou, ostatná krajina bez zmeny, zjednodušený
// model s nočnými svetlami, dráha letu, kedy cudzie lietadlo letí a kedy nie. Bez prehliadača: node tests/strip.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.location = { search: '' };
const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
const load = (m) => import(`../src/${m}.js`);
const [data, places, THREE, { buildScenery }, { heightAt }, F, { Rig }, { createForeign }] = await Promise.all(['systems/data', 'systems/places',
  'three/three', 'three/scenery', 'three/terrain', 'three/foreign', 'three/camera', 'scenes/port/foreign'].map(load));
data.collect({ cache: { json: { get: (key) => json(key) } } });
const layout = json('port/layout'), pal = json('port/palette'), game = json('port/game'), builds = json('port/builds');
const S = layout.strip, C = game.foreign, R = layout.runway, hw = S.width / 2;

// 1) Miesto: ďalej, užšia a kratšia než hlavná; nič postavené do nej nezasahuje.
assert.ok(S.width < R.width && S.x1 - S.x0 < R.x1 - R.x0 && S.z < layout.town.z0 - 10, 'druhá dráha je užšia, kratšia a za mestom');
const clear = (a, what) => assert.ok(a.z0 > S.z + hw + 10 || a.z1 < S.z - hw - 10 || a.x0 > S.x1 + 2 || a.x1 < S.x0 - 2, `${what} je pri druhej dráhe`);
for (const r of [...layout.roads, ...layout.lots, layout.apron, layout.town]) clear(r, 'cesta, plocha alebo mesto');
for (const p of builds.spots) {
  const [w, d] = p.size ? builds.sizes[p.size] : [p.w, p.d];
  clear({ x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z - d / 2, z1: p.z + d / 2 }, `miesto ${p.id}`);
}

// 2) Krajina s dráhou a bez nej.
const bts = data.destination('bts');
const make = (strip) => {
  const place = places.spec(json('port/places'), pal, bts, 'sun');
  const w = { layout, pal, scene: new THREE.Scene(), place: { ...place, flag: null, shape: { ...place.shape, strip } } };
  for (const _ of buildScenery(w));
  return w;
};
const points = (mesh) => {
  const p = mesh.geometry.attributes.position;
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
};
const flats = (mesh) => {   // trojuholníky podľa pôdorysu (výška stromov pri dráhe klesne s terénom)
  const list = points(mesh), out = [];
  for (let i = 0; i < list.length; i += 3) out.push(list.slice(i, i + 3).map(([x, , z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(';'));
  return out;
};
const before = make(undefined);
const old = { things: flats(before.meshes.things), extra: flats(before.meshes.extra), clouds: points(before.clouds), terminal: points(before.buildings.terminal) };
let hills = 0;
for (let x = S.x0; x <= S.x1; x += 4) hills = Math.max(hills, heightAt(x, S.z));
assert.ok(hills > 3, 'bez dráhy sú tam kopce (test meria to správne miesto)');
const after = make(S);
for (let x = S.x0 - 6; x <= S.x1 + 6; x += 2) for (let z = S.z - hw - 2; z <= S.z + hw + 2; z += 2) assert.equal(heightAt(x, z), 0, `terén pod dráhou ${x},${z}`);
assert.ok(!points(after.meshes.ground).some(([x, y, z]) => x > S.x0 - 3 && x < S.x1 + 3 && Math.abs(z - S.z) < hw && y > 0.14), 'zem neprerastá dráhu');
for (const n of ['things', 'extra']) {
  assert.ok(!points(after.meshes[n]).some(([x, y, z]) => x > S.x0 - 3 && x < S.x1 + 3 && Math.abs(z - S.z) < hw + 2 && y > 0.4), `nad dráhou nič nestojí (${n})`);
  const had = new Set(old[n]);
  assert.ok(flats(after.meshes[n]).every((t) => had.has(t)), `ostatné veci ostali na mieste (${n})`);
}
assert.deepEqual(points(after.clouds), old.clouds, 'oblaky bez zmeny');
assert.deepEqual(points(after.buildings.terminal), old.terminal);

// 3) Zjednodušený model: jedna sieť, v noci svietia okná (teplo) aj polohové svetlá (vlastnou farbou).
const model = json('port/models').find((m) => m.id === C.plane);
const mesh = F.build(model, pal, C.livery);
assert.ok(mesh.userData.triangles <= 1000, `zjednodušený model ${mesh.userData.triangles} trojuholníkov (strop 1000)`);
const glow = mesh.geometry.attributes.glow.array;
assert.ok(glow.includes(Math.fround(0.95)) && glow.includes(2), 'svietiace okná a svetlá');
const sons = json('planes').map((p) => p.model.livery.body);
assert.ok(!sons.includes(C.livery.body), 'cudzí náter');

// 4) Dráha letu: zo stojiska na východ, plynulo hore, nad terénom, ďaleko od hlavnej dráhy.
assert.ok(C.waitMs >= 6000 && C.waitMs <= 8000, 'vzlietne po 6 až 8 s pokoja');
assert.ok(C.x > S.x0 + 5 && C.liftX < S.x1 - 20, 'rozjazd ostane na dráhe');
let last = F.flight(C, 0);
assert.deepEqual([last.x, last.y, last.done], [C.x, 0, false]);
for (let t = 0.1; t <= C.rollSec + C.climbSec + 0.1; t += 0.1) {
  const p = F.flight(C, t);
  assert.ok(p.x >= last.x - 1e-9 && p.y >= last.y - 1e-9 && p.scale > 0, `letí dopredu a hore (t ${t.toFixed(1)})`);
  assert.ok(p.x - last.x < 6, 'bez skoku');
  if (p.y > 0.1) assert.ok(p.y > heightAt(p.x, S.z) + 3 || p.x < S.x1, `nad terénom (x ${p.x.toFixed(0)})`);
  last = p;
}
assert.ok(last.done && Math.abs(last.x - C.endX) < 0.5 && Math.abs(last.y - C.height) < 0.5);

// 5) Kedy letí.
const camera = (W, H, turn = 0) => {
  const rig = new Rig({ ...layout, camera: { ...layout.camera, home: { ...layout.camera.home, ...game.home } } }, (x, z) => heightAt(x, z) + 4);
  rig.reset(); rig.resize(W / H); rig.goal.yaw += turn; rig.now.yaw += turn; rig.place(0); rig.cam.updateMatrixWorld();
  return rig.cam;
};
for (const [W, H] of [[1280, 800], [1600, 720], [1024, 900]]) assert.ok(F.inView(camera(W, H), new THREE.Vector3(C.x, 0, S.z)), `stojisko z domova vidno (${W}x${H})`);
const stage = ({ fits = true, cam = camera(1280, 800), strip = S } = {}) => {
  const scene = { busy: false, zooming: false, construction: null };
  const world = { place: { shape: { strip } }, pal, scene: new THREE.Scene(), locked: false, rig: { cam },
    buildings: { terminal: { geometry: { id: 1 } } }, meshes: { things: { geometry: { id: 2 } } }, extraTrees: { visible: true }, clouds: { visible: true } };
  const asked = [];
  const room = (n) => { asked.push(n); return typeof fits === 'function' ? fits() : fits; };
  const it = createForeign({ scene, world, kit: { foreign: F }, room });
  const run = (ms) => { for (let t = 0; t < ms; t += 50) it.update(50); };
  return { scene, world, it, run, asked };
};
assert.equal(stage({ strip: null }).it, null, 'mimo domova bez lietadla');
let s = stage();
s.it.update(0);
assert.ok(s.it.state().visible && !s.it.state().flying && s.world.scene.children.length === 1, 'stojí od prvej snímky');
s.run(C.waitMs - 100);
assert.ok(!s.it.state().flying);
s.run(200);
assert.ok(s.it.state().flying, 'po pokoji vzlietne');
s.run((C.rollSec + C.climbSec) * 1000 + 100);
assert.ok(s.it.state().gone && !s.it.state().visible);
s.run(C.waitMs * 2);
assert.ok(!s.it.state().flying && !s.it.state().visible, 'raz za návštevu');
assert.equal(s.asked.length, 1, 'rozpočet sa počíta len po zmene');
s.it.remove();
assert.equal(s.world.scene.children.length, 0);

for (const block of [(q) => { q.scene.busy = true; }, (q) => { q.world.locked = true; }, (q) => { q.scene.zooming = true; }]) {
  s = stage();
  block(s);
  s.run(C.waitMs * 2);
  assert.ok(s.it.state().visible && !s.it.state().flying, 'mimo pokoja stojí a nevzlietne');
}
s = stage({ cam: camera(1280, 800, Math.PI) });
s.run(C.waitMs * 2);
assert.ok(!s.it.state().flying && s.it.state().waited === 0, 'mimo záberu čaká');

s = stage();
s.run(C.waitMs - 500);
s.scene.construction = { active: true };
s.run(C.waitMs);
assert.ok(!s.it.state().visible && !s.it.state().flying, 'pri stavaní ho nevidno');
s.scene.construction.active = false;
s.run(1000);
assert.ok(s.it.state().visible && !s.it.state().flying, 'po fajke sa vráti a čaká odznova');
s.run(C.waitMs);
assert.ok(s.it.state().flying);
s.scene.construction.active = true;
s.run(100);
s.scene.construction.active = false;
s.run(100);
assert.ok(s.it.state().gone && !s.it.state().visible, 'prerušený vzlet sa nevráti');

let ok = false;
s = stage({ fits: () => ok });
s.run(C.waitMs * 2);
assert.ok(!s.it.state().visible && !s.it.state().flying, 'nezmestí sa: neukáže sa');
ok = true;
s.world.buildings.terminal.geometry = { id: 9 };
s.run(100);
assert.ok(s.it.state().visible, 'po zmene letiska sa prepočíta');
s.it.go();
s.run(100);
assert.ok(s.it.state().flying && s.it.state().x > C.x, 'robot ho vie pustiť hneď');

// 6) Vykreslenia: poistka ráta to, čo sa naozaj kreslí; kruhy svetla pod lampami cez deň nie.
const { draws, census } = await load('three/build/budget');
const { uniforms } = await load('three/material');
const some = new THREE.Scene();
const box = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
const hidden = box(); hidden.visible = false;
const unseen = box(); unseen.material.visible = false;
some.add(box(), hidden, unseen, new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 0));
assert.equal(draws(some), 1);
assert.equal(builds.budget.calls, 22);
uniforms.night.value = 0;
const byDay = draws(after.scene), tris = census(after.scene);
assert.equal(after.pools.material.visible, false);
uniforms.night.value = 1;
assert.ok(after.pools.material.visible && draws(after.scene) === byDay + 1 && census(after.scene) === tris, 'v noci sa kreslia');
uniforms.night.value = 0;

console.log(`strip: OK (zjednodušený model ${mesh.userData.triangles} trojuholníkov)`);
