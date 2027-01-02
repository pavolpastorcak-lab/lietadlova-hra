// 3D vzlet (L2): dáta, dráha lietadla (nie dozadu, nie za koniec, odlepenie pred koncom), záber kamery v štyroch oknách,
// terén a stromy medzi kamerou a lietadlom vo všetkých typoch krajiny, farba oblaku. Bez prehliadača.
// Zhodu pravidiel so starým vzletom stráži tests/takeoff.test.mjs. Spustenie: node tests/takeoff3d.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/three/terrain.js';
import * as M from '../src/three/takeoff/math.js';
import { liftsOff, takeoffSpeed } from '../src/scenes/takeoff/rules.js';

globalThis.location = { search: '' };
const flight3d = await import('../src/systems/flight3d.js');
const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/takeoff'), rules = json('airport').takeoff, layout = json('port/layout'), places = json('port/places');
const models = json('port/models'), R = cfg.run, runway = layout.runway, FOV = layout.camera.fov;
const WINDOWS = [[1280, 800], [1280, 752], [1600, 720], [1024, 900]], DT = 1 / 60;

// Lietadlá z modelov: dĺžka, rozpätie a nos od hlavného podvozku (three/plane.js: nos = dĺžka × (krídlo.at + 0,07)).
const PLANES = models.map((p) => ({ id: p.id, length: p.length, span: p.wing.span, top: p.gear + p.radius + p.fin.height, nose: p.length * (p.wing.at + 0.07) }));
assert.equal(PLANES.length, 4, 'štyri lietadlá');

// 1) Dáta: úplné, pokazené spadnú už pri kontrole (vzlietne sa starým vzletom, let ostane).
flight3d.checkTakeoff(cfg);
for (const [change, what] of [[(c) => delete c.run.x0, /run\.x0/], [(c) => { c.cloud.night = 'čierna'; }, /cloud\.night/], [(c) => { c.camera.end = null; }, /camera\.end/]]) {
  const copy = structuredClone(cfg);
  change(copy);
  assert.throws(() => flight3d.checkTakeoff(copy), what);
}

// 2) Dráha: gas(t) = poloha páky. Vráti všetky snímky (kópie stavu) a rozhodnutie.
function fly(gas, { sec = 8, from } = {}) {
  const run = M.createRun(from === undefined ? cfg : { ...cfg, run: { ...R, x0: from, creepTo: Math.max(from, R.creepTo) } });
  const frames = [];
  let speed = 0, decided = null;
  for (let t = 0; t < sec; t += DT) {
    const g = gas(t);
    speed = takeoffSpeed(speed, g, DT, rules);
    if (run.phase === 'roll' && liftsOff(g, speed, rules)) { run.decide(); decided = { t, x: run.x, v: run.v }; }
    run.step(DT, g >= rules.fullAt, speed);
    frames.push({ t, x: run.x, v: run.v, y: run.y, pitch: run.pitch, gear: run.gear, phase: run.phase, runSec: run.runSec, T: run.t });
    if (run.phase === 'climb' && run.t >= cfg.climb.sec) break;
  }
  return { frames, decided };
}
const lifted = (f) => f.frames.find((s) => s.phase === 'climb');
const full = fly(() => 1), late = fly(() => 1, { from: R.xLimit });
for (const flight of [full, late]) {
  assert.ok(flight.decided && lifted(flight), 'pri plnom plyne sa vzlietne');
  flight.frames.forEach((s, i) => {
    assert.ok(s.v >= 0 && (!i || s.x >= flight.frames[i - 1].x - 1e-9), 'nikdy nie dozadu');
    assert.ok(i === 0 || s.phase !== 'roll' || s.x <= R.xLimit + 1e-6, 'pred rozhodnutím najviac po brzdu');
  });
  for (const p of PLANES) assert.ok(lifted(flight).x + p.nose < runway.x1 - 10, `${p.id} sa odlepí pred koncom dráhy (nos ${(lifted(flight).x + p.nose).toFixed(0)})`);
  assert.equal(flight.frames.at(-1).gear, 0, 'podvozok zatiahnutý');
  assert.ok(flight.frames.at(-1).y > 40, 'na konci je vysoko');
}
assert.ok(R.x0 - Math.max(...PLANES.map((p) => p.length - p.nose)) >= runway.x0, 'na štarte je celé lietadlo na dráhe');
// Polovičná páka: chveje sa a popolezie len po začiatku dráhy. 20 prerušených rozbehov: nikdy nie za brzdu.
const half = fly(() => 0.6, { sec: 30 });
assert.ok(!half.decided && half.frames.at(-1).x <= R.creepTo && half.frames.at(-1).x > R.x0 + 2, `polovica: x ${half.frames.at(-1).x.toFixed(1)}`);
const nudge = fly((t) => (t % 2.5 < 1.5 ? 1 : 0), { sec: 60 });
assert.ok(!nudge.decided && Math.max(...nudge.frames.map((s) => s.x)) <= R.xLimit + 1e-6, 'prerušované rozbehy neprejdú brzdu');
// Stiahnutie späť: plynulo spomalí (žiadny skok rýchlosti) a stojí.
const pulled = fly((t) => (t < 1.5 ? 1 : 0), { sec: 12 });
pulled.frames.forEach((s, i) => assert.ok(!i || Math.abs(s.v - pulled.frames[i - 1].v) < 3, 'bez skoku rýchlosti'));
assert.ok(pulled.frames.at(-1).v < 0.3, 'zastaví');

// 3) Kamera: lietadlo celé na obraze a mimo páky, nad terénom, medzi ním a kamerou nie je kopec ani strom.
const shapes = Object.entries(places.types).map(([n, t]) => [n, t.shape])
  .concat(Object.entries(places.cities).filter(([, c]) => c.shape).map(([n, c]) => [n, { ...places.types[c.type || places.default]?.shape, ...c.shape }]));
const TREE = 15;   // najvyšší strom: cyprus 6,8 × mierka 2,16 (three/flora.js)
const points = (s, p) => {
  const c = Math.cos(s.pitch), n = Math.sin(s.pitch), tail = p.nose - p.length, fin = p.top;
  return [[p.nose, 1.5, 0], [tail, 2, 0], [tail, fin, 0], [0, 0, -p.span / 2], [0, 0, p.span / 2], [p.nose * 0.5, 0, 0]]
    .map(([x, y, z]) => [s.x + x * c - y * n, 0.12 + s.y + x * n + y * c, runway.z + z]);
};
const samples = [full, late].flatMap((f) => f.frames.filter((_, i) => i % 6 === 0));
const worst = { margin: Infinity, sight: Infinity, ground: Infinity };
for (const p of PLANES) for (const [w, h] of WINDOWS) for (const s of samples) {
  const pose = M.camPose(cfg, M.camShot(cfg, { ...s, t: s.T }), { x: s.x, y: 0.12 + s.y, z: runway.z }, p.length, FOV, w, h);
  assert.ok(pose.pos[2] > runway.z + 15, 'kamera je vždy na strane +z, budovy (z < 22) nikdy pred ňou');
  for (const q of points(s, p)) {
    const [sx, sy] = M.toWindow(pose, q), [gx] = M.toGame(pose, [sx, sy]);
    const margin = Math.min(sx, w - sx, sy, h - sy, (cfg.lever.x - cfg.lever.hit / 2 - gx) * pose.k);
    worst.margin = Math.min(worst.margin, margin);
  }
  if (s !== samples[0] && s.t * 60 % 12 > 0.5) continue;   // terén stačí redšie
  const aim = [s.x, 0.12 + s.y + 1.5, runway.z];
  for (const [, shape] of shapes) {
    T.setTerrain(layout, shape);
    worst.ground = Math.min(worst.ground, pose.pos[1] - T.heightAt(pose.pos[0], pose.pos[2]));
    for (let a = 0.05; a <= 1.0001; a += 0.05) {
      const q = aim.map((v, i) => v + (pose.pos[i] - v) * a);
      if (q[2] < runway.z + 27) continue;   // pri dráhe stromy nerastú (flora.js)
      worst.sight = Math.min(worst.sight, q[1] - T.heightAt(q[0], q[2]) - TREE);
    }
  }
}
assert.ok(worst.margin >= 40, `lietadlo celé na obraze a mimo páky (rezerva ${worst.margin.toFixed(0)} px)`);
assert.ok(worst.ground >= 14, `kamera nad terénom (${worst.ground.toFixed(1)})`);
assert.ok(worst.sight >= 0.5, `výhľad nad stromami (${worst.sight.toFixed(1)})`);

// Na odlepení sa záber neskočí (dorozbeh kratší aj dlhší než prechod kamery).
for (const f of [full, late]) {
  const i = f.frames.findIndex((s) => s.phase === 'climb'), a = f.frames[i - 1], b = f.frames[i];
  const sa = M.camShot(cfg, { ...a, t: a.T }), sb = M.camShot(cfg, { ...b, t: b.T });
  for (const k of Object.keys(sa)) assert.ok(Math.abs(sa[k] - sb[k]) < (k === 'yaw' || k === 'pitch' ? 0.03 : 6), `záber pri odlepení neskočí (${k})`);
}

// 4) Oblak: cez deň svetlý, večer teplý, v noci tmavý (žiadny biely záblesk).
const light = (c) => [1, 3, 5].reduce((n, i) => n + parseInt(c.slice(i, i + 2), 16), 0) / 3;
for (const weather of ['clear', 'rain', 'snow']) {
  assert.ok(light(M.cloudColor(cfg.cloud, weather, 0)) > 170, `deň ${weather}`);
  assert.ok(light(M.cloudColor(cfg.cloud, weather, 1)) < 140, `noc bez bieleho záblesku ${weather}`);
}

console.log(`takeoff3d.test.mjs OK (rezerva na obraze ${worst.margin.toFixed(0)} px, výhľad ${worst.sight.toFixed(1)}, kamera nad terénom ${worst.ground.toFixed(1)})`);
