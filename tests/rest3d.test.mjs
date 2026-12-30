// Prestávka v 3D (H3): dáta, záber, mesiac a slnko pre tri lietadlá a okná tabletu aj mobilu, spoločné pravidlá
// obrazovky (hlas, ťuk, svitanie, koniec). Bez prehliadača. Spustenie: node tests/rest3d.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const math = await import('../src/three/rest/math.js');
const { basis, inBox, project } = await import('../src/three/boarding/math.js');
const { frameOf } = await import('../src/three/hall/math.js');
const { createRest } = await import('../src/scenes/rest/rules.js');
const settings = await import('../src/systems/settings.js');
const rest = await import('../src/systems/rest.js');

const cfg = json('port/rest'), models = json('port/models'), stand = json('port/layout').stand;
const counter = json('icons').counter, parent = json('parent').rest;
const WINDOWS = [[1280, 800], [1600, 720], [1024, 900], [1180, 820]];
const FOV = json('port/layout').camera.fov;

// 1) Dáta: pokazený súbor neprejde.
math.check(cfg);
const broken = (change, what) => { const c = structuredClone(cfg); change(c); assert.throws(() => math.check(c), what); };
broken((c) => { c.nightFps = 0; }, /nightFps/);
broken((c) => { delete c.camera.safe.top; }, /camera\.safe\.top/);
broken((c) => { delete c.moon.spot; }, /moon\.spot/);
broken((c) => { delete c.budget.hide; }, /budget\.hide/);
assert.ok(cfg.nightFps <= 15, 'v noci najviac 15 snímok za sekundu (batéria)');
assert.ok(cfg.budget.calls <= 22 && cfg.budget.triangles <= 62246, 'rozpočet letiska');

// 2) Záber: lietadlo celé v okne, nad ním obloha s mesiacom a slnkom, kamera nad zemou.
const box = (z) => ({ x0: z.x - z.w / 2, x1: z.x + z.w / 2, y0: z.y - z.h / 2, y1: z.y + z.h / 2 });
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const hold = { x0: counter.x, y0: counter.y, x1: counter.x + counter.w, y1: counter.y + counter.h };
const report = [];
for (const P of models) {
  for (const [w, h] of WINDOWS) {
    const what = `${P.id} ${w}×${h}`;
    const shot = math.restShot(P, stand, cfg, FOV, w, h), f = frameOf(w, h);
    const game = (p) => { const s = project(shot, p, w, h); return { x: (s.x - f.x) / f.k, y: (s.y - f.y) / f.k, sx: s.x, sy: s.y }; };
    const points = math.planePoints(P, stand).map(game);
    for (const s of points) assert.ok(s.sx >= 0 && s.sx <= w && s.sy >= 0 && s.sy <= h, `${what}: lietadlo je celé v okne`);
    const top = Math.min(...points.map((p) => p.y)), bottom = Math.max(...points.map((p) => p.y));
    assert.ok(top >= cfg.camera.safe.top - 5, `${what}: nad lietadlom ostáva obloha (${Math.round(top)})`);
    assert.ok(bottom - top >= 120, `${what}: lietadlo nie je drobné (${Math.round(bottom - top)} px)`);
    assert.ok(basis(shot).pos[1] > 1.5, `${what}: kamera je nad zemou`);
    const zone = math.planeZone(shot, P, stand, w, h);
    const mean = (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length;
    assert.ok(zone.w >= 96 && zone.h >= 96 && inBox(zone, mean('x'), mean('y')), `${what}: plocha na ťuk`);
    assert.ok(!overlap(box(zone), hold), `${what}: ťuk na lietadlo sa nebije s podržaním rodiča`);
    for (const [name, spec, y] of [['mesiac', cfg.moon, cfg.moon.y], ['slnko', cfg.sun, cfg.sun.toY]]) {
      const disc = { x0: spec.x - spec.r, x1: spec.x + spec.r, y0: y - spec.r, y1: y + spec.r };
      assert.ok(!overlap(disc, box(zone)), `${what}: ${name} nie je za lietadlom`);
      const d = math.skyDisc(shot, spec.x, y, spec.r, cfg.skyDepth, w, h), s = game(d.pos);
      assert.ok(Math.abs(s.x - spec.x) < 1 && Math.abs(s.y - y) < 1 && d.radius > 0, `${what}: ${name} je na svojom mieste`);
    }
    report.push(`${what}: výška ${basis(shot).pos[1].toFixed(1)}, lietadlo y ${Math.round(top)}–${Math.round(bottom)}`);
  }
}

// 3) Pravidlá obrazovky: hlas, ťuk, svitanie, koniec.
settings.setRest({ after: 1, minutes: 0.5 });
const begin = (ago) => {
  const start = Date.now() - ago;
  store.set(rest.KEY, JSON.stringify({ version: 1, after: 1, minutes: 0.5, flights: 0, last: start, rest: { start, seen: start, ms: 30000 } }));
};
const played = [], seen = { wake: 0, leave: 0 };
const make = (extra) => createRest({
  cfg: parent, play: (k) => played.push(k), onWake: () => { seen.wake += 1; }, onLeave: () => { seen.leave += 1; }, ...extra,
});

begin(0);
const r = make();
r.start();
assert.deepEqual(played, ['st_rest'], 'hlas pri začiatku');
r.tap(); r.tick();
assert.ok(!r.dawn && seen.leave === 0 && played.length === 1, 'v noci ťuk nepustí a hlas hneď neopakuje');
r.spoke -= parent.voiceRepeatMs;
r.tap();
assert.equal(played.length, 2, 'po voiceRepeatMs ho zopakuje');

const carried = make({ spoke: r.spoke });
carried.start();
assert.equal(played.length, 2, 'po poruche 3D sa hlas neopakuje');

begin(31000);
r.tick(); r.tick();
assert.ok(r.dawn && seen.wake === 1, 'po uplynutí svitne práve raz');
r.tap();
assert.equal(seen.leave, 1, 'ťuk po svitaní pustí domov');
assert.equal(JSON.parse(store.get(rest.KEY)).rest, null, 'prestávka je ukončená');
r.tap(); r.tick(); r.end();
assert.deepEqual([seen.wake, seen.leave], [1, 1], 'kým sa zatvára opona, ďalší ťuk neodíde druhýkrát');

begin(1000);
const early = make();
early.end();
assert.ok(seen.leave === 2 && JSON.parse(store.get(rest.KEY)).rest === null, 'rodič ju skončí aj v noci');
// Po konci sa opona ešte zatvára a sekundový tick beží ďalej: nesmie svitnúť (hodiny by ostali ráno) ani prehovoriť.
const before = played.length;
early.spoke = performance.now() - parent.voiceRepeatMs;   // start() tu nebežal, hlas by inak nebol na rade
early.tick(); early.tap(); early.end();
assert.ok(!early.dawn && seen.wake === 1, 'po konci v noci už nesvitne');
assert.deepEqual([seen.leave, played.length], [2, before], 'po konci už neodíde druhýkrát ani neprehovorí');

console.log(report.join('\n'));
console.log('OK rest3d');
