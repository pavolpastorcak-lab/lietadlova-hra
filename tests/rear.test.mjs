// node tests/rear.test.mjs
// Medzihra „Pohľad zozadu“ (M5): kedy príde (rozvrh poryvov ako flight/gusts.js, všetky stupne, motory a vietor cieľa)
// a hviezdy, ktoré sa dajú zozbierať prstom, ale nie nehybným lietadlom.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGusts } from '../src/scenes/flight/gusts.js';
import { createRear, gustSpans, inHome, pickStart } from '../src/scenes/flight/rearRules.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../data/${p}.json`, import.meta.url), 'utf8'));
const flights = read('flights'), wind = read('sprites').fx.wind, home = read('airport').flight.homeZone;
const R = read('port/flight').rear;
const HEAVY = { every: 9, durationSec: 3, push: 120 };   // vietor cieľa (dub, mad, lis)

// Všetky lety: stupeň × motor × vietor stupňa alebo cieľa, rovnako ako systems/routes.js.
const lety = [];
for (const [i, tier] of flights.byKm.entries()) {
  for (const v of [1, 0.9, 0.8, 0.7]) {
    for (const w of [tier.wind, HEAVY]) {
      lety.push({ tier: i, v, durationSec: tier.durationSec * v, wind: w && { ...w, every: w.every * v, durationSec: w.durationSec * v } });
    }
  }
}

// Rozvrh sa zhoduje so skutočnými poryvmi: varovanie, čiary a posun sú len vnútri spočítaných úsekov a je ich toľko isto.
for (const f of lety) {
  const spans = gustSpans(f, wind), gusts = createGusts(f, wind, { setBlock() {} }, { speed: 400, minY: 140, maxY: 700, spawnX: 1400, plane: () => ({ x: 200, y: 400, targetY: 400 }) }, () => 0.3);
  let warns = 0;
  for (let n = 0; n / 60 < f.durationSec; n++) {
    const t = n / 60;
    if (gusts.update(t)) warns++;
    if (gusts.show || gusts.offset) assert.ok(spans.some(([a, b]) => t >= a - 0.02 && t <= b + 0.02), `stupeň ${f.tier}, motor ${f.v}: poryv v ${t.toFixed(2)} s mimo rozvrhu ${JSON.stringify(spans)}`);
  }
  assert.equal(warns, spans.length, `stupeň ${f.tier}, motor ${f.v}: počet poryvov`);
}

// Začiatok medzihry: vždy sa nájde, v pokoji, okolo polovice a ďaleko od konca.
const times = [];
for (const f of lety) {
  const t = pickStart(f, wind, R), where = `stupeň ${f.tier}, motor ${f.v}, vietor ${JSON.stringify(f.wind)}`;
  assert.ok(t !== null, `${where}: medzihra musí prísť`);
  assert.ok(t > 0.25 * f.durationSec && t < 0.75 * f.durationSec, `${where}: ${t.toFixed(1)} s z ${f.durationSec}`);
  assert.ok(f.durationSec - t >= 10, `${where}: do konca ostáva ${(f.durationSec - t).toFixed(1)} s`);
  for (const [a, b] of gustSpans(f, wind)) assert.ok(t > b || a - t >= R.gapSec, `${where}: fúka alebo o chvíľu začne`);
  times.push(t);
}

// Hviezdy: presne 8, v dosahu lietadla, časy idú po sebe a skončia pred koncom.
assert.equal(R.stars.length, 8);
for (const [i, [x, y, at]] of R.stars.entries()) {
  assert.ok(x >= R.box.minX && x <= R.box.maxX && 1280 - x >= R.box.minX && 1280 - x <= R.box.maxX, `hviezda ${i}: x aj zrkadlovo v obraze`);
  assert.ok(y >= R.box.minY && y <= R.box.maxY, `hviezda ${i}: y`);
  assert.ok(at > (R.stars[i - 1]?.[2] ?? 1) && at + R.windowSec < R.sec - 1, `hviezda ${i}: čas`);
}

// Prst, ktorý ide za ďalšou hviezdou, ich zozbiera všetkých 8 (aj zrkadlovo, aj pri 30 snímkach); bez prsta žiadnu.
function play(mirror, fps, aim) {
  const rear = createRear(R, mirror);
  let got = 0;
  while (!rear.done) got += rear.step(1 / fps, aim(rear)).length;
  return { got, rear };
}
const chase = (rear) => { const s = rear.stars.find((o) => !o.got && o.at + R.windowSec >= rear.t); return s && { x: s.x, y: s.y + R.lift }; };
for (const mirror of [false, true]) {
  for (const fps of [60, 30]) assert.equal(play(mirror, fps, chase).got, 8, `zrkadlo ${mirror}, ${fps} snímok`);
  const still = play(mirror, 60, () => null);
  assert.equal(still.got, 0, 'bez prsta lietadlo stojí a nič nezbiera');
  assert.deepEqual([still.rear.plane.x, still.rear.plane.y], R.start);
}

// Lietadlo ostáva v medziach a je nad prstom.
const far = play(false, 60, () => ({ x: 5000, y: 5000 })).rear.plane;
assert.ok(Math.abs(far.x - R.box.maxX) < 0.5 && Math.abs(far.y - R.box.maxY) < 0.5);
const near = createRear(R);
for (let i = 0; i < 120; i++) near.step(1 / 60, { x: 500, y: 600 });
assert.ok(Math.abs(near.plane.x - 500) < 0.5 && Math.abs(near.plane.y - (600 - R.lift)) < 0.5, 'lietadlo je nad prstom');
assert.ok(inHome({ x: home.x, y: home.y }, home) && !inHome({ x: 640, y: 400 }, home));

console.log(`rear.test: OK (${lety.length} letov, začiatok ${Math.min(...times).toFixed(1)} až ${Math.max(...times).toFixed(1)} s)`);
