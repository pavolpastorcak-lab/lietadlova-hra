// node tests/flight.test.mjs
// Let sa oddelením pravidiel (src/scenes/flight/rules.js) nezmenil: 336 letov zaznamenaných z v70 musí vyjsť na posledné
// desatinné miesto rovnako, raz cez skutočnú scénu Flight.js (aj poradie kreslenia, vrstiev, zvukov a efektov), raz len pravidlami.
// Lety sú rozdelené do vlákien (deliť = každý n-tý let), hlavné vlákno spočíta, že sa odletel každý.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { RECORD, boot, cases, flyRules, flyScene, idOf } from './flightHarness.mjs';

const SEC = 6;   // znakov odtlačku na sekundu letu
const second = (a, b) => { for (let i = 0; i < a.length; i += SEC) if (a.slice(i, i + SEC) !== b.slice(i, i + SEC)) return i / SEC + 1; return a.length / SEC; };

if (isMainThread) {
  const flown = { scena: 0, pravidla: 0, naviac: 0 };
  const run = ([part, i, n]) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { part, i, n } })
    .on('message', (count) => { flown[part] += count; }).on('error', no).on('exit', (code) => (code ? no(new Error(part)) : ok())));
  const split = (part, n) => Array.from({ length: n }, (_, i) => [part, i, n]);
  await Promise.all([...split('scena', 5), ...split('pravidla', 2), ['naviac', 0, 1]].map(run));
  const want = cases().length;
  assert.deepEqual([flown.scena, flown.pravidla], [want, want], 'odletel sa každý zaznamenaný let');
  console.log('flight.test.mjs OK');
} else {
  await boot();
  const record = new Map(JSON.parse(readFileSync(RECORD, 'utf8')).map((r) => [r.id, r]));
  const all = cases(), { part, i, n } = workerData, mine = all.filter((_, k) => k % n === i);
  let count = 0;
  assert.equal(record.size, all.length, 'záznam má všetky lety');
  if (part === 'scena') {
    for (const c of mine) {
      count++;
      const old = record.get(idOf(c)), now = flyScene(c);
      assert.equal(now.marks, old.marks, `${old.id}: scéna sa rozišla v ${second(old.marks, now.marks)}. sekunde`);
      assert.deepEqual([now.n, now.end], [old.n, old.end], `${old.id}: koniec letu`);
      assert.equal(now.look, old.look, `${old.id}: iné poradie kreslenia, zvukov alebo efektov`);
    }
  } else if (part === 'pravidla') {
    for (const c of mine) {
      count++;
      const old = record.get(idOf(c)), now = flyRules(c), { stars, flightSmiles } = old.end.args;
      assert.equal(now.marks, old.marks, `${old.id}: pravidlá sa rozišli v ${second(old.marks, now.marks)}. sekunde`);
      assert.deepEqual([now.n, now.end.stars, now.end.flightSmiles], [old.n, stars, flightSmiles], `${old.id}: koniec letu`);
    }
  } else {
    // Záznam naozaj niečo skúša: nárazy, hviezdy, vietor, búrka aj lety bez cestujúcich.
    const ends = [...record.values()].map((r) => r.end.args);
    assert.ok(ends.some((e) => e.stars > 10) && ends.some((e) => e.flightSmiles === 0 && e.passengers > 0) && ends.some((e) => e.passengers === 0));
    assert.equal(new Set([...record.values()].map((r) => r.marks)).size, record.size, 'každý let je iný');
    // Prechod rozletených pravidiel do 2D letu uprostred: ďalej to isté, ako keby sa nič nestalo, a výsledok bez `carry`.
    for (const c of all.filter((x) => x.hand === 'vlna' && x.seed === 5)) {
      const whole = flyRules(c), half = flyScene(c, { carryAt: 700 });
      assert.equal(half.marks, whole.marks, `${whole.id}: prevzatý let sa rozišiel`);
      assert.equal(half.end.args.stars, whole.end.stars);
      assert.ok(!('carry' in half.end.args) && !('carry' in half.init), 'pravidlá neostali v dátach scény');
      assert.equal(half.shown, half.items, 'každá vec má v prevzatom lete obraz');
    }
  }
  parentPort.postMessage(count);
}
