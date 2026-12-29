// 3D hangár (H1): dáta, záber pre tri lietadlá pri každom natočení, karty a panely mimo lietadla, otáčanie.
// Bez prehliadača. Spustenie: node tests/hangar.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as math from '../src/three/hangar/math.js';
import { project } from '../src/three/hall/math.js';
import { makePlaneParts } from '../src/three/plane.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/hangar'), models = json('port/models'), pal = json('port/palette'), icons = json('icons');
const WINDOWS = [[1280, 800], [1600, 720], [1024, 900]];

math.check(cfg);
const broken = (change, what) => { const c = structuredClone(cfg); change(c); assert.throws(() => math.check(c), what); };
broken((c) => { delete c.camera.fov; }, /camera\.fov/);
broken((c) => { c.light.dir = [1, 2]; }, /light\.dir/);
broken((c) => { delete c.room.colors.floor; }, /room\.colors\.floor/);
broken((c) => { delete c.layout.panels.range; }, /layout\.panels\.range/);
broken((c) => { c.props.list = null; }, /props/);
assert.ok(icons.icons.hangarGo && icons.icons.airport, 'ikony odchodu a domova');
assert.ok(json('sprites').fx.confetti, 'konfety');

// Vrcholy lietadla tak, ako ich skladá view.js (os otáčania v strede dĺžky), a obrys pre kameru.
const planes = models.map((P) => {
  const k = makePlaneParts(P, pal), mid = (k.noseZ + k.tailZ) / 2;
  const parts = [{ geo: k.geo }, { geo: k.gear }, ...k.props.map((p) => ({ geo: p.geo, pos: p.pos }))]
    .map(({ geo, pos }) => ({ array: geo.attributes.position.array, off: pos ? [pos.x, pos.y, pos.z] : [0, 0, 0] }));
  const verts = parts.flatMap(({ array, off }) => Array.from({ length: array.length / 3 }, (_, i) => [array[i * 3] + off[0], array[i * 3 + 1] + off[1], array[i * 3 + 2] + off[2] - mid]));
  return { id: P.id, verts, points: math.ringPoints(math.hull(parts, mid)) };
});

const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const report = [];

for (const [w, h] of WINDOWS) {
  const area = math.stageArea(cfg.layout, w, h);
  const boxes = math.hudBoxes(cfg.layout, icons.counter, w, h);
  const cams = math.shots(planes.map((p) => p.points), cfg.camera, w, h, area);
  const names = Object.keys(boxes);
  for (const a of names) {
    const b = boxes[a];
    assert.ok(b.x0 >= -0.5 && b.x1 <= w + 0.5 && b.y0 >= -0.5 && b.y1 <= h + 0.5, `${w}x${h}: ${a} je v okne`);
    // Tlačidlo kúpy stojí tam, kde panely: nikdy nie sú vidno naraz.
    for (const c of names) {
      if (a >= c || [a, c].includes('buy')) continue;
      assert.ok(!overlap(b, boxes[c]), `${w}x${h}: ${a} a ${c} sa neprekrývajú`);
    }
  }
  const size = planes.map((p, i) => {
    const seen = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    let typical = 0, turns = 0;
    for (let yaw = 0; yaw < Math.PI * 2; yaw += 0.05) {
      const s = Math.sin(yaw), c = Math.cos(yaw), now = { x0: Infinity, x1: -Infinity };
      for (const [x, y, z] of p.verts) {
        const q = project(cams[i], [c * x + s * z, y, c * z - s * x], w, h);
        now.x0 = Math.min(now.x0, q.x); now.x1 = Math.max(now.x1, q.x);
        seen.x0 = Math.min(seen.x0, q.x); seen.x1 = Math.max(seen.x1, q.x);
        seen.y0 = Math.min(seen.y0, q.y); seen.y1 = Math.max(seen.y1, q.y);
      }
      typical += now.x1 - now.x0;
      turns++;
    }
    assert.ok(seen.x0 >= area.x0 - 1 && seen.x1 <= area.x1 + 1 && seen.y0 >= area.y0 - 1 && seen.y1 <= area.y1 + 1,
      `${w}x${h} ${p.id}: celé lietadlo vo voľnej ploche pri každom natočení ${JSON.stringify(seen)} / ${JSON.stringify(area)}`);
    for (const name of names) {
      if (name !== 'buy') assert.ok(!overlap(seen, boxes[name]), `${w}x${h} ${p.id}: ${name} nezakrýva lietadlo`);
    }
    assert.ok(!overlap(seen, boxes.buy), `${w}x${h} ${p.id}: tlačidlo kúpy nezakrýva lietadlo`);
    report.push(`${w}x${h} ${p.id}: šírka ${Math.round(typical / turns)} px (najviac ${Math.round(seen.x1 - seen.x0)}), výška ${Math.round(seen.y1 - seen.y0)}`);
    return { mean: typical / turns, max: seen.x1 - seen.x0 };
  });
  const by = Object.fromEntries(planes.map((p, i) => [p.id, size[i]]));
  assert.ok(by.vrabcek.mean < by.albatros.mean * 0.92, `${w}x${h}: Vrabček je vidno menší než Albatros`);
  assert.ok(by.vrabcek.mean > by.albatros.mean * 0.4, `${w}x${h}: Vrabček nie je drobný`);
  assert.ok(by.albatros.max > (area.x1 - area.x0) * 0.6 || by.albatros.max > w * 0.6, `${w}x${h}: Albatros využíva plochu`);
}

// Otáčanie: samo sa točí, ťah otočí, po pustení dobehne a po chvíli sa zase točí.
const T = cfg.turn, s = math.newSpin(T);
for (let i = 0; i < 60; i++) math.stepSpin(s, 1 / 60, T);
assert.ok(Math.abs(s.yaw - (T.start + T.auto)) < 0.02, 'točí sa samo');
s.held = true;
const before = s.yaw;
math.dragSpin(s, 200, 0.05, T);
assert.ok(Math.abs(s.yaw - before - 200 * T.perPx) < 1e-9 && s.vel <= T.maxVel, 'ťah otočí lietadlo');
s.held = false;
const let0 = s.yaw;
for (let i = 0; i < 60; i++) math.stepSpin(s, 1 / 60, T);
assert.ok(s.yaw > let0 + 0.2 && s.vel < T.maxVel / 3, 'po pustení dobehne a spomalí');
for (let i = 0; i < 600; i++) math.stepSpin(s, 1 / 60, T);
assert.ok(Math.abs(s.vel - T.auto) < 0.02, 'po chvíli sa zase točí samo');

console.log(report.join('\n'));
console.log('hangar.test OK');
