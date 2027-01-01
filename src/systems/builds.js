// Pravidlá stavania na letisku (bez DOM). cfg = data/port/builds.json, albumCfg = data/souvenirs.json.
//  Stavby sa odomykajú plnou poličkou albumu a kupujú za mince; ozdoby sú z úrovne pilota a za prvú návštevu mesta
//  z albumCfg.gifts (jeden kus, aj spätne). Obe sú počty v save.decor.
//  `open` len rastie a ukladá sa, takže mesto pridané do zbierky ani vyššie prahy nič nezoberú. Miesto a kúpa sú
//  oddelené: vec na neznámom mieste je v zásobe. Funkcie menia `s`, zapisuje ho volajúci jedným zápisom.
//  Ceny: price[podoba − 1], úplne prvá stavba v hre firstPrice. items[].forms = koľko podôb má model.
//  Overuje tests/builds.test.mjs.
import { count, shelfTier, tiersOf } from './album.js';
import { cleanBuild, saneBuild } from './buildData.js';

const state = (s) => (saneBuild(s.build) ? s.build : (s.build = cleanBuild(s.build)));
const building = (cfg, id) => cfg?.items?.find((i) => i.id === id);
export const spot = (cfg, id) => cfg?.spots?.find((p) => p.id === id);

/** Patrí vec na miesto? Pevná stavba len na svoje, voľná na veľké, ozdoba na malé. */
export function fits(cfg, id, where) {
  if (!where) return false;
  const it = building(cfg, id);
  if (!it) return where.size === 'small';
  return it.at ? where.id === it.at : where.size === 'big';
}

/** Pripíše ozdoby za navštívené mestá a odomkne stavby za plné poličky. Vráti true, keď sa niečo zmenilo. Nikdy
 *  nevyhodí chybu. */
export function sync(s, cfg, albumCfg) {
  try {
    const got = gifts(s, albumCfg);   // nezávisí od dát stavieb
    return unlock(s, cfg, albumCfg) || got;
  } catch (error) { console.warn('[stavby] odomknutie zlyhalo', error); return false; }
}

// Počet sa len dvíha na 1: zápis sa dá opakovať a ozdoba vrátená do zásoby sa nezdvojí (miesto je inde, v build.spots).
function gifts(s, albumCfg) {
  let changed = false;
  for (const [city, id] of Object.entries(albumCfg?.gifts || {})) {
    if (!(count(s.album, city) >= 1) || s.decor?.[id] >= 1) continue;
    (s.decor ||= {})[id] = 1;
    changed = true;
  }
  return changed;
}

function unlock(s, cfg, albumCfg) {
  let changed = false;
  if (!Array.isArray(albumCfg?.tiers) || !Array.isArray(cfg?.items)) return changed;
  const b = state(s);
  for (const it of cfg.items) {
    const cities = albumCfg.collections?.find((c) => c.id === it.shelf)?.cities;
    if (!cities?.length) continue;
    const t = shelfTier(s.album, cities, tiersOf(albumCfg, cities[0]));
    if (t > (b.open[it.id] || 0)) { b.open[it.id] = t; changed = true; }
  }
  return changed;
}

/** Čo stojí na letisku: [{ id, tier, spot, decor }] v poradí miest z dát. */
export function placed(s, cfg) {
  const b = cleanBuild(s?.build), out = [], used = {};
  for (const where of cfg?.spots || []) {
    const id = b.spots[where.id];
    if (!id || !fits(cfg, id, where)) continue;
    const decor = !building(cfg, id);
    used[id] = (used[id] || 0) + 1;
    if (used[id] > (decor ? s.decor?.[id] || 0 : b.got[id] ? 1 : 0)) continue;   // viac, než dieťa má
    out.push({ id, tier: decor ? 1 : b.got[id], spot: where, decor });
  }
  return out;
}

/** Zásoba: kúpené stavby, ktoré nestoja, a voľné kusy ozdôb. */
export function stock(s, cfg) {
  const on = placed(s, cfg), got = cleanBuild(s?.build).got;
  const decor = Object.entries(s?.decor || {})
    .map(([id, n]) => [id, n - on.filter((p) => p.id === id).length])
    .filter(([, n]) => n > 0);
  return {
    buildings: (cfg?.items || []).map((i) => i.id).filter((id) => got[id] && !on.some((p) => p.id === id)),
    decor: Object.fromEntries(decor),
  };
}

export const free = (s, cfg, spotId) => !!spot(cfg, spotId) && !placed(s, cfg).some((p) => p.spot.id === spotId);

// Stavba smie mať len jeden záznam miesta (aj starý na mieste, ktoré už v dátach nie je).
const lift = (b, id) => Object.keys(b.spots).filter((k) => b.spots[k] === id).forEach((k) => { delete b.spots[k]; });

// Koľko podôb sa dnes dá mať: odomknuté poličkou, najviac toľko, koľko má model (bez `forms` všetky s cenou).
const top = (b, cfg, it) => Math.min(b.open[it.id] || 0, it.forms ?? cfg.price?.length ?? 0);

/** Cena ďalšej podoby veci. */
export function price(s, cfg, id) {
  const got = cleanBuild(s?.build).got;
  if (cfg?.firstPrice && !Object.keys(got).length) return cfg.firstPrice;
  return cfg?.price?.[got[id] || 0];
}

/** Čo sa dá práve postaviť alebo vylepšiť (bez ohľadu na mince): [{ id, shelf, have, price }]. */
export function offers(s, cfg) {
  const b = cleanBuild(s?.build), on = placed(s, cfg);
  return (cfg?.items || [])
    .filter((it) => (b.got[it.id] || 0) < top(b, cfg, it) && (!b.got[it.id] || on.some((p) => p.id === it.id)))
    .map((it) => ({ id: it.id, shelf: it.shelf, have: b.got[it.id] || 0, price: price(s, cfg, it.id) }));
}

/** Kúpa prvej podoby na miesto. false (a nič sa nezmení), keď ju už má, nie je odomknutá, miesto nesedí alebo chýbajú mince. */
export function buy(s, cfg, id, spotId) {
  const b = state(s), it = building(cfg, id), cost = price(s, cfg, id);
  if (!it || b.got[id] || !(top(b, cfg, it) >= 1)) return false;
  if (!fits(cfg, id, spot(cfg, spotId)) || !free(s, cfg, spotId) || !(s.coins >= cost)) return false;
  s.coins -= cost;
  b.got[id] = 1;
  lift(b, id);
  b.spots[spotId] = id;
  return true;
}

/** Ďalšia podoba stojacej stavby na tom istom mieste. false (a nič sa nezmení), keď nestojí, nie je čo alebo
 *  chýbajú mince. */
export function upgrade(s, cfg, id) {
  const b = state(s), it = building(cfg, id), cost = price(s, cfg, id);
  if (!it || !b.got[id] || !(b.got[id] < top(b, cfg, it)) || !(s.coins >= cost)) return false;
  if (!placed(s, cfg).some((p) => p.id === id)) return false;
  s.coins -= cost;
  b.got[id] += 1;
  return true;
}

/** Postaví vec zo zásoby, alebo ju z miesta `from` presunie. Zadarmo. */
export function put(s, cfg, id, spotId, from) {
  const b = state(s), decor = !building(cfg, id);
  if (!fits(cfg, id, spot(cfg, spotId)) || !free(s, cfg, spotId)) return false;
  if (from !== undefined) {
    if (!placed(s, cfg).some((p) => p.spot.id === from && p.id === id)) return false;
    delete b.spots[from];
  } else if (decor ? !stock(s, cfg).decor[id] : !stock(s, cfg).buildings.includes(id)) return false;
  if (!decor) lift(b, id);
  b.spots[spotId] = id;
  return true;
}

/** Vráti vec z miesta do zásoby. */
export function store(s, cfg, spotId) {
  if (!placed(s, cfg).some((p) => p.spot.id === spotId)) return false;
  delete state(s).spots[spotId];
  return true;
}
