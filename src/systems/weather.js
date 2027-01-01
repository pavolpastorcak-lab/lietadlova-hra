// Počasie (P1): jediné miesto, ktoré rozhoduje, aké je v meste počasie. Všetky scény sa pýtajú sem.
// Bez Phaseru (Node test: tests/weather.test.mjs). Čísla letu: sprites.json → fx.weather.flight.
import * as data from './data.js';
import * as season from '../ui/season.js';

// 'sun' | 'rain' | 'snow'. Sneh v sezóne (season.snowIn) alebo celoročne (destinations.weather 'snow'), inak dážď a slnko.
export function at(cityId) {
  if (season.snowIn(cityId)) return 'snow';
  const d = data.destination(cityId);
  return d && (d.weather === 'rain' || d.weather === 'snow') ? d.weather : 'sun';
}

// Hlas po pristátí: pri snehu `land_<id>_snow` („V Zürichu sneží.“), inak `land_<id>`.
export function landVoice(cityId) {
  return at(cityId) === 'snow' ? `land_${cityId}_snow` : `land_${cityId}`;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Sila dažďa a snehu počas letu (len obraz a zvuk, obtiažnosť riadi flight.weather).
// from/to = počasie odletu a cieľa, p = priebeh letu 0..1,
// o = { out: [od, do] (kedy ustúpi počasie odletu), inFrom (kedy začne počasie cieľa), inLen (ako dlho nabieha) }.
// p=0 je presne počasie odletu, p=1 presne počasie cieľa; rovnaký druh na oboch koncoch trvá bez prerušenia.
export function flightLevels(from, to, p, o) {
  const k = clamp01(p);
  const inFrom = Math.min(o.inFrom, 1 - o.inLen);   // aby na konci letu bolo vždy v plnej sile
  const level = (type) => {
    if (from === type && to === type) return 1;
    if (from === type) return 1 - clamp01((k - o.out[0]) / (o.out[1] - o.out[0]));
    if (to === type) return k >= 1 ? 1 : clamp01((k - inFrom) / o.inLen);
    return 0;
  };
  return { rain: level('rain'), snow: level('snow') };
}
