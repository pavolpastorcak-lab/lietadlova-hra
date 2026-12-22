// node tests/quality.test.mjs
// Stupne kvality 3D letiska: poradie 1.5 → 1.25 → 1.0 → úsporný → 0.75, stupne bez účinku sa preskočia.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextStep, Perf } from '../src/three/perf.js';

const cfg = JSON.parse(readFileSync(new URL('../data/port/game.json', import.meta.url), 'utf8')).quality;
assert.deepEqual(cfg.steps.map((s) => [s.ratio, !!s.lite]), [[1.5, false], [1.25, false], [1, false], [1, true], [0.75, true]]);

const ladder = (dpr) => {
  const out = [0];
  for (;;) { const n = nextStep(cfg.steps, out.at(-1), dpr); if (n === out.at(-1)) return out; out.push(n); }
};
assert.deepEqual(ladder(2), [0, 1, 2, 3, 4]);       // hustý displej: všetky stupne
assert.deepEqual(ladder(1.25), [0, 2, 3, 4]);       // 1.25 už je strop, stupeň bez zmeny sa preskočí
assert.deepEqual(ladder(1), [0, 3, 4]);             // bežný monitor: hneď úsporný

// Meranie: opona, približovanie a prvé 2 s sa nerátajú; dosiahnutý stupeň ostáva aj po návrate.
globalThis.devicePixelRatio = 2;
const applied = [];
const w = {
  q: new URLSearchParams(), locked: false, canvas: { width: 1, height: 1 }, ratio: 1.5,
  renderer: { info: { render: { calls: 1, triangles: 1 } } }, applyQuality: (s) => applied.push(s),
};
const perf = new Perf(w, cfg, null);
const run = (ms, frame) => { for (let t = 0; t < ms; t += frame) perf.tick(frame); };
run(cfg.settleMs, 50);
assert.equal(applied.length, 0, 'prvé 2 s po otvorení sa nemerajú');
w.locked = true; run(5000, 50); assert.equal(applied.length, 0, 'počas približovania sa nemeria'); w.locked = false;
run(1000, 50);
assert.equal(applied.length, 0, 'jedna pomalá sekunda nestačí');
run(1000, 50);
assert.deepEqual(applied, [{ ratio: 1.25, lite: false }]);
run(3000, 16);
assert.equal(applied.length, 1, 'rýchle snímky stupeň nevracajú ani neznižujú');
perf.settle();                                       // odchod a návrat na letisko
assert.equal(perf.step, 1);
run(cfg.settleMs + 2100, 50);
assert.deepEqual(applied.at(-1), { ratio: 1, lite: false });

const forced = new Perf({ ...w, q: new URLSearchParams('kvalita=4') }, cfg, null);
assert.deepEqual(forced.current, { ratio: 1, lite: true });
assert.equal(forced.fixed, true);

console.log('OK: stupne kvality 3D letiska (poradie, preskakovanie, čo sa meria, ?kvalita=).');
