// node tests/flags.test.mjs
// Vlajky v dátach: každá destinácia a kvíz majú svoju, vrstvy majú správny tvar a chyby sa hlásia.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkFlagData } from '../src/systems/flagData.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const store = { flags: read('flags'), destinations: read('destinations'), economy: read('economy') };
const check = (s) => { const errors = []; checkFlagData(s, errors); return errors; };

assert.deepEqual(check(store), []);
const { flags } = store.flags;
store.destinations.forEach((d) => assert.equal(d.flag, `flag_${d.country}`, `${d.id}: vlajka nepatrí krajine`));
['at', 'cz', 'hu', 'no', 'pl'].forEach((c) => assert.ok(flags[`flag_${c}`], `chýba flag_${c}`));
Object.entries(flags).forEach(([key, def]) => {
  assert.equal(def.width, key === 'flag_ch' ? 200 : undefined, `${key}: štvorcová je len švajčiarska`);
});
// Dve rovnaké kresby by dieťa nerozlíšilo.
assert.equal(new Set(Object.values(flags).map((d) => JSON.stringify(d))).size, Object.keys(flags).length, 'dve vlajky sú rovnaké');

// Pokazené dáta sa musia ohlásiť.
const broken = (def) => check({ ...store, flags: { flags: { ...flags, flag_sk: def } } }).length > 0;
assert.ok(broken({ layers: [['rect', '#FF0000', 0, 0, 10, 10]] }), 'prvá vrstva nekryje plochu');
assert.ok(broken({ layers: [['fill', 'red']] }), 'zlá farba');
assert.ok(broken({ layers: [['fill', '#FF0000'], ['blob', '#FF0000']] }), 'neznámy typ');
assert.ok(broken({ layers: [['fill', '#FF0000'], ['circle', '#FFFFFF', 1, 2]] }), 'chýbajú čísla');
assert.ok(broken({ layers: [['fill', '#FF0000'], ['rect', '#FFFFFF', 280, 0, 40, 200]] }), 'presahuje vlajku');
assert.ok(check({ ...store, destinations: [{ flag: 'flag_xx' }] }).some((e) => e.includes('flag_xx')), 'chýbajúca vlajka');

console.log(`OK: ${Object.keys(flags).length} vlajok, ${store.destinations.length} destinácií má svoju.`);
