// node tests/takeoff.test.mjs
// Vzlet: pravidlá sa oddelením (src/scenes/takeoff/rules.js) nezmenili oproti v71. Dráhu a kameru 3D vzletu stráži
// tests/takeoff3d.test.mjs. Bez prehliadača.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASES, CFG, RECORD, fly } from './takeoffHarness.mjs';
import { engineRate, liftsOff, takeoffSpeed } from '../src/scenes/takeoff/rules.js';

const record = JSON.parse(readFileSync(RECORD, 'utf8'));
for (const c of CASES) {
  const [name, gas, delta, frames] = c, want = record[name];
  // 1) 2D scéna po úprave: rýchlosť, motor, lietadlo aj snímka odlepenia sú na posledné miesto ako vo v71.
  assert.deepEqual(await fly(c), want, `2D vzlet ${name}`);
  // 2) Samotné pravidlá (tie používa 3D vzlet).
  let speed = 0, lift = -1;
  for (let i = 0; i < frames; i++) {
    speed = takeoffSpeed(speed, gas(i), delta(i) / 1000, CFG);
    assert.equal(speed, want.speed[i], `${name}: rýchlosť v snímke ${i}`);
    assert.equal(engineRate(speed), want.rate[i], `${name}: motor v snímke ${i}`);
    if (lift < 0 && liftsOff(gas(i), speed, CFG)) lift = i;
  }
  assert.equal(lift, want.lift, `${name}: snímka odlepenia`);
}
console.log('takeoff.test.mjs OK');
