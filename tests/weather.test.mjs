// node tests/weather.test.mjs
// Počasie (P1): weather.at, hlas pri snehu a čistá funkcia sily dažďa/snehu počas letu (všetky trasy z dát).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
globalThis.location = { search: '?season=xmas' };

const data = await import('../src/systems/data.js');
const routes = await import('../src/systems/routes.js');
const weather = await import('../src/systems/weather.js');
data.collect({ cache: { json: { get: (k) => read(`data/${k}.json`) } } });

const dests = data.get('destinations'), voice = data.get('voice');
const fxData = data.get('sprites').fx;
const cfg = fxData.weather.flight, rampSec = fxData.storm.rampSec;

// Sneh v sezóne: bts, ber, zur, ast, uln; dážď ostáva dažďom; mimo sezóny len dáta mesta.
const snowy = dests.filter((d) => weather.at(d.id) === 'snow').map((d) => d.id).sort();
assert.deepEqual(snowy, ['ast', 'ber', 'bts', 'goh', 'uln', 'zur']);   // goh sneží celý rok
assert.equal(weather.at('lon'), 'rain');
// Na vodných miestach nesneží (W3): Bled leží dosť na severe, ale ostáva slnečný a Loch Ness daždivý.
assert.deepEqual(['bled', 'ness', 'mle', 'gei', 'vik', 'van', 'baj'].map((id) => weather.at(id)), ['sun', 'rain', 'sun', 'sun', 'sun', 'rain', 'sun']);
assert.equal(weather.at('rim'), 'sun');
assert.equal(weather.at(undefined), 'sun');
for (const id of snowy) {
  assert.equal(weather.landVoice(id), `land_${id}_snow`);
  assert.ok(voice[`land_${id}_snow`], `data/voice: chýba land_${id}_snow`);
  assert.ok(readFileSync(new URL(`../assets/audio/${voice[`land_${id}_snow`].file}`, import.meta.url)).length > 1000);
}
globalThis.location.search = '?season=none';
assert.equal(weather.at('bts'), 'sun');
assert.equal(weather.landVoice('zur'), 'land_zur');
assert.deepEqual([weather.at('goh'), weather.landVoice('goh'), weather.at('kef')], ['snow', 'land_goh_snow', 'rain'], 'Nuuk sneží aj mimo sezóny');

// Sila počasia: p=0 je presne počasie odletu, p=1 presne počasie cieľa, rovnaký druh bez prerušenia.
const KINDS = ['sun', 'rain', 'snow'];
const exact = (kind) => ({ rain: kind === 'rain' ? 1 : 0, snow: kind === 'snow' ? 1 : 0 });
// Najkratší let (35 s) aj s motorom 0,8, všetky štarty počasia cieľa, ktoré sú v dátach.
const durations = [...new Set(data.get('flights').byKm.flatMap((t) => [t.durationSec, t.durationSec * 0.8]))];
assert.ok(durations.includes(28), 'najkratší let s motorom 0,8 má 28 s');
const froms = [...new Set([cfg.snowFrom, ...dests.filter((d) => d.flightWeather).map((d) => d.flightWeather.stormFrom)])];
let cases = 0;
for (const dur of durations) {
  for (const inFrom of froms) {
    const o = { out: cfg.out, inFrom, inLen: rampSec / dur };
    for (const a of KINDS) {
      for (const b of KINDS) {
        assert.deepEqual(weather.flightLevels(a, b, 0, o), exact(a), `${a}→${b} na začiatku (${dur} s)`);
        assert.deepEqual(weather.flightLevels(a, b, 1, o), exact(b), `${a}→${b} na konci (${dur} s)`);
        assert.deepEqual(weather.flightLevels(a, b, 1.05, o), exact(b), 'návrat po durationSec ostáva v plnej sile');
        const step = 0.001 / Math.min(o.inLen, cfg.out[1] - cfg.out[0]) + 1e-9;   // plynulo, najviac sklon nábehu
        let prev = weather.flightLevels(a, b, 0, o);
        for (let i = 1; i <= 1000; i++) {
          const L = weather.flightLevels(a, b, i / 1000, o);
          for (const k of ['rain', 'snow']) {
            assert.ok(L[k] >= 0 && L[k] <= 1);
            assert.ok(Math.abs(L[k] - prev[k]) <= step, `${a}→${b}: ${k} skočil v p=${i / 1000}`);
            if (a === b) assert.equal(L[k], exact(a)[k], `${a}→${b}: prerušenie v p=${i / 1000}`);
          }
          prev = L;
        }
        cases++;
      }
    }
  }
}

// Dážď v cieli nabieha s tými istými číslami ako búrkové mraky (flight/weather.js: stormFrom, rampSec).
for (const [from, to] of [['bts', 'lon'], ['rim', 'dub'], ['bts', 'fin']]) {
  const f = routes.flight(from, to, 0.8), w = f.weather;
  const o = { out: cfg.out, inFrom: w.stormFrom, inLen: rampSec / f.durationSec };
  for (let e = 0; e <= f.durationSec; e += 0.25) {
    const storm = Math.max(0, Math.min(1, (e / f.durationSec - w.stormFrom) * f.durationSec / rampSec));
    const L = weather.flightLevels('sun', 'rain', e / f.durationSec, o);
    assert.ok(Math.abs(L.rain - storm) < 1e-9, `${from}→${to} v ${e} s: obraz ${L.rain}, búrka ${storm}`);
  }
}

console.log(`OK: počasie (${cases} priebehov letu, sneh v ${snowy.join(', ')}).`);
