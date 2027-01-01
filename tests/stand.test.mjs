// Stojisko do 99: výber čísla a číslic (src/scenes/touchdown/rules.js) a nahrávky všetkých čísel. Bez prehliadača.
// Spustenie: node tests/stand.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { digitsOf, pickNumber, pickTiles } from '../src/scenes/touchdown/rules.js';
import { readWav, speechBounds } from '../tools/speech.mjs';
import { readVoice } from './voiceFiles.mjs';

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

const voice = readVoice();
for (let n = 1; n <= 99; n++) {
  const v = voice[`num_${n}`];
  assert.ok(v && /\.$/.test(v.text) && existsSync(new URL(`assets/audio/${v.file}`, root)), `num_${n}: záznam v data/voice aj súbor`);
}

// Veta a číslo majú znieť plynulo (O1): za rečou v súbore najviac 0,15 s, medzera medzi vetou a číslom 0,1 až 0,25 s.
const bounds = (key) => {
  const { samples, rate } = readWav(readFileSync(new URL(`assets/audio/${voice[key].file}`, root)));
  return { ...speechBounds(samples, rate), samples };
};
const landing = json('airport').landing, lead = bounds(landing.standVoice), gaps = [], gaps2d = [];
assert.ok(lead.sec - lead.end <= 0.15, `veta: za rečou ${(lead.sec - lead.end).toFixed(2)} s`);
assert.ok(lead.sec <= landing.numberDelaySec, `2D: číslo nepreruší vetu (${lead.sec.toFixed(2)} s, číslo po ${landing.numberDelaySec} s)`);
for (let n = 1; n <= 99; n++) {
  const num = bounds(`num_${n}`), gap = lead.sec - lead.end + num.start, gap2d = landing.numberDelaySec - lead.end + num.start;
  assert.ok(num.sec - num.end <= 0.15, `num_${n}: za slovom ${(num.sec - num.end).toFixed(2)} s`);
  assert.ok(gap >= 0.1 && gap <= 0.25, `num_${n}: medzera po vete ${gap.toFixed(2)} s`);
  assert.ok(gap2d >= 0.1 && gap2d <= 0.25, `num_${n}: medzera po vete v 2D ${gap2d.toFixed(2)} s`);
  gaps.push(gap); gaps2d.push(gap2d);
}
// Orezané nahrávky začínajú a končia v tichu (bez lupnutia).
for (const key of [landing.standVoice, ...Array.from({ length: 9 }, (_, i) => `num_${i + 1}`)]) {
  const { samples } = bounds(key);
  assert.ok(Math.max(Math.abs(samples[0]), ...samples.slice(-24).map(Math.abs)) < 0.01, `${key}: tichý začiatok a koniec`);
}
const span = (list) => `${Math.min(...list).toFixed(2)} až ${Math.max(...list).toFixed(2)} s`;
console.log(`stand.test.mjs OK (jednociferné ${(100 * ones / N).toFixed(1)} %, medzera ${span(gaps)}, v 2D ${span(gaps2d)})`);
