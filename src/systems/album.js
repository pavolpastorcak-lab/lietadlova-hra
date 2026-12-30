// Pravidlá albumu suvenírov (bez DOM). Stupeň sa počíta z počtu návštev a prahov v dátach, a raz získaný sa už
// nestratí: save.album.kept drží najvyšší, takže vyššie prahy nič nezoberú. data/souvenirs.json
// { tiers: [bronz, striebro, zlato], collections: [{ id, cities, tiers? (vlastné prahy poličky) }] }.
// Overuje tests/album.test.mjs.
import { cleanAlbum, saneAlbum } from './albumData.js';

/** 0 = nezískaný, 1 = bronz, 2 = striebro, 3 = zlato (len podľa počtu návštev). */
export const tier = (n, tiers) => tiers.filter((t) => n >= t).length;

export const count = (album, city) => album?.visits?.[city] || 0;

export const homeOf = (cfg, city) => cfg?.collections?.find((c) => c.cities.includes(city));
/** Prahy mesta: vlastné prahy jeho poličky, inak spoločné. */
export const tiersOf = (cfg, city) => homeOf(cfg, city)?.tiers || cfg?.tiers;

/** Stupeň suveníru, ktorý dieťa má: z návštev alebo zapamätaný (vyšší z nich). */
export const cityTier = (album, city, tiers) => Math.max(album?.kept?.[city] || 0, tier(count(album, city), tiers));

/** Zaráta návštevu mesta do save `s` (zapíše ju volajúci spolu s výplatou), `cfg` = data/souvenirs.json.
 *  Vráti { city, n, was: stupeň pred návštevou }, nikdy nevyhodí chybu. */
export function visit(s, city, cfg) {
  if (!saneAlbum(s.album)) s.album = cleanAlbum(s.album);
  s.album.kept ??= {};
  const tiers = Array.isArray(cfg?.collections) && tiersOf(cfg, city), known = Array.isArray(tiers) && !!homeOf(cfg, city);
  const was = known ? cityTier(s.album, city, tiers) : undefined;
  const n = count(s.album, city) + 1;
  s.album.visits[city] = n;
  const now = known ? cityTier(s.album, city, tiers) : 0;
  if (now) s.album.kept[city] = now;
  return { city, n, was };
}

/** Bodky k ďalšiemu stupňu: { have, need }; pri zlate null. kept = zapamätaný stupeň. */
export function dots(n, tiers, kept = 0) {
  const t = Math.max(kept, tier(n, tiers));
  if (t >= tiers.length) return null;
  const from = t ? tiers[t - 1] : 0;
  return { have: Math.max(0, n - from), need: tiers[t] - from };
}

/** Polica svieti najnižším stupňom svojich suvenírov (0 = ešte nie je plná). */
export const shelfTier = (album, cities, tiers) => Math.min(...cities.map((c) => cityTier(album, c, tiers)));

/** Čo ukázať po návšteve v `got` (z visit): { city, n, tier, up: nový stupeň alebo 0, shelf: polica práve stúpla o
 *  stupeň, row: stupeň police po návšteve, home: id police }; null, keď mesto nemá suvenír. */
export function outcome(album, got, cfg) {
  const home = got && homeOf(cfg, got.city);
  if (!home) return null;
  const tiers = tiersOf(cfg, got.city), now = Math.max(cityTier(album, got.city, tiers), tier(got.n, tiers));
  const was = got.was ?? tier(got.n - 1, tiers);
  const others = home.cities.filter((c) => c !== got.city).map((c) => cityTier(album, c, tiers));
  const row = Math.min(now, ...others), before = Math.min(was, ...others);
  return { city: got.city, n: got.n, tier: now, up: now > was ? now : 0, shelf: row > before, row, home: home.id };
}
