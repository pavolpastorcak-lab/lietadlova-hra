import * as data from '../systems/data.js';

// Vianoce (V1): jediné miesto, ktoré rozhoduje, či je sezóna. Všetko ostatné (sneh, stromček, darčeky) sa pýta sem,
// takže vypnutie = `active()` vráti false (alebo zmaž `fx.season` z data/sprites.json). Čísla: sprites.json → fx.season.xmas.
// Test: ?season=xmas (zapne vždy), ?season=none (vypne vždy), inak podľa dátumu zariadenia (od 1. 12. do 6. 1.).
export const cfg = () => (((data.get('sprites') || {}).fx || {}).season || {}).xmas;

// Dátum v rozsahu "MM-DD" .. "MM-DD" (rozsah smie ísť cez Nový rok, hranice patria dnu).
export function activeOn(date, c = cfg()) {
  if (!c) return false;
  const md = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return c.from <= c.to ? md >= c.from && md <= c.to : md >= c.from || md <= c.to;
}

function override() {
  if (typeof location === 'undefined') return null;
  const v = new URLSearchParams(location.search).get('season');
  return v === 'xmas' || v === 'none' ? v : null;
}

export function active(date = new Date()) {
  const o = override();
  if (o) return o === 'xmas' && !!cfg();
  return activeOn(date);
}

// Sneží v meste, ak je sezóna, leží dosť na severe a v dátach tam neprší (dážď ostáva dažďom). Na vode (needs) nikdy.
export function snowIn(cityId) {
  if (!active()) return false;
  const d = data.destination(cityId);
  return !!d && !!d.geo && d.geo.lat >= cfg().snow.minLat && d.weather !== 'rain' && !d.needs;
}

// Kufor č. i je darček? Zhruba `share` kufrov (aspoň jeden pri 4 kufroch), rovnomerne rozložené, bez náhody.
export function giftIndex(i) {
  const c = cfg(), sh = c && c.gifts ? c.gifts.share : 0;
  if (!active() || !(sh > 0)) return -1;
  return Math.floor((i + 1) * sh) > Math.floor(i * sh) ? Math.floor((i + 1) * sh) - 1 : -1;
}

// Vzhľad darčeka pre kufor č. i alebo null (obyčajný kufor): { key (sprite), color, ribbon, w (šírka sprite v px) }.
export function gift(i) {
  const g = giftIndex(i);
  if (g < 0) return null;
  const c = cfg().gifts, n = c.sprites.length;
  return { key: c.sprites[g % n], color: Number(c.colors[g % c.colors.length]), ribbon: Number(c.ribbon), w: c.w };
}

// Sprity sezóny, ktoré treba načítať (len keď je sezóna aktívna, mimo nej sa nič nenačíta).
export function spriteKeys() {
  if (!active()) return [];
  const c = cfg();
  return [c.tree && c.tree.sprite, ...((c.gifts && c.gifts.sprites) || [])].filter(Boolean);
}
