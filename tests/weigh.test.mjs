// Pravidlá váženia (M2) na tisíckach semienok a rozloženie dotykových plôch. node tests/weigh.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plan, weighed, toggle, hint, check, inCase, stateOf, MAX_ITEMS } from '../src/systems/weigh.js';
import { tiltOf, itemZone } from '../src/three/hall/weighMath.js';
import { newSeed } from '../src/systems/hallPeople.js';

const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const cfg = json('../data/hall/weigh.json'), items = json('../data/hall/items.json');
const L = cfg.layout;
check(cfg, items);

// 1) dva z troch letov, majiteľ v rade
let n = 0;
for (let seed = 0; seed < 3000; seed++) if (weighed(cfg, seed)) n++;
assert.equal(n, 2000);

// 2) zadanie: 4 až 5 rôznych vecí, riešenie na 1 až 3 ťuky, začína sa ťažkým, rovnováha dosiahnuteľná zo všetkého
const bits = (m, k) => Array.from({ length: k }, (_, i) => !!(m & (1 << i)));
const sizes = new Set(), counts = new Set(), owners = new Set(), tapsSeen = new Set();
for (let seed = 1; seed < 30000; seed += 3) {
  const people = 6 + (Math.floor(seed / 3) % 9);
  const task = plan(cfg, seed, people);
  if (!weighed(cfg, seed)) { assert.equal(task, null); continue; }
  assert.deepEqual(plan(cfg, seed, people), task, 'rovnaké semienko = rovnaké zadanie');
  const w = task.items.map((o) => o.w), k = w.length;
  assert.ok(k >= 4 && k <= MAX_ITEMS && new Set(task.items.map((o) => o.id)).size === k);
  assert.ok(task.owner >= 0 && task.owner < people);
  owners.add(task.owner); counts.add(k); sizes.add(task.target);
  const none = w.map(() => false);
  assert.equal(stateOf(w, task.target, none), 'heavy', `seed ${seed}: začína sa rovnováhou`);
  assert.ok(task.target > Math.min(...w), 'dá sa vybrať priveľa');

  let fewest = 9, light = false;
  for (let m = 0; m < (1 << k) - 1; m++) {              // všetky dosiahnuteľné stavy (aspoň jedna vec v kufri)
    let out = bits(m, k);
    if (inCase(w, out) === task.target) fewest = Math.min(fewest, out.filter(Boolean).length);
    if (inCase(w, out) < task.target) light = true;
    for (let steps = 0; hint(w, task.target, out) >= 0; steps++) {   // nápoveda vždy dovedie k rovnováhe
      assert.ok(steps < 2 * MAX_ITEMS, `seed ${seed}: nápoveda sa točí`);
      out = toggle(out, hint(w, task.target, out));
      assert.ok(out, `seed ${seed}: nápoveda chce poslednú vec`);
    }
    assert.equal(stateOf(w, task.target, out), 'ok');
  }
  assert.ok(fewest >= 1 && fewest <= 3 && light, `seed ${seed}: ${fewest} ťukov`);
  tapsSeen.add(fewest);
}
assert.ok(counts.size === 2 && tapsSeen.size === 3 && owners.size === 14 && sizes.size > 5);

// 3) posledná vec v kufri ostáva
assert.equal(toggle([true, true, true, false], 3), null);
assert.deepEqual(toggle([true, true, true, false], 0), [false, true, true, false]);

// 4) plochy: aspoň 110 px, neprekrývajú sa (pri žiadnej výchylke), sú v 1280×800 a mimo tlačidla domov
const home = { x: 70, y: 70, w: 110, h: 110 };
const hit = (a, b) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
for (const k of [4, 5]) for (const d of [-L.tiltMax, -L.tiltMin, 0, L.tiltMin, L.tiltMax]) for (let m = 0; m < (1 << k); m++) {
  const zones = bits(m, k).map((out, i) => itemZone(L, i, k, out, d));
  zones.forEach((z, i) => {
    assert.ok(z.w >= 110 && z.h >= 110, 'malá plocha');
    assert.ok(z.x - z.w / 2 >= 0 && z.x + z.w / 2 <= 1280 && z.y - z.h / 2 >= 0 && z.y + z.h / 2 <= 800, `mimo okna ${JSON.stringify(z)}`);
    assert.ok(!hit(z, home), `pri tlačidle domov ${JSON.stringify(z)}`);
    zones.slice(i + 1).forEach((o) => assert.ok(!hit(z, o), `prekryv ${JSON.stringify(z)} ${JSON.stringify(o)}`));
  });
}
// rameno: rôzny súčet = rôzna výchylka (pohne sa pri každom ťuku), ťažší dole, rozdiel 1 je vidno
for (let seed = 1; seed < 3000; seed++) {
  const task = plan(cfg, seed, 8);
  if (!task) continue;
  const w = task.items.map((o) => o.w), k = w.length;
  const sums = [...new Set(Array.from({ length: (1 << k) - 1 }, (_, m) => inCase(w, bits(m, k))))].sort((a, b) => a - b);
  const tilts = sums.map((s) => tiltOf(L, w, task.target, s));
  tilts.forEach((d, i) => {
    assert.ok(Math.abs(d) <= L.tiltMax && Math.sign(d) === Math.sign(sums[i] - task.target) && (!d || Math.abs(d) >= L.tiltMin), `seed ${seed}: výchylka ${d}`);
    if (i) assert.ok(d > tilts[i - 1], `seed ${seed}: súčty ${sums[i - 1]} a ${sums[i]} vyzerajú rovnako`);
  });
}
// skutočné semienka letov: váži sa asi v dvoch z troch
const fresh = Array.from({ length: 6000 }, () => weighed(cfg, newSeed())).filter(Boolean).length;
assert.ok(fresh > 3700 && fresh < 4300, `váži sa v ${fresh} zo 6000 letov`);

// 5) zlé dáta spadnú s menom veci
const broken = (fn) => { const c = structuredClone(cfg); fn(c); assert.throws(() => check(c, items), /weigh\.json/); };
broken((c) => delete c.layout.pivot);
broken((c) => (c.weights.neznama = 1));
broken((c) => (c.count = [2, 3]));
broken((c) => delete c.colors.beam);

console.log('OK: váženie');
