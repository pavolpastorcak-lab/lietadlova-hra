// node tests/voiceData.test.mjs
// Časti data/voice/*.json: zoznam v systems/voiceData.js, súbory na disku a PRECACHE sa zhodujú, žiadny kľúč nie je
// dvakrát (JSON.parse ani spojenie by to nenahlásili) a každá časť má menej ako 300 riadkov.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FILES, PARTS } from '../src/systems/voiceData.js';
import { readVoice } from './voiceFiles.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const onDisk = readdirSync(new URL('../data/voice/', import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
assert.deepEqual(onDisk.sort(), [...PARTS].sort(), 'data/voice/ a PARTS');
const cached = [...read('sw.js').matchAll(/'\.\/data\/(voice\/\w+)\.json'/g)].map((m) => m[1]);
assert.deepEqual(cached.sort(), [...FILES].sort(), 'PRECACHE a PARTS: chýbajúca časť by nechala hru ticho bez zvukov');
assert.ok(!read('sw.js').includes("'./data/voice.json'"), 'starý data/voice.json už nie je v PRECACHE');

let total = 0;
for (const file of FILES) {
  const text = read(`data/${file}.json`);
  const keys = [...text.matchAll(/"(\w+)"\s*:\s*\{/g)].map((m) => m[1]);
  assert.equal(keys.length, Object.keys(JSON.parse(text)).length, `${file}: kľúč dvakrát`);
  assert.ok(text.trimEnd().split('\n').length < 300, `${file}: 300 riadkov a viac`);
  total += keys.length;
}
const voice = readVoice();
assert.equal(Object.keys(voice).length, total, 'kľúč je vo dvoch častiach');
for (const [key, v] of Object.entries(voice)) assert.ok(v.file && v.text, `${key}: chýba file alebo text`);
console.log(`OK: data/voice/ má ${PARTS.length} častí a ${total} kľúčov, žiadny dvakrát, všetky sú v PRECACHE.`);
