// Denná doba medzi letiskom a 3D letom (systems/skyClock.js). Spustenie: node tests/skyclock.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { POS, phaseOf, posOf, secondsOf, flightSpan, landedAt, lookOf } from '../src/systems/skyClock.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const S = json('port/day').seconds, shift = json('sprites').fx.time.shift, total = S.day + S.toEvening + S.evening + S.toDay;
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} ≠ ${b}`);
assert.deepEqual(shift, POS, 'posun trasy = poloha jej mena');

// Jas hodín letiska je presne ten, čo dával starý vzorec, a poloha sa vracia na to isté svetlo.
function before(t) {
  let x = t % total;
  if (x < S.day) return 0;
  x -= S.day; if (x < S.toEvening) return x / S.toEvening;
  x -= S.toEvening; if (x < S.evening) return 1;
  return 1 - (x - S.evening) / S.toDay;
}
for (let t = 0; t < 2 * total; t += 0.25) {
  close(phaseOf(posOf(t, S)), before(t), `hodiny ${t}`);
  close(phaseOf(posOf(secondsOf(posOf(t, S), S), S)), before(t), `späť ${t}`);
  assert.ok(posOf(t, S) >= 0 && posOf(t, S) < 3, `poloha ${t}`);
}
for (let s = 0; s < 3; s += 0.01) close(posOf(secondsOf(s, S), S), s, `poloha ${s.toFixed(2)}`);
close(secondsOf(0, S), 0, 'deň od začiatku');
close(secondsOf(3, S), 0, 'po svitaní deň');

// Let ide len dopredu o posun trasy, začína vo svetle letiska a končí podľa tabuľky 3 × 3.
const TIMES = ['day', 'dusk', 'night'];
assert.deepEqual(TIMES.map((_, s) => TIMES.map((time) => landedAt(flightSpan(s, time, shift)))),
  [[0, 1, 2], [1, 2, 0], [2, 0, 1]], 'odlet × trasa → prílet');
for (let s = 0; s < 3; s += 0.13) {
  for (const time of TIMES) {
    const span = flightSpan(s, time, shift);
    assert.ok(span[0] === s && span[1] >= s, `${s} ${time}: dopredu`);
    close(phaseOf(span[1]), phaseOf(landedAt(span)), `${s} ${time}: prílet`);
  }
}
// Bez svetla z letiska (skúška z URL) ako starý let: o stupeň skôr → čas trasy.
assert.deepEqual(TIMES.map((time) => flightSpan(undefined, time, shift)), [[0, 0], [0, 1], [1, 2]]);
// 2D obraz po 3D pristátí: najbližší z troch.
assert.deepEqual([0, 0.4, 0.6, 1, 1.4, 1.6, 2, 2.2, 2.5, 2.8].map(lookOf),
  ['day', 'day', 'dusk', 'dusk', 'dusk', 'night', 'night', 'night', 'dusk', 'day']);

console.log('OK: skyclock.test.mjs');
