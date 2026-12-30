// node tests/turbulence.test.mjs
// Turbulencie (M4): poryvy podľa dĺžky úseku (data/flights.json → byKm) a chvenie obrazu 3D letu
// (src/three/flight/turbulence.js). Záznam v70 tieto poryvy nepozná, preto ich stráži tento test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRules } from '../src/scenes/flight/rules.js';
import { CAM_MAX, shakeAt, strength } from '../src/three/flight/turbulence.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../data/${p}.json`, import.meta.url), 'utf8'));
const flights = read('flights'), fxData = read('sprites').fx, cfg = read('airport').flight, T = read('port/flight').turbulence;
const TODAY = { every: 9, durationSec: 3, push: 120 };   // najsilnejší vietor pred M4 (dub, mad, lis), vtedy najviac 5 poryvov za let

// Dáta: dva najkratšie stupne bez poryvov, ďalej nikdy viac ako dnes a s dĺžkou nič neubúda.
assert.deepEqual(flights.byKm.map((t) => t.upTo ?? null), [600, 850, 1150, 1450, 2000, null]);
assert.ok(flights.byKm.slice(0, 2).every((t) => !t.wind), 'najkratšie a prvé trasy sú bez poryvov');
const windy = flights.byKm.slice(2);
assert.ok(windy.every((t) => t.wind), 'od 850 km fúka');
for (const { wind: w } of windy) {
  assert.ok(w.push <= TODAY.push && w.every >= TODAY.every && w.durationSec <= TODAY.durationSec, `nie viac ako dnes: ${JSON.stringify(w)}`);
}
assert.ok(windy.every((t, i) => !i || t.wind.push >= windy[i - 1].wind.push), 'dlhšia trasa nefúka slabšie');

// Let bez dotyku s pravidlami hry: udalosti, sila chvenia a nárazy počas poryvu.
function fly(tier, seed) {
  let a = seed;
  const rand = () => { a = (a * 48271) % 2147483647; return a / 2147483647; };
  const { upTo, ...params } = tier;
  const rules = createRules({ flight: { ...flights.base, ...params }, cfg, storm: fxData.storm, wind: fxData.wind, passengers: 4, rand });
  const out = { gusts: 0, peak: 0, warned: 0, hits: 0, inGust: 0, quiet: true };
  for (let n = 0; n < 12000 && !rules.ended; n++) {
    const events = rules.step(1000 / 60), env = strength(rules.wind.offset, T);
    out.peak = Math.max(out.peak, env);
    if (rules.wind.show && !rules.wind.offset && env === 0) out.warned++;   // varovanie: čiary áno, chvenie nie
    if (!rules.wind.show && env !== 0) out.quiet = false;
    for (const e of events) {
      if (e.type === 'wind') out.gusts++;
      if (e.type === 'hit') { out.hits++; if (rules.wind.offset) out.inGust++; }
    }
  }
  assert.ok(rules.ended);
  return out;
}

const counts = flights.byKm.map((tier) => fly(tier, 7).gusts);
assert.deepEqual(counts, [0, 0, 2, 2, 3, 4], 'počet poryvov rastie s dĺžkou');
let inGust = 0;
for (const [i, tier] of flights.byKm.entries()) {
  for (let seed = 1; seed <= 20; seed++) {
    const r = fly(tier, seed);
    assert.equal(r.gusts, counts[i]);
    assert.ok(r.quiet, 'mimo poryvu je obraz pokojný');
    if (tier.wind) {
      assert.ok(Math.abs(r.peak - tier.wind.push / T.full) < 0.01, `vrchol chvenia podľa sily poryvu (${r.peak.toFixed(2)})`);
      assert.ok(r.warned > 30, 'pred poryvom je varovanie bez chvenia');
    } else assert.equal(r.peak, 0);
    inGust += r.inGust;
  }
}
assert.equal(inGust, 0, 'stojace lietadlo počas poryvu do ničoho nenarazí');

// Chvenie: bez poryvu nič, v poryve v medziach, plynulé, kamera najviac 1 % šírky.
assert.equal(strength(0, T), 0);
assert.equal(strength(-T.full / 2, T), 0.5);
assert.equal(strength(T.full * 2, T), 1);
for (let t = 0; t < 5; t += 0.05) assert.ok(Object.values(shakeAt(t, 0, T)).every((v) => v === 0));
const top = { roll: 0, pitch: 0, bob: 0, camX: 0, camY: 0 };
let prev = shakeAt(0, 1, T);
for (let i = 1; i < 60 * 30; i++) {
  const s = shakeAt(i / 60, 1, T);
  for (const k of Object.keys(top)) {
    top[k] = Math.max(top[k], Math.abs(s[k]));
    assert.ok(Math.abs(s[k] - prev[k]) <= (k.startsWith('cam') ? CAM_MAX / 2 : Math.abs(T[k]) * 0.4), `${k} neskáče`);
  }
  prev = s;
}
for (const k of ['roll', 'pitch', 'bob']) assert.ok(top[k] > T[k] * 0.8 && top[k] <= T[k], `${k} sa naozaj hýbe (${top[k].toFixed(3)})`);
assert.ok(T.camX <= CAM_MAX && T.camY <= CAM_MAX && top.camX <= T.camX && top.camY <= T.camY && Math.hypot(top.camX, top.camY) <= CAM_MAX, 'kamera najviac 1 % šírky');
assert.ok(Math.abs(shakeAt(1.3, 1, { ...T, camX: 0.5, camY: 0.5 }).camX) <= CAM_MAX, 'ani zlé dáta nedajú viac');
assert.ok(T.wisps.z < 0, 'útržky mrakov sú za hernou rovinou');
console.log('turbulence.test.mjs OK');
