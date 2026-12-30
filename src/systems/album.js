// Pravidlá albumu suvenírov (bez DOM). Stupeň sa neukladá, počíta sa z počtu návštev a prahov v dátach:
// data/souvenirs.json { tiers: [bronz, striebro, zlato], collections: [{ id, cities }] }. Overuje tests/album.test.mjs.
import { cleanAlbum, saneAlbum } from './albumData.js';

/** 0 = nezískaný, 1 = bronz, 2 = striebro, 3 = zlato. */
export const tier = (n, tiers) => tiers.filter((t) => n >= t).length;

export const count = (album, city) => album?.visits?.[city] || 0;

/** Zaráta návštevu mesta do save `s` (zapíše ju volajúci spolu s výplatou). Vráti { city, n }, nikdy nevyhodí chybu. */
export function visit(s, city) {
  if (!saneAlbum(s.album)) s.album = cleanAlbum(s.album);
  const n = count(s.album, city) + 1;
  s.album.visits[city] = n;
  return { city, n };
}

/** Bodky k ďalšiemu stupňu: { have, need }; pri zlate null. */
export function dots(n, tiers) {
  const t = tier(n, tiers);
  if (t >= tiers.length) return null;
  const from = t ? tiers[t - 1] : 0;
  return { have: n - from, need: tiers[t] - from };
}

/** Polica svieti najnižším stupňom svojich suvenírov (0 = ešte nie je plná). */
export const shelfTier = (album, cities, tiers) => Math.min(...cities.map((c) => tier(count(album, c), tiers)));

/** Čo ukázať po návšteve v `got` (z visit): { city, n, tier, up: nový stupeň alebo 0, shelf: práve sa zaplnila polica };
 *  null, keď mesto nemá suvenír (nie je v žiadnej zbierke). */
export function outcome(album, got, { tiers, collections }) {
  const home = got && collections.find((c) => c.cities.includes(got.city));
  if (!home) return null;
  const now = tier(got.n, tiers), up = now > tier(got.n - 1, tiers) ? now : 0;
  return { city: got.city, n: got.n, tier: now, up, shelf: got.n === tiers[0] && shelfTier(album, home.cities, tiers) > 0 };
}
