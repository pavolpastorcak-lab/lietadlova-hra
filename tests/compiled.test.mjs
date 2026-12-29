// Pomocník compiled(): nikdy nesplnený prísľub neblokuje, splnený nečaká, chyba prejde ďalej. node tests/compiled.test.mjs
import assert from 'node:assert/strict';
import { compiled } from '../src/three/compiled.js';

const renderer = (compileAsync) => ({ compileAsync });
const took = async (job) => { const from = Date.now(); await job; return Date.now() - from; };

// Nikdy nesplnený: pokračuje po limite, nie skôr.
const stuck = await took(compiled(renderer(() => new Promise(() => {})), {}, {}, 200));
assert.ok(stuck >= 180 && stuck < 2000, `nesplnený blokoval ${stuck} ms`);

// Splnený: nečaká na limit (ani časovač neostane visieť a test skončí hneď).
const seen = [];
const quick = await took(compiled(renderer((...a) => { seen.push(a); return Promise.resolve(); }), 'scéna', 'kamera', 60000));
assert.ok(quick < 1000, `splnený čakal ${quick} ms`);
assert.deepEqual(seen, [['scéna', 'kamera']]);

// Chyba z compile (vyhodená hneď) aj odmietnutý prísľub prejdú k volajúcemu ako doteraz.
await assert.rejects(compiled(renderer(() => { throw new Error('shader'); }), {}, {}), /shader/);
await assert.rejects(compiled(renderer(() => Promise.reject(new Error('neskôr'))), {}, {}), /neskôr/);

console.log('OK: compiled.test.mjs');
