// node tests/routesKept.test.mjs
// Nové mesto nesmie zmeniť dnešné trasy (syn má rozletané mestá): pre každú dvojicu miest zo záznamu musí routes.plan
// pri každom dolete dať tú istú cestu a najbližšie mesto musí ostať. Nové mestá sa medzi dvojice nerátajú, ale
// počítajú sa naplno: ako zastávka či bližší sused by záznam zmenili. Záznam: tests/data/routes-v100.json,
// znova (len keď sa trasy majú naozaj zmeniť): node tests/routesKept.test.mjs --zaznam
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import * as data from '../src/systems/data.js';
import { nearest, plan } from '../src/systems/routes.js';

const RECORD = new URL('./data/routes-v100.json', import.meta.url);
const RANGES = [900, 1100, 1300, 1500, 2000, 2600, 3200];
const json = (k) => JSON.parse(readFileSync(new URL(`../data/${k}.json`, import.meta.url), 'utf8'));
data.collect({ cache: { json: { get: json } } });
const maxStops = data.get('economy').trip.maxStops;

// „ber par>lon !uln“: ciele v poradí záznamu, cesta bez štartu, ! = nedá sa tam dostať.
function row(from, range, ids) {
  const ways = plan(from, range, maxStops);
  return ids.filter((to) => to !== from).map((to) => (ways.has(to) ? ways.get(to).slice(1).join('>') : `!${to}`)).join(' ');
}
const snapshot = (ids) => ({
  ids,
  nearest: Object.fromEntries(ids.map((id) => [id, nearest(id)])),
  routes: Object.fromEntries(RANGES.map((r) => [r, Object.fromEntries(ids.map((id) => [id, row(id, r, ids)]))])),
});

if (process.argv.includes('--zaznam')) {
  writeFileSync(RECORD, `${JSON.stringify(snapshot(data.get('destinations').map((d) => d.id)), null, 1)}\n`);
  console.log('záznam trás uložený');
} else {
  const kept = JSON.parse(readFileSync(RECORD, 'utf8'));
  const missing = kept.ids.filter((id) => !data.destination(id));
  assert.deepEqual(missing, [], 'mesto zo záznamu zmizlo');
  assert.deepEqual(Object.keys(kept.routes).map(Number), RANGES);
  const now = snapshot(kept.ids), changed = [];
  for (const id of kept.ids) if (now.nearest[id] !== kept.nearest[id]) changed.push(`najbližšie od ${id}: ${kept.nearest[id]} → ${now.nearest[id]}`);
  for (const r of RANGES) for (const id of kept.ids) {
    const was = kept.routes[r][id].split(' '), is = now.routes[r][id].split(' ');
    was.forEach((way, i) => { if (way !== is[i]) changed.push(`dolet ${r}, z ${id}: ${way} → ${is[i]}`); });
  }
  assert.deepEqual(changed.slice(0, 12), [], `zmenených trás: ${changed.length}`);
  console.log(`OK: trasy ${kept.ids.length} miest pri doletoch ${RANGES.join(', ')} ostali.`);
}
