// Generátor hádaniek uvoľňovania v 3D (C1): 2 000 hádaniek na stupeň, opakovateľnosť, počítanie po kúskoch,
// seed, staré levely bez zmeny. Spustenie: node tests/jam.test.mjs  (rýchlejšie: N=200 node tests/jam.test.mjs)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as jam from '../src/scenes/apron/jam.js';
import * as board from '../src/scenes/apron/board.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/apron');
const N = Number(process.env.N) || 2000;

jam.check(cfg);
const broken = (change, what) => { const c = structuredClone(cfg); change(c); assert.throws(() => jam.check(c), what); };
broken((c) => { delete c.place.x; }, /place\.x/);
broken((c) => { c.tiers[2].depth = [6, 4]; }, /tiers\[2\]\.depth/);
broken((c) => { delete c.voice.turn; }, /voice/);

// Tabuľka stupňov: rastie, a čísla z briefu (prvý: 6 vozidiel bez dlhých; najťažší: aspoň 20 a reťaz 9).
assert.deepEqual(cfg.tiers.map((t) => t.from), [...cfg.tiers.map((t) => t.from)].sort((a, b) => a - b));
assert.ok(cfg.tiers[0].long === 0 && cfg.tiers[0].trains === 0, 'prvé hádanky sú len autá');
assert.ok(cfg.tiers.at(-1).vehicles >= 20 && cfg.tiers.at(-1).depth[0] >= 9, 'najťažší stupeň je ťažký');
assert.equal(jam.tierIndex(cfg.tiers, 0), 0);
assert.equal(jam.tierIndex(cfg.tiers, 6), 2);
assert.equal(jam.tierIndex(cfg.tiers, 500), cfg.tiers.length - 1);

const report = [];
cfg.tiers.forEach((t, ti) => {
  let worst = 0, depth = 0, free = 0;
  const t0 = performance.now();
  for (let s = 0; s < N; s++) {
    const s0 = performance.now();
    const level = jam.generate(t, jam.seedOf({ from: 'bts', to: 'lon' }, { seed: s * 7919 + 17 }, t.from), cfg);
    worst = Math.max(worst, performance.now() - s0);
    assert.ok(level, `stupeň ${ti}, seed ${s}: nenašiel sa level`);
    const where = `stupeň ${ti}, seed ${s}`;
    assert.deepEqual(jam.validate(level), [], where);
    assert.equal(level.cols, t.size, where);
    assert.equal(level.pieces.length, t.vehicles, where);
    const trains = level.pieces.filter((p) => p.kind === 'train');
    assert.equal(trains.length, t.trains, where);
    assert.ok(trains.every((p) => p.cells.length >= cfg.trainLen[0] && p.cells.length <= cfg.trainLen[1]), where);
    assert.equal(level.pieces.filter((p) => p.kind === 'bus' || p.kind === 'truck').length, t.long, where);
    assert.ok(level.pieces.every((p) => (p.kind === 'car' || p.kind === 'van') === (p.cells.length === 1)), where);
    const straight = (p) => p.cells.every(([x]) => x === p.cells[0][0]) || p.cells.every(([, y]) => y === p.cells[0][1]);
    assert.ok(level.pieces.every((p) => p.kind === 'train' || straight(p)), `${where}: autobus a kamión sú rovné`);
    assert.equal(trains.filter((p) => !straight(p)).length >= t.bent, true, `${where}: zabočených vláčikov`);
    const b = board.createBoard(level);
    const movable = board.movable(b).length;
    assert.equal(movable, level.free, where);
    assert.ok(movable >= 1 && movable <= t.maxFree, `${where}: voľných ${movable}`);
    assert.ok(level.depth >= t.depth[0] && level.depth <= t.depth[1], `${where}: hĺbka ${level.depth}`);
    depth += level.depth; free += movable;
  }
  const avg = (performance.now() - t0) / N;
  report.push(`stupeň od ${String(t.from).padStart(2)}: ${t.vehicles} vozidiel ${t.size}×${t.size}, hĺbka ${(depth / N).toFixed(1)}, voľných ${(free / N).toFixed(1)}, ${avg.toFixed(1)} ms priemer, ${worst.toFixed(0)} ms najhorší`);
  assert.ok(avg <= 50, `stupeň ${ti}: priemerný výpočet ${avg.toFixed(1)} ms je nad 50 ms`);
});

// Rovnaký seed = rovnaká hádanka, aj keď sa počíta po kúskoch; iný seed alebo počet = iná.
const top = cfg.tiers.at(-1);
const slowest = [];
for (let s = 0; s < 40; s++) {
  const at = jam.generate(top, 1000 + s, cfg);
  const job = jam.search(top, 1000 + s, cfg);
  let step, slices = 0, longest = 0;
  do {
    const t0 = performance.now();
    step = jam.run(job, cfg.workMs);
    longest = Math.max(longest, performance.now() - t0);
    slices++;
  } while (!step.done);
  assert.deepEqual(step.value, at, 'po kúskoch to isté ako naraz');
  assert.deepEqual(jam.generate(top, 1000 + s, cfg), at, 'rovnaký seed');
  slowest.push(longest);
}
report.push(`po kúskoch (${cfg.workMs} ms na snímku): najdlhší kúsok ${Math.max(...slowest).toFixed(1)} ms`);
assert.ok(Math.max(...slowest) <= cfg.workMs + 10, 'jeden kúsok nepresiahne rozpočet o viac ako 10 ms');

const rec = { from: 'bts', to: 'lon', plane: 'zelene', capacity: 4, seed: 123 };
assert.equal(jam.seedOf({}, rec, 3), jam.seedOf({ from: 'xx' }, { ...rec }, 3), 'po návrate domov ten istý seed');
assert.notEqual(jam.seedOf({}, rec, 3), jam.seedOf({}, rec, 4), 'po vyriešení iná');
assert.notEqual(jam.seedOf({}, rec, 3), jam.seedOf({}, { ...rec, seed: 124 }, 3), 'iný let iná');
const noSeed = { from: 'bts', to: 'lon', plane: 'zelene', capacity: 4 };
assert.equal(jam.seedOf({}, noSeed, 0), jam.seedOf({}, { ...noSeed }, 0));
assert.notEqual(jam.seedOf({}, noSeed, 0), jam.seedOf({}, { ...noSeed, to: 'par' }, 0));
assert.notEqual(jam.seedOf({ from: 'bts', to: 'lon' }, null, 0), jam.seedOf({ from: 'bts', to: 'par' }, null, 0));

// Nemožný stupeň: hľadanie skončí a vráti null (hra potom použije starú 2D hádanku).
assert.equal(jam.generate({ from: 0, size: 3, cut: 0, vehicles: 12, long: 0, trains: 0, bent: 0, depth: [1, 2], maxFree: 9, tries: 1 }, 1, cfg), null);

// Staré levely 2D hádanky: bez zmeny platné a blokovanie ako doteraz.
for (const level of json('puzzles')) assert.deepEqual(board.validateLevel(level), [], level.id);
const b = board.createBoard({ cols: 4, rows: 1, pieces: [{ x: 0, y: 0, dir: 'right' }, { cells: [[3, 0], [2, 0]], dir: 'right', kind: 'bus' }] });
assert.equal(board.blocker(b, b.pieces[0]), b.pieces[1], 'dlhé vozidlo blokuje ktoroukoľvek časťou');
assert.equal(board.obstacle(b, b.pieces[0]).gap, 1);
assert.equal(board.canMove(b, b.pieces[1]), true);

console.log(report.join('\n'));
console.log('OK jam');
