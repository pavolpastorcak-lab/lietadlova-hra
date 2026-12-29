// Stojisko do 99: výber čísla a číslic (src/scenes/touchdown/rules.js) a nahrávky všetkých čísel. Bez prehliadača.
// Spustenie: node tests/stand.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { digitsOf, pickNumber, pickTiles } from '../src/scenes/touchdown/rules.js';

const root = new URL('../', import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(`data/${f}.json`, root), 'utf8'));
const cfg = json('port/landing').number;
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

assert.deepEqual([cfg.min, cfg.max, cfg.remember, cfg.extra], [1, 99, 3, 2]);
const recent = [], seen = new Set(), leftmost = new Set();
let ones = 0;
const N = 40000;
for (let i = 0, r = random(7); i < N; i++) {
  const n = pickNumber(cfg, recent, r), tiles = pickTiles(cfg, n, r), want = digitsOf(n), note = `${n}: ${tiles.join(' ')}`;
  assert.ok(Number.isInteger(n) && n >= 1 && n <= 99, note);
  assert.ok(!recent.includes(n), `posledné tri sa neopakujú (${recent.join(', ')} → ${n})`);
  recent.push(n);
  recent.splice(0, recent.length - cfg.remember);
  seen.add(n);
  ones += n < 10;
  leftmost.add(tiles[0]);
  assert.equal(tiles.length, want.length + 2, note);
  const rest = [...tiles];
  for (const d of want) { const at = rest.indexOf(d); assert.ok(at >= 0, `chýba správna číslica, ${note}`); rest.splice(at, 1); }
  assert.ok(rest.length === 2 && rest[0] !== rest[1] && !rest.some((d) => want.includes(d)), `dve iné číslice navyše, ${note}`);
  assert.ok(tiles[0] !== 0 && (n > 9 || !tiles.includes(0)), `nula nie je prvá a pri jednocifernom sa neponúka, ${note}`);
  if (want.length > 1) assert.ok(!tiles.some((d, k) => d === want[0] && tiles[k + 1] === want[1]), `správne poradie neleží hneď vedľa seba, ${note}`);
}
assert.equal(seen.size, 99, 'padnú všetky čísla');
assert.ok(ones / N > 0.23 && ones / N < 0.27, `jednociferných asi štvrtina (${(100 * ones / N).toFixed(1)} %)`);
assert.equal(leftmost.size, 9, 'vľavo býva každá číslica okrem nuly');
for (const n of [10, 40, 44, 90, 99]) for (let i = 0, r = random(n); i < 300; i++) pickTiles(cfg, n, r).forEach((d) => assert.ok(Number.isInteger(d)));
assert.equal(pickTiles(cfg, 44, random(1)).filter((d) => d === 4).length, 2, 'pri 44 sú v ponuke dve štvorky');

const voice = json('voice');
for (let n = 1; n <= 99; n++) {
  const v = voice[`num_${n}`];
  assert.ok(v && /\.$/.test(v.text) && existsSync(new URL(`assets/audio/${v.file}`, root)), `num_${n}: záznam vo voice.json aj súbor`);
}
console.log(`stand.test.mjs OK (jednociferné ${(100 * ones / N).toFixed(1)} %)`);
