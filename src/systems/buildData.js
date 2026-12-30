// Kontrola stavieb v save (save.normalize, backup.sane) a dát data/port/builds.json (data.collect). Bez importov.
//  build = { open: { vec: stupeň odomknutia }, got: { vec: kúpený stupeň }, spots: { miesto: vec } }.
//  Neznáma vec alebo miesto v save ostáva (pri čítaní je v zásobe); kontroluje sa len tvar, nič sa nemaže.
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const tier = (v) => Number.isInteger(v) && v > 0 && v <= 100;
const text = (v) => typeof v === 'string' && v.length > 0;
const PARTS = { open: tier, got: tier, spots: text };

/** Pokazené hodnoty vypadnú, zvyšok ostane. */
export const cleanBuild = (raw) => Object.fromEntries(Object.entries(PARTS)
  .map(([k, ok]) => [k, Object.fromEntries(Object.entries(isObj(raw?.[k]) ? raw[k] : {}).filter(([, v]) => ok(v)))]));

/** Je záznam taký, aký hra sama zapisuje? (obnova zo zálohy nezmyselný odmietne) */
export const saneBuild = (raw) => isObj(raw) && Object.entries(PARTS).every(([k, ok]) => isObj(raw[k]) && Object.values(raw[k]).every(ok));

/** store = načítané dáta; chyby pridá do zoznamu. */
export function checkBuilds(store, errors) {
  const cfg = store['port/builds'], bad = (what) => errors.push(`port/builds: ${what}`);
  if (!cfg) return;   // chýbajúci súbor už hlási data.collect
  if (!(store.destinations || []).some((d) => d.id === cfg.city)) bad('neznáme mesto "city"');
  if (!Array.isArray(cfg.price) || !cfg.price.every((n) => Number.isInteger(n) && n > 0)) bad('"price" má byť zoznam cien');
  if (cfg.firstPrice !== undefined && !(Number.isInteger(cfg.firstPrice) && cfg.firstPrice > 0)) bad('"firstPrice" má byť cena');
  if (!(cfg.bonus?.perBuilding >= 0) || !(cfg.bonus?.max >= 0)) bad('chýba bonus.perBuilding alebo bonus.max');
  const spots = Array.isArray(cfg.spots) ? cfg.spots : [], items = Array.isArray(cfg.items) ? cfg.items : [];
  if (!spots.length || !items.length) bad('chýba "spots" alebo "items"');
  if (new Set(spots.map((s) => s.id)).size !== spots.length) bad('miesta musia mať rôzne id');
  spots.forEach((s) => {
    if (!text(s.id) || typeof s.x !== 'number' || typeof s.z !== 'number') bad(`miesto ${s.id}: id, x, z`);
    if (!(cfg.sizes?.[s.size] || (s.w > 0 && s.d > 0))) bad(`miesto ${s.id}: chýba rozmer (size alebo w, d)`);
  });
  const shelves = (store.souvenirs?.collections || []).map((c) => c.id);
  items.forEach((it) => {
    if (store.souvenirs && !shelves.includes(it.shelf)) bad(`vec ${it.id}: neznáma polička "${it.shelf}"`);
    if (it.at && !spots.some((s) => s.id === it.at)) bad(`vec ${it.id}: neznáme miesto "${it.at}"`);
    if (!(cfg.limits?.tris?.[it.id] > 0)) bad(`vec ${it.id}: chýba strop trojuholníkov`);
    if (it.forms !== undefined && !(Number.isInteger(it.forms) && it.forms >= 0 && it.forms <= cfg.price?.length)) bad(`vec ${it.id}: "forms"`);
  });
}
