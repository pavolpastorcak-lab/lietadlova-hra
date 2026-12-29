// Denná doba ako poloha v kruhu: 0 deň, 1 súmrak, 2 noc, 2 až 3 svitanie (noc → deň). Hodiny letiska (sekundy,
// data/port/day.json) aj obloha 3D letu ju rátajú rovnako, takže svetlo medzi scénami neskočí.
// Čisté funkcie bez Three. Overuje tests/skyclock.test.mjs.
export const POS = { day: 0, dusk: 1, night: 2 };   // obrazy s menom (časy trás vo flights.json)
const wrap = (s) => ((s % 3) + 3) % 3;

/** Jas oblohy: 0 = deň, 0,5 = západ slnka, 1 = noc. */
export function phaseOf(s) {
  const x = wrap(s);
  return x <= 2 ? x / 2 : 3 - x;
}

/** Hodiny letiska t (s) → poloha. seconds = { day, toEvening, evening, toDay }. */
export function posOf(t, seconds) {
  const { day, toEvening, evening, toDay } = seconds;
  let x = t % (day + toEvening + evening + toDay);
  if (x < day) return 0;
  x -= day;
  if (x < toEvening) return (2 * x) / toEvening;
  x -= toEvening;
  return x < evening ? 2 : wrap(2 + (x - evening) / toDay);
}

/** Poloha → hodiny letiska (deň a noc od začiatku, inak to isté miesto v prechode). */
export function secondsOf(s, seconds) {
  const { day, toEvening, evening, toDay } = seconds, x = wrap(s);
  if (x === 0) return 0;
  return x <= 2 ? day + (x / 2) * toEvening : day + toEvening + evening + (x - 2) * toDay;
}

/**
 * Obloha letu [odlet, prílet] na trase s časom `time`. S polohou z letiska (`from`) sa ide len dopredu o `shift[time]`,
 * bez nej (skúška z URL) ako starý let: o stupeň skôr → čas trasy. Prílet môže byť > 3, na letisko ide `landedAt`.
 */
export function flightSpan(from, time, shift = POS) {
  if (Number.isFinite(from)) return [from, from + (shift[time] || 0)];
  return [time === 'night' ? POS.dusk : POS.day, POS[time] || 0];
}
export const landedAt = (span) => wrap(span[1]);

/** Najbližší z troch obrazov 2D pristátia. */
export function lookOf(s) {
  const p = phaseOf(s);
  return p < 0.25 ? 'day' : p < 0.75 ? 'dusk' : 'night';
}
