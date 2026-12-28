// 3D let (L1): herné px ↔ svet, okraje obrazovky, veľkosť prekážok, mraky pozadia, prechod kamery a krajina. Bez prehliadača.
// Pravidlá letu a ich zhodu so starým letom stráži tests/flight.test.mjs. Spustenie: node tests/flight3d.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../src/three/three.js';
import * as M from '../src/three/flight/math.js';
import { birdShape, cloudShape, starShape } from '../src/three/flight/shapes.js';
import { Actors } from '../src/three/flight/actors.js';
import { Ground, Things, rowsOf } from '../src/three/flight/ring.js';
import { createLand } from '../src/three/flight/land.js';
import { GONE_X, SPAWN_X, createRules, hitsOf } from '../src/scenes/flight/rules.js';

globalThis.location = { search: '' };
const flight3d = await import('../src/systems/flight3d.js');
const places = await import('../src/systems/places.js');
const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/flight'), destinations = json('destinations'), A = cfg.actors, base = cfg.camera.dist;
const WINDOWS = [[1280, 800], [1280, 752], [1600, 720], [1024, 900]], STORM = 1.3;

// 1) Dáta: úplné, pokazené spadnú už pri kontrole (hra potom ostane pri starom lete).
flight3d.check(cfg);
for (const [change, what] of [[(c) => delete c.camera.dist, /camera\.dist/], [(c) => { c.actors.cloud.top = 'biela'; }, /cloud\.top/], [(c) => { c.land.mix = [1]; }, /land\.mix/], [(c) => { c.sky = null; }, /flight\.sky/]]) {
  const copy = structuredClone(cfg);
  change(copy);
  assert.throws(() => flight3d.check(copy), what);
}

// 2) Skutočná kamera (ako three/flight/view.js) premietne herné px presne tam, kde by ich nakreslil 2D let.
let worst = 0;
for (const [w, h] of WINDOWS) for (const height of [cfg.camera.height, 13]) {
  const win = M.windowOf(w, h), s = M.sideShot({ dist: base, height }), b = M.basis(s);
  const cam = new THREE.PerspectiveCamera(M.fovOf(win, base), w / h, cfg.camera.near, cfg.camera.far);
  cam.position.set(...b.pos);
  cam.lookAt(s.x, s.y, s.z);
  cam.setViewOffset(w, h, 0, (-s.shift / M.U) * win.k, w, h);
  cam.updateMatrixWorld();
  for (const x of [-100, 160, 400, 640, 1080, 1300]) for (const y of [0, 110, 400, 735, 800]) {
    const p = M.toWorld(x, y), v = new THREE.Vector3(p.x, p.y, 0).project(cam);
    worst = Math.max(worst, Math.hypot((v.x + 1) * w / 2 - (w / 2 + (x - 640) * win.k), (1 - v.y) * h / 2 - (h / 2 + (y - 400) * win.k)));
    const back = M.toPx(p.x, p.y), q = M.project(s, base, [p.x, p.y, 0]), far = M.unproject(s, base, x, y, -200), r = M.project(s, base, [far.x, far.y, -200]);
    for (const o of [back, q, r]) assert(Math.hypot(o.x - x, o.y - y) < 0.01, `px → svet → px ${x}, ${y}`);
  }
}
assert(worst < 0.5, `kamera: odchýlka ${worst} px`);

// 3) Skutočný obrys tvarov v px (s perspektívou, mávaním a pohupovaním).
function extent(geo, pose) {
  const P = geo.attributes.position, F = geo.attributes.flap, at = new THREE.Vector3(), o = { l: 0, r: 0, t: 0, b: 0 };
  for (const { yaw, wing } of pose) {
    const turn = new THREE.Matrix4().makeRotationY(yaw);
    for (let i = 0; i < P.count; i++) {
      at.fromBufferAttribute(P, i);
      if (F.getX(i) > 0) { const r = Math.abs(at.z), a = Math.sin(wing - r * 0.16) * 0.72 + 0.16; at.y += r * Math.sin(a); at.z *= Math.cos(a); }
      at.applyMatrix4(turn);
      const k = base / (base - at.z) / M.U;
      o.l = Math.max(o.l, -at.x * k); o.r = Math.max(o.r, at.x * k); o.t = Math.max(o.t, at.y * k); o.b = Math.max(o.b, -at.y * k);
    }
  }
  return o;
}
const still = [{ yaw: 0, wing: 0 }], hits = hitsOf({ cloudScale: STORM });
const cloud = extent(cloudShape(A.cloud), still);
const bird = extent(birdShape(A.bird), Array.from({ length: 12 }, (_, i) => ({ yaw: A.bird.yaw, wing: i * Math.PI / 6 })));
const star = extent(starShape(A.star), [-1, -0.5, 0, 0.5, 1].map((k) => ({ yaw: k * A.star.sway, wing: 0 })));
// Prekážka je nakreslená aspoň o 8 px väčšia než jej dotyková plocha, náraz preto nikdy nepríde „do prázdna".
const grown = (e, k) => Object.fromEntries(Object.entries(e).map(([n, v]) => [n, v * k]));
for (const [name, e] of [['cloud', cloud], ['stormCloud', grown(cloud, STORM)], ['bird', bird]]) {
  const H = hits[name];
  assert(Math.min(e.l, e.r) >= H.w / 2 + 8 && Math.min(e.t, e.b) >= H.h / 2 + 8, `${name}: obraz ${JSON.stringify(e)} a dotyková plocha ${H.w}×${H.h}`);
}
for (const [e, s] of [[cloud, A.cloud], [bird, A.bird], [star, A.star]]) assert(Math.max(e.l, e.r) <= s.w / 2 + 4, `šírka v dátach ${s.w}, obraz ${JSON.stringify(e)}`);

// 4) Celé lety so skutočnými pravidlami: vznik a zánik mimo okna, pri lietadle presne podľa pravidiel, miesta stačia.
const rng = (a) => () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const routes = await import('../src/systems/routes.js');
const data = await import('../src/systems/data.js');
data.collect({ cache: { json: { get: (k) => json(k) } } });
const FX = json('sprites').fx || {}, u = { time: { value: 0 }, tint: { value: new THREE.Color() }, flap: { value: 9 } };
let seen = 0, most = 0, fastest = 0;
for (const [n, to] of ['lon', 'dub', 'dxb', 'sto'].entries()) for (const [w, h] of WINDOWS) {
  const win = M.windowOf(w, h), rules = createRules({ flight: routes.flight('bts', to), cfg: data.flightCfg(), storm: { cloudScale: STORM }, wind: FX.wind, passengers: 4, rand: rng(31 + n) });
  const actors = new Actors(new THREE.Scene(), cfg, u, SPAWN_X), was = new Map();
  actors.setWindow(win);
  actors.reset(STORM);
  for (let t = 0; !rules.ended && t < 12000; t++) {
    if (t % 90 === 0) { rules.dragStart({ x: 500, y: 400 }); rules.drag({ x: 300 + (t * 7) % 700, y: 120 + (t * 13) % 600 }); }
    const ms = n % 2 ? 1000 / 60 : 1000 / 30;
    for (const e of rules.step(ms)) {
      if (e.type === 'spawn') { actors.spawn(e.item); const s = actors.find(e.item); s.x = e.item.x; assert(M.outside(actors.imageX(s), win, s.size), `${to} ${w}×${h}: ${e.item.kind} vznikol na obrazovke`); seen++; }
      if (e.type === 'gone') actors.gone(e.item);
      if (e.type === 'star') actors.collect(e.item);
    }
    const before = [...actors.live];
    actors.update(ms / 1000, rules.speed, t / 60);
    most = Math.max(most, actors.live.length);
    for (const s of before) if (!actors.live.includes(s) && !s.pop) assert(M.outside(actors.imageX(s), win, s.size), `${s.item.kind} zmizol na obrazovke`);
    for (const s of actors.live) {
      const x = actors.imageX(s), old = was.get(s);
      if (!s.left && s.x <= 1080) assert.equal(x, s.x, 'pri lietadle je obraz presne na mieste z pravidiel');
      if (old !== undefined) { assert(x <= old + 1e-9, 'obraz sa nevracia'); fastest = Math.max(fastest, (old - x) / (rules.speed * ms / 1000)); }
      was.set(s, x);
    }
  }
  assert(rules.ended, `${to}: let sa skončil`);
}
assert(seen > 200 && GONE_X < 0, `vecí ${seen}`);
const slots = Object.values(A.slots).reduce((a, b) => a + b, 0);
assert(most <= slots, `naraz ${most}, miest ${slots}`);

// 5) Mraky pozadia sú nad pásom, v ktorom lieta lietadlo.
const { minY } = data.flightCfg();
for (const c of M.skyClouds(cfg.sky.clouds, rng(5))) assert(c.y + c.h / 2 <= Math.max(100, minY), `mrak pozadia siaha po y ${c.y + c.h / 2}`);

// 6) Krajina na najdlhšom lete: bez NaN a medzier, okraje až za oknom alebo v hmle, nič pred lietadlom, veci sa neopakujú.
const spec = (id) => places.spec(json('port/places'), json('port/palette'), destinations.find((d) => d.id === id), 'sun');
const longest = 3900, { rows } = rowsOf(cfg.land), mat = new THREE.MeshBasicMaterial();
let top = -Infinity;
for (const [from, to] of [['bts', 'zur'], ['bts', 'ath'], ['bts', 'dxb'], ['sto', 'bts']]) for (const side of [-1, 1]) {
  const land = createLand({ from: spec(from), to: spec(to), travel: longest, seed: 4711, cfg: cfg.land, side });
  const ground = new Ground(mat, cfg.land), things = new Things(mat, cfg.land);
  ground.reset(land); things.reset(land);
  const looks = new Set();
  let blocks = 0;
  for (let travel = 0; travel <= longest; travel += 193) {
    ground.advance(travel); things.advance(travel);
    for (const ring of [ground, things]) {
      const p = ring.pos;
      let l = Infinity, r = -Infinity;
      for (let i = 0; i < p.length; i += 3) {
        if (!Number.isFinite(p[i] + p[i + 1] + p[i + 2] + ring.col[i])) assert.fail(`${from}-${to}: zlé číslo`);
        if (ring === things && p[i + 1] < cfg.land.ground - 30) continue;   // prázdne miesta bloku
        l = Math.min(l, p[i]); r = Math.max(r, p[i]);
        if (side < 0 ? p[i + 2] > 1e-6 : p[i + 2] < -1e-6) assert.fail('krajina je len na svojej strane');
        if (Math.abs(p[i + 2]) < 45) top = Math.max(top, p[i + 1]);
      }
      if (ring === ground) assert(l - travel <= cfg.land.back + 12 && r - travel >= cfg.land.ahead - 12, `${from}-${to}: zem končí na ${l - travel} a ${r - travel}`);
    }
    // spojitosť: každý pás začína tam, kde sa predošlý končí
    const n = ground.tris * 3;
    const line = (i, near) => { const at = (((i % ground.count) + ground.count) % ground.count) * n, set = new Set(); for (let v = at; v < at + n; v++) set.add(`${ground.pos[v * 3].toFixed(3)},${ground.pos[v * 3 + 2].toFixed(3)}`); return near ? set : [...set]; };
    for (let i = ground.first; i < ground.first + ground.count - 1; i += 9) assert(((next) => line(i).filter((k) => next.has(k)).length)(line(i + 1, true)) >= rows.length, `${from}-${to}: medzera za pásom ${i}`);
    looks.add(Array.from({ length: 20 }, (_, i) => land.height(travel + i * 9, 150).toFixed(2)).join()); blocks++;
  }
  assert.equal(looks.size, blocks, `${from}-${to}: krajina sa opakuje`);
}
for (const [w, h] of WINDOWS) for (const d of rows) {   // čo je v okne, je buď postavené, alebo v hmle
  const half = M.windowOf(w, h).halfW * M.U * (1 + d / base);
  for (const end of [cfg.land.ahead - 12, -cfg.land.back - 12]) assert(half <= end || Math.hypot(d + base, end) >= cfg.sky.fog[1] * 0.96, `okno ${w}×${h}: v hĺbke ${d} vidno koniec zeme na ${end}`);
}

// 7) Prechod zboku dozadu (pre L2 a L3): lietadlo je stále v zábere, kamera nad zemou, zem ho nezakryje.
for (const [w, h] of WINDOWS) for (const y of [minY, 400]) {
  const win = M.windowOf(w, h), plane = { x: 300, y }, p = M.toWorld(plane.x, plane.y), side = M.sideShot(cfg.camera), rear = M.rearShot(cfg.camera, plane);
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const s = M.mixShot(side, rear, t), b = M.basis(s), q = M.project(s, base, [p.x, p.y, 0]);
    assert(q.depth > 30 && Math.abs(q.x - 640) < win.halfW - 100 && Math.abs(q.y - 400) < win.halfH - 40, `prechod ${t.toFixed(2)}: lietadlo na ${q.x.toFixed()}, ${q.y.toFixed()}`);
    assert(b.pos[1] > top + 15 && p.y - 5 > top, `prechod ${t.toFixed(2)}: kamera vo výške ${b.pos[1]}, zem ${top}`);
  }
}

console.log(`OK: 3D let: kamera do ${worst.toFixed(3)} px, ${seen} vecí vzniklo a zmizlo mimo okna, najviac ${most} naraz, na okraji najviac ${fastest.toFixed(2)}× rýchlejšie, krajina ${longest} jednotiek bez medzier.`);
