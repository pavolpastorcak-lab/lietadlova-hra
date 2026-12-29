// Karta letu vo 3D výplate (M3): ako dlho a ako rýchlo by sa práve odletený úsek letel naozaj. Bez DOM a Phaseru.
// Čísla a farby: data/port/arrival.json → card, rýchlosť typu: planes.json → kmh. Overuje tests/arrival.test.mjs.

export function check(card) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/port/arrival.json: chýba alebo je zlé "card.${what}"`); };
  ['x', 'y', 'w', 'h', 'extraMin', 'roundMin', 'maxKmh', 'spinMs', 'flag', 'dial', 'font', 'coinArc'].forEach((k) => need(Number.isFinite(card?.[k]), k));
  need(card.roundMin > 0, 'roundMin');
  need(card.maxKmh > 0, 'maxKmh');
  need(Array.isArray(card.colors?.zones) && card.colors.zones.length >= 2, 'colors.zones');
  need(Number.isFinite(card.sweep?.from) && Number.isFinite(card.sweep?.to), 'sweep');
  ['face', 'rim', 'hand', 'needle', 'text', 'plane', 'line'].forEach((c) => need(typeof card.colors?.[c] === 'string', `colors.${c}`));
}

/** Let aj so vzletom a pristátím, zaokrúhlený na card.roundMin minút. */
export const minutes = (km, kmh, card) => Math.round(((km / kmh) * 60 + card.extraMin) / card.roundMin) * card.roundMin;

/** "45 min", "2 h", "2 h 10 min" */
export function label(min) {
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Uhly ručičiek v stupňoch od dvanástky; od 12 hodín sa točí dookola ako na skutočných hodinách. */
export const hands = (min) => ({ hour: (min % 720) / 2, minute: (min % 60) * 6 });

/** Uhol ručičky tachometra (stupne od dvanástky). */
export const needle = (kmh, card) => card.sweep.from + (card.sweep.to - card.sweep.from) * Math.min(1, Math.max(0, kmh / card.maxKmh));

/** Údaje karty pre úsek dlhý km, alebo null, keď nie je čo ukázať. */
export function info(leg, km, kmh, card) {
  if (!leg || !(km > 0) || !(kmh > 0)) return null;
  const min = minutes(km, kmh, card);
  return { from: leg.from, to: leg.to, km, kmh, min, text: label(min) };
}
